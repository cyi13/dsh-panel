import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { apply, creationRoute } from '../src/host/index.js'
import { listRuntimeTemplates } from '../src/host/runtime-templates.js'

async function tempDir(t) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-panel-runtime-templates-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

async function createTemplate(root, id, manifest, compose = true) {
  const dir = join(root, id)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'template.json'), JSON.stringify(manifest))
  if (compose) await writeFile(join(dir, 'compose.yml'), 'services: {}')
  return dir
}

const backendV2 = { name: 'Backend V2', repositories: { APP_DIR: 'code/backend-v2/app' } }
const summary = { id: 'backend-v2', name: 'Backend V2', repositories: [{ variable: 'APP_DIR', name: 'app' }] }

test('读取磁盘目录，并分开报告不完整、无效和正常模板', async t => {
  const root = join(await tempDir(t), 'runtime-templates')
  assert.deepEqual(await listRuntimeTemplates(root), { templates: [], invalid: [] })
  const directory = await createTemplate(root, 'backend-v2', backendV2)
  await createTemplate(root, 'backend-v1', { name: 'Backend V1', repositories: {} })
  await createTemplate(root, 'missing-compose', backendV2, false)
  await createTemplate(root, 'invalid-path', { name: 'Invalid', repositories: { SOURCE_DIR: '../outside' } })
  await createTemplate(root, '.private', backendV2)
  await symlink(directory, join(root, 'linked-template'), 'dir')
  assert.deepEqual(await listRuntimeTemplates(root), {
    templates: [{ id: 'backend-v1', name: 'Backend V1', repositories: [] }, summary],
    invalid: ['invalid-path', 'missing-compose'],
  })
  await writeFile(join(directory, 'template.json'), '{invalid')
  assert.deepEqual((await listRuntimeTemplates(root)).invalid, ['backend-v2', 'invalid-path', 'missing-compose'])
})

test('创建接口只从 Host 固定目录返回摘要，不接受浏览器指定目录', async t => {
  const home = await tempDir(t)
  const previous = process.env.HOME
  process.env.HOME = home
  t.after(() => {
    if (previous === undefined) delete process.env.HOME
    else process.env.HOME = previous
  })
  await createTemplate(join(home, 'DSH', 'runtime-templates'), 'backend-v2', backendV2)
  const routes = new Map()
  apply({ connection: { fetch: { register: route => routes.set(route.path, route) } }, workspaceRegistry: {} })
  const fetch = (body, origin = 'http://localhost:3080') => routes.get(creationRoute).fetch(new Request(`http://localhost:3080${creationRoute}`, {
    method: 'POST', headers: { origin, 'sec-fetch-site': origin ? 'same-origin' : 'cross-site', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))
  const response = await fetch({ action: 'runtime-template-list' })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), { state: 'ready', templates: [summary], invalid: [] })
  assert.equal((await fetch({ action: 'runtime-template-list', path: '/other' })).status, 400)
  assert.equal((await fetch({ action: 'runtime-template-list' }, '')).status, 403)
})

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { loadRuntimeTemplates, matchRuntimeTemplates } from '../src/host/runtime-templates.js'

const execFileAsync = promisify(execFile)

async function initGitRepo(dir) {
  await mkdir(dir, { recursive: true })
  await execFileAsync('git', ['init', '-b', 'main'], { cwd: dir })
  await execFileAsync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir })
  await execFileAsync('git', ['config', 'user.name', 'Test'], { cwd: dir })
  await writeFile(join(dir, 'README.md'), 'init\n')
  await execFileAsync('git', ['add', 'README.md'], { cwd: dir })
  await execFileAsync('git', ['commit', '-m', 'init'], { cwd: dir })
}

test('校验 staticPaths 与 entries 契约，非法字段与变量名冲突归入 invalid', async t => {
  const root = join(await tempDir(t), 'templates')
  await createTemplate(root, 'valid', {
    name: 'Valid',
    repositories: { APP_DIR: 'repos/app' },
    staticPaths: { BASE_DIR: 'base/shared' },
    entries: [{ name: 'Web', scheme: 'http', hostname: 'app.example.test', path: '/app/', service: 'nginx', containerPort: 80 }],
  })
  await createTemplate(root, 'dup-var', {
    name: 'DupVar',
    repositories: { SHARED_DIR: 'repos/app' },
    staticPaths: { SHARED_DIR: 'base/shared' },
  })
  await createTemplate(root, 'bad-entry', {
    name: 'BadEntry',
    repositories: { APP_DIR: 'repos/app' },
    entries: [{ scheme: 'ftp', hostname: 'bad host', path: 'no-slash', service: 'nginx', containerPort: 99999 }],
  })
  const loaded = await loadRuntimeTemplates(root)
  assert.deepEqual(loaded.templates.map(item => item.id), ['valid'])
  assert.deepEqual(loaded.invalid, ['bad-entry', 'dup-var'])
})

