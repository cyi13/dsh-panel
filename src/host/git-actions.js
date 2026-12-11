import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { abortSignalOf, discoverWorkspaceRepositories } from './workspace-repos.js'

export const gitRoute = '/api/dsh-panel/git'
const execFileAsync = promisify(execFile)
const scopedEnvironment = ['HOME', 'PATH', 'USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'LANG', 'LC_ALL']

/** Host-side Git failure with a stable code the Client can localize. */
export class GitActionError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

function environment() {
  const env = Object.fromEntries(scopedEnvironment
    .filter(name => process.env[name] !== undefined).map(name => [name, process.env[name]]))
  // Git 与 glab 使用本机用户身份，不继承 DSH 的密钥或自定义启动变量。
  env.PATH ??= '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin'
  env.GIT_TERMINAL_PROMPT = '0'
  return env
}

async function run(file, args, { cwd, signal, timeout }) {
  try {
    const { stdout } = await execFileAsync(file, args, {
      // 所有子进程都从这里启动；归一化后即使调用方误传包装对象也不会抛 AbortSignal 类型错误。
      cwd, env: environment(), signal: abortSignalOf(signal), timeout, maxBuffer: 8 * 1024 * 1024,
    })
    return stdout
  } catch (error) {
    if (error.name === 'AbortError' || signal?.aborted) throw error
    const detail = (error.stderr ?? '').toString().trim()
    throw new GitActionError('command_failed', detail || error.message)
  }
}

const git = (cwd, args, options = {}) => run('git', args, { cwd, timeout: 30_000, ...options })

let glabPromise
function glabBinary() {
  // Host 可能由 Finder 启动而没有 Homebrew PATH；只尝试固定安装位置。
  glabPromise ??= (async () => {
    for (const candidate of ['glab', '/opt/homebrew/bin/glab', '/usr/local/bin/glab']) {
      try {
        await execFileAsync(candidate, ['--version'], { env: environment(), timeout: 5_000 })
        return candidate
      } catch { /* 尝试下一个位置 */ }
    }
    throw new GitActionError('glab_missing', '未找到 glab，请先安装并登录 GitLab CLI。')
  })()
  return glabPromise
}

/** List registered DSH workspaces without touching sessionIds. */
function registeredWorkspaces(ctx) {
  try {
    return ctx.workspaceRegistry.list().map(({ id, path, title }) => ({ id, path, title }))
  } catch {
    throw new GitActionError('registry_unavailable', '无法读取 DSH 工作区登记。')
  }
}

function getRegisteredWorkspace(ctx, workspaceId) {
  try {
    const direct = typeof ctx.workspaceRegistry.get === 'function' ? ctx.workspaceRegistry.get(workspaceId) : undefined
    if (direct) return { id: direct.id, path: direct.path, title: direct.title }
    const listed = ctx.workspaceRegistry.list().find(item => item.id === workspaceId)
    return listed ? { id: listed.id, path: listed.path, title: listed.title } : undefined
  } catch {
    throw new GitActionError('registry_unavailable', '无法读取 DSH 工作区登记。')
  }
}

async function trustedRepository(repository, signal) {
  if (repository.path === null) {
    throw new GitActionError('repository_unavailable', `仓库 ${repository.name} 没有可用的本地路径。`)
  }
  let root
  try {
    root = await fs.realpath(repository.path)
    if (!(await fs.stat(root)).isDirectory()) throw new Error('not a directory')
  } catch {
    throw new GitActionError('repository_unavailable', `仓库 ${repository.name} 的目录不可用。`)
  }
  let top
  try {
    top = (await git(root, ['rev-parse', '--show-toplevel'], { signal })).trim()
  } catch {
    throw new GitActionError('repository_unavailable', `仓库 ${repository.name} 不是 Git 工作目录。`)
  }
  if (await fs.realpath(top) !== root) {
    throw new GitActionError('repository_unavailable', `仓库 ${repository.name} 不是 Git 根目录。`)
  }
  // 只用配置里的记录路径，不采用会话当前目录或请求内容。
  return root
}

function parseRemote(remoteURL) {
  const value = remoteURL.trim()
  let host = ''
  let path = ''
  if (value.includes('://')) {
    let parsed
    try { parsed = new URL(value) } catch { throw new GitActionError('remote_invalid', '远程仓库地址无效。') }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:' && parsed.protocol !== 'ssh:' && parsed.protocol !== 'git:') {
      throw new GitActionError('remote_invalid', `不支持 ${parsed.protocol} 协议的远程地址。`)
    }
    host = parsed.hostname
    path = parsed.pathname
  } else {
    const separator = value.indexOf(':')
    if (separator <= 0 || value.slice(0, separator).includes('/')) {
      throw new GitActionError('remote_invalid', '不支持这个 SSH 远程地址格式。')
    }
    host = value.slice(0, separator)
    const at = host.lastIndexOf('@')
    if (at >= 0) host = host.slice(at + 1)
    path = value.slice(separator + 1)
  }
  path = path.replace(/\/+$/, '').replace(/\.git$/, '')
  path = path.split('/').filter(Boolean).join('/')
  if (host === '' || path === '' || path.includes('..')) {
    throw new GitActionError('remote_invalid', '远程地址缺少主机或项目路径。')
  }
  return { host, path: `/${path}` }
}

