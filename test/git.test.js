import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import { devNull, tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { apply } from '../src/host/index.js'
import { gitRoute, projectOf } from '../src/host/git-actions.js'
import { createWorkspaceMeta } from '../src/host/workspace-repos.js'

function fakeHost(workspaces = [], get) {
  const apiRoutes = new Map()
  const list = typeof workspaces === 'function' ? workspaces : () => workspaces
  const directories = new Map()
  const register = item => {
    if (!item) return undefined
    const defaultEnvironmentId = `env:${item.id}`
    directories.set(defaultEnvironmentId, item.path)
    return { id: item.id, title: item.title, defaultEnvironmentId }
  }
  apply({
    connection: { fetch: { register(registration) { apiRoutes.set(registration.path, registration) } } },
    workspaceRegistry: {
      list: () => list().map(register),
      create: () => assert.fail('不应登记工作区'),
      get: id => register(get ? get(id) : list().find(item => item.id === id)),
      environments: { mainDirectory: id => directories.get(id) },
    },
  })
  return {
    git: apiRoutes.get(gitRoute),
  }
}

const ndjsonHeaders = { accept: 'application/x-ndjson' }

function request(body, headers = {}, signal) {
  return new Request(`http://dsh.internal${gitRoute}`, {
    method: 'POST',
    headers: { origin: 'http://127.0.0.1:3080', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body), signal,
  })
}

function ndjsonReader(response) {
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'application/x-ndjson')
  assert.equal(response.headers.get('cache-control'), 'no-store, no-transform')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const next = async () => {
    const { value, done } = await reader.read()
    if (done) return null
    const text = decoder.decode(value)
    assert.match(text, /^[^\n]+\n$/, '每个 Host chunk 应包含一个以换行结束的 JSON 事件')
    return JSON.parse(text)
  }
  return {
    next,
    cancel: () => reader.cancel(),
    async complete() {
      const events = []
      for (let event; (event = await next()) !== null;) events.push(event)
      assert.equal(events.at(-1)?.type, 'result')
      assert.ok(events.slice(0, -1).every(event => event.type === 'progress'))
      return events
    },
  }
}

function operationOf(workspace, workspaces = [workspace]) {
  const host = fakeHost(workspaces)
  return async (action, args = {}, { stream, signal } = {}) => {
    const response = await host.git.fetch(request({
      action, workspaceId: workspace.id, repositoryId: '.', ...args,
    }, stream ? ndjsonHeaders : undefined, signal))
    return stream ? ndjsonReader(response) : response.json()
  }
}

