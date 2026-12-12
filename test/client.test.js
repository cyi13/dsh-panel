import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { test } from 'node:test'
import vm from 'node:vm'

const clientSource = await fs.readFile(new URL('../client.js', import.meta.url), 'utf8')

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    get length() { return data.size },
    key(index) { return [...data.keys()][index] ?? null },
    getItem(key) { return data.has(key) ? data.get(key) : null },
    setItem(key, value) { data.set(String(key), String(value)) },
    removeItem(key) { data.delete(key) },
    clear() { data.clear() },
  }
}

function createObservable(initial) {
  let state = initial
  const listeners = new Set()
  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(next) {
      state = typeof next === 'function' ? next(state) : next
      for (const listener of listeners) listener()
    },
  }
}

function createViewStore(initial = {}) {
  const obs = createObservable({
    groupBy: 'workspace',
    groupExpansion: {},
    ...initial,
  })
  const calls = []
  return {
    ...obs,
    calls,
    actions: {
      setGroupExpanded(key, expanded) {
        calls.push([key, expanded])
        obs.set(current => ({
          ...current,
          groupExpansion: { ...current.groupExpansion, [key]: expanded },
        }))
      },
      setGroupBy(mode) {
        obs.set(current => ({ ...current, groupBy: mode }))
      },
    },
  }
}

function createMiniReact() {
  const stateByComponent = new Map()
  let active = null
  let pendingEffects = []
  const Fragment = Symbol('Fragment')

  function ensureHooks(key) {
    let record = stateByComponent.get(key)
    if (!record) {
      record = { hooks: [] }
      stateByComponent.set(key, record)
    }
    return record.hooks
  }

  function expand(node, path) {
    if (!node || typeof node !== 'object') return node
    if (Array.isArray(node)) return node.map((item, idx) => expand(item, `${path}[${idx}]`))
    if (node.type === Fragment) return { ...node, children: expand(node.children, `${path}.f`) }
    if (typeof node.type === 'function') {
      const key = `${path}:${node.type.name || 'fn'}`
      const prevActive = active
      active = { hooks: ensureHooks(key), cursor: 0 }
      let rendered
      try {
        rendered = node.type({ ...node.props, children: node.children })
      } finally {
        active = prevActive
      }
      return expand(rendered, key)
    }
    return { ...node, children: expand(node.children, `${path}.${String(node.type)}`) }
  }

  return {
    Fragment,
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children }
    },
    useState(init) {
      const { hooks } = active
      const i = active.cursor++
      if (!(i in hooks)) hooks[i] = typeof init === 'function' ? init() : init
      return [hooks[i], next => { hooks[i] = typeof next === 'function' ? next(hooks[i]) : next }]
    },
    useRef(init) {
      const { hooks } = active
      const i = active.cursor++
      if (!(i in hooks)) hooks[i] = { current: init }
      return hooks[i]
    },
    useMemo(fn, deps) {
      const { hooks } = active
      const i = active.cursor++
      const prev = hooks[i]
      if (!prev || !deps || deps.length !== prev.deps.length || deps.some((d, idx) => !Object.is(d, prev.deps[idx]))) {
        hooks[i] = { value: fn(), deps }
      }
      return hooks[i].value
    },
    useEffect(fn, deps) {
      const { hooks } = active
      const i = active.cursor++
      const prev = hooks[i]
      if (!prev || !deps || deps.length !== prev.deps.length || deps.some((d, idx) => !Object.is(d, prev.deps[idx]))) {
        pendingEffects.push({ hooks, i, fn, deps, cleanup: prev?.cleanup })
      }
    },
    useSyncExternalStore(_subscribe, getSnapshot) {
      return getSnapshot()
    },
    render(Component, props, rootKey = 'root') {
      pendingEffects = []
      const tree = expand({ type: Component, props, children: [] }, rootKey)
      for (const effect of pendingEffects) {
        effect.cleanup?.()
        effect.hooks[effect.i] = { deps: effect.deps, cleanup: effect.fn() }
      }
      return tree
    },
  }
}

function findNodes(node, predicate, out = []) {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const item of node) findNodes(item, predicate, out)
    return out
  }
  if (predicate(node)) out.push(node)
  if (node.children) findNodes(node.children, predicate, out)
  return out
}

