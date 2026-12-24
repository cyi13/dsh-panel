import assert from 'node:assert/strict'
import childProcess, { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { devNull, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { apply, creationRoute, editorRoute, inject } from '../src/host/index.js'
import { gitRoute } from '../src/host/git-actions.js'
import { resolveEditorTarget } from '../src/host/editors.js'
import { discoverWorkspaceRepositories } from '../src/host/workspace-repos.js'

function fakeHost(list = () => [], create = () => assert.fail('这次请求不应该登记工作区')) {
  const apiRoutes = new Map()
  const workspaceEntity = ({ id, title }) => ({ id, title, defaultEnvironmentId: id })
  apply({
    connection: { fetch: { register(registration) { apiRoutes.set(registration.path, registration) } } },
    workspaceRegistry: {
      list: () => list().map(workspaceEntity), create,
      get(id) {
        const item = list().find(workspace => workspace.id === id)
        if (item) return workspaceEntity(item)
      },
      environments: { mainDirectory: id => list().find(workspace => workspace.id === id).path },
    },
  })
  return {
    creation: apiRoutes.get(creationRoute),
    editor: apiRoutes.get(editorRoute),
    git: apiRoutes.get(gitRoute),
  }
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

async function tempDir(t) {
  const root = await fs.mkdtemp(join(tmpdir(), 'dsh-panel-host-test-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}

function editorRequest(body, { host = '127.0.0.1:3080', headers = { origin: `http://${host}`, 'sec-fetch-site': 'same-origin' } } = {}) {
  return new Request(`http://dsh.internal${editorRoute}`, {
    method: 'POST', headers: { host, 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function fakeMacCommands(t, probe = () => null, installedProbe = () => ({ installed: {} })) {
  const platform = Object.getOwnPropertyDescriptor(process, 'platform')
  Object.defineProperty(process, 'platform', { value: 'darwin' })
  const execute = t.mock.method(childProcess, 'execFile', (file, args, _options, callback) => {
    if (file !== '/usr/bin/osascript') return callback(null, '')
    // 安装探测脚本查询应用包路径，窗口探针检查屏幕上可见的窗口，两者返回不同结构。
    const script = args.join(' ')
    callback(null, JSON.stringify(script.includes('findInstalled(') ? installedProbe() : probe()))
  })
  syncBuiltinESMExports()
  t.after(() => {
    execute.mock.restore()
    syncBuiltinESMExports()
    Object.defineProperty(process, 'platform', platform)
  })
  return execute.mock
}

async function expectJSON(response, status, value) {
  assert.equal(response.status, status)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.match(response.headers.get('content-type'), /^application\/json\b/)
  assert.deepEqual(await response.json(), value)
}

test('注册创建、编辑器与 Git 的已鉴权 Connection 路由，不依赖 DevDesk 或 webServer', () => {
  assert.deepEqual(inject, ['workspaceRegistry', 'connection'])
  const host = fakeHost()
  assert.equal(host.creation.path, creationRoute)
  assert.deepEqual(host.creation.methods, ['POST'])
  assert.equal(host.creation.requestBody, 'buffered')
  assert.equal(host.editor.path, '/api/dsh-panel/editor')
  assert.deepEqual(host.editor.methods, ['POST'])
  assert.equal(host.editor.requestBody, 'buffered')
  assert.equal(host.git.path, gitRoute)
  assert.deepEqual(host.git.methods, ['POST'])
  assert.equal(host.git.requestBody, 'buffered')
})

test('编辑器入口只接受回环同源页面的固定动作和登记 ID', async () => {
  const { editor } = fakeHost(() => assert.fail('被拒绝的请求不能查询登记表'))
  const follow = { action: 'follow', workspaceId: 'not-registered', editors: ['zed', 'vscode'] }
  const open = { action: 'open', workspaceId: 'not-registered', editor: 'vscode' }
  for (const host of ['workstation.example', '127.0.0.1.example', 'localhost.example', '192.168.1.2']) {
    await expectJSON(await editor.fetch(editorRequest(follow, { host })), 403, { state: 'error', code: 'local_only' })
  }
  await expectJSON(await editor.fetch(editorRequest(open, { headers: {} })), 403, { state: 'error', code: 'origin' })
  await expectJSON(await editor.fetch(editorRequest(follow, { headers: {
    origin: 'http://localhost:3080', 'sec-fetch-site': 'same-site',
  } })), 403, { state: 'error', code: 'origin' })
  await expectJSON(await editor.fetch(editorRequest(open, { headers: {
    origin: 'http://127.0.0.1:3080', 'content-type': 'text/plain',
  } })), 415, { state: 'error', code: 'content-type' })
  for (const body of [
    '{broken', [], { workspaceId: 'not-registered' }, { ...follow, workspaceId: ' ' }, { ...follow, action: 'unknown' },
    { ...follow, editors: 'zed' }, { ...follow, editors: [] }, { ...follow, editors: ['zed', 'zed'] },
    { ...follow, editors: ['zed', 'vscode', 'vscode'] }, { ...follow, editors: ['zed', 'code'] },
    { ...follow, path: '/tmp' }, { ...open, path: '/tmp' }, { ...open, editor: 'unknown-editor' },
  ]) {
    await expectJSON(await editor.fetch(editorRequest(body)), 400, { state: 'error', code: 'input' })
  }
  for (const body of [follow, open]) {
    await expectJSON(await fakeHost().editor.fetch(editorRequest(body)), 404, { state: 'error', code: 'workspace_unavailable' })
  }
})

test('编辑器发现不把失效目录写入生成清单，普通或缺失目录仍直接打开目录', async t => {
  const root = await fs.realpath(await tempDir(t))
  const missing = join(root, 'missing')
  const options = { targetMode: 'code-workspace', generatedDir: join(root, 'generated') }
  assert.equal(await resolveEditorTarget(root, options), root)
  assert.equal(await resolveEditorTarget(missing, options), missing)
  await fs.writeFile(join(root, 'workspace.code-workspace'), JSON.stringify({ folders: [{ path: missing }] }))
  assert.deepEqual(await discoverWorkspaceRepositories(root), [])
  await assert.rejects(fs.access(options.generatedDir), { code: 'ENOENT' })
})

test('手动打开走稳定版 VS Code，优先使用登记根目录的普通清单文件', async t => {
  const root = await fs.realpath(await tempDir(t))
  const directory = join(root, '需求目录 with spaces')
  const alias = join(root, 'alias')
  const workspaceFile = join(directory, 'workspace.code-workspace')
  await fs.mkdir(directory)
  await fs.symlink(directory, alias)
  const commands = fakeMacCommands(t)
  const { editor } = fakeHost(() => [{ id: 'workspace', path: alias }])
  const post = () => editor.fetch(editorRequest({ action: 'open', workspaceId: 'workspace', editor: 'vscode' }))
  const readFile = t.mock.method(fs, 'readFile', async () => assert.fail('不应读取工作区文件内容'))

  await expectJSON(await post(), 200, { state: 'ready' })
  await fs.writeFile(workspaceFile, '无需解析清单')
  await expectJSON(await post(), 200, { state: 'ready' })
  assert.deepEqual(commands.calls.map(({ arguments: args }) => args.slice(0, 2)), [
    ['/usr/bin/open', ['-b', 'com.microsoft.VSCode', directory]],
    ['/usr/bin/open', ['-b', 'com.microsoft.VSCode', workspaceFile]],
  ])

  await fs.unlink(workspaceFile)
  await fs.symlink(join(root, 'missing'), workspaceFile)
  const invalid = { state: 'error', code: 'editor-open' }
  await expectJSON(await post(), 500, invalid)
  await fs.unlink(workspaceFile)
  await fs.mkdir(workspaceFile)
  await expectJSON(await post(), 500, invalid)
  assert.equal(commands.callCount(), 2)
  assert.equal(readFile.mock.callCount(), 0)
})

test('自动联动只操作探针选中的已启用应用，采用多窗口切换模式（不覆写其他工作区窗口）', async t => {
  const directory = await fs.realpath(await tempDir(t))
  const workspaceFile = join(directory, 'workspace.code-workspace')
  await fs.writeFile(workspaceFile, '')
  let probe = { visible: null, running: [] }
  t.mock.method(fs, 'access', async p => {
    if (String(p).endsWith('/panel-editors.json')) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
  })
  const commands = fakeMacCommands(t, () => ({ screenCount: 2, ...probe }))
  setEnv(t, 'VSCODE_IPC_HOOK_CLI', 'fixture-remote')
  setEnv(t, 'NODE_OPTIONS', 'fixture-only')
  const { editor } = fakeHost(() => [{ id: 'workspace', path: directory }])
  const follow = editors => editor.fetch(editorRequest({ action: 'follow', workspaceId: 'workspace', editors }))
  const actualLaunches = () => commands.calls.map(call => call.arguments).filter(args => args[0] !== '/usr/bin/osascript')

  await expectJSON(await follow(['zed', 'vscode']), 200, { state: 'skipped' })
  const vscodeBundle = '/Applications/Fixture Code.app'
  probe = { visible: { editor: 'vscode', bundleId: 'com.microsoft.VSCode', bundle: vscodeBundle }, running: [] }
  await expectJSON(await follow(['zed']), 200, { state: 'skipped' })
  assert.equal(actualLaunches().length, 0)
  await expectJSON(await follow(['zed', 'vscode']), 200, { state: 'ready' })
  assert.equal(actualLaunches().length, 1)
  const [openCmd, openArgs, { env }] = actualLaunches()[0]
  assert.equal(openCmd, '/usr/bin/open')
  assert.deepEqual(openArgs, ['-b', 'com.microsoft.VSCode', workspaceFile])
  assert.ok(!('VSCODE_IPC_HOOK_CLI' in env) && !('NODE_OPTIONS' in env))

  const zedBundle = '/Applications/Fixture Zed Preview.app'
  probe = { visible: { editor: 'zed', bundleId: 'dev.zed.Zed-Preview', bundle: zedBundle }, running: [] }
  await expectJSON(await follow(['vscode', 'zed']), 200, { state: 'ready' })
  assert.equal(actualLaunches().length, 2)
  assert.deepEqual(actualLaunches()[1].slice(0, 2), [
    join(zedBundle, 'Contents', 'MacOS', 'cli'), ['--zed', zedBundle, '--', directory],
  ])
})

test('单屏不激活可见或后台 Winc，手动打开仍复用；接入和拔掉扩展屏立即生效', async t => {
  const directory = await fs.realpath(await tempDir(t))
  let probe = { screenCount: 1, visible: null, running: [] }
  t.mock.method(fs, 'access', async p => {
    if (String(p).endsWith('/panel-editors.json')) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
  })
  const commands = fakeMacCommands(t, () => probe, () => ({
    installed: { winc: { bundleId: 'com.deeix.winc', bundle: '/Applications/Fixture winc.app' } },
  }))
  const { editor } = fakeHost(() => [{ id: 'workspace', path: directory }])
  const post = body => editor.fetch(editorRequest(body))

  await expectJSON(await post({ action: 'capabilities' }), 200, {
    state: 'ready',
    editors: [{ id: 'winc', name: 'Winc', canFollow: true }],
  })
  // Winc 未运行时走 open -b 启动应用
  await expectJSON(await post({ action: 'open', workspaceId: 'workspace', editor: 'winc' }), 200, { state: 'ready' })
  const winc = { editor: 'winc', bundle: '/Applications/Fixture winc.app' }
  const follow = () => post({ action: 'follow', workspaceId: 'workspace', editors: ['winc'] })
  const single = { state: 'skipped', reason: 'single_screen' }
  probe.running = [winc]
  await expectJSON(await follow(), 200, single)
  probe.visible = winc
  await expectJSON(await follow(), 200, single)
  // Winc 运行中时，手动打开也直接走 winc CLI 复用当前窗口，不弹出新窗口
  await expectJSON(await post({ action: 'open', workspaceId: 'workspace', editor: 'winc' }), 200, { state: 'ready' })
  probe.screenCount = 2
  await expectJSON(await follow(), 200, { state: 'ready' })
  await expectJSON(await post({ action: 'follow', workspaceId: 'workspace', editors: ['zed'] }), 200, { state: 'skipped' })
  probe.screenCount = 1
  await expectJSON(await follow(), 200, single)
  delete probe.screenCount
  await expectJSON(await follow(), 500, { state: 'error', code: 'editor-follow' })

  const launches = commands.calls.map(call => call.arguments).filter(args => args[0] !== '/usr/bin/osascript')
  assert.equal(launches.length, 3)
  assert.deepEqual(launches[0].slice(0, 2), ['/usr/bin/open', ['-b', 'com.deeix.winc', directory]])
  assert.match(launches[1][0], /\/winc$/)
  assert.deepEqual(launches[1][1], [directory])
  assert.match(launches[2][0], /\/winc$/)
  assert.deepEqual(launches[2][1], [directory])
})

test('旁边没有可见编辑器，或其他编辑器在前台但目标编辑器在运行时，都能正确联动目标编辑器', async t => {
  const directory = await fs.realpath(await tempDir(t))
  const wincBundle = '/Applications/Fixture winc.app'
  const vscodeBundle = '/Applications/Fixture Code.app'
  let probe = { visible: null, running: [{ editor: 'winc', bundle: wincBundle }] }
  t.mock.method(fs, 'access', async p => {
    if (String(p).endsWith('/panel-editors.json')) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
  })
  const commands = fakeMacCommands(t, () => ({ screenCount: 2, ...probe }))
  const { editor } = fakeHost(() => [{ id: 'workspace', path: directory }])

  await expectJSON(await editor.fetch(editorRequest({ action: 'follow', workspaceId: 'workspace', editors: ['winc'] })), 200, { state: 'ready' })
  const launches = () => commands.calls.map(call => call.arguments).filter(args => args[0] !== '/usr/bin/osascript')
  assert.match(launches()[0][0], /\/winc$/)
  assert.deepEqual(launches()[0][1], [directory])

  await expectJSON(await editor.fetch(editorRequest({ action: 'follow', workspaceId: 'workspace', editors: ['zed'] })), 200, { state: 'skipped' })
  assert.equal(launches().length, 1)

  // 即使 Winc 窗口在旁边可见，只要目标 VS Code 正在运行，切换到 VS Code 后仍应激活并切到目标工作区窗口。
  probe = {
    visible: { editor: 'winc', bundleId: 'com.deeix.winc', bundle: wincBundle },
    running: [
      { editor: 'winc', bundleId: 'com.deeix.winc', bundle: wincBundle },
      { editor: 'vscode', bundleId: 'com.microsoft.VSCode', bundle: vscodeBundle },
    ],
  }
  await expectJSON(await editor.fetch(editorRequest({ action: 'follow', workspaceId: 'workspace', editors: ['vscode'] })), 200, { state: 'ready' })
  assert.equal(launches().length, 2)
  assert.equal(launches()[1][0], '/usr/bin/open')
  assert.deepEqual(launches()[1][1], ['-b', 'com.microsoft.VSCode', directory])
})

test('创建入口拒绝无浏览器来源、跨来源、非 JSON 和坏请求', async () => {
  const { creation } = fakeHost()
  const origin = { origin: 'http://localhost' }
  const content = { 'content-type': 'application/json' }
  const invoke = (headers, body = '{"action":"create"}') => creation.fetch(new Request(`http://localhost${creationRoute}`, {
    method: 'POST', headers, body,
  }))
  const refused = { state: 'error', code: 'origin' }
  await expectJSON(await invoke(content), 403, refused)
  await expectJSON(await invoke({ ...content, ...origin, 'sec-fetch-site': 'same-site' }), 403, refused)
  await expectJSON(await invoke({ ...origin, 'content-type': 'text/plain' }), 415, { state: 'error', code: 'content-type' })
  const malformed = { state: 'error', code: 'input' }
  await expectJSON(await invoke({ ...content, ...origin }, '{broken'), 400, malformed)
  await expectJSON(await invoke({ ...content, ...origin }, '{"action":"unknown"}'), 400, malformed)
})

async function creationFixture(t) {
  const root = await fs.realpath(await tempDir(t))
  setEnv(t, 'HOME', root)
  const source = join(root, 'fixture-repo')
  await fs.mkdir(source)
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: devNull })
  const git = (...args) => execFileSync('git', ['-C', source, `-c`, `core.hooksPath=${devNull}`, ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  git('init', '--quiet', '--initial-branch=main')
  await fs.writeFile(join(source, 'fixture.txt'), 'fixture content')
  git('add', 'fixture.txt')
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '--quiet', '--message=Fixture')
  return { root, source, git }
}

const post = (route, handler, body) => handler.fetch(new Request(`http://localhost${route}`, {
  method: 'POST',
  headers: { origin: 'http://localhost', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json' },
  body: JSON.stringify(body),
}))

test('登记成功后基准持久化失败返回 201 与提示，不能把该仓库当成旧工作区创建 MR', async t => {
  const { root, source } = await creationFixture(t)
  const file = join(root, 'DSH', 'panel-meta.json')
  const rename = fs.rename
  t.mock.method(fs, 'rename', async (from, to) => {
    if (to === file) throw Object.assign(new Error(`写入失败: ${root}`), { code: 'EACCES' })
    return rename(from, to)
  })
  const registered = []
  const { creation, git } = fakeHost(() => registered, async (path, title) => {
    const workspace = { path, title, id: 'created' }
    registered.push(workspace)
    return workspace
  })
  const response = await post(creationRoute, creation, {
    action: 'create', name: '保存失败', repositories: [{ path: source, base: 'main', branch: 'feature/partial' }],
  })
  assert.equal(registered.length, 1)
  await expectJSON(response, 201, {
    state: 'ready', workspace: { workspaceId: 'created', path: registered[0].path }, metadataWarning: true,
  })
  await assert.rejects(fs.access(file), { code: 'ENOENT' })
  const read = async action => (await post(gitRoute, git, {
    action, workspaceId: 'created', repositoryId: 'fixture-repo', expectedBranch: 'feature/partial',
  })).json()
  const [row] = (await read('status')).repositories
  assert.equal(row.branch, 'feature/partial')
  assert.equal(row.metadataError, true)
  assert.equal((await read('mr-open-or-create')).code, 'metadata_unavailable')
})

test('独立创建、常用仓库、复制来源与 Git 状态打通并自动记录基准分支', async t => {
  const { root, source, git } = await creationFixture(t)
  const existing = { id: 'fixture-existing', path: source, title: '既有工作区' }
  let registration
  const { creation, git: gitHandler } = fakeHost(() => registration ? [registration, existing] : [existing], async (path, name) => {
    registration = { id: 'fixture-workspace', path, title: name }
    assert.equal(await fs.readFile(join(path, 'fixture-repo', 'fixture.txt'), 'utf8'), 'fixture content')
    return registration
  })
  const clientRoot = join(root, 'untrusted-output')
  const postCreation = body => post(creationRoute, creation, body)
  await expectJSON(await postCreation({ action: 'catalog-list' }), 200, { state: 'ready', repositories: [] })
  await expectJSON(await postCreation({ action: 'catalog-scan', path: root }), 200, {
    state: 'ready', root, repositories: [{ path: source, name: 'fixture-repo', relativePath: 'fixture-repo' }],
    skippedDirectories: 0, skippedRepositories: 0,
  })
  await expectJSON(await postCreation({ action: 'catalog-list' }), 200, { state: 'ready', repositories: [] })
  await expectJSON(await postCreation({ action: 'catalog-add-many', paths: [source] }), 200, { state: 'ready', repositories: [{ path: source, name: 'fixture-repo' }] })
  const response = await postCreation({ action: 'create', root: clientRoot, name: '测试需求', repositories: [{ path: source, base: 'main', branch: 'feature/fixture' }] })
  assert.equal(response.status, 201)
  assert.deepEqual(await response.json(), { state: 'ready', workspace: { workspaceId: 'fixture-workspace', path: registration.path } })
  assert.equal(registration.title, '测试需求')
  assert.equal(dirname(registration.path), join(root, 'DSH', 'workspaces'))
  await assert.rejects(fs.access(clientRoot), { code: 'ENOENT' })
  assert.equal(git('branch', '--show-current'), 'main')

  // 新建的工作区立刻能被 Git 路由自动发现，并带上创建时选择的基准分支 main。
  const gitStatus = await (await post(gitRoute, gitHandler, { action: 'status', fresh: true })).json()
  assert.equal(gitStatus.state, 'ready')
  const createdRepo = gitStatus.repositories.find(item => item.workspaceId === 'fixture-workspace')
  assert.ok(createdRepo)
  assert.equal(createdRepo.repositoryId, 'fixture-repo')
  assert.equal(createdRepo.branch, 'feature/fixture')
  assert.equal(createdRepo.baseBranch, 'main')
  assert.equal(createdRepo.mrTarget, 'main')

  const check = workspaceId => postCreation({ action: 'cleanup-check', workspaceId, path: clientRoot })
  await expectJSON(await check('fixture-workspace'), 200, {
    state: 'ready', managed: true, extraFiles: false,
    repositories: [{ name: 'fixture-repo', branch: 'feature/fixture', managed: true, clean: true, ahead: null, baseBranch: 'main', merged: true }],
  })
  await expectJSON(await check(existing.id), 200, { state: 'ready', managed: false, extraFiles: false, repositories: [] })
  assert.equal((await (await check('not-registered')).json()).code, 'cleanup_unavailable')
  assert.equal((await (await check('')).json()).code, 'input')
  assert.equal((await (await postCreation({ action: 'cleanup', workspaceId: 'fixture-workspace' })).json()).code, 'input')
  const metaFile = join(root, 'DSH', 'panel-meta.json')
  await fs.writeFile(metaFile, `invalid ${root}`)
  const unreadable = await (await check('fixture-workspace')).json()
  assert.equal(unreadable.code, 'cleanup_unavailable')
  assert.ok(!JSON.stringify(unreadable).includes(root))

  await expectJSON(await postCreation({ action: 'copy-inspect', workspaceId: existing.id, path: clientRoot }), 200, {
    state: 'ready', title: '既有工作区', repositories: [{ path: source, name: 'fixture-repo', branches: ['feature/fixture', 'main'], suggestedBase: 'main' }],
  })
  const copied = await postCreation({ action: 'copy-inspect', workspaceId: 'fixture-workspace' })
  assert.equal(copied.status, 200)
  assert.deepEqual(await copied.json(), { state: 'ready', title: '测试需求', repositories: [{ path: source, name: 'fixture-repo', branches: ['feature/fixture', 'main'], suggestedBase: 'main' }] })
  assert.equal((await postCreation({ action: 'copy-inspect', workspaceId: 'unregistered', path: registration.path })).status, 400)
  await expectJSON(await postCreation({ action: 'catalog-remove', path: source }), 200, { state: 'ready', repositories: [] })
  assert.equal(await fs.readFile(join(source, 'fixture.txt'), 'utf8'), 'fixture content')
})