/** Canonical GitLab project URL of the push remote; other hosts are rejected. */
export async function projectOf(root, remote, signal) {
  const url = (await git(root, ['remote', 'get-url', '--push', remote], { signal })).trim()
  const project = parseRemote(url)
  return { host: project.host, path: project.path, url: `https://${project.host}${project.path}` }
}

/** One `git status` call reports branch, upstream, ahead/behind, and changes together. */
export async function repositoryStatus(root, signal) {
  const output = await git(root, ['status', '--porcelain=v2', '--branch', '-z'], { signal })
  let branch = null
  let upstream = null
  let ahead = 0
  let behind = 0
  let dirty = false
  for (const record of output.split('\0')) {
    if (record === '') continue
    if (record.startsWith('# branch.head ')) {
      const name = record.slice('# branch.head '.length)
      branch = name === '(detached)' ? null : name
    } else if (record.startsWith('# branch.upstream ')) {
      upstream = record.slice('# branch.upstream '.length)
    } else if (record.startsWith('# branch.ab ')) {
      const counts = /^\+(\d+) -(\d+)$/.exec(record.slice('# branch.ab '.length))
      if (counts !== null) {
        ahead = Number(counts[1])
        behind = Number(counts[2])
      }
    } else if (!record.startsWith('# ')) {
      dirty = true
    }
  }
  return { branch, dirty, ahead, behind, upstream }
}

