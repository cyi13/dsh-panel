import { createElement as h } from 'react'
import { panel } from './constants.js'
import { followWorkspaceInEditor } from './editor-follow.js'
import { makeEnvironment } from './environment.js'
import { dictionaries } from './i18n.js'
import { Icon } from './icons.js'
import { makeOverview } from './overview.js'
import { makeOpenWorkspace, makeRememberSession, makeWorkspaceSidebar, restoreWorkspaceExpansion } from './sidebar.js'
import { createCardPins, createEditorPreference } from './storage.js'
import { registerSwitcher } from './switcher.js'

export default {
  inject: ['slots', 'layout', 'uiWorkspace', 'locale', 'contextMenus', 'connection', 'sessions', 'workspaces',
    'uiSession.sessionStatus', 'shortcuts'],
  apply(ctx) {
    ctx.effect(() => ctx.locale.register(panel, dictionaries))
    const t = ctx.locale.bind(panel)
    const showNative = () => ctx.layout.selectPanel(null)
    const layout = ctx.layout.panelInfo
    const inOverview = () => layout.getSnapshot().activePanelId === panel
    const query = new URLSearchParams(window.location.search)
    let chooseInitialPanel = window.location.pathname === '/' && !query.has('session') && !query.has('workspace')
    const memory = { unavailable: false }
    const reveal = {
      current: null,
      focused: false,
      savedExpansion: null,
      collapsedDefaults: new Set(),
      restoreExpansion: () => restoreWorkspaceExpansion(ctx, reveal),
    }
    ctx.effect(() => () => reveal.restoreExpansion())
    const cardPins = createCardPins()
    const editorPreference = createEditorPreference()
    const cardMenu = {}
    const editorNavigation = { enter: null }
    const openWorkspace = makeOpenWorkspace(ctx, memory, reveal, editorNavigation)
    const switcher = registerSwitcher(ctx, openWorkspace, t)

    for (const name of ['details', 'pin', 'unpin', 'copy', 'branch', 'editor', 'link', 'unlink', 'check']) {
      ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({ name: 'contextMenu.icon', key: `${panel}.${name}` },
        () => h(Icon, { name })))
    }
    ctx.effect(() => ctx.contextMenus.register({
      id: panel, target: panel, order: 0,
      resolve: ({ key, workspaceId }) => {
        const { keys, readable } = cardPins.getSnapshot()
        const pinned = keys.includes(key)
        const actions = []
        if (workspaceId && cardMenu.details) actions.push({
          id: 'workspace-details', label: t('workspaceDetails'), icon: { key: `${panel}.details` }, run: () => cardMenu.details?.(workspaceId),
        })
        actions.push({
          id: 'pin-card', label: t(pinned ? 'unpin' : 'pin'), icon: { key: `${panel}.${pinned ? 'unpin' : 'pin'}` }, disabled: !readable,
          failureLabel: t('pinSaveError'), run: () => cardPins.set(key, !pinned),
        })
        if (workspaceId && cardMenu.copy) actions.push({
          id: 'copy-workspace', label: t('copyWorkspace'), icon: { key: `${panel}.copy` }, run: () => cardMenu.copy?.(workspaceId),
        })
        if (workspaceId && cardMenu.git && cardMenu.hasRepos(workspaceId)) {
          actions.push({ id: 'git-panel', label: t('gitAction'), icon: { key: `${panel}.branch` }, run: () => cardMenu.git?.(workspaceId) })
        }
        return actions
      },
    }))

    ctx.effect(() => followWorkspaceInEditor(ctx, t, editorNavigation, editorPreference))

    ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
      name: 'sidebar.footer.action', id: `${panel}-reveal`, locale: panel,
    }, makeWorkspaceSidebar(ctx, reveal, openWorkspace, message => ctx.contextMenus.notify(message))))

    ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
      name: 'conversation.session.header.utilities', id: panel,
    }, makeRememberSession(memory)))

    ctx.slots.inject('conversation.session.panel.section', () => ctx.slots.register({
      name: 'conversation.session.panel.section',
      id: `${panel}-environment`,
      order: 50,
      label: () => t('panelSectionTitle'),
      locale: panel,
    }, makeEnvironment(ctx, editorNavigation, editorPreference)))

    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist', id: panel, order: -10, label: () => t('overview'),
    }, ({ size }) => h(Icon, { name: 'board', size })))

    ctx.slots.inject('sidebar.workspaces', () => {
      let restore
      const sync = () => {
        // 只在总览可见时遮住旧树，回原版或打开会话后立即恢复。
        if (inOverview()) {
          if (!restore) {
            reveal.current = null
            reveal.focused = false
            restore = ctx.slots.register({ name: 'sidebar.workspaces', priority: -1 }, () => null)
          }
        } else if (restore) {
          if (!reveal.focused) reveal.restoreExpansion()
          restore()
          restore = undefined
        }
      }
      const unsubscribe = layout.subscribe(sync)
      sync()
      return () => { unsubscribe(); restore?.() }
    })

    const Overview = makeOverview(ctx, memory, reveal, cardPins, editorPreference, editorNavigation, cardMenu, openWorkspace, switcher)
    ctx.slots.inject('main', () => {
      const dispose = ctx.slots.register({ name: 'main', key: panel, locale: panel }, Overview)
      if (chooseInitialPanel) {
        chooseInitialPanel = false
        if (layout.getSnapshot().activePanelId === null) ctx.layout.selectPanel(panel)
      }
      return () => {
        if (inOverview()) showNative()
        dispose()
      }
    })
  },
}
