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
      const key = `${path}:${node.type.name || 'fn'}:${node.props.key ?? ''}`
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
  clipboard,
} = {}) {
  const localStorage = createMemoryStorage(storage)
  const React = createMiniReact()
  const effects = []
  const menus = new Map()
  const slotEntries = new Map()
  const slotListeners = new Map()
  const fetchLog = []
  const openedURLs = []
  const shortcuts = new Map()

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
    navigator: { platform: 'MacIntel', userActivation: { isActive: true }, clipboard },
    CSS: { escape: value => String(value).replace(/[^a-zA-Z0-9_-]/g, '\\$&') },
    URL, URLSearchParams,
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
      if (url === '/api/dsh-panel/runtime') {
        if (body?.action === 'runtime-preview') {
          return { ok: true, status: 200, json: async () => ({ state: 'ready', status: 'none', recommendedId: null, candidates: [], invalid: [], unavailable: [], suggestedPort: null }) }
        }
        return { ok: true, status: 200, json: async () => ({ state: 'ready', runtime: { state: 'unbound', busyAction: null, binding: null, containers: [], entryReachable: null, configError: null, lastError: null } }) }
      }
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
    shortcuts: { register(command) { shortcuts.set(command.id, command); return () => shortcuts.delete(command.id) } },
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
    useContextMenu: () => ({ getTriggerProps: (target, handlers, opener) => ({ ...handlers, target, opener }) }),
    renderFactorySlot: (name, props) => name === 'contextMenu.button' ? React.createElement(name, props) : null,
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
    shortcuts,
    renderSwitcher: () => React.render(registered['dsh-panel.switch'], {
      useWorkspaces: sel => sel(workspaceObs.getSnapshot()), useSessions: sel => sel(sessionObs.getSnapshot()),
      useSessionStatus: sel => sel(statusObs.getSnapshot()), t: ctx.locale.bind('dsh-panel'),
    }, 'switcher'),
    renderOverview,
    cardActions(workspaceId) {
      const [button] = findNodes(renderOverview(), node => node.type === 'contextMenu.button' && node.props.target.value.workspaceId === workspaceId)
      const { kind, value } = button.props.target
      return [...menus.values()].filter(menu => menu.target === kind).flatMap(menu => menu.resolve(value))
    },
    renderEnvironment(sessionId) {
      return React.render(registered['dsh-panel-environment'], {
        sessionId, useWorkspaces: sel => sel(workspaceObs.getSnapshot()),
        useDocumentPortal: () => ({ children }) => children,
        t: ctx.locale.bind('dsh-panel'),
      }, 'environment')
    },
    renderSidebar,
    dispose() {
      for (const stop of effects.splice(0)) stop()
    },
  }
}

async function flushMicrotasks() {
  for (let i = 0; i < 4; i++) await new Promise(resolve => setImmediate(resolve))
}

test('卡片菜单按钮与右键使用同一目标，直达编辑器只打开当前工作区，不切换会话', async () => {
  const env = mountClient({
    workspaces: ['first', 'second'].map(workspaceId => ({ workspaceId, title: workspaceId, path: `/tmp/${workspaceId}`, sessionIds: [] })),
    storage: { 'dsh-panel.preferred-editor': 'winc' },
  })
  try {
    env.ctx.layout.selectPanel('dsh-panel')
    env.renderOverview()
    await flushMicrotasks()
    const cards = findNodes(env.renderOverview(), node => node.type === 'article')
    assert.equal(cards.length, 2)
    const [a, b] = cards.map(card => findNodes(card, node => node.type === 'contextMenu.button')[0])
    assert.equal(b.props.target, cards[1].props.target)
    assert.equal(b.props.opener, cards[1].props.opener)
    assert.notEqual(a.props.opener, b.props.opener)
    assert.equal(b.props.label, 'cardActions · second')
    const actions = env.cardActions('second')
    assert.deepEqual(actions.map(item => item.id), ['workspace-details', 'pin-card', 'copy-workspace', 'open-in-winc', 'winc-follow'])
    for (const item of actions) assert.ok(env.ctx.slots.entries('contextMenu.icon').some(entry => entry.key === item.icon.key))
    await findNodes(cards[1], node => node.props.className === 'ddw-card-editor')[0].props.onClick()
    assert.deepEqual(env.fetchLog.filter(row => row.body.action === 'open').map(row => row.body), [
      { action: 'open', editor: 'winc', workspaceId: 'second' },
    ])
    assert.equal(env.layoutObs.getSnapshot().activePanelId, 'dsh-panel')
    actions[0].run()
    const tree = env.renderOverview()
    assert.ok(findNodes(tree, node => node.props.id === 'ddw-details-title' && node.children.includes('second')).length)
    assert.ok(findNodes(tree, node => node.props.form === 'ddw-edit' && node.props.type === 'submit').length)
    findNodes(tree, node => node.children?.includes('gitCancel'))[0].props.onClick()
    assert.equal(findNodes(env.renderOverview(), node => node.props['data-ddw-details']).length, 0)
    assert.equal(env.localStorage.getItem('dsh-panel.workspaces'), null)
  } finally { env.dispose() }
  assert.equal(env.ctx.slots.entries('contextMenu.icon').length, 0)
})

