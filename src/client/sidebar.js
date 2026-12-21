import { createElement as h, Fragment, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { legacyMemoryKey, memoryKey, recentCollapsedKey } from './constants.js'
import { Icon } from './icons.js'
import recentStyles from './recent.css'
import { buildBoard, firstSession, focusedSessionId, matchingSessions, ordinary, workspaceSessions } from './utils.js'

export function makeRememberSession(memory) {
  return function RememberSession({ sessionId, useSession, useSessions, useWorkspaces }) {
    const opened = useSession(state => state.openState === 'open' && !state.blank)
    const visible = useSessions(state => Boolean(ordinary(state.byId[sessionId])))
    const workspaceId = useWorkspaces(state => state.archivedSessionIds.includes(sessionId) ? undefined
      : state.items.find(workspace => workspace.sessionIds.includes(sessionId))?.workspaceId)
    useEffect(() => {
      if (!opened || !visible || !workspaceId) return
      try {
        const key = memoryKey(workspaceId)
        if (window.localStorage.getItem(key) !== sessionId) window.localStorage.setItem(key, sessionId)
      } catch {
        memory.unavailable = true
      }
    }, [opened, visible, workspaceId, sessionId])
    return null
  }
}

function nativeWorkspaceStore(ctx) {
  // 总览暂时遮住了原版条目；取其共享视图实例，而不是创建第二份展开状态。
  return ctx.slots.entries('sidebar.workspaces')
    .find(entry => entry.module === '@deepseek-ai/dsh-client-ui-workspace')?.store?.create()
}

function normalizeFolderPath(path) {
  return (/^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\')
    ? path.replaceAll('\\', '/') : path).replace(/\/+$/, '')
}

export function focusWorkspaceExpansion(ctx, reveal, workspace, workspaces) {
  const native = nativeWorkspaceStore(ctx)
  if (!native) return undefined
  const { groupBy, groupExpansion } = native.getSnapshot()
  if (groupBy === 'flat') return groupBy
  if (reveal.savedExpansion === null) reveal.savedExpansion = { ...groupExpansion }
  const keepExpanded = new Set([workspace.workspaceId])
  const paths = groupBy === 'workspace-tree'
    ? workspaces.map(item => ({ id: item.workspaceId, path: normalizeFolderPath(item.path) }))
    : []
  if (groupBy === 'workspace-tree') {
    const target = normalizeFolderPath(workspace.path)
    for (const parent of paths) {
      if (target !== parent.path && target.startsWith(`${parent.path}/`)) keepExpanded.add(parent.id)
    }
  }
  const toCollapse = new Set()
  for (const [key, expanded] of Object.entries(groupExpansion)) {
    if (expanded === true && !keepExpanded.has(key)) toCollapse.add(key)
  }
  if (groupBy === 'workspace-tree') {
    // 树模式下有子工作区的父目录默认展开；非当前路径的父目录也要显式折叠，避免渲染无关会话 DOM。
    for (const parent of paths) {
      if (keepExpanded.has(parent.id) || groupExpansion[parent.id] === false) continue
      if (paths.some(child => child.path !== parent.path && child.path.startsWith(`${parent.path}/`))) {
        toCollapse.add(parent.id)
        if (!Object.hasOwn(reveal.savedExpansion, parent.id)) reveal.collapsedDefaults.add(parent.id)
      }
    }
  }
  for (const key of toCollapse) native.actions.setGroupExpanded(key, false)
  for (const key of keepExpanded) {
    if (groupExpansion[key] !== true) native.actions.setGroupExpanded(key, true)
  }
  return groupBy
}

export function restoreWorkspaceExpansion(ctx, reveal) {
  if (reveal.savedExpansion === null) return
  const saved = reveal.savedExpansion
  const collapsedDefaults = reveal.collapsedDefaults
  reveal.savedExpansion = null
  reveal.collapsedDefaults = new Set()
  const native = nativeWorkspaceStore(ctx)
  if (!native) return
  const current = native.getSnapshot().groupExpansion
  for (const [key, expanded] of Object.entries(saved)) {
    if (current[key] !== expanded) native.actions.setGroupExpanded(key, expanded)
  }
  for (const key of collapsedDefaults) {
    if (current[key] === false) native.actions.setGroupExpanded(key, true)
  }
}

export function queueSidebarReveal(ctx, reveal, workspace, workspaces, sessionId) {
  const groupBy = focusWorkspaceExpansion(ctx, reveal, workspace, workspaces)
  if (!groupBy) return
  reveal.current = { sessionId, row: groupBy === 'flat' ? `session:${sessionId}` : `workspace:${workspace.workspaceId}` }
  reveal.focused = true
}

export function makeOpenWorkspace(ctx, memory, reveal, editorNavigation) {
  return async (workspaceId, sessionId) => {
    const { items, archivedSessionIds, pinnedSessionIds } = ctx.workspaces.list.getSnapshot()
    const workspace = items.find(item => item.workspaceId === workspaceId)
    if (!workspace) throw new Error('Workspace no longer registered')
    const rows = workspaceSessions(workspace, ctx.sessions.list.getSnapshot().byId, new Set(archivedSessionIds))
    const explicit = sessionId !== undefined
    let target
    if (explicit) {
      target = rows.find(row => row.id === sessionId)
      if (!target) throw new Error('Session no longer available in the workspace')
    } else {
      let lastId
      try {
        lastId = window.localStorage.getItem(memoryKey(workspaceId))
          ?? window.localStorage.getItem(legacyMemoryKey(workspaceId))
      } catch {
        memory.unavailable = true
      }
      target = firstSession(rows, lastId, pinnedSessionIds)
    }
    const beforeOpen = targetId => {
      queueSidebarReveal(ctx, reveal, workspace, items, targetId)
      // 直开会话沿用原版导航的联动判断，不把同工作区切会话当作重新进入工作区。
      if (!explicit) editorNavigation.enter?.(workspaceId, targetId)
    }
    try {
      if (target) {
        beforeOpen(target.id)
        ctx.uiWorkspace.openSession(target.id)
      } else await ctx.uiWorkspace.openWorkspace(workspaceId, beforeOpen)
    } catch (error) {
      reveal.current = null
      if (!explicit) editorNavigation.cancel?.()
      throw error
    }
  }
}

export function focusedWorkspaceStyles(workspaceId, groupBy, flatSessionKey) {
  if (!workspaceId) return null
  const list = '[data-sidebar-list-area]'
  const row = key => `[data-row-key="${CSS.escape(key)}"]`
  if (groupBy === 'flat') {
    const sessionIds = flatSessionKey ? flatSessionKey.split('\0') : []
    const memberRows = sessionIds.map(id => row(`session:${id}`)).join(',')
    const otherSession = memberRows
      ? `[data-row-key^="session:"]:not(:is(${memberRows}))`
      : '[data-row-key^="session:"]'
    return `${list} [role="tree"] > :is(${otherSession}, span:has(> ${otherSession})) { display: none; }`
  }
  const activeGroup = row(`workspace:${workspaceId}`)
  const anyGroup = '[data-row-key^="workspace:"]'
  const groupHeader = `> ${anyGroup}, > span > ${anyGroup}`
  if (groupBy === 'workspace-tree') {
    // 仅匹配各级分组容器，避免误伤搜索结果或扫描全树；祖先容器只保留通向当前工作区的子树。
    return `${list} :is([role="tree"], [role="group"]) > div:has(${groupHeader}):not(:has(${activeGroup})),
      ${list} :is([role="tree"], [role="group"]) > div:has(> [role="group"] ${activeGroup}) > :not([role="group"]) { display: none; }`
  }
  // 默认分组模式下只检查直接子分组标题行，不拼接会话 ID，也不遍历子树。
  return `${list} [role="tree"] > div:has(${groupHeader}):not(:has(> ${activeGroup}, > span > ${activeGroup})) { display: none; }`
}

function useNativeGroupBy(ctx) {
  const subscribe = useMemo(() => listener => {
    let stopStore
    const bind = () => {
      stopStore?.()
      const native = nativeWorkspaceStore(ctx)
      stopStore = native ? native.subscribe(listener) : undefined
    }
    bind()
    const stopSlot = ctx.slots.subscribe('sidebar.workspaces', () => {
      bind()
      listener()
    })
    return () => {
      stopSlot()
      stopStore?.()
    }
  }, [ctx])
  return useSyncExternalStore(subscribe, () => nativeWorkspaceStore(ctx)?.getSnapshot().groupBy ?? 'workspace')
}

// 与原版会话行使用相同的相对时间档位；随侧栏渲染更新，不单独轮询。
function recentTimeLabel(at, now, t) {
  const minutes = Math.floor((now - at) / 60_000)
  if (minutes < 1) return t('recentTime.now')
  if (minutes < 60) return t('recentTime.minutes', { n: minutes })
  if (minutes < 24 * 60) return t('recentTime.hours', { n: Math.floor(minutes / 60) })
  const days = Math.floor(minutes / (24 * 60))
  if (days < 30) return t('recentTime.days', { n: days })
  if (days < 365) return t('recentTime.months', { n: Math.floor(days / 30) })
  return t('recentTime.years', { n: Math.floor(days / 365) })
}

function RecentWorkspace({ card, opening, select, sessionButton, t }) {
  const [expanded, setExpanded] = useState(false)
  const { workspaceId, title } = card.workspace
  const idle = card.rows.filter(row => row.state === 'idle').sort((a, b) => b.updatedAt - a.updatedAt)
  const action = t(expanded ? 'lessSessions' : 'moreSessions', { name: title, n: idle.length - 1 })
  return h('li', null,
    h('div', { className: 'ddw-recent-head' },
      h('button', {
        type: 'button', className: 'ddw-recent-workspace', title, 'aria-disabled': opening || undefined,
        onClick: () => { void select(workspaceId) },
      }, h(Icon, { name: 'folder', size: 14 }), h('span', { className: 'ddw-recent-label' }, title)),
      idle.length > 1 && h('button', {
        type: 'button', className: 'ddw-recent-more', 'data-ddw-more': workspaceId,
        title: action, 'aria-label': action, 'aria-expanded': expanded, onClick: () => setExpanded(!expanded),
      }, h(Icon, { name: 'chevronDown', size: 14 }))),
    idle.length > 0 && h('ul', { className: 'ddw-recent-sessions', 'aria-label': title },
      (expanded ? idle : [idle[0]]).map(row => sessionButton(card, row, false))))
}

function RecentWorkspaces({ useSessions, useWorkspaces, useSessionStatus, currentWorkspaceId, openWorkspace, notify, t }) {
  const workspaces = useWorkspaces(state => state.items)
  const archived = useWorkspaces(state => state.archivedSessionIds)
  const summaries = useSessions(state => state.byId)
  const statuses = useSessionStatus(state => state)
  const cards = useMemo(() => buildBoard(workspaces.filter(item => item.workspaceId !== currentWorkspaceId), summaries, statuses, archived)
    .filter(card => card.latest).sort((a, b) => b.latest.updatedAt - a.latest.updatedAt), [workspaces, summaries, archived, statuses, currentWorkspaceId])
  const [opening, setOpening] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try { return window.localStorage.getItem(recentCollapsedKey) === '1' }
    catch { return false }
  })
  function toggleRecent() {
    setCollapsed(!collapsed)
    try {
      if (collapsed) window.localStorage.removeItem(recentCollapsedKey)
      else window.localStorage.setItem(recentCollapsedKey, '1')
    } catch { notify(t('recentSaveError')) }
  }
  async function select(workspaceId, sessionId) {
    if (opening) return
    setOpening(true)
    try { await openWorkspace(workspaceId, sessionId) }
    catch { notify(t('openFailed')) }
    finally { setOpening(false) }
  }
  if (!cards.length) return null
  const title = t('recentWorkspaces')
  const now = Date.now()
  function sessionButton(card, row, showGroup) {
    const time = recentTimeLabel(row.updatedAt, now, t)
    const description = [card.title, row.title, row.state !== 'idle' && t(row.state), time].filter(Boolean).join(' · ')
    return h('li', { key: row.id }, h('button', {
      type: 'button', className: 'ddw-recent-session', title: description, 'aria-label': description,
      'aria-disabled': opening || undefined, 'data-ddw-session-id': row.id,
      onClick: () => { void select(card.workspace.workspaceId, row.id) },
    }, h('span', { className: 'ddw-recent-dot', 'data-state': row.state, 'aria-hidden': true }),
    h('span', { className: 'ddw-recent-label' }, row.title),
    showGroup && h('small', { className: 'ddw-recent-label' }, card.title),
    h('time', { className: 'ddw-recent-meta', dateTime: new Date(row.updatedAt).toISOString() }, time)))
  }
  // 先取所有工作区的非空闲会话，再限制最近分组数量，旧工作区的待处理不会被挤掉。
  const groups = ['waiting', 'failed', 'unread', 'running'].map(state => {
    const matches = matchingSessions(cards, state)
    if (!matches.length) return null
    return h('section', { key: state, 'data-ddw-activity': state },
      h('h2', null, t(`count.${state}`, { n: matches.length })),
      h('ul', null, matches.map(({ card, row }) => sessionButton(card, row, true))))
  }).filter(Boolean)
  return h('nav', { className: 'ddw-recent', 'aria-label': title, 'aria-busy': opening || undefined },
    h('style', null, recentStyles),
    h('div', { className: 'ddw-recent-list' },
      groups.length > 0 && h('div', { className: 'ddw-activities' }, groups),
      h('h2', null, h('button', {
        type: 'button', className: 'ddw-recent-toggle', 'aria-expanded': !collapsed, onClick: toggleRecent,
      }, title, h(Icon, { name: 'chevronDown', size: 14 }))),
      !collapsed && h('ul', { className: 'ddw-recent-groups' }, cards.slice(0, 5).map(card => h(RecentWorkspace, {
        key: card.key, card, opening, select, sessionButton, t,
      })))))
}

