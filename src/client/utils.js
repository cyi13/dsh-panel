import { createElement as h } from 'react'
import { activeStates } from './constants.js'
import { Icon } from './icons.js'

export function sessionState(summary, statuses) {
  const status = statuses.get(summary.id)
  if (status?.pendingInteraction) return 'waiting'
  if (status?.running ?? summary.running) return 'running'
  if (status?.completionUnread) return status.completionFailed ? 'failed' : 'unread'
  return 'idle'
}

export function ordinary(summary) {
  return summary && !summary.blank && summary.origin !== 'subagent' && summary.origin !== 'side'
}

export function workspaceSessions(workspace, summaries, archived) {
  return (workspace?.sessionIds ?? []).map(id => summaries[id])
    .filter(summary => ordinary(summary) && !archived.has(summary.id))
}

export function recentWorkspaces(workspaces, summaries, archivedIds, currentWorkspaceId) {
  const archived = new Set(archivedIds)
  return workspaces.filter(workspace => workspace.workspaceId !== currentWorkspaceId).map(workspace => {
    const rows = workspaceSessions(workspace, summaries, archived)
    const updatedAt = rows.reduce((latest, row) => Math.max(latest, row.updatedAt), -Infinity)
    return { workspace, rows, updatedAt }
  }).filter(item => item.rows.length > 0).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5)
}

export function workspaceActivities(rows, statuses) {
  const limit = 2
  const waiting = []
  const running = []
  const recent = []
  for (const row of rows) {
    const state = sessionState(row, statuses)
    if (state === 'waiting') waiting.push({ row, state })
    else if (state === 'running') running.push({ row, state })
    else recent.push({ row, state })
  }
  const newestFirst = (a, b) => b.row.updatedAt - a.row.updatedAt
  const items = [...waiting.sort(newestFirst), ...running.sort(newestFirst)].slice(0, limit)
  if (items.length < limit) items.push(...recent.sort(newestFirst).slice(0, limit - items.length))
  return { items, more: Math.max(0, waiting.length + running.length - limit) }
}

export function firstSession(rows, rememberedId, pinnedIds) {
  const remembered = rows.find(row => row.id === rememberedId)
  if (remembered) return remembered
  const pinned = new Set(pinnedIds)
  // 原版默认顺序：置顶区在前，其次按最近活动倒序，同一时间按会话 ID 排序。
  return [...rows].sort((a, b) => Number(pinned.has(b.id)) - Number(pinned.has(a.id))
    || b.updatedAt - a.updatedAt || (a.id < b.id ? -1 : 1))[0]
}

export function buildBoard(workspaces, summaries, statuses, archivedIds) {
  const archived = new Set(archivedIds)
  return workspaces.map(workspace => {
    const counts = { waiting: 0, running: 0, failed: 0, unread: 0 }
    let latest
    const rows = []
    for (const summary of workspaceSessions(workspace, summaries, archived)) {
      const row = { id: summary.id, title: summary.displayTitle, updatedAt: summary.updatedAt }
      rows.push(row)
      const state = sessionState(summary, statuses)
      if (state !== 'idle') ++counts[state]
      if (!latest || row.updatedAt > latest.updatedAt) latest = row
    }
    return { key: `dsh:${workspace.workspaceId}`, title: workspace.title, workspace, rows, counts, latest }
  })
}

export function focusedSessionId({ byId }) {
  let session = Object.values(byId).find(row => (row.retainedBy.mainView ?? 0) > 0)
  const seen = new Set()
  // 与原版侧栏一致：打开子代理或侧会话时，使用它所在的主会话分组。
  while ((session?.origin === 'subagent' || session?.origin === 'side') && session.parentId && !seen.has(session.id)) {
    const parent = byId[session.parentId]
    if (!parent) break
    seen.add(session.id)
    session = parent
  }
  return session?.id
}

export function Search({ value, setValue, label, autoFocus }) {
  return h('label', { className: 'ddw-search' }, h(Icon, { name: 'search' }),
    h('input', {
      type: 'search', value, 'aria-label': label, placeholder: label, autoFocus,
      onChange: event => setValue(event.target.value),
    }))
}

export function Badge({ state, children }) {
  return h('span', { className: 'ddw-badge', 'data-tone': state }, h('span', { className: 'ddw-dot', 'aria-hidden': true }), children)
}

export function Summary({ counts, t }) {
  return h('span', { className: 'ddw-badges' }, ...activeStates.filter(state => counts[state] > 0).map(state =>
    h(Badge, { key: state, state }, t(`count.${state}`, { n: counts[state] }))))
}
