import { execFile } from 'node:child_process'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import fs from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { abortSignalOf, inspectWorkspaceRepositories, storedBaseBranch } from './workspace-repos.js'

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

function environment(config = []) {
  const env = Object.fromEntries(scopedEnvironment
    .filter(name => process.env[name] !== undefined).map(name => [name, process.env[name]]))
  // Git 与 glab 使用本机用户身份，不继承 DSH 的密钥或自定义启动变量。
  env.PATH ??= '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin'
  env.GIT_TERMINAL_PROMPT = '0'
  if (config.length > 0) {
    env.GIT_CONFIG_COUNT = String(config.length)
    config.forEach(([key, value], index) => {
      env[`GIT_CONFIG_KEY_${index}`] = key
      env[`GIT_CONFIG_VALUE_${index}`] = value
    })
  }
  return env
}

async function run(file, args, { cwd, signal, timeout, config, noMatch, onFailure, message = 'Git 操作失败。' }) {
  // Connection 有时传入包装对象；Node 子进程只接受原生 AbortSignal。
  signal = abortSignalOf(signal)
  signal?.throwIfAborted()
  try {
    const env = environment(config)
    if (onFailure) env.LC_ALL = 'C' // Git 的推送状态分类使用固定的诊断短语。
    const { stdout } = await execFileAsync(file, args, {
      cwd, env, signal, timeout, maxBuffer: 8 * 1024 * 1024,
    })
    return stdout
  } catch (error) {
    if (error.name === 'AbortError' || signal?.aborted) throw error
    if (noMatch !== undefined && error.code === noMatch) return null
    // Git 和 glab 的原始诊断可能带认证 URL 或本机路径，不送到浏览器。
    throw onFailure ? onFailure(error) : new GitActionError('command_failed', message)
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
  let workspace
  try {
    workspace = ctx.workspaceRegistry.get(workspaceId)
  } catch {
    throw new GitActionError('registry_unavailable', '无法读取 DSH 工作区登记。')
  }
  if (!workspace) throw new GitActionError('repository_unavailable', '这个工作区不可用，请刷新后重试。')
  return { id: workspace.id, path: workspace.path, title: workspace.title }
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
      throw new GitActionError('remote_invalid', '不支持这个远程地址使用的协议。')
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

/** Canonical GitLab project URL of the push remote, without URL credentials. */
export async function projectOf(root, remote, signal) {
  return projectFromURL(await pushURL(root, remote, signal))
}

function projectFromURL(url) {
  const project = parseRemote(url)
  return { host: project.host, path: project.path, url: `https://${project.host}${project.path}` }
}

/** One `git status` call reports branch, upstream, ahead/behind, and changes together. */
export async function repositoryStatus(root, signal) {
  const { sourceCommit, ...status } = await readRepositoryState(root, signal)
  return status
}

async function readRepositoryState(root, signal) {
  const output = await git(root, ['status', '--porcelain=v2', '--branch', '-z'], { signal })
  let branch = null
  let sourceCommit = null
  let upstream = null
  let ahead = 0
  let behind = 0
  let dirty = false
  for (const record of output.split('\0')) {
    if (record === '') continue
    if (record.startsWith('# branch.head ')) {
      const name = record.slice('# branch.head '.length)
      branch = name === '(detached)' ? null : name
    } else if (record.startsWith('# branch.oid ')) {
      const oid = record.slice('# branch.oid '.length)
      sourceCommit = oid === '(initial)' ? null : oid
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
  return { branch, dirty, ahead, behind, upstream, sourceCommit }
}

function requireSource({ branch, sourceCommit }) {
  if (branch === null) throw new GitActionError('detached', '当前仓库不在任何分支上。')
  if (sourceCommit === null) throw new GitActionError('source_unborn', '当前分支还没有提交。')
}

async function currentBranch(root, signal) {
  const head = (await git(root, ['symbolic-ref', '--quiet', 'HEAD'], { signal, noMatch: 1 }))?.trim()
  return head?.startsWith('refs/heads/') ? head.slice('refs/heads/'.length) : null
}

async function upstreamOf(root, branch, signal) {
  if (branch === null) return null
  // 即使跟踪引用还未下载，branch.* 配置也能给出准确的上游。
  const [remote, mergeRefs] = await Promise.all([
    git(root, ['config', '--null', '--get', `branch.${branch}.remote`], { signal, noMatch: 1 }),
    git(root, ['config', '--null', '--get-all', `branch.${branch}.merge`], { signal, noMatch: 1 }),
  ])
  return mergeRefs === null ? null : { remote: remote?.slice(0, -1), refs: mergeRefs.split('\0').slice(0, -1) }
}

function singleRemoteUpstream(configured) {
  if (!configured?.remote || configured.remote === '.' || configured.refs.length !== 1 || !configured.refs[0]) return null
  return { remote: configured.remote, ref: configured.refs[0] }
}

async function chooseRemote(root, requested, upstream, signal) {
  const names = (await git(root, ['remote'], { signal })).trim().split('\n').filter(Boolean)
  const remote = requested ?? upstream?.remote
  if ((remote !== undefined && !names.includes(remote)) || names.length === 0) {
    throw new GitActionError('remote_missing', '没有找到所选的远程仓库。')
  }
  if (remote !== undefined || names.length === 1) return { remote: remote ?? names[0] }
  return { remotes: names }
}

async function pushURL(root, remote, signal) {
  const urls = await git(root, ['remote', 'get-url', '--push', '--all', '--', remote], { signal, noMatch: 2 })
  const endpoints = urls?.split('\n').filter(Boolean) ?? []
  if (endpoints.length === 0) throw new GitActionError('remote_missing', '没有找到所选的推送远端。')
  if (endpoints.length !== 1) throw new GitActionError('remote_ambiguous', '这个远端配置了多个推送地址，无法确认唯一的目标。')
  return endpoints[0]
}

async function targetRefOf(root, branch, signal) {
  const ref = `refs/heads/${branch}`
  if (branch.startsWith('-') || await git(root, ['check-ref-format', ref], { signal, noMatch: 1 }) === null) {
    throw new GitActionError('target_invalid', '目标分支名称不合法。')
  }
  return ref
}

async function trackingRefOf(root, { remote, sourceBranch, targetRef, upstreamNew }, signal) {
  // 首次发布用一次性配置询问 Git 的 fetch 映射，不改本地配置。
  const config = upstreamNew ? [[`branch.${sourceBranch}.remote`, remote], [`branch.${sourceBranch}.merge`, targetRef]] : []
  const output = await git(root, ['for-each-ref',
    '--format=%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream)', '--', `refs/heads/${sourceBranch}`], { signal, config })
  const [trackingRemote, trackingTarget, ref] = output.trimEnd().split('\0')
  return trackingRemote === remote && trackingTarget === targetRef && ref ? ref : null
}

async function pushDetails(root, requested, signal) {
  const status = await readRepositoryState(root, signal)
  requireSource(status)
  const { branch: sourceBranch, sourceCommit } = status
  const configured = await upstreamOf(root, sourceBranch, signal)
  const upstream = singleRemoteUpstream(configured)
  if (configured && !upstream) {
    throw new GitActionError('upstream_ambiguous', '当前分支配置了本地或非唯一的上游；请先在 Git 中确认唯一的远端分支。')
  }
  if (upstream && requested !== undefined && requested !== upstream.remote) {
    throw new GitActionError('remote_mismatch', '所选远端不是当前分支配置的上游。')
  }
  const chosen = await chooseRemote(root, requested, upstream, signal)
  if (chosen.remotes) return chosen
  const { remote } = chosen
  const targetRef = upstream?.ref ?? `refs/heads/${sourceBranch}`
  if (!targetRef.startsWith('refs/heads/')) throw new GitActionError('target_invalid', '配置的上游不是远端分支。')
  const targetBranch = targetRef.slice('refs/heads/'.length)
  await targetRefOf(root, targetBranch, signal)
  const preview = { remote, sourceBranch, sourceCommit, targetBranch, upstreamNew: upstream === null }
  const [url, trackingRef] = await Promise.all([
    pushURL(root, remote, signal), trackingRefOf(root, { ...preview, targetRef }, signal),
  ])
  return { preview, url, targetRef, trackingRef }
}

async function compareTracking(root, sourceCommit, trackingRef, signal) {
  const oid = trackingRef === null ? null
    : await git(root, ['rev-parse', '--verify', '--quiet', `${trackingRef}^{commit}`], { signal, noMatch: 1 })
  if (oid === null) return { ahead: null, behind: null }
  const counts = await git(root, ['rev-list', '--left-right', '--count', `${sourceCommit}...${oid.trim()}`], { signal })
  const [ahead, behind] = counts.trim().split(/\s+/).map(Number)
  return { ahead, behind }
}

function pushError(error) {
  const status = error.stdout?.split('\n').find(line => line.startsWith('!\t'))?.split('\t')[2] ?? ''
  if (/^\[rejected\] \((?:non-fast-forward|fetch first)\)$/.test(status.trim())) {
    return new GitActionError('push_non_fast_forward', '远端分支有此提交未包含的历史，普通推送不会覆盖；请先 Fetch 并核对分支。')
  }
  if (status.startsWith('[remote rejected]')) {
    return new GitActionError('push_remote_rejected', '远端拒绝更新分支；请检查推送权限、保护规则或远端钩子。')
  }
  const detail = error.stderr ?? ''
  if (/authentication failed|permission denied|access denied|could not read (?:username|password)|host key verification failed|returned error: (?:401|403)/i.test(detail)) {
    return new GitActionError('push_auth', '推送认证或主机校验失败；请检查本机 Git 凭据与远端访问权限。')
  }
  if (/could not resolve (?:host|hostname)|failed to connect|connection (?:timed out|refused|reset)|network is unreachable|operation timed out/i.test(detail)) {
    return new GitActionError('push_network', '无法连接推送远端；请检查网络和远端地址。')
  }
  return new GitActionError('push_failed', '推送失败；本次操作没有尝试强推。')
}

async function pushCommit(root, remote, url, sourceCommit, targetRef, signal, progress) {
  if (await pushURL(root, remote, signal) !== url) throw stalePreview()
  // 即使 Git 配置了 mirror 或 followTags，也只普通推送这一条明确的 refspec。
  progress('push', { remote, branch: targetRef.slice('refs/heads/'.length), commit: sourceCommit.slice(0, 8) })
  await git(root, ['push', '--porcelain', '--no-force', '--no-follow-tags', '--recurse-submodules=no', '--', remote, `${sourceCommit}:${targetRef}`], {
    signal, config: [[`remote.${remote}.mirror`, 'false']], timeout: 120_000, onFailure: pushError,
  })
}

async function pushBranch(root, { preview, url, targetRef, trackingRef }, signal, progress) {
  const { remote, sourceBranch, sourceCommit, targetBranch, upstreamNew } = preview
  await pushCommit(root, remote, url, sourceCommit, targetRef, signal, progress)
  const result = { remote, targetBranch }
  if (upstreamNew) {
    if (trackingRef !== null) {
      progress('upstream', { remote, branch: targetBranch })
      try {
        await git(root, ['branch', `--set-upstream-to=${trackingRef}`, '--', sourceBranch], { signal })
        return result
      } catch (error) {
        if (signal?.aborted) throw error
        // 远端已经推送成功，不能作为全失败处理。
      }
    }
    result.upstreamError = '推送已成功，但未能绑定上游；请检查仓库的分支和远端配置。'
  }
  return result
}

async function remoteCommitOf(root, url, ref, signal) {
  const output = await git(root, ['ls-remote', '--exit-code', '--heads', '--', url, ref], {
    signal, noMatch: 2, message: '无法读取远端分支；请检查网络和仓库访问权限。',
  })
  if (output === null) return null
  for (const line of output.trimEnd().split('\n')) {
    const [oid, name] = line.split('\t')
    if (name === ref) return oid
  }
  return null
}

function stalePreview() {
  return new GitActionError('preview_stale', '预检缺失或已失效，请重新预检后确认。')
}

function requireToken(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw stalePreview()
}

function verifyToken(token, expected) {
  if (!timingSafeEqual(Buffer.from(token, 'hex'), Buffer.from(expected, 'hex'))) throw stalePreview()
}

function normalizeTarget(baseBranch) {
  return (baseBranch ?? '').trim().replace(/^refs\/remotes\//, '').replace(/^origin\//, '')
}

async function api(host, args, options) {
  options.signal?.throwIfAborted()
  const glab = await glabBinary()
  const output = await run(glab, ['api', '--hostname', host, ...args], {
    timeout: 30_000, message: 'GitLab 请求失败；请检查 glab 登录和项目访问权限。', ...options,
  })
  try {
    return JSON.parse(output)
  } catch {
    throw new GitActionError('gitlab_response', 'GitLab 返回的内容无法解析。')
  }
}

function projectResourceURL(project, resource, value, id) {
  const prefix = `${project.url}/-/${resource}/`
  const url = typeof value === 'string' ? value.split(/[?#]/, 1)[0] : ''
  const number = url.slice(prefix.length)
  if (!url.startsWith(prefix) || !/^[1-9]\d*$/.test(number) || (id !== undefined && String(id) !== number)) {
    throw new GitActionError('gitlab_response', 'GitLab 返回的地址不属于当前项目或记录。')
  }
  return url
}

function mergeRequestURL(project, mr) {
  if (!Number.isSafeInteger(mr?.iid) || mr.iid <= 0) throw new GitActionError('gitlab_response', 'GitLab 返回的 MR 编号无效。')
  return { iid: mr.iid, url: projectResourceURL(project, 'merge_requests', mr.web_url, mr.iid), state: mr.state }
}

async function mergeRequestDetails(root, baseBranch, sourceBranch, signal, progress) {
  if (sourceBranch === null) throw new GitActionError('detached', '当前仓库不在任何分支上。')
  progress('remote')
  const configured = await upstreamOf(root, sourceBranch, signal)
  const upstream = singleRemoteUpstream(configured)
  if (configured && configured.remote !== '.' && (!upstream || !upstream.ref.startsWith('refs/heads/'))) {
    throw new GitActionError('upstream_ambiguous', '当前分支没有唯一的远端上游分支，无法确认 MR 源分支。')
  }
  const remote = upstream?.remote ?? 'origin'
  const remoteSourceBranch = upstream ? upstream.ref.slice('refs/heads/'.length) : sourceBranch
  const url = await pushURL(root, remote, signal)
  progress('mrProject')
  const project = projectFromURL(url)
  let target = normalizeTarget(baseBranch)
  const projectAPI = `projects/${encodeURIComponent(project.path.slice(1))}`
  if (target === '') {
    const metadata = await api(project.host, [projectAPI], { signal })
    target = typeof metadata.default_branch === 'string' ? metadata.default_branch : ''
    if (target === '') throw new GitActionError('gitlab_response', 'GitLab 项目没有默认分支。')
  }
  if (target === remoteSourceBranch) throw new GitActionError('branch_same', `远端源分支与目标分支都是 ${target}。`)
  return { remote, url, project, projectAPI, remoteSourceBranch, targetBranch: target }
}

function matchesProject(mr, source, target) {
  if (!isRecord(mr) || !isText(mr.source_branch) || !isText(mr.target_branch) || !isText(mr.state) ||
      !Number.isSafeInteger(mr.target_project_id) || mr.target_project_id <= 0 ||
      !(mr.source_project_id === null || Number.isSafeInteger(mr.source_project_id))) {
    throw new GitActionError('gitlab_response', 'GitLab 返回的 MR 项目信息无效。')
  }
  // 同名的 fork 分支不是本项目的 MR。已删除的 fork 可能没有 source_project_id。
  return mr.source_project_id === mr.target_project_id && mr.source_branch === source && mr.target_branch === target
}

async function findMergeRequest({ project, projectAPI, remoteSourceBranch: source, targetBranch: target }, signal, progress, state = 'opened') {
  const query = new URLSearchParams({ state, source_branch: source, target_branch: target, per_page: '100' })
  if (state === 'merged') {
    query.set('order_by', 'merged_at')
    query.set('sort', 'desc')
  } else progress('mrLookup', { source, target })
  const list = await api(project.host, [`${projectAPI}/merge_requests?${query}`], { signal })
  if (!Array.isArray(list)) throw new GitActionError('gitlab_response', 'GitLab 没有返回 Merge Request 列表。')
  const matches = list.filter(mr => matchesProject(mr, source, target) && mr.state === state)
  if (state === 'opened' && matches.length > 1) throw new GitActionError('gitlab_ambiguous', '存在多个匹配的 Merge Request，请到 GitLab 核对。')
  return matches.length ? { ...mergeRequestURL(project, matches[0]), created: false, target } : null
}

async function deliveryStatus(details, signal, progress) {
  const summary = await findMergeRequest(details, signal, progress) ?? await findMergeRequest(details, signal, progress, 'merged')
  if (!summary) return null
  const { project, projectAPI, remoteSourceBranch, targetBranch } = details
  const mr = await api(project.host, [`${projectAPI}/merge_requests/${summary.iid}`], { signal })
  if (!matchesProject(mr, remoteSourceBranch, targetBranch) || mr.iid !== summary.iid || !['opened', 'merged'].includes(mr.state)) {
    throw new GitActionError('gitlab_response', 'GitLab 返回的 MR 详情与查询条件不符。')
  }
  let pipeline = null
  const head = mr.head_pipeline
  if (head != null) {
    if (!isText(head.status)) throw new GitActionError('gitlab_response', 'GitLab 返回的流水线状态无效。')
    pipeline = { status: head.status }
    if (head.web_url != null) pipeline.url = projectResourceURL(project, 'pipelines', head.web_url, head.id)
  }
  const conflicts = typeof mr.has_conflicts === 'boolean' ? mr.has_conflicts : null
  return { ...mergeRequestURL(project, mr), target: targetBranch, pipeline, conflicts }
}

async function createMergeRequest({ project, projectAPI, remoteSourceBranch: source, targetBranch: target }, title, signal, progress) {
  progress('mrCreate', { source, target })
  const created = await api(project.host, ['--method', 'POST', `${projectAPI}/merge_requests`,
    '--raw-field', `source_branch=${source}`, '--raw-field', `target_branch=${target}`,
    '--raw-field', `title=${title}`], { signal })
  return { ...mergeRequestURL(project, created), created: true, target }
}

function requireExpectedBranch(expected, actual) {
  if (expected !== actual) throw new GitActionError('source_changed', '本地分支已变更，请刷新仓库状态后再查询或创建 MR。')
}

async function mergeDetails(root, remote, targetBranch, signal, progress) {
  const targetRef = await targetRefOf(root, targetBranch, signal)
  const status = await readRepositoryState(root, signal)
  requireSource(status)
  const { branch: sourceBranch, sourceCommit, dirty } = status
  if (sourceBranch === targetBranch) throw new GitActionError('branch_same', `来源分支与目标分支都是 ${sourceBranch}。`)
  progress('remote')
  const url = await pushURL(root, remote, signal)
  progress('mergeTarget', { remote, branch: targetBranch })
  const targetCommit = await remoteCommitOf(root, url, targetRef, signal)
  if (targetCommit === null) throw new GitActionError('target_missing', '推送远端没有这个目标分支。')
  return { preview: { remote, sourceBranch, sourceCommit, targetBranch, dirty }, url, targetRef, targetCommit }
}

async function fetchMergeTarget(root, { preview, url, targetRef, targetCommit }, signal, progress, simulate) {
  const { remote, targetBranch } = preview
  progress('mergeFetch', { remote, branch: targetBranch })
  const args = ['fetch', '--no-tags', '--no-recurse-submodules', '--refmap=']
  // 模拟只下载刚查到的目标提交，不更新 FETCH_HEAD 或任何本地分支、跟踪引用。
  if (simulate) args.push('--no-write-fetch-head')
  await git(root, [...args, '--', url, simulate ? targetCommit : targetRef], {
    signal, timeout: 120_000, message: '无法抓取要合并的远端目标分支。',
  })
  if (simulate) return
  const fetched = (await git(root, ['rev-parse', '--verify', 'FETCH_HEAD^{commit}'], { signal })).trim()
  if (fetched !== targetCommit) throw stalePreview()
}

async function simulateMerge(root, details, signal, progress) {
  const { preview: { sourceBranch, sourceCommit, targetBranch, remote }, targetCommit } = details
  await fetchMergeTarget(root, details, signal, progress, true)
  progress('mergeSimulate', { remote, branch: targetBranch, commit: sourceCommit.slice(0, 8) })
  if (await git(root, ['merge-base', '--is-ancestor', sourceCommit, targetCommit], { signal, noMatch: 1 }) !== null) return true
  const merged = await git(root, ['merge-tree', '--write-tree', targetCommit, sourceCommit], {
    signal, noMatch: 1, timeout: 120_000, message: '无法模拟合并；请检查仓库和 Git 对 merge-tree --write-tree 的支持。',
  })
  if (merged === null) throw new GitActionError('merge_conflict', `模拟合并 ${sourceBranch} 到 ${remote}/${targetBranch} 发生冲突。`)
  return false
}

/** Merge the confirmed commit into the confirmed target, without touching the source worktree. */
async function mergeAndPush(root, details, signal, progress) {
  const { preview, url, targetRef, targetCommit } = details
  const { remote, sourceBranch, sourceCommit, targetBranch } = preview
  await fetchMergeTarget(root, details, signal, progress, false)

  progress('mergeWorktree')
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
      progress('merge', { remote, branch: targetBranch, commit: sourceCommit.slice(0, 8) })
      await git(worktree, ['merge', '--no-edit', '--', sourceCommit], { signal, timeout: 120_000, message: '合并已提交的修改失败。' })
    } catch (error) {
      if (signal?.aborted) throw error
      const conflicts = await git(worktree, ['diff', '--name-only', '--diff-filter=U'], { signal: undefined, timeout: 15_000 }).catch(() => '')
      const files = conflicts.trim().split('\n').filter(Boolean)
      if (files.length === 0) throw error
      throw new GitActionError('merge_conflict', `合并 ${sourceBranch} 到 ${remote}/${targetBranch} 发生冲突：${files.join('、')}`)
    }
    const mergedCommit = (await git(worktree, ['rev-parse', '--verify', 'HEAD^{commit}'], { signal })).trim()
    const alreadyUpToDate = mergedCommit === targetCommit
    if (!alreadyUpToDate) {
      await pushCommit(worktree, remote, url, mergedCommit, targetRef, signal, progress)
    }
    return {
      sourceBranch, sourceCommit: sourceCommit.slice(0, 8),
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

function requestedRemote(value) {
  if (value === undefined) return undefined
  if (!isText(value)) throw new GitActionError('remote_invalid', '请选择有效的远端名称。')
  return value.trim()
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

const errorBody = (code, message) => ({ state: 'error', code, message })
const refused = (code, message, status = 400) => json(errorBody(code, message), status)

const ndjsonType = 'application/x-ndjson'

function acceptsNdjson(accept) {
  return accept?.split(',').some(entry => {
    const [type, ...params] = entry.toLowerCase().split(';').map(part => part.trim())
    if (type !== ndjsonType) return false
    const quality = params.find(param => /^q\s*=/.test(param))
    if (quality === undefined) return true
    const q = Number(quality.split('=')[1])
    return q > 0 && q <= 1
  })
}

function ndjson(requestSignal, execute) {
  const cancelled = new AbortController()
  const signal = requestSignal ? AbortSignal.any([requestSignal, cancelled.signal]) : cancelled.signal
  const encoder = new TextEncoder()
  const body = new ReadableStream({
    async start(controller) {
      const emit = event => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
      const data = await execute(signal, (step, params, tone) => {
        if (!signal.aborted) emit({ type: 'progress', step, params, tone })
      })
      if (cancelled.signal.aborted) return
      emit({ type: 'result', data })
      controller.close()
    },
    cancel() { cancelled.abort() },
  })
  // 避免压缩中间件把短进度行缓冲到操作结束。
  return new Response(body, { headers: { 'Content-Type': ndjsonType, 'Cache-Control': 'no-store, no-transform', Vary: 'Accept' } })
}

async function discoverRepositories(workspace, signal) {
  try {
    return await inspectWorkspaceRepositories(workspace.path, signal)
  } catch (error) {
    if (signal?.aborted) throw error
    throw new GitActionError('repository_unavailable', '无法读取工作区目录或仓库清单。')
  }
}

async function findRepository(ctx, workspaceId, repositoryId, signal) {
  const workspace = getRegisteredWorkspace(ctx, workspaceId)
  const discovered = await discoverRepositories(workspace, signal)
  const repository = discovered.find(item => item.repositoryId === repositoryId)
  if (repository === undefined) {
    throw new GitActionError('repository_unavailable', '这个仓库不在当前工作区中，请刷新后重试。')
  }
  return { workspace, repository }
}

async function readMetadata(workspaceMeta, signal) {
  let all
  try {
    all = workspaceMeta ? await workspaceMeta.readAll(signal) : {}
  } catch (error) {
    if (signal?.aborted) throw error
    return () => ({ metadataError: true })
  }
  return (workspaceId, repositoryId) => {
    const baseBranch = storedBaseBranch(all, workspaceId, repositoryId)
    const mrTarget = normalizeTarget(baseBranch)
    if (baseBranch === null || (baseBranch && !mrTarget) || (!baseBranch && workspaceMeta?.isUnsaved?.(workspaceId, repositoryId))) {
      return { metadataError: true }
    }
    return { baseBranch, mrTarget }
  }
}

function describe(error) {
  if (error instanceof GitActionError) return error
  if (error?.name === 'AbortError') return new GitActionError('cancelled', '操作已取消。')
  return new GitActionError('git_failed', '无法完成仓库操作。')
}

// Git 状态在几秒内不会明显变化；缓存让切换总览不必每次重读几十个仓库。
const statusCacheTtl = 15_000

/** Register the owner-only Git route used by workspace cards and the Git panel. */
export function registerGit(ctx, { workspaceMeta } = {}) {
  let statusCache
  let statusGeneration = 0
  const tokenKey = randomBytes(32)

  function invalidateStatus() {
    statusCache = undefined
    return ++statusGeneration
  }

  async function writeGit(operation) {
    invalidateStatus()
    try {
      return await operation()
    } finally {
      // 失败或断连前也可能已经更新了部分引用，不复用写入期间的快照。
      invalidateStatus()
    }
  }

  async function readStatuses({ workspaceId, fresh }, signal) {
    const scoped = workspaceId !== undefined
    const workspaces = scoped ? [getRegisteredWorkspace(ctx, workspaceId)] : registeredWorkspaces(ctx)
    const cacheKey = workspaces.map(({ id, path }) => `${id}\0${path}`).join('\n')
    if (!scoped && fresh !== true && statusCache !== undefined && statusCache.key === cacheKey && Date.now() - statusCache.at < statusCacheTtl) {
      return statusCache.value
    }
    // 其他工作区的 worktree 可能共享相同 Git 引用；局部实读也要使旧全量及在途回填失效。
    const generation = invalidateStatus()
    const groups = await mapLimit(workspaces, 12, async workspace => {
      try {
        const repositories = await discoverRepositories(workspace, signal)
        return repositories.map(repository => ({ workspaceId: workspace.id, repository }))
      } catch (error) {
        if (signal?.aborted) throw error
        return [{ workspaceId: workspace.id, repository: { repositoryId: '.', name: '工作区' }, error }]
      }
    })
    // 仓库之间并行但限制并发：一次打开总览可能有几十个仓库，串行会明显变慢。
    const result = await mapLimit(groups.flat(), 12, async ({ workspaceId, repository, error }) => {
      const row = { workspaceId, repositoryId: repository.repositoryId, name: repository.name }
      try {
        if (error) throw error
        return { ...row, ...await statusOfRepository(repository, signal) }
      } catch (error) {
        if (signal?.aborted) throw error
        // 单个仓库不可用时保留其余仓库，前端据此显示该仓库异常。
        return { ...row, unavailable: true, reason: error instanceof GitActionError ? error.message : '无法读取仓库状态。' }
      }
    })
    signal?.throwIfAborted()
    if (scoped) invalidateStatus()
    else if (generation === statusGeneration) statusCache = { at: Date.now(), key: cacheKey, value: result }
    return result
  }

  async function perform(data, signal, progress = () => {}) {
    try {
      if (data.action === 'status') {
        const rows = await readStatuses(data, signal)
        // 只缓存 Git 快照，避免登记发布与基准持久化之间的窗口污染 MR 目标。
        const metadata = await readMetadata(workspaceMeta, signal)
        const repositories = rows.map(row => row.unavailable ? row : { ...row, ...metadata(row.workspaceId, row.repositoryId) })
        return { state: 'ready', repositories }
      }

      progress('repository')
      const { workspace, repository } = await findRepository(ctx, data.workspaceId, data.repositoryId, signal)
      const root = await trustedRepository(repository, signal)
      const tokenFor = (action, ...details) => createHmac('sha256', tokenKey)
        .update(JSON.stringify([action, workspace.id, repository.repositoryId, root, ...details])).digest('hex')

      if (data.action === 'fetch') {
        const requested = requestedRemote(data.remote)
        progress('remote')
        const upstream = requested === undefined ? singleRemoteUpstream(await upstreamOf(root, await currentBranch(root, signal), signal)) : null
        const { remote, remotes } = await chooseRemote(root, requested, upstream, signal)
        if (remotes) return { state: 'choose-remote', remotes }
        progress('fetch', { remote })
        await writeGit(() => git(root, ['fetch', '--no-tags', '--no-recurse-submodules', '--', remote], {
          signal, timeout: 120_000, message: '抓取远端失败；请检查网络和仓库访问权限。',
        }))
        return { state: 'ready', result: { remote } }
      }
      if (data.action === 'push-preview' || data.action === 'push') {
        const requested = requestedRemote(data.remote)
        if (data.action === 'push') {
          requireToken(data.token)
          if (requested === undefined) return errorBody('input', '缺少已确认的推送远端。')
        }
        progress('remote')
        const details = await pushDetails(root, requested, signal)
        if (details.remotes) return { state: 'choose-remote', remotes: details.remotes }
        const { preview, url, trackingRef } = details
        const token = tokenFor('push', preview, url, trackingRef)
        if (data.action === 'push-preview') {
          progress('pushPreview', { remote: preview.remote, branch: preview.targetBranch })
          const counts = await compareTracking(root, preview.sourceCommit, trackingRef, signal)
          return { state: 'ready', preview: { ...preview, ...counts, token } }
        }
        verifyToken(data.token, token)
        const result = await writeGit(() => pushBranch(root, details, signal, progress))
        return { state: 'ready', result }
      }
      if (data.action === 'merge-preview' || data.action === 'merge') {
        if (data.action === 'merge') requireToken(data.token)
        const targetBranch = isText(data.targetBranch) ? data.targetBranch.trim() : 'test'
        const remote = requestedRemote(data.remote) ?? 'origin'
        const details = await mergeDetails(root, remote, targetBranch, signal, progress)
        const { preview, url, targetCommit } = details
        // 脏工作树不是合并内容；确认的是该提交和指定远端目标。
        const token = tokenFor('merge', remote, preview.sourceBranch, preview.sourceCommit, targetBranch, url, targetCommit)
        if (data.action === 'merge-preview') {
          if (data.simulate === true) preview.alreadyUpToDate = await simulateMerge(root, details, signal, progress)
          return { state: 'ready', preview: { ...preview, token } }
        }
        verifyToken(data.token, token)
        const result = await writeGit(() => mergeAndPush(root, details, signal, progress))
        return { state: 'ready', result }
      }
      if (data.action === 'mr' || data.action === 'mr-open-or-create' || data.action === 'delivery-status') {
        const allowCreate = data.action === 'mr-open-or-create'
        const delivery = data.action === 'delivery-status'
        if (!allowCreate && data.create === true) return errorBody('input', '旧版 MR 创建请求不再支持。')
        if ((allowCreate || delivery) && !isText(data.expectedBranch)) return errorBody('input', '缺少要查询或创建 MR 的本地分支。')
        const metadata = await readMetadata(workspaceMeta, signal)
        const { baseBranch, metadataError } = metadata(workspace.id, repository.repositoryId)
        if (metadataError) throw new GitActionError('metadata_unavailable', '无法读取仓库基准分支，请先检查工作区元数据。')
        const { branch: sourceBranch, sourceCommit } = delivery ? { branch: await currentBranch(root, signal) } : await readRepositoryState(root, signal)
        if (allowCreate || delivery) requireExpectedBranch(data.expectedBranch, sourceBranch)
        const details = await mergeRequestDetails(root, baseBranch, sourceBranch, signal, progress)
        if (delivery) {
          const mr = await deliveryStatus(details, signal, progress)
          requireExpectedBranch(data.expectedBranch, await currentBranch(root, signal))
          return { state: 'ready', sourceBranch, remoteSourceBranch: details.remoteSourceBranch, targetBranch: details.targetBranch, mr }
        }
        let mr = await findMergeRequest(details, signal, progress)
        if (mr === null && allowCreate) {
          requireSource({ branch: sourceBranch, sourceCommit })
          const { remote, remoteSourceBranch, targetBranch, url } = details
          progress('mrSource', { remote, branch: remoteSourceBranch })
          const remoteCommit = await remoteCommitOf(root, url, `refs/heads/${remoteSourceBranch}`, signal)
          if (remoteCommit === null) {
            throw new GitActionError('source_unpublished', '源分支尚未发布到这个远端，无法创建 MR。')
          }
          // 查询期间即便分支名没变，也可能已提交新内容。确认时重新查询两端，不能因恰好同步而绕过旧令牌检查。
          const current = await readRepositoryState(root, signal)
          requireExpectedBranch(data.expectedBranch, current.branch)
          if (current.sourceCommit !== sourceCommit) throw stalePreview()
          const title = isText(data.title) ? data.title.trim().slice(0, 120) : (workspace.title || repository.name)
          const preview = { sourceBranch, sourceCommit, remote, remoteSourceBranch, remoteCommit, targetBranch }
          const token = tokenFor('mr-open-or-create', preview, url, title)
          if (data.token !== undefined) {
            requireToken(data.token)
            verifyToken(data.token, token)
          } else if (remoteCommit !== sourceCommit) {
            progress('mrRemoteDiffers', { localCommit: sourceCommit.slice(0, 8), remoteCommit: remoteCommit.slice(0, 8) }, 'warn')
            return { state: 'ready', preview: { ...preview, token } }
          }
          mr = await createMergeRequest(details, title, signal, progress)
        }
        return { state: 'ready', sourceBranch, mr }
      }
      return errorBody('input', '不支持的操作。')
    } catch (error) {
      const failure = signal?.aborted ? describe({ name: 'AbortError' }) : describe(error)
      return errorBody(failure.code, failure.message)
    }
  }

  ctx.connection.fetch.register({
    path: gitRoute,
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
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
      if (data.action === 'status' && data.workspaceId !== undefined && !isText(data.workspaceId)) {
        return refused('input', '工作区无效。')
      }
      if (data.action !== 'status' && (!isText(data.workspaceId) || !isText(data.repositoryId))) {
        return refused('input', '缺少工作区或仓库。')
      }

      const signal = abortSignalOf(request.signal)
      if (data.action !== 'status' && acceptsNdjson(request.headers.get('accept'))) {
        return ndjson(signal, (streamSignal, progress) => perform(data, streamSignal, progress))
      }
      const result = await perform(data, signal)
      return json(result, result.state === 'error' ? (result.code === 'cancelled' ? 499 : 400) : 200)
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