export function makeWorkspaceSidebar(ctx, reveal, openWorkspace, notify) {
  return function WorkspaceSidebar({ wide, usePanelInfo, useSessions, useWorkspaces, useSessionStatus, t }) {
    const activePanel = usePanelInfo(state => state.activePanelId)
    const visible = wide && activePanel === null
    const groupBy = useNativeGroupBy(ctx)
    const memberId = useSessions(state => visible ? focusedSessionId(state) : undefined)
    const workspaceId = useWorkspaces(state => memberId === undefined ? undefined
      : state.items.find(item => item.sessionIds.includes(memberId))?.workspaceId)
    const scopedId = reveal.focused ? workspaceId : undefined
    const flatSessionKey = useWorkspaces(state => (groupBy === 'flat' && scopedId)
      ? (state.items.find(item => item.workspaceId === scopedId)?.sessionIds.join('\0') ?? '')
      : '')
    const scopeStyles = useMemo(
      () => focusedWorkspaceStyles(scopedId, groupBy, flatSessionKey),
      [scopedId, groupBy, flatSessionKey],
    )
    useEffect(() => {
      if (!visible || !scopedId || groupBy === 'flat') return
      const items = ctx.workspaces.list.getSnapshot().items
      const workspace = items.find(item => item.workspaceId === scopedId)
      if (workspace) focusWorkspaceExpansion(ctx, reveal, workspace, items)
    }, [visible, scopedId, groupBy])
    const target = reveal.current
    const current = useSessions(state => target !== null && (state.byId[target.sessionId]?.retainedBy.mainView ?? 0) > 0)
    useEffect(() => {
      if (!wide || activePanel !== null || !current || reveal.current !== target) return
      const viewport = document.querySelector('[data-sidebar-scrollport]')
      if (!viewport) return
      let frame
      const scroll = () => {
        frame = undefined
        // 插槽切换后等原版列表挂载；只用它公开在 DOM 上的滚动区域和行键。
        const list = viewport.querySelector('[data-sidebar-list-area]')
        if (!list) return
        observer.disconnect()
        if (reveal.current !== target) return
        reveal.current = null
        list.querySelector(`[data-row-key="${CSS.escape(target.row)}"]`)
          ?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
      }
      const schedule = () => { frame ??= window.requestAnimationFrame(scroll) }
      const observer = new MutationObserver(schedule)
      observer.observe(viewport, { childList: true, subtree: true })
      schedule()
      return () => {
        observer.disconnect()
        if (frame !== undefined) window.cancelAnimationFrame(frame)
      }
    }, [wide, activePanel, current, target])
    return visible ? h(Fragment, null, scopeStyles && h('style', null, scopeStyles),
      h(RecentWorkspaces, {
        useSessions, useWorkspaces, useSessionStatus,
        currentWorkspaceId: workspaceId, openWorkspace, notify, t,
      })) : null
  }
}
