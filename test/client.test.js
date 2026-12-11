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
    Intl,
    MutationObserver: class { observe() {} disconnect() {} },
    queueMicrotask,
    fetch: async (url, options = {}) => {
      const body = options.body ? JSON.parse(options.body) : undefined
      fetchLog.push({ url, body })
      if (onFetch) {
        const custom = await onFetch(url, body)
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
    remote: {
      $stream() { return { async *[Symbol.asyncIterator]() {}, dispose() {} } },
      sessionStatus: { follow() {} },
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
    useRemoteAccess: () => false,
    t: ctx.locale.bind('dsh-panel'),
  }, 'sidebar')

  return {
    ctx,
    localStorage,
    menus,
    viewStore,
    fetchLog,
    layoutObs,
    workspaceObs,
    sessionObs,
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
