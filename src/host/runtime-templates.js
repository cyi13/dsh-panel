import { lstat, readdir, readFile, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { inspectRepositoryIdentity } from './create-workspace.js'

const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/
const TEMPLATE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const HOSTNAME = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/i
const SERVICE_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isHomeRelative(path) {
  return typeof path === 'string' && !/[\\\u0000]/u.test(path)
    && path.split('/').every(part => part && part !== '.' && part !== '..')
}

export function isValidTemplateId(id) {
  return typeof id === 'string' && TEMPLATE_ID.test(id) && !id.includes('..')
}

function parsePathBindings(value, label) {
  if (!isRecord(value)) throw new Error(`${label}格式无效`)
  const bindings = Object.entries(value)
  if (!bindings.every(([variable, path]) => ENV_NAME.test(variable) && isHomeRelative(path))) {
    throw new Error(`${label}路径映射无效`)
  }
  return bindings
}

function parseEntry(raw) {
  if (!isRecord(raw)) throw new Error('入口配置无效')
  const { name, scheme, hostname, path, service, containerPort } = raw
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) throw new Error('入口名称无效')
  if (scheme !== 'http' && scheme !== 'https') throw new Error('入口协议无效')
  if (typeof hostname !== 'string' || !HOSTNAME.test(hostname)) throw new Error('入口域名无效')
  if (typeof path !== 'string' || !path.startsWith('/') || /[\s\u0000]/u.test(path)) throw new Error('入口路径无效')
  if (typeof service !== 'string' || !SERVICE_NAME.test(service)) throw new Error('入口服务名无效')
  if (!Number.isInteger(containerPort) || containerPort < 1 || containerPort > 65535) throw new Error('入口容器端口无效')
  return {
    ...(name ? { name: name.trim() } : {}),
    scheme,
    hostname,
    path,
    service,
    containerPort,
  }
}

function parseEntries(raw) {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) throw new Error('入口清单必须是数组')
  return raw.map(parseEntry)
}

export function buildEntryUrl(entry, port) {
  return `${entry.scheme}://${entry.hostname}:${port}${entry.path}`
}

async function pathExists(target) {
  try {
    const info = await stat(target)
    return info.isDirectory() || info.isFile()
  } catch {
    return false
  }
}

export async function loadRuntimeTemplate(root, id, { homeDir, signal } = {}) {
  if (!isValidTemplateId(id)) throw new Error('模板 ID 无效')
  const directory = join(root, id)
  const dirInfo = await lstat(directory)
  if (!dirInfo.isDirectory()) throw new Error('模板目录无效')
  const manifestPath = join(directory, 'template.json')
  const composePath = join(directory, 'compose.yml')
  const [info, compose] = await Promise.all([lstat(manifestPath), lstat(composePath)])
  if (!info.isFile() || !compose.isFile()) throw new Error('模板需要普通清单和 Compose 文件')
  const raw = JSON.parse(await readFile(manifestPath, { encoding: 'utf8', signal }))
  if (!isRecord(raw) || typeof raw.name !== 'string' || !raw.name.trim()) {
    throw new Error('模板清单格式无效')
  }
  const repoBindings = parsePathBindings(raw.repositories, '模板仓库')
  const staticBindings = raw.staticPaths === undefined ? [] : parsePathBindings(raw.staticPaths, '模板静态路径')
  const repoVars = new Set(repoBindings.map(([variable]) => variable))
  if (staticBindings.some(([variable]) => repoVars.has(variable))) {
    throw new Error('模板仓库与静态路径变量名冲突')
  }
  const entries = parseEntries(raw.entries)
  return {
    id,
    name: raw.name.trim(),
    directory,
    composePath,
    repositories: repoBindings.map(([variable, relativePath]) => ({
      variable,
      relativePath,
      name: basename(relativePath),
      ...(homeDir ? { fullPath: join(homeDir, relativePath) } : {}),
    })),
    staticPaths: staticBindings.map(([variable, relativePath]) => ({
      variable,
      relativePath,
      name: basename(relativePath),
      ...(homeDir ? { fullPath: join(homeDir, relativePath) } : {}),
    })),
    entries,
  }
}

export async function loadRuntimeTemplates(root, { homeDir, signal } = {}) {
  const templates = []
  const invalid = []
  let entries
  try { entries = await readdir(root, { withFileTypes: true }) }
  catch (error) {
    if (error.code !== 'ENOENT') throw error
    return { templates, invalid }
  }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    signal?.throwIfAborted()
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue
    try {
      templates.push(await loadRuntimeTemplate(root, entry.name, { homeDir, signal }))
    } catch (error) {
      signal?.throwIfAborted()
      invalid.push(entry.name)
    }
  }
  return { templates, invalid }
}

export async function listRuntimeTemplates(root, signal) {
  const { templates, invalid } = await loadRuntimeTemplates(root, { signal })
  // 只返回目录清单，不把 Compose 内容或仓库路径发给浏览器。
  return {
    templates: templates.map(template => ({
      id: template.id,
      name: template.name,
      repositories: template.repositories.map(({ variable, name }) => ({ variable, name })),
    })),
    invalid,
  }
}