function mountClient({
  storage = {},
  workspaces = [],
  sessions = {},
  viewStore = createViewStore(),
  capabilities = [
    { id: 'zed', name: 'Zed', canFollow: true },
    { id: 'vscode', name: 'VS Code', canFollow: true },
    { id: 'winc', name: 'Winc', canFollow: true },
  ],
  onFetch,
} = {}) {
  const localStorage = createMemoryStorage(storage)
  const React = createMiniReact()
  const effects = []
  const menus = new Map()
  const slotEntries = new Map()
  const slotListeners = new Map()
  const fetchLog = []
  const openedURLs = []

  const workspaceObs = createObservable({
    phase: 'ready', state: 'ready', items: workspaces, archivedSessionIds: [], pinnedSessionIds: [],
  })
  const sessionObs = createObservable({ phase: 'ready', byId: sessions })
  const layoutObs = createObservable({ activePanelId: null })
  const statusObs = createObservable(new Map())

  const emitSlot = name => {
    for (const listener of slotListeners.get(name) ?? []) listener()
  }

  slotEntries.set('sidebar.workspaces', [{
    module: '@deepseek-ai/dsh-client-ui-workspace',
    store: { create: () => viewStore },
  }])

  let loadedModule
  const windowObj = {
    localStorage,
    location: { pathname: '/', search: '?session=init' },
    open(url) { openedURLs.push(url) },
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame(fn) { fn(); return 1 },
    cancelAnimationFrame() {},
    __ModuleLoader__: {
      load(def) { loadedModule = def },
    },
  }

  const sandbox = {
    window: windowObj,
    document: { hasFocus: () => true, querySelector: () => null },
    navigator: { platform: 'MacIntel', userActivation: { isActive: true } },
    CSS: { escape: value => String(value).replace(/[^a-zA-Z0-9_-]/g, '\\$&') },
    URLSearchParams,
    AbortController,
    TextDecoder,
    Intl,
    MutationObserver: class { observe() {} disconnect() {} },
    queueMicrotask,
    fetch: async (url, options = {}) => {
      const body = options.body ? JSON.parse(options.body) : undefined
      fetchLog.push({ url, body })
      if (onFetch) {
        const custom = await onFetch(url, body, options)
        if (custom) return custom
      }
      if (url === '/api/dsh-panel/editor' && body?.action === 'capabilities') {
        return { ok: true, status: 200, json: async () => ({ state: 'ready', editors: capabilities }) }
      }
      if (url === '/api/dsh-panel/editor') return { ok: true, status: 200, json: async () => ({ state: 'ready' }) }
      if (url === '/api/dsh-panel/git') return { ok: true, status: 200, json: async () => ({ state: 'ready', repositories: [] }) }
      assert.fail(`unexpected fetch: ${url}`)
    },
  }
  vm.runInNewContext(clientSource, sandbox)

  const plugin = loadedModule.factory(id => {
    assert.equal(id, 'react')
    return React
  })

  const registered = {}
  const ctx = {
    connection: { isLoopback: true },
    sessions: { list: sessionObs },
    workspaces: { list: workspaceObs },
    layout: {
      panelInfo: layoutObs,
      selectPanel(id) { layoutObs.set({ activePanelId: id }) },
    },
    locale: {
      register() { return () => {} },
      getLocale() { return { active: 'zh' } },
      bind() {
        return (key, vars = {}) => Object.entries(vars).reduce(
          (text, [k, v]) => text.replaceAll(`{${k}}`, String(v)),
          key,
        )
      },
    },
    contextMenus: {
      register(entry) {
        menus.set(entry.id, entry)
        return () => menus.delete(entry.id)
      },
      notify() {},
    },
    uiWorkspace: {
      openSession(id) {
        layoutObs.set({ activePanelId: null })
        sessionObs.set(current => ({
          ...current,
          byId: Object.fromEntries(Object.entries(current.byId).map(([sid, row]) => [
            sid, { ...row, retainedBy: { mainView: sid === id ? 1 : 0 } },
          ])),
        }))
      },
      async openWorkspace(_workspaceId, beforeOpen) {
        beforeOpen?.('new-session')
        layoutObs.set({ activePanelId: null })
      },
    },
    slots: {
      inject(_name, fn) {
        const stop = fn()
        if (typeof stop === 'function') effects.push(stop)
      },
      register(options, component) {
        const list = slotEntries.get(options.name) ?? []
        const entry = { ...options, component }
        list.push(entry)
        slotEntries.set(options.name, list)
        registered[options.id ?? options.key ?? options.name] = component
        emitSlot(options.name)
        return () => {
          const items = slotEntries.get(options.name) ?? []
          const idx = items.indexOf(entry)
          if (idx !== -1) items.splice(idx, 1)
          emitSlot(options.name)
        }
      },
      entries(name) { return slotEntries.get(name) ?? [] },
      subscribe(name, listener) {
        let set = slotListeners.get(name)
        if (!set) {
          set = new Set()
          slotListeners.set(name, set)
        }
        set.add(listener)
        return () => set.delete(listener)
      },
    },
    effect(fn) {
      const stop = fn()
      if (typeof stop === 'function') effects.push(stop)
    },
  }

  plugin.apply(ctx)

  const renderOverview = () => React.render(registered['dsh-panel'], {
    useSessions: sel => sel(sessionObs.getSnapshot()),
    useWorkspaces: sel => sel(workspaceObs.getSnapshot()),
    useSessionStatus: sel => sel(statusObs.getSnapshot()),
    useContextMenu: () => ({ getTriggerProps: () => ({}) }),
    renderFactorySlot: () => null,
    t: ctx.locale.bind('dsh-panel'),
  }, 'overview')

  const renderSidebar = () => React.render(registered['dsh-panel-reveal'], {
    wide: true,
    usePanelInfo: sel => sel(layoutObs.getSnapshot()),
    useSessions: sel => sel(sessionObs.getSnapshot()),
    useWorkspaces: sel => sel(workspaceObs.getSnapshot()),
    useSessionStatus: sel => sel(statusObs.getSnapshot()),
    t: ctx.locale.bind('dsh-panel'),
  }, 'sidebar')

  return {
    ctx,
    localStorage,
    menus,
    viewStore,
    fetchLog,
    openedURLs,
    layoutObs,
    workspaceObs,
    sessionObs,
    statusObs,
    renderOverview,
    renderSidebar,
    dispose() {
      for (const stop of effects.splice(0)) stop()
    },
  }
}

