import { createHash, randomUUID } from 'node:crypto'
import { constants as fsConstants } from 'node:fs'
import fs from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'

/**
 * Normalize a Request signal for Node APIs.
 * The Connection may hand over a compatible object rather than a native AbortSignal, and Node
 * rejects anything else, so cancellation is forwarded through a real controller.
 */
export function abortSignalOf(signal) {
  if (signal === undefined || signal === null) return undefined
  if (signal instanceof AbortSignal) return signal
  const controller = new AbortController()
  if (signal.aborted === true) {
    controller.abort()
    return controller.signal
  }
  if (typeof signal.addEventListener === 'function') {
    signal.addEventListener('abort', () => controller.abort(), { once: true })
  }
  return controller.signal
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isText(value) {
  return typeof value === 'string' && value.trim() !== ''
}

async function lstatOrNull(path) {
  try {
    return await fs.lstat(path)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

async function hasGitMarker(directory) {
  const marker = await lstatOrNull(join(directory, '.git'))
  return marker !== null && (marker.isDirectory() || marker.isFile())
}

function stableRepositoryId(workspaceRoot, repoRealPath) {
  if (repoRealPath === workspaceRoot) return '.'
  const rel = relative(workspaceRoot, repoRealPath)
  if (rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)) {
    return rel.split(sep).join('/')
  }
  const digest = createHash('sha256').update(repoRealPath).digest('hex').slice(0, 12)
  return `ext:${digest}`
}

async function readCodeWorkspaceFolders(workspaceRoot) {
  const manifestPath = join(workspaceRoot, 'workspace.code-workspace')
  let handle
  try {
    handle = await fs.open(manifestPath, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW | fsConstants.O_NONBLOCK)
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  try {
    const stat = await handle.stat()
    if (!stat.isFile() || stat.size > 1024 * 1024) throw new Error('工作区清单不可用。')
    const parsed = JSON.parse(await handle.readFile('utf8'))
    if (!isRecord(parsed) || !Array.isArray(parsed.folders)) throw new Error('工作区清单格式无效。')
    const found = []
    for (const entry of parsed.folders) {
      if (!isRecord(entry) || !isText(entry.path) || entry.path.includes('\0')) throw new Error('工作区清单目录无效。')
      const candidate = isAbsolute(entry.path) ? entry.path : join(workspaceRoot, entry.path)
      const label = isText(entry.name) && !isAbsolute(entry.name.trim()) ? entry.name.trim() : undefined
      let realPath
      try {
        realPath = await fs.realpath(candidate)
        if (!(await fs.stat(realPath)).isDirectory()) throw new Error('不是目录。')
        if (!(await hasGitMarker(realPath))) continue
      } catch {
        // 清单里单个目录失效不能掩盖其他仓库，也不能把不可用路径交给 Git。
        found.push({ repositoryId: stableRepositoryId(workspaceRoot, candidate), name: label ?? basename(candidate), path: null })
        continue
      }
      found.push({ repositoryId: stableRepositoryId(workspaceRoot, realPath), name: label ?? basename(realPath), path: realPath })
    }
    return found
  } finally {
    await handle.close()
  }
}

/**
 * Discover local Git repositories belonging to a registered DSH workspace directory.
 * Supports:
 * 1) A single Git checkout at the workspace root;
 * 2) Multi-root folders declared in `workspace.code-workspace`;
 * 3) Direct child Git directories (e.g. task workspaces created under `~/DSH/workspaces`).
 */
export async function inspectWorkspaceRepositories(workspacePath, signal) {
  signal?.throwIfAborted()
  if (!isText(workspacePath) || !isAbsolute(workspacePath)) throw new Error('工作区路径无效。')
  const root = await fs.realpath(workspacePath)
  if (!(await fs.stat(root)).isDirectory()) throw new Error('工作区不是目录。')
  signal?.throwIfAborted()

  if (await hasGitMarker(root)) {
    return [{ repositoryId: '.', name: basename(root), path: root }]
  }

  const dedupe = items => {
    const byPath = new Set()
    const byId = new Set()
    const out = []
    for (const item of items) {
      if (byPath.has(item.path) || byId.has(item.repositoryId)) continue
      if (item.path !== null) byPath.add(item.path)
      byId.add(item.repositoryId)
      out.push(item)
    }
    return out
  }

  const fromManifest = await readCodeWorkspaceFolders(root)
  if (fromManifest && fromManifest.length > 0) return dedupe(fromManifest)
  signal?.throwIfAborted()

  const entries = await fs.readdir(root, { withFileTypes: true })
  const childNames = entries
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b))

  const discovered = []
  for (const name of childNames) {
    signal?.throwIfAborted()
    const candidate = join(root, name)
    const realPath = await fs.realpath(candidate)
    if (realPath !== candidate) continue
    if (!(await hasGitMarker(realPath))) continue
    discovered.push({ repositoryId: name, name, path: realPath })
  }
  return dedupe(discovered)
}

/** 编辑器只用可打开的目录生成清单；找不到可用仓库时仍按原逻辑直接打开目录。 */
export async function discoverWorkspaceRepositories(workspacePath, signal) {
  try {
    const repositories = await inspectWorkspaceRepositories(workspacePath, signal)
    return repositories.filter(repository => repository.path !== null)
  } catch (error) {
    if (signal?.aborted) throw error
    return []
  }
}

/** Missing records are legacy workspaces; malformed records must not select GitLab's default branch. */
export function storedBaseBranch(all, workspaceId, repositoryId) {
  if (!Object.hasOwn(all, workspaceId)) return ''
  const repositories = all[workspaceId]?.repositories
  if (!isRecord(repositories)) return null
  if (!Object.hasOwn(repositories, repositoryId)) return ''
  const base = repositories[repositoryId]?.baseBranch
  return isText(base) ? base.trim() : null
}

/** Persistent lightweight metadata store for DSH workspaces. */
export function createWorkspaceMeta({ file }) {
  let writeChain = Promise.resolve()
  const unsaved = new Map()

  async function readAll(signal) {
    try {
      const source = await fs.readFile(file, { encoding: 'utf8', signal })
      const parsed = JSON.parse(source)
      if (!isRecord(parsed) || (parsed.version !== undefined && parsed.version !== 1) || !isRecord(parsed.workspaces)) {
        throw new Error('工作区元数据格式无效。')
      }
      return parsed.workspaces
    } catch (error) {
      if (error.code === 'ENOENT') return {}
      throw error
    }
  }

  function recordWorkspaceRepositories(workspaceId, repositories) {
    if (!isText(workspaceId) || !Array.isArray(repositories) || repositories.length === 0) return Promise.resolve()
    // 登记已经完成；写入期间及失败后，不能把这些新仓库误认为没有基准记录的旧仓库。
    unsaved.set(workspaceId, new Set(repositories.map(item => item.key)))
    const run = async () => {
      const all = await readAll()
      for (const [id, workspace] of Object.entries(all)) {
        if (!isRecord(workspace?.repositories) || Object.keys(workspace.repositories).some(key => storedBaseBranch(all, id, key) === null)) {
          throw new Error('工作区基准分支记录损坏。')
        }
      }
      const existing = isRecord(all[workspaceId]) ? all[workspaceId] : {}
      const repoMap = isRecord(existing.repositories) ? { ...existing.repositories } : {}
      for (const item of repositories) {
        if (!isRecord(item) || !isText(item.key)) continue
        const baseBranch = typeof item.baseBranch === 'string' ? item.baseBranch.trim() : ''
        if (baseBranch !== '') repoMap[item.key] = { baseBranch }
      }
      const next = {
        version: 1,
        workspaces: {
          ...all,
          [workspaceId]: { ...existing, repositories: repoMap },
        },
      }
      const parent = dirname(file)
      await fs.mkdir(parent, { recursive: true, mode: 0o700 })
      const temp = join(parent, `.panel-meta-${randomUUID()}.tmp`)
      try {
        await fs.writeFile(temp, `${JSON.stringify(next, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
        await fs.rename(temp, file)
        unsaved.delete(workspaceId)
      } catch (error) {
        await fs.rm(temp, { force: true }).catch(() => {})
        throw error
      }
    }
    writeChain = writeChain.then(run, run)
    return writeChain
  }

  return {
    readAll,
    isUnsaved: (workspaceId, repositoryId) => unsaved.get(workspaceId)?.has(repositoryId) === true,
    recordWorkspaceRepositories,
  }
}
