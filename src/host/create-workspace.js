import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import fs from 'node:fs/promises'
import { devNull } from 'node:os'
import { basename, delimiter, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

const messages = {
  invalid_request: '请填写需求名称并选择至少一个仓库。',
  invalid_root: '独立工作区根目录不可用，或位于所选仓库内。',
  invalid_repository: '请选择可访问的本地非裸 Git 工作树根目录。',
  git_unavailable: '无法运行本机 Git。',
  no_local_branches: '所选仓库没有可用的本地分支。',
  invalid_branch: '请填写有效的本地分支短名。',
  base_not_found: '所选基准不是可用的本地分支。',
  remote_missing: '所选仓库没有可用的远程仓库，无法获取远端最新基准；可取消勾选「从远端获取最新基准」后使用本地基准。',
  remote_base_fetch_failed: '无法从远端获取所选基准分支的最新提交，请检查网络、远端分支名与访问权限，或取消勾选后使用本地基准。',
  branch_conflict: '新分支已存在或与本地分支的路径冲突。',
  duplicate_repository: '同一个 Git 仓库不能重复选择。',
  directory_conflict: '工作区或其仓库子目录发生冲突。',
  repository_changed: '创建期间 Git 仓库或工作树发生变化。',
  copy_unavailable: '所选工作区不可用，或没有可复制的 Git 仓库。',
  copy_repository_unavailable: '无法读取来源的仓库配置，或找不到可用的原始 Git 仓库。',
  cleanup_unavailable: '无法核实工作区或读取基准记录，请手动检查。',
  create_failed: '创建独立工作区失败。',
  publish_failed: '登记独立工作区失败。',
}

export class WorkspaceCreateError extends Error {
  constructor(code, residual = []) {
    super(messages[code])
    this.name = 'WorkspaceCreateError'
    this.code = code
    this.residual = residual
  }
}

const safeConfig = [
  `core.hooksPath=${devNull}`, 'core.fsmonitor=false', 'core.ignoreStat=false',
  `core.attributesFile=${devNull}`, 'core.sparseCheckout=false',
  'maintenance.auto=false', 'gc.auto=0', 'submodule.recurse=false',
  'worktree.useRelativePaths=false',
].flatMap(value => ['-c', value])

async function git(path, args, overrides = [], admin, signal) {
  signal?.throwIfAborted()
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  const searchPath = (env.PATH ?? '').split(delimiter).filter(isAbsolute).join(delimiter)
  if (!searchPath) throw new WorkspaceCreateError('git_unavailable')
  Object.assign(env, {
    PATH: searchPath,
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: devNull, GIT_ATTR_NOSYSTEM: '1',
    GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '',
    GIT_NO_REPLACE_OBJECTS: '1', GIT_TERMINAL_PROMPT: '0',
    GIT_COMMITTER_NAME: 'DeepSeek Harness', GIT_COMMITTER_EMAIL: 'dsh@localhost',
  })
  if (overrides.length) env.GIT_CONFIG_COUNT = String(overrides.length)
  for (const [i, [key, value]] of overrides.entries()) {
    env[`GIT_CONFIG_KEY_${i}`] = key
    env[`GIT_CONFIG_VALUE_${i}`] = value
  }
  const scope = admin ? [`--git-dir=${admin}`, `--work-tree=${path}`] : []
  return new Promise((resolveOutput, reject) => {
    const child = spawn('git', ['--no-pager', ...safeConfig, '-C', path, ...scope, ...args], { env, stdio: ['ignore', 'pipe', 'ignore'], signal })
    const output = []
    child.stdout.setEncoding('utf8').on('data', chunk => output.push(chunk))
    child.once('error', () => reject(signal?.aborted ? signal.reason : new WorkspaceCreateError('git_unavailable')))
    child.once('close', code => {
      if (code === 0) resolveOutput(output.join(''))
      else reject(new Error('Git 操作失败。'))
    })
  })
}

function errorAs(error, code) {
  return error instanceof WorkspaceCreateError ? error : new WorkspaceCreateError(code)
}

function repositoryError(code, path, field) {
  const error = new WorkspaceCreateError(code)
  error.repository = path
  if (field) error.field = field
  return error
}

const line = text => text.replace(/\n$/, '')
const folded = text => text.normalize('NFD').toLowerCase()
const absolute = path => typeof path === 'string' && !path.includes('\0') && isAbsolute(path)
const identity = path => fs.lstat(path, { bigint: true })
const sameDirectory = (a, b) => a?.isDirectory() && b?.isDirectory() && a.dev === b.dev && a.ino === b.ino

async function present(path) {
  try {
    return await identity(path)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

function within(parent, child) {
  const suffix = relative(folded(parent), folded(child))
  return !isAbsolute(suffix) && suffix !== '..' && !suffix.startsWith(`..${sep}`)
}

async function repositoryScope(input, { signal, expectedPath } = {}) {
  if (!absolute(input)) throw new WorkspaceCreateError('invalid_repository')
  try {
    const path = await fs.realpath(input)
    if (expectedPath !== undefined && path !== expectedPath) throw new WorkspaceCreateError('invalid_repository')
    const pathId = await identity(path)
    const prefix = 'false\ntrue\n'
    const scope = await git(path, ['rev-parse', '--is-bare-repository', '--is-inside-work-tree', '--show-toplevel'], [], undefined, signal)
    if (!scope.startsWith(prefix) || !sameDirectory(pathId, await fs.stat(line(scope.slice(prefix.length)), { bigint: true }))) {
      throw new WorkspaceCreateError('invalid_repository')
    }
    const commonDir = await fs.realpath(line(await git(path, ['rev-parse', '--path-format=absolute', '--git-common-dir'], [], undefined, signal)))
    const commonId = await identity(commonDir)
    if (!commonId.isDirectory()) throw new WorkspaceCreateError('invalid_repository')
    return { path, pathId, name: basename(path), commonDir, commonId }
  } catch (error) {
    signal?.throwIfAborted()
    throw errorAs(error, 'invalid_repository')
  }
}

export async function inspectRepositoryIdentity(input, { signal } = {}) {
  const { path, name, commonDir } = await repositoryScope(input, { signal })
  return { path, name, commonDir }
}

const headRef = branch => `refs/heads/${branch}`
const shortBranch = branch => typeof branch === 'string' && branch !== '' && branch !== '@' &&
  !branch.startsWith('-') && !branch.startsWith('refs/') && !branch.includes('\0') && !branch.includes('@{')

async function localRefs(path, { admin, objectType = false, signal } = {}) {
  const format = '%(refname:strip=2)%00%(objectname)%00%(symref)' + (objectType ? '%00%(objecttype)' : '')
  const refs = await git(path, ['for-each-ref', `--format=${format}`, 'refs/heads/'], [], admin, signal)
  return new Map(refs.split('\n').filter(Boolean).map(record => {
    const [name, oid, symref, type] = record.split('\0')
    return [name, { oid, symref, type }]
  }))
}

function localBranches(refs) {
  const branches = [...refs.keys()].filter(branch => shortBranch(branch) && !refs.get(branch).symref).sort()
  if (!branches.length) throw new WorkspaceCreateError('no_local_branches')
  return branches
}

function repositoryChoice(path, name, branches, fallback) {
  return { path, name, branches, suggestedBase: ['master', 'main', fallback].find(branch => branches.includes(branch)) ?? branches[0] }
}

export async function inspectRepository(input, { signal, expectedPath } = {}) {
  const { path, name } = await repositoryScope(input, { signal, expectedPath })
  try {
    const branches = localBranches(await localRefs(path, { signal }))
    return repositoryChoice(path, name, branches)
  } catch (error) {
    signal?.throwIfAborted()
    throw errorAs(error, 'invalid_repository')
  }
}

async function validateBranch(path, branch, field) {
  try {
    if (shortBranch(branch) && line(await git(path, ['check-ref-format', '--branch', branch])) === branch) return
  } catch (error) {
    if (error instanceof WorkspaceCreateError) throw error
  }
  throw repositoryError('invalid_branch', path, field)
}

const fetchSafeConfig = [
  `core.hooksPath=${devNull}`, 'maintenance.auto=false', 'gc.auto=0', 'submodule.recurse=false',
].flatMap(value => ['-c', value])

const scopedFetchEnv = ['HOME', 'PATH', 'USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'LANG', 'LC_ALL', 'SSH_AUTH_SOCK']

function gitRemoteFetch(path, args, timeoutMs = 120_000) {
  const env = Object.fromEntries(scopedFetchEnv
    .filter(name => process.env[name] !== undefined).map(name => [name, process.env[name]]))
  env.PATH ??= '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin'
  env.GIT_TERMINAL_PROMPT = '0'
  return new Promise((resolveOutput, reject) => {
    const child = spawn('git', ['--no-pager', ...fetchSafeConfig, '-C', path, ...args], {
      env, stdio: ['ignore', 'pipe', 'ignore'],
    })
    const output = []
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
    }, timeoutMs)
    child.stdout.setEncoding('utf8').on('data', chunk => output.push(chunk))
    child.once('error', () => {
      clearTimeout(timer)
      reject(new WorkspaceCreateError('git_unavailable'))
    })
    child.once('close', code => {
      clearTimeout(timer)
      if (!timedOut && code === 0) resolveOutput(output.join(''))
      else reject(new Error('Git 远端抓取失败。'))
    })
  })
}

async function resolveRemoteForBase(path, base) {
  let remotes = []
  try {
    remotes = (await git(path, ['remote'])).split('\n').filter(Boolean)
  } catch (error) {
    if (error instanceof WorkspaceCreateError) throw error
  }
  if (!remotes.length) throw repositoryError('remote_missing', path, 'base')
  let configuredRemote = ''
  try {
    configuredRemote = line(await git(path, ['config', '--get', `branch.${base}.remote`]))
  } catch { /* 未配置上游远端 */ }
  let remote = ''
  let remoteBranch = base
  if (configuredRemote && configuredRemote !== '.' && remotes.includes(configuredRemote)) {
    remote = configuredRemote
    try {
      const mergeRefs = (await git(path, ['config', '--null', '--get-all', `branch.${base}.merge`])).split('\0').slice(0, -1)
      if (mergeRefs.length === 1 && mergeRefs[0].startsWith('refs/heads/')) {
        const candidate = mergeRefs[0].slice('refs/heads/'.length)
        if (shortBranch(candidate)) remoteBranch = candidate
      }
    } catch { /* 未配置上游 merge ref 时回退同名分支 */ }
  } else if (remotes.includes('origin')) {
    remote = 'origin'
  } else if (remotes.length === 1) {
    remote = remotes[0]
  } else {
    throw repositoryError('remote_missing', path, 'base')
  }
  return { remote, remoteBranch }
}

async function fetchRemoteBaseCommit(project, base) {
  const { remote, remoteBranch } = await resolveRemoteForBase(project.path, base)
  const trackingRef = `refs/remotes/${remote}/${remoteBranch}`
  try {
    await gitRemoteFetch(project.path, ['fetch', '--no-tags', '--no-recurse-submodules', '--', remote, `+refs/heads/${remoteBranch}:${trackingRef}`])
    const oid = line(await git(project.path, ['rev-parse', '--verify', '--quiet', `${trackingRef}^{commit}`]))
    if (oid && line(await git(project.path, ['cat-file', '-t', oid])) === 'commit') return oid
  } catch (error) {
    if (error instanceof WorkspaceCreateError) throw error
  }
  throw repositoryError('remote_base_fetch_failed', project.path, 'base')
}

async function baseOid(path, refs, base) {
  const ref = refs.get(base)
  try {
    if (ref && !ref.symref && line(await git(path, ['cat-file', '-t', ref.oid])) === 'commit') return ref.oid
  } catch (error) {
    if (error instanceof WorkspaceCreateError) throw error
  }
  throw repositoryError('base_not_found', path, 'base')
}

function branchConflicts(refs, branch) {
  const requested = folded(branch)
  return [...refs.keys()].some(name => {
    const existing = folded(name)
    return existing === requested || existing.startsWith(`${requested}/`) || requested.startsWith(`${existing}/`)
  })
}

async function planRoot(input) {
  if (!absolute(input)) throw new WorkspaceCreateError('invalid_root')
  let cursor = resolve(input)
  const missing = []
  try {
    for (;;) {
      const entry = await present(cursor)
      if (entry) {
        const anchor = await fs.realpath(cursor)
        const id = await identity(anchor)
        const path = join(anchor, ...missing)
        if (!id.isDirectory() || path === dirname(path)) throw new WorkspaceCreateError('invalid_root')
        return { anchor, id, missing, path }
      }
      missing.unshift(basename(cursor))
      cursor = dirname(cursor)
    }
  } catch (error) {
    throw errorAs(error, 'invalid_root')
  }
}

async function ensureRoot(root) {
  try {
    if (!sameDirectory(root.id, await identity(root.anchor))) throw new WorkspaceCreateError('invalid_root')
    let cursor = root.anchor
    for (const part of root.missing) {
      cursor = join(cursor, part)
      try {
        await fs.mkdir(cursor, { mode: 0o700 })
      } catch (error) {
        // 另一个并发创建可以建立相同的共享父目录，但不能替换为符号链接。
        if (error.code !== 'EEXIST') throw error
      }
      if (!(await identity(cursor)).isDirectory()) throw new WorkspaceCreateError('invalid_root')
    }
  } catch (error) {
    throw errorAs(error, 'invalid_root')
  }
}

const workspaceFolder = /^workspace-[\da-fA-F]{8}-(?:[\da-fA-F]{4}-){3}[\da-fA-F]{12}$/
const directChild = (parent, path) => absolute(path) && path !== parent && join(parent, basename(path)) === path

function requireCopy(condition) {
  if (!condition) throw new Error('无法核实工作区复制来源。')
}

async function copyRoot(input) {
  const root = await planRoot(input)
  return root.missing.length ? null : { path: root.path, id: root.id, input: resolve(input) }
}

async function directoryMatches({ path, id }, checkContents = false) {
  const current = await identity(path)
  return sameDirectory(id, current) && (!checkContents || id.mtimeNs === current.mtimeNs) && await fs.realpath(path) === path
}

async function requireCopyLocation(root, source) {
  if (root) requireCopy(await directoryMatches(root) && await fs.realpath(root.input) === root.path)
  requireCopy(await directoryMatches(source, true))
}

async function copyDirectory(path) {
  const id = await identity(path)
  requireCopy(id.isDirectory() && await fs.realpath(path) === path)
  return { path, id }
}

async function readCopyFile(path) {
  // 不读取符号链接，也不因目录被替换为管道而阻塞。
  const file = await fs.open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const id = await file.stat({ bigint: true })
    requireCopy(id.isFile())
    const value = (await file.readFile('utf8')).replace(/[\r\n]+$/, '')
    requireCopy(value && !value.includes('\0'))
    return { path, id, value }
  } finally {
    await file.close()
  }
}

async function requireCopyFile({ path, id }) {
  const current = await identity(path)
  requireCopy(current.isFile() && current.dev === id.dev && current.ino === id.ino && current.ctimeNs === id.ctimeNs)
}

async function listedCopyDirectories(root, manifest) {
  const { folders } = JSON.parse(manifest.value)
  requireCopy(Array.isArray(folders) && folders.length > 0)
  const paths = new Set()
  for (const folder of folders) {
    const path = folder?.path
    requireCopy(typeof path === 'string' && path.trim() !== '' && !path.includes('\0'))
    paths.add(await fs.realpath(isAbsolute(path) ? path : `${root}${sep}${path}`))
  }
  return paths
}

async function resolveCopyGitLink(parent, target) {
  const path = resolve(parent, target)
  // realpath 也校验未做词法归一的路径，避免 `符号链接/..` 解析到不同目录。
  requireCopy(await fs.realpath(isAbsolute(target) ? target : `${parent}${sep}${target}`) === path)
  return path
}

async function requireCopyCheckout({ checkout, admin, common, links }) {
  requireCopy(await directoryMatches(checkout) && await directoryMatches(admin) && await directoryMatches(common))
  for (const link of links) await requireCopyFile(link)
}

async function requireGitCopyScope(path, admin, common, signal) {
  // 不用 --work-tree 覆盖 Git 的发现结果，否则会掩盖 core.worktree 重定向。
  const scope = await git(path, [
    'rev-parse', '--is-bare-repository', '--is-inside-work-tree', '--show-toplevel',
    '--absolute-git-dir', '--path-format=absolute', '--git-common-dir',
  ], [], undefined, signal)
  requireCopy(scope === `false\ntrue\n${path}\n${admin}\n${common}\n`)
}

async function inspectCopyCheckout(checkout, marker, allowMain, signal) {
  requireCopy(await directoryMatches(checkout))
  const dotGitPath = join(checkout.path, '.git')
  if (allowMain && marker.isDirectory()) {
    const admin = await copyDirectory(dotGitPath)
    return { checkout, admin, common: admin, links: [], linked: false }
  }
  requireCopy(marker.isFile())
  const dotGit = await readCopyFile(dotGitPath)
  const prefix = 'gitdir: '
  requireCopy(dotGit.value.startsWith(prefix) && dotGit.value.length > prefix.length)
  const adminPath = await resolveCopyGitLink(checkout.path, dotGit.value.slice(prefix.length))
  const commonPath = dirname(dirname(adminPath))
  requireCopy(dirname(adminPath) === join(commonPath, 'worktrees'))
  const admin = await copyDirectory(adminPath)
  const common = await copyDirectory(commonPath)
  const gitdir = await readCopyFile(join(admin.path, 'gitdir'))
  const commondir = await readCopyFile(join(admin.path, 'commondir'))
  requireCopy(await resolveCopyGitLink(admin.path, gitdir.value) === dotGit.path &&
    await resolveCopyGitLink(admin.path, commondir.value) === common.path)
  const tree = { checkout, admin, common, links: [dotGit, gitdir, commondir], linked: true }
  // 配对 .git 与反向指针；仅靠 worktree list 的路径无法确认同库的哪个 admin 指向此目录。
  await requireCopyCheckout(tree)
  await requireGitCopyScope(checkout.path, admin.path, common.path, signal)
  await git(checkout.path, ['rev-parse', '--verify', 'HEAD^{commit}'], [], admin.path, signal)
  return tree
}

const listedWorktreePath = record => record?.[0]?.startsWith('worktree ') ? record[0].slice('worktree '.length) : undefined

export async function inspectWorkspaceCopy(input, path) {
  let root, source, repository
  try {
    requireCopy(absolute(path))
    source = await copyDirectory(path)
    // 仅插件自己的需求目录使用原有专属约束；普通已登记路径不依赖专属根存在。
    if (workspaceFolder.test(basename(path))) {
      const workspaceRoot = await copyRoot(input)
      if (workspaceRoot && directChild(workspaceRoot.path, path)) root = workspaceRoot
    }
    await requireCopyLocation(root, source)
    const sourceMarker = await present(join(source.path, '.git'))
    // 既有多根工作区可能明确引用外部仓库；只读取目录列表，不加载任务、运行配置或编辑器设置。
    const manifestPath = join(source.path, 'workspace.code-workspace')
    let manifest, declared
    if (!root && !sourceMarker && await present(manifestPath)) {
      repository = manifestPath
      manifest = await readCopyFile(manifestPath)
      declared = await listedCopyDirectories(source.path, manifest)
    }
    // 普通 Git 根本身就是复制单位，不扫描子模块等源码目录。
    const entries = declared ?? (sourceMarker ? [source.path] : (await fs.readdir(source.path)).sort().map(name => join(source.path, name)))
    await requireCopyLocation(root, source)
    const groups = []
    for (const entry of entries) {
      repository = entry
      const id = entry === source.path ? source.id : await identity(entry)
      // 普通工作区不跟随软链接；专属需求下不能把被替换的工作树当作普通文件。
      if (root) requireCopy(!id.isSymbolicLink() && entry !== source.path)
      if (!id.isDirectory()) {
        requireCopy(!declared)
        continue
      }
      const marker = entry === source.path ? sourceMarker : await present(join(entry, '.git'))
      if (!marker) {
        requireCopy(!declared)
        continue
      }
      const tree = await inspectCopyCheckout({ path: entry, id }, marker, !root)
      const group = groups.find(([first]) => sameDirectory(first.common.id, tree.common.id))
      if (group) group.push(tree)
      else groups.push([tree])
    }
    repository = undefined
    requireCopy(groups.length)
    const choices = []
    for (const trees of groups) {
      const [tree] = trees
      const { checkout, admin, common } = tree
      repository = checkout.path
      await requireCopyCheckout(tree)
      const [mainRecord, ...linked] = await listWorktrees(checkout, admin.path)
      const pending = new Set(trees.filter(tree => tree.linked).map(({ checkout }) => checkout.path))
      for (const record of linked) {
        const candidate = listedWorktreePath(record)
        if (!(declared ? declared.has(candidate) : sourceMarker ? candidate === source.path : directChild(source.path, candidate))) continue
        repository = candidate
        requireCopy(pending.delete(candidate) && !record.some(field => field === 'prunable' || field.startsWith('prunable ')))
      }
      if (pending.size) {
        repository = pending.values().next().value
        requireCopy(false)
      }
      repository = checkout.path
      const mainPath = listedWorktreePath(mainRecord)
      const knownMain = trees.find(tree => !tree.linked)?.checkout
      requireCopy(absolute(mainPath) && !mainRecord.includes('bare') &&
        (!root || (!within(root.path, mainPath) && !within(mainPath, root.path))) &&
        (!knownMain || knownMain.path === mainPath))
      const main = knownMain ?? await copyDirectory(mainPath)
      await requireGitCopyScope(main.path, common.path, common.path)
      const refs = await localRefs(main.path, { admin: common.path, objectType: true })
      const branches = localBranches(new Map([...refs].filter(([, ref]) => ref.type === 'commit')))
      requireCopy(await directoryMatches(main))
      const branchPrefix = 'branch refs/heads/'
      const mainBranch = mainRecord.find(field => field.startsWith(branchPrefix))?.slice(branchPrefix.length)
      choices.push(repositoryChoice(main.path, basename(main.path), branches, knownMain ? undefined : mainBranch))
    }
    for (const trees of groups) {
      for (const tree of trees) {
        repository = tree.checkout.path
        await requireCopyCheckout(tree)
      }
    }
    if (manifest) {
      repository = manifest.path
      await requireCopyFile(manifest)
    }
    repository = undefined
    await requireCopyLocation(root, source)
    return choices
  } catch {
    // 源已消失或被替换时，不把它误报成某个仓库故障。
    if (repository && source) {
      try { await requireCopyLocation(root, source) } catch { throw new WorkspaceCreateError('copy_unavailable') }
      throw repositoryError('copy_repository_unavailable', repository)
    }
    throw new WorkspaceCreateError('copy_unavailable')
  }
}

async function assertRepository(project) {
  try {
    const current = await repositoryScope(project.path)
    if (sameDirectory(current.pathId, project.pathId) && sameDirectory(current.commonId, project.commonId)) return
  } catch (error) {
    if (error.code === 'git_unavailable') throw error
  }
  throw new WorkspaceCreateError('repository_changed')
}

async function checkoutConfig({ checkout, admin }, signal) {
  // 必须从新工作树读取有效配置，以纳入指向新 gitdir / 新分支的条件 include。
  // 用 Git 的命令级配置（会传到其子进程）禁用 clean、smudge、process 及 required。
  const keys = await git(checkout, ['config', '--null', '--includes', '--name-only', '--list'], [], admin, signal)
  return [...new Set(keys.split('\0'))].filter(key => /^filter\..*\.(?:clean|smudge|process|required)$/s.test(key))
    .map(key => [key, key.endsWith('.required') ? 'false' : ''])
}

async function addCheckout(project, marker) {
  await assertRepository(project)
  try {
    // 空 old value 只允许新建；reflog 标记可以识别之后同 OID 上被删掉又重建的分支。
    await git(project.path, ['update-ref', '--no-deref', '--create-reflog', '-m', marker, project.ref, project.baseCommit, ''])
    project.branchCreated = true
  } catch (error) {
    if (!(error instanceof WorkspaceCreateError) && branchConflicts(await localRefs(project.path), project.branch)) {
      throw repositoryError('branch_conflict', project.path, 'branch')
    }
    throw error
  }
  try {
    await fs.mkdir(project.checkout, { mode: 0o700 })
  } catch (error) {
    if (error.code === 'EEXIST') throw new WorkspaceCreateError('directory_conflict')
    throw error
  }
  project.reserved = true
  project.checkoutId = await identity(project.checkout)
  project.addAttempted = true
  await git(project.path, ['worktree', 'add', '--no-checkout', '--no-guess-remote', '--', project.checkout, project.branch])
  const admin = await fs.realpath(line(await git(project.checkout, ['rev-parse', '--absolute-git-dir'])))
  const worktrees = join(project.commonDir, 'worktrees')
  if (admin === worktrees || !within(worktrees, admin)) throw new WorkspaceCreateError('repository_changed')
  project.admin = admin
  project.adminId = await identity(admin)
  await assertCheckout(project)
  // 两步建立工作树使 checkout 前可以禁用仅在新分支上有效的配置。-m -u 不强制覆盖现有文件。
  await git(project.checkout, ['read-tree', '-m', '-u', '--', project.baseCommit], await checkoutConfig(project), admin)
  await assertCheckout(project)
}

async function assertCheckout(project) {
  if (!sameDirectory(project.checkoutId, await identity(project.checkout)) ||
      !sameDirectory(project.adminId, await identity(project.admin)) ||
      project.admin !== await fs.realpath(line(await git(project.checkout, ['rev-parse', '--absolute-git-dir']))) ||
      project.commonDir !== await fs.realpath(line(await git(project.checkout, ['rev-parse', '--path-format=absolute', '--git-common-dir']))) ||
      project.ref !== line(await git(project.checkout, ['symbolic-ref', '--quiet', 'HEAD'])) ||
      project.baseCommit !== line(await git(project.checkout, ['rev-parse', '--verify', 'HEAD']))) {
    throw new WorkspaceCreateError('repository_changed')
  }
}

async function listWorktrees(project, admin, signal) {
  const output = await git(project.path, ['worktree', 'list', '--porcelain', '-z'], [], admin, signal)
  return output.split('\0\0').filter(Boolean).map(record => record.split('\0'))
}

async function checkCheckoutClean(project, overrides, signal) {
  const { checkout, admin } = project
  // 不应用 ignore 规则；连空的未知目录也保留。S 和小写标记可能隐藏本地改动。
  const files = await git(checkout, ['ls-files', '--stage', '--others', '--directory', '-v', '-z'], [], admin, signal)
  for (const file of files.split('\0')) {
    if (/^[?Sa-z]/.test(file)) return false
    if (!file.startsWith('H 160000 ')) continue
    // 子模块未被创建事务初始化；若后来有内容，不进入该子模块运行 Git。
    const target = resolve(checkout, file.slice(file.indexOf('\t') + 1))
    if (target === checkout || !within(checkout, target)) return false
    const entry = await present(target)
    if (entry && (!entry.isDirectory() || (await fs.readdir(target)).length)) return false
  }
  return !await git(checkout, ['-c', 'core.filemode=true', '-c', 'core.trustctime=true', '-c', 'core.checkStat=default',
    'status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignored', '--ignore-submodules=none'], overrides, admin, signal)
}

async function cleanupAhead(run, branch, head) {
  const format = '%(upstream)%00%(upstream:remotename)%00%(upstream:remoteref)'
  const [upstream, remote, ref] = line(await run(['for-each-ref', `--format=${format}`, headRef(branch)])).split('\0')
  if (!upstream?.startsWith('refs/remotes/') || !remote || remote === '.' || !ref?.startsWith('refs/heads/')) return null
  // 不联网。只有唯一的远端上游且本地确实有该跟踪引用，才有可比的提交数。
  const mergeRefs = await run(['config', '--null', '--get-all', `branch.${branch}.merge`])
  if (mergeRefs !== `${ref}\0`) return null
  const tracked = line(await run(['for-each-ref', '--format=%(refname)%00%(objectname)%00%(symref)', upstream]))
  const [name, oid, symref] = tracked.split('\0')
  if (name !== upstream || !oid || symref) return null
  return Number(await run(['rev-list', '--count', `${oid}..${head}`]))
}

async function inspectCleanupCheckout(path, marker, baseBranch, signal) {
  const checkout = await copyDirectory(path)
  const tree = await inspectCopyCheckout(checkout, await identity(join(path, '.git')), false, signal)
  const project = { checkout: path, admin: tree.admin.path }
  const run = args => git(path, args, [], project.admin, signal)
  const [main, ...linked] = await listWorktrees(checkout, project.admin, signal)
  const record = linked.find(item => listedWorktreePath(item) === path)
  requireCopy(main && !main.includes('bare') && record && !record.some(field => /^prunable(?: |$)/.test(field)))
  const branch = record.find(field => field.startsWith('branch refs/heads/'))?.slice('branch refs/heads/'.length) ?? null
  const head = record.find(field => field.startsWith('HEAD '))?.slice('HEAD '.length)
  requireCopy(head && (branch || record.includes('detached')))
  let managed = false
  if (branch && !record.some(field => /^locked(?: |$)/.test(field))) {
    // 只认分支最早保留下来的创建记录，不能只看最新一条（正常提交会追加 reflog）。
    const history = await run(['reflog', 'show', '--no-show-signature', '--format=%gs', headRef(branch)])
    managed = line(history).split('\n').at(-1) === marker
  }
  const clean = await checkCheckoutClean(project, await checkoutConfig(project, signal), signal)
  let ahead = null
  let merged = null
  if (line(await run(['rev-parse', '--is-shallow-repository'])) === 'false') {
    if (branch) ahead = await cleanupAhead(run, branch, head)
    if (baseBranch && baseBranch !== branch) {
      const base = (await localRefs(path, { admin: project.admin, signal })).get(baseBranch)
      if (base && !base.symref) merged = line(await run(['rev-list', '--max-count=1', `${base.oid}..${head}`])) === ''
    }
  }
  await requireCopyCheckout(tree)
  const current = (await listWorktrees(checkout, project.admin, signal)).find(item => listedWorktreePath(item) === path)
  requireCopy(current && current.join('\0') === record.join('\0'))
  return { name: basename(path), branch, managed, clean, ahead, baseBranch, merged }
}

/** 只核对登记目录及其直接子工作树，不从清单或基准记录解析目录，不清理任何内容。 */
export async function inspectWorkspaceCleanup(input, path, { readRepositories, signal }) {
  try {
    signal?.throwIfAborted()
    const source = await copyDirectory(path)
    const root = workspaceFolder.test(basename(path)) ? await copyRoot(input) : null
    if (!root || !directChild(root.path, path)) return { managed: false, extraFiles: false, repositories: [] }
    await requireCopyLocation(root, source)
    const records = await readRepositories()
    requireCopy(records && typeof records === 'object' && !Array.isArray(records))
    const expected = new Set(Object.keys(records))
    for (const name of expected) {
      // 元数据只提供名称和本地分支；不能用它指定路径，也不能向页面透传路径。
      const base = records[name]?.baseBranch
      requireCopy(name && name === basename(name) && name !== '.' && name !== '..' && shortBranch(base) && !base.startsWith('/'))
    }
    const marker = `DSH workspace ${basename(path).slice('workspace-'.length)}`
    const repositories = []
    let extraFiles = false
    const names = await fs.readdir(path)
    await requireCopyLocation(root, source)
    for (const name of [...new Set([...names, ...expected])].sort()) {
      signal?.throwIfAborted()
      const baseBranch = expected.has(name) ? records[name].baseBranch : null
      const entry = join(path, name)
      try {
        if (!expected.has(name) && (!(await identity(entry)).isDirectory() || !await present(join(entry, '.git')))) {
          extraFiles = true
          continue
        }
        repositories.push(await inspectCleanupCheckout(entry, marker, baseBranch, signal))
      } catch (error) {
        signal?.throwIfAborted()
        repositories.push({ name, branch: null, managed: false, clean: null, ahead: null, baseBranch, merged: null, unavailable: true })
      }
    }
    await requireCopyLocation(root, source)
    return { managed: repositories.length > 0 && repositories.every(row => row.managed), extraFiles, repositories }
  } catch (error) {
    signal?.throwIfAborted()
    throw new WorkspaceCreateError('cleanup_unavailable')
  }
}

async function removeCheckout(project) {
  const entry = await present(project.checkout)
  const registered = (await listWorktrees(project)).some(record => record.includes(`worktree ${project.checkout}`))
  const adminExists = project.admin && await present(project.admin)
  if (!entry && !registered && !adminExists) return
  if (!sameDirectory(project.checkoutId, entry)) throw new WorkspaceCreateError('repository_changed')
  if (!registered && !adminExists) {
    await fs.rmdir(project.checkout)
    return
  }
  if (!project.admin || !registered) throw new WorkspaceCreateError('repository_changed')
  await assertCheckout(project)
  const overrides = await checkoutConfig(project)
  if (!await checkCheckoutClean(project, overrides)) throw new WorkspaceCreateError('repository_changed')
  await git(project.path, ['worktree', 'remove', '--', project.checkout], overrides)
}

async function removeBranch(project, marker) {
  const ref = (await localRefs(project.path)).get(project.branch)
  if (!ref) return
  if (ref.symref || ref.oid !== project.baseCommit ||
      line(await git(project.path, ['reflog', 'show', '--no-show-signature', '-1', '--format=%gs', project.ref])) !== marker ||
      (await listWorktrees(project)).some(record => record.includes(`branch ${project.ref}`))) {
    throw new WorkspaceCreateError('repository_changed')
  }
  await git(project.path, ['update-ref', '--no-deref', '-d', project.ref, project.baseCommit])
}

async function rollback(projects, workspace, marker) {
  const residual = []
  for (const project of [...projects].reverse()) {
    try {
      if (!project.reserved && !project.branchCreated) continue
      await assertRepository(project)
      if (project.reserved) await removeCheckout(project)
      project.reserved = false
      if (project.branchCreated) await removeBranch(project, marker)
      project.branchCreated = false
    } catch {
      if (project.reserved) residual.push({ kind: project.addAttempted ? 'worktree' : 'directory', path: project.checkout, branch: project.branch })
      if (project.branchCreated) residual.push({ kind: 'branch', path: project.path, branch: project.branch })
    }
  }
  if (workspace.created) {
    try {
      const entry = await present(workspace.path)
      if (entry) {
        if (!sameDirectory(workspace.id, entry)) throw new WorkspaceCreateError('repository_changed')
        await fs.rmdir(workspace.path)
      }
    } catch {
      residual.push({ kind: 'directory', path: workspace.path })
    }
  }
  return residual
}

export async function createWorkspace(request) {
  const { root, name: inputName, repositories, publish, syncRemoteBase = false } = request ?? {}
  const name = typeof inputName === 'string' ? inputName.trim() : ''
  if (!name || /[\u0000-\u001f\u007f]/.test(name) || !Array.isArray(repositories) || !repositories.length || typeof publish !== 'function') {
    throw new WorkspaceCreateError('invalid_request')
  }
  const fetchRemote = syncRemoteBase === true
  const rootPlan = await planRoot(root)
  const uuid = randomUUID()
  const workspace = { path: join(rootPlan.path, `workspace-${uuid}`) }
  const marker = `DSH workspace ${uuid}`
  const projects = []
  const names = new Set()
  try {
    for (const selection of repositories) {
      const project = await repositoryScope(selection?.path)
      if (projects.some(previous => sameDirectory(previous.commonId, project.commonId))) {
        throw repositoryError('duplicate_repository', project.path)
      }
      if (within(project.path, rootPlan.path) || within(project.commonDir, rootPlan.path)) throw new WorkspaceCreateError('invalid_root')
      const folder = folded(project.name)
      if (!folder || folder === '.git' || names.has(folder)) throw repositoryError('directory_conflict', project.path)
      names.add(folder)
      const { base, branch } = selection
      await validateBranch(project.path, base, 'base')
      await validateBranch(project.path, branch, 'branch')
      const refs = await localRefs(project.path)
      if (![...refs].some(([name, ref]) => shortBranch(name) && !ref.symref)) {
        throw repositoryError('no_local_branches', project.path)
      }
      if (fetchRemote && branchConflicts(refs, branch)) throw repositoryError('branch_conflict', project.path, 'branch')
      const baseCommit = fetchRemote
        ? await fetchRemoteBaseCommit(project, base)
        : await baseOid(project.path, refs, base)
      if (!fetchRemote && branchConflicts(refs, branch)) throw repositoryError('branch_conflict', project.path, 'branch')
      projects.push({ ...project, base, branch, ref: headRef(branch), baseCommit, checkout: join(workspace.path, project.name) })
    }
    if (await present(workspace.path)) throw new WorkspaceCreateError('directory_conflict')
    await ensureRoot(rootPlan)
    try {
      await fs.mkdir(workspace.path, { mode: 0o700 })
    } catch (error) {
      if (error.code === 'EEXIST') throw new WorkspaceCreateError('directory_conflict')
      throw error
    }
    workspace.created = true
    workspace.id = await identity(workspace.path)
    for (const project of projects) {
      if (!sameDirectory(workspace.id, await identity(workspace.path))) throw new WorkspaceCreateError('repository_changed')
      try {
        await addCheckout(project, marker)
      } catch (error) {
        const failure = errorAs(error, 'create_failed')
        failure.repository ??= project.path
        throw failure
      }
    }
  } catch (error) {
    const failure = errorAs(error, 'create_failed')
    failure.residual = await rollback(projects, workspace, marker)
    throw failure
  }
  let workspaceId
  try {
    workspaceId = await publish({
      path: workspace.path, name,
      repositories: projects.map(({ checkout: path, path: sourcePath, name, branch, base, baseCommit, commonDir }) => (
        { path, sourcePath, name, branch, base, baseCommit, commonDir }
      )),
    })
    if (typeof workspaceId !== 'string' || !workspaceId.trim()) throw new WorkspaceCreateError('publish_failed')
  } catch {
    throw new WorkspaceCreateError('publish_failed', await rollback(projects, workspace, marker))
  }
  // publish 成功后已提交；调用方的后续打开会话操作不属于这个事务。
  return { workspaceId, path: workspace.path }
}
