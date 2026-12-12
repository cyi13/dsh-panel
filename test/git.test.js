import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import { devNull, tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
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
  assert.deepEqual(preview, { remote, sourceBranch: branch, sourceCommit: gitAt(work, 'rev-parse', 'HEAD'),
    targetBranch: branch, upstreamNew: true, ahead: null, behind: null })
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
  assert.deepEqual(preview, { remote: 'origin', sourceBranch: 'feature/fixture', sourceCommit, targetBranch: 'test', dirty: true })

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

  const freshToken = confirmedPreview(await send('merge-preview')).token
  const again = await merge(freshToken)
  assert.equal(again.result.alreadyUpToDate, true)
  assert.equal(gitAt(bare, 'rev-parse', 'test'), merged)
  const moved = gitAt(bare, 'commit-tree', 'main^{tree}', '-p', merged, '-m', 'remote only')
  gitAt(bare, 'update-ref', 'refs/heads/test', moved)
  assert.equal((await merge(freshToken)).code, 'preview_stale')
  assert.equal(gitAt(bare, 'rev-parse', 'test'), moved)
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

test('MR 一步查询或创建：实际使用不同名上游，流式展示真实阶段并保护未发布、请求失败和分支切换', { timeout: 15_000 }, async t => {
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
  state: 'opened', source_project_id: 10, target_project_id: 10 }
if (endpoint === 'projects/group%2Frepo') console.log(JSON.stringify({ default_branch: 'main' }))
else if (endpoint?.startsWith('projects/group%2Frepo/merge_requests?')) {
  const query = new URLSearchParams(endpoint.split('?')[1])
  if (query.get('source_branch') !== ${JSON.stringify(remoteSourceBranch)} ||
      query.get('target_branch') !== 'main' || query.get('state') !== 'opened') process.exit(1)
  const mode = fs.readFileSync(${JSON.stringify(lookupMode)}, 'utf8')
  if (mode === 'failure') process.exit(1)
  const reply = () => console.log(JSON.stringify(fs.existsSync(postFile) ? [mr] : []))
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
  const send = operationOf(workspace)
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
  const enterLookup = async options => {
    await fs.writeFile(lookupMode, 'hold')
    for (const file of [lookupStarted, lookupStopped, lookupRelease]) await fs.rm(file, { force: true })
    const stream = await open({}, { ...streamOptions, ...options })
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

  const creating = await enterLookup()
  const sourceCommit = gitAt(work, 'rev-parse', 'HEAD')
  await fs.writeFile(lookupRelease, '')
  const created = { state: 'ready', sourceBranch, mr: { iid: 12,
    url: 'https://gitlab.example.invalid/group/repo/-/merge_requests/12', state: 'opened', created: true, target: 'main' } }
  assert.deepEqual(await creating.complete(), [
    sourceProgress,
    { type: 'progress', step: 'mrRemoteDiffers', params: { localCommit: sourceCommit.slice(0, 8), remoteCommit: remoteCommit.slice(0, 8) }, tone: 'warn' },
    { type: 'progress', step: 'mrCreate', params: { source: remoteSourceBranch, target: 'main' } },
    { type: 'result', data: created },
  ])

  await fs.writeFile(lookupMode, 'ready')
  await fs.writeFile(transportMode, 'network')
  const existing = { ...created, mr: { ...created.mr, created: false } }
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
})
