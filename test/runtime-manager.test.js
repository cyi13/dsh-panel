import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { apply, creationRoute, runtimeRoute } from '../src/host/index.js'
import { createRuntimeBindingsStore, deriveProjectName, suggestRuntimePort, validateRuntimePort } from '../src/host/runtime-bindings.js'
import { createRuntimeManager, parseComposePsJson } from '../src/host/runtime-manager.js'

const execFileAsync = promisify(execFile)

async function tempDir(t) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-panel-runtime-manager-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

async function initGitRepo(dir) {
  await mkdir(dir, { recursive: true })
  await execFileAsync('git', ['init', '-b', 'main'], { cwd: dir })
  await execFileAsync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir })
  await execFileAsync('git', ['config', 'user.name', 'Test'], { cwd: dir })
  await writeFile(join(dir, 'README.md'), 'init\n')
  await execFileAsync('git', ['add', 'README.md'], { cwd: dir })
  await execFileAsync('git', ['commit', '-m', 'init'], { cwd: dir })
}

async function createTemplate(root, id, manifest) {
  const dir = join(root, id)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'template.json'), JSON.stringify(manifest))
  await writeFile(join(dir, 'compose.yml'), 'services: {}\n')
  return dir
}

test('高位端口探测跳过所有已绑定工作区（含已停止）及外部占用，并拒绝浏览器受限端口', async () => {
  assert.throws(() => validateRuntimePort(10080), /unsafe_port|浏览器限制/)
  assert.throws(() => validateRuntimePort(80), /invalid_port|1024/)
  const port = await suggestRuntimePort({
    bindings: {
      'ws-stopped': { port: 28000 },
      'ws-running': { port: 28001 },
    },
    minPort: 28000,
    maxPort: 28010,
    probe: async candidate => candidate !== 28002,
  })
  assert.equal(port, 28003)
  // 排除自身时可复用自身已有端口
  const selfPort = await suggestRuntimePort({
    bindings: { 'ws-self': { port: 28000 } },
    excludeWorkspaceId: 'ws-self',
    minPort: 28000,
    maxPort: 28005,
    probe: async () => true,
  })
  assert.equal(selfPort, 28000)
})

test('parseComposePsJson 兼容 NDJSON、数组和空输出', () => {
  assert.deepEqual(parseComposePsJson(''), [])
  assert.deepEqual(parseComposePsJson('[]'), [])
  const ndjson = '{"Service":"app","Name":"p-app-1","State":"running","Status":"Up 2m"}\n{"Service":"nginx","Name":"p-nginx-1","State":"exited","Status":"Exited (0)"}\n'
  assert.deepEqual(parseComposePsJson(ndjson), [
    { service: 'app', name: 'p-app-1', state: 'running', status: 'Up 2m', health: '' },
    { service: 'nginx', name: 'p-nginx-1', state: 'exited', status: 'Exited (0)', health: '' },
  ])
})

