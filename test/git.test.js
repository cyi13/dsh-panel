import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import { devNull, tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { apply } from '../src/host/index.js'
import { gitRoute, projectOf } from '../src/host/git-actions.js'

function fakeHost(workspaces = []) {
  const apiRoutes = new Map()
  const list = typeof workspaces === 'function' ? workspaces : () => workspaces
  apply({
    connection: { fetch: { register(registration) { apiRoutes.set(registration.path, registration) } } },
    workspaceRegistry: { list, create: () => assert.fail('不应登记工作区'), get: id => list().find(item => item.id === id) },
  })
  return {
    git: apiRoutes.get(gitRoute),
  }
}

function request(body, headers = {}) {
  return new Request(`http://dsh.internal${gitRoute}`, {
    method: 'POST',
    headers: { origin: 'http://127.0.0.1:3080', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

async function temporaryRoot(t) {
  const root = await fs.mkdtemp(join(tmpdir(), 'dsh-panel-git-test-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}

function setEnv(t, key, value) {
  const previous = process.env[key]
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
  t.after(() => {
    if (previous === undefined) delete process.env[key]
    else process.env[key] = previous
  })
}

function gitAt(cwd, ...args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  Object.assign(env, {
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: devNull,
    GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
    GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
  })
  return execFileSync('git', ['-c', `core.hooksPath=${devNull}`, ...args], {
    cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

/** A working repository with one commit on `main` and a bare origin holding `test`. */
async function fixtureRepository(t) {
  const root = await fs.realpath(await temporaryRoot(t))
  setEnv(t, 'HOME', root)
  const bare = join(root, 'origin.git')
  const work = join(root, 'repo')
  await fs.mkdir(bare)
  await fs.mkdir(work)
  gitAt(bare, 'init', '--quiet', '--bare', '--initial-branch=main')
  gitAt(work, 'init', '--quiet', '--initial-branch=main')
  await fs.writeFile(join(work, 'fixture.txt'), 'base\n')
  gitAt(work, 'add', '--all')
  gitAt(work, 'commit', '--quiet', '--message=base')
  gitAt(work, 'remote', 'add', 'origin', bare)
  gitAt(work, 'remote', 'add', 'gitlab', 'git@gitlab.example.invalid:group/repo.git')
  gitAt(work, 'push', '--quiet', 'origin', 'main')
  gitAt(work, 'push', '--quiet', 'origin', 'main:test')
  // 让 test 独立前进，合并才会产生真正的两父合并提交而不是快进。
  gitAt(work, 'checkout', '--quiet', '-b', 'test', 'origin/test')
  await fs.writeFile(join(work, 'test-only.txt'), 'test\n')
  gitAt(work, 'add', '--all')
  gitAt(work, 'commit', '--quiet', '--message=test only')
  gitAt(work, 'push', '--quiet', 'origin', 'test')
  gitAt(work, 'checkout', '--quiet', 'main')
  gitAt(work, 'checkout', '--quiet', '-b', 'feature/fixture')
  await fs.writeFile(join(work, 'fixture.txt'), 'feature\n')
  gitAt(work, 'commit', '--quiet', '--all', '--message=feature')

  const workspace = { id: 'dsh-ws', path: work, title: '需求一' }
  return { root, bare, work, workspace }
}

test('Git 路由只接受同源页面的 JSON 请求', async () => {
  const host = fakeHost()
  const send = (body, headers) => host.git.fetch(request(body, headers))
  for (const headers of [{ origin: 'http://127.0.0.1:3080', 'sec-fetch-site': 'cross-site' }]) {
    const response = await send({ action: 'status' }, headers)
    assert.equal(response.status, 403)
    assert.equal((await response.json()).code, 'origin')
  }
  const noOrigin = await host.git.fetch(new Request(`http://dsh.internal${gitRoute}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'status' }),
  }))
  assert.equal(noOrigin.status, 403)
  assert.equal((await noOrigin.json()).code, 'origin')
  const contentType = await host.git.fetch(request({ action: 'status' }, { 'content-type': 'text/plain' }))
  assert.equal(contentType.status, 415)
  const broken = await host.git.fetch(request('{oops'))
  assert.equal(broken.status, 400)
  assert.equal((await broken.json()).code, 'input')
  const unknown = await host.git.fetch(request({ action: 'push-everything' }))
  assert.equal(unknown.status, 400)
  assert.equal((await unknown.json()).code, 'input')
})

test('自动发现单仓库工作区并读取实际分支、未提交改动和上游领先落后', async t => {
  const { work, workspace } = await fixtureRepository(t)
  const host = fakeHost([workspace])
  const status = async () => (await (await host.git.fetch(request({ action: 'status', fresh: true }))).json()).repositories[0]

  let result = await status()
  assert.equal(result.workspaceId, 'dsh-ws')
  assert.equal(result.repositoryId, '.')
  assert.equal(result.name, 'repo')
  assert.equal(result.branch, 'feature/fixture')
  assert.equal(result.dirty, false)
  assert.equal(result.upstream, null)
  assert.equal(result.mrTarget, '')
  assert.ok(!('path' in result), '不能把仓库路径发给浏览器')

  await fs.writeFile(join(work, 'fixture.txt'), 'dirty\n')
  await fs.writeFile(join(work, 'untracked.txt'), 'new\n')
  result = await status()
  assert.equal(result.dirty, true)

  gitAt(work, 'add', '--all')
  gitAt(work, 'commit', '--quiet', '--message=tracked')
  gitAt(work, 'push', '--quiet', '--set-upstream', 'origin', 'feature/fixture')
  await fs.writeFile(join(work, 'another.txt'), 'ahead\n')
  gitAt(work, 'add', '--all')
  gitAt(work, 'commit', '--quiet', '--message=ahead')
  result = await status()
  assert.equal(result.upstream, 'origin/feature/fixture')
  assert.equal(result.ahead, 1)
  assert.equal(result.behind, 0)
  assert.equal(result.dirty, false)
})

test('自动发现多子仓库目录与 workspace.code-workspace 多根清单，且不泄露路径', async t => {
  const root = await fs.realpath(await temporaryRoot(t))
  setEnv(t, 'HOME', root)

  const makeRepo = async (dir, branch) => {
    await fs.mkdir(dir, { recursive: true })
    gitAt(dir, 'init', '--quiet', `--initial-branch=${branch}`)
    await fs.writeFile(join(dir, 'readme.txt'), 'hi\n')
    gitAt(dir, 'add', '--all')
    gitAt(dir, 'commit', '--quiet', '--message=init')
  }

  // 工作区 1：直接子目录包含两个 Git 仓库和一个普通文件夹
  const multiDir = join(root, 'multi-ws')
  await makeRepo(join(multiDir, 'alpha'), 'feat/a')
  await makeRepo(join(multiDir, 'beta'), 'feat/b')
  await fs.mkdir(join(multiDir, 'notes'), { recursive: true })

  // 工作区 2：通过 workspace.code-workspace 引用外部仓库和内部仓库
  const manifestWs = join(root, 'manifest-ws')
  const externalRepo = join(root, 'external-sdk')
  await makeRepo(join(manifestWs, 'inner-api'), 'feat/inner')
  await makeRepo(externalRepo, 'feat/ext')
  await fs.writeFile(join(manifestWs, 'workspace.code-workspace'), JSON.stringify({
    folders: [
      { path: './inner-api', name: 'Inner API' },
      { path: externalRepo },
      { path: './missing-dir' },
    ],
  }))

  // 工作区 3：纯普通目录（无 Git 仓库）
  const plainDir = join(root, 'plain-dir')
  await fs.mkdir(plainDir)

  const host = fakeHost([
    { id: 'ws-multi', path: multiDir, title: '多仓库' },
    { id: 'ws-manifest', path: manifestWs, title: '多根清单' },
    { id: 'ws-plain', path: plainDir, title: '纯目录' },
  ])

  const body = await (await host.git.fetch(request({ action: 'status', fresh: true }))).json()
  assert.equal(body.state, 'ready')
  const multiRepos = body.repositories.filter(r => r.workspaceId === 'ws-multi')
  assert.deepEqual(multiRepos.map(r => [r.repositoryId, r.name, r.branch]), [
    ['alpha', 'alpha', 'feat/a'],
    ['beta', 'beta', 'feat/b'],
  ])
  const manifestRepos = body.repositories.filter(r => r.workspaceId === 'ws-manifest')
  assert.equal(manifestRepos.length, 2)
  assert.equal(manifestRepos[0].repositoryId, 'inner-api')
  assert.equal(manifestRepos[0].name, 'Inner API')
  assert.equal(manifestRepos[0].branch, 'feat/inner')
  assert.match(manifestRepos[1].repositoryId, /^ext:[0-9a-f]{12}$/)
  assert.equal(manifestRepos[1].name, 'external-sdk')
  assert.equal(manifestRepos[1].branch, 'feat/ext')
  assert.equal(body.repositories.filter(r => r.workspaceId === 'ws-plain').length, 0)
  for (const repo of body.repositories) assert.ok(!('path' in repo))
})

test('合并工作分支到测试分支后推送，不覆盖远端已有提交', async t => {
  const { bare, work, workspace } = await fixtureRepository(t)
  const host = fakeHost([workspace])
  const merge = targetBranch => host.git.fetch(request({
    action: 'merge', workspaceId: 'dsh-ws', repositoryId: '.', targetBranch, remote: 'origin',
  }))

  const first = await merge('test')
  assert.equal(first.status, 200)
  const body = await first.json()
  assert.equal(body.state, 'ready')
  assert.equal(body.result.alreadyUpToDate, false)
  assert.equal(body.result.sourceBranch, 'feature/fixture')

  const merged = gitAt(bare, 'rev-parse', 'test')
  const parents = gitAt(bare, 'rev-list', '--parents', '-n', '1', 'test').split(/\s+/)
  assert.equal(parents.length, 3, '合并提交应保留来源和目标两个父提交')
  assert.equal(gitAt(bare, 'show', `${merged}:fixture.txt`), 'feature')

  const second = await merge('test')
  const again = await second.json()
  assert.equal(again.result.alreadyUpToDate, true)
  assert.equal(gitAt(bare, 'rev-parse', 'test'), merged)

  const same = await (await merge('feature/fixture')).json()
  assert.equal(same.code, 'branch_same')
  const invalid = await (await merge('bad branch')).json()
  assert.equal(invalid.code, 'target_invalid')
  const missingRemote = await (await host.git.fetch(request({
    action: 'merge', workspaceId: 'dsh-ws', repositoryId: '.', targetBranch: 'test', remote: 'upstream',
  }))).json()
  assert.equal(missingRemote.code, 'remote_missing')
  assert.equal(gitAt(work, 'remote'), 'gitlab\norigin')
})

test('状态短时间缓存，fresh 或工作区列表变化时重新读取', async t => {
  const { work, workspace } = await fixtureRepository(t)
  let workspaces = [workspace]
  const host = fakeHost(() => workspaces)
  const status = async fresh => (await (await host.git.fetch(request({ action: 'status', fresh }))).json()).repositories[0]
  assert.equal((await status(true)).dirty, false)
  await fs.writeFile(join(work, 'cached.txt'), 'dirty\n')
  assert.equal((await status(false)).dirty, false)
  assert.equal((await status(true)).dirty, true)
  // 工作区列表变化后即使 fresh=false 也不复用旧缓存。
  workspaces = []
  const empty = await (await host.git.fetch(request({ action: 'status', fresh: false }))).json()
  assert.deepEqual(empty.repositories, [])
})

test('兼容 Connection 传入的兼容 signal 对象', async t => {
  const { workspace } = await fixtureRepository(t)
  const host = fakeHost([workspace])
  // 真实 Connection 的 request.signal 不一定是原生 AbortSignal，Node 子进程只接受后者。
  const response = await host.git.fetch({
    headers: new Headers({ origin: 'http://127.0.0.1:3080', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' }),
    json: async () => ({ action: 'status', fresh: true }),
    signal: { aborted: false, addEventListener() {} },
  })
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.state, 'ready')
  assert.equal(body.repositories[0].branch, 'feature/fixture')
})

test('只操作 DSH 注册表中已登记工作区内的发现仓库', async t => {
  const { workspace } = await fixtureRepository(t)
  const host = fakeHost([workspace])
  const unknownWorkspace = await (await host.git.fetch(request({
    action: 'merge', workspaceId: 'other', repositoryId: '.', targetBranch: 'test',
  }))).json()
  assert.equal(unknownWorkspace.code, 'repository_unavailable')
  const unknownRepository = await (await host.git.fetch(request({
    action: 'mr', workspaceId: 'dsh-ws', repositoryId: '../escape',
  }))).json()
  assert.equal(unknownRepository.code, 'repository_unavailable')
})

test('从推送远程解析 GitLab 项目地址并拒绝其他主机', async t => {
  const { work } = await fixtureRepository(t)
  const project = await projectOf(work, 'gitlab')
  assert.deepEqual(project, {
    host: 'gitlab.example.invalid', path: '/group/repo', url: 'https://gitlab.example.invalid/group/repo',
  })
  gitAt(work, 'remote', 'set-url', 'gitlab', 'https://gitlab.example.invalid/group/repo.git')
  assert.equal((await projectOf(work, 'gitlab')).url, 'https://gitlab.example.invalid/group/repo')
  assert.equal((await projectOf(work, 'gitlab', { signal: new AbortController().signal })).host, 'gitlab.example.invalid')
  gitAt(work, 'remote', 'set-url', 'gitlab', 'file:///tmp/not-gitlab')
  await assert.rejects(projectOf(work, 'gitlab'), error => error.code === 'remote_invalid')
  await assert.rejects(projectOf(work, 'origin'), error => error.code === 'remote_invalid')
})