test('默认编辑器可在总览页顶部切换，卡片菜单与自动联动只针对所选的 1 种编辑器', async () => {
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
  wsAMenu.find(item => item.id === 'vscode-follow').children.find(item => item.id === 'off').run()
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

test('全局联动只影响继承项，单独开启或关闭优先，恢复全局后卡片进入时按新默认执行', async () => {
  const ids = ['a', 'b', 'c']
  const env = mountClient({
    workspaces: ids.map(id => ({ workspaceId: id, title: id, path: `/tmp/${id}`, sessionIds: [`s-${id}`] })),
    sessions: Object.fromEntries(ids.map(id => [`s-${id}`, { id: `s-${id}`, displayTitle: id, updatedAt: 1, retainedBy: {} }])),
    storage: { 'dsh-panel.preferred-editor': 'winc', 'dsh.devdesk-workspace-cards.winc-follow:c': '0' },
  })
  try {
    env.ctx.layout.selectPanel('dsh-panel')
    await flushMicrotasks()
    const toggle = () => findNodes(env.renderOverview(), node => node.props.role === 'switch')[0].props
    const menu = id => env.cardActions(id).find(item => item.id === 'winc-follow')
    const select = (id, mode) => {
      const choice = menu(id).children.find(item => item.id === mode)
      assert.equal(choice.disabled, false)
      choice.run()
      assert.equal(menu(id).children.find(item => item.icon?.key === 'dsh-panel.check').id, mode)
    }
    const enter = async (id, expected) => {
      env.ctx.layout.selectPanel('dsh-panel')
      await flushMicrotasks()
      env.fetchLog.length = 0
      findNodes(env.renderOverview(), node => node.props['data-workspace-id'] === id && node.props['data-ddw-card'])[0].props.onClick()
      await flushMicrotasks()
      assert.equal(env.sessionObs.getSnapshot().byId[`s-${id}`].retainedBy.mainView, 1)
      assert.deepEqual(env.fetchLog.map(item => item.body).filter(body => ['open', 'follow'].includes(body.action)),
        expected ? [{ action: 'follow', workspaceId: id, editors: ['winc'] }] : [])
    }
    assert.equal(toggle()['aria-checked'], false)
    assert.equal(menu('a').children[0].label, 'inheritFollowOff')
    select('a', 'on')
    select('b', 'off')
    assert.equal(env.fetchLog.some(item => item.body.action === 'follow'), false)
    await enter('a', true)
    await enter('b', false)
    toggle().onClick()
    assert.equal(toggle()['aria-checked'], true)
    assert.equal(env.localStorage.getItem('dsh-panel.editor-follow'), '1')
    await enter('a', true)
    await enter('b', false)
    await enter('c', false)
    select('c', 'inherit')
    assert.equal(env.localStorage.getItem('dsh.devdesk-workspace-cards.winc-follow:c'), null)
    await enter('c', true)
    select('b', 'inherit')
    assert.equal(menu('b').children[0].label, 'inheritFollowOn')
    await enter('b', true)
    toggle().onClick()
    await enter('b', false)
    await enter('a', true)
    select('a', 'inherit')
    await enter('a', false)
  } finally { env.dispose() }
})

test('全局联动已保存的值能恢复；写入失败不改变状态，不可联动的编辑器仍可手动打开', async () => {
  const env = mountClient({
    capabilities: [{ id: 'winc', name: 'Winc', canFollow: true }, { id: 'manual', name: 'Manual', canFollow: false }],
    storage: { 'dsh-panel.editor-follow': '1' },
    workspaces: [{ workspaceId: 'a', title: 'A', path: '/tmp/a', sessionIds: [] }],
  })
  try {
    await flushMicrotasks()
    const toggle = () => findNodes(env.renderOverview(), node => node.props.role === 'switch')[0]
    const notices = []
    env.ctx.contextMenus.notify = text => notices.push(text)
    assert.equal(toggle().props['aria-checked'], true)
    const write = env.localStorage.setItem
    env.localStorage.setItem = () => { throw new Error('denied') }
    toggle().props.onClick()
    assert.equal(toggle().props['aria-checked'], true)
    assert.deepEqual(notices, ['globalFollowFailed'])
    const off = env.cardActions('a').find(item => item.id === 'winc-follow').children.find(item => item.id === 'off')
    assert.throws(off.run, /denied/)
    assert.equal(env.localStorage.getItem('dsh-panel.editor-follow:a'), null)
    env.localStorage.setItem = write
    findNodes(env.renderOverview(), node => node.props['aria-label'] === 'defaultEditorLabel')[0].props.onChange({ target: { value: 'manual' } })
    assert.equal(toggle(), undefined)
    assert.equal(env.cardActions('a').some(item => item.id.endsWith('-follow')), false)
    await env.cardActions('a').find(item => item.id === 'open-in-manual').run()
    assert.deepEqual(env.fetchLog.at(-1).body, { action: 'open', editor: 'manual', workspaceId: 'a' })
  } finally { env.dispose() }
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
    await flushMicrotasks()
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
    assert.ok(requests('status').slice(1).every(request => request.workspaceId === workspaceId), '打开弹窗和操作后只刷新当前工作区')
    assert.ok(nodes(node => node.type === 'p' && node.children.includes('gitUnavailable')).length)
    assert.ok(nodes(node => node.type === 'p' && node.children.some(text => typeof text === 'string' && text.includes('未能绑定上游'))).length)
    assert.ok(hasStep('pushPreview') && hasStep('push'), '状态刷新失败不丢失进度日志')
    const history = JSON.parse(env.localStorage.getItem('dsh-panel.history:delivery'))
    assert.deepEqual(history.map(item => [item.action, item.outcome]), [
      ['push', 'partial'], ['merge', 'ok'], ['mr-open-or-create', 'created'], ['fetch', 'ok'],
    ])
    assert.doesNotMatch(JSON.stringify(history), /token|https:|未能绑定上游/)
  } finally {
    finishMR()
    env.dispose()
  }
})

test('Git 总览的旧全量响应不应覆盖已刷新的弹窗，新增工作区只读新增项', async () => {
  let resolveAll
  const all = new Promise(resolve => { resolveAll = resolve })
  const status = (workspaceId, branch) => ({ workspaceId, repositoryId: '.', name: 'repo', branch, ahead: 0 })
  const workspaces = ['a', 'b'].map(workspaceId => ({ workspaceId, path: `/tmp/${workspaceId}`, title: workspaceId, sessionIds: [] }))
  const env = mountClient({ workspaces, onFetch: async (_url, body) => {
    if (body.action !== 'status') return
    const repositories = body.workspaceId ? [status(body.workspaceId, 'updated')] : await all
    return { ok: true, json: async () => ({ state: 'ready', repositories }) }
  } })
  try {
    env.renderOverview()
    env.menus.get('dsh-panel').resolve({ workspaceId: 'a' }).find(item => item.id === 'git-panel').run()
    await flushMicrotasks()
    resolveAll([status('a', 'stale'), status('b', 'unchanged')])
    await flushMicrotasks()
    const statusNodes = () => findNodes(env.renderOverview(), node => node.props.title?.startsWith('gitAction · '))
    assert.deepEqual(statusNodes().map(node => findNodes(node, part => part.props.className === 'ddw-ellipsis')[0].children[0]), ['repos · updated', 'repos · unchanged'])
    env.workspaceObs.set(state => ({ ...state, items: [...workspaces, { workspaceId: 'c', title: 'c', path: '/tmp/c', sessionIds: [] }] }))
    env.renderOverview()
    await flushMicrotasks()
    assert.deepEqual(env.fetchLog.filter(item => item.body.action === 'status').map(item => item.body.workspaceId), [undefined, 'a', 'c'])
    assert.equal(statusNodes().length, 3)
  } finally { env.dispose() }
})

test('会话环境只查当前工作区、打开所选编辑器与 Git，部分异常、空目录和请求失败可区分', async () => {
  const env = mountClient({
    storage: { 'dsh-panel.preferred-editor': 'winc' },
    workspaces: ['a', 'b', 'c'].map(id => ({ workspaceId: id, title: id, sessionIds: [`s-${id}`] })),
    onFetch: async (_url, body) => {
      if (body.action !== 'status') return
      const { workspaceId } = body
      if (workspaceId === 'c') return { ok: false }
      return { ok: true, json: async () => ({ state: 'ready', repositories: workspaceId === 'b' ? [] : [
        { workspaceId, repositoryId: 'api', name: 'API', branch: 'test', dirty: true, metadataError: true },
        { workspaceId, repositoryId: 'web', name: 'Web', unavailable: true, reason: '失效' },
      ] }) }
    },
  })
  try {
    const find = (prop, sid = 's-a') => findNodes(env.renderEnvironment(sid), node => node.props[prop] !== undefined)
    assert.equal(find('data-ddw-environment', 'other').length, 0)
    env.renderEnvironment('s-a')
    await flushMicrotasks()
    assert.deepEqual(find('data-ddw-repository-id').map(node => node.props['data-ddw-repository-id']), ['api', 'web'])
    await find('data-ddw-environment-editor')[0].props.onClick()
    assert.deepEqual(env.fetchLog.find(item => item.body.action === 'open').body, { action: 'open', workspaceId: 'a', editor: 'winc' })
    find('data-ddw-environment-git')[0].props.onClick()
    assert.equal(find('data-ddw-git').length, 1)
    await flushMicrotasks()
    const overlay = findNodes(env.renderEnvironment('s-a'), node => node.props.className === 'ddw-overlay')[0]
    assert.ok(overlay)
    let stopped = false
    overlay.props.onPointerDown({ stopPropagation() { stopped = true } })
    assert.equal(stopped, true, 'Portal 中的指针事件不能冒泡到会话面板的点击外部关闭逻辑')
    const mrButtons = findNodes(env.renderEnvironment('s-a'), node => node.type === 'button' && node.children.includes('mrOpenOrCreate'))
    assert.equal(mrButtons.length, 2)
    assert.ok(mrButtons.every(node => node.props.disabled))
    assert.equal(find('data-ddw-git', 's-b').length, 0)
    await flushMicrotasks()
    assert.equal(find('data-ddw-environment-git', 's-b').length, 0)
    assert.equal(find('data-ddw-environment-editor', 's-b').length, 1)
    env.renderEnvironment('s-c')
    await flushMicrotasks()
    assert.ok(find('role', 's-c').some(node => node.props.role === 'alert'))
    assert.deepEqual(env.fetchLog.filter(item => item.body.action === 'status').map(item => item.body.workspaceId), ['a', 'a', 'b', 'c'])
  } finally { env.dispose() }
})

test('MR 提交不一致时，取消不写入，明确确认后带回同一工作区、标题和预检标识', async () => {
  const workspaceId = 'project'
  const env = mountClient({
    workspaces: [{ workspaceId, path: '/tmp/project', title: 'Project', sessionIds: [] }],
    onFetch: async (_url, body) => {
      if (body.action === 'status') return { ok: true, json: async () => ({ state: 'ready', repositories: [
        { workspaceId, repositoryId: 'api', name: 'API', branch: 'dev', dirty: false },
      ] }) }
      if (body.action !== 'mr-open-or-create') return
      const data = body.token ? { state: 'ready', sourceBranch: 'dev', mr: { created: true, url: 'https://example.invalid/mr', iid: 1, target: 'main' } }
        : { state: 'ready', preview: { token: 'fixture', sourceBranch: 'dev', sourceCommit: 'a'.repeat(40),
          remote: 'origin', targetBranch: 'main', remoteSourceBranch: 'published', remoteCommit: 'b'.repeat(40) } }
      return new Response(JSON.stringify({ type: 'result', data }) + '\n', { headers: { 'Content-Type': 'application/x-ndjson' } })
    },
  })
  try {
    env.renderOverview()
    env.menus.get('dsh-panel').resolve({ workspaceId }).find(item => item.id === 'git-panel').run()
    await flushMicrotasks()
    const click = async label => {
      const button = findNodes(env.renderOverview(), node => node.type === 'button' && node.children.includes(label))[0]
      assert.ok(button && !button.props.disabled)
      button.props.onClick({ currentTarget: null })
      await flushMicrotasks()
    }
    await click('mrOpenOrCreate')
    await click('gitCancel')
    assert.equal(env.openedURLs.length, 0)
    await click('mrOpenOrCreate')
    await click('mrUseRemote')
    assert.deepEqual(env.openedURLs, ['https://example.invalid/mr'])
    const requests = env.fetchLog.filter(item => item.body.action === 'mr-open-or-create').map(item => item.body)
    assert.equal(requests.length, 3)
    assert.deepEqual(requests[2], { ...requests[0], token: 'fixture' })
  } finally { env.dispose() }
})

test('多仓交付逐行反馈、冲突和旧预检不可执行，确认仅写勾选仓库，查询与复制不创建 MR', async () => {
  const workspaceId = 'shop'
  const repositories = ['api', 'web', 'common'].map(name => ({ workspaceId, name, repositoryId: name, branch: 'dev', ahead: 1, mrTarget: 'main' }))
  const stream = data => new Response(JSON.stringify({ type: 'result', data }) + '\n', { headers: { 'Content-Type': 'application/x-ndjson' } })
  let copied
  const env = mountClient({
    workspaces: [{ workspaceId, title: 'Shop', sessionIds: [], path: '/tmp/shop' }],
    clipboard: { writeText: async text => { copied = text } },
    onFetch: async (_url, body) => {
      const { action, repositoryId: id } = body
      if (action === 'status') return { ok: true, json: async () => ({ state: 'ready', repositories: repositories.map(repo => ({ ...repo })) }) }
      const common = { sourceBranch: 'dev', remote: 'origin', sourceCommit: 'f'.repeat(40), targetBranch: body.targetBranch || 'dev' }
      if (action === 'fetch' && id === 'web') return stream({ state: 'error', message: 'fetch error' })
      if (action === 'merge-preview' && id === 'web') return stream({ state: 'error', code: 'merge_conflict', message: 'conflict' })
      if (action === 'merge-preview' || action === 'push-preview') return stream({ state: 'ready', preview: { ...common,
        ahead: 1, token: `fixture-${id}`, alreadyUpToDate: action === 'merge-preview' && id === 'common' } })
      if (action === 'delivery-status') return stream({ state: 'ready', sourceBranch: 'dev', remoteSourceBranch: 'published', targetBranch: 'main',
        mr: id === 'web' ? null : { iid: 123, state: 'opened', url: 'https://example.invalid/mr/123', pipeline: { status: 'failed' } } })
      if (['fetch', 'merge', 'push'].includes(action)) return stream({ state: 'ready', result: { ...common, targetCommit: 'abc12345' } })
    },
  })
  try {
    env.renderOverview()
    await flushMicrotasks()
    env.menus.get('dsh-panel').resolve({ workspaceId }).find(item => item.id === 'git-panel').run()
    await flushMicrotasks()
    const nodes = predicate => findNodes(env.renderOverview(), predicate)
    const requests = action => env.fetchLog.map(item => item.body).filter(body => body.action === action)
    const confirm = () => nodes(node => node.props['data-ddw-confirm-batch'])[0]
    const toggle = (id, checked) => nodes(node => node.props['data-ddw-batch-repo'] === id)[0].props.onChange({ target: { checked } })
    const click = async action => {
      const node = action === 'confirm' ? confirm() : nodes(node => node.props['data-ddw-batch'] === action)[0]
      assert.ok(node && !node.props.disabled, action)
      node.props.onClick()
      await flushMicrotasks()
    }
    await click('fetch')
    assert.deepEqual(requests('fetch').map(item => item.repositoryId), ['api', 'web', 'common'])
    const [delivery, historyView] = nodes(node => node.type === 'details' && node.props.className === 'ddw-delivery')
    for (const section of [delivery, historyView]) {
      assert.deepEqual(findNodes(section, node => node.type === 'li').map(node => node.props['data-tone']), ['ok', 'error', 'ok'])
    }
    await click('merge-preview')
    assert.ok(requests('merge-preview').every(body => body.simulate && body.targetBranch === 'test'))
    assert.equal(requests('merge').length, 0)
    assert.ok(confirm())
    nodes(node => node.type === 'input' && node.props.value === 'test')[0].props.onChange({ target: { value: 'qa' } })
    assert.equal(confirm(), undefined)
    await click('merge-preview')
    await click('confirm')
    assert.deepEqual(requests('merge'), [{ action: 'merge', workspaceId, repositoryId: 'api', remote: 'origin', targetBranch: 'qa', token: 'fixture-api' }])
    await click('push-preview')
    toggle('common', false)
    toggle('api', false)
    assert.equal(requests('push').length, 0)
    await click('confirm')
    assert.deepEqual(requests('push'), [{ action: 'push', workspaceId, repositoryId: 'web', remote: 'origin', token: 'fixture-web' }])
    toggle('api', true)
    await click('delivery-status')
    assert.deepEqual(requests('delivery-status').map(row => [row.repositoryId, row.expectedBranch]), [['api', 'dev'], ['web', 'dev']])
    await nodes(node => node.type === 'button' && node.children.includes('copyDelivery'))[0].props.onClick()
    assert.match(copied, /Shop\ngitTarget: qa/)
    assert.match(copied, /!123 opened · CI: failed · https:\/\/example.invalid\/mr\/123/)
    assert.match(copied, /web · dev · published → main · noMR/)
    assert.doesNotMatch(copied, /common/)
    assert.equal(requests('mr-open-or-create').length, 0)
    const history = JSON.parse(env.localStorage.getItem('dsh-panel.history:shop'))
    assert.deepEqual(history.map(item => item.outcome), ['ok', 'ok', 'ok', 'failed', 'ok'])
    assert.doesNotMatch(JSON.stringify(history), /fixture|fetch error|token|https:/)
    nodes(node => node.type === 'button' && node.children.includes('gitRefresh'))[0].props.onClick()
    await flushMicrotasks()
    assert.ok(nodes(node => node.children?.includes('checkStale')).length)
    assert.equal(nodes(node => node.children?.includes('copyDone')).length, 0)
    assert.equal(nodes(node => node.props.href === 'https://example.invalid/mr/123').length, 0)
    await nodes(node => node.type === 'button' && node.children.includes('copyDelivery'))[0].props.onClick()
    assert.match(copied, /notChecked/)
    assert.doesNotMatch(copied, /!123/)
  } finally { env.dispose() }
})

test('卡片复制弹窗先显示已选仓库，按需选仓；搜索回车不提交，移除最后一项恢复列表，取消后回到总览', async () => {
  const repo = name => ({ name, path: `/tmp/${name}`, branches: ['main', 'dev'], suggestedBase: 'main' })
  const env = mountClient({
    workspaces: [{ workspaceId: 'a', title: 'Project', path: '/tmp/a', sessionIds: [] }],
    onFetch: async (url, body) => {
      if (url !== '/api/dsh-panel/creation') return
      const data = body.action === 'catalog-list' ? { repositories: [repo('api'), repo('web')] }
        : body.action === 'copy-inspect' ? { title: 'Project', repositories: [repo('api')] } : { repository: repo('web') }
      return { ok: true, json: async () => ({ state: 'ready', ...data }) }
    },
  })
  try {
    const nodes = predicate => findNodes(env.renderOverview(), predicate)
    const button = key => nodes(node => node.type === 'button' && node.children.includes(key))[0]
    const list = () => nodes(node => node.props.id === 'ddw-library-choices')[0]
    const rows = () => nodes(node => node.props.className === 'ddw-repository ddw-field-grid')
    const dialog = () => nodes(node => node.type === 'dialog')[0]
    env.renderOverview()
    env.cardActions('a').find(action => action.id === 'copy-workspace').run()
    assert.ok(dialog())
    await flushMicrotasks()
    assert.equal(list().props.hidden, true)
    assert.equal(rows().length, 1)
    assert.ok(nodes(node => node.type === 'h3' && node.children.includes('localRepositories')).length)
    assert.ok(nodes(node => node.children.includes('needBranch')).length)
    nodes(node => node.props.placeholder === 'sharedBranchExample')[0].props.onChange({ target: { value: 'feature/test' } })
    assert.equal(button('confirmCreation').props.disabled, false)
    button('savedRepositories').props.onClick()
    assert.equal(list().props.hidden, false)
    let prevented = false
    list().props.onKeyDown({ key: 'Enter', target: { type: 'search' }, preventDefault() { prevented = true } })
    assert.equal(prevented, true)
    button('catalogSelect').props.onClick()
    await flushMicrotasks()
    assert.equal(rows().length, 2)
    for (const count of [1, 0]) {
      findNodes(rows()[0], node => node.type === 'button')[0].props.onClick()
      assert.equal(rows().length, count)
    }
    assert.equal(list().props.hidden, false)
    assert.equal(button('confirmCreation').props.disabled, true)
    assert.ok(nodes(node => node.type === 'h3' && node.children.includes('selectRepositories')).length)
    dialog().props.onCancel({ preventDefault() {} })
    assert.equal(dialog(), undefined)
    assert.equal(nodes(node => node.props['data-ddw-card']).length, 1)
    assert.equal(env.fetchLog.some(item => item.body.action === 'create'), false)
  } finally { env.dispose() }
})

test('需求模板带入时保留输入，基准失效需重新选择，测试分支只保存在成功创建的工作区', async () => {
  const template = { name: 'Web', targetBranch: 'staging', repositories: [{ path: '/tmp/web', base: 'missing' }] }
  const env = mountClient({
    storage: { 'dsh-panel.templates': JSON.stringify([template]) },
    onFetch: async (url, body) => {
      if (url !== '/api/dsh-panel/creation') return
      const data = body.action === 'catalog-list' ? { repositories: [] }
        : body.action === 'inspect' ? { repository: { name: 'web', path: body.path, branches: ['main'], suggestedBase: 'main' } }
          : { workspace: { workspaceId: 'new' }, metadataWarning: true }
      return { ok: true, json: async () => ({ state: 'ready', ...data }) }
    },
  })
  try {
    const nodes = predicate => findNodes(env.renderOverview(), predicate)
    const button = key => nodes(node => node.type === 'button' && node.children.includes(key))[0]
    const change = (predicate, value) => nodes(predicate)[0].props.onChange({ target: { value } })
    button('createWorkspace').props.onClick({ currentTarget: { focus() {} } })
    assert.equal(nodes(node => node.props.id === 'ddw-library-choices')[0].props.hidden, false)
    assert.equal(nodes(node => node.props.className === 'ddw-create-templates')[0].props.open, undefined)
    await flushMicrotasks()
    change(node => node.props.placeholder === 'workspaceNameExample', 'New task')
    change(node => node.props.placeholder === 'sharedBranchExample', 'feature/next')
    change(node => node.props['data-ddw-template-select'], 'Web')
    await button('templateApply').props.onClick()
    assert.equal(nodes(node => node.props.id === 'ddw-library-choices')[0].props.hidden, true)
    assert.equal(button('confirmCreation').props.disabled, true)
    assert.equal(nodes(node => node.props['data-ddw-template-target'])[0].props.value, 'staging')
    change(node => node.type === 'select' && node.props['aria-invalid'], 'main')
    assert.equal(button('confirmCreation').props.disabled, false)
    nodes(node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} })
    await flushMicrotasks()
    env.renderOverview()
    assert.deepEqual(env.fetchLog.find(item => item.body.action === 'create').body, {
      action: 'create', name: 'New task', repositories: [{ path: '/tmp/web', base: 'main', branch: 'feature/next' }],
      syncRemoteBase: true,
    })
    assert.equal(env.localStorage.getItem('dsh-panel.git-target:new'), 'staging')
    assert.ok(nodes(node => node.props.role === 'alert' && node.children.includes('creationMetadataWarning')).length)
  } finally { env.dispose() }
})