function normalizeTarget(baseBranch) {
  return (baseBranch ?? '').trim().replace(/^refs\/remotes\//, '').replace(/^origin\//, '')
}

async function api(host, args, options) {
  const glab = await glabBinary()
  const output = await run(glab, ['api', '--hostname', host, ...args], { timeout: 30_000, ...options })
  try {
    return JSON.parse(output)
  } catch {
    throw new GitActionError('gitlab_response', 'GitLab 返回的内容无法解析。')
  }
}

function mergeRequestURL(project, mr) {
  const prefix = `${project.path}/-/merge_requests/`
  if (typeof mr.web_url !== 'string' || !mr.web_url.startsWith(`https://${project.host}${prefix}`)) {
    throw new GitActionError('gitlab_response', 'GitLab 返回的 Merge Request 地址不属于当前仓库。')
  }
  return { iid: mr.iid, url: mr.web_url, state: mr.state }
}

/** Query, and when asked create, the open Merge Request of one workspace branch. */
async function ensureMergeRequest(root, baseBranch, { allowCreate, title }, signal) {
  const options = { signal }
  const remote = (await repositoryStatus(root, signal)).upstream?.split('/')[0] ?? 'origin'
  const project = await projectOf(root, remote, signal)
  const source = (await repositoryStatus(root, signal)).branch
  if (source === null) throw new GitActionError('detached', '当前仓库不在任何分支上。')
  let target = normalizeTarget(baseBranch)
  const projectAPI = `projects/${encodeURIComponent(project.path.slice(1))}`
  if (target === '') {
    const metadata = await api(project.host, [projectAPI], options)
    target = typeof metadata.default_branch === 'string' ? metadata.default_branch : ''
    if (target === '') throw new GitActionError('gitlab_response', 'GitLab 项目没有默认分支。')
  }
  if (target === source) throw new GitActionError('branch_same', `源分支与目标分支都是 ${source}。`)

  const query = new URLSearchParams({ state: 'opened', source_branch: source, target_branch: target, per_page: '100' })
  const list = await api(project.host, [`${projectAPI}/merge_requests?${query}`], options)
  if (!Array.isArray(list)) throw new GitActionError('gitlab_response', 'GitLab 没有返回 Merge Request 列表。')
  // Fork 的同名源分支属于其他项目，不能当成当前仓库的 MR。
  const matches = list.filter(mr => mr.source_project_id === mr.target_project_id && mr.source_project_id > 0)
  if (matches.length > 1) throw new GitActionError('gitlab_ambiguous', '存在多个匹配的 Merge Request，请到 GitLab 核对。')
  if (matches.length === 1) return { ...mergeRequestURL(project, matches[0]), created: false, target };
  if (!allowCreate) return null

  const created = await api(project.host, ['--method', 'POST', `${projectAPI}/merge_requests`,
    '--raw-field', `source_branch=${source}`, '--raw-field', `target_branch=${target}`,
    '--raw-field', `title=${title}`], options)
  return { ...mergeRequestURL(project, created), created: true, target }
}

/** Merge committed work into the remote target from a temporary worktree, then push without force. */
async function mergeAndPush(root, { remote, targetBranch }, signal) {
  if (!/^[A-Za-z0-9._-]+$/.test(remote) || remote.startsWith('-')) {
    throw new GitActionError('remote_invalid', '请输入有效的远程仓库名称。')
  }
  const ref = `refs/heads/${targetBranch}`
  let normalized
  try {
    normalized = (await git(root, ['check-ref-format', '--normalize', ref], { signal })).trim()
  } catch {
    normalized = ''
  }
  if (normalized !== ref || targetBranch.startsWith('-')) {
    throw new GitActionError('target_invalid', `目标分支 ${targetBranch} 不合法。`)
  }
  const source = (await repositoryStatus(root, signal)).branch
  if (source === null) throw new GitActionError('detached', '当前仓库不在任何分支上，无法合并。')
  if (source === targetBranch) throw new GitActionError('branch_same', `来源分支与目标分支都是 ${source}。`)
  try {
    await git(root, ['remote', 'get-url', '--push', remote], { signal })
  } catch {
    throw new GitActionError('remote_missing', `远程仓库 ${remote} 不存在。`)
  }

  const sourceCommit = (await git(root, ['rev-parse', '--verify', 'HEAD^{commit}'], { signal })).trim()
  await git(root, ['fetch', '--no-tags', remote, `+${ref}:refs/remotes/${remote}/${targetBranch}`], { signal, timeout: 120_000 })
  const targetRef = `refs/remotes/${remote}/${targetBranch}`
  const targetCommit = (await git(root, ['rev-parse', '--verify', `${targetRef}^{commit}`], { signal })).trim()

  const tempRoot = await fs.mkdtemp(join(tmpdir(), 'dsh-panel-git-'))
  const worktree = join(tempRoot, 'worktree')
  let added = false
  const cleanup = async () => {
    if (added) await git(root, ['worktree', 'remove', '--force', '--', worktree], { signal: undefined, timeout: 30_000 }).catch(() => {})
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {})
  }
  try {
    await git(root, ['worktree', 'add', '--detach', '--', worktree, targetCommit], { signal })
    added = true
    try {
      await git(worktree, ['merge', '--no-edit', '--', sourceCommit], { signal, timeout: 120_000 })
    } catch (error) {
      const conflicts = await git(worktree, ['diff', '--name-only', '--diff-filter=U'], { signal: undefined, timeout: 15_000 }).catch(() => '')
      const files = conflicts.trim().split('\n').filter(Boolean)
      throw new GitActionError('merge_conflict', files.length
        ? `合并 ${source} 到 ${remote}/${targetBranch} 发生冲突：${files.join('、')}`
        : error.message)
    }
    const mergedCommit = (await git(worktree, ['rev-parse', '--verify', 'HEAD^{commit}'], { signal })).trim()
    const alreadyUpToDate = mergedCommit === targetCommit
    if (!alreadyUpToDate) {
      // refspec 不带 "+"，远端已有新提交时 Git 会拒绝，不会覆盖别人的工作。
      await git(worktree, ['push', remote, `HEAD:refs/heads/${targetBranch}`], { signal, timeout: 120_000 })
    }
    return {
      sourceBranch: source, sourceCommit: sourceCommit.slice(0, 8),
      targetBranch, remote, targetCommit: mergedCommit.slice(0, 8), alreadyUpToDate,
    }
  } finally {
    await cleanup()
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isText(value) {
  return typeof value === 'string' && value.trim() !== ''
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

const refused = (code, message, status = 400) => json({ state: 'error', code, message }, status)

async function findRepository(ctx, workspaceMeta, workspaceId, repositoryId, signal) {
  const workspace = getRegisteredWorkspace(ctx, workspaceId)
  if (!workspace) {
    throw new GitActionError('repository_unavailable', '这个工作区不可用，请刷新后重试。')
  }
  const discovered = await discoverWorkspaceRepositories(workspace.path, signal)
  const repository = discovered.find(item => item.repositoryId === repositoryId)
  if (repository === undefined) {
    throw new GitActionError('repository_unavailable', '这个仓库不在当前工作区中，请刷新后重试。')
  }
  const metaAll = workspaceMeta ? await workspaceMeta.readAll(signal) : {}
  const baseBranch = metaAll[workspaceId]?.repositories?.[repositoryId]?.baseBranch ?? ''
  return { workspace, repository: { ...repository, baseBranch } }
}

function describe(error) {
  if (error instanceof GitActionError) return error
  if (error?.name === 'AbortError') return new GitActionError('cancelled', '操作已取消。')
  return new GitActionError('git_failed', String(error?.message ?? error))
}

// Git 状态在几秒内不会明显变化；缓存让切换总览不必每次重读几十个仓库。
const statusCacheTtl = 15_000

/** Register the owner-only Git route used by workspace cards and the Git panel. */
export function registerGit(ctx, { workspaceMeta } = {}) {
  let statusCache

  async function statusOfAll(signal, fresh) {
    const workspaces = registeredWorkspaces(ctx)
    const cacheKey = workspaces.map(({ id, path }) => `${id}\0${path}`).join('\n')
    if (!fresh && statusCache !== undefined && statusCache.key === cacheKey && Date.now() - statusCache.at < statusCacheTtl) {
      return statusCache.value
    }
    const metaAll = workspaceMeta ? await workspaceMeta.readAll(signal) : {}
    const discoveredByWorkspace = await mapLimit(workspaces, 12, async workspace => ({
      workspaceId: workspace.id,
      repositories: await discoverWorkspaceRepositories(workspace.path, signal),
    }))
    const entries = []
    for (const { workspaceId, repositories } of discoveredByWorkspace) {
      const repoMeta = metaAll[workspaceId]?.repositories ?? {}
      for (const repository of repositories) {
        const baseBranch = repoMeta[repository.repositoryId]?.baseBranch ?? ''
        entries.push({ workspaceId, repository: { ...repository, baseBranch } })
      }
    }
    // 仓库之间并行但限制并发：一次打开总览可能有几十个仓库，串行会明显变慢。
    const result = await mapLimit(entries, 12, async ({ workspaceId, repository }) => {
      let status
      try {
        status = await statusOfRepository(repository, signal)
      } catch (error) {
        // 单个仓库不可用时保留其余仓库，前端据此显示该仓库异常。
        status = { unavailable: true, reason: error instanceof GitActionError ? error.message : '无法读取仓库状态。' }
      }
      return {
        workspaceId, repositoryId: repository.repositoryId, name: repository.name,
        baseBranch: repository.baseBranch, mrTarget: normalizeTarget(repository.baseBranch),
        ...status,
      }
    })
    statusCache = { at: Date.now(), key: cacheKey, value: result }
    return result
  }

  ctx.connection.fetch.register({
    path: gitRoute,
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      // Connection 的 request.signal 不保证是原生 AbortSignal；Node 子进程只接受后者。
      const signal = abortSignalOf(request.signal)
      const site = request.headers.get('sec-fetch-site')
      if (!request.headers.get('origin') || (site !== null && site !== 'same-origin')) {
        return refused('origin', '只接受本页面的请求。', 403)
      }
      if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return refused('content-type', '请求必须是 JSON。', 415)
      }
      let data
      try { data = await request.json() } catch { return refused('input', '请求格式无效。') }
      if (!isRecord(data) || !isText(data.action)) return refused('input', '请求格式无效。')

      try {
        if (data.action === 'status') {
          return json({ state: 'ready', repositories: await statusOfAll(signal, data.fresh === true) })
        }

        if (!isText(data.workspaceId) || !isText(data.repositoryId)) return refused('input', '缺少工作区或仓库。')
        const { workspace, repository } = await findRepository(ctx, workspaceMeta, data.workspaceId, data.repositoryId, signal)
        const root = await trustedRepository(repository, signal)

        if (data.action === 'merge') {
          const targetBranch = isText(data.targetBranch) ? data.targetBranch.trim() : 'test'
          const remote = isText(data.remote) ? data.remote.trim() : 'origin'
          const result = await mergeAndPush(root, { remote, targetBranch }, signal)
          statusCache = undefined
          return json({ state: 'ready', result })
        }
        if (data.action === 'mr') {
          const allowCreate = data.create === true
          const title = isText(data.title) ? data.title.trim().slice(0, 120) : (workspace.title || repository.name)
          const mr = await ensureMergeRequest(root, repository.baseBranch, { allowCreate, title }, signal)
          return json({ state: 'ready', mr })
        }
        return refused('input', '不支持的操作。')
      } catch (error) {
        const failure = describe(error)
        return refused(failure.code, failure.message, failure.code === 'cancelled' ? 499 : 400)
      }
    },
  })
}

/** Read one repository's status while proving the configured path is its Git root, in two parallel calls. */
async function statusOfRepository(repository, signal) {
  if (repository.path === null) {
    throw new GitActionError('repository_unavailable', `仓库 ${repository.name} 没有可用的本地路径。`)
  }
  let root
  try {
    root = await fs.realpath(repository.path)
    if (!(await fs.stat(root)).isDirectory()) throw new Error('not a directory')
  } catch {
    throw new GitActionError('repository_unavailable', `仓库 ${repository.name} 的目录不可用。`)
  }
  let top
  let status
  try {
    [top, status] = await Promise.all([
      git(root, ['rev-parse', '--show-toplevel'], { signal }),
      repositoryStatus(root, signal),
    ])
  } catch (error) {
    if (error instanceof GitActionError) {
      throw new GitActionError('repository_unavailable', `仓库 ${repository.name} 不是 Git 工作目录。`)
    }
    throw error
  }
  if (await fs.realpath(top.trim()) !== root) {
    throw new GitActionError('repository_unavailable', `仓库 ${repository.name} 不是 Git 根目录。`)
  }
  return status
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length)
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const index = next++
      if (index >= items.length) return
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}
