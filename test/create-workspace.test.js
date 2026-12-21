import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import { devNull, tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { test } from 'node:test'
import {
  createWorkspace, inspectRepository, inspectWorkspaceCleanup, inspectWorkspaceCopy, WorkspaceCreateError,
} from '../src/host/create-workspace.js'

function git(path, ...args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)))
  Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: devNull, GIT_OPTIONAL_LOCKS: '0', GIT_ALLOW_PROTOCOL: '' })
  return execFileSync('git', ['-C', path, ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()
}

async function fixture(t) {
  const path = await fs.realpath(await fs.mkdtemp(join(tmpdir(), 'dsh-create-workspace-test-')))
  t.after(async () => {
    assert.equal(await fs.realpath(path), path)
    await fs.rm(path, { recursive: true })
  })
  return path
}

async function repo(parent, name, extra = {}) {
  const path = join(parent, name)
  await fs.mkdir(path, { recursive: true })
  git(path, 'init', '--initial-branch=main', '--template=')
  for (const [file, text] of Object.entries({ 'source.txt': 'baseline\n', ...extra })) await fs.writeFile(join(path, file), text)
  git(path, 'add', '--', '.')
  git(path, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@localhost', 'commit', '-m', 'baseline')
  return path
}

const selected = (path, branch = 'feature/task', base = 'main') => ({ path, branch, base })
const unexpectedPublish = () => assert.fail('不应调用发布')
const create = (root, repositories, publish = unexpectedPublish) => createWorkspace({ root, repositories, publish, name: '需求' })
const branchNames = path => git(path, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/').split('\n')
const expected = (code, residual = [], context = {}) => error => {
  assert.ok(error instanceof WorkspaceCreateError)
  assert.equal(error.code, code)
  assert.deepEqual(error.residual, residual)
  assert.doesNotMatch(error.message, /SENSITIVE_FIXTURE|stderr|Command failed/)
  for (const [key, value] of Object.entries(context)) assert.equal(error[key], value)
  return true
}

test('检查非裸本地工作树及本地分支，返回规范路径和稳定顺序', async t => {
  const parent = await fixture(t)
  const source = await repo(parent, '仓库 with spaces')
  await fs.mkdir(join(source, 'nested'))
  const alias = join(parent, 'alias')
  await fs.symlink(source, alias)
  git(source, 'branch', 'master')
  git(source, 'branch', 'a-local')
  git(source, 'tag', 'tag-only')
  git(source, 'update-ref', 'refs/remotes/origin/remote-only', git(source, 'rev-parse', 'HEAD'))
  assert.deepEqual(await inspectRepository(alias), {
    path: source, name: basename(source), branches: ['a-local', 'main', 'master'], suggestedBase: 'master',
  })
  await assert.rejects(inspectRepository(join(source, 'nested')), expected('invalid_repository'))
  await assert.rejects(inspectRepository('relative'), expected('invalid_repository'))
  const bare = join(parent, 'bare')
  git(parent, 'init', '--bare', '--template=', bare)
  await assert.rejects(inspectRepository(bare), expected('invalid_repository'))
  const unborn = join(parent, 'unborn')
  git(parent, 'init', '--initial-branch=main', '--template=', unborn)
  await assert.rejects(inspectRepository(unborn), expected('no_local_branches'))
})

test('为每个仓库从显式基准建独立工作树，源检出与暂存区不变', async t => {
  const parent = await fixture(t)
  const alpha = await repo(parent, '仓库 α')
  const beta = await repo(parent, '仓库 β')
  git(alpha, 'branch', 'base/local')
  await fs.writeFile(join(alpha, 'source.txt'), 'newest main\n')
  git(alpha, 'add', '--', 'source.txt')
  git(alpha, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@localhost', 'commit', '-m', 'main update')
  await fs.writeFile(join(alpha, 'source.txt'), 'staged edit\n')
  git(alpha, 'add', '--', 'source.txt')
  await fs.writeFile(join(alpha, 'source.txt'), 'unstaged edit\n')
  await fs.writeFile(join(alpha, 'untracked.txt'), 'keep source\n')
  const originalIndex = await fs.readFile(join(alpha, '.git', 'index'))
  const originalStatus = git(alpha, 'status', '--porcelain=v1', '-z')
  const alphaHead = git(alpha, 'rev-parse', 'HEAD')
  const baseCommit = git(alpha, 'rev-parse', 'refs/heads/base/local')
  const betaCommit = git(beta, 'rev-parse', 'HEAD')
  const root = join(parent, 'DSH', 'workspaces')
  let published
  const result = await createWorkspace({
    root, name: '  ../显示名/新需求  ',
    repositories: [selected(alpha, 'feature/需求', 'base/local'), selected(beta, 'feature/second')],
    async publish(value) {
      published = value
      for (const repository of value.repositories) {
        assert.equal(git(repository.path, 'symbolic-ref', '--short', 'HEAD'), repository.branch)
        assert.equal(git(repository.path, 'rev-parse', 'HEAD'), repository.baseCommit)
        assert.equal(await fs.readFile(join(repository.path, 'source.txt'), 'utf8'), 'baseline\n')
      }
      return 'workspace-id'
    },
  })
  assert.equal(result.workspaceId, 'workspace-id')
  assert.equal(dirname(result.path), root)
  assert.match(basename(result.path), /^workspace-[a-f0-9-]+$/)
  assert.deepEqual(published, {
    path: result.path, name: '../显示名/新需求',
    repositories: [
      { path: join(result.path, basename(alpha)), sourcePath: alpha, name: basename(alpha), branch: 'feature/需求', base: 'base/local', baseCommit, commonDir: join(alpha, '.git') },
      { path: join(result.path, basename(beta)), sourcePath: beta, name: basename(beta), branch: 'feature/second', base: 'main', baseCommit: betaCommit, commonDir: join(beta, '.git') },
    ],
  })
  assert.equal(git(alpha, 'symbolic-ref', 'HEAD'), 'refs/heads/main')
  assert.equal(git(alpha, 'rev-parse', 'HEAD'), alphaHead)
  assert.equal(git(alpha, 'rev-parse', 'refs/heads/base/local'), baseCommit)
  assert.equal(git(alpha, 'status', '--porcelain=v1', '-z'), originalStatus)
  assert.deepEqual(await fs.readFile(join(alpha, '.git', 'index')), originalIndex)
  assert.equal(await fs.readFile(join(alpha, 'source.txt'), 'utf8'), 'unstaged edit\n')
  assert.equal(await fs.readFile(join(alpha, 'untracked.txt'), 'utf8'), 'keep source\n')
  assert.equal(git(alpha, 'stash', 'list'), '')
  assert.equal(git(beta, 'status', '--porcelain=v1'), '')
})

test('在写入前拒绝已有分支、分支前缀冲突和非显式本地基准', async t => {
  const parent = await fixture(t)
  const alpha = await repo(parent, 'alpha')
  const beta = await repo(parent, 'beta')
  const root = join(parent, 'not-created')
  git(beta, 'branch', 'existing/child')
  git(beta, 'tag', 'tag-only')
  git(beta, 'update-ref', 'refs/remotes/origin/remote-only', git(beta, 'rev-parse', 'HEAD'))
  for (const [request, code, field] of [
    [selected(beta, 'EXISTING'), 'branch_conflict', 'branch'],
    [selected(beta, 'existing/child/new'), 'branch_conflict', 'branch'],
    [selected(beta, 'existing/child'), 'branch_conflict', 'branch'],
    [selected(beta, '--no-checkout'), 'invalid_branch', 'branch'],
    [selected(beta, '@{-1}'), 'invalid_branch', 'branch'],
    [selected(beta, 'new', 'refs/heads/main'), 'invalid_branch', 'base'],
    [selected(beta, 'new', 'main~1'), 'invalid_branch', 'base'],
    [selected(beta, 'new', 'tag-only'), 'base_not_found', 'base'],
    [selected(beta, 'new', 'origin/remote-only'), 'base_not_found', 'base'],
  ]) {
    await assert.rejects(create(root, [selected(alpha), request]), expected(code, [], { repository: beta, field }))
  }
  await assert.rejects(fs.lstat(root), { code: 'ENOENT' })
  assert.deepEqual(branchNames(alpha), ['main'])
  assert.deepEqual(branchNames(beta), ['existing/child', 'main'])
})

test('拒绝重复公共 Git 仓库、同名子目录与不独立的工作区根目录', async t => {
  const parent = await fixture(t)
  const source = await repo(parent, 'repo')
  const linked = join(parent, 'linked')
  git(source, 'worktree', 'add', '--detach', '--', linked, 'HEAD')
  const symlink = join(parent, 'alias')
  await fs.symlink(source, symlink)
  const other = await repo(parent, 'another/REPO')
  const root = join(parent, 'not-created')
  await assert.rejects(create(root, [selected(source), selected(linked)]), expected('duplicate_repository'))
  await assert.rejects(create(root, [selected(source), selected(symlink)]), expected('duplicate_repository'))
  await assert.rejects(create(root, [selected(source), selected(other)]), expected('directory_conflict'))
  await assert.rejects(create(join(source, 'inside'), [selected(source)]), expected('invalid_root'))
  await assert.rejects(fs.lstat(root), { code: 'ENOENT' })
  assert.deepEqual(branchNames(source), ['main'])
})

test('保护条件配置中的 hooks 和外部过滤器，不继承 Git 的环境重定向', async t => {
  const parent = await fixture(t)
  const source = await repo(parent, 'repo', { '.gitattributes': 'source.txt filter=fixture\n' })
  const other = await repo(parent, 'other-repo')
  const marker = join(parent, 'executed')
  const action = `printf MARKER > '${marker}'; cat`
  const hooks = join(parent, 'hooks')
  await fs.mkdir(hooks)
  for (const hook of ['post-checkout', 'post-index-change', 'reference-transaction', 'fsmonitor-watchman']) {
    await fs.writeFile(join(hooks, hook), `#!/bin/sh\n${action}\n`, { mode: 0o700 })
  }
  const include = join(parent, 'branch-config')
  for (const key of ['process', 'smudge', 'clean']) git(parent, 'config', '--file', include, `filter.fixture.${key}`, action)
  git(parent, 'config', '--file', include, 'filter.fixture.required', 'true')
  git(parent, 'config', '--file', include, 'core.worktree', other)
  await fs.writeFile(join(other, 'source.txt'), 'keep outside checkout\n')
  git(source, 'config', 'includeIf.onbranch:feature/task.path', include)
  git(source, 'config', 'core.hooksPath', hooks)
  git(source, 'config', 'core.fsmonitor', join(hooks, 'fsmonitor-watchman'))
  for (const [key, value] of Object.entries({
    GIT_DIR: join(other, '.git'), GIT_WORK_TREE: other, GIT_INDEX_FILE: join(parent, 'injected-index'),
    GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: hooks,
  })) {
    const previous = process.env[key]
    process.env[key] = value
    t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous })
  }
  const root = join(parent, 'workspaces')
  let published = false
  await assert.rejects(create(root, [selected(source)], async ({ repositories }) => {
    published = true
    const file = join(repositories[0].path, 'source.txt')
    assert.equal(await fs.readFile(file, 'utf8'), 'baseline\n')
    await fs.utimes(file, new Date(0), new Date(0)) // 状态检查不能因此运行 clean/process。
    throw new Error('SENSITIVE_FIXTURE')
  }), expected('publish_failed'))
  assert.equal(published, true)
  assert.equal(await fs.readFile(join(other, 'source.txt'), 'utf8'), 'keep outside checkout\n')
  await assert.rejects(fs.lstat(marker), { code: 'ENOENT' })
  await assert.rejects(fs.lstat(join(parent, 'injected-index')), { code: 'ENOENT' })
  assert.deepEqual(branchNames(source), ['main'])
  assert.deepEqual(branchNames(other), ['main'])
  assert.deepEqual(await fs.readdir(root), [])
})

test('读取分支所有权 reflog 时不执行仓库配置的签名验证程序', async t => {
  const parent = await fixture(t)
  const source = await repo(parent, 'repo')
  const marker = join(parent, 'verified')
  const signer = join(parent, 'fixture-gpg')
  // 只生成供 Git 成功识别的签名头；既不使用实际密钥，也不运行真实 GPG。
  await fs.writeFile(signer, `#!/bin/sh
case "$*" in
  *--verify*) printf MARKER > '${marker}'; exit 1 ;;
esac
cat >/dev/null
printf '%s\n' '[GNUPG:] SIG_CREATED D 1 10 00 0 0000000000' >&2
printf '%s\n' '-----BEGIN PGP SIGNATURE-----' 'fixture' '-----END PGP SIGNATURE-----'
`, { mode: 0o700 })
  git(source, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@localhost', '-c', `gpg.program=${signer}`,
    'commit', '-S', '--allow-empty', '-m', 'fixture signature')
  assert.match(git(source, 'cat-file', 'commit', 'HEAD'), /^gpgsig -----BEGIN PGP SIGNATURE-----/m)
  git(source, 'config', 'gpg.program', signer)
  git(source, 'config', 'log.showSignature', 'true')
  const root = join(parent, 'workspaces')
  await assert.rejects(create(root, [selected(source)], () => { throw new Error('SENSITIVE_FIXTURE') }), expected('publish_failed'))
  await assert.rejects(fs.lstat(marker), { code: 'ENOENT' })
  assert.deepEqual(branchNames(source), ['main'])
  assert.deepEqual(await fs.readdir(root), [])
})

test('发布失败清理所有本次干净产物，不清理共享根目录', async t => {
  const parent = await fixture(t)
  const root = join(parent, 'workspaces')
  const alpha = await repo(parent, 'alpha')
  const beta = await repo(parent, 'beta')
  let publishedPath
  await assert.rejects(create(root, [selected(alpha), selected(beta)], ({ path }) => {
    publishedPath = path
    throw new Error('SENSITIVE_FIXTURE')
  }), expected('publish_failed'))
  assert.ok(publishedPath)
  assert.deepEqual(await fs.readdir(root), [])
  for (const path of [alpha, beta]) {
    assert.deepEqual(branchNames(path), ['main'])
    assert.equal(git(path, 'worktree', 'list', '--porcelain', '-z').split('worktree ').length, 2)
  }
})

test('中途目录冲突只清理本批拥有的对象，并报告留存路径', async t => {
  const parent = await fixture(t)
  const alpha = await repo(parent, 'alpha')
  const beta = await repo(parent, 'beta')
  const root = join(parent, 'workspaces')
  const mkdir = fs.mkdir
  let unexpectedPath
  t.mock.method(fs, 'mkdir', async (path, options) => {
    if (dirname(dirname(path)) === root && basename(path) === 'beta') {
      unexpectedPath = path
      await mkdir(path, options)
      await fs.writeFile(join(path, 'keep'), '并发产物')
    }
    return mkdir(path, options)
  })
  await assert.rejects(create(root, [selected(alpha), selected(beta)]), error => {
    assert.ok(unexpectedPath)
    return expected('directory_conflict', [{ kind: 'directory', path: dirname(unexpectedPath) }], { repository: beta })(error)
  })
  assert.equal(await fs.readFile(join(unexpectedPath, 'keep'), 'utf8'), '并发产物')
  assert.deepEqual(await fs.readdir(dirname(unexpectedPath)), ['beta'])
  assert.deepEqual(branchNames(alpha), ['main'])
  assert.deepEqual(branchNames(beta), ['main'])
})

test('发布失败保留忽略文件、空目录和暂存改动，并报告残留', async t => {
  const parent = await fixture(t)
  const source = await repo(parent, 'repo', { '.gitignore': 'ignored\n' })
  for (const [branch, file, contents, stage] of [
    ['try/ignored', 'ignored', 'keep ignored'],
    ['try/empty', 'empty-user-folder'],
    ['try/staged', 'source.txt', 'keep staged', true],
  ]) {
    let workspace
    let checkout
    await assert.rejects(create(join(parent, 'workspaces'), [selected(source, branch)], async ({ path, repositories }) => {
      workspace = path
      checkout = repositories[0].path
      if (contents === undefined) await fs.mkdir(join(checkout, file))
      else await fs.writeFile(join(checkout, file), contents)
      if (stage) git(checkout, 'add', '--', file)
      throw new Error('SENSITIVE_FIXTURE')
    }), error => expected('publish_failed', [
      { kind: 'worktree', path: checkout, branch },
      { kind: 'branch', path: source, branch },
      { kind: 'directory', path: workspace },
    ])(error))
    assert.equal(git(checkout, 'symbolic-ref', '--short', 'HEAD'), branch)
    if (contents === undefined) assert.deepEqual(await fs.readdir(join(checkout, file)), [])
    else assert.equal(await fs.readFile(join(checkout, file), 'utf8'), contents)
  }
  assert.equal(git(source, 'status', '--porcelain=v1'), '')
})

test('不删除同一提交上被并发重建的分支', async t => {
  const parent = await fixture(t)
  const source = await repo(parent, 'repo')
  const root = join(parent, 'workspaces')
  const branch = 'feature/concurrent'
  await assert.rejects(create(root, [selected(source, branch)], ({ repositories }) => {
    git(source, 'worktree', 'remove', '--', repositories[0].path)
    git(source, 'branch', '-d', '--', branch)
    git(source, 'branch', branch, 'main')
    throw new Error('SENSITIVE_FIXTURE')
  }), expected('publish_failed', [{ kind: 'branch', path: source, branch }]))
  assert.equal(git(source, 'rev-parse', `refs/heads/${branch}`), git(source, 'rev-parse', 'HEAD'))
  assert.deepEqual(await fs.readdir(root), [])
})

test('并发请求同一分支只有一方提交，失败方不能回滚成功方', async t => {
  const parent = await fixture(t)
  const source = await repo(parent, 'repo')
  const root = join(parent, 'workspaces')
  const results = await Promise.allSettled([
    create(root, [selected(source)], () => 'one'),
    create(root, [selected(source)], () => 'two'),
  ])
  const done = results.filter(result => result.status === 'fulfilled')
  const failed = results.filter(result => result.status === 'rejected')
  assert.equal(done.length, 1)
  assert.equal(failed.length, 1)
  expected('branch_conflict', [], { repository: source, field: 'branch' })(failed[0].reason)
  assert.deepEqual(await fs.readdir(root), [basename(done[0].value.path)])
  assert.equal(git(join(done[0].value.path, 'repo'), 'symbolic-ref', '--short', 'HEAD'), 'feature/task')
})

const workspaceName = () => `workspace-${randomUUID()}`

async function legacyWorkspace(t) {
  const parent = await fixture(t)
  const root = join(parent, 'DSH', 'workspaces')
  const path = join(root, workspaceName())
  await fs.mkdir(path, { recursive: true })
  return { parent, root, path }
}

function addLegacyCheckout(repo, workspace, name, branch) {
  const path = join(workspace, name)
  git(repo, 'worktree', 'add', ...(branch ? ['-b', branch] : ['--detach']), '--', path, 'HEAD')
  return path
}

const cleanup = (root, path, records = {}, signal) => inspectWorkspaceCleanup(root, path, {
  signal, readRepositories: async () => records,
})

test('清理检查只读验证 linked 工作树与分支起始标记，按真实本地基准和唯一上游计算提交', async t => {
  const parent = await fixture(t)
  const root = join(parent, 'workspaces')
  const source = await repo(parent, 'repo')
  const branch = 'feature/task'
  const { path } = await create(root, [selected(source)], () => 'workspace')
  const checkout = join(path, 'repo')
  const admin = git(checkout, 'rev-parse', '--absolute-git-dir')
  const read = async () => cleanup(root, path, { repo: { baseBranch: 'main' } })
  const original = { name: 'repo', branch, managed: true, clean: true, ahead: null, baseBranch: 'main', merged: true }
  const before = await fs.readFile(join(admin, 'index'))
  assert.deepEqual(await read(), { managed: true, extraFiles: false, repositories: [original] })
  assert.deepEqual(await fs.readFile(join(admin, 'index')), before)
  git(checkout, 'remote', 'add', 'team', 'https://example.invalid/group/repo.git')
  git(checkout, 'config', `branch.${branch}.remote`, 'team')
  git(checkout, 'config', `branch.${branch}.merge`, 'refs/heads/review')
  git(checkout, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@localhost', 'commit', '--allow-empty', '-m', 'additional change')
  assert.deepEqual((await read()).repositories[0], { ...original, merged: false }, '跟踪引用尚未下载不能当成已推送')
  git(checkout, 'update-ref', 'refs/remotes/team/review', 'main')
  const refs = git(checkout, 'show-ref', '--head')
  const worktrees = git(source, 'worktree', 'list', '--porcelain')
  const log = git(checkout, 'reflog', 'show', branch)
  assert.deepEqual((await read()).repositories[0], { ...original, merged: false, ahead: 1 })
  assert.equal(git(checkout, 'show-ref', '--head'), refs)
  assert.equal(git(source, 'worktree', 'list', '--porcelain'), worktrees)
  assert.equal(git(checkout, 'reflog', 'show', branch), log)
  git(checkout, 'update-ref', 'refs/remotes/team/review', 'HEAD')
  assert.equal((await read()).repositories[0].ahead, 0)
  git(checkout, 'config', '--add', `branch.${branch}.merge`, 'refs/heads/ambiguous')
  assert.equal((await read()).repositories[0].ahead, null)
  const noBase = (await cleanup(root, path)).repositories[0]
  assert.equal(noBase.baseBranch, null)
  assert.equal(noBase.merged, null)
  const missingBase = (await cleanup(root, path, { repo: { baseBranch: 'missing' } })).repositories[0]
  assert.equal(missingBase.merged, null)
  git(checkout, 'checkout', '--detach', '--quiet')
  const detached = await read()
  assert.equal(detached.managed, false)
  assert.equal(detached.repositories[0].branch, null)
  assert.equal(detached.repositories[0].ahead, null)
})

test('清理检查保留未跟踪、忽略、隐藏、空目录、暂存和索引掩盖的改动，不运行外部过滤器', async t => {
  const parent = await fixture(t)
  const root = join(parent, 'workspaces')
  const source = await repo(parent, 'repo', { '.gitignore': 'ignored\n', '.gitattributes': 'source.txt filter=fixture\n' })
  const { path } = await create(root, [selected(source)], () => 'workspace')
  const checkout = join(path, 'repo')
  const read = async () => (await cleanup(root, path)).repositories[0]
  for (const name of ['untracked', 'ignored', '.hidden']) {
    const file = join(checkout, name)
    await fs.writeFile(file, 'keep')
    assert.equal((await read()).clean, false, name)
    assert.equal(await fs.readFile(file, 'utf8'), 'keep')
    assert.equal(await fs.realpath(file), file)
    await fs.unlink(file)
  }
  const empty = join(checkout, 'empty')
  await fs.mkdir(empty)
  assert.equal((await read()).clean, false)
  assert.equal(await fs.realpath(empty), empty)
  await fs.rmdir(empty)
  for (const flag of ['skip-worktree', 'assume-unchanged']) {
    git(checkout, 'update-index', `--${flag}`, 'source.txt')
    assert.equal((await read()).clean, false)
    git(checkout, 'update-index', `--no-${flag}`, 'source.txt')
  }
  const file = join(checkout, 'source.txt')
  await fs.writeFile(file, 'staged')
  assert.equal((await read()).clean, false)
  git(checkout, 'add', 'source.txt')
  assert.equal((await read()).clean, false)
  const marker = join(parent, 'external-executed')
  const external = `printf MARKER > '${marker}'; cat`
  git(checkout, 'config', 'filter.fixture.clean', external)
  git(checkout, 'config', 'filter.fixture.required', 'true')
  git(checkout, 'config', 'core.fsmonitor', external)
  await fs.utimes(file, new Date(0), new Date(0))
  const index = join(git(checkout, '-c', 'core.fsmonitor=false', 'rev-parse', '--absolute-git-dir'), 'index')
  const before = await fs.readFile(index)
  assert.equal((await read()).clean, false)
  assert.deepEqual(await fs.readFile(index), before)
  assert.equal(await fs.readFile(file, 'utf8'), 'staged')
  await assert.rejects(fs.lstat(marker), { code: 'ENOENT' })
})

test('目录同名、无标记、额外文件、缺失仓库或链接替换均不当成可清理；检查可取消', async t => {
  const { parent, root, path } = await legacyWorkspace(t)
  const source = await repo(parent, 'repo')
  const plain = await cleanup(root, source)
  assert.deepEqual(plain, { managed: false, extraFiles: false, repositories: [] })
  addLegacyCheckout(source, path, 'repo', 'manually-created')
  const fake = await cleanup(root, path, { repo: { baseBranch: 'main' } })
  assert.equal(fake.managed, false)
  assert.equal(fake.repositories[0].managed, false)
  assert.equal(fake.repositories[0].branch, 'manually-created')
  const created = await create(root, [selected(source)], () => 'new')
  await fs.writeFile(join(created.path, '.hidden'), 'keep')
  const extra = await cleanup(root, created.path)
  assert.equal(extra.extraFiles, true)
  assert.equal(extra.repositories[0].managed, true)
  await fs.symlink(source, join(created.path, 'alias'))
  const damaged = await cleanup(root, created.path, { repo: { baseBranch: 'main' }, alias: { baseBranch: 'main' }, missing: { baseBranch: 'main' } })
  assert.equal(damaged.managed, false)
  assert.equal(damaged.repositories.length, 3)
  assert.deepEqual(damaged.repositories.filter(item => item.unavailable).map(item => item.name), ['alias', 'missing'])
  assert.ok(!JSON.stringify(damaged).includes(parent))
  const alias = join(root, workspaceName())
  await fs.symlink(created.path, alias)
  await assert.rejects(cleanup(root, alias), expected('cleanup_unavailable'))
  await assert.rejects(cleanup(root, created.path, { [source]: { baseBranch: 'main' } }), expected('cleanup_unavailable'))
  const abort = new AbortController()
  abort.abort()
  await assert.rejects(cleanup(root, created.path, {}, abort.signal), { name: 'AbortError' })
})

test('可从已登记的普通 Git 根复制，无需专属根且不扫描 Git 根下的仓库', async t => {
  const parent = await fixture(t)
  const root = join(parent, 'not-created', 'workspaces')
  const path = await repo(parent, workspaceName())
  git(path, 'branch', 'master')
  git(path, 'update-ref', 'refs/remotes/origin/remote-only', git(path, 'rev-parse', 'HEAD'))
  await repo(path, 'nested')
  t.mock.method(fs, 'readdir', () => assert.fail('不应扫描普通 Git 根目录'))
  assert.deepEqual(await inspectWorkspaceCopy(root, path), [
    { path, name: basename(path), branches: ['main', 'master'], suggestedBase: 'master' },
  ])
  await assert.rejects(fs.lstat(root), { code: 'ENOENT' })
})

test('可从普通已登记目录复制多个真实仓库和 linked 工作树，不递归或跟随软链接', async t => {
  const parent = await fixture(t)
  const path = join(parent, 'ordinary workspace')
  const root = join(parent, 'DSH', 'workspaces')
  const alpha = await repo(path, '01 main')
  const beta = await repo(path, '02 main')
  const gamma = await repo(parent, 'outside main')
  const skipped = await repo(parent, 'ignore alias')
  addLegacyCheckout(alpha, path, '03 duplicate')
  addLegacyCheckout(gamma, path, '04 linked', 'older/branch')
  await fs.symlink(skipped, join(path, '05 alias'))
  await repo(path, '06 folder/deep')
  assert.deepEqual(await inspectWorkspaceCopy(root, path), [
    { path: alpha, name: basename(alpha), branches: ['main'], suggestedBase: 'main' },
    { path: beta, name: basename(beta), branches: ['main'], suggestedBase: 'main' },
    { path: gamma, name: basename(gamma), branches: ['main', 'older/branch'], suggestedBase: 'main' },
  ])
})

test('复制多根工作区按已有文件列出的仓库组合，包含外部当前目录', async t => {
  const parent = await fixture(t)
  const path = join(parent, 'multiroot')
  const root = join(parent, 'DSH', 'workspaces')
  const original = await repo(parent, 'primary repo')
  const external = await repo(parent, 'current checkout')
  await fs.mkdir(path)
  addLegacyCheckout(original, path, 'linked checkout', 'old/task')
  await repo(path, 'unrelated repo')
  const manifest = join(path, 'workspace.code-workspace')
  await fs.writeFile(manifest, JSON.stringify({ folders: [{ path: 'linked checkout' }, { path: external }, { path: 'linked checkout' }] }))
  assert.deepEqual(await inspectWorkspaceCopy(root, path), [
    { path: original, name: basename(original), branches: ['main', 'old/task'], suggestedBase: 'main' },
    { path: external, name: basename(external), branches: ['main'], suggestedBase: 'main' },
  ])
  await fs.writeFile(manifest, JSON.stringify({ folders: [{ path: 'linked checkout' }, { path: 'missing' }] }))
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_repository_unavailable', [], { repository: manifest }))
})

test('没有直接 Git 仓库无法复制，坏 .git 标记不会被当成普通目录跳过', async t => {
  const parent = await fixture(t)
  const outer = await repo(parent, 'outer repo')
  const path = join(outer, 'ordinary workspace')
  const root = join(parent, 'DSH', 'workspaces')
  await repo(path, 'another/deep')
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_unavailable'))
  await repo(path, 'available')
  const broken = join(path, 'broken')
  await fs.mkdir(broken)
  await fs.writeFile(join(broken, '.git'), 'gitdir: nowhere\n')
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_repository_unavailable', [], { repository: broken }))
})

test('只读恢复无元数据的旧需求组合，按公共 Git 去重并重新建议本地基准', async t => {
  const { parent, root, path } = await legacyWorkspace(t)
  const alpha = await repo(parent, '仓库 café.with spaces')
  const beta = await repo(parent, '另一仓库')
  git(beta, 'branch', '-m', 'main', 'trunk')
  const a = addLegacyCheckout(alpha, path, '01 checkout', 'old/alpha')
  const duplicate = addLegacyCheckout(alpha, path, '02 duplicate')
  const b = addLegacyCheckout(beta, path, '03 checkout', 'a-old/beta')
  git(alpha, 'branch', 'master')
  git(alpha, 'branch', 'a-local')
  git(alpha, 'symbolic-ref', 'refs/heads/local-alias', 'refs/heads/main')
  git(alpha, 'tag', 'tag-only')
  git(alpha, 'update-ref', 'refs/remotes/origin/remote-only', git(alpha, 'rev-parse', 'HEAD'))
  await fs.mkdir(join(path, 'notes'))
  await repo(join(path, 'notes'), 'nested-repo')
  await fs.writeFile(join(a, 'source.txt'), 'staged change\n')
  git(a, 'add', '--', 'source.txt')
  await fs.writeFile(join(a, 'source.txt'), 'unstaged change\n')
  await fs.writeFile(join(a, 'untracked.txt'), 'do not move\n')
  const admin = git(a, 'rev-parse', '--absolute-git-dir')
  const oldIndex = await fs.readFile(join(admin, 'index'))
  const state = (dir) => [git(dir, 'status', '--porcelain=v1', '-z'), git(dir, 'worktree', 'list', '--porcelain', '-z'), branchNames(dir)]
  const dirs = [alpha, beta, a, duplicate, b]
  const before = dirs.map(state)
  const metadata = await fs.readdir(path)
  assert.deepEqual(await inspectWorkspaceCopy(root, path), [
    { path: alpha, name: basename(alpha), branches: ['a-local', 'main', 'master', 'old/alpha'], suggestedBase: 'master' },
    { path: beta, name: basename(beta), branches: ['a-old/beta', 'trunk'], suggestedBase: 'trunk' },
  ])
  assert.deepEqual(await fs.readdir(path), metadata)
  assert.deepEqual(dirs.map(state), before)
  assert.deepEqual(await fs.readFile(join(admin, 'index')), oldIndex)
  assert.equal(await fs.readFile(join(a, 'source.txt'), 'utf8'), 'unstaged change\n')
  assert.equal(await fs.readFile(join(a, 'untracked.txt'), 'utf8'), 'do not move\n')
})

test('拒绝无效、消失或检查期间被符号链接替换的需求路径', async t => {
  const { parent, root, path } = await legacyWorkspace(t)
  const external = join(parent, workspaceName())
  const alias = join(root, workspaceName())
  const missing = join(root, workspaceName())
  await fs.mkdir(external)
  await fs.symlink(path, alias)
  for (const input of [root, alias, external, join(root, 'ordinary', basename(path)), missing]) {
    await assert.rejects(inspectWorkspaceCopy(root, input), expected('copy_unavailable'))
  }

  const source = await repo(parent, 'source')
  addLegacyCheckout(source, path, 'checkout')
  const readdir = fs.readdir
  t.mock.method(fs, 'readdir', async (dir, ...args) => {
    const entries = await readdir(dir, ...args)
    if (dir === path) {
      assert.equal(await fs.realpath(dir), path)
      await fs.rename(path, join(parent, 'previous-workspace'))
      await fs.symlink(external, path)
    }
    return entries
  })
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_unavailable'))
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_unavailable'))
})

test('拒绝被另一已登记 checkout 的 .git 指针或 core.worktree 重定向的子仓库', async t => {
  const { parent, root, path } = await legacyWorkspace(t)
  const source = await repo(parent, 'source')
  const one = addLegacyCheckout(source, path, 'one')
  const two = addLegacyCheckout(source, path, 'two')
  const dotGit = join(one, '.git')
  const original = await fs.readFile(dotGit)
  await fs.writeFile(dotGit, await fs.readFile(join(two, '.git')))
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_repository_unavailable', [], { repository: one }))

  await fs.writeFile(dotGit, original)
  const redirect = join(parent, 'redirect')
  await fs.mkdir(redirect)
  git(source, 'config', 'extensions.worktreeConfig', 'true')
  git(one, 'config', '--worktree', 'core.worktree', redirect)
  assert.equal(git(one, 'rev-parse', '--show-toplevel'), redirect)
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_repository_unavailable', [], { repository: one }))
})

test('不将失去 .git 文件的已登记同库子目录当作普通目录跳过', async t => {
  const { parent, root, path } = await legacyWorkspace(t)
  const source = await repo(parent, 'source')
  addLegacyCheckout(source, path, 'available')
  const missing = addLegacyCheckout(source, path, 'incomplete')
  const file = join(missing, '.git')
  assert.equal(await fs.realpath(file), file)
  await fs.unlink(file)
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_repository_unavailable', [], { repository: missing }))
})

test('任一原始仓库不可定位或不再是同 Git 的非裸顶层时不返回部分组合', async t => {
  const { parent, root, path } = await legacyWorkspace(t)
  const good = await repo(parent, 'good')
  const broken = await repo(parent, 'broken')
  addLegacyCheckout(good, path, '01 good')
  const checkout = addLegacyCheckout(broken, path, '02 broken')
  const redirect = join(parent, 'new-checkout')
  await fs.mkdir(redirect)
  git(broken, 'config', 'core.worktree', redirect)
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_repository_unavailable', [], { repository: checkout }))
  git(redirect, `--git-dir=${join(broken, '.git')}`, 'config', '--unset', 'core.worktree')
  assert.equal(await fs.realpath(broken), broken)
  await fs.rename(broken, join(parent, 'moved-repository'))
  await assert.rejects(inspectWorkspaceCopy(root, path), expected('copy_repository_unavailable', [], { repository: checkout }))
})

test('开启 syncRemoteBase 时从远端最新基准切出分支且不修改原仓库本地分支，无远端或拉取失败明确拒绝', async t => {
  const parent = await fixture(t)
  const root = join(parent, 'workspaces')
  const bare = join(parent, 'origin.git')
  const gitLocal = (cwd, ...args) => {
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)))
    Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: devNull })
    return execFileSync('git', ['-C', cwd, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@localhost', ...args], {
      env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    }).trimEnd()
  }
  await fs.mkdir(bare)
  gitLocal(bare, 'init', '--quiet', '--bare', '--initial-branch=main')

  const source = await repo(parent, 'app')
  gitLocal(source, 'remote', 'add', 'origin', bare)
  gitLocal(source, 'push', '--quiet', 'origin', 'main')
  const localMainBefore = git(source, 'rev-parse', 'refs/heads/main')

  // 另一个克隆推进远端 main，原仓库本地 main 保持旧提交
  const peer = join(parent, 'peer')
  gitLocal(parent, 'clone', '--quiet', '--branch=main', bare, peer)
  await fs.writeFile(join(peer, 'remote-latest.txt'), 'from remote main\n')
  gitLocal(peer, 'add', 'remote-latest.txt')
  gitLocal(peer, 'commit', '--quiet', '-m', 'remote advance')
  gitLocal(peer, 'push', '--quiet', 'origin', 'main')
  const remoteMainHead = git(bare, 'rev-parse', 'main')
  assert.notEqual(remoteMainHead, localMainBefore)

  // 开启 syncRemoteBase：新分支直接从 remoteMainHead 切出，原仓库本地 main 不变
  const created = await createWorkspace({
    root, name: '远端最新基准', syncRemoteBase: true,
    repositories: [{ path: source, base: 'main', branch: 'feature/from-remote' }],
    publish: async () => 'ws-remote-base',
  })
  const checkout = join(created.path, 'app')
  assert.equal(git(checkout, 'rev-parse', 'HEAD'), remoteMainHead)
  assert.equal(await fs.readFile(join(checkout, 'remote-latest.txt'), 'utf8'), 'from remote main\n')
  assert.equal(git(source, 'rev-parse', 'refs/heads/main'), localMainBefore, '不能修改原仓库本地 main 指针')
  assert.equal(git(source, 'rev-parse', 'refs/remotes/origin/main'), remoteMainHead, '应同步更新 origin/main 跟踪引用')

  // 远端不存在所选分支时明确报错且不产生目录残留
  git(source, 'branch', 'local-only-base', 'main')
  const beforeEntries = await fs.readdir(root)
  await assert.rejects(createWorkspace({
    root, name: '远端无该分支', syncRemoteBase: true,
    repositories: [{ path: source, base: 'local-only-base', branch: 'feature/fail-remote' }],
    publish: async () => assert.fail('不应登记'),
  }), expected('remote_base_fetch_failed', [], { repository: source, field: 'base' }))
  assert.deepEqual(await fs.readdir(root), beforeEntries)

  // 纯本地无远端仓库开启 syncRemoteBase 时明确拒绝，不静默回落本地分支
  const offline = await repo(parent, 'offline')
  await assert.rejects(createWorkspace({
    root, name: '纯本地仓库', syncRemoteBase: true,
    repositories: [{ path: offline, base: 'main', branch: 'feature/offline' }],
    publish: async () => assert.fail('不应登记'),
  }), expected('remote_missing', [], { repository: offline, field: 'base' }))
  assert.deepEqual(await fs.readdir(root), beforeEntries)
})
