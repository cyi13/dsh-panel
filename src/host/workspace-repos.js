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
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null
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
  } catch {
    return null
  }
  try {
    const stat = await handle.stat()
    if (!stat.isFile() || stat.size > 1024 * 1024) return null
    const parsed = JSON.parse(await handle.readFile('utf8'))
    if (!isRecord(parsed) || !Array.isArray(parsed.folders)) return null
    const found = []
    for (const entry of parsed.folders) {
      if (!isRecord(entry) || !isText(entry.path) || entry.path.includes('\0')) continue
      const candidate = isAbsolute(entry.path) ? entry.path : join(workspaceRoot, entry.path)
      let realPath
      try {
        realPath = await fs.realpath(candidate)
        if (!(await fs.stat(realPath)).isDirectory()) continue
      } catch {
        continue
      }
      if (!(await hasGitMarker(realPath))) continue
      const name = isText(entry.name) ? entry.name.trim() : basename(realPath)
      found.push({ repositoryId: stableRepositoryId(workspaceRoot, realPath), name, path: realPath })
    }
    return found
  } catch {
    return null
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
export async function discoverWorkspaceRepositories(workspacePath, signal) {
  signal?.throwIfAborted()
  if (!isText(workspacePath) || !isAbsolute(workspacePath)) return []
  let root
  try {
    root = await fs.realpath(workspacePath)
    if (!(await fs.stat(root)).isDirectory()) return []
  } catch {
    return []
  }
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
      byPath.add(item.path)
      byId.add(item.repositoryId)
      out.push(item)
    }
    return out
  }

  const fromManifest = await readCodeWorkspaceFolders(root)
  if (fromManifest && fromManifest.length > 0) return dedupe(fromManifest)
  signal?.throwIfAborted()

  let entries
  try {
    entries = await fs.readdir(root, { withFileTypes: true })
  } catch {
    return []
  }
  const childNames = entries
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => entry.name)
    .sort((a, b) => a.localeCompare(b))

  const discovered = []
  for (const name of childNames) {
    signal?.throwIfAborted()
    const candidate = join(root, name)
    let realPath
    try {
      realPath = await fs.realpath(candidate)
    } catch {
      continue
    }
    if (realPath !== candidate) continue
    if (!(await hasGitMarker(realPath))) continue
    discovered.push({ repositoryId: name, name, path: realPath })
  }
  return dedupe(discovered)
}

/**
 * Persistent lightweight metadata store for DSH workspaces (e.g. saved baseBranch per repository).
 * Corrupt or missing files degrade gracefully to empty metadata.
 */
export function createWorkspaceMeta({ file }) {
  let writeChain = Promise.resolve()

  async function readAll(signal) {
    try {
      const source = await fs.readFile(file, { encoding: 'utf8', signal })
      const parsed = JSON.parse(source)
      if (!isRecord(parsed) || !isRecord(parsed.workspaces)) return {}
      return parsed.workspaces
    } catch (error) {
      if (error?.name === 'AbortError' || signal?.aborted) throw error
      return {}
    }
  }

  function recordWorkspaceRepositories(workspaceId, repositories) {
    if (!isText(workspaceId) || !Array.isArray(repositories) || repositories.length === 0) return Promise.resolve()
    const run = async () => {
      const all = await readAll()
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
    recordWorkspaceRepositories,
  }
}
