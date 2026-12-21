import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { inspectRepositoryIdentity } from './create-workspace.js'
import {
  inspectTemplateStaticPaths,
  isValidTemplateId,
  loadRuntimeTemplate,
  loadRuntimeTemplates,
  resolveTemplateRepositories,
} from './runtime-templates.js'

const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/
const HOSTNAME = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/i
const SERVICE_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/
const RESERVED_VARS = new Set(['DSH_PORT'])
const LOOPBACK_IPS = new Set(['127.0.0.1', '::1'])

/**
 * 只读解析宿主机 /etc/hosts，提取所有指向回环地址（127.0.0.1 / ::1）的本地域名。
 * 供模板编辑页直接点选，并在手填域名未配置 hosts 时明确提示用户。
 */
export async function readLocalHostsDomains(hostsFile = '/etc/hosts') {
  const domains = new Set(['localhost'])
  try {
    const content = await fs.readFile(hostsFile, 'utf8')
    for (const rawLine of content.split(/\r?\n/)) {
      const clean = rawLine.replace(/#.*$/, '').trim()
      if (!clean) continue
      const parts = clean.split(/\s+/)
      if (parts.length < 2 || !LOOPBACK_IPS.has(parts[0])) continue
      for (const host of parts.slice(1)) {
        const lower = host.toLowerCase()
        if (HOSTNAME.test(lower)) domains.add(lower)
      }
    }
  } catch {
    // 读取失败时仅保留 localhost，不阻塞模板列表。
  }
  const rest = [...domains].filter(host => host !== 'localhost').sort((a, b) => a.localeCompare(b))
  return ['localhost', ...rest]
}

export class TemplateStoreError extends Error {
  constructor(code, message, extra = {}) {
    super(message)
    this.name = 'TemplateStoreError'
    this.code = code
    Object.assign(this, extra)
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isText(value) {
  return typeof value === 'string' && value.trim() !== ''
}

function defaultRunDocker(args, { env, cwd, signal } = {}) {
  return new Promise((resolveResult, reject) => {
    const child = spawn('docker', args, {
      cwd,
      env: env ? { ...process.env, ...env } : process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      signal,
    })
    const stdout = []
    const stderr = []
    child.stdout.setEncoding('utf8').on('data', chunk => stdout.push(chunk))
    child.stderr.setEncoding('utf8').on('data', chunk => stderr.push(chunk))
    child.once('error', error => {
      if (signal?.aborted) reject(signal.reason)
      else reject(new TemplateStoreError('docker_unavailable', '无法调用本机 Docker 进行 Compose 语法校验。', { detail: error.message }))
    })
    child.once('close', code => {
      resolveResult({ code: code ?? 1, stdout: stdout.join(''), stderr: stderr.join('') })
    })
  })
}

/**
 * 轻量解析 compose.yml 中引用的环境变量（排除内置 DSH_PORT）和顶层 services 名称。
 * 不改变 YAML 原文，只用于引导表单自动列出所需映射项和入口服务候选项。
 */
export function parseComposeMetadata(composeText) {
  const text = typeof composeText === 'string' ? composeText : ''
  const variables = []
  const seenVars = new Set()
  const services = []
  const seenServices = new Set()
  let inServices = false
  let serviceIndent = null

  for (const rawLine of text.split(/\r?\n/)) {
    const commentStripped = rawLine.replace(/^\s*#.*$/, '')
    if (!commentStripped.trim()) continue

    // 提取 ${VAR}、${VAR:?msg}、${VAR:-default}，忽略 $$ 转义
    const unescaped = commentStripped.replace(/\$\$/g, '')
    const matches = unescaped.matchAll(/\$\{([A-Z_][A-Z0-9_]*)(?:[:?+-][^}]*)?\}/g)
    for (const match of matches) {
      const name = match[1]
      if (RESERVED_VARS.has(name) || seenVars.has(name)) continue
      seenVars.add(name)
      variables.push(name)
    }

    // 识别顶层 services: 块及其直接子服务键名
    const indent = rawLine.match(/^ */)?.[0].length ?? 0
    if (indent === 0) {
      if (/^services\s*:\s*(?:#.*)?$/.test(rawLine)) {
        inServices = true
        serviceIndent = null
      } else if (/^[A-Za-z0-9_.-]+\s*:/.test(rawLine)) {
        inServices = false
        serviceIndent = null
      }
      continue
    }
    if (inServices) {
      const keyMatch = rawLine.match(/^( +)([a-zA-Z0-9][a-zA-Z0-9._-]*)\s*:\s*(?:#.*)?$/)
      if (keyMatch) {
        const keyIndent = keyMatch[1].length
        if (serviceIndent === null) serviceIndent = keyIndent
        if (keyIndent === serviceIndent && !seenServices.has(keyMatch[2])) {
          seenServices.add(keyMatch[2])
          services.push(keyMatch[2])
        }
      }
    }
  }

  return { variables, services }
}

async function normalizeToHomeRelative(inputPath, homeDir) {
  if (!isText(inputPath) || /[\u0000\\]/.test(inputPath)) {
    throw new TemplateStoreError('invalid_path', '路径格式无效。')
  }
  const trimmed = inputPath.trim()
  const canonicalHome = await fs.realpath(homeDir)
  let candidate
  if (trimmed === '~' || trimmed.startsWith('~/')) {
    candidate = resolve(canonicalHome, trimmed.slice(2))
  } else if (isAbsolute(trimmed)) {
    candidate = resolve(trimmed)
  } else {
    const parts = trimmed.split('/')
    if (!parts.every(part => part && part !== '.' && part !== '..')) {
      throw new TemplateStoreError('invalid_path', `路径「${trimmed}」不能包含 .. 或空段。`)
    }
    candidate = resolve(canonicalHome, trimmed)
  }

  let resolvedTarget = candidate
  try {
    resolvedTarget = await fs.realpath(candidate)
  } catch {
    // 路径不存在时仍按词法路径校验是否在主目录内，具体存在性由后续步骤检查。
  }

  const rel = relative(canonicalHome, resolvedTarget)
  if (!rel || rel === '.' || rel.startsWith('..') || isAbsolute(rel)) {
    throw new TemplateStoreError('path_outside_home', `路径「${trimmed}」必须位于当前用户主目录（~）之下。`)
  }
  const normalized = rel.split(sep).join('/')
  if (!normalized.split('/').every(part => part && part !== '.' && part !== '..')) {
    throw new TemplateStoreError('invalid_path', `路径「${trimmed}」格式无效。`)
  }
  return { relativePath: normalized, fullPath: join(canonicalHome, normalized) }
}

async function listAttachedEntries(directory) {
  try {
    const entries = await fs.readdir(directory, { withFileTypes: true })
    return entries
      .filter(entry => !entry.name.startsWith('.') && entry.name !== 'template.json' && entry.name !== 'compose.yml')
      .map(entry => ({ name: entry.name, kind: entry.isDirectory() ? 'directory' : 'file' }))
      .sort((a, b) => a.name.localeCompare(b.name))
  } catch {
    return []
  }
}

async function copyAttachedEntries(sourceDir, targetDir) {
  const entries = await fs.readdir(sourceDir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'template.json' || entry.name === 'compose.yml') continue
    if (entry.isSymbolicLink()) continue
    const from = join(sourceDir, entry.name)
    const to = join(targetDir, entry.name)
    if (entry.isDirectory()) {
      await fs.mkdir(to, { recursive: true, mode: 0o755 })
      await copyAttachedEntries(from, to)
    } else if (entry.isFile()) {
      await fs.copyFile(from, to)
    }
  }
}

async function writeFileAtomic(filePath, content) {
  const temp = `${filePath}.${randomUUID()}.tmp`
  try {
    await fs.writeFile(temp, content, { encoding: 'utf8', mode: 0o600 })
    await fs.rename(temp, filePath)
  } catch (error) {
    await fs.rm(temp, { force: true }).catch(() => {})
    throw error
  }
}

function boundWorkspacesForTemplate(bindings, workspaceRegistry, templateId) {
  const result = []
  for (const [workspaceId, binding] of Object.entries(bindings ?? {})) {
    if (binding?.templateId !== templateId) continue
    result.push({
      workspaceId,
      title: workspaceRegistry?.get?.(workspaceId)?.title ?? workspaceId,
      port: binding.port,
    })
  }
  return result
}

export async function listTemplatesDetailed({
  templatesRoot,
  homeDir,
  bindingsStore,
  workspaceRegistry,
  hostsFile = '/etc/hosts',
  signal,
  resolveIdentity = inspectRepositoryIdentity,
}) {
  const [{ templates, invalid }, localHosts] = await Promise.all([
    loadRuntimeTemplates(templatesRoot, { homeDir, signal }),
    readLocalHostsDomains(hostsFile),
  ])
  const hostSet = new Set(localHosts)
  const bindings = await bindingsStore.readAll(signal).catch(() => ({}))
  const items = []
  for (const template of templates) {
    signal?.throwIfAborted()
    const [staticStatus, attachedFiles] = await Promise.all([
      inspectTemplateStaticPaths(template, homeDir),
      listAttachedEntries(template.directory),
    ])
    const unavailableRepositories = []
    for (const repo of template.repositories) {
      try {
        await resolveIdentity(repo.fullPath, { signal })
      } catch {
        signal?.throwIfAborted()
        unavailableRepositories.push({ variable: repo.variable, name: repo.name })
      }
    }
    items.push({
      id: template.id,
      name: template.name,
      repositories: template.repositories.map(({ variable, name, relativePath }) => ({ variable, name, relativePath })),
      staticPaths: template.staticPaths.map(({ variable, name, relativePath }) => ({ variable, name, relativePath })),
      entries: template.entries.map(entry => ({
        ...entry,
        hostMapped: hostSet.has(entry.hostname.toLowerCase()),
      })),
      attachedFiles,
      boundWorkspaces: boundWorkspacesForTemplate(bindings, workspaceRegistry, template.id),
      health: {
        ok: staticStatus.ready && unavailableRepositories.length === 0,
        missingStaticPaths: staticStatus.missing,
        unavailableRepositories,
      },
    })
  }
  return { templates: items, invalid, localHosts }
}

export async function readTemplateForEdit({
  templatesRoot,
  id,
  homeDir,
  bindingsStore,
  workspaceRegistry,
  signal,
}) {
  if (!isValidTemplateId(id)) throw new TemplateStoreError('invalid_template_id', '模板 ID 格式无效。')
  const directory = join(templatesRoot, id)
  let dirInfo
  try { dirInfo = await fs.lstat(directory) } catch {
    throw new TemplateStoreError('template_not_found', `找不到模板「${id}」。`)
  }
  if (!dirInfo.isDirectory()) throw new TemplateStoreError('template_not_found', `模板「${id}」不是有效目录。`)

  const [compose, attachedFiles, bindings] = await Promise.all([
    fs.readFile(join(directory, 'compose.yml'), { encoding: 'utf8', signal }).catch(() => ''),
    listAttachedEntries(directory),
    bindingsStore.readAll(signal).catch(() => ({})),
  ])

  let template = null
  let manifestError = null
  try {
    template = await loadRuntimeTemplate(templatesRoot, id, { homeDir, signal })
  } catch (error) {
    manifestError = error.message
  }

  const composeMeta = parseComposeMetadata(compose)
  const variables = template
    ? [
      ...template.repositories.map(item => ({ variable: item.variable, kind: 'repository', path: item.relativePath })),
      ...template.staticPaths.map(item => ({ variable: item.variable, kind: 'static', path: item.relativePath })),
    ]
    : composeMeta.variables.map(variable => ({ variable, kind: 'repository', path: '' }))

  return {
    id,
    name: template?.name ?? id,
    compose,
    variables,
    entries: template?.entries ?? [],
    attachedFiles,
    composeMeta,
    boundWorkspaces: boundWorkspacesForTemplate(bindings, workspaceRegistry, id),
    manifestError,
  }
}

export async function validateTemplateDraft({
  templatesRoot,
  homeDir,
  draft,
  runDocker = defaultRunDocker,
  resolveIdentity = inspectRepositoryIdentity,
  signal,
}) {
  const errors = []
  const warnings = []
  if (!isRecord(draft)) {
    return { valid: false, errors: ['模板数据格式无效。'], warnings, composeMeta: { variables: [], services: [] } }
  }

  const id = typeof draft.id === 'string' ? draft.id.trim() : ''
  const name = typeof draft.name === 'string' ? draft.name.trim() : ''
  const compose = typeof draft.compose === 'string' ? draft.compose : ''
  if (!isValidTemplateId(id)) errors.push('模板 ID 只能包含字母、数字、点、下划线和连字符，且不能以符号开头或包含 ..。')
  if (!name) errors.push('请填写模板显示名称。')
  if (!compose.trim() || compose.includes('\0')) errors.push('请填写有效的 compose.yml 内容。')

  const composeMeta = parseComposeMetadata(compose)
  const rawVariables = Array.isArray(draft.variables) ? draft.variables : []
  const repositories = {}
  const staticPaths = {}
  const seenVarNames = new Set()
  const seenRepoCommonDirs = new Map()
  const checkEnv = { DSH_PORT: '28888' }

  for (const row of rawVariables) {
    signal?.throwIfAborted()
    if (!isRecord(row)) {
      errors.push('存在格式无效的变量映射行。')
      continue
    }
    const variable = typeof row.variable === 'string' ? row.variable.trim() : ''
    const kind = row.kind === 'static' ? 'static' : 'repository'
    if (!ENV_NAME.test(variable)) {
      errors.push(`变量名「${variable || '(空)'}」无效，需使用大写字母、数字和下划线。`)
      continue
    }
    if (RESERVED_VARS.has(variable)) {
      errors.push(`变量名 ${variable} 为系统保留端口变量，无需手工映射。`)
      continue
    }
    if (seenVarNames.has(variable)) {
      errors.push(`变量 ${variable} 存在重复映射。`)
      continue
    }
    seenVarNames.add(variable)

    let normalizedPath
    try {
      normalizedPath = await normalizeToHomeRelative(row.path, homeDir)
    } catch (error) {
      errors.push(`${variable}：${error.message}`)
      continue
    }

    if (kind === 'repository') {
      try {
        const identity = await resolveIdentity(normalizedPath.fullPath, { signal })
        if (seenRepoCommonDirs.has(identity.commonDir)) {
          errors.push(`${variable} 与 ${seenRepoCommonDirs.get(identity.commonDir)} 指向同一个 Git 仓库，请去除重复映射。`)
          continue
        }
        seenRepoCommonDirs.set(identity.commonDir, variable)
        repositories[variable] = normalizedPath.relativePath
        checkEnv[variable] = identity.path
      } catch {
        signal?.throwIfAborted()
        errors.push(`${variable}：所选路径「${normalizedPath.relativePath}」不是有效的本地非裸 Git 工作树。`)
      }
    } else {
      try {
        const info = await fs.stat(normalizedPath.fullPath)
        if (!info.isDirectory() && !info.isFile()) throw new Error('not file/dir')
        staticPaths[variable] = normalizedPath.relativePath
        checkEnv[variable] = normalizedPath.fullPath
      } catch {
        errors.push(`${variable}：静态路径「${normalizedPath.relativePath}」在当前宿主机不存在。`)
      }
    }
  }

  for (const requiredVar of composeMeta.variables) {
    if (!seenVarNames.has(requiredVar)) {
      errors.push(`compose.yml 引用了变量 \${${requiredVar}}，但变量映射表中尚未配置。`)
    }
  }
  for (const mappedVar of seenVarNames) {
    if (!composeMeta.variables.includes(mappedVar)) {
      warnings.push(`变量 ${mappedVar} 未在 compose.yml 中被直接引用。`)
    }
  }
  if (Object.keys(repositories).length === 0) {
    warnings.push('当前未映射任何 Git 仓库，该模板将无法通过「选仓库自动匹配」命中。')
  }

  const rawEntries = Array.isArray(draft.entries) ? draft.entries : []
  const entries = []
  for (let index = 0; index < rawEntries.length; index += 1) {
    const item = rawEntries[index]
    const label = `入口 #${index + 1}`
    if (!isRecord(item)) {
      errors.push(`${label} 格式无效。`)
      continue
    }
    const entryName = typeof item.name === 'string' ? item.name.trim() : ''
    const scheme = item.scheme === 'https' ? 'https' : item.scheme === 'http' ? 'http' : ''
    const hostname = typeof item.hostname === 'string' ? item.hostname.trim() : ''
    const entryPath = typeof item.path === 'string' ? item.path.trim() : ''
    const service = typeof item.service === 'string' ? item.service.trim() : ''
    const containerPort = typeof item.containerPort === 'string' && /^\d+$/.test(item.containerPort.trim())
      ? Number(item.containerPort.trim())
      : item.containerPort

    if (!scheme) errors.push(`${label} 协议必须是 http 或 https。`)
    if (!HOSTNAME.test(hostname)) errors.push(`${label} 域名「${hostname || '(空)'}」格式无效。`)
    if (!entryPath.startsWith('/') || /[\s\u0000]/.test(entryPath)) errors.push(`${label} 路径必须以 / 开头。`)
    if (!SERVICE_NAME.test(service)) errors.push(`${label} 服务名「${service || '(空)'}」格式无效。`)
    else if (composeMeta.services.length > 0 && !composeMeta.services.includes(service)) {
      warnings.push(`${label} 指定的服务「${service}」未出现在 compose.yml 的 services 列表中。`)
    }
    if (!Number.isInteger(containerPort) || containerPort < 1 || containerPort > 65535) {
      errors.push(`${label} 容器端口必须是 1 到 65535 之间的整数。`)
    }
    entries.push({
      ...(entryName ? { name: entryName } : {}),
      scheme,
      hostname,
      path: entryPath,
      service,
      containerPort,
    })
  }

  // 结构校验无错误时，实际跑 docker compose config -q 检查 Compose YAML 语法。
  if (errors.length === 0) {
    const tempDir = await fs.mkdtemp(join(tmpdir(), 'dsh-template-check-'))
    const tempCompose = join(tempDir, 'compose.yml')
    try {
      await fs.writeFile(tempCompose, compose, { encoding: 'utf8', mode: 0o600 })
      const result = await runDocker(['compose', '-f', tempCompose, 'config', '-q'], {
        cwd: tempDir,
        env: checkEnv,
        signal,
      })
      if (result.code !== 0) {
        const reason = [result.stderr, result.stdout].filter(Boolean).join('\n').trim().slice(-800)
        errors.push(`Compose 语法校验失败：${reason || `退出码 ${result.code}`}`)
      }
    } catch (error) {
      if (signal?.aborted) throw error
      if (error instanceof TemplateStoreError && error.code === 'docker_unavailable') {
        warnings.push('本机 Docker 未就绪，已跳过 compose 语法校验。')
      } else {
        errors.push(`Compose 校验异常：${error.message}`)
      }
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {})
    }
  }

  const manifest = {
    name,
    repositories,
    ...(Object.keys(staticPaths).length > 0 ? { staticPaths } : {}),
    ...(entries.length > 0 ? { entries } : {}),
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    composeMeta,
    normalized: { id, manifest, compose },
  }
}

export async function saveTemplate({
  templatesRoot,
  homeDir,
  draft,
  mode = 'edit',
  copyFromId,
  bindingsStore,
  workspaceRegistry,
  runDocker = defaultRunDocker,
  resolveIdentity = inspectRepositoryIdentity,
  signal,
}) {
  const validation = await validateTemplateDraft({
    templatesRoot,
    homeDir,
    draft,
    runDocker,
    resolveIdentity,
    signal,
  })
  if (!validation.valid) {
    throw new TemplateStoreError('template_invalid', validation.errors[0] ?? '模板配置校验未通过。', {
      errors: validation.errors,
      warnings: validation.warnings,
    })
  }

  const { id, manifest, compose } = validation.normalized
  const targetDir = join(templatesRoot, id)
  await fs.mkdir(templatesRoot, { recursive: true, mode: 0o755 })

  let existing = null
  try { existing = await fs.lstat(targetDir) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  if (mode === 'create') {
    if (existing) throw new TemplateStoreError('template_exists', `模板 ID「${id}」已存在，请换一个名称。`)
    await fs.mkdir(targetDir, { mode: 0o755 })
    if (isText(copyFromId)) {
      if (!isValidTemplateId(copyFromId.trim())) {
        await fs.rm(targetDir, { recursive: true, force: true }).catch(() => {})
        throw new TemplateStoreError('invalid_template_id', '来源模板 ID 无效。')
      }
      const sourceDir = join(templatesRoot, copyFromId.trim())
      try {
        const sourceInfo = await fs.lstat(sourceDir)
        if (!sourceInfo.isDirectory()) throw new Error('not dir')
        await copyAttachedEntries(sourceDir, targetDir)
      } catch {
        await fs.rm(targetDir, { recursive: true, force: true }).catch(() => {})
        throw new TemplateStoreError('template_not_found', `无法复制来源模板「${copyFromId}」的附属配置文件。`)
      }
    }
  } else {
    if (!existing || !existing.isDirectory()) {
      throw new TemplateStoreError('template_not_found', `模板「${id}」不存在或不是普通目录。`)
    }
  }

  await writeFileAtomic(join(targetDir, 'template.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  await writeFileAtomic(join(targetDir, 'compose.yml'), compose.endsWith('\n') ? compose : `${compose}\n`)

  const detail = await readTemplateForEdit({
    templatesRoot,
    id,
    homeDir,
    bindingsStore,
    workspaceRegistry,
    signal,
  })
  return { template: detail, warnings: validation.warnings }
}

export async function deleteTemplate({
  templatesRoot,
  id,
  bindingsStore,
  workspaceRegistry,
}) {
  if (!isValidTemplateId(id)) throw new TemplateStoreError('invalid_template_id', '模板 ID 格式无效。')
  const bindings = await bindingsStore.readAll()
  const bound = boundWorkspacesForTemplate(bindings, workspaceRegistry, id)
  if (bound.length > 0) {
    const names = bound.map(item => item.title).join('、')
    throw new TemplateStoreError('template_in_use', `模板「${id}」仍被工作区「${names}」绑定，请先解除绑定后再删除。`)
  }
  const targetDir = join(templatesRoot, id)
  let info
  try { info = await fs.lstat(targetDir) } catch {
    throw new TemplateStoreError('template_not_found', `找不到模板「${id}」。`)
  }
  if (!info.isDirectory()) {
    throw new TemplateStoreError('template_not_found', `模板「${id}」不是普通目录，已拒绝删除。`)
  }
  await fs.rm(targetDir, { recursive: true, force: false })
  return { deletedId: id }
}

export async function readLocalComposeFile(filePath, { homeDir, signal } = {}) {
  const normalized = await normalizeToHomeRelative(filePath, homeDir)
  const info = await fs.stat(normalized.fullPath)
  if (!info.isFile() || info.size > 512 * 1024) {
    throw new TemplateStoreError('invalid_compose_file', '请选择 512KB 以内的普通 compose.yml 文件。')
  }
  const content = await fs.readFile(normalized.fullPath, { encoding: 'utf8', signal })
  if (content.includes('\0')) throw new TemplateStoreError('invalid_compose_file', '文件内容不是有效文本。')
  return {
    relativePath: normalized.relativePath,
    name: basename(normalized.fullPath),
    compose: content,
    composeMeta: parseComposeMetadata(content),
  }
}

function makeVarName(rawName, used) {
  const base = rawName.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'APP'
  const prefix = /^[A-Z_]/.test(base) ? `${base}_DIR` : `DIR_${base}`
  let candidate = prefix
  let seq = 2
  while (used.has(candidate) || RESERVED_VARS.has(candidate)) {
    candidate = `${prefix}_${seq++}`
  }
  used.add(candidate)
  return candidate
}

function makeSlugId(rawName) {
  const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32)
  return slug || 'imported-runtime'
}

/**
 * 从本机已有的 Compose 目录（或文件）导入草稿：
 * - 自动查找目录内的 compose.yml / docker-compose.yml / docker-compose.yaml；
 * - 自动识别宿主机 $HOME 下的绝对挂载路径，区分 Git 仓库与静态路径并替换为 ${VAR:?required}；
 * - 自动将首个宿主机端口映射转换为 127.0.0.1:${DSH_PORT:?required}:<containerPort> 并预填入口。
 */
export async function importComposeDraft(inputPath, {
  homeDir,
  resolveIdentity = inspectRepositoryIdentity,
  signal,
} = {}) {
  const normalized = await normalizeToHomeRelative(inputPath, homeDir)
  let targetFile = normalized.fullPath
  let sourceName = basename(normalized.fullPath)
  let info
  try { info = await fs.stat(targetFile) } catch {
    throw new TemplateStoreError('compose_not_found', '所选目录或文件不存在。')
  }
  if (info.isDirectory()) {
    const candidates = ['compose.yml', 'compose.yaml', 'docker-compose.yml', 'docker-compose.yaml']
    let found = null
    for (const filename of candidates) {
      const candidate = join(targetFile, filename)
      try {
        if ((await fs.stat(candidate)).isFile()) { found = candidate; break }
      } catch { /* 继续找 */ }
    }
    if (!found) {
      throw new TemplateStoreError('compose_not_found', '所选目录中没有找到 compose.yml 或 docker-compose.yml 文件。')
    }
    targetFile = found
  } else if (!info.isFile()) {
    throw new TemplateStoreError('compose_not_found', '请选择包含 compose.yml 的目录或普通 YAML 文件。')
  }

  const statFile = await fs.stat(targetFile)
  if (statFile.size > 512 * 1024) {
    throw new TemplateStoreError('invalid_compose_file', 'Compose 文件超过 512KB 上限。')
  }
  let compose = await fs.readFile(targetFile, { encoding: 'utf8', signal })
  if (compose.includes('\0')) throw new TemplateStoreError('invalid_compose_file', '文件内容不是有效文本。')

  const canonicalHome = await fs.realpath(homeDir)
  const existingMeta = parseComposeMetadata(compose)
  const usedVars = new Set(existingMeta.variables)
  const pathToVar = new Map()
  const variables = existingMeta.variables.map(variable => ({ variable, kind: 'repository', path: '' }))

  // 扫描位于当前用户主目录下的宿主机挂载路径（兼容 realpath、原始 homeDir 与 ~/ 三种前缀）
  const prefixes = [...new Set([canonicalHome, resolve(homeDir), '~'].filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map(prefix => prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const pathRegex = new RegExp(`((?:${prefixes.join('|')})/[^\\s:"',}]+)`, 'g')
  const discoveredPaths = [...new Set([...compose.matchAll(pathRegex)].map(m => m[1]))]
    .sort((a, b) => b.length - a.length)

  for (const hostPath of discoveredPaths) {
    signal?.throwIfAborted()
    let relInfo
    try { relInfo = await normalizeToHomeRelative(hostPath, canonicalHome) } catch { continue }
    let kind = 'static'
    try {
      await resolveIdentity(relInfo.fullPath, { signal })
      kind = 'repository'
    } catch {
      signal?.throwIfAborted()
    }
    const varName = makeVarName(basename(relInfo.relativePath), usedVars)
    pathToVar.set(hostPath, varName)
    variables.push({ variable: varName, kind, path: relInfo.relativePath })
  }
  for (const [hostPath, varName] of pathToVar.entries()) {
    compose = compose.replaceAll(hostPath, `\${${varName}:?required}`)
  }

  // 将首个常见端口映射（如 "8080:80" 或 127.0.0.1:8080:80）转为 127.0.0.1:${DSH_PORT:?required}:<containerPort>
  let detectedPort = 80
  if (!compose.includes('DSH_PORT')) {
    const portPattern = /(["']?)(?:127\.0\.0\.1:)?\d{2,5}:(\d{2,5})(\1)/
    const match = compose.match(portPattern)
    if (match) {
      detectedPort = Number(match[2])
      compose = compose.replace(portPattern, `"127.0.0.1:\${DSH_PORT:?required}:${match[2]}"`)
    }
  }

  const finalMeta = parseComposeMetadata(compose)
  const primaryService = finalMeta.services.includes('nginx') ? 'nginx' : (finalMeta.services[0] ?? 'web')

  return {
    id: makeSlugId(sourceName),
    name: sourceName,
    compose,
    variables,
    entries: [{
      name: sourceName,
      scheme: 'http',
      hostname: 'localhost',
      path: '/',
      service: primaryService,
      containerPort: detectedPort,
    }],
    composeMeta: finalMeta,
    importedFrom: normalized.relativePath,
    convertedPathsCount: pathToVar.size,
  }
}