test('工作区详情可编辑、过滤、归档和还原，不操作 Host 登记或会话，拒绝危险链接和覆盖损坏数据', async () => {
  const workspaces = [{ workspaceId: 'w', path: '/tmp/w', title: 'Workspace', sessionIds: [] }]
  const env = mountClient({ workspaces })
  const nodes = predicate => findNodes(env.renderOverview(), predicate)
  const cards = () => nodes(node => node.props['data-ddw-card'])
  const edit = () => env.cardActions('w').find(action => action.id === 'workspace-details').run()
  const field = (name, value) => nodes(node => node.props.name === name)[0].props.onChange({ target: { value, checked: value } })
  const stage = value => nodes(node => node.props['aria-label'] === 'workspaceStage')[0].props.onChange({ target: { value } })
  const save = () => nodes(node => node.props['data-ddw-details'])[0].props.onSubmit({ preventDefault() {} })
  try {
    nodes(node => node.props['aria-label'] === 'listView')[0].props.onClick()
    assert.equal(nodes(node => node.props['data-layout'] === 'list').length, 1)
    assert.equal(env.localStorage.getItem('dsh-panel.layout'), 'list')
    edit()
    field('note', '交付前核对')
    field('stage', 'testing')
    field('link', 'javascript:void(0)')
    save()
    assert.equal(env.localStorage.getItem('dsh-panel.workspaces'), null)
    field('link', 'https://example.invalid/tasks/312')
    save()
    stage('release')
    assert.equal(cards().length, 0)
    stage('testing')
    assert.equal(cards().length, 1)
    edit()
    field('archive', true)
    save()
    stage('all')
    assert.equal(cards().length, 0)
    stage('archived')
    assert.equal(cards().length, 1)
    edit()
    field('archive', false)
    save()
    stage('all')
    assert.equal(cards().length, 1)
    assert.deepEqual(JSON.parse(env.localStorage.getItem('dsh-panel.workspaces')).w, {
      stage: 'testing', note: '交付前核对', link: 'https://example.invalid/tasks/312', archived: false,
    })
    assert.deepEqual(env.workspaceObs.getSnapshot().items, workspaces)
    assert.ok(env.fetchLog.every(item => ['status', 'capabilities'].includes(item.body.action)))
    edit()
    env.localStorage.setItem('dsh-panel.workspaces', '{invalid')
    save()
    assert.equal(env.localStorage.getItem('dsh-panel.workspaces'), '{invalid')
    assert.ok(nodes(node => node.children?.includes('detailsSaveError')).length)
  } finally { env.dispose() }
})