async function flushMicrotasks() {
  for (let i = 0; i < 4; i++) await new Promise(resolve => setImmediate(resolve))
}

test('默认编辑器可在总览页顶部切换，右键菜单与自动联动只针对所选的 1 种编辑器', async () => {
  const env = mountClient({
    storage: {
      'dsh-panel.winc-follow:ws-a': '1',
      'dsh-panel.vscode-follow:ws-b': '1',
    },
    workspaces: [
      { workspaceId: 'ws-a', title: 'Workspace A', path: '/tmp/ws-a', sessionIds: ['s-a'] },
      { workspaceId: 'ws-b', title: 'Workspace B', path: '/tmp/ws-b', sessionIds: ['s-b'] },
    ],
    sessions: {
      's-a': { id: 's-a', displayTitle: 'A1', updatedAt: 10, retainedBy: { mainView: 1 } },
      's-b': { id: 's-b', displayTitle: 'B1', updatedAt: 20, retainedBy: { mainView: 0 } },
    },
  })
  await flushMicrotasks()

  // 首次升级没有 preferred-editor，自动沿用之前开启过联动的 winc，右键只显示这一种编辑器。
  const editorMenu = env.menus.get('dsh-panel-editors')
  assert.ok(editorMenu)
  assert.deepEqual(
    [...editorMenu.resolve({ workspaceId: 'ws-a' }).map(item => item.id)],
    ['open-in-winc', 'winc-follow'],
  )

  // 在总览顶部找到默认编辑器下拉框并切换到 vscode。
  const overviewTree = env.renderOverview()
  const editorSelect = findNodes(overviewTree, node => node.type === 'select' && node.props['aria-label'] === 'defaultEditorLabel')[0]
  assert.ok(editorSelect)
  assert.equal(editorSelect.props.value, 'winc')
  editorSelect.props.onChange({ target: { value: 'vscode' } })
  assert.equal(env.localStorage.getItem('dsh-panel.preferred-editor'), 'vscode')

  // 右键菜单立刻只显示 VS Code，不再出现 Zed 或 Winc。
  assert.deepEqual(
    [...editorMenu.resolve({ workspaceId: 'ws-a' }).map(item => item.id)],
    ['open-in-vscode', 'vscode-follow'],
  )

  // 切换到 ws-b（只开了 vscode 联动），仅联动 vscode。
  env.fetchLog.length = 0
  env.ctx.uiWorkspace.openSession('s-b')
  await flushMicrotasks()
  const followCalls = env.fetchLog.filter(entry => entry.body?.action === 'follow')
  assert.deepEqual(followCalls.map(entry => ({ ...entry.body, editors: [...entry.body.editors] })), [
    { action: 'follow', workspaceId: 'ws-b', editors: ['vscode'] },
  ])

  // 切换回 ws-a（旧版只存了 winc 联动键），按工作区自动迁移，切换后自动联动新选的 vscode，不再触发 winc。
  env.fetchLog.length = 0
  env.ctx.uiWorkspace.openSession('s-a')
  await flushMicrotasks()
  assert.deepEqual(
    env.fetchLog.filter(entry => entry.body?.action === 'follow').map(entry => ({ ...entry.body, editors: [...entry.body.editors] })),
    [{ action: 'follow', workspaceId: 'ws-a', editors: ['vscode'] }],
  )

  // 手动关闭 ws-a 自动联动后写入统一键为 '0' 并清理旧键，再次切回 ws-a 不再触发联动。
  const wsAMenu = editorMenu.resolve({ workspaceId: 'ws-a' })
  wsAMenu.find(item => item.id === 'vscode-follow').run()
  assert.equal(env.localStorage.getItem('dsh-panel.editor-follow:ws-a'), '0')
  assert.equal(env.localStorage.getItem('dsh-panel.winc-follow:ws-a'), null)

  env.fetchLog.length = 0
  env.ctx.uiWorkspace.openSession('s-b')
  await flushMicrotasks()
  env.fetchLog.length = 0
  env.ctx.uiWorkspace.openSession('s-a')
  await flushMicrotasks()
  assert.deepEqual(env.fetchLog.filter(entry => entry.body?.action === 'follow'), [])

  env.dispose()
})