function confirmedPreview(body) {
  assert.equal(body.state, 'ready', body.code)
  const { token, ...preview } = body.preview
  assert.ok(typeof token === 'string' && /^[a-f0-9]{64}$/.test(token), '预检应返回不透明 token')
  return { token, preview }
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
  gitAt(work, 'config', 'user.name', 'Fixture')
  gitAt(work, 'config', 'user.email', 'fixture@example.invalid')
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
  for (const headers of [{ origin: 'http://127.0.0.1:3080', 'sec-fetch-site': 'cross-site', ...ndjsonHeaders }]) {
    const response = await send({ action: 'status' }, headers)
    assert.equal(response.status, 403)
    assert.equal((await response.json()).code, 'origin')
  }
  const noOrigin = await host.git.fetch(new Request(`http://dsh.internal${gitRoute}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'status' }),
  }))
  assert.equal(noOrigin.status, 403)
  assert.equal((await noOrigin.json()).code, 'origin')
  const contentType = await send({ action: 'status' }, { 'content-type': 'text/plain', ...ndjsonHeaders })
  assert.equal(contentType.status, 415)
  const broken = await send('{oops', ndjsonHeaders)
  assert.equal(broken.status, 400)
  assert.equal((await broken.json()).code, 'input')
  const unknown = await host.git.fetch(request({ action: 'push-everything' }))
  assert.equal(unknown.status, 400)
  assert.equal((await unknown.json()).code, 'input')
  const status = await send({ action: 'status' }, ndjsonHeaders)
  assert.deepEqual(await status.json(), { state: 'ready', repositories: [] })
  const missingId = await send({ action: 'fetch' }, ndjsonHeaders)
  assert.equal(missingId.status, 400)
  assert.equal((await missingId.json()).code, 'input')
  for (const accept of [undefined, '*/*', 'application/x-ndjson;q=0']) {
    const headers = accept === undefined ? {} : { accept }
    const response = await send({ action: 'fetch', workspaceId: 'missing', repositoryId: '.' }, headers)
    assert.equal(response.status, 400)
    assert.equal((await response.json()).code, 'repository_unavailable')
  }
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
  assert.equal(manifestRepos.length, 3)
  assert.equal(manifestRepos[0].repositoryId, 'inner-api')
  assert.equal(manifestRepos[0].name, 'Inner API')
  assert.equal(manifestRepos[0].branch, 'feat/inner')
  assert.match(manifestRepos[1].repositoryId, /^ext:[0-9a-f]{12}$/)
  assert.equal(manifestRepos[1].name, 'external-sdk')
  assert.equal(manifestRepos[1].branch, 'feat/ext')
  assert.equal(manifestRepos[2].unavailable, true)
  assert.ok(manifestRepos[2].reason)
  assert.equal(body.repositories.filter(r => r.workspaceId === 'ws-plain').length, 0)
  for (const repo of body.repositories) assert.ok(!('path' in repo))
})

test('局部状态只使用登记表 get，不枚举其他工作区，也不信任页面路径', async t => {
  const { workspace, root, work } = await fixtureRepository(t)
  const lookups = []
  const host = fakeHost(() => assert.fail('不应列出全部工作区'), id => {
    lookups.push(id)
    return id === workspace.id ? workspace : undefined
  })
  const status = async (workspaceId, fresh) => (await host.git.fetch(request({ action: 'status', workspaceId, fresh, path: root }))).json()
  for (const value of [null, 123, ' ', []]) assert.equal((await status(value)).code, 'input')
  assert.equal((await status('unknown')).code, 'repository_unavailable')
  const first = await status(workspace.id)
  assert.deepEqual(first.repositories.map(row => [row.workspaceId, row.dirty]), [[workspace.id, false]])
  await fs.writeFile(join(work, 'untracked'), 'new')
  assert.equal((await status(workspace.id, true)).repositories[0].dirty, true)
  assert.deepEqual(lookups, ['unknown', workspace.id, workspace.id])
})

test('损坏清单和路径失败各自显示脱敏异常，不隐式改扫子仓库，不影响正常仓库或空目录', async t => {
  const { workspace, root, work } = await fixtureRepository(t)
  const malformed = join(root, 'broken')
  const plain = join(root, 'plain')
  await fs.mkdir(malformed)
  await fs.mkdir(plain)
  gitAt(malformed, 'init', '--quiet', 'hidden-child')
  const manifest = join(malformed, 'workspace.code-workspace')
  await fs.writeFile(manifest, `not JSON: ${root}`)
  const host = fakeHost([
    { id: 'absent', path: join(root, 'missing'), title: root },
    { id: 'file', path: join(work, 'fixture.txt') },
    { id: 'broken', path: malformed },
    { id: 'plain', path: plain },
    workspace,
  ])
  const read = async workspaceId => (await host.git.fetch(request({ action: 'status', workspaceId, fresh: true }))).json()
  const result = await read()
  assert.equal(result.state, 'ready')
  assert.deepEqual(result.repositories.map(row => row.workspaceId), ['absent', 'file', 'broken', workspace.id])
  for (const row of result.repositories.slice(0, 3)) {
    assert.deepEqual(Object.keys(row).sort(), ['name', 'reason', 'repositoryId', 'unavailable', 'workspaceId'])
    assert.ok(row.unavailable && row.name && row.reason && row.repositoryId)
  }
  assert.equal(result.repositories[3].branch, 'feature/fixture')
  assert.ok(!JSON.stringify(result).includes(root))
  assert.deepEqual((await read('plain')).repositories, [])
  await fs.writeFile(manifest, JSON.stringify({ folders: 'wrong' }))
  assert.equal((await read('broken')).repositories[0].unavailable, true)
  await fs.unlink(manifest)
  await fs.symlink(join(root, 'missing-manifest'), manifest)
  assert.equal((await read('broken')).repositories[0].unavailable, true)
  const denied = await operationOf({ id: 'broken', path: malformed })('fetch', { repositoryId: 'hidden-child' })
  assert.equal(denied.code, 'repository_unavailable')
  assert.ok(!denied.message.includes(root))
})

test('元数据损坏或不可读时保留 Git 状态、禁止 MR 和覆盖；局部损坏不影响其他仓库', async t => {
  const { root, work, workspace } = await fixtureRepository(t)
  const store = join(root, 'DSH')
  await fs.mkdir(store)
  const file = join(store, 'panel-meta.json')
  const alias = { ...workspace, id: 'healthy' }
  const send = operationOf(workspace, [workspace, alias])
  const status = async () => (await send('status', { workspaceId: undefined })).repositories
  const meta = createWorkspaceMeta({ file })
  const record = () => meta.recordWorkspaceRepositories('new-workspace', [{ key: 'repo', baseBranch: 'main' }])
  assert.equal((await status())[0].mrTarget, '')
  for (const broken of ['{', '{"workspaces":[]}', '{"version":2,"workspaces":{}}', JSON.stringify({ workspaces: {
    [workspace.id]: { repositories: { '.': { baseBranch: 42 } } },
    [alias.id]: { repositories: { '.': { baseBranch: 'origin/release' } } },
  } })]) {
    await fs.writeFile(file, broken)
    const [bad, other] = await status()
    assert.equal(bad.branch, gitAt(work, 'branch', '--show-current'))
    assert.equal(bad.metadataError, true)
    assert.ok(!('mrTarget' in bad))
    if (broken.includes('release')) assert.equal(other.mrTarget, 'release')
    else assert.equal(other.metadataError, true)
    assert.equal((await send('mr')).code, 'metadata_unavailable')
    assert.equal((await send('mr-open-or-create', { expectedBranch: bad.branch })).code, 'metadata_unavailable')
    await assert.rejects(record())
    assert.equal(await fs.readFile(file, 'utf8'), broken)
  }
  await fs.unlink(file)
  await fs.mkdir(file)
  assert.equal((await status())[0].metadataError, true)
  await assert.rejects(record())
  assert.ok((await fs.stat(file)).isDirectory())
  assert.equal((await send('fetch', { remote: 'origin' })).state, 'ready')
})

test('Fetch 仅抓远端引用：无上游时按选择或唯一远端，工作文件、暂存区和 HEAD 不变', async t => {
  const { bare, work, workspace } = await fixtureRepository(t)
  const send = operationOf(workspace)
  const sourceCommit = gitAt(work, 'rev-parse', 'HEAD')
  const target = gitAt(bare, 'rev-parse', 'test')
  gitAt(bare, 'update-ref', 'refs/heads/feature/fixture', target)
  await fs.writeFile(join(work, 'fixture.txt'), 'staged\n')
  gitAt(work, 'add', 'fixture.txt')
  await fs.writeFile(join(work, 'fixture.txt'), 'modified\n')
  await fs.writeFile(join(work, 'untracked.txt'), 'local\n')
  const index = gitAt(work, 'ls-files', '--stage')

  assert.deepEqual(await send('fetch'), { state: 'choose-remote', remotes: ['gitlab', 'origin'] })
  assert.equal((await send('fetch', { remote: 'missing' })).code, 'remote_missing')
  const stream = await send('fetch', { remote: 'origin' }, { stream: true })
  assert.deepEqual(await stream.complete(), [
    { type: 'progress', step: 'repository' },
    { type: 'progress', step: 'remote' },
    { type: 'progress', step: 'fetch', params: { remote: 'origin' } },
    { type: 'result', data: { state: 'ready', result: { remote: 'origin' } } },
  ])
  assert.equal(gitAt(work, 'rev-parse', 'refs/remotes/origin/feature/fixture'), target)
  assert.equal(gitAt(work, 'rev-parse', 'HEAD'), sourceCommit)
  assert.equal(gitAt(work, 'ls-files', '--stage'), index)
  assert.equal(await fs.readFile(join(work, 'fixture.txt'), 'utf8'), 'modified\n')
  assert.equal(await fs.readFile(join(work, 'untracked.txt'), 'utf8'), 'local\n')

  gitAt(work, 'remote', 'remove', 'gitlab')
  assert.deepEqual(await send('fetch'), { state: 'ready', result: { remote: 'origin' } })
})

test('首次 Push 预检绑定实际仓库、提交和远端，只发布所选分支并设置上游', async t => {
  const { root, bare, work, workspace } = await fixtureRepository(t)
  const alias = { ...workspace, id: 'alias' }
  const send = operationOf(workspace, [workspace, alias])
  const remote = 'origin'
  const branch = 'feature/fixture'
  gitAt(work, 'config', 'push.followTags', 'true')
  gitAt(work, 'config', 'push.recurseSubmodules', 'only')
  gitAt(work, 'config', 'remote.origin.mirror', 'true')
  gitAt(work, 'config', 'remote.origin.push', 'refs/heads/main:refs/heads/unselected')
  gitAt(work, 'tag', '-a', 'should-not-push', '-m', 'local tag')

  assert.deepEqual(await send('push-preview'), { state: 'choose-remote', remotes: ['gitlab', 'origin'] })
  const { token, preview } = confirmedPreview(await send('push-preview', { remote }))
  const head = gitAt(work, 'rev-parse', 'HEAD')
  assert.deepEqual({ ...preview, headCommit: undefined }, {
    remote, sourceBranch: branch, sourceCommit: head,
    targetBranch: branch, upstreamNew: true, ahead: null, behind: null,
    commits: null, commitsTotal: null, headCommit: undefined,
  })
  assert.equal(preview.headCommit.hash, head)
  assert.equal(preview.headCommit.subject, 'feature')
  assert.equal((await send('push', { remote })).code, 'preview_stale')
  assert.equal((await send('push', { remote, token, workspaceId: alias.id })).code, 'preview_stale')
  await fs.mkdir(join(root, 'separate.git'))
  gitAt(join(root, 'separate.git'), 'init', '--bare', '--initial-branch=main')
  gitAt(work, 'remote', 'set-url', '--push', remote, join(root, 'separate.git'))
  assert.equal((await send('push', { remote, token })).code, 'preview_stale')
  assert.equal(gitAt(join(root, 'separate.git'), 'for-each-ref', '--format=%(refname)'), '')
  gitAt(work, 'remote', 'set-url', '--push', remote, bare)
  gitAt(work, 'commit', '--allow-empty', '--message=newer')
  assert.equal((await send('push', { remote, token })).code, 'preview_stale')
  assert.equal(gitAt(bare, 'for-each-ref', '--format=%(refname)'), 'refs/heads/main\nrefs/heads/test')

  const previewEvents = await (await send('push-preview', { remote }, { stream: true })).complete()
  assert.deepEqual(previewEvents.slice(0, -1), [
    { type: 'progress', step: 'repository' },
    { type: 'progress', step: 'remote' },
    { type: 'progress', step: 'pushPreview', params: { remote, branch } },
  ])
  const updated = confirmedPreview(previewEvents.at(-1).data)
  const pushEvents = await (await send('push', { remote, token: updated.token }, { stream: true })).complete()
  assert.deepEqual(pushEvents, [
    { type: 'progress', step: 'repository' },
    { type: 'progress', step: 'remote' },
    { type: 'progress', step: 'push', params: { remote, branch, commit: updated.preview.sourceCommit.slice(0, 8) } },
    { type: 'progress', step: 'upstream', params: { remote, branch } },
    { type: 'result', data: { state: 'ready', result: { remote, targetBranch: branch } } },
  ])
  assert.equal(gitAt(bare, 'rev-parse', branch), updated.preview.sourceCommit)
  assert.equal(gitAt(bare, 'for-each-ref', '--format=%(refname)'), 'refs/heads/feature/fixture\nrefs/heads/main\nrefs/heads/test')
  assert.equal(gitAt(work, 'config', 'branch.feature/fixture.remote'), remote)
  assert.equal(gitAt(work, 'config', 'branch.feature/fixture.merge'), 'refs/heads/feature/fixture')
  const tracked = confirmedPreview(await send('push-preview')).preview
  assert.deepEqual([tracked.upstreamNew, tracked.ahead, tracked.behind], [false, 0, 0])
})

test('已有上游用准确的 remote、远端分支及 Git 跟踪映射，并区分两种推送拒绝', async t => {
  const { bare, work, workspace } = await fixtureRepository(t)
  const send = operationOf(workspace)
  const remote = 'team/origin'
  const targetBranch = 'review/other'
  const targetRef = `refs/heads/${targetBranch}`
  const main = gitAt(bare, 'rev-parse', 'main')
  const testTip = gitAt(bare, 'rev-parse', 'test')
  gitAt(work, 'remote', 'add', remote, bare)
  gitAt(work, 'config', 'remote.team/origin.fetch', '+refs/heads/*:refs/remotes/custom/*')
  gitAt(work, 'config', 'branch.feature/fixture.remote', remote)
  gitAt(work, 'config', 'branch.feature/fixture.merge', targetRef)
  gitAt(bare, 'update-ref', targetRef, main)

  const knownUpstream = confirmedPreview(await send('push-preview')).preview
  assert.deepEqual([knownUpstream.remote, knownUpstream.targetBranch, knownUpstream.upstreamNew, knownUpstream.ahead, knownUpstream.behind],
    [remote, targetBranch, false, null, null])
  assert.equal((await send('push-preview', { remote: 'origin' })).code, 'remote_mismatch')
  assert.deepEqual(await send('fetch'), { state: 'ready', result: { remote } })
  assert.equal(gitAt(work, 'rev-parse', 'refs/remotes/custom/review/other'), main)
  const { token, preview } = confirmedPreview(await send('push-preview'))
  assert.deepEqual([preview.ahead, preview.behind], [1, 0])

  gitAt(bare, 'update-ref', targetRef, testTip)
  assert.equal((await send('push', { remote, token })).code, 'push_non_fast_forward')
  assert.equal(gitAt(bare, 'rev-parse', targetRef), testTip)
  assert.deepEqual(await send('fetch'), { state: 'ready', result: { remote } })
  const diverged = confirmedPreview(await send('push-preview')).preview
  assert.deepEqual([diverged.ahead, diverged.behind], [1, 1])

  gitAt(bare, 'update-ref', targetRef, main)
  await fs.writeFile(join(bare, 'hooks', 'pre-receive'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  const rejected = await send('push', { remote, token })
  assert.equal(rejected.code, 'push_remote_rejected')
  assert.equal(gitAt(bare, 'rev-parse', targetRef), main)
  await fs.writeFile(join(bare, 'hooks', 'pre-receive'), '#!/bin/sh\nexit 0\n')
  assert.deepEqual(await send('push', { remote, token }), { state: 'ready', result: { remote, targetBranch } })
  assert.equal(gitAt(bare, 'rev-parse', targetRef), preview.sourceCommit)
  assert.equal(gitAt(bare, 'for-each-ref', '--format=%(refname)', 'refs/heads/feature/fixture'), '')
})

test('首次 Push 已推送但未绑定上游时报告部分成功；本地或多上游不误当首次发布', async t => {
  const { bare, work, workspace } = await fixtureRepository(t)
  const send = operationOf(workspace)
  const remote = 'origin'
  gitAt(work, 'config', 'branch.feature/fixture.remote', '.')
  gitAt(work, 'config', 'branch.feature/fixture.merge', 'refs/heads/main')
  assert.equal((await send('push-preview', { remote })).code, 'upstream_ambiguous')
  assert.deepEqual(await send('fetch'), { state: 'choose-remote', remotes: ['gitlab', 'origin'] })
  gitAt(work, 'config', 'branch.feature/fixture.remote', remote)
  gitAt(work, 'config', '--add', 'branch.feature/fixture.merge', 'refs/heads/test')
  assert.equal((await send('push-preview', { remote })).code, 'upstream_ambiguous')
  assert.deepEqual(await send('fetch'), { state: 'choose-remote', remotes: ['gitlab', 'origin'] })

  gitAt(work, 'config', '--unset-all', 'branch.feature/fixture.merge')
  gitAt(work, 'config', '--unset', 'branch.feature/fixture.remote')
  gitAt(work, 'remote', 'remove', 'gitlab')
  gitAt(work, 'config', 'remote.origin.fetch', '+refs/heads/main:refs/remotes/origin/main')
  const { token, preview } = confirmedPreview(await send('push-preview'))
  assert.equal(preview.upstreamNew, true)
  const response = await send('push', { remote, token })
  assert.equal(response.state, 'ready')
  assert.equal(response.result.targetBranch, 'feature/fixture')
  assert.ok(typeof response.result.upstreamError === 'string' && response.result.upstreamError !== '')
  assert.equal(gitAt(bare, 'rev-parse', 'feature/fixture'), preview.sourceCommit)
  assert.equal(gitAt(work, 'for-each-ref', '--format=%(upstream)', 'refs/heads/feature/fixture'), '')
})

test('合到 test 需要当前预检，仅将已提交的内容合入真实推送目标', async t => {
  const { root, bare, work, workspace } = await fixtureRepository(t)
  const send = operationOf(workspace)
  const targetStart = gitAt(bare, 'rev-parse', 'test')
  const merge = token => send('merge', { token, targetBranch: 'test', remote: 'origin' })
  assert.equal((await merge()).code, 'preview_stale')
  assert.equal((await send('merge-preview', { targetBranch: 'feature/fixture' })).code, 'branch_same')
  assert.equal((await send('merge-preview', { targetBranch: 'bad branch' })).code, 'target_invalid')
  assert.equal((await send('merge-preview', { remote: 'upstream' })).code, 'remote_missing')
  assert.equal((await send('merge-preview', { targetBranch: 'missing' })).code, 'target_missing')

  const other = join(root, 'push-target.git')
  await fs.mkdir(other)
  gitAt(other, 'init', '--bare', '--initial-branch=main')
  gitAt(work, 'remote', 'set-url', '--push', 'origin', other)
  assert.equal((await send('merge-preview')).code, 'target_missing', '不能用 Fetch 地址上的分支代替真正推送目标')
  gitAt(work, 'config', '--add', 'remote.origin.pushurl', bare)
  assert.equal((await send('merge-preview')).code, 'remote_ambiguous')
  assert.deepEqual(await send('fetch', { remote: 'origin' }), { state: 'ready', result: { remote: 'origin' } })
  gitAt(work, 'config', '--replace-all', 'remote.origin.pushurl', bare)

  const initial = confirmedPreview(await send('merge-preview'))
  gitAt(work, 'commit', '--allow-empty', '--message=newer')
  assert.equal((await merge(initial.token)).code, 'preview_stale')
  assert.equal(gitAt(bare, 'rev-parse', 'test'), targetStart)
  await fs.writeFile(join(work, 'fixture.txt'), 'staged dirty\n')
  gitAt(work, 'add', 'fixture.txt')
  await fs.writeFile(join(work, 'fixture.txt'), 'unstaged dirty\n')
  await fs.writeFile(join(work, 'untracked.txt'), 'local\n')
  const localIndex = gitAt(work, 'ls-files', '--stage')
  const sourceCommit = gitAt(work, 'rev-parse', 'HEAD')
  const { token, preview } = confirmedPreview(await send('merge-preview'))
  assert.deepEqual({
    remote: preview.remote, sourceBranch: preview.sourceBranch, sourceCommit: preview.sourceCommit,
    targetBranch: preview.targetBranch, dirty: preview.dirty,
  }, { remote: 'origin', sourceBranch: 'feature/fixture', sourceCommit, targetBranch: 'test', dirty: true })
  assert.equal(preview.headCommit.hash, sourceCommit)
  assert.equal(preview.headCommit.subject, 'newer')
  assert.equal(preview.commitsTotal, 2)
  assert.deepEqual(preview.commits.map(item => item.subject), ['newer', 'feature'])

  const events = await (await send('merge', { token, targetBranch: 'test', remote: 'origin' }, { stream: true })).complete()
  const body = events.at(-1).data
  assert.equal(body.state, 'ready')
  assert.equal(body.result.alreadyUpToDate, false)
  assert.equal(body.result.sourceBranch, 'feature/fixture')

  const merged = gitAt(bare, 'rev-parse', 'test')
  const destination = { remote: 'origin', branch: 'test' }
  assert.deepEqual(events.slice(0, -1), [
    { type: 'progress', step: 'repository' },
    { type: 'progress', step: 'remote' },
    { type: 'progress', step: 'mergeTarget', params: destination },
    { type: 'progress', step: 'mergeFetch', params: destination },
    { type: 'progress', step: 'mergeWorktree' },
    { type: 'progress', step: 'merge', params: { ...destination, commit: sourceCommit.slice(0, 8) } },
    { type: 'progress', step: 'push', params: { ...destination, commit: merged.slice(0, 8) } },
  ])
  const parents = gitAt(bare, 'rev-list', '--parents', '-n', '1', 'test').split(/\s+/)
  assert.deepEqual(parents, [merged, targetStart, sourceCommit])
  assert.equal(gitAt(bare, 'show', `${merged}:fixture.txt`), 'feature')
  assert.equal(gitAt(bare, 'ls-tree', '--name-only', merged, 'untracked.txt'), '')
  assert.equal(gitAt(bare, 'for-each-ref', '--format=%(refname)', 'refs/heads/feature/fixture'), '')
  assert.equal(gitAt(work, 'rev-parse', 'HEAD'), sourceCommit)
  assert.equal(gitAt(work, 'ls-files', '--stage'), localIndex)
  assert.equal(await fs.readFile(join(work, 'fixture.txt'), 'utf8'), 'unstaged dirty\n')
  assert.equal(await fs.readFile(join(work, 'untracked.txt'), 'utf8'), 'local\n')

  const simulated = confirmedPreview(await send('merge-preview', { simulate: true }))
  assert.equal(simulated.preview.alreadyUpToDate, true)
  const freshToken = simulated.token
  const again = await merge(freshToken)
  assert.equal(again.result.alreadyUpToDate, true)
  assert.equal(gitAt(bare, 'rev-parse', 'test'), merged)
  const moved = gitAt(bare, 'commit-tree', 'main^{tree}', '-p', merged, '-m', 'remote only')
  gitAt(bare, 'update-ref', 'refs/heads/test', moved)
  assert.equal((await merge(freshToken)).code, 'preview_stale')
  assert.equal(gitAt(bare, 'rev-parse', 'test'), moved)
})

test('模拟合并抓取远端实际目标并检出冲突，不写任何分支、FETCH_HEAD、索引和工作文件', async t => {
  const { root, work, bare, workspace } = await fixtureRepository(t)
  const send = operationOf(workspace)
  const sibling = join(root, 'sibling')
  gitAt(root, 'clone', '--quiet', '--branch=test', bare, sibling)
  const advanceTarget = () => {
    gitAt(sibling, 'commit', '--quiet', '--allow-empty', '--all', '--message=advance')
    gitAt(sibling, 'push', '--quiet', 'origin', 'HEAD:test')
  }
  advanceTarget()
  const target = gitAt(bare, 'rev-parse', 'test')
  gitAt(work, 'fetch', '--quiet', 'origin', 'main')
  await fs.writeFile(join(work, 'fixture.txt'), 'staged')
  gitAt(work, 'add', 'fixture.txt')
  await fs.writeFile(join(work, 'fixture.txt'), 'unstaged')
  await fs.writeFile(join(work, 'local-only.txt'), 'local')
  const snapshot = () => [
    gitAt(work, 'worktree', 'list', '--porcelain'), gitAt(work, 'show-ref', '--head'),
    gitAt(work, 'rev-parse', 'FETCH_HEAD'), gitAt(work, 'ls-files', '--stage'), gitAt(work, 'diff'),
  ]
  const before = snapshot()
  const initial = confirmedPreview(await send('merge-preview'))
  assert.ok(!('alreadyUpToDate' in initial.preview))
  assert.equal(initial.preview.commits, null, '远端新目标提交尚未抓取到本地时，不伪造差异提交列表')
  assert.equal(initial.preview.headCommit.subject, 'feature')
  const events = await (await send('merge-preview', { simulate: true }, { stream: true })).complete()
  assert.deepEqual(events.slice(0, -1).map(event => event.step), ['repository', 'remote', 'mergeTarget', 'mergeFetch', 'mergeSimulate'])
  const simulated = confirmedPreview(events.at(-1).data)
  assert.equal(simulated.preview.alreadyUpToDate, false)
  assert.equal(simulated.preview.commitsTotal, 1)
  assert.deepEqual(simulated.preview.commits.map(item => item.subject), ['feature'])
  assert.deepEqual(
    { ...simulated.preview, alreadyUpToDate: undefined, commits: undefined, commitsTotal: undefined },
    { ...initial.preview, alreadyUpToDate: undefined, commits: undefined, commitsTotal: undefined },
  )
  assert.ok(simulated.token === initial.token, '模拟结果不改变确认绑定的提交')
  assert.equal(gitAt(bare, 'rev-parse', 'test'), target)
  assert.deepEqual(snapshot(), before)

  await fs.writeFile(join(sibling, 'fixture.txt'), 'conflicting remote edit')
  advanceTarget()
  const conflicting = gitAt(bare, 'rev-parse', 'test')
  assert.equal((await send('merge', { token: simulated.token })).code, 'preview_stale')
  const conflict = await send('merge-preview', { simulate: true })
  assert.equal(conflict.code, 'merge_conflict')
  assert.ok(!('preview' in conflict) && !conflict.message.includes(root))
  assert.equal((await send('merge-preview', { simulate: true, targetBranch: 'missing' })).code, 'target_missing')
  assert.equal(gitAt(bare, 'rev-parse', 'test'), conflicting)
  assert.deepEqual(snapshot(), before)
  assert.equal(await fs.readFile(join(work, 'local-only.txt'), 'utf8'), 'local')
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

test('局部刷新与 Fetch 使共享同一 Git 引用的其他 worktree 全量缓存失效', async t => {
  const { root, work, workspace } = await fixtureRepository(t)
  const linked = { id: 'linked', path: join(root, 'linked') }
  gitAt(work, 'worktree', 'add', '--quiet', linked.path, 'main')
  gitAt(linked.path, 'branch', '--set-upstream-to=origin/main')
  const send = operationOf(workspace, [workspace, linked])
  const behind = async () => (await send('status', { workspaceId: undefined })).repositories[1].behind
  assert.equal(await behind(), 0)
  gitAt(work, 'update-ref', 'refs/remotes/origin/main', 'HEAD')
  assert.equal(await behind(), 0, '全量仍复用短期缓存')
  const local = await send('status', { fresh: true })
  assert.deepEqual(local.repositories.map(row => row.workspaceId), [workspace.id])
  assert.equal(await behind(), 1)
  assert.equal((await send('fetch', { remote: 'origin' })).state, 'ready')
  assert.equal(await behind(), 0)
})

test('较早启动的全量扫描晚于局部刷新返回时不能覆盖较新的全量缓存', async t => {
  const { work, workspace } = await fixtureRepository(t)
  const send = operationOf(workspace)
  const full = async () => (await send('status', { workspaceId: undefined })).repositories[0]
  const captured = Promise.withResolvers()
  const release = Promise.withResolvers()
  const realpath = fs.realpath
  let calls = 0
  t.mock.method(fs, 'realpath', async path => {
    // 发现目录、确认根、Git 状态读取后复核顶层；只延迟第一次扫描的最后一步。
    if (path === work && ++calls === 3) {
      captured.resolve()
      await release.promise
    }
    return realpath(path)
  })
  const earlier = full()
  await Promise.race([captured.promise, earlier.then(() => assert.fail('旧请求未进入等待点'))])
  try {
    await fs.writeFile(join(work, 'changed.txt'), 'changed')
    assert.equal((await send('status', { fresh: true })).repositories[0].dirty, true)
    assert.equal((await full()).dirty, true)
  } finally {
    release.resolve()
  }
  assert.equal((await earlier).dirty, false)
  assert.equal((await full()).dirty, true)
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

test('从推送远程解析 GitLab 项目地址并拒绝本地路径', async t => {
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

async function waitForFixture(file) {
  for (let attempt = 0; attempt < 500; attempt++) {
    try { await fs.access(file); return } catch (error) { if (error.code !== 'ENOENT') throw error }
    await delay(10)
  }
  assert.fail('未收到 mock 子进程的门闩信号')
}

test('MR 使用真实上游：仅源提交不同时确认，保护未发布、请求失败、预检失效和分支切换', { timeout: 15_000 }, async t => {
  const { root, bare, work, workspace } = await fixtureRepository(t)
  const remote = 'team/gitlab'
  const sourceBranch = 'feature/fixture'
  const remoteSourceBranch = 'review/mr-source'
  gitAt(work, 'remote', 'rename', 'gitlab', remote)
  gitAt(work, 'config', `branch.${sourceBranch}.remote`, remote)
  gitAt(work, 'config', `branch.${sourceBranch}.merge`, `refs/heads/${remoteSourceBranch}`)
  // 同名分支已发布，MR 仍然只认与 Push 一致的不同名上游。
  const main = gitAt(bare, 'rev-parse', 'main')
  gitAt(bare, 'update-ref', `refs/heads/${sourceBranch}`, main)

  const bin = join(root, 'bin')
  const transportMode = join(root, 'transport-mode')
  const lookupMode = join(root, 'lookup-mode')
  const lookupStarted = join(root, 'lookup-started')
  const lookupStopped = join(root, 'lookup-stopped')
  const lookupRelease = join(root, 'lookup-release')
  const posted = join(root, 'posted.json')
  await fs.mkdir(bin)
  await fs.writeFile(transportMode, 'ready')
  await fs.writeFile(lookupMode, 'ready')
  await fs.writeFile(join(bin, 'ssh'), `#!/usr/bin/env node
const fs = require('node:fs')
const { spawnSync } = require('node:child_process')
const mode = fs.readFileSync(${JSON.stringify(transportMode)}, 'utf8')
if (mode !== 'ready') {
  const reason = mode === 'auth' ? 'Authentication failed' : 'Could not resolve hostname'
  console.error(reason + ': https://fixture-user:fixture-placeholder@gitlab.example.invalid/ ' + ${JSON.stringify(root)})
  process.exit(1)
}
process.exit(spawnSync('git', ['upload-pack', ${JSON.stringify(bare)}], { stdio: 'inherit' }).status ?? 1)
`, { mode: 0o755 })
  await fs.writeFile(join(bin, 'glab'), `#!/usr/bin/env node
const fs = require('node:fs')
const args = process.argv.slice(2)
const [command, hostnameFlag, hostname, endpoint] = args
if (command === '--version') process.exit(0)
if (command !== 'api' || hostnameFlag !== '--hostname' || hostname !== 'gitlab.example.invalid') process.exit(1)
const postFile = ${JSON.stringify(posted)}
const mr = { iid: 12, web_url: 'https://gitlab.example.invalid/group/repo/-/merge_requests/12?fixture_probe=ignored',
  state: 'opened', source_project_id: 10, target_project_id: 10, source_branch: ${JSON.stringify(remoteSourceBranch)}, target_branch: 'main' }
if (endpoint === 'projects/group%2Frepo') console.log(JSON.stringify({ default_branch: 'main' }))
else if (endpoint?.startsWith('projects/group%2Frepo/merge_requests?')) {
  const query = new URLSearchParams(endpoint.split('?')[1])
  if (query.get('source_branch') !== ${JSON.stringify(remoteSourceBranch)} ||
      !['main', 'release'].includes(query.get('target_branch')) || query.get('state') !== 'opened') process.exit(1)
  const mode = fs.readFileSync(${JSON.stringify(lookupMode)}, 'utf8')
  if (mode === 'failure') process.exit(1)
  const reply = () => console.log(JSON.stringify(mode === 'existing' || fs.existsSync(postFile) ? [mr] : []))
  if (mode === 'hold') {
    process.on('SIGTERM', () => {
      fs.writeFileSync(${JSON.stringify(lookupStopped)}, '')
      process.exit(1)
    })
    fs.writeFileSync(${JSON.stringify(lookupStarted)}, '')
    const gate = setInterval(() => {
      if (!fs.existsSync(${JSON.stringify(root)})) process.exit(1)
      if (!fs.existsSync(${JSON.stringify(lookupRelease)})) return
      clearInterval(gate)
      reply()
    }, 10)
  } else reply()
} else if (args.includes('POST')) {
  fs.appendFileSync(postFile, JSON.stringify(args) + '\\n')
  console.log(JSON.stringify(mr))
} else process.exit(1)
`, { mode: 0o755 })
  setEnv(t, 'PATH', `${bin}${delimiter}${process.env.PATH}`)
  const alias = { ...workspace, id: 'alias' }
  const send = operationOf(workspace, [workspace, alias])
  const open = (args = {}, options) => send('mr-open-or-create', {
    expectedBranch: sourceBranch, title: 'Test title', ...args,
  }, options)
  const streamOptions = { stream: true }
  const lookupProgress = [
    { type: 'progress', step: 'repository' },
    { type: 'progress', step: 'remote' },
    { type: 'progress', step: 'mrProject' },
    { type: 'progress', step: 'mrLookup', params: { source: remoteSourceBranch, target: 'main' } },
  ]
  const sourceProgress = { type: 'progress', step: 'mrSource', params: { remote, branch: remoteSourceBranch } }
  const enterLookup = async (options, args = {}) => {
    await fs.writeFile(lookupMode, 'hold')
    for (const file of [lookupStarted, lookupStopped, lookupRelease]) await fs.rm(file, { force: true })
    const stream = await open(args, { ...streamOptions, ...options })
    for (const event of lookupProgress) assert.deepEqual(await stream.next(), event)
    await waitForFixture(lookupStarted)
    // 此时已读到子进程阶段，真实 glab mock 已启动，但仍未释放输出或请求创建。
    await assert.rejects(fs.access(lookupRelease), { code: 'ENOENT' })
    await assert.rejects(fs.access(posted), { code: 'ENOENT' })
    return stream
  }

  assert.equal((await open({ expectedBranch: undefined })).code, 'input')
  assert.equal((await open({ expectedBranch: 'main' })).code, 'source_changed')
  assert.equal((await send('mr', { create: true })).code, 'input')
  assert.equal((await send('mr-preview')).code, 'input')
  const missing = await (await open({}, streamOptions)).complete()
  assert.deepEqual(missing.slice(0, -1), [...lookupProgress, sourceProgress])
  assert.equal(missing.at(-1).data.code, 'source_unpublished')
  await assert.rejects(fs.access(posted), { code: 'ENOENT' })

  const pushToken = confirmedPreview(await send('push-preview')).token
  await fs.writeFile(transportMode, 'auth')
  const unauthenticated = await open()
  assert.equal(unauthenticated.state, 'error')
  assert.equal(unauthenticated.code, 'command_failed')
  assert.ok(!unauthenticated.message.includes(root) && !unauthenticated.message.includes('fixture-placeholder'))
  const pushAuth = await send('push', { remote, token: pushToken })
  assert.equal(pushAuth.code, 'push_auth')
  assert.ok(!pushAuth.message.includes(root) && !pushAuth.message.includes('fixture-placeholder'))
  await fs.writeFile(transportMode, 'network')
  const failed = await (await open({}, streamOptions)).complete()
  assert.deepEqual(failed.slice(0, -1), [...lookupProgress, sourceProgress])
  assert.equal(failed.at(-1).data.code, 'command_failed')
  assert.ok(!JSON.stringify(failed).includes(root) && !JSON.stringify(failed).includes('fixture-placeholder'))
  assert.equal((await send('push', { remote, token: pushToken })).code, 'push_network')
  await fs.writeFile(transportMode, 'ready')

  const remoteCommit = gitAt(bare, 'rev-parse', 'test')
  gitAt(bare, 'update-ref', `refs/heads/${remoteSourceBranch}`, remoteCommit)
  assert.deepEqual(await send('mr'), { state: 'ready', sourceBranch, mr: null }, '旧查询不能创建已发布分支的 MR')
  const unbornBranch = 'unborn'
  gitAt(work, 'config', `branch.${unbornBranch}.remote`, remote)
  gitAt(work, 'config', `branch.${unbornBranch}.merge`, `refs/heads/${remoteSourceBranch}`)
  gitAt(work, 'symbolic-ref', 'HEAD', `refs/heads/${unbornBranch}`)
  const unborn = await (await open({ expectedBranch: unbornBranch }, streamOptions)).complete()
  assert.deepEqual(unborn.slice(0, -1), lookupProgress)
  assert.equal(unborn.at(-1).data.code, 'source_unborn')
  gitAt(work, 'symbolic-ref', 'HEAD', `refs/heads/${sourceBranch}`)
  await fs.writeFile(lookupMode, 'failure')
  const lookupFailed = await (await open({}, streamOptions)).complete()
  assert.deepEqual(lookupFailed.slice(0, -1), lookupProgress)
  assert.equal(lookupFailed.at(-1).data.code, 'command_failed')
  await assert.rejects(fs.access(posted), { code: 'ENOENT' })

  const cancelled = await enterLookup()
  await cancelled.cancel()
  await waitForFixture(lookupStopped)
  assert.equal(await cancelled.next(), null)

  const requestAbort = new AbortController()
  const disconnected = await enterLookup({ signal: requestAbort.signal })
  requestAbort.abort()
  await waitForFixture(lookupStopped)
  const disconnectEvents = await disconnected.complete()
  assert.equal(disconnectEvents.length, 1)
  assert.equal(disconnectEvents[0].data.code, 'cancelled')

  const switching = await enterLookup()
  gitAt(work, 'checkout', '--quiet', 'main')
  await fs.writeFile(lookupRelease, '')
  const switched = await switching.complete()
  assert.deepEqual(switched.slice(0, -1), [sourceProgress])
  assert.equal(switched.at(-1).data.code, 'source_changed')
  await assert.rejects(fs.access(posted), { code: 'ENOENT' })
  gitAt(work, 'checkout', '--quiet', sourceBranch)

  const preflight = await enterLookup()
  let sourceCommit = gitAt(work, 'rev-parse', 'HEAD')
  await fs.writeFile(lookupRelease, '')
  const events = await preflight.complete()
  assert.deepEqual(events.slice(0, -1), [
    sourceProgress,
    { type: 'progress', step: 'mrRemoteDiffers', params: { localCommit: sourceCommit.slice(0, 8), remoteCommit: remoteCommit.slice(0, 8) }, tone: 'warn' },
  ])
  const { preview, token } = confirmedPreview(events.at(-1).data)
  assert.deepEqual(preview, { sourceBranch, sourceCommit, remote, remoteSourceBranch, remoteCommit, targetBranch: 'main' })
  await assert.rejects(fs.access(posted), { code: 'ENOENT' })
  await fs.writeFile(lookupMode, 'ready')
  assert.equal((await open({ token: 'invalid' })).code, 'preview_stale')
  assert.equal((await open({ token, workspaceId: alias.id })).code, 'preview_stale')
  assert.equal((await open({ token, title: 'changed' })).code, 'preview_stale')
  await fs.mkdir(join(root, 'DSH'))
  const metaFile = join(root, 'DSH', 'panel-meta.json')
  await fs.writeFile(metaFile, JSON.stringify({ workspaces: { [workspace.id]: { repositories: { '.': { baseBranch: 'release' } } } } }))
  assert.equal((await open({ token })).code, 'preview_stale')
  await fs.unlink(metaFile)
  gitAt(work, 'push', '--quiet', 'origin', `HEAD:refs/heads/${sourceBranch}`)
  gitAt(bare, 'update-ref', `refs/heads/${remoteSourceBranch}`, sourceCommit)
  assert.equal((await open({ token })).code, 'preview_stale', '即使变为同一提交也不能跳过已提供的令牌')
  gitAt(bare, 'update-ref', `refs/heads/${remoteSourceBranch}`, remoteCommit)
  const moving = await enterLookup(undefined, { token })
  gitAt(work, 'commit', '--allow-empty', '--message=during lookup')
  await fs.writeFile(lookupRelease, '')
  assert.equal((await moving.complete()).at(-1).data.code, 'preview_stale')
  await fs.writeFile(lookupMode, 'ready')
  assert.equal((await open({ token })).code, 'preview_stale')
  await assert.rejects(fs.access(posted), { code: 'ENOENT' })

  sourceCommit = gitAt(work, 'rev-parse', 'HEAD')
  const updated = confirmedPreview(await open())
  assert.equal(updated.preview.sourceCommit, sourceCommit)
  const created = { state: 'ready', sourceBranch, mr: { iid: 12,
    url: 'https://gitlab.example.invalid/group/repo/-/merge_requests/12', state: 'opened', created: true, target: 'main' } }
  const existing = { ...created, mr: { ...created.mr, created: false } }
  await fs.writeFile(lookupMode, 'existing')
  assert.deepEqual(await open({ token: updated.token }), existing, '确认前已出现 MR 必须直接打开')
  await assert.rejects(fs.access(posted), { code: 'ENOENT' })
  await fs.writeFile(lookupMode, 'ready')
  const creating = await open({ token: updated.token }, streamOptions)
  assert.deepEqual(await creating.complete(), [
    ...lookupProgress, sourceProgress,
    { type: 'progress', step: 'mrCreate', params: { source: remoteSourceBranch, target: 'main' } },
    { type: 'result', data: created },
  ])

  await fs.writeFile(transportMode, 'network')
  assert.deepEqual(await (await open({}, streamOptions)).complete(), [...lookupProgress, { type: 'result', data: existing }],
    '找到 MR 后既不检查远端源分支，也不创建')
  assert.deepEqual(await send('mr'), existing)
  gitAt(work, 'symbolic-ref', 'HEAD', `refs/heads/${unbornBranch}`)
  assert.deepEqual(await open({ expectedBranch: unbornBranch }), { ...existing, sourceBranch: unbornBranch },
    '找到 MR 后不要求本地分支已有提交')
  const posts = (await fs.readFile(posted, 'utf8')).trim().split('\n')
  assert.equal(posts.length, 1)
  const fields = JSON.parse(posts[0]).filter(arg => /^(?:source_branch|target_branch|title)=/.test(arg))
  assert.deepEqual(fields, [`source_branch=${remoteSourceBranch}`, 'target_branch=main', 'title=Test title'])

  // 模拟该 MR 已关闭；远端与本地完全同步时无需预检确认。
  gitAt(work, 'symbolic-ref', 'HEAD', `refs/heads/${sourceBranch}`)
  gitAt(work, 'push', '--quiet', 'origin', `HEAD:refs/heads/${sourceBranch}`)
  gitAt(bare, 'update-ref', `refs/heads/${remoteSourceBranch}`, sourceCommit)
  await fs.writeFile(transportMode, 'ready')
  await fs.unlink(posted)
  assert.deepEqual(await open(), created)
  assert.equal((await fs.readFile(posted, 'utf8')).trim().split('\n').length, 1)
})

test('交付状态只读查询本项目 opened 或最近 merged MR，校验分支、流水线和链接并区分空结果与错误', async t => {
  const { root, work, workspace } = await fixtureRepository(t)
  const sourceBranch = 'feature/fixture'
  const remoteSourceBranch = 'review/upstream'
  const targetBranch = 'release'
  gitAt(work, 'config', `branch.${sourceBranch}.remote`, 'gitlab')
  gitAt(work, 'config', `branch.${sourceBranch}.merge`, `refs/heads/${remoteSourceBranch}`)
  await fs.mkdir(join(root, 'DSH'))
  await fs.writeFile(join(root, 'DSH', 'panel-meta.json'), JSON.stringify({
    version: 1, workspaces: { [workspace.id]: { repositories: { '.': { baseBranch: targetBranch } } } },
  }))
  const bin = join(root, 'bin')
  const replies = join(root, 'replies.json')
  const calls = join(root, 'calls.jsonl')
  await fs.mkdir(bin)
  await fs.writeFile(join(bin, 'ssh'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  await fs.writeFile(join(bin, 'glab'), `#!/usr/bin/env node
const fs = require('node:fs')
const args = process.argv.slice(2)
if (args[0] === '--version') process.exit(0)
fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + '\\n')
const [command, flag, host, endpoint] = args
if (args.length !== 4 || command !== 'api' || flag !== '--hostname' || host !== 'gitlab.example.invalid') process.exit(1)
const data = JSON.parse(fs.readFileSync(${JSON.stringify(replies)}, 'utf8'))
if (!Object.hasOwn(data, endpoint)) process.exit(1)
console.log(JSON.stringify(data[endpoint]))
`, { mode: 0o755 })
  setEnv(t, 'PATH', `${bin}${delimiter}${process.env.PATH}`)
  const send = operationOf(workspace)
  const read = (args = {}) => send('delivery-status', { expectedBranch: sourceBranch, ...args })
  const respond = data => fs.writeFile(replies, JSON.stringify(data))
  const base = 'projects/group%2Frepo/merge_requests'
  const query = new URLSearchParams({ source_branch: remoteSourceBranch, target_branch: targetBranch, per_page: '100' })
  const opened = `${base}?state=opened&${query}`
  const merged = `${base}?state=merged&${query}&order_by=merged_at&sort=desc`
  const project = 'https://gitlab.example.invalid/group/repo/-'
  const item = (iid, state) => ({
    iid, state, web_url: `${project}/merge_requests/${iid}?tracker=ignored`, source_project_id: 5, target_project_id: 5,
    source_branch: remoteSourceBranch, target_branch: targetBranch,
  })
  const open = item(12, 'opened')
  const older = item(14, 'merged')
  const latest = item(19, 'merged')
  const fork = { ...open, source_project_id: 7 }
  const ready = { state: 'ready', sourceBranch, remoteSourceBranch, targetBranch }
  const pipeline = { id: 37, status: 'running', web_url: `${project}/pipelines/37?tracker=ignored#anchor` }
  const detail = { ...open, has_conflicts: false, head_pipeline: pipeline }
  const withOpen = details => respond({ [opened]: [fork, open], [`${base}/12`]: details })
  const lookup = async () => (await fs.readFile(calls, 'utf8')).trim().split('\n').map(line => JSON.parse(line))

  assert.equal((await read({ expectedBranch: undefined })).code, 'input')
  assert.equal((await read({ expectedBranch: 'main' })).code, 'source_changed')
  assert.equal((await read({ create: true })).code, 'input')
  await assert.rejects(fs.access(calls), { code: 'ENOENT' })
  await withOpen(detail)
  assert.deepEqual(await read(), { ...ready, mr: {
    iid: 12, url: `${project}/merge_requests/12`, state: 'opened', target: targetBranch, conflicts: false,
    pipeline: { status: 'running', url: `${project}/pipelines/37` },
  } })
  assert.deepEqual((await lookup()).map(args => args[3]), [opened, `${base}/12`])
  await withOpen({ ...detail, has_conflicts: true, head_pipeline: { status: 'failed' } })
  const failed = await read()
  assert.equal(failed.mr.conflicts, true)
  assert.deepEqual(failed.mr.pipeline, { status: 'failed' })
  await respond({
    [opened]: [fork, { ...open, source_branch: 'different' }, { ...open, target_branch: 'other' }],
    [merged]: [latest, older], [`${base}/19`]: { ...latest, head_pipeline: null },
  })
  assert.deepEqual(await read(), { ...ready, mr: {
    iid: 19, url: `${project}/merge_requests/19`, state: 'merged', target: targetBranch, conflicts: null, pipeline: null,
  } })
  await respond({ [opened]: [], [merged]: [] })
  assert.deepEqual(await read(), { ...ready, mr: null })
  await respond({ [opened]: [] })
  assert.equal((await read()).code, 'command_failed', '查已合并 MR 失败不是没有 MR')
  await respond({ [opened]: [open] })
  assert.equal((await read()).code, 'command_failed', '详情不可读不能显示成没有流水线')
  await respond({ [opened]: {} })
  assert.equal((await read()).code, 'gitlab_response')
  for (const invalid of [
    { ...detail, source_project_id: 14 }, { ...detail, target_branch: 'other' },
    { ...detail, web_url: `${project}/merge_requests/12/../../other` },
    { ...detail, head_pipeline: {} },
    { ...detail, head_pipeline: { ...pipeline, web_url: 'https://gitlab.example.invalid/group/other/-/pipelines/37' } },
    { ...detail, head_pipeline: { ...pipeline, web_url: 'https://identity@gitlab.example.invalid/group/repo/-/pipelines/37' } },
  ]) {
    await withOpen(invalid)
    const result = await read()
    assert.equal(result.code, 'gitlab_response')
    assert.ok(!JSON.stringify(result).includes('identity') && !JSON.stringify(result).includes(root))
  }
  assert.ok((await lookup()).every(args => args.length === 4 && args[3].startsWith(base)), '只能用 GET 查询当前项目 MR')
})