test('详情只统计有数据的主会话，清理检查仅按需读取并对未知、额外文件和运行状态给出提示', async () => {
  const tokenUsage = { uncachedInputTokens: 10, cacheReadTokens: 20, cacheWriteTokens: 15, outputTokens: 5 }
  const ids = ['s1', 's2', 'child', 'archived']
  const repo = { name: 'web', branch: 'work', clean: true, managed: true, baseBranch: 'main', ahead: 0, merged: true }
  let result = { state: 'ready', managed: true, extraFiles: false, repositories: [repo] }
  const env = mountClient({
    workspaces: [{ workspaceId: 'task', title: 'Task', path: '/tmp/test', sessionIds: ids }],
    sessions: Object.fromEntries(ids.map(id => [id, { id, updatedAt: 4, displayTitle: id, retainedBy: {},
      projectionValues: id === 's2' ? {} : { tokenUsage }, origin: id === 'child' ? 'subagent' : undefined }])),
    onFetch: async (_url, body) => body.action === 'cleanup-check' && { ok: true, json: async () => result },
  })
  try {
    env.workspaceObs.set(state => ({ ...state, archivedSessionIds: ['archived'] }))
    const nodes = predicate => findNodes(env.renderOverview(), predicate)
    env.cardActions('task').find(action => action.id === 'workspace-details').run()
    assert.equal(nodes(node => node.props['data-ddw-usage'])[0].props['data-ddw-usage'], 'partial')
    assert.equal(nodes(node => node.props['data-ddw-usage-total'])[0].props['data-ddw-usage-total'], '50')
    const check = () => nodes(node => node.type === 'button' && node.children.includes('cleanupCheck'))[0].props.onClick()
    assert.ok(!env.fetchLog.some(item => item.body.action === 'cleanup-check'))
    await check()
    assert.deepEqual(env.fetchLog.at(-1).body, { action: 'cleanup-check', workspaceId: 'task' })
    assert.ok(nodes(node => node.props['data-ddw-check'] === 'checked').length)
    env.statusObs.set(new Map([['s1', { running: true }]]))
    assert.ok(nodes(node => node.props['data-ddw-check'] === 'review').length)
    env.statusObs.set(new Map())
    assert.ok(nodes(node => node.children?.includes('cleanupStale')).length)
    assert.equal(nodes(node => node.props['data-ddw-check']).length, 0)
    result = { ...result, repositories: [{ ...repo, ahead: null }] }
    await check()
    assert.ok(nodes(node => node.props['data-ddw-check'] === 'review').length)
    result = { ...result, repositories: [repo], extraFiles: true }
    await check()
    assert.ok(nodes(node => node.children?.includes('cleanupExtra')).length)
    result = { state: 'error' }
    await check()
    assert.ok(nodes(node => node.props.role === 'alert' && node.children.includes('cleanupError')).length)
  } finally { env.dispose() }
})

test('原生快捷键只在无弹窗时打开，优先跨工作区活动，可按键选会话并按分支定位', async () => {
  const env = mountClient({
    workspaces: ['a', 'b'].map(id => ({ workspaceId: id, path: `/tmp/${id}`, title: id, sessionIds: [`issue-${id}`] })),
    sessions: Object.fromEntries(['a', 'b'].map((name, i) => [`issue-${name}`, { id: `issue-${name}`, displayTitle: `Fix ${name}`, updatedAt: i + 1, retainedBy: {} }])),
    onFetch: async (_url, body) => body.action === 'status' && { ok: true, json: async () => ({ state: 'ready', repositories: [{ workspaceId: 'a', name: 'lib', branch: 'feature/quick' }] }) },
  })
  try {
    env.statusObs.set(new Map([['issue-a', { pendingInteraction: true }]]))
    assert.equal(env.renderSwitcher(), null)
    const command = env.shortcuts.get('dsh-panel.switch')
    assert.equal(command.resolve({ modal: 'settings' }).status, 'pass')
    command.resolve({ modal: null }).run()
    const options = () => findNodes(env.renderSwitcher(), node => node.props.role === 'option')
    const input = () => findNodes(env.renderSwitcher(), node => node.props.role === 'combobox')[0]
    assert.equal(options().length, 3)
    assert.ok(findNodes(options()[0], node => node.children?.includes('Fix a')).length)
    assert.equal(env.fetchLog.filter(row => row.body.action === 'status').length, 0)
    input().props.onChange({ target: { value: 'quick' } })
    env.renderSwitcher()
    await flushMicrotasks()
    assert.equal(options().length, 1)
    input().props.onChange({ target: { value: 'fix' } })
    assert.equal(options().length, 2)
    const keydown = key => input().props.onKeyDown({ key, nativeEvent: { isComposing: false }, preventDefault() {} })
    keydown('ArrowDown')
    keydown('Enter')
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId['issue-a'].retainedBy.mainView, 1)
    assert.equal(env.renderSwitcher(), null)
    assert.equal(env.fetchLog.filter(row => row.body.action === 'status').length, 1)
  } finally { env.dispose() }
  assert.equal(env.shortcuts.size, 0)
})