test('按 Git 同源识别匹配模板：区分同名不同源、默认最小集并保留超集、支持逆向只选前端及歧义/无匹配', async t => {
  const home = await tempDir(t)
  const templatesRoot = join(home, 'DSH', 'runtime-templates')
  const v1App = join(home, 'code/v1/app')
  const v2App = join(home, 'code/v2/app')
  const v2Sdk = join(home, 'code/v2/sdk')
  const frontend = join(home, 'code/front/web')
  const staticBase = join(home, 'base/shared')
  await Promise.all([
    initGitRepo(v1App),
    initGitRepo(v2App),
    initGitRepo(v2Sdk),
    initGitRepo(frontend),
    mkdir(staticBase, { recursive: true }),
  ])

  // 为 v2App 创建一个 worktree，验证 worktree 与原始仓库同源
  const wtV2App = join(home, 'worktrees/app')
  await execFileAsync('git', ['worktree', 'add', '-b', 'feat/wt', wtV2App, 'main'], { cwd: v2App })

  await createTemplate(templatesRoot, 'backend-v1', {
    name: 'Backend V1',
    repositories: { V1_APP_DIR: 'code/v1/app' },
    staticPaths: { SHARED_ROOT: 'base/shared' },
  })
  await createTemplate(templatesRoot, 'backend-v2', {
    name: 'Backend V2',
    repositories: { V2_APP_DIR: 'code/v2/app', V2_SDK_DIR: 'code/v2/sdk' },
    staticPaths: { SHARED_ROOT: 'base/shared' },
  })
  await createTemplate(templatesRoot, 'fullstack', {
    name: 'Backend V2 + Web',
    repositories: {
      V2_APP_DIR: 'code/v2/app',
      V2_SDK_DIR: 'code/v2/sdk',
      WEB_DIR: 'code/front/web',
    },
    staticPaths: { SHARED_ROOT: 'base/shared', MISSING_DIR: 'base/missing' },
  })

  // 1. 同名不同源：v1/app 只匹配 backend-v1
  const mV1 = await matchRuntimeTemplates({ templatesRoot, homeDir: home, repositoryPaths: [v1App] })
  assert.equal(mV1.status, 'matched')
  assert.equal(mV1.recommendedId, 'backend-v1')
  assert.deepEqual(mV1.candidates.map(c => c.id), ['backend-v1'])

  // 2. 基础/组合优先级：用 v2/app 的 worktree 匹配，默认推荐 backend-v2，同时保留超集 fullstack 供切换
  const mV2 = await matchRuntimeTemplates({ templatesRoot, homeDir: home, repositoryPaths: [wtV2App] })
  assert.equal(mV2.status, 'matched')
  assert.equal(mV2.recommendedId, 'backend-v2')
  assert.deepEqual(mV2.candidates.map(c => ({ id: c.id, isMinimal: c.isMinimal })), [
    { id: 'backend-v2', isMinimal: true },
    { id: 'fullstack', isMinimal: false },
  ])
  assert.equal(mV2.candidates[0].staticPathsReady, true)
  assert.equal(mV2.candidates[1].staticPathsReady, false)
  assert.deepEqual(mV2.candidates[1].missingStaticPaths, [{ variable: 'MISSING_DIR', name: 'missing' }])

  // 3. 逆向只选前端 web：匹配 fullstack，backend 沿用基础目录
  const mFront = await matchRuntimeTemplates({ templatesRoot, homeDir: home, repositoryPaths: [frontend] })
  assert.equal(mFront.status, 'matched')
  assert.equal(mFront.recommendedId, 'fullstack')
  assert.deepEqual(mFront.candidates[0].mounts.map(m => [m.variable, m.source]), [
    ['V2_APP_DIR', 'base'],
    ['V2_SDK_DIR', 'base'],
    ['WEB_DIR', 'worktree'],
  ])

  // 4. 同时选 v1 + v2 且无组合模板 → 无匹配
  const mNone = await matchRuntimeTemplates({ templatesRoot, homeDir: home, repositoryPaths: [v1App, v2App] })
  assert.equal(mNone.status, 'none')
  assert.equal(mNone.recommendedId, null)
  assert.deepEqual(mNone.candidates, [])

  // 5. 两个等价最小覆盖集 → ambiguous
  await createTemplate(templatesRoot, 'backend-v1-alt', {
    name: 'Backend V1 Alt',
    repositories: { V1_APP_DIR: 'code/v1/app' },
  })
  const mAmb = await matchRuntimeTemplates({ templatesRoot, homeDir: home, repositoryPaths: [v1App] })
  assert.equal(mAmb.status, 'ambiguous')
  assert.equal(mAmb.recommendedId, null)
  assert.deepEqual(mAmb.candidates.map(c => c.id), ['backend-v1', 'backend-v1-alt'])
})