test('双工作区同模板隔离挂载、停止互不影响、无 -f 停止/清理、Worktree 丢失不回落、端口冲突不换号与失败摘要', async t => {
  const home = await tempDir(t)
  const templatesRoot = join(home, 'DSH', 'runtime-templates')
  const bindingsFile = join(home, 'DSH', 'runtime-bindings.json')
  const baseApp = join(home, 'code/backend/app')
  const baseSdk = join(home, 'code/backend/sdk')
  const baseStatic = join(home, 'base/shared')
  const otherRepo = join(home, 'code/other/repo')
  await Promise.all([
    initGitRepo(baseApp),
    initGitRepo(baseSdk),
    initGitRepo(otherRepo),
    mkdir(baseStatic, { recursive: true }),
  ])

  const wsA = join(home, 'DSH/workspaces/ws-a')
  const wsB = join(home, 'DSH/workspaces/ws-b')
  await mkdir(wsA, { recursive: true })
  await mkdir(wsB, { recursive: true })
  await execFileAsync('git', ['worktree', 'add', '-b', 'feat/a', join(wsA, 'app'), 'main'], { cwd: baseApp })
  await execFileAsync('git', ['worktree', 'add', '-b', 'feat/b', join(wsB, 'app'), 'main'], { cwd: baseApp })

  await createTemplate(templatesRoot, 'backend', {
    name: 'Backend',
    repositories: {
      APP_DIR: 'code/backend/app',
      SDK_DIR: 'code/backend/sdk',
    },
    staticPaths: { SHARED_ROOT: 'base/shared' },
    entries: [{ name: 'API', scheme: 'http', hostname: 'dev.example.test', path: '/api/', service: 'nginx', containerPort: 80 }],
  })

  const workspaces = new Map([
    ['ws-a', { id: 'ws-a', title: '需求 A', defaultEnvironmentId: 'env-a' }],
    ['ws-b', { id: 'ws-b', title: '需求 B', defaultEnvironmentId: 'env-b' }],
  ])
  const directories = new Map([['env-a', wsA], ['env-b', wsB]])

  const dockerCalls = []
  const projectContainers = new Map()
  const projectVolumes = new Map()
  const occupiedPorts = new Set()
  let failNextUp = false

  const manager = createRuntimeManager({
    templatesRoot,
    homeDir: home,
    bindingsStore: createRuntimeBindingsStore({ file: bindingsFile }),
    workspaceRegistry: { get: id => workspaces.get(id), environments: { mainDirectory: id => directories.get(id) } },
    probePort: async port => !occupiedPorts.has(port),
    checkEntryReachable: async port => occupiedPorts.has(port),
    runDocker: async (args, opts = {}) => {
      dockerCalls.push({ args, env: opts.env, cwd: opts.cwd })
      if (args[0] === 'volume' && args[1] === 'ls') {
        const filter = args.find(arg => arg.startsWith('label=com.docker.compose.project=')) ?? ''
        const project = filter.split('=')[2]
        return { code: 0, stdout: (projectVolumes.get(project) ?? []).join('\n'), stderr: '' }
      }
      const pIndex = args.indexOf('-p')
      const project = args[pIndex + 1]
      const cmd = args.includes('up') ? 'up' : args.includes('stop') ? 'stop' : args.includes('down') ? 'down' : 'ps'
      if (cmd === 'up') {
        if (failNextUp) {
          failNextUp = false
          return { code: 1, stdout: '', stderr: 'nginx: [emerg] syntax error TOKEN=secret123' }
        }
        occupiedPorts.add(Number(opts.env.DSH_PORT))
        projectContainers.set(project, [{ Service: 'nginx', Name: `${project}-nginx-1`, State: 'running', Status: 'Up 1s' }])
        projectVolumes.set(project, [`${project}_php-logs`])
        return { code: 0, stdout: '', stderr: '' }
      }
      if (cmd === 'stop') {
        assert.equal(args.includes('-f'), false, 'stop 不能依赖 -f <compose>')
        const list = (projectContainers.get(project) ?? []).map(item => ({ ...item, State: 'exited', Status: 'Exited (0)' }))
        projectContainers.set(project, list)
        // 仅释放该项目对应端口
        if (project === deriveProjectName('ws-a')) occupiedPorts.delete(28000)
        if (project === deriveProjectName('ws-b')) occupiedPorts.delete(28001)
        return { code: 0, stdout: '', stderr: '' }
      }
      if (cmd === 'down') {
        assert.equal(args.includes('-f'), false, 'down -v 不能依赖 -f <compose>')
        assert.ok(args.includes('-v'))
        projectContainers.delete(project)
        projectVolumes.delete(project)
        return { code: 0, stdout: '', stderr: '' }
      }
      assert.equal(args.includes('-f'), false, 'ps 不能依赖 -f <compose>')
      return { code: 0, stdout: JSON.stringify(projectContainers.get(project) ?? []), stderr: '' }
    },
  })

  // 1. 绑定 A（自动高位 28000）和 B（自动高位 28001）
  const bindA = await manager.bindWorkspace('ws-a', { templateId: 'backend' })
  const bindB = await manager.bindWorkspace('ws-b', { templateId: 'backend' })
  assert.equal(bindA.binding.port, 28000)
  assert.equal(bindB.binding.port, 28001)

  // 2. 启动 A 和 B，验证各自环境变量把 app 替换为自己的 Worktree，sdk 保持原始基础目录
  const statusA = await manager.start('ws-a')
  const statusB = await manager.start('ws-b')
  assert.equal(statusA.state, 'running')
  assert.equal(statusA.entryReachable, true)
  assert.equal(statusA.binding.entries[0].url, 'http://dev.example.test:28000/api/')
  assert.equal(statusB.state, 'running')

  const upCalls = dockerCalls.filter(call => call.args.includes('up'))
  assert.equal(upCalls.length, 2)
  assert.ok(upCalls[0].env.APP_DIR.endsWith('/ws-a/app'))
  assert.ok(upCalls[0].env.SDK_DIR.endsWith('/code/backend/sdk'))
  assert.equal(upCalls[0].env.DSH_PORT, '28000')
  assert.ok(upCalls[1].env.APP_DIR.endsWith('/ws-b/app'))
  assert.equal(upCalls[1].env.DSH_PORT, '28001')

  // 3. 停止 A 不影响 B
  const stoppedA = await manager.stop('ws-a')
  assert.equal(stoppedA.state, 'stopped')
  assert.equal((await manager.getStatus('ws-b')).state, 'running')

  // 4. cleanup-check 联动：A 虽已停止但仍有容器和命名卷
  const cleanupA = await manager.inspectCleanup('ws-a')
  assert.equal(cleanupA.containers, 1)
  assert.equal(cleanupA.volumes, 1)
  assert.equal(cleanupA.runningContainers, 0)

  // 5. 端口冲突绝不自动换号
  occupiedPorts.add(28000)
  await assert.rejects(() => manager.start('ws-a'), error => error.code === 'port_conflict')
  assert.equal((await manager.getStatus('ws-a')).binding.port, 28000)
  occupiedPorts.delete(28000)

  // 6. 启动失败保留 projectName 与脱敏后的 stderr 摘要
  failNextUp = true
  await assert.rejects(() => manager.start('ws-a'), error => {
    assert.equal(error.code, 'compose_up_failed')
    assert.equal(error.projectName, bindA.binding.projectName)
    assert.ok(error.detail.includes('syntax error'))
    assert.equal(error.detail.includes('secret123'), false)
    return true
  })
  assert.equal((await manager.getStatus('ws-a')).state, 'failed')

  // 7. Worktree 丢失绝不回落基础仓库；此时仍能移除容器与卷
  await rm(join(wsA, 'app'), { recursive: true, force: true })
  await assert.rejects(() => manager.start('ws-a'), error => error.code === 'worktree_missing')
  assert.equal((await manager.getStatus('ws-a')).state, 'unavailable')
  await manager.remove('ws-a')
  assert.equal((await manager.inspectCleanup('ws-a')).containers, 0)
  assert.equal((await manager.inspectCleanup('ws-a')).volumes, 0)

  // 8. 模板目录被移除后：B 状态变为配置不可用，启动被拒绝，但仍能按 -p <project> 正常停止与清理
  await rm(join(templatesRoot, 'backend'), { recursive: true, force: true })
  const brokenB = await manager.getStatus('ws-b')
  assert.equal(brokenB.state, 'unavailable')
  assert.equal(brokenB.runningCount, 1)
  await assert.rejects(() => manager.start('ws-b'), error => error.code === 'template_unavailable')
  await manager.stop('ws-b')
  assert.equal((await manager.getStatus('ws-b')).runningCount, 0)
  await manager.remove('ws-b')
})