test('切换器搜索晚到的分支结果不挤走会话，Git 失败筛选不会误报没有改动', async () => {
  const env = mountClient({
    workspaces: [{ workspaceId: 'shop', title: 'Shop', path: '/tmp/shop', sessionIds: ['fix'] }],
    sessions: { fix: { id: 'fix', displayTitle: 'Issue 101', updatedAt: 1, retainedBy: {} } },
    onFetch: async (_url, body) => body.action === 'status' && { ok: true, json: async () => ({ state: 'ready', repositories: [
      { workspaceId: 'shop', repositoryId: 'web', name: 'web', branch: 'issue-101' },
      { workspaceId: 'shop', repositoryId: 'api', name: 'api', unavailable: true },
    ] }) },
  })
  try {
    env.renderSwitcher()
    env.shortcuts.get('dsh-panel.switch').resolve({ modal: null }).run()
    findNodes(env.renderSwitcher(), node => node.props.role === 'combobox')[0].props.onChange({ target: { value: 'issue' } })
    const selected = () => findNodes(env.renderSwitcher(), node => node.props['aria-selected'])[0].children[1].children[0]
    assert.equal(selected(), 'Issue 101')
    await flushMicrotasks()
    assert.equal(selected(), 'Issue 101')
    env.renderOverview()
    await flushMicrotasks()
    findNodes(env.renderOverview(), node => node.props['data-ddw-filter'] === 'dirty')[0].props.onClick()
    assert.ok(findNodes(env.renderOverview(), node => node.children?.includes('gitUnchecked')).length)
    assert.equal(findNodes(env.renderOverview(), node => node.children?.includes('noMatches')).length, 0)
  } finally { env.dispose() }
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

test('跨工作区活动覆盖最近五组之外的会话，空闲会话只放在最近分组且不重复', async () => {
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
      ['extra-2', { pendingInteraction: true }],
      ['ended-task', { completionUnread: false }],
    ]))
    env.renderSidebar()
    await flushMicrotasks()
    const buttons = () => findNodes(env.renderSidebar(), node => node.type === 'button')
    const session = id => buttons().find(node => node.props['data-ddw-session-id'] === id)
    const workspace = name => buttons().find(node => node.props.className === 'ddw-recent-workspace' && node.props.title.startsWith(name))
    const stateOf = id => findNodes(session(id), node => node.props.className === 'ddw-recent-dot')[0].props['data-state']
    const more = id => buttons().find(node => node.props['data-ddw-more'] === id)
    const toggle = () => buttons().find(node => node.props.className === 'ddw-recent-toggle')
    assert.equal(workspace('Current'), undefined)
    assert.equal(buttons().filter(node => node.props.className === 'ddw-recent-workspace').length, 5)
    assert.equal(workspace('extra-2'), undefined)
    assert.deepEqual(findNodes(env.renderSidebar(), node => node.props['data-ddw-activity']).map(node => node.props['data-ddw-activity']),
      ['waiting', 'failed', 'unread', 'running'])
    assert.deepEqual(buttons().flatMap(node => node.props['data-ddw-session-id'] ?? []),
      ['wait', 'extra-2', 'recent-failure', 'single-task', 'newer-run', 'older-run', 'ended-task', 'recent-idle', 'extra-4', 'extra-3'])
    assert.equal(more('ws-history'), undefined, '归档、草稿、子会话与未读失败不进入空闲会话')
    assert.equal(toggle().props['aria-expanded'], true)
    toggle().props.onClick()
    assert.equal(toggle().props['aria-expanded'], false)
    assert.equal(env.localStorage.getItem('dsh-panel.recent-collapsed'), '1')
    assert.equal(workspace('History'), undefined)
    assert.deepEqual(buttons().flatMap(node => node.props['data-ddw-session-id'] ?? []),
      ['wait', 'extra-2', 'recent-failure', 'single-task', 'newer-run', 'older-run'])
    toggle().props.onClick()
    assert.equal(env.localStorage.getItem('dsh-panel.recent-collapsed'), null)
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
    assert.equal(session('ended-task'), undefined, '每个工作区默认只列出一条最新空闲会话')
    assert.equal(more('ws-history').props['aria-expanded'], false)
    const time = findNodes(session('wait'), node => node.type === 'time')[0]
    assert.equal(time.props.dateTime, new Date(10).toISOString())
    assert.match(time.children[0], /^recentTime\./)

    // 直开指定会话后立即移出新工作区，刚离开的工作区可以重新进入最近列表。
    session('newer-run').props.onClick()
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId['newer-run'].retainedBy.mainView, 1)
    assert.equal(workspace('Active'), undefined)
    assert.ok(workspace('Current'))
    more('ws-history').props.onClick()
    assert.equal(more('ws-history').props['aria-expanded'], true)
    assert.equal(env.sessionObs.getSnapshot().byId['newer-run'].retainedBy.mainView, 1, '展开不会跳转')
    session('ended-task').props.onClick()
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId['ended-task'].retainedBy.mainView, 1)
    assert.equal(workspace('History'), undefined)
    assert.ok(workspace('Active'))

    env.sessionObs.set(state => ({ ...state, byId: { ...state.byId,
      'older-run': { ...state.byId['older-run'], running: false }, 'newer-run': { ...state.byId['newer-run'], running: false },
    } }))
    assert.equal(stateOf('newer-run'), 'failed', '运行结束后未读失败进入失败分组')
    assert.equal(session('older-run'), undefined)
    more('ws-active').props.onClick()
    assert.equal(stateOf('older-run'), 'idle')
    env.statusObs.set(current => new Map(current).set('newer-run', { completionUnread: false }))
    assert.ok(session('wait') && session('recent-idle') && session('newer-run') && session('older-run'))
    assert.equal(buttons().filter(node => node.props['data-ddw-session-id'] === 'newer-run').length, 1)
    more('ws-active').props.onClick()
    assert.ok(session('wait') && session('recent-idle'))
    assert.equal(session('newer-run'), undefined)
    assert.equal(session('older-run'), undefined)
    session('extra-2').props.onClick()
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId['extra-2'].retainedBy.mainView, 1)
  } finally {
    env.dispose()
  }
})

test('最近工作区恢复折叠后仍展示新增待处理，点击提醒能直达对应会话', async () => {
  const env = mountClient({
    storage: { 'dsh-panel.recent-collapsed': '1' },
    workspaces: [{ workspaceId: 'a', title: 'Workspace A', path: '/tmp/a', sessionIds: ['old', 'latest'] }],
    sessions: {
      old: { id: 'old', displayTitle: '待确认的较长会话标题', updatedAt: 1, retainedBy: {} },
      latest: { id: 'latest', displayTitle: 'latest', updatedAt: 2, retainedBy: {} },
    },
  })
  try {
    const nodes = predicate => findNodes(env.renderSidebar(), predicate)
    assert.equal(nodes(node => node.props.className === 'ddw-recent-toggle')[0].props['aria-expanded'], false)
    assert.equal(nodes(node => node.props['data-ddw-session-id']).length, 0)
    env.statusObs.set(new Map([['old', { pendingInteraction: true }]]))
    const [alert] = nodes(node => node.props['data-ddw-session-id'] === 'old')
    assert.ok(alert.props['aria-label'].includes('待确认的较长会话标题'))
    assert.equal(nodes(node => node.props['data-ddw-session-id'] === 'latest').length, 0)
    alert.props.onClick()
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId.old.retainedBy.mainView, 1)
    assert.equal(env.localStorage.getItem('dsh-panel.recent-collapsed'), '1')
  } finally { env.dispose() }
})

test('总览按状态筛选并直达会话，标题搜索排除归档和子会话，普通卡片仍恢复上次打开', async () => {
  const ids = ['old', 'first', 'second', 'newer', 'draft', 'child', 'archived']
  const env = mountClient({
    storage: { 'dsh-panel.last-session:project': 'old' },
    workspaces: [
      { workspaceId: 'project', title: 'My project', path: '/tmp/my-project', sessionIds: ids },
      { workspaceId: 'empty', title: 'No changes', path: '/tmp/empty', sessionIds: [] },
    ],
    sessions: Object.fromEntries(ids.map((id, i) => [id, { id, displayTitle: `Issue ${id}`, updatedAt: i + 1,
      retainedBy: {}, blank: id === 'draft', origin: id === 'child' ? 'subagent' : undefined }])),
    onFetch: async (_url, body) => body.action === 'status' && { ok: true, json: async () => ({ state: 'ready',
      repositories: [{ workspaceId: 'project', name: 'api', branch: 'work', dirty: true, ahead: 1 }] }) },
  })
  try {
    env.workspaceObs.set(state => ({ ...state, archivedSessionIds: ['archived'] }))
    env.statusObs.set(new Map([['first', { pendingInteraction: true }], ['second', { pendingInteraction: true }],
      ['newer', { completionUnread: true }], ['child', { completionUnread: true }]]))
    const nodes = prop => findNodes(env.renderOverview(), node => node.props[prop] !== undefined)
    const field = value => findNodes(env.renderOverview(), node => node.props.type === 'search')[0].props.onChange({ target: { value } })
    const click = (prop, value) => nodes(prop).find(node => node.props[prop] === value).props.onClick()
    const filter = state => click('data-ddw-filter', state)
    const results = () => nodes('data-ddw-session-id').map(node => node.props['data-ddw-session-id'])
    env.renderOverview()
    await flushMicrotasks()
    filter('dirty')
    assert.deepEqual(nodes('data-ddw-card').map(node => node.props['data-workspace-id']), ['project'])
    filter('all')
    click('data-ddw-state', 'waiting')
    assert.deepEqual(results(), ['second', 'first'])
    field('ISSUE First')
    assert.deepEqual(results(), ['first'])
    click('data-ddw-session-id', 'first')
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId.first.retainedBy.mainView, 1)
    filter('all')
    field('issue')
    assert.deepEqual(results(), ['newer', 'second', 'first', 'old'])
    field('')
    click('data-ddw-state', 'unread')
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId.newer.retainedBy.mainView, 1)
    click('data-workspace-id', 'project')
    await flushMicrotasks()
    assert.equal(env.sessionObs.getSnapshot().byId.old.retainedBy.mainView, 1)
    filter('waiting')
    field('my project')
    assert.deepEqual(results(), ['second', 'first'])
    env.statusObs.set(new Map())
    assert.deepEqual(results(), [])
  } finally { env.dispose() }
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