test('Git 交付实时显示日志、单步打开或创建 MR，并保留推送与合并预检', async () => {
  const workspaceId = 'delivery'
  const repositoryId = 'api'
  const sourceBranch = 'feature/api'
  const sourceCommit = 'a'.repeat(40)
  const reply = (data, ok = true) => ({ ok, json: async () => data })
  const ready = data => ({ state: 'ready', ...data })
  const mrURL = 'https://gitlab.example.invalid/fixture/repo/-/merge_requests/42'
  let finishMR
  const waitForMR = new Promise(resolve => { finishMR = resolve })
  const stream = (data, steps, wait) => new Response(new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder()
      for (const step of steps) {
        const bytes = encoder.encode(`${JSON.stringify({ type: 'progress', ...step })}\n`)
        controller.enqueue(bytes.subarray(0, 11))
        controller.enqueue(bytes.subarray(11))
      }
      if (wait) await wait
      controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'result', data })}\n`))
      controller.close()
    },
  }), { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8' } })
  const progress = (step, params, tone) => ({ step, params, tone })
  let statusFailed = false
  const env = mountClient({
    workspaces: [{ workspaceId, title: '需求交付', path: '/tmp/delivery', sessionIds: [] }],
    onFetch: async (url, body, options) => {
      if (url !== '/api/dsh-panel/git') return
      if (body.action === 'status') {
        return statusFailed ? reply({ state: 'error' }, false) : reply(ready({ repositories: [
          { workspaceId, repositoryId, name: 'api', branch: sourceBranch, dirty: true, ahead: 0, behind: 0, mrTarget: 'main' },
        ] }))
      }
      assert.equal(body.workspaceId, workspaceId)
      assert.equal(body.repositoryId, repositoryId)
      assert.equal(options.headers.Accept, 'application/x-ndjson')
      const source = { remote: 'origin', sourceBranch, sourceCommit }
      switch (body.action) {
        case 'fetch':
          return body.remote === undefined
            ? stream({ state: 'choose-remote', remotes: ['origin', 'upstream'] }, [progress('remote')])
            : stream(ready({ result: { remote: body.remote } }), [progress('fetch', { remote: body.remote })])
        case 'mr-open-or-create': return stream(ready({ sourceBranch, mr: { iid: 42, url: mrURL, target: 'main', created: true } }), [
          progress('mrLookup', { source: 'review/api', target: 'main' }),
          progress('mrRemoteDiffers', { localCommit: 'a'.repeat(8), remoteCommit: 'b'.repeat(8) }, 'warn'),
          progress('mrCreate', { source: 'review/api', target: 'main' }),
        ], waitForMR)
        case 'merge-preview': return stream(ready({ preview: { ...source, targetBranch: body.targetBranch, dirty: true, token: 'merge-preview-token' } }),
          [progress('mergeTarget', { remote: 'origin', branch: body.targetBranch })])
        case 'merge': return stream(ready({ result: { ...source, targetBranch: body.targetBranch, targetCommit: 'c'.repeat(8) } }),
          [progress('merge', { remote: 'origin', branch: body.targetBranch, commit: 'a'.repeat(8) })])
        case 'push-preview': return stream(ready({ preview: {
          ...source, targetBranch: sourceBranch, upstreamNew: true, ahead: null, behind: null, token: 'push-preview-token',
        } }), [progress('pushPreview', { remote: 'origin', branch: sourceBranch })])
        case 'push':
          statusFailed = true
          return stream(ready({ result: { remote: 'origin', targetBranch: sourceBranch, upstreamError: '未能绑定上游' } }),
            [progress('push', { remote: 'origin', branch: sourceBranch, commit: 'a'.repeat(8) })])
        default: assert.fail(`意外写入：${body.action}`)
      }
    },
  })
  try {
    env.renderOverview()
    await flushMicrotasks()
    env.renderOverview()
    env.menus.get('dsh-panel').resolve({ key: `dsh:${workspaceId}`, workspaceId }).find(item => item.id === 'git-panel').run()
    const nodes = predicate => findNodes(env.renderOverview(), predicate)
    const button = label => nodes(node => node.type === 'button' && node.children.includes(label))[0]
    const click = async label => {
      const target = button(label)
      assert.ok(target && !target.props.disabled, `应能点击 ${label}`)
      target.props.onClick({ currentTarget: null })
      await flushMicrotasks()
    }
    const requests = action => env.fetchLog.filter(entry => entry.body?.action === action).map(entry => entry.body)
    const hasStep = step => nodes(node => node.children?.includes(`gitProgress.${step}`)).length > 0

    await click('gitFetch')
    const chooseRemote = nodes(node => node.type === 'form' && node.props.className.startsWith('ddw-git-detail'))[0]
    findNodes(chooseRemote, node => node.type === 'select')[0].props.onChange({ target: { value: 'upstream' } })
    nodes(node => node.type === 'form' && node.props.className.startsWith('ddw-git-detail'))[0].props.onSubmit({ preventDefault() {} })
    await flushMicrotasks()
    assert.deepEqual(requests('fetch').map(body => body.remote), [undefined, 'upstream'])
    assert.ok(hasStep('remote') && hasStep('fetch'), '远端选择后的日志延续同一次操作')

    await click('mrOpenOrCreate')
    assert.ok(hasStep('mrLookup') && hasStep('mrRemoteDiffers') && hasStep('mrCreate'), '远端结果未返回时已显示进度和预检提醒')
    assert.equal(button('mrOpen'), undefined)
    assert.deepEqual(env.openedURLs, [])
    finishMR()
    await flushMicrotasks()
    assert.ok(button('mrOpen'), '结果返回后保留手动打开入口')
    assert.deepEqual(env.openedURLs, [mrURL])
    assert.deepEqual(requests('mr-open-or-create'), [{ action: 'mr-open-or-create', workspaceId, repositoryId, expectedBranch: sourceBranch, title: '需求交付' }])

    await click('mergeAction')
    assert.ok(nodes(node => node.children?.includes('mergeDirtyHint')).length)
    assert.ok(nodes(node => node.type === 'code' && node.props.title === sourceCommit).length)
    const targetInput = nodes(node => node.type === 'input' && node.props.value === 'test')[0]
    targetInput.props.onChange({ target: { value: 'staging' } })
    assert.equal(button('mergeConfirm'), undefined, '变更目标后旧预检不可用')
    assert.equal(requests('merge').length, 0)
    await click('mergeAction')
    await click('mergeConfirm')
    assert.deepEqual(requests('merge'), [{ action: 'merge', workspaceId, repositoryId, remote: 'origin', targetBranch: 'staging', token: 'merge-preview-token' }])
    assert.ok(hasStep('mergeTarget') && hasStep('merge'), '合并保留预检和实际执行的日志')

    await click('gitPush')
    assert.equal(requests('push').length, 0)
    assert.ok(nodes(node => node.children?.includes('gitSetUpstream')).length)
    await click('gitPushConfirm')
    assert.deepEqual(requests('push'), [{ action: 'push', workspaceId, repositoryId, remote: 'origin', token: 'push-preview-token' }])
    env.renderOverview()
    await flushMicrotasks()
    assert.equal(requests('status').at(-1).fresh, true)
    assert.ok(nodes(node => node.type === 'p' && node.children.includes('gitUnavailable')).length)
    assert.ok(nodes(node => node.type === 'p' && node.children.some(text => typeof text === 'string' && text.includes('未能绑定上游'))).length)
    assert.ok(hasStep('pushPreview') && hasStep('push'), '状态刷新失败不丢失进度日志')
  } finally {
    finishMR()
    env.dispose()
  }
})

test('聚焦工作区自动折叠其他工作区并生成 O(1) 轻量样式，切回原版恢复展开状态', async () => {
  const manySessionIds = Array.from({ length: 135 }, (_, idx) => `s-a-${idx}`)
  const sessions = Object.fromEntries(manySessionIds.map((id, idx) => [
    id, { id, displayTitle: `Session ${idx}`, updatedAt: 1000 + idx, retainedBy: { mainView: 0 } },
  ]))
  sessions['s-b'] = { id: 's-b', displayTitle: 'B1', updatedAt: 2000, retainedBy: { mainView: 0 } }
  sessions['s-c'] = { id: 's-c', displayTitle: 'C1', updatedAt: 3000, retainedBy: { mainView: 0 } }

  const viewStore = createViewStore({
    groupBy: 'workspace',
    groupExpansion: { 'ws-a': true, 'ws-b': true, 'ws-c': true },
  })

  const env = mountClient({
    workspaces: [
      { workspaceId: 'ws-a', title: 'A', path: '/tmp/ws-a', sessionIds: manySessionIds },
      { workspaceId: 'ws-b', title: 'B', path: '/tmp/ws-b', sessionIds: ['s-b'] },
      { workspaceId: 'ws-c', title: 'C', path: '/tmp/ws-c', sessionIds: ['s-c'] },
    ],
    sessions,
    viewStore,
  })
  await flushMicrotasks()

  // 在总览点击 ws-a 卡片进入聚焦模式。
  env.layoutObs.set({ activePanelId: 'dsh-panel' })
  env.renderOverview()
  await flushMicrotasks()
  const overviewTree = env.renderOverview()
  const cardA = findNodes(overviewTree, node => node.type === 'button' && node.props['data-workspace-id'] === 'ws-a')[0]
  assert.ok(cardA)
  cardA.props.onClick()
  await flushMicrotasks()

  // 其他工作区已被自动折叠，只有 ws-a 保持展开。
  assert.deepEqual(env.viewStore.getSnapshot().groupExpansion, {
    'ws-a': true,
    'ws-b': false,
    'ws-c': false,
  })

  // 渲染侧栏，检查聚焦 CSS 不含 135 个 session ID，也不含全树 :has()。
  const sidebarTree = env.renderSidebar()
  const scopeStyleNode = findNodes(sidebarTree, node => node.type === 'style' && String(node.children[0]).includes('data-sidebar-list-area'))[0]
  assert.ok(scopeStyleNode)
  const cssText = String(scopeStyleNode.children[0])
  assert.equal(cssText.includes('session:'), false)
  assert.equal(cssText.includes('[role="tree"] > div:has('), true)
  assert.equal(cssText.includes('workspace\\:ws-a'), true)

  // 从「最近工作区」切换到 ws-b，只折叠 ws-a 并展开 ws-b。
  env.viewStore.calls.length = 0
  const recentBtnB = findNodes(sidebarTree, node => node.type === 'button' && String(node.props.title ?? '').startsWith('B'))[0]
  assert.ok(recentBtnB)
  recentBtnB.props.onClick()
  await flushMicrotasks()
  assert.deepEqual(env.viewStore.getSnapshot().groupExpansion, {
    'ws-a': false,
    'ws-b': true,
    'ws-c': false,
  })
  assert.deepEqual(env.viewStore.calls, [['ws-a', false], ['ws-b', true]])

  // 回到总览并点击「原版工作区」，应恢复最初 3 个工作区的展开状态。
  env.layoutObs.set({ activePanelId: 'dsh-panel' })
  const backOverview = env.renderOverview()
  const nativeBtn = findNodes(backOverview, node => node.type === 'button' && node.children.includes('native'))[0]
  assert.ok(nativeBtn)
  nativeBtn.props.onClick()
  await flushMicrotasks()
  assert.deepEqual(env.viewStore.getSnapshot().groupExpansion, {
    'ws-a': true,
    'ws-b': true,
    'ws-c': true,
  })

  env.dispose()
})

test('最近工作区排除当前项后补足五组，组内最多两条会话并可直接打开', async () => {
  const makeSession = (id, updatedAt, extra) => ({ id, displayTitle: id, updatedAt, retainedBy: { mainView: 0 }, ...extra })
  const otherSessions = [4, 3, 2].map(at => makeSession(`extra-${at}`, at))
  const env = mountClient({
    storage: { 'dsh-panel.last-session:ws-history': 'recent-failure' },
    workspaces: [
      { workspaceId: 'ws-current', title: 'Current', path: '/tmp/current', sessionIds: ['current-task'] },
      { workspaceId: 'ws-active', title: 'Active', path: '/tmp/active', sessionIds: ['older-run', 'newer-run', 'wait', 'recent-idle'] },
      { workspaceId: 'ws-history', title: 'History', path: '/tmp/history', sessionIds: ['archived', 'draft', 'child', 'recent-failure', 'ended-task'] },
      { workspaceId: 'ws-single', title: 'Single', path: '/tmp/single', sessionIds: ['single-task'] },
      ...otherSessions.map(({ id }) => ({ workspaceId: `ws-${id}`, title: id, path: `/tmp/${id}`, sessionIds: [id] })),
    ],
    sessions: Object.fromEntries([
      makeSession('current-task', 100, { retainedBy: { mainView: 1 } }),
      makeSession('older-run', 20, { running: true }), makeSession('newer-run', 30, { running: true }),
      makeSession('wait', 10), makeSession('recent-idle', 40),
      makeSession('archived', 90), makeSession('draft', 80, { blank: true }),
      makeSession('child', 70, { origin: 'subagent' }),
      makeSession('recent-failure', 50), makeSession('ended-task', 40), makeSession('single-task', 5),
      ...otherSessions,
    ].map(row => [row.id, row])),
  })
  try {
    env.workspaceObs.set(state => ({ ...state, archivedSessionIds: ['archived'] }))
    env.statusObs.set(new Map([
      ['wait', { pendingInteraction: true, running: true, completionUnread: true }],
      ['newer-run', { completionUnread: true, completionFailed: true }],
      ['single-task', { completionUnread: true }],
      ['recent-failure', { completionUnread: true, completionFailed: true }],
      ['ended-task', { completionUnread: false }],
    ]))
    env.renderSidebar()
    await flushMicrotasks()
    const buttons = () => findNodes(env.renderSidebar(), node => node.type === 'button')
    const session = id => buttons().find(node => node.props['data-ddw-session-id'] === id)
    const workspace = name => buttons().find(node => node.props.className === 'ddw-recent-workspace' && node.props.title.startsWith(name))
    const stateOf = id => findNodes(session(id), node => node.props.className === 'ddw-recent-dot')[0].props['data-state']
    assert.equal(workspace('Current'), undefined)
    assert.equal(buttons().filter(node => node.props.className === 'ddw-recent-workspace').length, 5)
    assert.equal(workspace('extra-2'), undefined)
    assert.equal(findNodes(workspace('Active'), node => node.children?.includes('+1')).length, 1)
    assert.deepEqual(buttons().flatMap(node => node.props['data-ddw-session-id'] ?? []),
      ['recent-failure', 'ended-task', 'wait', 'newer-run', 'single-task', 'extra-4', 'extra-3'])
    assert.equal(stateOf('wait'), 'waiting')
    assert.equal(stateOf('newer-run'), 'running')
    assert.equal(stateOf('recent-failure'), 'failed')
    assert.equal(stateOf('ended-task'), 'idle')
    assert.equal(stateOf('single-task'), 'unread')
    assert.match(session('single-task').props.title, / · unread · /)
    assert.doesNotMatch(session('ended-task').props.title, / · idle · /)
    env.statusObs.set(current => new Map(current)
      .set('recent-failure', { completionUnread: false, completionFailed: true })
      .set('single-task', { completionUnread: false }))
    assert.equal(stateOf('recent-failure'), 'idle', '读过的失败不继续显示红点')
    assert.equal(stateOf('single-task'), 'idle', '读过的正常结果不继续显示绿点')
    const time = findNodes(session('wait'), node => node.type === 'time')[0]
    assert.equal(time.props.dateTime, new Date(10).toISOString())
    assert.match(time.children[0], /^recentTime\./)

    // 直开指定会话后立即移出新工作区，刚离开的工作区可以重新进入最近列表。
    session('newer-run').props.onClick()
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId['newer-run'].retainedBy.mainView, 1)
    assert.equal(workspace('Active'), undefined)
    assert.ok(workspace('Current'))
    session('ended-task').props.onClick()
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId['ended-task'].retainedBy.mainView, 1)
    assert.equal(workspace('History'), undefined)
    assert.ok(workspace('Active'))

    env.sessionObs.set(state => ({ ...state, byId: { ...state.byId,
      'older-run': { ...state.byId['older-run'], running: false }, 'newer-run': { ...state.byId['newer-run'], running: false },
    } }))
    assert.ok(session('wait') && session('recent-idle'))
    assert.equal(session('newer-run'), undefined)
  } finally {
    env.dispose()
  }
})

test('workspace-tree 模式下聚焦子工作区会展开祖先、折叠无关父工作区且恢复无损', async () => {
  const viewStore = createViewStore({
    groupBy: 'workspace-tree',
    groupExpansion: { 'ws-other-parent': true },
  })
  const env = mountClient({
    workspaces: [
      { workspaceId: 'ws-parent', title: 'Parent', path: '/tmp/root', sessionIds: ['s-p'] },
      { workspaceId: 'ws-child', title: 'Child', path: '/tmp/root/child', sessionIds: ['s-c'] },
      { workspaceId: 'ws-other-parent', title: 'OtherParent', path: '/tmp/other', sessionIds: ['s-op'] },
      { workspaceId: 'ws-other-child', title: 'OtherChild', path: '/tmp/other/sub', sessionIds: ['s-oc'] },
      { workspaceId: 'ws-default-parent', title: 'DefParent', path: '/tmp/def', sessionIds: ['s-dp'] },
      { workspaceId: 'ws-default-child', title: 'DefChild', path: '/tmp/def/sub', sessionIds: ['s-dc'] },
    ],
    sessions: {
      's-p': { id: 's-p', displayTitle: 'P', updatedAt: 10, retainedBy: { mainView: 0 } },
      's-c': { id: 's-c', displayTitle: 'C', updatedAt: 20, retainedBy: { mainView: 0 } },
      's-op': { id: 's-op', displayTitle: 'OP', updatedAt: 30, retainedBy: { mainView: 0 } },
      's-oc': { id: 's-oc', displayTitle: 'OC', updatedAt: 40, retainedBy: { mainView: 0 } },
      's-dp': { id: 's-dp', displayTitle: 'DP', updatedAt: 50, retainedBy: { mainView: 0 } },
      's-dc': { id: 's-dc', displayTitle: 'DC', updatedAt: 60, retainedBy: { mainView: 0 } },
    },
    viewStore,
  })
  await flushMicrotasks()

  env.layoutObs.set({ activePanelId: 'dsh-panel' })
  env.renderOverview()
  await flushMicrotasks()
  const overviewTree = env.renderOverview()
  const childCard = findNodes(overviewTree, node => node.type === 'button' && node.props['data-workspace-id'] === 'ws-child')[0]
  childCard.props.onClick()
  await flushMicrotasks()

  // 目标及其祖先展开；其他显式展开和默认展开的父工作区均折叠。
  assert.deepEqual(env.viewStore.getSnapshot().groupExpansion, {
    'ws-parent': true,
    'ws-child': true,
    'ws-other-parent': false,
    'ws-default-parent': false,
  })

  const sidebarTree = env.renderSidebar()
  const scopeStyleNode = findNodes(sidebarTree, node => node.type === 'style' && String(node.children[0]).includes('data-sidebar-list-area'))[0]
  assert.ok(scopeStyleNode)
  const cssText = String(scopeStyleNode.children[0])
  assert.equal(cssText.includes('session:'), false)
  assert.equal(cssText.includes('[role="group"]'), true)

  // 插件卸载时同样恢复原展开状态。
  env.dispose()
  assert.equal(env.viewStore.getSnapshot().groupExpansion['ws-other-parent'], true)
  assert.equal(env.viewStore.getSnapshot().groupExpansion['ws-default-parent'], true)
})

test('脱离 DevDesk 后卡片与 Git 面板直接基于自动发现的仓库状态工作', async () => {
  const env = mountClient({
    workspaces: [
      { workspaceId: 'ws-git', title: '多仓需求', path: '/tmp/ws-git', sessionIds: ['s-1'] },
      { workspaceId: 'ws-plain', title: '纯笔记', path: '/tmp/ws-plain', sessionIds: ['s-2'] },
    ],
    sessions: {
      's-1': { id: 's-1', displayTitle: 'S1', updatedAt: 100, retainedBy: { mainView: 0 } },
      's-2': { id: 's-2', displayTitle: 'S2', updatedAt: 90, retainedBy: { mainView: 0 } },
    },
    onFetch: async (url, body) => {
      if (url === '/api/dsh-panel/git' && body?.action === 'status') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            state: 'ready',
            repositories: [
              { workspaceId: 'ws-git', repositoryId: 'api', name: 'api', branch: 'feat/x', dirty: true, ahead: 1, behind: 0, mrTarget: 'main' },
            ],
          }),
        }
      }
    },
  })
  await flushMicrotasks()
  env.layoutObs.set({ activePanelId: 'dsh-panel' })
  env.renderOverview()
  await flushMicrotasks()
  const tree = env.renderOverview()

  // 不再请求旧的 /api/dsh-panel DevDesk 接口。
  assert.equal(env.fetchLog.some(entry => entry.url === '/api/dsh-panel'), false)

  // 有 Git 仓库的工作区卡片显示仓库分支与改动状态，右键菜单包含「仓库与 Git」；纯目录不显示。
  const mainMenu = env.menus.get('dsh-panel')
  assert.ok(mainMenu.resolve({ key: 'dsh:ws-git', workspaceId: 'ws-git' }).some(item => item.id === 'git-panel'))
  assert.equal(mainMenu.resolve({ key: 'dsh:ws-plain', workspaceId: 'ws-plain' }).some(item => item.id === 'git-panel'), false)

  // 打开 Git 面板后能展示该工作区发现的仓库并记住自定义测试分支。
  mainMenu.resolve({ key: 'dsh:ws-git', workspaceId: 'ws-git' }).find(item => item.id === 'git-panel').run()
  const withDialog = env.renderOverview()
  const dialog = findNodes(withDialog, node => node.props?.['data-ddw-git'] === true)[0]
  assert.ok(dialog)
  const targetInput = findNodes(dialog, node => node.type === 'input')[0]
  assert.equal(targetInput.props.value, 'test')
  targetInput.props.onChange({ target: { value: 'staging' } })
  assert.equal(env.localStorage.getItem('dsh-panel.git-target:ws-git'), 'staging')

  env.dispose()
})