test('status 返回最新提交、未提交改动分类与测试分支已合状态，changes 返回文件明细', async t => {
  const { work, workspace } = await fixtureRepository(t)
  const send = operationOf(workspace)
  const host = fakeHost([workspace])
  const readStatus = async (args = {}) => (await (await host.git.fetch(request({
    action: 'status', workspaceId: workspace.id, fresh: true, ...args,
  }))).json()).repositories[0]

  // 初始未合入 origin/test
  let row = await readStatus({ targetBranch: 'test' })
  assert.equal(row.headCommit.subject, 'feature')
  assert.equal(row.headCommit.author, 'Fixture')
  assert.equal(row.headCommit.hash, gitAt(work, 'rev-parse', 'HEAD'))
  assert.deepEqual(row.changes, { staged: 0, unstaged: 0, untracked: 0, conflicted: 0 })
  assert.equal(row.targetMerged, false)
  assert.equal(row.targetRef, 'origin/test')

  // 构造暂存重命名、同时暂存+未暂存修改、以及未跟踪文件
  await fs.writeFile(join(work, 'keep.txt'), 'v1\n')
  gitAt(work, 'add', 'keep.txt')
  gitAt(work, 'commit', '--quiet', '--message=add keep')
  gitAt(work, 'mv', 'keep.txt', 'moved.txt')
  await fs.writeFile(join(work, 'fixture.txt'), 'staged content\n')
  gitAt(work, 'add', 'fixture.txt')
  await fs.writeFile(join(work, 'fixture.txt'), 'unstaged content\n')
  await fs.writeFile(join(work, 'new-file.txt'), 'untracked\n')

  row = await readStatus({ targetBranch: 'nonexistent-branch' })
  assert.equal(row.dirty, true)
  assert.deepEqual(row.changes, { staged: 2, unstaged: 1, untracked: 1, conflicted: 0 })
  assert.equal(row.targetMerged, null)
  assert.equal(row.targetRef, null)

  const changesBody = await send('changes')
  assert.equal(changesBody.state, 'ready')
  assert.deepEqual(changesBody.summary, { staged: 2, unstaged: 1, untracked: 1, conflicted: 0 })
  const byPath = new Map(changesBody.files.map(file => [file.path, file]))
  assert.equal(byPath.get('moved.txt')?.origPath, 'keep.txt')
  assert.equal(byPath.get('moved.txt')?.staged, true)
  assert.equal(byPath.get('fixture.txt')?.staged, true)
  assert.equal(byPath.get('fixture.txt')?.unstaged, true)
  assert.equal(byPath.get('new-file.txt')?.untracked, true)

  // 将当前提交合并到 test 并 fetch 后，targetMerged 变为 true
  const { token } = confirmedPreview(await send('merge-preview', { targetBranch: 'test', remote: 'origin' }))
  assert.equal((await send('merge', { token, targetBranch: 'test', remote: 'origin' })).state, 'ready')
  assert.equal((await send('fetch', { remote: 'origin' })).state, 'ready')
  row = await readStatus({ targetBranch: 'test' })
  assert.equal(row.targetMerged, true)
  assert.equal(row.targetRef, 'origin/test')
})

