import { createElement as h, useEffect, useRef, useState } from 'react'

export const stages = ['development', 'testing', 'release', 'done']
const prefsKey = 'dsh-panel.workspaces'
const layoutKey = 'dsh-panel.layout'

function validLink(link) {
  if (!link) return true
  try {
    const url = new URL(link)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
  } catch { return false }
}

function readDetails() {
  const raw = window.localStorage.getItem(prefsKey)
  if (raw === null) return {}
  const items = JSON.parse(raw)
  if (!items || typeof items !== 'object' || Array.isArray(items) || !Object.values(items).every(item =>
    stages.includes(item?.stage) && typeof item.note === 'string' && typeof item.link === 'string'
    && validLink(item.link) && typeof item.archived === 'boolean')) throw new Error('Invalid workspace details')
  return items
}

export function useWorkspaceDetails() {
  const [details, setDetails] = useState(() => {
    try { return readDetails() } catch { return null }
  })
  const [layout, setLayout] = useState(() => {
    try { return window.localStorage.getItem(layoutKey) === 'list' ? 'list' : 'grid' }
    catch { return 'grid' }
  })
  const [layoutError, setLayoutError] = useState(false)
  function changeLayout(value) {
    setLayout(value)
    try { window.localStorage.setItem(layoutKey, value); setLayoutError(false) }
    catch { setLayoutError(true) }
  }
  function save(id, value) {
    const current = readDetails()
    if (!details || JSON.stringify(current[id]) !== JSON.stringify(details[id])) throw new Error('Workspace details changed')
    const next = { ...current, [id]: value }
    window.localStorage.setItem(prefsKey, JSON.stringify(next))
    setDetails(next)
  }
  return { details, layout, layoutError, changeLayout, save }
}

export function WorkspaceDetails({ card, value, onSave, onClose, t, children }) {
  const dialog = useRef(null)
  const [stage, setStage] = useState(value?.stage ?? 'development')
  const [note, setNote] = useState(value?.note ?? '')
  const [link, setLink] = useState(value?.link ?? '')
  const [archived, setArchived] = useState(value?.archived ?? false)
  const [failed, setFailed] = useState(false)
  const valid = validLink(link.trim())
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  function submit(event) {
    event.preventDefault()
    if (!valid) return
    try { onSave(card.workspace.workspaceId, { stage, note: note.trim(), link: link.trim(), archived }) }
    catch { setFailed(true); return }
    onClose()
  }
  return h('dialog', { ref: dialog, className: 'ddw-details', 'aria-labelledby': 'ddw-details-title', onCancel: onClose },
    h('div', { className: 'ddw-section-head' }, h('h2', { id: 'ddw-details-title' }, card.title),
      h('button', { type: 'button', className: 'ddw-control ddw-icon-btn', 'aria-label': t('gitClose'), onClick: onClose }, '×')),
    h('p', { className: 'ddw-meta' }, card.workspace.path),
    h('form', { onSubmit: submit, 'data-ddw-details': true },
      h('div', { className: 'ddw-field-grid' },
        h('label', null, t('workspaceStage'), h('select', { name: 'stage', value: stage, onChange: e => setStage(e.target.value) },
          stages.map(key => h('option', { key, value: key }, t(`stage.${key}`))))),
        h('label', null, t('workspaceLink'), h('input', { type: 'url', name: 'link', value: link, placeholder: 'https://',
          'aria-invalid': !valid || undefined, onChange: e => setLink(e.target.value) }),
        !valid && h('span', { className: 'ddw-error' }, t('invalidLink')))),
      h('label', null, t('workspaceNote'), h('textarea', { name: 'note', rows: 3, value: note, onChange: e => setNote(e.target.value) })),
      h('label', null, h('input', { type: 'checkbox', name: 'archive', checked: archived, onChange: e => setArchived(e.target.checked) }), t('stage.archived')),
      h('span', { className: 'ddw-meta' }, t('archiveHint')),
      failed && h('p', { role: 'alert', className: 'ddw-error' }, t('detailsSaveError')),
      h('div', { className: 'ddw-actions' }, h('button', { type: 'submit', disabled: !valid, className: 'ddw-control ddw-primary' }, t('saveDetails')),
        valid && link.trim() && h('a', { href: link.trim(), target: '_blank', rel: 'noopener noreferrer' }, t('openLink')))),
    children)
}
