import { createElement as h, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { activeStates, panel } from './constants.js'
import { Cleanup } from './cleanup.js'
import { CreateWorkspaceForm, CreationError, createWorkspaceOperation, RepositoryCatalogPanel } from './create-workspace.js'
import { EditorButton, FollowSwitch } from './editor-follow.js'
import { GitPanel } from './git-panel.js'
import { readStoredTarget, useBoardGit } from './git-status.js'
import { Icon } from './icons.js'
import { RuntimeTemplatesPanel } from './runtime-templates-page.js'
import { queueSidebarReveal } from './sidebar.js'
import styles from './styles.css'
import { Badge, buildBoard, matchingSessions, Search, Summary } from './utils.js'
import { stages, useWorkspaceDetails, WorkspaceDetails } from './workspace-details.js'
import { Usage } from './usage.js'

function Card({ card, ready, opening, pinned, onOpen, onFilter, onGit, detail, getTriggerProps, renderFactorySlot, editorButton, t, formatDate, gitStatus, gitError }) {
  const { workspace, latest, counts } = card
  const target = { kind: panel, value: { key: card.key, workspaceId: workspace.workspaceId } }
  const opener = `${panel}:${card.key}`
  const actual = (gitStatus ?? []).filter(item => !item.unavailable)
  const branches = [...new Set(actual.map(item => item.branch).filter(Boolean))]
  const dirty = actual.filter(item => item.dirty).length
  const failed = (gitStatus?.length ?? 0) - actual.length
  const ahead = actual.reduce((sum, item) => sum + (item.ahead || 0), 0)
  const behind = actual.reduce((sum, item) => sum + (item.behind || 0), 0)
  const repoLabel = [actual.length > 0 && t('repos', { n: actual.length }),
    branches.length > 1 ? t('branches', { n: branches.length }) : branches[0]].filter(Boolean).join(' · ')
  const changes = [dirty > 0 && t('dirtyCount', { n: dirty }), ahead > 0 && `↑${ahead}`, behind > 0 && `↓${behind}`].filter(Boolean).join(' · ')
  const failure = gitError ? t('gitUnavailable') : failed > 0 && t('gitFailedCount', { n: failed })
  const subtitle = [repoLabel, changes, failure].filter(Boolean).join(' · ')
  const canOpen = ready && opening === null
  return h('article', { className: 'ddw-card', 'data-pinned': pinned,
    ...getTriggerProps(target, { tabIndex: -1 }, opener),
  },
  h('button', {
    type: 'button', className: 'ddw-card-head', 'data-ddw-card': true, 'data-linked': true,
    'data-workspace-id': workspace.workspaceId,
    'aria-disabled': !canOpen || undefined, title: card.title,
    onClick: () => { if (canOpen) void onOpen(card) },
  },
    h('span', { className: 'ddw-folder' }, h(Icon, { name: pinned ? 'pin' : 'folder' })),
    h('span', { className: 'ddw-card-title ddw-ellipsis' }, card.title)),
  h('div', { className: 'ddw-card-tools', 'data-ddw-tools': workspace.workspaceId }, editorButton,
    renderFactorySlot('contextMenu.button', { target, opener, label: `${t('cardActions')} · ${card.title}`, size: 'sm' })),
  gitStatus?.length || gitError ? h('button', { type: 'button',
    className: 'ddw-inline ddw-card-git ddw-meta', 'aria-haspopup': 'dialog',
    title: `${t('gitAction')} · ${subtitle}`, onClick: () => onGit(workspace.workspaceId),
  }, h(Icon, { name: 'branch', size: 14 }),
  repoLabel && h('span', { className: 'ddw-ellipsis' }, repoLabel),
  changes && h('span', { className: 'ddw-changes' }, changes),
  failure && h('span', { className: 'ddw-error' }, failure))
    : h('span', { className: 'ddw-meta ddw-ellipsis', title: workspace.path }, gitStatus ? workspace.path : t('gitLoading')),
  h('span', { className: 'ddw-card-stats' },
    h(Icon, { name: 'chat', size: 14 }),
    opening === card.key
    ? h('span', { role: 'status' }, t('opening'))
    : ready ? h('span', null, t('sessions', { n: card.rows.length }), h(Summary, {
      counts, t, disabled: !canOpen, onSelect: state => {
        if (counts[state] === 1) void onOpen(card, card.rows.find(row => row.state === state).id)
        else onFilter(state, card.key)
      },
    })) : t('syncing'),
    detail && h('span', { className: 'ddw-git-chip' }, t(`stage.${detail.archived ? 'archived' : detail.stage}`))),
  detail?.note && h('span', { className: 'ddw-note ddw-meta ddw-ellipsis', title: detail.note }, detail.note),
  h('span', { className: 'ddw-latest' }, ready && latest
    ? h('span', { className: 'ddw-ellipsis', title: `${t('latest')}: ${latest.title}` }, latest.title)
    : h('span', null, ready ? t('noSessions') : '\u00a0'),
  ready && latest && h('time', { dateTime: new Date(latest.updatedAt).toISOString() }, formatDate(latest.updatedAt))))
}

function SessionResults({ results, t, formatDate, onOpen, opening }) {
  return h('section', { className: 'ddw-group ddw-results' },
    h('div', { className: 'ddw-section-head' }, h('h2', null, t('sessionResults', { n: results.length }))),
    results.map(({ card, row }) => h('button', {
      key: row.id, type: 'button', className: 'ddw-result', disabled: opening !== null,
      'data-ddw-session-id': row.id, onClick: () => { void onOpen(card, row.id) },
    }, h('span', { className: 'ddw-meta ddw-ellipsis' }, card.title),
    h('span', { className: 'ddw-ellipsis', title: row.title }, row.title),
    row.state !== 'idle' && h(Badge, { state: row.state }, t(row.state)),
    h('time', { dateTime: new Date(row.updatedAt).toISOString() }, formatDate(row.updatedAt)), h(Icon, { name: 'next', size: 14 }))))
}

export function makeOverview(ctx, memory, reveal, cardPins, editorPreference, editorNavigation, cardMenu, openWorkspace, switcher) {
  const creation = createWorkspaceOperation()
  return function Overview({ useSessions, useWorkspaces, useSessionStatus, useContextMenu, renderFactorySlot, t }) {
    const { getTriggerProps } = useContextMenu()
    const pinState = useSyncExternalStore(cardPins.subscribe, cardPins.getSnapshot)
    const editorState = useSyncExternalStore(editorPreference.subscribe, editorPreference.getSnapshot)
    const editor = editorNavigation.open && editorState.available.find(item => item.id === editorState.selected)
    const workspaces = useWorkspaces(state => state.items)
    const workspacePhase = useWorkspaces(state => state.phase)
    const workspaceError = useWorkspaces(state => state.state === 'error')
    const archived = useWorkspaces(state => state.archivedSessionIds)
    const git = useBoardGit(workspaces, workspacePhase === 'ready')
    const preferences = useWorkspaceDetails()
    const [stage, setStage] = useState('all')
    const [detailsId, setDetailsId] = useState(null)
    const summaries = useSessions(state => state.byId)
    const sessionsReady = useSessions(state => state.phase === 'ready')
    const statuses = useSessionStatus(state => state)
    const [query, setQuery] = useState('')
    const [filter, setFilter] = useState({ state: 'all' })
    const [opening, setOpening] = useState(null)
    const [openFailed, setOpenFailed] = useState(false)
    const [screen, setScreen] = useState('board')
    const [gitCardId, setGitCardId] = useState(null)
    const boardRef = useRef(null)
    const searchRef = useRef(null)
    const showCreator = screen === 'create'
    const showCatalog = screen === 'catalog'
    const showRuntimeTemplates = screen === 'runtime-templates'
    const showSubPage = showCatalog || showRuntimeTemplates
    const [copyIntent, setCopyIntent] = useState(null)
    const [creationOpenFailed, setCreationOpenFailed] = useState(false)
    const operation = useSyncExternalStore(creation.subscribe, creation.getSnapshot)
    const origin = useRef(Symbol())
    const createTrigger = useRef(null)
    const catalogTrigger = useRef(null)
    const runtimeTemplatesTrigger = useRef(null)
    const autoOpened = useRef(null)
    const { active: locale } = ctx.locale.getLocale()
    const formatDate = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format, [locale])
    const initialLoading = workspacePhase !== 'ready' && !workspaceError

    function beginCreation(intent, trigger) {
      if (creation.getSnapshot()?.state === 'creating') return
      createTrigger.current = trigger
      creation.clear()
      setOpenFailed(false)
      setCreationOpenFailed(false)
      setCopyIntent(intent)
      setScreen('create')
    }
    useEffect(() => {
      if (screen === 'board' && createTrigger.current) {
        createTrigger.current.focus({ preventScroll: true })
        createTrigger.current = null
      }
    }, [screen])
    function showGit(id) {
      setGitCardId(id)
      void git.refresh(id, true, readStoredTarget(id))
    }
    useEffect(() => {
      if (screen !== 'board') return
      cardMenu.details = setDetailsId
      cardMenu.copy = workspaceId => beginCreation({ workspaceId },
        boardRef.current?.querySelector(`[data-ddw-tools="${CSS.escape(workspaceId)}"] [aria-haspopup="menu"]`))
      cardMenu.git = showGit
      return () => { cardMenu.details = cardMenu.copy = cardMenu.git = null }
    }, [screen])

    useEffect(() => {
      if (operation?.state !== 'ready' || operation.owner !== origin.current) return
      if (operation.targetWarning) ctx.contextMenus.notify(t('templateTargetWarning', { name: operation.name }))
      setScreen('board')
      setQuery('')
      setFilter({ state: 'all' })
      setStage('all')
    }, [operation])

    useEffect(() => {
      if (operation?.state !== 'ready' || operation.owner !== origin.current || operation.metadataWarning || operation.runtimeBindingWarning) return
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

    const board = useMemo(() => buildBoard(workspaces, summaries, statuses, archived),
      [workspaces, summaries, statuses, archived])
    const cards = board.filter(card => {
      const info = preferences.details?.[card.workspace.workspaceId]
      if (stage === 'archived') return info?.archived
      return !info?.archived && (stage === 'all' || (info?.stage ?? 'development') === stage)
    })
    const detailsCard = board.find(card => card.workspace.workspaceId === detailsId)
    useEffect(() => {
      if (detailsId === null) return
      // 菜单项在打开详情时已卸载，原生对话框不能自动把焦点还给卡片。
      return () => {
        const trigger = boardRef.current?.querySelector(`[data-ddw-tools="${CSS.escape(detailsId)}"] [aria-haspopup="menu"]`)
        if (trigger) trigger.focus({ preventScroll: true })
        else searchRef.current?.focus()
      }
    }, [detailsId])
    useEffect(() => {
      cardMenu.hasRepos = id => git.states.get(id)?.rows?.length !== 0
      return () => { cardMenu.hasRepos = null }
    }, [git.states])
    const term = query.trim().toLowerCase()
    const activeFilter = activeStates.includes(filter.state)
    const scoped = filter.key && cards.find(card => card.key === filter.key)
    const dirtyCards = cards.filter(card => git.states.get(card.workspace.workspaceId)?.rows?.some(repo => !repo.unavailable && repo.dirty))
    const aheadCards = cards.filter(card => git.states.get(card.workspace.workspaceId)?.rows?.some(repo => !repo.unavailable && repo.ahead > 0))
    const gitFilterActive = filter.state === 'dirty' || filter.state === 'ahead'
    const unchecked = gitFilterActive ? cards.filter(card => {
      const status = git.states.get(card.workspace.workspaceId)
      return status?.error || status?.rows?.some(repo => repo.unavailable)
    }).length : 0
    const candidates = filter.state === 'dirty' ? dirtyCards : filter.state === 'ahead' ? aheadCards : scoped ? [scoped] : cards
    const filtered = candidates.filter(card => {
      const repos = git.states.get(card.workspace.workspaceId)?.rows ?? []
      return [card.title, card.workspace.path, preferences.details?.[card.workspace.workspaceId]?.note, ...repos.flatMap(repo => [repo.name, repo.branch])]
        .some(value => value?.toLowerCase().includes(term))
    })
    const results = sessionsReady && (activeFilter || term)
      ? matchingSessions(candidates, activeFilter ? filter.state : null, term, activeFilter ? new Set(filtered) : null) : []
    function chooseFilter(state, key) {
      setFilter({ state, key })
      if (key) {
        setQuery('')
        searchRef.current?.scrollIntoView({ block: 'nearest' })
        searchRef.current?.focus()
      }
    }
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
    async function openCard(card, sessionId) {
      setOpenFailed(false)
      setOpening(card.key)
      try {
        await openWorkspace(card.workspace.workspaceId, sessionId)
      } catch {
        setOpenFailed(true)
      } finally {
        setOpening(null)
      }
    }
    const gitCard = gitCardId === null ? undefined : cards.find(item => item.workspace.workspaceId === gitCardId)
    const currentGit = git.states.get(gitCardId)
    const gitPanelNode = gitCard === undefined ? null : h(GitPanel, {
      key: gitCardId, card: gitCard, statuses: currentGit?.rows, loading: currentGit?.loading, statusError: currentGit?.error, t,
      onClose: () => {
        setGitCardId(null)
        boardRef.current?.querySelector(`[data-ddw-card][data-workspace-id="${CSS.escape(gitCardId)}"]`)?.focus()
      },
      onChanged: targetBranch => git.refresh(gitCardId, true, targetBranch || readStoredTarget(gitCardId)),
    })

    return h('main', { ref: boardRef, className: 'ddw-panel', 'data-ddw-board': true },
      h('style', null, styles),
      h('div', { className: 'ddw-content' },
        h('header', { className: 'ddw-header' },
          h('h1', null, t('overview')),
          h('div', { className: 'ddw-actions' },
            !showSubPage && h('button', {
              type: 'button', className: 'ddw-control ddw-primary', 'aria-haspopup': 'dialog',
              disabled: operation?.state === 'creating',
              onClick: event => beginCreation(null, event.currentTarget),
            }, h(Icon, { name: 'plus' }), t('createWorkspace')),
            !showSubPage && h('button', {
              type: 'button', className: 'ddw-control', 'aria-haspopup': 'dialog',
              disabled: operation?.state === 'creating' || workspaces.length === 0,
              title: workspaces.length === 0 ? t('noCopySource') : undefined,
              onClick: event => beginCreation({}, event.currentTarget),
            }, h(Icon, { name: 'copy' }), t('copyAction')),
            !showSubPage && h('button', {
              type: 'button', className: 'ddw-control', ref: catalogTrigger,
              disabled: operation?.state === 'creating', 'aria-expanded': showCatalog,
              onClick: () => setScreen('catalog'),
            }, h(Icon, { name: 'folder' }), t('repositoryCatalog')),
            !showSubPage && h('button', {
              type: 'button', className: 'ddw-control', ref: runtimeTemplatesTrigger,
              'data-ddw-open-runtime-templates': true,
              disabled: operation?.state === 'creating', 'aria-expanded': showRuntimeTemplates,
              onClick: () => setScreen('runtime-templates'),
            }, h(Icon, { name: 'board' }), t('runtimeTemplatesTitle')),
            !showSubPage && h('button', {
              type: 'button', className: 'ddw-control', disabled: git.loading,
              onClick: () => { void git.refresh() },
            }, h(Icon, { name: 'refresh' }), t(git.loading ? 'gitLoading' : 'refresh')),
            !showSubPage && editorState.available.length > 0 && h('label', {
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
            !showSubPage && editor?.canFollow && h(FollowSwitch, { ctx, t }),
            !showSubPage && h('button', {
              type: 'button', className: 'ddw-control',
              onClick: () => { reveal.focused = false; reveal.restoreExpansion?.(); ctx.layout.selectPanel(null) },
            }, h(Icon, { name: 'list' }), t('native')))),
        showCatalog ? h(RepositoryCatalogPanel, {
          renderFactorySlot, language: locale, t,
          onClose: () => { setScreen('board'); catalogTrigger.current?.focus() },
        }) : showRuntimeTemplates ? h(RuntimeTemplatesPanel, {
          renderFactorySlot, editorId: editor?.id, t,
          onClose: () => { setScreen('board'); runtimeTemplatesTrigger.current?.focus() },
        }) : h('div', null,
          !showCreator && operation?.state === 'creating' && h('p', { role: 'status', className: 'ddw-notice' }, t('creatingWorkspace')),
          !showCreator && operation?.state === 'error' && h(CreationError, { error: operation, t, language: locale }),
          operation?.state === 'ready' && h('p', { role: operation.metadataWarning || operation.runtimeBindingWarning || creationOpenFailed || workspaceError ? 'alert' : 'status', className: 'ddw-notice' },
            t(operation.metadataWarning && operation.runtimeBindingWarning ? 'creationMetadataAndRuntimeWarning'
              : operation.metadataWarning ? 'creationMetadataWarning'
                : operation.runtimeBindingWarning ? 'creationRuntimeBindingWarning'
                  : creationOpenFailed || workspaceError ? 'creationOpenFailed'
                    : operation.owner === origin.current ? 'creationRegistered' : 'creationStored', { name: operation.name })),
          workspaceError && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('workspaceError')),
          !preferences.details && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('detailsReadError')),
          preferences.layoutError && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('layoutError')),
          memory.unavailable && h('p', { role: 'status', className: 'ddw-notice' }, t('memoryUnavailable')),
          !pinState.readable && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('pinReadError')),
          editorState.saveError && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('editorSelectError')),
          openFailed && h('p', { role: 'alert', className: 'ddw-notice ddw-error' }, t('openFailed')),
          initialLoading ? h('div', { role: 'status', className: 'ddw-loading' }, h('progress', { 'aria-label': t('loading') }), t('loading'))
            : h('div', null,
              board.length > 0 && h('div', { className: 'ddw-toolbar', ref: searchRef, tabIndex: -1 },
                h('div', { className: 'ddw-actions ddw-board-tools' },
                  h(Search, { value: query, setValue: setQuery, label: t('workspaceSearch') }),
                  h('button', { type: 'button', className: 'ddw-control', onClick: () => switcher.open?.() }, t('quickSwitch')),
                  h('select', { className: 'ddw-control', value: stage, 'aria-label': t('workspaceStage'),
                    onChange: e => { setStage(e.target.value); chooseFilter('all') } },
                  ['all', ...stages, 'archived'].map(key => h('option', { key, value: key }, t(`stage.${key}`)))),
                  h('button', { type: 'button', className: 'ddw-control ddw-icon-btn',
                    'aria-label': t(preferences.layout === 'list' ? 'gridView' : 'listView'),
                    title: t(preferences.layout === 'list' ? 'gridView' : 'listView'),
                    onClick: () => preferences.changeLayout(preferences.layout === 'list' ? 'grid' : 'list'),
                  }, h(Icon, { name: preferences.layout === 'list' ? 'board' : 'list' }))),
                h('div', { className: 'ddw-actions ddw-filters', role: 'group', 'aria-label': t('filterActivity') },
                  ['all', ...activeStates, 'dirty', 'ahead'].map(state => h('button', {
                    key: state, type: 'button', className: 'ddw-control ddw-control-sm ddw-filter',
                    'data-ddw-filter': state, 'aria-pressed': state === filter.state,
                    'data-empty': overviewCounts[state] === 0 || undefined,
                    disabled: (state === 'dirty' || state === 'ahead') ? !git.states.size || git.loading : state !== 'all' && !sessionsReady,
                    onClick: () => chooseFilter(state),
                  }, state === 'all' ? t('workspaces', { n: cards.length })
                    : state === 'dirty' ? t('dirtyFilter', { n: dirtyCards.length })
                      : state === 'ahead' ? t('aheadFilter', { n: aheadCards.length })
                        : h(Badge, { state }, t(`count.${state}`, { n: overviewCounts[state] }))))),
                scoped && h('button', { type: 'button', className: 'ddw-control ddw-control-sm', onClick: () => chooseFilter(filter.state) },
                  scoped.title, h(Icon, { name: 'close', size: 12 }))),
              results.length > 0 && h(SessionResults, { results, t, formatDate, onOpen: openCard, opening }),
              unchecked > 0 && h('p', { className: 'ddw-notice ddw-warn', role: 'status' }, t('gitUnchecked', { n: unchecked })),
              gitFilterActive && git.loading && h('p', { className: 'ddw-notice', role: 'status' }, t('gitLoading')),
              !results.length && (activeFilter || !filtered.length) && !(gitFilterActive && (git.loading || unchecked))
                && h('p', { className: 'ddw-empty' }, t(board.length === 0 ? 'noWorkspaces' : 'noMatches')),
              !activeFilter && sections.filter(section => section.cards.length > 0).map(section => h('section', {
                  key: section.kind, className: 'ddw-group', 'data-ddw-section': section.kind,
                },
                h('div', { className: 'ddw-section-head' }, h('h2', null, section.label,
                  h('span', { className: 'ddw-section-count' }, section.cards.length))),
                h('div', { className: 'ddw-grid', 'data-layout': preferences.layout }, ...section.cards.map(card => h(Card, {
                  key: card.key, card, ready: sessionsReady, opening, t, formatDate,
                  detail: preferences.details?.[card.workspace.workspaceId], renderFactorySlot,
                  editorButton: editor && h(EditorButton, { ctx, editorNavigation, editor, workspaceId: card.workspace.workspaceId, compact: true, t }),
                  pinned: section.kind === 'pinned', onOpen: openCard, getTriggerProps,
                  onFilter: chooseFilter, onGit: showGit, gitError: git.states.get(card.workspace.workspaceId)?.error,
                  gitStatus: git.states.get(card.workspace.workspaceId)?.rows,
                })))))))), gitPanelNode,
      showCreator && h(CreateWorkspaceForm, {
        renderFactorySlot, language: locale, t, operation, sources: workspaces, copyIntent,
        onCancel: () => setScreen('board'),
        onCreate: body => { void creation.run(body, origin.current) },
      }),
      detailsCard && h(WorkspaceDetails, { key: detailsId, card: detailsCard, value: preferences.details?.[detailsId],
        onSave: preferences.save, onClose: () => setDetailsId(null), t },
      sessionsReady ? h(Usage, { card: detailsCard, summaries, t }) : t('syncing'),
      sessionsReady && h(Cleanup, { card: detailsCard, t })))
  }
}