test('commits 与 commit-files 返回最近提交、未推送标记、相对基准提交和文件增删统计，push-preview 列出待推送提交', async t => {
  const { root, work, workspace } = await fixtureRepository(t)
  const meta = createWorkspaceMeta({ file: join(root, 'DSH', 'panel-meta.json') })
  await meta.recordWorkspaceRepositories(workspace.id, [{ key: '.', baseBranch: 'main' }])
  const send = operationOf(workspace)

  // 发布一次 feature/fixture 并再追加两个本地未推送提交
  gitAt(work, 'push', '--quiet', '--set-upstream', 'origin', 'feature/fixture')
  await fs.writeFile(join(work, 'extra.txt'), 'line1\nline2\n')
  gitAt(work, 'add', 'extra.txt')
  gitAt(work, 'commit', '--quiet', '--message=add extra')
  const addedHash = gitAt(work, 'rev-parse', 'HEAD')
  gitAt(work, 'mv', 'extra.txt', 'renamed.txt')
  await fs.writeFile(join(work, 'renamed.txt'), 'line1\nline2\nline3\n')
  gitAt(work, 'add', '--all')
  gitAt(work, 'commit', '--quiet', '--message=rename extra')
  const renamedHash = gitAt(work, 'rev-parse', 'HEAD')

  // push-preview 列出待推送的两个提交
  const { preview } = confirmedPreview(await send('push-preview', { remote: 'origin' }))
  assert.equal(preview.ahead, 2)
  assert.equal(preview.commitsTotal, 2)
  assert.deepEqual(preview.commits.map(item => item.subject), ['rename extra', 'add extra'])

  // commits 区分已推送与未推送，并计算相对基准 main 的分支提交
  const commitsBody = await send('commits', { limit: 10 })
  assert.equal(commitsBody.state, 'ready')
  assert.equal(commitsBody.resolvedBaseRef, 'main')
  assert.deepEqual(commitsBody.recent.map(item => [item.subject, item.pushed]), [
    ['rename extra', false],
    ['add extra', false],
    ['feature', true],
    ['base', true],
  ])
  assert.equal(commitsBody.branchCommits.baseRef, 'main')
  assert.equal(commitsBody.branchCommits.total, 3)
  assert.deepEqual(commitsBody.branchCommits.commits.map(item => item.subject), ['rename extra', 'add extra', 'feature'])

  // commit-files 返回普通提交和重命名提交的文件变更与行统计，拒绝非法 hash
  const addedFiles = await send('commit-files', { commit: addedHash.slice(0, 8) })
  assert.equal(addedFiles.state, 'ready')
  assert.deepEqual(addedFiles.files, [{ status: 'A', path: 'extra.txt', additions: 2, deletions: 0, binary: false }])

  const renamedFiles = await send('commit-files', { commit: renamedHash })
  assert.equal(renamedFiles.state, 'ready')
  assert.deepEqual(renamedFiles.files, [{ status: 'R', origPath: 'extra.txt', path: 'renamed.txt', additions: 1, deletions: 0, binary: false }])

  assert.equal((await send('commit-files', { commit: '--all' })).code, 'input')
  assert.equal((await send('commit-files', { commit: '0000000000' })).code, 'commit_not_found')
  assert.equal((await send('commits', { limit: 0 })).code, 'input')
})