test('新建弹窗预览默认最小模板并允许切换超集与调整端口，绑定警告阻止自动跳转', async () => {
  const repo = { name: 'app', path: '/tmp/backend/app', branches: ['main', 'dev'], suggestedBase: 'main' }
  const env = mountClient({
    workspaces: [],
    onFetch: async (url, body) => {
      if (url === '/api/dsh-panel/creation') {
        if (body.action === 'catalog-list') return { ok: true, json: async () => ({ state: 'ready', repositories: [repo] }) }
        if (body.action === 'inspect') return { ok: true, json: async () => ({ state: 'ready', repository: repo }) }
        if (body.action === 'create') {
          return { ok: true, json: async () => ({ state: 'ready', workspace: { workspaceId: 'ws-new' }, runtimeBindingWarning: true }) }
        }
      }
      if (url === '/api/dsh-panel/runtime' && body.action === 'runtime-preview') {
        return {
          ok: true,
          json: async () => ({
            state: 'ready',
            status: 'matched',
            recommendedId: 'backend',
            suggestedPort: 28012,
            invalid: [],
            unavailable: [],
            candidates: [
              {
                id: 'backend', name: 'Backend', isMinimal: true, entries: [], staticPathsReady: true, missingStaticPaths: [],
                mounts: [{ variable: 'APP_DIR', name: 'app', source: 'worktree' }],
              },
              {
                id: 'fullstack', name: 'Backend + Web', isMinimal: false, entries: [], staticPathsReady: true, missingStaticPaths: [],
                mounts: [
                  { variable: 'APP_DIR', name: 'app', source: 'worktree' },
                  { variable: 'WEB_DIR', name: 'web', source: 'base' },
                ],
              },
            ],
          }),
        }
      }
    },
  })
  try {
    env.layoutObs.set({ activePanelId: 'dsh-panel' })
    const board = env.renderOverview()
    findNodes(board, node => node.type === 'button' && node.children.includes('createWorkspace'))[0].props.onClick({ currentTarget: { focus() {} } })
    env.renderOverview()
    await flushMicrotasks()
    let tree = env.renderOverview()
    findNodes(tree, node => node.type === 'button' && node.children.includes('catalogSelect'))[0].props.onClick()
    await flushMicrotasks()
    env.renderOverview()
    await flushMicrotasks()
    tree = env.renderOverview()
    const select = findNodes(tree, node => node.props?.['data-ddw-create-runtime-template'] === true)[0]
    const portInput = findNodes(tree, node => node.props?.['data-ddw-create-runtime-port'] === true)[0]
    assert.equal(select.props.value, 'backend')
    assert.equal(portInput.props.value, '28012')

    // 切换到超集模板并填写名称和分支提交
    select.props.onChange({ target: { value: 'fullstack' } })
    findNodes(tree, node => node.type === 'input' && node.props.name === 'workspaceName')[0].props.onChange({ target: { value: '联调需求' } })
    const branchInputs = findNodes(tree, node => node.type === 'input' && node.props.placeholder === 'sharedBranchExample')
    branchInputs[0].props.onChange({ target: { value: 'feat/demo' } })
    tree = env.renderOverview()
    const form = findNodes(tree, node => node.type === 'form')[0]
    form.props.onSubmit({ preventDefault() {} })
    await flushMicrotasks()

    const createReq = env.fetchLog.find(item => item.url === '/api/dsh-panel/creation' && item.body.action === 'create')
    assert.deepEqual(createReq.body.runtime, { templateId: 'fullstack', port: 28012 })
    const afterBoard = env.renderOverview()
    assert.ok(findNodes(afterBoard, node => node.children?.includes('creationRuntimeBindingWarning')).length)
  } finally { env.dispose() }
})

test('环境区支持启动、停止、打开站点、二次确认移除及清理检查联动，双语键完整', async () => {
  const { runtimeZh, runtimeEn } = await import('../src/client/runtime-i18n.js')
  assert.deepEqual(Object.keys(runtimeZh).sort(), Object.keys(runtimeEn).sort())

  let currentState = 'stopped'
  let hasContainers = false
  const env = mountClient({
    workspaces: [{ workspaceId: 'ws-rt', title: '容器需求', path: '/tmp/ws-rt', sessionIds: ['s-rt'] }],
    sessions: { 's-rt': { id: 's-rt', displayTitle: 'S', updatedAt: 1, retainedBy: {} } },
    onFetch: async (url, body) => {
      if (url === '/api/dsh-panel/runtime') {
        const makeRuntime = () => ({
          state: currentState,
          busyAction: null,
          hasContainers,
          runningCount: currentState === 'running' ? 2 : 0,
          entryReachable: currentState === 'running' ? true : null,
          containers: hasContainers ? [{ service: 'nginx', name: 'dsh-ws-rt-nginx-1', state: currentState === 'running' ? 'running' : 'exited' }] : [],
          binding: {
            templateId: 'fullstack', templateName: 'Backend + Web', projectName: 'dsh-ws-rt-12345678', port: 28000,
            mounts: [], portConflicts: [],
            entries: [{ name: 'Web', scheme: 'http', hostname: 'web.example.test', path: '/app/', url: 'http://web.example.test:28000/app/' }],
          },
          configError: null,
          lastError: null,
        })
        if (body.action === 'runtime-start') { currentState = 'running'; hasContainers = true }
        if (body.action === 'runtime-stop') { currentState = 'stopped'; hasContainers = true }
        if (body.action === 'runtime-remove') { currentState = 'stopped'; hasContainers = false }
        return { ok: true, status: 200, json: async () => ({ state: 'ready', runtime: makeRuntime() }) }
      }
    },
  })
  try {
    env.renderEnvironment('s-rt')
    await flushMicrotasks()
    let tree = env.renderEnvironment('s-rt')
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-runtime'] === 'stopped').length, 1)

    // 点击启动
    await findNodes(tree, node => node.props?.['data-ddw-runtime-start'] === true)[0].props.onClick()
    await flushMicrotasks()
    tree = env.renderEnvironment('s-rt')
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-runtime'] === 'running').length, 1)
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-runtime-open'] === true)[0].props.href, 'http://web.example.test:28000/app/')

    // 点击停止再二次确认移除
    await findNodes(tree, node => node.props?.['data-ddw-runtime-stop'] === true)[0].props.onClick()
    await flushMicrotasks()
    tree = env.renderEnvironment('s-rt')
    findNodes(tree, node => node.props?.['data-ddw-runtime-remove'] === true)[0].props.onClick()
    tree = env.renderEnvironment('s-rt')
    await findNodes(tree, node => node.props?.['data-ddw-runtime-remove-confirm'] === true)[0].props.onClick()
    await flushMicrotasks()
    assert.ok(env.fetchLog.some(item => item.url === '/api/dsh-panel/runtime' && item.body.action === 'runtime-remove'))
  } finally { env.dispose() }
})

test('总览运行模板页支持查看列表、编辑自动提取缺失变量并一键补齐、校验与保存', async () => {
  const templates = [{
    id: 'backend',
    name: 'Backend',
    repositories: [{ variable: 'APP_DIR', name: 'app', relativePath: 'code/backend/app' }],
    staticPaths: [],
    entries: [{ name: 'Web', scheme: 'http', hostname: 'dev.example.test', path: '/', service: 'nginx', containerPort: 80 }],
    attachedFiles: [{ name: 'nginx', kind: 'directory' }],
    boundWorkspaces: [],
    health: { ok: true, missingStaticPaths: [], unavailableRepositories: [] },
  }]
  const env = mountClient({
    workspaces: [],
    onFetch: async (url, body) => {
      if (url === '/api/dsh-panel/creation' && body.action === 'catalog-list') {
        return { ok: true, json: async () => ({ state: 'ready', repositories: [{ name: 'app', path: '/tmp/demo/code/backend/app' }] }) }
      }
      if (url === '/api/dsh-panel/runtime') {
        if (body.action === 'template-list') {
          return { ok: true, json: async () => ({ state: 'ready', templates, invalid: [], localHosts: ['localhost', 'dev.example.test'] }) }
        }
        if (body.action === 'template-read') {
          return {
            ok: true,
            json: async () => ({
              state: 'ready',
              template: {
                id: 'backend',
                name: 'Backend',
                compose: 'services:\n  nginx:\n    image: nginx\n    volumes:\n      - "${APP_DIR:?required}:/app"\n',
                variables: [{ variable: 'APP_DIR', kind: 'repository', path: 'code/backend/app' }],
                entries: [{ name: 'Web', scheme: 'http', hostname: 'dev.example.test', path: '/', service: 'nginx', containerPort: 80 }],
                attachedFiles: [{ name: 'nginx', kind: 'directory' }],
                boundWorkspaces: [],
              },
            }),
          }
        }
        if (body.action === 'template-validate') return { ok: true, json: async () => ({ state: 'ready', valid: true, errors: [], warnings: [] }) }
        if (body.action === 'template-save') return { ok: true, json: async () => ({ state: 'ready', template: { id: 'backend', name: body.draft.name } }) }
      }
    },
  })
  try {
    env.layoutObs.set({ activePanelId: 'dsh-panel' })
    const board = env.renderOverview()
    findNodes(board, node => node.props?.['data-ddw-open-runtime-templates'] === true)[0].props.onClick()
    env.renderOverview()
    await flushMicrotasks()
    let tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-tpl-card'] === 'backend').length, 1)

    // 点击编辑
    await findNodes(tree, node => node.props?.['data-ddw-tpl-edit'] === 'backend')[0].props.onClick()
    await flushMicrotasks()
    tree = env.renderOverview()
    const composeArea = findNodes(tree, node => node.props?.['data-ddw-tpl-compose'] === true)[0]
    composeArea.props.onChange({ target: { value: `${composeArea.props.value}      - "\${EXTRA_DIR:?required}:/extra"\n` } })
    tree = env.renderOverview()

    // 自动检测到 EXTRA_DIR 缺失并可一键补齐
    const syncBtn = findNodes(tree, node => node.props?.['data-ddw-tpl-sync-vars'] === true)[0]
    assert.ok(syncBtn)
    syncBtn.props.onClick()
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-tpl-var-row'] !== undefined).length, 2)

    // 域名未在 /etc/hosts 指向 127.0.0.1 时标出提醒，点选 hosts 下拉后变为就绪
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-tpl-host-status'] === 'ok').length, 1)
    findNodes(tree, node => node.props?.['data-ddw-tpl-host-input'] === 0)[0].props.onChange({ target: { value: 'unmapped.example.test' } })
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-tpl-host-status'] === 'missing').length, 1)
    findNodes(tree, node => node.props?.['data-ddw-tpl-host-select'] === 0)[0].props.onChange({ target: { value: 'dev.example.test' } })
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-tpl-host-status'] === 'ok').length, 1)

    // 校验与保存
    await findNodes(tree, node => node.props?.['data-ddw-tpl-validate'] === true)[0].props.onClick()
    await flushMicrotasks()
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-tpl-check-result'] === 'ok').length, 1)

    const form = findNodes(tree, node => node.props?.['data-ddw-template-editor'] === true)[0]
    await form.props.onSubmit({ preventDefault() {} })
    await flushMicrotasks()
    assert.ok(env.fetchLog.some(item => item.url === '/api/dsh-panel/runtime' && item.body.action === 'template-save'))
  } finally { env.dispose() }
})

