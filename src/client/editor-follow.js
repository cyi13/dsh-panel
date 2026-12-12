import { createElement as h, useEffect, useState } from 'react'
import { editorRoute, followKey, globalFollowKey, legacyFollowKey, panel, workspaceFollowKey } from './constants.js'
import { Icon } from './icons.js'

function globalFollow() {
  try {
    const saved = window.localStorage.getItem(globalFollowKey)
    if (saved === null || saved === '0') return false
    if (saved === '1') return true
  } catch { /* 无法读取时不启用自动跳转。 */ }
  return null
}

export function FollowSwitch({ ctx, t }) {
  const [enabled, setEnabled] = useState(globalFollow)
  useEffect(() => {
    const sync = event => {
      if (event.key === globalFollowKey || event.key === null) setEnabled(globalFollow())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  function toggle() {
    try { window.localStorage.setItem(globalFollowKey, enabled ? '0' : '1') }
    catch { ctx.contextMenus.notify(t('globalFollowFailed')); return }
    setEnabled(!enabled)
  }
  const hint = t(enabled === null ? 'followUnavailable' : 'globalFollowHint')
  return h('button', {
    type: 'button', className: 'ddw-control ddw-follow', role: 'switch', 'aria-checked': enabled === true,
    'aria-label': t('globalFollow'), 'aria-description': hint, title: hint, disabled: enabled === null, onClick: toggle,
  }, t('globalFollow'), h('span', { className: 'ddw-editor-label' }, t(enabled === null ? 'followUnavailable' : 'extendedOnly')),
  h('span', { className: 'ddw-switch-track', 'aria-hidden': true }))
}

export function EditorButton({ ctx, editorNavigation, editor, workspaceId, compact, t }) {
  const [opening, setOpening] = useState(false)
  const label = opening ? t('opening') : t('openInEditor', { editor: editor.name })
  async function openEditor() {
    setOpening(true)
    try { await editorNavigation.open(workspaceId) }
    catch {
      if (editorNavigation.open) ctx.contextMenus.notify(t('openInEditorFailed', { editor: editor.name }))
    } finally { setOpening(false) }
  }
  return h('button', {
    type: 'button', disabled: opening, onClick: openEditor, 'aria-busy': opening,
    ...compact ? { className: 'ddw-card-editor', title: label, 'aria-label': label } : { 'data-ddw-environment-editor': true },
  }, h(Icon, { name: compact ? 'editor' : 'folder', size: compact ? 16 : 13 }), !compact && label)
}

export function followWorkspaceInEditor(ctx, t, editorNavigation, editorPreference) {
  // 仅本机页面联动编辑器。
  if (!ctx.connection.isLoopback) {
    editorPreference.reset()
    return
  }
  const sessions = ctx.sessions.list
  const workspaces = ctx.workspaces.list
  const layout = ctx.layout.panelInfo
  const lifetime = new AbortController()
  const isMac = navigator.platform.startsWith('Mac')

  async function editorRequest(body, signal) {
    const response = await fetch(editorRoute, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal,
    })
    if (!response.ok) throw new Error(`Editor request failed: HTTP ${response.status}`)
    return response.json()
  }

  // macOS 统一从 Host 编辑器注册表探测已安装编辑器与联动能力；非 macOS 回退到 DSH 原生打开列表。
  const installed = isMac
    ? editorRequest({ action: 'capabilities' }, lifetime.signal)
      .then(data => (Array.isArray(data?.editors) ? data.editors : [])
        .map(item => ({ id: item.id, name: item.name || item.id, canFollow: item.canFollow === true })))
      .catch(() => [])
    : fetch('open-in-app/apps', { signal: lifetime.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => Array.isArray(data?.apps)
        ? data.apps.filter(id => id === 'zed').map(id => ({ id, name: 'Zed', canFollow: false, openViaNative: true }))
        : [], () => [])

  function followMode(workspaceId) {
    try {
      const unified = window.localStorage.getItem(workspaceFollowKey(workspaceId))
      if (unified === '1') return 'on'
      if (unified === '0') return 'off'
      if (unified !== null) return null
      // 保留旧版的显式开关；从未设置过的工作区才继承全局默认值。
      const { available } = editorPreference.getSnapshot()
      let mode = 'inherit'
      for (const { id } of available) {
        const saved = window.localStorage.getItem(followKey(id, workspaceId))
          ?? window.localStorage.getItem(legacyFollowKey(id, workspaceId))
        if (saved === '1') return 'on'
        if (saved === '0') mode = 'off'
      }
      return mode
    } catch { return null }
  }

  function following(mode, defaultOn = globalFollow()) {
    return mode === 'on' || (mode === 'inherit' && defaultOn === true)
  }

  function setFollowing(workspaceId, mode) {
    if (mode !== 'inherit') window.localStorage.setItem(workspaceFollowKey(workspaceId), mode === 'on' ? '1' : '0')
    const { available } = editorPreference.getSnapshot()
    for (const { id } of available) {
      window.localStorage.removeItem(followKey(id, workspaceId))
      window.localStorage.removeItem(legacyFollowKey(id, workspaceId))
    }
    if (mode === 'inherit') window.localStorage.removeItem(workspaceFollowKey(workspaceId))
  }

  function selectedEditor() {
    const { available, selected } = editorPreference.getSnapshot()
    return available.find(item => item.id === selected) ?? null
  }

  async function open(editorItem, workspaceId, signal) {
    if (!editorItem.openViaNative) {
      return editorRequest({ action: 'open', editor: editorItem.id, workspaceId }, signal)
    }
    const workspace = workspaces.getSnapshot().items.find(item => item.workspaceId === workspaceId)
    if (!workspace) throw new Error('Workspace no longer registered')
    const response = await fetch('open-in-app/open', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: editorItem.id, path: workspace.path }), signal,
    })
    if (!response.ok) throw new Error(`${editorItem.name} launch failed: HTTP ${response.status}`)
  }

  let removeMenu
  void installed.then(available => {
    if (lifetime.signal.aborted) return
    editorPreference.setAvailable(available)
    if (available.length === 0) return
    removeMenu = ctx.contextMenus.register({
      id: `${panel}-editors`, target: panel, order: 10,
      resolve: ({ workspaceId }) => {
        if (!workspaceId) return []
        const chosen = selectedEditor()
        if (!chosen) return []
        const { id: editor, name, canFollow } = chosen
        const variables = { editor: name }
        const items = [{
          id: `open-in-${editor}`, label: t('openInEditor', variables), separatorBefore: true, icon: { key: `${panel}.editor` },
          failureLabel: t('openInEditorFailed', variables), run: () => open(chosen, workspaceId, lifetime.signal),
        }]
        // 没有命令行或复用窗口能力的编辑器只提供手动打开。
        if (canFollow) {
          const mode = followMode(workspaceId)
          const global = globalFollow()
          const labels = {
            inherit: t(global === null ? 'followUnavailable' : global ? 'inheritFollowOn' : 'inheritFollowOff'),
            on: t('enableEditorFollow'), off: t('disableEditorFollow'),
          }
          items.push({
            id: `${editor}-follow`, label: t('followMenu', { mode: mode ? labels[mode] : t('followUnavailable') }),
            icon: { key: `${panel}.${following(mode, global) ? 'link' : 'unlink'}` }, disabled: mode === null,
            children: Object.entries(labels).map(([id, label]) => ({
              id, label, disabled: id === mode || (id === 'inherit' && global === null),
              icon: id === mode ? { key: `${panel}.check` } : undefined,
              failureLabel: t('editorPreferenceFailed', variables),
              run: () => {
                setFollowing(workspaceId, id)
                ctx.contextMenus.notify(t('followSaved', { mode: label }), true)
              },
            })),
          })
        }
        return items
      },
    })
  })

  let sessionId
  let workspaceId
  let userSwitch = false
  let cardEntry
  let pending
  let scheduled = false
  function reconcile() {
    scheduled = false
    if (lifetime.signal.aborted) return
    const inConversation = layout.getSnapshot().activePanelId === null
    const nextSession = Object.values(sessions.getSnapshot().byId).find(row => (row.retainedBy.mainView ?? 0) > 0)
    const sessionChanged = nextSession?.id !== sessionId
    if (sessionChanged) {
      sessionId = nextSession?.id
      // 恢复上次会话和后台活动只建立基线，不抢焦点。
      userSwitch = inConversation && document.hasFocus() && navigator.userActivation.isActive
    }
    if (!inConversation) userSwitch = false
    // 主动从卡片进入，即使复用同一条会话也要判断是否联动；仅返回原版视图则不用。
    if (cardEntry && Date.now() - cardEntry.at > 2000) cardEntry = undefined
    const enteredWorkspaceId = inConversation && cardEntry && cardEntry.sessionId === sessionId ? cardEntry.workspaceId : undefined
    if (enteredWorkspaceId !== undefined || (inConversation && sessionChanged && cardEntry && cardEntry.sessionId !== sessionId)) {
      cardEntry = undefined
    }
    const nextWorkspaceId = enteredWorkspaceId ?? (nextSession && workspaces.getSnapshot().items
      .find(item => item.sessionIds.includes(nextSession.id))?.workspaceId)
    if (!inConversation || (nextWorkspaceId === undefined ? sessionChanged : nextWorkspaceId !== workspaceId)) pending?.abort()
    if (nextWorkspaceId === undefined) return // 新会话的工作区登记可能稍晚到达。
    const shouldOpen = inConversation && (enteredWorkspaceId !== undefined || (userSwitch && nextWorkspaceId !== workspaceId))
    workspaceId = nextWorkspaceId
    userSwitch = false
    // 可用编辑器列表可能还没解析完；此时继续，由 installed 之后再次判断是否真的联动。
    const pref = editorPreference.getSnapshot()
    const current = pref.available.find(item => item.id === pref.selected)
    if (!shouldOpen || (pref.ready && (!current?.canFollow || !following(followMode(nextWorkspaceId))))) return

    pending?.abort()
    const request = new AbortController()
    pending = request
    void installed.then(async () => {
      if (request.signal.aborted) return
      const chosen = selectedEditor()
      if (chosen?.canFollow && following(followMode(nextWorkspaceId))) {
        await editorRequest({ action: 'follow', workspaceId: nextWorkspaceId, editors: [chosen.id] }, request.signal)
      }
    }).catch(() => {
      if (!request.signal.aborted) ctx.contextMenus.notify(t('editorFollowFailed'))
    }).finally(() => { if (pending === request) pending = undefined })
  }
  function schedule() {
    // 原生导航先保留新主会话，再释放旧主会话；读取本次导航结束后的状态。
    if (scheduled) return
    scheduled = true
    queueMicrotask(reconcile)
  }
  // 挂载时只记住现状，即使插件是在一次点击中启用的。
  const initial = Object.values(sessions.getSnapshot().byId).find(row => (row.retainedBy.mainView ?? 0) > 0)
  sessionId = initial?.id
  reconcile()
  const stops = [sessions.subscribe(schedule), workspaces.subscribe(schedule), layout.subscribe(schedule)]
  editorNavigation.enter = (nextWorkspaceId, nextSessionId) => {
    cardEntry = { workspaceId: nextWorkspaceId, sessionId: nextSessionId, at: Date.now() }
    schedule()
  }
  editorNavigation.cancel = () => { cardEntry = undefined }
  editorNavigation.open = async nextWorkspaceId => {
    const chosen = selectedEditor()
    if (!chosen) throw new Error('No editor selected')
    return open(chosen, nextWorkspaceId, lifetime.signal)
  }
  return () => {
    editorNavigation.enter = null
    editorNavigation.cancel = null
    editorNavigation.open = null
    lifetime.abort()
    pending?.abort()
    removeMenu?.()
    editorPreference.reset()
    for (const stop of stops) stop()
  }
}