test('Host 接口集成：创建工作区可选绑定运行环境、绑定失败不回滚且返回警告、预览与同源校验', async t => {
  const home = await tempDir(t)
  const previousHome = process.env.HOME
  process.env.HOME = home
  t.after(() => {
    if (previousHome === undefined) delete process.env.HOME
    else process.env.HOME = previousHome
  })

  const repoDir = join(home, 'code/backend/app')
  await initGitRepo(repoDir)
  await createTemplate(join(home, 'DSH', 'runtime-templates'), 'backend', {
    name: 'Backend',
    repositories: { APP_DIR: 'code/backend/app' },
  })

  const routes = new Map()
  const registryItems = new Map()
  const directories = new Map()
  let seq = 0
  apply({
    connection: { fetch: { register: route => routes.set(route.path, route) } },
    workspaceRegistry: {
      get: id => registryItems.get(id),
      environments: { mainDirectory: id => directories.get(id) },
      async create(path, title) {
        const id = `ws-${++seq}`
        const defaultEnvironmentId = `env-${seq}`
        const item = { id, title, defaultEnvironmentId }
        directories.set(defaultEnvironmentId, path)
        registryItems.set(id, item)
        return item
      },
    },
  })

  const post = (routePath, body, origin = 'http://localhost:3080') => routes.get(routePath).fetch(new Request(`http://localhost:3080${routePath}`, {
    method: 'POST',
    headers: { origin, 'sec-fetch-site': origin ? 'same-origin' : 'cross-site', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))

  // 1. 同源鉴权
  assert.equal((await post(runtimeRoute, { action: 'runtime-preview', repositories: [repoDir] }, '')).status, 403)

  // 2. 创建前预览匹配模板并探测到高位端口
  const previewRes = await post(runtimeRoute, { action: 'runtime-preview', repositories: [repoDir] })
  assert.equal(previewRes.status, 200)
  const preview = await previewRes.json()
  assert.equal(preview.status, 'matched')
  assert.equal(preview.recommendedId, 'backend')
  assert.ok(preview.suggestedPort >= 28000 && preview.suggestedPort <= 29999)

  // 3. 创建工作区并自动保存绑定（不启动 Docker）
  const createRes = await post(creationRoute, {
    action: 'create',
    name: '需求一',
    repositories: [{ path: repoDir, base: 'main', branch: 'feat/r1' }],
    runtime: { templateId: 'backend', port: preview.suggestedPort },
  })
  assert.equal(createRes.status, 201)
  const created = await createRes.json()
  assert.equal(created.runtimeBindingWarning, undefined)

  // 4. 若绑定参数无效，工作区仍成功创建（201），返回 runtimeBindingWarning 不回滚
  const warnRes = await post(creationRoute, {
    action: 'create',
    name: '需求二',
    repositories: [{ path: repoDir, base: 'main', branch: 'feat/r2' }],
    runtime: { templateId: 'missing-template', port: 28099 },
  })
  assert.equal(warnRes.status, 201)
  const warned = await warnRes.json()
  assert.equal(warned.runtimeBindingWarning, true)
  assert.ok(registryItems.has(warned.workspace.workspaceId))
})

import { registerRuntimeTools } from '../src/host/runtime-tools.js'

test('dsh-panel 向 DSH 会话注册受控运行环境工具：仅操作当前会话工作区，返回入口与脱敏日志', async t => {
  const home = await tempDir(t)
  const templatesRoot = join(home, 'DSH', 'runtime-templates')
  const bindingsFile = join(home, 'DSH', 'runtime-bindings.json')
  const baseRepo = join(home, 'code/backend/app')
  await initGitRepo(baseRepo)

  const wsA = join(home, 'DSH/workspaces/ws-a')
  const wsB = join(home, 'DSH/workspaces/ws-b')
  await mkdir(wsA, { recursive: true })
  await mkdir(wsB, { recursive: true })
  await execFileAsync('git', ['worktree', 'add', '-b', 'feat/a', join(wsA, 'app'), 'main'], { cwd: baseRepo })
  await execFileAsync('git', ['worktree', 'add', '-b', 'feat/b', join(wsB, 'app'), 'main'], { cwd: baseRepo })

  await createTemplate(templatesRoot, 'backend', {
    name: 'Backend',
    repositories: { APP_DIR: 'code/backend/app' },
    entries: [{ name: 'Web', scheme: 'http', hostname: 'dev.example.test', path: '/app/', service: 'nginx', containerPort: 80 }],
  })

  const workspaces = [
    { id: 'ws-a', title: '需求 A', defaultEnvironmentId: 'env-a', sessionIds: ['sess-a'] },
    { id: 'ws-b', title: '需求 B', defaultEnvironmentId: 'env-b', sessionIds: ['sess-b'] },
  ]
  const directories = new Map([['env-a', await realpath(wsA)], ['env-b', await realpath(wsB)]])
  const workspaceRegistry = {
    get: id => workspaces.find(item => item.id === id),
    resolveBySession: id => workspaces.find(item => item.sessionIds.includes(id)),
    list: () => workspaces,
    environments: { mainDirectory: id => directories.get(id) },
  }

  let running = false
  const manager = createRuntimeManager({
    templatesRoot,
    homeDir: home,
    bindingsStore: createRuntimeBindingsStore({ file: bindingsFile }),
    workspaceRegistry,
    probePort: async () => !running,
    checkEntryReachable: async () => running,
    runDocker: async args => {
      if (args.includes('up')) { running = true; return { code: 0, stdout: '', stderr: '' } }
      if (args.includes('stop')) { running = false; return { code: 0, stdout: '', stderr: '' } }
      if (args.includes('logs')) {
        assert.equal(args.includes('-f'), false)
        return { code: 0, stdout: 'nginx ready PASSWORD=topsecret\n', stderr: '' }
      }
      return {
        code: 0,
        stdout: running ? JSON.stringify([{ Service: 'nginx', Name: 'p-nginx-1', State: 'running', Status: 'Up 3s' }]) : '[]',
        stderr: '',
      }
    },
  })

  await manager.bindWorkspace('ws-a', { templateId: 'backend', port: 28050 })

  const registered = new Map()
  const mockCtx = {
    workspaceRegistry,
    inject(deps, fn) {
      assert.deepEqual(deps, ['tools'])
      fn({ tools: { register: tool => registered.set(tool.name, tool) } })
    },
  }
  registerRuntimeTools(mockCtx, { runtimeManager: manager })
  assert.deepEqual([...registered.keys()].sort(), [
    'panel_runtime_logs',
    'panel_runtime_start',
    'panel_runtime_status',
    'panel_runtime_stop',
  ])

  const execA = { agent: { session: { id: 'sess-a', header: { cwd: wsA } } }, signal: new AbortController().signal }
  const execASub = { agent: { session: { id: 'sub-a', header: { cwd: join(wsA, 'app') } } }, signal: new AbortController().signal }
  const execB = { agent: { session: { id: 'sess-b', header: { cwd: wsB } } }, signal: new AbortController().signal }

  // 1. 工作区 A 查询到已绑定但已停止，工作区 B 查询到未绑定
  const stA = await registered.get('panel_runtime_status').execute({}, execA)
  assert.equal(stA.state, 'stopped')
  assert.equal(stA.port, 28050)
  assert.equal(stA.entries[0].url, 'http://dev.example.test:28050/app/')

  const stB = await registered.get('panel_runtime_status').execute({}, execB)
  assert.equal(stB.state, 'unbound')

  // 2. 子会话通过 cwd 子目录也能定位工作区 A 并启动
  const started = await registered.get('panel_runtime_start').execute({}, execASub)
  assert.equal(started.state, 'running')
  assert.equal(started.entryReachable, true)

  // 新版允许多个工作区共用主目录：登记归属优先，不能按目录随意选一个。
  directories.set('env-shared', directories.get('env-a'))
  workspaces.push({ id: 'ws-shared', title: '共用目录', defaultEnvironmentId: 'env-shared', sessionIds: [] })
  await assert.rejects(() => registered.get('panel_runtime_stop').execute({}, execASub), /匹配多个 DSH 工作区/)
  assert.equal((await registered.get('panel_runtime_status').execute({}, execA)).state, 'running')

  // 3. 日志读取脱敏且拦截非法服务名
  const logs = await registered.get('panel_runtime_logs').execute({ service: 'nginx', tail: 50 }, execA)
  assert.ok(logs.logs.includes('PASSWORD=<REDACTED>'))
  assert.equal(logs.logs.includes('topsecret'), false)
  await assert.rejects(() => registered.get('panel_runtime_logs').execute({ service: '../bad' }, execA), /服务名格式无效/)

  // 4. 停止工作区 A
  const stopped = await registered.get('panel_runtime_stop').execute({}, execA)
  assert.equal(stopped.state, 'stopped')

  // 5. 无会话上下文或未登记目录被拒绝
  await assert.rejects(() => registered.get('panel_runtime_status').execute({}, { signal: execA.signal }), /只能在 DSH 会话上下文中调用/)
  await assert.rejects(
    () => registered.get('panel_runtime_status').execute({}, { agent: { session: { id: 'x', header: { cwd: '/tmp/unregistered' } } }, signal: execA.signal }),
    /未关联到已登记的 DSH 工作区/,
  )
})