test('总览展示落后数与待推送筛选，环境区与 Git 面板展示最近提交、改动明细与预检提交列表，双语键一致', async () => {
  const { dictionaries } = await import('../src/client/i18n.js')
  const addedKeys = [
    'aheadFilter', 'gitStagedCount', 'gitUnstagedCount', 'gitUntrackedCount', 'gitConflictedCount',
    'gitNoSubject', 'gitCopyBranch', 'gitCopyHash', 'gitCopied', 'gitTargetMerged', 'gitTargetUnmerged',
    'gitCommits', 'gitViewChanges', 'gitLoadingCommits', 'gitCommitsFailed', 'gitRecentCommits',
    'gitBranchCommits', 'gitNoBranchCommits', 'gitUnpushed', 'gitLoadingFiles', 'gitCommitFilesFailed',
    'gitCommitNoFiles', 'gitBinaryFile', 'gitLoadingChanges', 'gitChangesFailed', 'gitChangedFiles',
    'gitFileStaged', 'gitFileUnstaged', 'gitFileUntracked', 'gitFileConflicted', 'gitPreviewPushCommits',
    'gitPreviewMergeCommits', 'gitPreviewCommitsCapped', 'gitPreviewNoNewCommits', 'mergePreviewUpToDate',
    'mergePreviewTargetNotLocal',
  ]
  for (const key of addedKeys) {
    assert.ok(dictionaries.zh[key] && dictionaries.en[key], `缺失双语键: ${key}`)
  }

  const commitA = { hash: 'aaaaaaa111111111111111111111111111111111', shortHash: 'aaaaaaa', subject: '实现提交记录展示', author: 'Alice', committedAt: new Date().toISOString() }
  const commitB = { hash: 'bbbbbbb222222222222222222222222222222222', shortHash: 'bbbbbbb', subject: '初始化分支', author: 'Alice', committedAt: new Date(Date.now() - 3600_000).toISOString() }
  const env = mountClient({
    workspaces: [
      { workspaceId: 'ws-a', title: '需求A', path: '/tmp/ws-a', sessionIds: ['s-a'] },
      { workspaceId: 'ws-b', title: '需求B', path: '/tmp/ws-b', sessionIds: ['s-b'] },
    ],
    sessions: {
      's-a': { id: 's-a', displayTitle: 'S-A', updatedAt: 2, retainedBy: {} },
      's-b': { id: 's-b', displayTitle: 'S-B', updatedAt: 1, retainedBy: {} },
    },
    onFetch: async (url, body) => {
      if (url !== '/api/dsh-panel/git') return
      const rows = [
        {
          workspaceId: 'ws-a', repositoryId: 'api', name: 'api', branch: 'feat/log', dirty: true,
          ahead: 1, behind: 2, upstream: 'origin/feat/log', mrTarget: 'main',
          changes: { staged: 1, unstaged: 1, untracked: 1, conflicted: 0 },
          headCommit: commitA, targetMerged: false, targetRef: 'origin/test',
        },
        {
          workspaceId: 'ws-b', repositoryId: 'web', name: 'web', branch: 'main', dirty: false,
          ahead: 0, behind: 0, upstream: 'origin/main', mrTarget: 'main',
          changes: { staged: 0, unstaged: 0, untracked: 0, conflicted: 0 },
          headCommit: commitB, targetMerged: true, targetRef: 'origin/test',
        },
      ]
      if (body.action === 'status') {
        const repositories = body.workspaceId ? rows.filter(r => r.workspaceId === body.workspaceId) : rows
        return { ok: true, status: 200, json: async () => ({ state: 'ready', repositories }) }
      }
      if (body.action === 'commits') {
        return {
          ok: true, status: 200, json: async () => ({
            state: 'ready', branch: 'feat/log', upstream: 'origin/feat/log', baseBranch: 'main', resolvedBaseRef: 'main',
            recent: [{ ...commitA, pushed: false }, { ...commitB, pushed: true }],
            branchCommits: { baseRef: 'main', total: 1, commits: [{ ...commitA, pushed: false }] },
          }),
        }
      }
      if (body.action === 'commit-files') {
        return {
          ok: true, status: 200, json: async () => ({
            state: 'ready', commit: commitA.hash,
            files: [{ status: 'M', path: 'src/app.js', additions: 12, deletions: 3, binary: false }],
          }),
        }
      }
      if (body.action === 'changes') {
        return {
          ok: true, status: 200, json: async () => ({
            state: 'ready', summary: { staged: 1, unstaged: 1, untracked: 1, conflicted: 0 },
            files: [
              { path: 'src/staged.js', indexStatus: 'M', worktreeStatus: '.', staged: true, unstaged: false, untracked: false, conflicted: false },
              { path: 'src/dirty.js', indexStatus: '.', worktreeStatus: 'M', staged: false, unstaged: true, untracked: false, conflicted: false },
              { path: 'notes.txt', indexStatus: '?', worktreeStatus: '?', staged: false, unstaged: false, untracked: true, conflicted: false },
            ],
          }),
        }
      }
      if (body.action === 'push-preview') {
        return {
          ok: true, status: 200, headers: new Headers({ 'content-type': 'application/x-ndjson' }),
          body: new ReadableStream({
            start(controller) {
              const payload = {
                type: 'result',
                data: {
                  state: 'ready',
                  preview: {
                    remote: 'origin', sourceBranch: 'feat/log', sourceCommit: commitA.hash, targetBranch: 'feat/log',
                    upstreamNew: false, ahead: 1, behind: 2, headCommit: commitA,
                    commits: [commitA], commitsTotal: 1, token: 'a'.repeat(64),
                  },
                },
              }
              controller.enqueue(new TextEncoder().encode(`${JSON.stringify(payload)}\n`))
              controller.close()
            },
          }),
        }
      }
    },
  })

  try {
    env.renderOverview()
    await flushMicrotasks()
    let tree = env.renderOverview()
    // 卡片副标题包含 ↑1 与 ↓2
    const gitBtnA = findNodes(tree, node => node.props?.title?.includes('↑1') && node.props?.title?.includes('↓2'))
    assert.equal(gitBtnA.length, 1)

    // 「待推送」筛选仅保留有 ahead > 0 的 ws-a
    findNodes(tree, node => node.props?.['data-ddw-filter'] === 'ahead')[0].props.onClick()
    tree = env.renderOverview()
    const visibleCards = findNodes(tree, node => node.props?.['data-ddw-card'] === true)
    assert.deepEqual(visibleCards.map(node => node.props['data-workspace-id']), ['ws-a'])

    // 会话环境区展示最新提交摘要
    env.renderEnvironment('s-a')
    await flushMicrotasks()
    const envTree = env.renderEnvironment('s-a')
    assert.equal(findNodes(envTree, node => node.children?.includes('实现提交记录展示')).length, 1)

    // 打开 Git 面板：展示测试分支合并状态、最新提交，并支持展开提交记录、单条提交文件和改动文件列表
    env.menus.get('dsh-panel').resolve({ key: 'dsh:ws-a', workspaceId: 'ws-a' }).find(item => item.id === 'git-panel').run()
    await flushMicrotasks()
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.children?.includes('gitTargetUnmerged')).length, 1)

    // 展开最近提交并展开第一条提交的文件列表
    findNodes(tree, node => node.props?.['data-ddw-inspect-commits'] === 'api')[0].props.onClick()
    env.renderOverview()
    await flushMicrotasks()
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-commits'] === 'api').length, 1)
    assert.equal(findNodes(tree, node => node.children?.includes('gitUnpushed')).length, 1)

    findNodes(tree, node => node.props?.['data-ddw-commit-toggle'] === 'aaaaaaa')[0].props.onClick()
    env.renderOverview()
    await flushMicrotasks()
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.children?.includes('src/app.js')).length, 1)
    assert.equal(findNodes(tree, node => node.children?.includes('+12')).length, 1)

    // 切换展开改动文件列表
    findNodes(tree, node => node.props?.['data-ddw-inspect-changes'] === 'api')[0].props.onClick()
    env.renderOverview()
    await flushMicrotasks()
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.props?.['data-ddw-changes'] === 'api').length, 1)
    assert.equal(findNodes(tree, node => node.children?.includes('src/staged.js')).length, 1)
    assert.equal(findNodes(tree, node => node.children?.includes('notes.txt')).length, 1)

    // 点击推送预检，展示即将推送的提交列表
    await findNodes(tree, node => node.type === 'button' && node.children?.includes('gitPush'))[0].props.onClick({ currentTarget: null })
    await flushMicrotasks()
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.children?.includes('gitPreviewPushCommits')).length, 1)
  } finally { env.dispose() }
})

