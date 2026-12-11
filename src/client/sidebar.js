import { createElement as h, Fragment, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { legacyMemoryKey, memoryKey } from './constants.js'
import { Icon } from './icons.js'
import recentStyles from './recent.css'
import { firstSession, focusedSessionId, ordinary, recentWorkspaces, workspaceActivity, workspaceSessions } from './utils.js'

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
  return async workspaceId => {
    const { items, archivedSessionIds, pinnedSessionIds } = ctx.workspaces.list.getSnapshot()
    const workspace = items.find(item => item.workspaceId === workspaceId)
    if (!workspace) throw new Error('Workspace no longer registered')
    const rows = workspaceSessions(workspace, ctx.sessions.list.getSnapshot().byId, new Set(archivedSessionIds))
    let lastId
    try {
      lastId = window.localStorage.getItem(memoryKey(workspaceId))
        ?? window.localStorage.getItem(legacyMemoryKey(workspaceId))
    } catch {
      memory.unavailable = true
    }
    const target = firstSession(rows, lastId, pinnedSessionIds)
    const beforeOpen = sessionId => {
      queueSidebarReveal(ctx, reveal, workspace, items, sessionId)
      editorNavigation.enter?.(workspaceId, sessionId)
    }
    try {
      if (target) {
        beforeOpen(target.id)
        ctx.uiWorkspace.openSession(target.id)
      } else await ctx.uiWorkspace.openWorkspace(workspaceId, beforeOpen)
    } catch (error) {
      reveal.current = null
      editorNavigation.cancel?.()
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

// 原版未读也可能是手工标记。只读结束轮次，不读取会话历史、不标记已读。
const emptyCompletions = new Map()
function useRecentCompletions(allowed, followCompletions) {
  const [records, setRecords] = useState(emptyCompletions)
  useEffect(() => {
    setRecords(emptyCompletions)
    if (!allowed) return
    let stopped = false
    let stream
    const unavailable = () => { if (!stopped) setRecords(null) }
    void (async () => {
      stream = followCompletions(unavailable)
      for await (const { value, signal, accept } of stream) {
        if (stopped || signal.aborted) continue
        if (value.type === 'baseline') {
          setRecords(new Map(value.items.filter(item => item.completedTurn > 0).map(item => [item.sessionId, item])))
          accept()
        } else if (value.state.completedTurn > 0) {
          const next = value.state
          setRecords(previous => {
            const existing = previous?.get(next.sessionId)
            return existing?.completedTurn === next.completedTurn && existing.failed === next.failed
              ? previous : new Map(previous).set(next.sessionId, next)
          })
        }
      }
    })().catch(unavailable)
    return () => { stopped = true; void stream?.dispose() }
  }, [allowed, followCompletions])
  return allowed ? records : emptyCompletions
}

function RecentWorkspaces({ useSessions, useWorkspaces, useSessionStatus, completions, activeId, openWorkspace, notify, t }) {
  const workspaces = useWorkspaces(state => state.items)
  const archived = useWorkspaces(state => state.archivedSessionIds)
  const summaries = useSessions(state => state.byId)
  const statuses = useSessionStatus(state => state)
  const recent = useMemo(() => recentWorkspaces(workspaces, summaries, archived), [workspaces, summaries, archived])
  const [opening, setOpening] = useState(false)
  async function select(workspaceId) {
    if (opening || workspaceId === activeId) return
    setOpening(true)
    try { await openWorkspace(workspaceId) }
    catch { notify(t('openFailed')) }
    finally { setOpening(false) }
  }
  if (!recent.length) return null
  const title = t('recentWorkspaces')
  return h('nav', { className: 'ddw-recent', 'aria-label': title, 'aria-busy': opening || undefined },
    h('style', null, recentStyles), h('h2', null, title),
    completions === null && h('p', { className: 'ddw-recent-unavailable' }, t('completionsUnavailable')),
    h('ul', null, recent.map(({ workspace: { workspaceId, title: label }, rows }) => {
      const active = activeId === workspaceId
      const activity = workspaceActivity(rows, statuses, completions)
      const stateLabel = activity && t(activity.state)
      const extra = activity?.more ? t('moreActiveSessions', { n: activity.more }) : undefined
      const detail = activity ? [label, `${stateLabel} · ${activity.row.displayTitle}`, extra].filter(Boolean).join('\n') : label
      return h('li', { key: workspaceId }, h('button', {
        type: 'button', title: detail,
        'aria-current': active || undefined, 'aria-disabled': opening || active || undefined,
        onClick: () => { void select(workspaceId) },
      }, h(Icon, { name: 'folder', size: 14 }), h('span', { className: 'ddw-recent-text' },
        h('span', { className: 'ddw-recent-label' }, label),
        activity && h('span', { className: 'ddw-recent-activity' },
          h('span', { className: 'ddw-recent-state', 'data-tone': activity.state }, stateLabel),
          h('span', { className: 'ddw-recent-label' }, activity.row.displayTitle),
          extra && h('span', { className: 'ddw-recent-more', title: extra }, `+${activity.more}`)))))
    })))
}

export function makeWorkspaceSidebar(ctx, reveal, openWorkspace, notify, followCompletions) {
  return function WorkspaceSidebar({ wide, usePanelInfo, useSessions, useWorkspaces, useSessionStatus, useRemoteAccess, t }) {
    const activePanel = usePanelInfo(state => state.activePanelId)
    const visible = wide && activePanel === null
    const mayFollowCompletions = useRemoteAccess('sessionStatus/follow')
    const completions = useRecentCompletions(wide && mayFollowCompletions, followCompletions)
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
        useSessions, useWorkspaces, useSessionStatus, completions,
        activeId: workspaceId, openWorkspace, notify, t,
      })) : null
  }
}