test('同步主分支：分叉时预检冲突并生成合并提交，脏工作区、冲突与过期预检均拦截且不污染工作区', async t => {
  const { root, bare, work, workspace } = await fixtureRepository(t)
  const meta = createWorkspaceMeta({ file: join(root, 'DSH', 'panel-meta.json') })
  await meta.recordWorkspaceRepositories(workspace.id, [{ key: '.', baseBranch: 'main' }])
  const host = fakeHost([workspace])
  const send = async (action, args = {}, { stream } = {}) => {
    const response = await host.git.fetch(request({
      action, workspaceId: workspace.id, repositoryId: '.', ...args,
    }, stream ? ndjsonHeaders : undefined))
    return stream ? ndjsonReader(response) : response.json()
  }

  // 在另一克隆中推进远端 main 两个无冲突提交
  const sibling = join(root, 'sibling-main')
  gitAt(root, 'clone', '--quiet', '--branch=main', bare, sibling)
  await fs.writeFile(join(sibling, 'main-1.txt'), 'm1\n')
  gitAt(sibling, 'add', 'main-1.txt')
  gitAt(sibling, 'commit', '--quiet', '--message=main commit 1')
  await fs.writeFile(join(sibling, 'main-2.txt'), 'm2\n')
  gitAt(sibling, 'add', 'main-2.txt')
  gitAt(sibling, 'commit', '--quiet', '--message=main commit 2')
  gitAt(sibling, 'push', '--quiet', 'origin', 'main')
  const remoteMainHead = gitAt(bare, 'rev-parse', 'main')

  // fetch 后 scoped status 提示落后 origin/main 2 个提交
  assert.equal((await send('fetch', { remote: 'origin' })).state, 'ready')
  let row = (await (await host.git.fetch(request({
    action: 'status', workspaceId: workspace.id, fresh: true,
  }))).json()).repositories[0]
  assert.equal(row.baseBehind, 2)
  assert.equal(row.baseTrackingRef, 'origin/main')

  // 有未提交改动时禁止同步主分支
  await fs.writeFile(join(work, 'fixture.txt'), 'dirty edit\n')
  assert.equal((await send('sync-base-preview')).code, 'sync_dirty')
  gitAt(work, 'checkout', '--', 'fixture.txt')

  // 无冲突分叉预检：返回 merge 模式与待合入提交清单，不修改 HEAD
  const headBefore = gitAt(work, 'rev-parse', 'HEAD')
  const previewEvents = await (await send('sync-base-preview', {}, { stream: true })).complete()
  assert.deepEqual(previewEvents.slice(0, -1).map(event => event.step), ['repository', 'remote', 'syncBase', 'syncSimulate'])
  const { token, preview } = confirmedPreview(previewEvents.at(-1).data)
  assert.equal(preview.mode, 'merge')
  assert.equal(preview.alreadyUpToDate, false)
  assert.equal(preview.remote, 'origin')
  assert.equal(preview.baseBranch, 'main')
  assert.equal(preview.baseCommit, remoteMainHead)
  assert.equal(preview.commitsTotal, 2)
  assert.deepEqual(preview.commits.map(item => item.subject), ['main commit 2', 'main commit 1'])
  assert.equal(gitAt(work, 'rev-parse', 'HEAD'), headBefore)

  // 执行同步：生成两父合并提交，文件内容正确，baseBehind 归零
  const syncEvents = await (await send('sync-base', { remote: 'origin', baseBranch: 'main', token }, { stream: true })).complete()
  const syncBody = syncEvents.at(-1).data
  assert.equal(syncBody.state, 'ready')
  assert.equal(syncBody.result.mode, 'merge')
  assert.equal(syncBody.result.alreadyUpToDate, false)
  assert.equal(await fs.readFile(join(work, 'main-2.txt'), 'utf8'), 'm2\n')
  assert.equal(await fs.readFile(join(work, 'fixture.txt'), 'utf8'), 'feature\n')
  const parents = gitAt(work, 'rev-list', '--parents', '-n', '1', 'HEAD').split(' ')
  assert.equal(parents.length, 3, '分叉同步应生成两个父提交的标准合并提交')
  row = (await (await host.git.fetch(request({
    action: 'status', workspaceId: workspace.id, fresh: true,
  }))).json()).repositories[0]
  assert.equal(row.baseBehind, 0)

  // 已是最新时预检返回 up-to-date
  const upToDate = confirmedPreview(await send('sync-base-preview'))
  assert.equal(upToDate.preview.mode, 'up-to-date')
  assert.equal(upToDate.preview.alreadyUpToDate, true)

  // 远端 main 再次修改冲突文件：预检直接拦截并列出冲突文件，不污染工作区
  await fs.writeFile(join(sibling, 'fixture.txt'), 'conflict from main\n')
  gitAt(sibling, 'add', 'fixture.txt')
  gitAt(sibling, 'commit', '--quiet', '--message=conflicting main')
  gitAt(sibling, 'push', '--quiet', 'origin', 'main')
  const headStable = gitAt(work, 'rev-parse', 'HEAD')
  const conflict = await send('sync-base-preview')
  assert.equal(conflict.code, 'sync_conflict')
  assert.match(conflict.message, /fixture\.txt/)
  assert.equal(gitAt(work, 'rev-parse', 'HEAD'), headStable)
  assert.equal(gitAt(work, 'status', '--porcelain'), '')

  // 远端推进后旧 token 失效
  assert.equal((await send('sync-base', { remote: 'origin', baseBranch: 'main', token: upToDate.token })).code, 'preview_stale')
})