import { readFile } from 'node:fs/promises'
import { createRuntimeBindingsStore } from '../src/host/runtime-bindings.js'
import {
  deleteTemplate,
  importComposeDraft,
  listTemplatesDetailed,
  parseComposeMetadata,
  readLocalHostsDomains,
  readTemplateForEdit,
  saveTemplate,
  validateTemplateDraft,
} from '../src/host/runtime-template-store.js'

test('parseComposeMetadata 提取变量（排除 DSH_PORT、注释和 $$）与顶层 services', () => {
  const yaml = `
# 注释里的 \${IGNORED_VAR}
services:
  app:
    image: node:22-alpine
    environment:
      ESCAPED: "$\${NOT_A_VAR}"
    volumes:
      - "\${APP_DIR:?required}:/web"
      - "\${STATIC_DIR:-default}:/static"
  nginx:
    image: nginx
    ports:
      - "127.0.0.1:\${DSH_PORT:?required}:80"
volumes:
  app-logs: {}
`
  assert.deepEqual(parseComposeMetadata(yaml), {
    variables: ['APP_DIR', 'STATIC_DIR'],
    services: ['app', 'nginx'],
  })
})

test('模板可视化读写、自动转相对路径、复制附属目录、校验拦截与绑定删除保护', async t => {
  const home = await tempDir(t)
  const templatesRoot = join(home, 'DSH', 'runtime-templates')
  const bindingsStore = createRuntimeBindingsStore({ file: join(home, 'DSH', 'runtime-bindings.json') })
  const repoDir = join(home, 'code/app')
  const staticDir = join(home, 'base/conf')
  await Promise.all([initGitRepo(repoDir), mkdir(staticDir, { recursive: true })])

  const workspaceRegistry = { get: id => ({ id, title: '需求一' }) }
  const runDockerOk = async () => ({ code: 0, stdout: '', stderr: '' })

  const composeText = `services:\n  nginx:\n    image: nginx\n    ports:\n      - "127.0.0.1:\${DSH_PORT:?required}:80"\n    volumes:\n      - "\${APP_DIR:?required}:/app:ro"\n      - "\${CONF_DIR:?required}:/conf:ro"\n`

  // 1. 漏映射变量时校验失败
  const bad = await validateTemplateDraft({
    templatesRoot,
    homeDir: home,
    runDocker: runDockerOk,
    draft: { id: 'demo', name: 'Demo', compose: composeText, variables: [{ variable: 'APP_DIR', kind: 'repository', path: repoDir }], entries: [] },
  })
  assert.equal(bad.valid, false)
  assert.ok(bad.errors.some(msg => msg.includes('CONF_DIR')))

  // 2. 传入绝对路径自动转为相对 $HOME 保存
  const created = await saveTemplate({
    templatesRoot,
    homeDir: home,
    mode: 'create',
    bindingsStore,
    workspaceRegistry,
    runDocker: runDockerOk,
    draft: {
      id: 'demo',
      name: 'Demo App',
      compose: composeText,
      variables: [
        { variable: 'APP_DIR', kind: 'repository', path: repoDir },
        { variable: 'CONF_DIR', kind: 'static', path: staticDir },
      ],
      entries: [{ name: 'Web', scheme: 'http', hostname: 'demo.example.test', path: '/', service: 'nginx', containerPort: 80 }],
    },
  })
  assert.equal(created.template.id, 'demo')
  assert.deepEqual(created.template.variables, [
    { variable: 'APP_DIR', kind: 'repository', path: 'code/app' },
    { variable: 'CONF_DIR', kind: 'static', path: 'base/conf' },
  ])

  // 在 demo 下放入附属配置目录，测试复制为新模板时一并带走
  await mkdir(join(templatesRoot, 'demo', 'nginx'), { recursive: true })
  await writeFile(join(templatesRoot, 'demo', 'nginx', 'site.conf'), 'server {}\n')
  await saveTemplate({
    templatesRoot,
    homeDir: home,
    mode: 'create',
    copyFromId: 'demo',
    bindingsStore,
    workspaceRegistry,
    runDocker: runDockerOk,
    draft: {
      id: 'demo-v2',
      name: 'Demo V2',
      compose: composeText,
      variables: [
        { variable: 'APP_DIR', kind: 'repository', path: 'code/app' },
        { variable: 'CONF_DIR', kind: 'static', path: 'base/conf' },
      ],
      entries: [],
    },
  })
  assert.equal(await readFile(join(templatesRoot, 'demo-v2', 'nginx', 'site.conf'), 'utf8'), 'server {}\n')

  // 3. 绑定工作区后禁止删除，列出受影响工作区；解绑后可删除
  await bindingsStore.save('ws-1', {
    templateId: 'demo',
    projectName: 'dsh-ws-1-12345678',
    port: 28000,
    selectedRepositories: [{ variable: 'APP_DIR', repositoryId: 'app', commonDir: join(repoDir, '.git') }],
  })
  const listed = await listTemplatesDetailed({ templatesRoot, homeDir: home, bindingsStore, workspaceRegistry })
  const demoItem = listed.templates.find(item => item.id === 'demo')
  assert.equal(demoItem.health.ok, true)
  assert.equal(demoItem.boundWorkspaces.length, 1)
  assert.deepEqual(demoItem.attachedFiles, [{ name: 'nginx', kind: 'directory' }])

  await assert.rejects(
    () => deleteTemplate({ templatesRoot, id: 'demo', bindingsStore, workspaceRegistry }),
    error => error.code === 'template_in_use',
  )
  await bindingsStore.remove('ws-1')
  await deleteTemplate({ templatesRoot, id: 'demo', bindingsStore, workspaceRegistry })
  const readCopied = await readTemplateForEdit({ templatesRoot, id: 'demo-v2', homeDir: home, bindingsStore, workspaceRegistry })
  assert.equal(readCopied.name, 'Demo V2')
})

