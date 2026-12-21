import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import fs from 'node:fs/promises'
import { basename, dirname, isAbsolute, join, relative } from 'node:path'

const messages = {
  catalog_read: '无法读取已保存的仓库列表；未修改原文件。',
  catalog_write: '无法保存仓库列表；请重新打开列表核对。',
  catalog_input: '请选择一个有效的本地仓库。',
  catalog_scan_read: '无法读取所选目录，请选择可访问的目录。',
  catalog_scan_changed: '所选仓库已无法验证，本批没有添加。请重新扫描。',
}

export class RepositoryCatalogError extends Error {
  constructor(code, repository) {
    super(messages[code])
    this.code = code
    this.repository = repository
  }
}

const validPath = path => typeof path === 'string' && isAbsolute(path) && !path.includes('\0')

async function scanRepositories(input, inspect, signal) {
  if (!validPath(input)) throw new RepositoryCatalogError('catalog_input')
  let root
  try {
    root = await fs.realpath(input)
  } catch {
    throw new RepositoryCatalogError('catalog_scan_read')
  }
  if (basename(root) === '.git') throw new RepositoryCatalogError('catalog_scan_read')
  const pending = [root]
  const repositories = []
  let skippedDirectories = 0
  let skippedRepositories = 0
  while (pending.length) {
    signal?.throwIfAborted()
    const path = pending.pop()
    let entries
    try {
      // 不跟随子级软链接，也不扫描 Git 元数据。再次解析以识别扫描期间被换成链接的目录。
      if (await fs.realpath(path) !== path) throw new Error('扫描目录已变化')
      entries = await fs.readdir(path, { withFileTypes: true })
    } catch {
      if (path === root) throw new RepositoryCatalogError('catalog_scan_read')
      skippedDirectories++
      continue
    }
    signal?.throwIfAborted()
    let candidate = false
    for (const entry of entries) {
      if (entry.name === '.git') {
        if (entry.isDirectory() || entry.isFile()) candidate = true
        else skippedRepositories++
      }
      else if (entry.isDirectory()) pending.push(join(path, entry.name))
    }
    if (!candidate) continue
    try {
      const repo = await inspect(path, { signal, expectedPath: path })
      if (repo.path !== path) throw new Error('仓库路径已变化')
      repositories.push({ path, name: repo.name, relativePath: relative(root, path) || '.' })
    } catch (error) {
      signal?.throwIfAborted()
      if (error.code === 'git_unavailable') throw error
      skippedRepositories++
    }
  }
  signal?.throwIfAborted()
  repositories.sort((a, b) => a.relativePath.localeCompare(b.relativePath))
  return { root, repositories, skippedDirectories, skippedRepositories }
}

export function createRepositoryCatalog({ file, inspect }) {
  // A Host serializes read-modify-write; readers see only complete snapshots.
  let tail = Promise.resolve()
  const mutate = change => {
    const operation = tail.then(change)
    tail = operation.catch(() => {})
    return operation
  }

  async function list() {
    let input
    try {
      input = await fs.open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw new RepositoryCatalogError('catalog_read')
    }
    try {
      if (!(await input.stat()).isFile()) throw new RepositoryCatalogError('catalog_read')
      const { repositories } = JSON.parse(await input.readFile('utf8'))
      if (!Array.isArray(repositories)) throw new RepositoryCatalogError('catalog_read')
      const paths = new Set()
      return repositories.map(repo => {
        if (!repo || !validPath(repo.path) || paths.has(repo.path) || typeof repo.name !== 'string' || !repo.name) {
          throw new RepositoryCatalogError('catalog_read')
        }
        paths.add(repo.path)
        return { path: repo.path, name: repo.name }
      })
    } catch {
      throw new RepositoryCatalogError('catalog_read')
    } finally {
      await input.close()
    }
  }

  async function save(repositories) {
    const temp = `${file}.${randomUUID()}.tmp`
    let owned = false
    try {
      await fs.mkdir(dirname(file), { recursive: true, mode: 0o700 })
      const output = await fs.open(temp, 'wx', 0o600)
      owned = true
      try { await output.writeFile(JSON.stringify({ repositories }) + '\n', 'utf8') } finally { await output.close() }
      await fs.rename(temp, file)
      owned = false
      return repositories
    } catch {
      throw new RepositoryCatalogError('catalog_write')
    } finally {
      if (owned) await fs.unlink(temp).catch(() => {})
    }
  }

  function append(additions) {
    return mutate(async () => {
      const repositories = await list()
      const seen = new Set(repositories.map(repo => repo.path))
      const added = []
      for (const { path, name } of additions) {
        if (seen.has(path)) continue
        seen.add(path)
        added.push({ path, name })
      }
      return added.length ? save([...repositories, ...added]) : repositories
    })
  }

  return {
    list,
    scan: (path, signal) => scanRepositories(path, inspect, signal),
    async add(input) {
      if (!validPath(input)) throw new RepositoryCatalogError('catalog_input')
      return append([await inspect(input)])
    },
    async addMany(paths) {
      if (!Array.isArray(paths) || !paths.length || !paths.every(validPath)) throw new RepositoryCatalogError('catalog_input')
      const additions = []
      for (const path of new Set(paths)) {
        try {
          const repo = await inspect(path, { expectedPath: path })
          if (repo.path !== path) throw new Error('仓库路径已变化')
          additions.push(repo)
        } catch (error) {
          if (error.code === 'git_unavailable') throw error
          throw new RepositoryCatalogError('catalog_scan_changed', path)
        }
      }
      return append(additions)
    },
    async remove(path) {
      if (!validPath(path)) throw new RepositoryCatalogError('catalog_input')
      return mutate(async () => {
        const repositories = await list()
        const remaining = repositories.filter(repo => repo.path !== path)
        return remaining.length === repositories.length ? repositories : save(remaining)
      })
    },
  }
}