test('同步主分支：未分叉分支执行 fast-forward 且无基准记录时自动读取远端默认分支', async t => {
  const { root, bare, work, workspace } = await fixtureRepository(t)
  const send = operationOf(workspace)
  gitAt(work, 'checkout', '--quiet', '-b', 'feature/ff', 'main')

  const sibling = join(root, 'sibling-ff')
  gitAt(root, 'clone', '--quiet', '--branch=main', bare, sibling)
  await fs.writeFile(join(sibling, 'ff.txt'), 'fast-forward\n')
  gitAt(sibling, 'add', 'ff.txt')
  gitAt(sibling, 'commit', '--quiet', '--message=ff commit')
  gitAt(sibling, 'push', '--quiet', 'origin', 'main')
  const targetHead = gitAt(bare, 'rev-parse', 'main')

  const { token, preview } = confirmedPreview(await send('sync-base-preview'))
  assert.equal(preview.baseBranch, 'main')
  assert.equal(preview.mode, 'fast-forward')
  assert.equal(preview.alreadyUpToDate, false)
  assert.equal(preview.commitsTotal, 1)
  assert.deepEqual(preview.commits.map(item => item.subject), ['ff commit'])

  const done = await send('sync-base', { remote: 'origin', baseBranch: 'main', token })
  assert.equal(done.state, 'ready')
  assert.equal(done.result.mode, 'fast-forward')
  assert.equal(done.result.alreadyUpToDate, false)
  assert.equal(gitAt(work, 'rev-parse', 'HEAD'), targetHead)
  assert.equal(gitAt(work, 'rev-list', '--parents', '-n', '1', 'HEAD').split(' ').length, 2, '快进不应产生合并提交')
})