test('readLocalHostsDomains 只提取回环本地域名，importComposeDraft 自动识别 Git/静态目录并转换 DSH_PORT', async t => {
  const home = await tempDir(t)
  const hostsFile = join(home, 'hosts')
  await writeFile(hostsFile, [
    '# comment',
    '127.0.0.1 dev.admin.example.test web.example.test',
    '1.2.3.4 remote.example.test',
    '::1 ipv6.local.test',
  ].join('\n'))
  assert.deepEqual(await readLocalHostsDomains(hostsFile), [
    'localhost',
    'dev.admin.example.test',
    'ipv6.local.test',
    'web.example.test',
  ])

  const repoDir = join(home, 'code/manager')
  const confDir = join(home, 'conf/nginx')
  const projectDir = join(home, 'projects/demo-stack')
  await Promise.all([
    initGitRepo(repoDir),
    mkdir(confDir, { recursive: true }),
    mkdir(projectDir, { recursive: true }),
  ])
  await writeFile(join(projectDir, 'docker-compose.yml'), [
    'services:',
    '  nginx:',
    '    image: nginx',
    '    ports:',
    '      - "8088:80"',
    '    volumes:',
    `      - "${repoDir}:/var/www/manager:ro"`,
    `      - "${confDir}:/etc/nginx/conf.d:ro"`,
  ].join('\n'))

  const draft = await importComposeDraft(projectDir, { homeDir: home })
  assert.equal(draft.id, 'demo-stack')
  assert.equal(draft.convertedPathsCount, 2)
  assert.ok(draft.compose.includes('127.0.0.1:${DSH_PORT:?required}:80'))
  assert.equal(draft.entries[0].hostname, 'localhost')
  assert.equal(draft.entries[0].service, 'nginx')
  assert.equal(draft.entries[0].containerPort, 80)
  const repoVar = draft.variables.find(v => v.path === 'code/manager')
  const staticVar = draft.variables.find(v => v.path === 'conf/nginx')
  assert.equal(repoVar?.kind, 'repository')
  assert.equal(staticVar?.kind, 'static')
})