test('支持单仓与多仓批量同步主分支、展示落后基准提示，双语键完整', async () => {
  const { deliveryZh, deliveryEn } = await import('../src/client/delivery-i18n.js')
  const { dictionaries } = await import('../src/client/i18n.js')
  assert.deepEqual(Object.keys(deliveryZh).sort(), Object.keys(deliveryEn).sort())
  for (const key of [
    'gitBaseBehind', 'gitSyncing', 'syncBaseAction', 'syncBaseDefaultAction', 'syncBaseHint',
    'syncPreflight', 'syncConfirm', 'syncPreviewCommits', 'syncUpToDateHint', 'syncFastForwardHint',
    'syncMergeHint', 'syncUpToDate', 'syncDoneFastForward', 'syncDoneMerge',
    'gitProgress.syncBase', 'gitProgress.syncFetch', 'gitProgress.syncSimulate', 'gitProgress.syncMerge',
  ]) {
    assert.ok(dictionaries.zh[key] && dictionaries.en[key], `缺失双语键: ${key}`)
  }

  const ndjsonOf = data => ({
    ok: true, status: 200, headers: new Headers({ 'content-type': 'application/x-ndjson' }),
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(`${JSON.stringify({ type: 'result', data })}\n`))
        controller.close()
      },
    }),
  })

  const synced = []
  const env = mountClient({
    workspaces: [{ workspaceId: 'ws-sync', title: '同步测试', path: '/tmp/ws-sync', sessionIds: ['s-sync'] }],
    sessions: { 's-sync': { id: 's-sync', displayTitle: 'S', updatedAt: 1, retainedBy: {} } },
    onFetch: async (url, body) => {
      if (url !== '/api/dsh-panel/git') return
      if (body.action === 'status') {
        return {
          ok: true, status: 200, json: async () => ({
            state: 'ready',
            repositories: [
              {
                workspaceId: 'ws-sync', repositoryId: 'api', name: 'api', branch: 'feat/x', dirty: false,
                ahead: 1, behind: 0, upstream: 'origin/feat/x', mrTarget: 'main',
                baseBehind: 2, baseTrackingRef: 'origin/main',
              },
              {
                workspaceId: 'ws-sync', repositoryId: 'web', name: 'web', branch: 'feat/x', dirty: false,
                ahead: 0, behind: 0, upstream: 'origin/feat/x', mrTarget: 'main',
                baseBehind: 0, baseTrackingRef: 'origin/main',
              },
            ],
          }),
        }
      }
      if (body.action === 'sync-base-preview') {
        if (body.repositoryId === 'web') {
          return ndjsonOf({
            state: 'ready',
            preview: {
              remote: 'origin', sourceBranch: 'feat/x', sourceCommit: '1'.repeat(40),
              baseBranch: 'main', baseCommit: '1'.repeat(40), mode: 'up-to-date',
              alreadyUpToDate: true, commits: [], commitsTotal: 0, token: 'b'.repeat(64),
            },
          })
        }
        return ndjsonOf({
          state: 'ready',
          preview: {
            remote: 'origin', sourceBranch: 'feat/x', sourceCommit: '2'.repeat(40),
            baseBranch: 'main', baseCommit: '3'.repeat(40), mode: 'merge',
            alreadyUpToDate: false,
            commits: [{ hash: '3'.repeat(40), shortHash: '3333333', subject: '主分支修复', author: 'Bob', committedAt: new Date().toISOString() }],
            commitsTotal: 1, token: 'c'.repeat(64),
          },
        })
      }
      if (body.action === 'sync-base') {
        synced.push(body)
        return ndjsonOf({
          state: 'ready',
          result: {
            remote: body.remote, baseBranch: body.baseBranch, sourceBranch: 'feat/x',
            baseCommit: '33333333', headCommit: '44444444', mode: 'merge', alreadyUpToDate: false,
          },
        })
      }
    },
  })

  try {
    // 会话环境区展示落后基准提示
    env.renderEnvironment('s-sync')
    await flushMicrotasks()
    const envTree = env.renderEnvironment('s-sync')
    assert.equal(findNodes(envTree, node => node.children?.includes('gitBaseBehind')).length, 1)

    // 打开 Git 面板
    env.renderOverview()
    await flushMicrotasks()
    env.menus.get('dsh-panel').resolve({ key: 'dsh:ws-sync', workspaceId: 'ws-sync' }).find(item => item.id === 'git-panel').run()
    await flushMicrotasks()
    let tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.children?.includes('gitBaseBehind')).length, 1)

    // 单仓点击同步 main -> 展示预检提交 -> 确认同步
    await findNodes(tree, node => node.props?.['data-ddw-sync-base'] === 'api')[0].props.onClick({ currentTarget: null })
    await flushMicrotasks()
    tree = env.renderOverview()
    assert.equal(findNodes(tree, node => node.children?.includes('syncPreviewCommits')).length, 1)
    assert.equal(findNodes(tree, node => node.children?.includes('主分支修复')).length, 1)
    await findNodes(tree, node => node.type === 'button' && node.children?.includes('syncConfirm'))[0].props.onClick()
    await flushMicrotasks()
    assert.equal(synced.length, 1)
    assert.equal(synced[0].baseBranch, 'main')

    // 批量预检同步主分支：仅 api 需要确认，web 自动跳过
    tree = env.renderOverview()
    await findNodes(tree, node => node.props?.['data-ddw-batch'] === 'sync-base-preview')[0].props.onClick()
    await flushMicrotasks()
    tree = env.renderOverview()
    const confirmBatch = findNodes(tree, node => node.props?.['data-ddw-confirm-batch'] === true)[0]
    assert.ok(confirmBatch)
    assert.equal(confirmBatch.children.includes('batchConfirmSyncBase'), true)
    await confirmBatch.props.onClick()
    await flushMicrotasks()
    assert.equal(synced.length, 2)
    assert.equal(synced[1].repositoryId, 'api')
  } finally { env.dispose() }
})

test('新建工作区默认勾选从远端获取最新基准，取消勾选时不发送 syncRemoteBase', async () => {
  const { dictionaries } = await import('../src/client/i18n.js')
  for (const key of ['syncRemoteBaseLabel', 'syncRemoteBaseHint', 'creatingWorkspaceSync']) {
    assert.ok(dictionaries.zh[key] && dictionaries.en[key], `缺失双语键: ${key}`)
  }
  assert.ok(dictionaries.en['creation.remote_missing'] && dictionaries.en['creation.remote_base_fetch_failed'])

  const repo = { name: 'app', path: '/tmp/app', branches: ['master', 'dev'], suggestedBase: 'master' }
  const env = mountClient({
    workspaces: [],
    onFetch: async (url, body) => {
      if (url === '/api/dsh-panel/creation') {
        if (body.action === 'catalog-list') return { ok: true, json: async () => ({ state: 'ready', repositories: [repo] }) }
        if (body.action === 'inspect') return { ok: true, json: async () => ({ state: 'ready', repository: repo }) }
        if (body.action === 'create') return { ok: true, json: async () => ({ state: 'ready', workspace: { workspaceId: 'ws-local' } }) }
      }
      if (url === '/api/dsh-panel/runtime') return { ok: true, json: async () => ({ state: 'ready', status: 'none', candidates: [] }) }
    },
  })
  try {
    let tree = env.renderOverview()
    findNodes(tree, node => node.type === 'button' && node.children?.includes('createWorkspace'))[0].props.onClick({ currentTarget: null })
    env.renderOverview()
    await flushMicrotasks()
    tree = env.renderOverview()
    findNodes(tree, node => node.type === 'button' && node.children?.includes('catalogSelect'))[0].props.onClick()
    await flushMicrotasks()
    tree = env.renderOverview()

    const checkbox = findNodes(tree, node => node.props?.['data-ddw-sync-remote-base'] === true)[0]
    assert.equal(checkbox.props.checked, true)
    checkbox.props.onChange({ target: { checked: false } })
    findNodes(tree, node => node.type === 'input' && node.props.name === 'workspaceName')[0].props.onChange({ target: { value: '离线需求' } })
    findNodes(tree, node => node.type === 'input' && node.props.placeholder === 'sharedBranchExample')[0].props.onChange({ target: { value: 'feat/local' } })
    tree = env.renderOverview()
    findNodes(tree, node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} })
    await flushMicrotasks()

    const createReq = env.fetchLog.find(item => item.url === '/api/dsh-panel/creation' && item.body.action === 'create')
    assert.equal('syncRemoteBase' in createReq.body, false)
  } finally { env.dispose() }
})
