import { createElement as h, useEffect, useMemo, useRef, useState } from 'react'
import { panel } from './constants.js'
import { readStatuses } from './git-status.js'
import { buildBoard, matchingSessions } from './utils.js'
import { Icon } from './icons.js'
import styles from './switcher.css'

const command = `${panel}.switch`
const binding = { code: 'KeyP', modifiers: ['primary', 'shift'] }

function Switcher({ useSessions, useSessionStatus, useWorkspaces, openWorkspace, close, t }) {
  const dialog = useRef(null)
  const input = useRef(null)
  const [term, setTerm] = useState('')
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [repos, setRepos] = useState(null)
  const items = useWorkspaces(state => state.items)
  const archived = useWorkspaces(state => state.archivedSessionIds)
  const summaries = useSessions(state => state.byId)
  const ready = useSessions(state => state.phase === 'ready')
  const statuses = useSessionStatus(state => state)
  const cards = useMemo(() => buildBoard(items, summaries, statuses, archived)
    .sort((a, b) => (b.latest?.updatedAt ?? 0) - (a.latest?.updatedAt ?? 0)), [items, summaries, statuses, archived])
  useEffect(() => {
    const modal = dialog.current
    modal?.showModal()
    input.current?.focus()
    return () => modal?.close()
  }, [])
  // 标题和会话先行，输入关键词后再读分支；每次打开只需一次，不随键入重复读取。
  const query = term.trim().toLowerCase()
  const lookup = query !== '' && repos === null
  useEffect(() => {
    if (!lookup) return
    const request = new AbortController()
    void readStatuses(undefined, request.signal, false).then(rows => {
      if (!request.signal.aborted) setRepos(rows)
    }, () => { if (!request.signal.aborted) setRepos(false) })
    return () => request.abort()
  }, [lookup])
  const matches = []
  const addSession = ({ row, card }) => matches.push({ card, sessionId: row.id, title: row.title,
    description: [card.title, row.state !== 'idle' && t(row.state)].filter(Boolean).join(' · ') })
  if (!query) {
    for (const state of ['waiting', 'failed', 'running', 'unread']) matchingSessions(cards, state).forEach(addSession)
  }
  const byRepository = []
  for (const card of cards) {
    const { workspace } = card
    const repo = query && repos && repos.find(item => item.workspaceId === workspace.workspaceId && !item.unavailable
      && [item.branch, item.name].some(value => value?.toLowerCase().includes(query)))
    if ([card.title, workspace.path].some(value => value.toLowerCase().includes(query))) {
      matches.push({ card, title: card.title, description: workspace.path })
    } else if (repo) byRepository.push({ card, title: card.title, description: [repo.name, repo.branch].filter(Boolean).join(' · ') })
  }
  if (query) matchingSessions(cards, null, query).forEach(addSession)
  matches.push(...byRepository)
  const itemKey = item => `${item.card.key}:${item.sessionId ?? ''}`
  const index = matches.length ? Math.max(0, matches.findIndex(item => itemKey(item) === selected)) : -1
  useEffect(() => {
    dialog.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [index, query])
  async function select(item) {
    if (busy || !ready || !item) return
    setBusy(true)
    setError(false)
    try { await openWorkspace(item.card.workspace.workspaceId, item.sessionId); close() }
    catch { setError(true); setBusy(false) }
  }
  function keydown(event) {
    if (event.nativeEvent.isComposing || busy || !matches.length) return
    if (event.key === 'Enter') void select(matches[index])
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const next = (index + (event.key === 'ArrowUp' ? -1 : 1) + matches.length) % matches.length
      setSelected(itemKey(matches[next]))
    }
    else return
    event.preventDefault()
  }
  return h('dialog', { ref: dialog, className: 'ddw-switch', 'aria-label': t('quickSwitch'), onCancel: close },
    h('style', null, styles),
    h('header', null, h(Icon, { name: 'search' }), h('input', {
      ref: input, role: 'combobox', value: term, autoComplete: 'off', 'aria-label': t('workspaceSearch'), placeholder: t('workspaceSearch'),
      'aria-expanded': true, 'aria-controls': 'ddw-options', 'aria-activedescendant': index >= 0 ? `ddw-choice-${index}` : undefined,
      onChange: event => { setTerm(event.target.value); setSelected(null) }, onKeyDown: keydown,
    }), h('button', { type: 'button', onClick: close, 'aria-label': t('gitClose') }, h(Icon, { name: 'close' }))),
    h('div', { id: 'ddw-options', role: 'listbox', 'aria-busy': busy || !ready },
      matches.map((item, i) => h('div', { key: itemKey(item), role: 'option', id: `ddw-choice-${i}`,
        'aria-selected': i === index, onClick: () => { void select(item) } },
      h(Icon, { name: item.sessionId ? 'list' : 'folder' }), h('span', null, item.title), h('small', null, item.description)))),
    h('footer', { role: 'status' }, error ? t('openFailed') : !ready || busy ? t('syncing') : lookup ? t('gitLoading')
      : query && repos === false ? t('gitUnavailable') : !matches.length ? t('noMatches') : t('switchKeys')))
}

export function registerSwitcher(ctx, openWorkspace, t) {
  const control = { open: null }
  function Overlay(props) {
    const [visible, setVisible] = useState(false)
    useEffect(() => {
      control.open = () => setVisible(true)
      return () => { control.open = null }
    }, [])
    return visible ? h(Switcher, { ...props, openWorkspace, close: () => setVisible(false) }) : null
  }
  ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: command, locale: panel }, Overlay))
  ctx.effect(() => ctx.shortcuts.register({
    id: command, label: () => t('quickSwitch'), aliases: ['Switch workspace or session'],
    defaults: { 'web:macos': binding, 'web:windows': binding, 'desktop:macos': binding, 'desktop:windows': binding, 'desktop:linux': binding },
    regions: ['page', 'editable'], modals: [],
    resolve: ({ modal }) => !modal && control.open && !document.querySelector('.ddw-overlay,dialog[open]')
      ? { status: 'handled', run: control.open } : { status: 'pass' },
  }))
  return control
}
