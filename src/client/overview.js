import { createElement as h, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { activeStates, gitRoute, panel } from './constants.js'
import { CreateWorkspaceForm, CreationError, createWorkspaceOperation, RepositoryCatalogPanel } from './create-workspace.js'
import { GitPanel } from './git-panel.js'
import { Icon } from './icons.js'
import { queueSidebarReveal } from './sidebar.js'
import styles from './styles.css'
import { buildBoard, Search, Summary } from './utils.js'

function Card({ card, ready, opening, pinned, onOpen, getTriggerProps, t, formatDate, gitStatus }) {
  const { workspace, latest, counts } = card
  const actual = (gitStatus ?? []).filter(item => !item.unavailable)
  const branches = [...new Set(actual.map(item => item.branch).filter(Boolean))]
  const dirty = actual.some(item => item.dirty)
  const subtitle = gitStatus && gitStatus.length > 0
    ? [t('repos', { n: gitStatus.length }), branches.length > 1 ? t('branches', { n: branches.length }) : branches[0],
      dirty ? t('gitDirty') : undefined].filter(Boolean).join(' · ')
    : workspace.path
  const canOpen = ready && opening === null
  return h('button', {
    type: 'button', className: 'ddw-card', 'data-ddw-card': true, 'data-linked': true,
    'data-pinned': pinned, 'data-workspace-id': workspace.workspaceId,
    'aria-disabled': !canOpen || undefined, 'aria-haspopup': 'menu',
    onClick: () => { if (canOpen) void onOpen(card) },
    ...getTriggerProps({ kind: panel, value: { key: card.key, workspaceId: workspace.workspaceId } }),
  },
  h('span', { className: 'ddw-card-head' }, h('span', { className: 'ddw-folder' }, h(Icon, { name: 'folder' })),
    h('span', { className: 'ddw-card-title' }, card.title),
    pinned && h('span', { className: 'ddw-pin', title: t('pinnedWorkspaces') }, h(Icon, { name: 'pin', size: 14 })),
    h(Icon, { name: 'next' })),
  h('span', { className: 'ddw-meta ddw-ellipsis', title: subtitle }, subtitle),
  h('span', { className: 'ddw-card-stats' }, opening === card.key
    ? h('span', { role: 'status' }, t('opening'))
    : ready ? h('span', null, t('sessions', { n: card.rows.length }), h(Summary, { counts, t })) : t('syncing')),
  h('span', { className: 'ddw-latest' }, ready && latest
    ? h('span', { className: 'ddw-ellipsis', title: latest.title }, `${t('latest')}: ${latest.title}`)
    : h('span', null, ready ? t('noSessions') : '\u00a0'),
  ready && latest && h('time', { dateTime: new Date(latest.updatedAt).toISOString() }, formatDate(latest.updatedAt))))
}

export function makeOverview(ctx, memory, reveal, cardPins, editorPreference, copyMenu, gitMenu, openWorkspace) {
  const creation = createWorkspaceOperation()
  return function Overview({ useSessions, useWorkspaces, useSessionStatus, useContextMenu, renderFactorySlot, t }) {
    const { getTriggerProps } = useContextMenu()
    const pinState = useSyncExternalStore(cardPins.subscribe, cardPins.getSnapshot)
    const editorState = useSyncExternalStore(editorPreference.subscribe, editorPreference.getSnapshot)
    const workspaces = useWorkspaces(state => state.items)
    const workspacePhase = useWorkspaces(state => state.phase)
    const workspaceError = useWorkspaces(state => state.state === 'error')
    const archived = useWorkspaces(state => state.archivedSessionIds)
    // 只在登记列表变化时重读各工作区的 Git 状态，不随每次会话状态变化读取。
    const workspaceKey = useWorkspaces(state => state.items.map(({ workspaceId }) => workspaceId).join('\0'))
    const summaries = useSessions(state => state.byId)
    const sessionsReady = useSessions(state => state.phase === 'ready')
    const statuses = useSessionStatus(state => state)
    const [refresh, setRefresh] = useState(0)
    const [query, setQuery] = useState('')
    const [opening, setOpening] = useState(null)
    const [openFailed, setOpenFailed] = useState(false)
    const [screen, setScreen] = useState('board')
    const [gitState, setGitState] = useState(null)
    const [gitLoading, setGitLoading] = useState(false)
    const gitReads = useRef(0)
    const [gitCardId, setGitCardId] = useState(null)
    const boardRef = useRef(null)
    const showCreator = screen === 'create'
    const showCatalog = screen === 'catalog'
    const [copyIntent, setCopyIntent] = useState(null)
    const [creationOpenFailed, setCreationOpenFailed] = useState(false)
    const operation = useSyncExternalStore(creation.subscribe, creation.getSnapshot)
    const origin = useRef(Symbol())
    const createTrigger = useRef(null)
    const catalogTrigger = useRef(null)
    const autoOpened = useRef(null)
    const { active: locale } = ctx.locale.getLocale()
    const formatDate = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format, [locale])
    const initialLoading = workspacePhase !== 'ready' && !workspaceError

    function beginCreation(intent = null) {
      if (creation.getSnapshot()?.state === 'creating') return
      creation.clear()
      setOpenFailed(false)
      setCreationOpenFailed(false)
      setCopyIntent(intent)
      setScreen('create')
    }
    useEffect(() => {
      if (screen !== 'board') return
      copyMenu.open = workspaceId => beginCreation({ workspaceId })
      gitMenu.open = workspaceId => setGitCardId(workspaceId)
      return () => { copyMenu.open = null; gitMenu.open = null }
    }, [screen])

    // 实际分支和改动只在总览可见时读取，工作区登记变化或手动刷新时重读。
    useEffect(() => {
      if (workspacePhase !== 'ready') return
      const request = new AbortController()
      setGitLoading(true)
      void (async () => {
        try {
          const response = await fetch(gitRoute, {
            method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
            // 首次使用 Host 缓存；登记变化或手动刷新时要求重新读取。
            body: JSON.stringify({ action: 'status', fresh: gitReads.current > 0 }), signal: request.signal,
          })
          gitReads.current += 1
          const data = response.ok ? await response.json() : { state: 'error' }
          if (!request.signal.aborted) setGitState(data)
        } catch {
          if (!request.signal.aborted) setGitState({ state: 'error' })
        } finally {
          if (!request.signal.aborted) setGitLoading(false)
        }
      })()
      return () => request.abort()
    }, [workspacePhase, workspaceKey, refresh])

    useEffect(() => {
      if (operation?.state !== 'ready' || operation.owner !== origin.current) return
      setScreen('board')
      setQuery('')
    }, [operation])

    useEffect(() => {
      if (operation?.state !== 'ready' || operation.owner !== origin.current) return
      // The Host registry feed and the creation response can arrive in either order.
      const id = operation.workspace.workspaceId
      if (autoOpened.current === id || ctx.layout.panelInfo.getSnapshot().activePanelId !== panel) return
      const workspace = workspaces.find(item => item.workspaceId === id)
      if (!workspace) return
      autoOpened.current = id
      void ctx.uiWorkspace.openWorkspace(id, sessionId => queueSidebarReveal(ctx, reveal, workspace, workspaces, sessionId))
        .then(() => { if (creation.getSnapshot() === operation) creation.clear() },
          () => { if (creation.getSnapshot() === operation) setCreationOpenFailed(true) })
    }, [operation, workspaces])

    const cards = useMemo(() => buildBoard(workspaces, summaries, statuses, archived),
      [workspaces, summaries, statuses, archived])
    const gitByWorkspace = useMemo(() => {
      const map = new Map()
      for (const item of gitState?.state === 'ready' ? gitState.repositories : []) {
        if (!map.has(item.workspaceId)) map.set(item.workspaceId, [])
        map.get(item.workspaceId).push(item)
      }
      return map
    }, [gitState])
    useEffect(() => {
      gitMenu.hasRepos = workspaceId => gitState?.state !== 'ready' || (gitByWorkspace.get(workspaceId)?.length ?? 0) > 0
      return () => { gitMenu.hasRepos = null }
    }, [gitState, gitByWorkspace])
    const term = query.trim().toLowerCase()
    const filtered = cards.filter(card => {
      const repos = gitByWorkspace.get(card.workspace.workspaceId) ?? []
      return [card.title, card.workspace.path, ...repos.flatMap(repo => [repo.name, repo.branch])]
        .some(value => value?.toLowerCase().includes(term))
    })
    const visibleByKey = new Map(filtered.map(card => [card.key, card]))
    const pinnedCards = pinState.keys.flatMap(key => visibleByKey.has(key) ? [visibleByKey.get(key)] : [])
    const pinnedKeys = new Set(pinState.keys)
    const regularCards = filtered.filter(card => !pinnedKeys.has(card.key))
      .sort((a, b) => {
        if (!a.latest) return b.latest ? 1 : 0
        if (!b.latest) return -1
        return b.latest.updatedAt - a.latest.updatedAt
      })
    const sections = [
      { kind: 'pinned', label: t('pinnedWorkspaces'), cards: pinnedCards },
      { kind: 'workspaces', label: t('allWorkspaces'), cards: regularCards },
    ]
    const overviewCounts = { waiting: 0, running: 0, failed: 0, unread: 0 }
    for (const card of cards) {
      for (const state of activeStates) overviewCounts[state] += card.counts[state]
    }
    async function openCard(card) {
      setOpenFailed(false)
      setOpening(card.key)
      try {
        await openWorkspace(card.workspace.workspaceId)
      } catch {
        setOpenFailed(true)
      } finally {
        setOpening(null)
      }
    }
    const gitCard = gitCardId === null ? undefined : cards.find(item => item.workspace.workspaceId === gitCardId)
    const gitPanelNode = gitCard === undefined ? null : h(GitPanel, {
      key: gitCardId, card: gitCard, statuses: gitByWorkspace.get(gitCardId), loading: gitLoading, statusError: gitState?.state === 'error', t,
      onClose: () => {
        setGitCardId(null)
        boardRef.current?.querySelector(`[data-ddw-card][data-workspace-id="${CSS.escape(gitCardId)}"]`)?.focus()
      },
      onChanged: () => setRefresh(value => value + 1),
    })

    return h('main', { ref: boardRef, className: 'ddw-panel', 'data-ddw-board': true },
      h('style', null, styles),
      h('div', { className: 'ddw-content' },
        h('header', { className: 'ddw-header' },
          h('div', { className: 'ddw-heading' },
            h('span', { className: 'ddw-kicker' }, 'DSH WORKBENCH'),
            h('h1', null, t('overview')),
            h('p', { className: 'ddw-meta' }, t('description'))),
          h('div', { className: 'ddw-actions' },
            !showCatalog && h('button', {
              type: 'button', className: 'ddw-control ddw-primary', ref: createTrigger,
              disabled: operation?.state === 'creating',
              'aria-expanded': showCreator, 'aria-controls': showCreator ? 'ddw-creator' : undefined,
              onClick: () => { if (!showCreator) beginCreation() },
            }, h(Icon, { name: 'plus' }), t('createWorkspace')),
            screen === 'board' && h('button', {
              type: 'button', className: 'ddw-control',
              disabled: operation?.state === 'creating' || workspaces.length === 0,
              title: workspaces.length === 0 ? t('noCopySource') : undefined,
              onClick: () => beginCreation({}),
            }, h(Icon, { name: 'copy' }), t('copyAction')),
            !showCreator && h('button', {
              type: 'button', className: 'ddw-control', ref: catalogTrigger,
              disabled: operation?.state === 'creating', 'aria-expanded': showCatalog,
              onClick: () => setScreen('catalog'),
            }, h(Icon, { name: 'folder' }), t('repositoryCatalog')),
            !showCatalog && h('button', {
              type: 'button', className: 'ddw-control', disabled: gitLoading,
              onClick: () => setRefresh(value => value + 1),
            }, h(Icon, { name: 'refresh' }), t('refresh')),
            screen === 'board' && editorState.available.length > 0 && h('label', {
              className: 'ddw-control ddw-editor-select',
              'data-disabled': editorState.available.length <= 1 || undefined,
            },
            h('span', { className: 'ddw-editor-label' }, t('defaultEditor')),
            h('span', { className: 'ddw-editor-field' },
              h('select', {
                'aria-label': t('defaultEditorLabel'),
                value: editorState.selected ?? '',
                disabled: editorState.available.length <= 1,
                onChange: event => editorPreference.select(event.target.value),
              }, ...editorState.available.map(({ id, name }) => h('option', { key: id, value: id }, name))),
              editorState.available.length > 1 && h('span', { className: 'ddw-editor-caret', 'aria-hidden': true },
                h(Icon, { name: 'chevronDown', size: 12 })))),
            !showCatalog && h('button', {
              type: 'button', className: 'ddw-control', disabled: showCreator,
              onClick: () => { reveal.focused = false; reveal.restoreExpansion?.(); ctx.layout.selectPanel(null) },
            }, h(Icon, { name: 'list' }), t('native')))),
        showCatalog ? h(RepositoryCatalogPanel, {
          renderFactorySlot, language: locale, t,
          onClose: () => { setScreen('board'); catalogTrigger.current?.focus() },
        }) : showCreator ? h(CreateWorkspaceForm, {
          renderFactorySlot, language: locale, t, operation, sources: workspaces, copyIntent,
          onCancel: () => { setScreen('board'); createTrigger.current?.focus() },
          onCreate: body => { void creation.run(body, origin.current) },
        }) : h('div', null,
          operation?.state === 'creating' && h('p', { role: 'status', className: 'ddw-notice' }, t('creatingWorkspace')),
          operation?.state === 'error' && h(CreationError, { error: operation, t, language: locale }),
          operation?.state === 'ready' && h('p', { role: creationOpenFailed || workspaceError ? 'alert' : 'status', className: 'ddw-notice' },
            t(creationOpenFailed || workspaceError ? 'creationOpenFailed'
              : operation.owner === origin.current ? 'creationRegistered' : 'creationStored', { name: operation.name })),
          workspaceError && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('workspaceError')),
          memory.unavailable && h('p', { role: 'status', className: 'ddw-notice' }, t('memoryUnavailable')),
          !pinState.readable && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('pinReadError')),
          editorState.saveError && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('editorSelectError')),
          openFailed && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('openFailed')),
          initialLoading ? h('div', { role: 'status', className: 'ddw-loading' }, h('progress', { 'aria-label': t('loading') }), t('loading'))
            : h('div', null,
              cards.length > 0 && h('div', { className: 'ddw-toolbar' }, h(Search, { value: query, setValue: setQuery, label: t('workspaceSearch') }),
                h('div', { className: 'ddw-total' }, t('workspaces', { n: cards.length }), sessionsReady && h(Summary, { counts: overviewCounts, t }))),
              filtered.length === 0 ? h('p', { className: 'ddw-empty' }, t(cards.length === 0 ? 'noWorkspaces' : 'noMatches'))
                : sections.filter(section => section.cards.length > 0).map(section => h('section', {
                  key: section.kind, className: 'ddw-group', 'data-ddw-section': section.kind,
                },
                h('div', { className: 'ddw-section-head' }, h('h2', null, section.label),
                  h('span', { className: 'ddw-meta' }, section.kind === 'workspaces' ? t('cardMenuHint') : t('workspaces', { n: section.cards.length }))),
                h('div', { className: 'ddw-grid' }, ...section.cards.map(card => h(Card, {
                  key: card.key, card, ready: sessionsReady, opening, t, formatDate,
                  pinned: section.kind === 'pinned', onOpen: openCard, getTriggerProps,
                  gitStatus: gitByWorkspace.get(card.workspace.workspaceId),
                })))))))), gitPanelNode)
  }
}