export async function inspectTemplateStaticPaths(template, homeDir) {
  const missing = []
  for (const item of template.staticPaths) {
    const fullPath = item.fullPath ?? join(homeDir, item.relativePath)
    if (!(await pathExists(fullPath))) missing.push({ variable: item.variable, name: item.name })
  }
  return { ready: missing.length === 0, missing }
}

export async function resolveTemplateRepositories(template, { homeDir, signal, resolveIdentity = inspectRepositoryIdentity } = {}) {
  const resolved = []
  const byCommonDir = new Map()
  for (const repo of template.repositories) {
    signal?.throwIfAborted()
    const fullPath = repo.fullPath ?? join(homeDir, repo.relativePath)
    const identity = await resolveIdentity(fullPath, { signal })
    if (byCommonDir.has(identity.commonDir)) {
      throw new Error(`模板中存在指向同一原始仓库的重复变量：${repo.variable}`)
    }
    const item = { ...repo, fullPath: identity.path, commonDir: identity.commonDir }
    resolved.push(item)
    byCommonDir.set(identity.commonDir, item)
  }
  return { repositories: resolved, byCommonDir }
}

function isStrictSubset(smaller, larger) {
  if (smaller.size >= larger.size) return false
  for (const value of smaller) {
    if (!larger.has(value)) return false
  }
  return true
}

/**
 * 根据选中的仓库路径匹配运行环境模板。
 * 规则：候选必须覆盖全部所选仓库；默认预选最小覆盖集，同时保留合法超集候选供显式切换。
 */
export async function matchRuntimeTemplates({
  templatesRoot,
  homeDir,
  repositoryPaths,
  signal,
  resolveIdentity = inspectRepositoryIdentity,
}) {
  const { templates, invalid } = await loadRuntimeTemplates(templatesRoot, { homeDir, signal })
  const selected = []
  const selectedByCommonDir = new Map()
  for (const repoPath of repositoryPaths ?? []) {
    signal?.throwIfAborted()
    const identity = await resolveIdentity(repoPath, { signal })
    if (selectedByCommonDir.has(identity.commonDir)) {
      const error = new Error('同一个 Git 仓库不能重复选择。')
      error.code = 'duplicate_repository'
      throw error
    }
    selected.push(identity)
    selectedByCommonDir.set(identity.commonDir, identity)
  }

  if (selected.length === 0) {
    return { status: 'empty', recommendedId: null, candidates: [], invalid, unavailable: [], selected: [] }
  }

  const unavailable = []
  const matched = []
  for (const template of templates) {
    signal?.throwIfAborted()
    if (template.repositories.length === 0) continue
    let resolved
    try {
      resolved = await resolveTemplateRepositories(template, { homeDir, signal, resolveIdentity })
    } catch {
      signal?.throwIfAborted()
      unavailable.push(template.id)
      continue
    }
    const coversAll = selected.every(item => resolved.byCommonDir.has(item.commonDir))
    if (!coversAll) continue
    const staticStatus = await inspectTemplateStaticPaths(template, homeDir)
    matched.push({
      template,
      commonDirs: new Set(resolved.byCommonDir.keys()),
      repositories: resolved.repositories,
      staticStatus,
    })
  }

  const minimalIds = new Set()
  for (const candidate of matched) {
    const hasSmaller = matched.some(other => other !== candidate && isStrictSubset(other.commonDirs, candidate.commonDirs))
    if (!hasSmaller) minimalIds.add(candidate.template.id)
  }

  const ordered = matched.sort((a, b) => {
    const aMin = minimalIds.has(a.template.id) ? 0 : 1
    const bMin = minimalIds.has(b.template.id) ? 0 : 1
    if (aMin !== bMin) return aMin - bMin
    if (a.commonDirs.size !== b.commonDirs.size) return a.commonDirs.size - b.commonDirs.size
    return a.template.id.localeCompare(b.template.id)
  })

  const candidates = ordered.map(({ template, repositories, staticStatus }) => ({
    id: template.id,
    name: template.name,
    isMinimal: minimalIds.has(template.id),
    entries: template.entries,
    staticPathsReady: staticStatus.ready,
    missingStaticPaths: staticStatus.missing,
    mounts: repositories.map(repo => {
      const hit = selectedByCommonDir.get(repo.commonDir)
      return {
        variable: repo.variable,
        name: repo.name,
        source: hit ? 'worktree' : 'base',
        ...(hit ? { selectedName: hit.name } : {}),
      }
    }),
  }))

  let status = 'none'
  let recommendedId = null
  if (minimalIds.size === 1) {
    status = 'matched'
    recommendedId = [...minimalIds][0]
  } else if (minimalIds.size > 1) {
    status = 'ambiguous'
  }

  return {
    status,
    recommendedId,
    candidates,
    invalid,
    unavailable,
    selected: selected.map(({ name, commonDir }) => ({ name, commonDir })),
  }
}
