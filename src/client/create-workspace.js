import { createElement as h, Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { creationRoute } from './constants.js'
import createStyles from './create-workspace.css'
import { dictionaries } from './i18n.js'
import { Icon } from './icons.js'
import { MountList, runtimeRequest, validPortInput } from './runtime-panel.js'
import { inspectTemplate, readTemplates, rememberTarget, templateFromForm, validTargetBranch, writeTemplates } from './templates.js'
import { Search } from './utils.js'

async function creationRequest(body, signal) {
  const response = await fetch(creationRoute, {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal,
  })
  if (response.status === 401 || response.status === 403) return { state: 'error', code: 'forbidden' }
  return response.json()
}

export function createWorkspaceOperation() {
  let snapshot = null
  const listeners = new Set()
  const set = value => {
    snapshot = value
    for (const listener of listeners) listener()
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    clear() { if (snapshot?.state !== 'creating') set(null) },
    async run({ targetBranch, ...body }, owner) {
      if (snapshot?.state === 'creating') return
      const detail = { name: body.name, owner, action: 'create' }
      set({ ...detail, state: 'creating' })
      try { set({ ...rememberTarget(await creationRequest(body), targetBranch), ...detail }) }
      catch { set({ ...detail, state: 'error', code: 'unknown' }) }
    },
  }
}

export function CreationError({ error, t, language, elementRef }) {
  const key = `creation.${error.code}`
  const message = error.code === 'forbidden' ? t('creatorNotAllowed')
    : error.code === 'duplicate' ? t('duplicateRepository')
      : error.code === 'picker' ? t('pickerFailed')
        : error.message && language.startsWith('zh') ? error.message
          : Object.hasOwn(dictionaries.en, key) ? dictionaries.en[key]
            : error.action === 'inspect' ? t('repositoryInspectFailed')
              : error.action === 'copy-inspect' ? t('copyFailed')
                : error.action === 'catalog-list' ? t('catalogReadFailed')
                  : error.action === 'catalog-scan' ? t('scanFailed')
                    : error.action?.startsWith('catalog-') ? t('catalogChangeFailed')
                      : t(error.code === 'unknown' ? 'creationUnknown' : 'creationFailed')
  return h('div', {
    ref: elementRef, id: elementRef ? 'ddw-creation-error' : undefined,
    className: 'ddw-creation-error ddw-error', role: 'alert', tabIndex: -1,
  },
  message, error.repository && h('p', null, h('code', null, error.repository)),
  error.residual?.length > 0 && h('div', null, h('p', null, t('creationResidual')),
    h('ul', null, ...error.residual.map((item, index) => h('li', { key: index },
      `${t(`residual.${item.kind}`)}: `, h('code', null, item.path), item.branch && ` (${item.branch})`)))))
}

function RepositoryDirectoryPicker({ renderFactorySlot, onPick, onCancel, onError, t }) {
  return renderFactorySlot('directory.browser', { open: true, busy: false, onPicked: onPick, onCancel, onError }, {
    fallback: h('div', { className: 'ddw-creation-error', role: 'alert' }, t('pickerUnavailable'), ' ',
      h('button', { type: 'button', className: 'ddw-control', onClick: onCancel }, t('cancelCreation'))),
  })
}

function useRepositoryCatalog() {
  const [state, setState] = useState({ repositories: [], busy: 'catalog-list', error: null })
  const pending = useRef(null)
  async function run(action, fields) {
    if (pending.current) return
    const request = new AbortController()
    pending.current = request
    setState(current => ({ ...current, busy: action, error: null }))
    try {
      const result = await creationRequest({ action, ...fields }, request.signal)
      if (request.signal.aborted) return
      if (result.state === 'ready') {
        setState({ repositories: result.repositories, busy: null, error: null })
        return true
      }
      setState(current => ({ ...current, busy: null, error: { ...result, action } }))
    } catch {
      if (!request.signal.aborted) setState(current => ({ ...current, busy: null, error: { code: 'unknown', action } }))
    } finally {
      if (pending.current === request) pending.current = null
    }
  }
  useEffect(() => {
    void run('catalog-list')
    return () => { pending.current?.abort(); pending.current = null }
  }, [])
  return { ...state, run }
}

function SavedRepositoryList({ catalog, selectedPaths, onChoose, onRemove, t, language, autoFocus }) {
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const visible = catalog.repositories.filter(repo => [repo.name, repo.path].some(value => value.toLowerCase().includes(search)))
  return h('div', { className: 'ddw-library' },
    h(Search, { value: query, setValue: setQuery, label: t('catalogSearch'), autoFocus }),
    catalog.busy && h('div', { role: 'status', className: 'ddw-loading' },
      h('progress', { 'aria-label': t(catalog.busy === 'catalog-list' ? 'catalogLoading' : 'catalogSaving') }),
      t(catalog.busy === 'catalog-list' ? 'catalogLoading' : 'catalogSaving')),
    catalog.error && h(CreationError, { error: catalog.error, t, language }),
    !catalog.busy && !catalog.error && visible.length === 0 && h('p', { className: 'ddw-meta' }, t(search ? 'catalogNoMatches' : 'catalogEmpty')),
    visible.length > 0 && h('ul', { className: 'ddw-library-list' }, ...visible.map(repo => {
      const selected = selectedPaths?.includes(repo.path)
      return h('li', { key: repo.path },
        h('span', { className: 'ddw-library-item' }, h('strong', null, repo.name), h('code', { className: 'ddw-meta', title: repo.path }, repo.path)),
        onChoose ? h('button', {
          type: 'button', className: 'ddw-control ddw-control-sm', disabled: selected || Boolean(catalog.busy),
          'aria-label': selected ? undefined : t('catalogSelectNamed', { name: repo.name }), onClick: () => onChoose(repo.path),
        }, h(Icon, { name: selected ? 'check' : 'plus', size: 13 }), t(selected ? 'catalogSelected' : 'catalogSelect'))
          : h('button', {
            type: 'button', className: 'ddw-control', disabled: Boolean(catalog.busy),
            'aria-label': t('catalogRemoveNamed', { name: repo.name }), onClick: () => onRemove(repo.path),
          }, t('catalogRemove')))
    })))
}

function RepositoryScanResults({ result, catalog, onAdd, onBack, t, language }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(new Set())
  const saved = new Set(catalog.repositories.map(repo => repo.path))
  const term = query.trim().toLowerCase()
  const visible = result.repositories.filter(repo => [repo.name, repo.relativePath].some(text => text.toLowerCase().includes(term)))
  const selectable = visible.filter(repo => !saved.has(repo.path))
  const allSelected = selectable.length > 0 && selectable.every(repo => selected.has(repo.path))
  const paths = [...selected].filter(path => !saved.has(path))
  const busy = Boolean(catalog.busy)
  function select(targetPaths, checked) {
    setSelected(current => {
      const next = new Set(current)
      for (const path of targetPaths) {
        if (checked) next.add(path)
        else next.delete(path)
      }
      return next
    })
  }
  return h('div', { className: 'ddw-library' },
    h('p', { className: 'ddw-meta ddw-scan-path' }, h('code', null, result.root)),
    h('p', { role: 'status', className: 'ddw-meta' }, t('scanSummary', { total: result.repositories.length, selected: paths.length })),
    result.skippedDirectories > 0 && h('p', { className: 'ddw-meta' }, t('scanSkippedDirectories', { n: result.skippedDirectories })),
    result.skippedRepositories > 0 && h('p', { className: 'ddw-meta' }, t('scanSkippedRepositories', { n: result.skippedRepositories })),
    result.repositories.length > 0 ? h('div', { className: 'ddw-section-head' },
      h(Search, { value: query, setValue: setQuery, label: t('catalogSearch'), autoFocus: true }),
      selectable.length > 0 && h('button', {
        type: 'button', className: 'ddw-control', disabled: busy,
        onClick: () => select(selectable.map(repo => repo.path), !allSelected),
      }, t(allSelected ? 'scanDeselectAll' : 'scanSelectAll')))
      : h('p', { className: 'ddw-meta' }, t('scanNoRepositories')),
    visible.length === 0 && result.repositories.length > 0 && h('p', { className: 'ddw-meta' }, t('catalogNoMatches')),
    visible.length > 0 && h('ul', { className: 'ddw-library-list' }, visible.map(repo => {
      const alreadySaved = saved.has(repo.path)
      return h('li', { key: repo.path },
        h('label', { className: 'ddw-scan-choice' },
          h('input', {
            type: 'checkbox', checked: alreadySaved || selected.has(repo.path), disabled: alreadySaved || busy,
            onChange: event => select([repo.path], event.target.checked),
          }),
          h('span', { className: 'ddw-library-item' }, h('strong', null, repo.name), h('code', { className: 'ddw-meta' }, repo.relativePath)),
          alreadySaved && h('span', { className: 'ddw-meta' }, t('scanSaved'))))
    })),
    catalog.error && h(CreationError, { error: catalog.error, t, language }),
    busy && h('div', { role: 'status', className: 'ddw-loading' },
      h('progress', { 'aria-label': t('catalogSaving') }), t('catalogSaving')),
    h('div', { className: 'ddw-actions ddw-create-actions' },
      h('button', { type: 'button', className: 'ddw-control', disabled: busy, onClick: onBack }, t('scanBack')),
      h('button', {
        type: 'button', className: 'ddw-control ddw-primary', disabled: busy || paths.length === 0,
        onClick: () => onAdd(paths),
      }, t('scanAddSelected', { n: paths.length }))))
}

export function RepositoryCatalogPanel({ renderFactorySlot, onClose, t, language }) {
  const catalog = useRepositoryCatalog()
  const [picking, setPicking] = useState(false)
  const [pickerError, setPickerError] = useState(false)
  const [scan, setScan] = useState(null)
  const [imported, setImported] = useState(false)
  const pendingScan = useRef(null)
  useEffect(() => () => pendingScan.current?.abort(), [])

  async function scanDirectory(path) {
    setPicking(false)
    setImported(false)
    const request = new AbortController()
    pendingScan.current = request
    setScan({ path, pending: true })
    try {
      const result = await creationRequest({ action: 'catalog-scan', path }, request.signal)
      if (!request.signal.aborted) setScan(result.state === 'ready' ? { result } : { error: { ...result, action: 'catalog-scan' } })
    } catch {
      if (!request.signal.aborted) setScan({ error: { code: 'unknown', action: 'catalog-scan' } })
    } finally {
      if (pendingScan.current === request) pendingScan.current = null
    }
  }
  function closeScan() {
    pendingScan.current?.abort()
    pendingScan.current = null
    setScan(null)
    if (catalog.error?.action === 'catalog-add-many') void catalog.run('catalog-list')
  }
  async function importRepositories(paths) {
    if (await catalog.run('catalog-add-many', { paths })) {
      setScan(null)
      setImported(true)
    }
  }
  return h('section', { className: 'ddw-creator', 'aria-labelledby': 'ddw-catalog-title' },
    h('div', { className: 'ddw-section-head' },
      h('div', null, h('h2', { id: 'ddw-catalog-title' }, t(scan ? 'scanTitle' : 'repositoryCatalog')),
        !scan && h('p', { className: 'ddw-meta' }, t('catalogHint'))),
      h('div', { className: 'ddw-actions' },
        !scan && h('button', { type: 'button', className: 'ddw-control', onClick: onClose }, t('catalogReturn')),
        (!scan || scan.error) && h('button', {
          type: 'button', className: 'ddw-control ddw-primary', 'aria-haspopup': 'dialog',
          disabled: Boolean(catalog.busy) || picking, onClick: () => { setPickerError(false); setPicking(true) },
        }, h(Icon, { name: 'plus' }), t('catalogAdd')))),
    !scan ? h('div', null,
      imported && h('p', { className: 'ddw-meta', role: 'status' }, t('scanAdded')),
      h(SavedRepositoryList, { catalog, onRemove: path => { setImported(false); void catalog.run('catalog-remove', { path }) }, t, language, autoFocus: true }),
      h('p', { className: 'ddw-meta' }, t('catalogStorageHint')))
      : scan.result ? h(RepositoryScanResults, { result: scan.result, catalog, onAdd: importRepositories, onBack: closeScan, t, language })
        : h('div', { className: 'ddw-library' },
          scan.pending ? h('div', null,
            h('p', { className: 'ddw-meta ddw-scan-path' }, h('code', null, scan.path)),
            h('div', { role: 'status', className: 'ddw-loading' }, h('progress', { 'aria-label': t('scanWorking') }), t('scanWorking')))
            : h(CreationError, { error: scan.error, t, language }),
          h('div', { className: 'ddw-actions ddw-create-actions' },
            h('button', { type: 'button', className: 'ddw-control', onClick: closeScan }, t(scan.pending ? 'scanCancel' : 'scanBack')))),
    pickerError && h(CreationError, { error: { code: 'picker' }, t, language }),
    picking && h(RepositoryDirectoryPicker, {
      renderFactorySlot, t,
      onPick: scanDirectory,
      onCancel: () => setPicking(false), onError: () => { setPicking(false); setPickerError(true) },
    }))
}

function CopySource({ sources, selectedCopyId, setSelectedCopyId, titleCounts, prepare, t }) {
  return h('div', { className: 'ddw-field-grid ddw-copy-source' },
    h('label', null, t('copyFromWorkspace'), h('select', {
      name: 'copySource', value: selectedCopyId, disabled: sources.length === 0, onChange: event => setSelectedCopyId(event.target.value),
    }, h('option', { value: '', disabled: true }, t(sources.length ? 'pickCopySource' : 'noCopySource')),
    sources.map(source => h('option', { key: source.workspaceId, value: source.workspaceId },
      titleCounts.get(source.title) > 1 ? `${source.title} — ${source.path}` : source.title)))),
    h('button', {
      type: 'button', className: 'ddw-control', disabled: !sources.some(source => source.workspaceId === selectedCopyId),
      onClick: () => { void prepare({ action: 'copy-inspect', workspaceId: selectedCopyId }) },
    }, t('loadCopySource')))
}

function RepositoryRow({ repo, sharedBranch, invalid, updateRepository, remove, t }) {
  const label = t('removeRepository', { name: repo.name })
  return h('div', { className: 'ddw-repository ddw-field-grid', role: 'group', 'aria-label': repo.name },
    h('div', { className: 'ddw-repo-identity' },
      h('span', { className: 'ddw-folder' }, h(Icon, { name: 'branch' })),
      h('div', null,
        h('strong', null, repo.name),
        h('span', { className: 'ddw-meta', title: repo.path }, repo.path.split(/(?<=[/\\])/).map((part, index) =>
          h(Fragment, { key: index }, index > 0 && h('wbr'), part))))),
    h('label', null, t('baseBranch'), h('select', {
      value: repo.base, 'aria-invalid': !repo.base || undefined, ...invalid(repo, 'base'),
      onChange: event => updateRepository(repo.path, { base: event.target.value, missingBase: undefined }),
    }, !repo.base && h('option', { value: '', disabled: true }, t('templateChooseBase')),
    ...repo.branches.map(branch => h('option', { key: branch, value: branch }, branch)))),
    h('label', null, t('overrideBranch'), h('input', {
      value: repo.branch, onChange: event => updateRepository(repo.path, { branch: event.target.value }),
      placeholder: sharedBranch.trim() || t('useSharedBranch'), spellCheck: false, ...invalid(repo, 'branch'),
    })),
    h('button', { type: 'button', className: 'ddw-control ddw-icon-btn', title: label, 'aria-label': label, onClick: remove },
      h(Icon, { name: 'close', size: 14 })),
    repo.missingBase && h('span', { role: 'alert', className: repo.base ? 'ddw-warn' : 'ddw-error' },
      t(repo.base ? 'templateBaseKept' : 'templateMissingBase', { branch: repo.missingBase })))
}

function TemplatePanel({ repositories, targetBranch, canSave, onApply, t }) {
  const [items, setItems] = useState(() => {
    try { return readTemplates(window.localStorage) }
    catch { return null }
  })
  const [name, setName] = useState('')
  const [selected, setSelected] = useState('')
  const [notice, setNotice] = useState(null)
  if (items === null) return h('div', { role: 'alert', className: 'ddw-error' }, t('templateReadFailed'))
  const choice = items.find(item => item.name === selected)
  const enabled = canSave && Boolean(name.trim())

  function update(remove) {
    const template = remove ? choice : templateFromForm(name, targetBranch, repositories)
    if (!remove && items.some(item => item.name === template.name)) {
      setNotice({ error: true, key: 'templateDuplicate' })
      return
    }
    const next = remove ? items.filter(item => item !== choice) : [...items, template]
    try { writeTemplates(window.localStorage, items, next) }
    catch { setNotice({ error: true, key: 'templateWriteFailed' }); return }
    setItems(next)
    setSelected(remove ? '' : template.name)
    if (!remove) setName('')
    setNotice({ key: remove ? 'templateDeleted' : 'templateSaved', name: template.name })
  }

  return h('details', { className: 'ddw-create-templates' },
    h('summary', null, h(Icon, { name: 'board' }), t('templates'),
      h('span', { className: 'ddw-meta' }, t(items.length ? 'templateReuse' : 'templateSaveHint', { n: items.length })),
      h(Icon, { name: 'chevronDown', size: 14 })),
    h('div', { className: 'ddw-template-body' },
    h('span', { className: 'ddw-meta' }, t('templateHint')),
    items.length > 0 && h('div', { className: 'ddw-field-grid ddw-copy-source' },
      h('label', null, t('templateSelect'), h('select', {
        value: selected, 'data-ddw-template-select': true,
        onChange: event => { setSelected(event.target.value); setNotice(null) },
      }, h('option', { value: '', disabled: true }, t('templateSelect')),
      items.map(item => h('option', { key: item.name, value: item.name }, item.name)))),
      h('div', { className: 'ddw-actions' },
        h('button', {
          type: 'button', className: 'ddw-control', disabled: !choice,
          onClick: async () => {
            setNotice(null)
            if (await onApply(choice)) setNotice({ key: 'templateApplied', name: choice.name })
          },
        }, t('templateApply')),
        h('button', { type: 'button', className: 'ddw-control', disabled: !choice, onClick: () => update(true) }, t('templateDelete')))),
    h('div', { className: 'ddw-field-grid ddw-copy-source' },
      h('label', null, t('templateName'), h('input', {
        value: name, 'data-ddw-template-name': true,
        onChange: event => { setName(event.target.value); setNotice(null) },
        onKeyDown: event => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
          event.preventDefault()
          if (enabled) update(false)
        },
      })),
      h('button', { type: 'button', className: 'ddw-control', disabled: !enabled, onClick: () => update(false) }, t('templateSave'))),
    notice && h('span', { className: notice.error ? 'ddw-error' : 'ddw-meta', role: notice.error ? 'alert' : 'status' },
      t(notice.key, { name: notice.name }))))
}

export function CreateWorkspaceForm({ renderFactorySlot, operation, sources, copyIntent, onCancel, onCreate, t, language }) {
  const copySourceId = copyIntent?.workspaceId
  const choosingSource = Boolean(copyIntent && !copySourceId && sources.length)
  const [name, setName] = useState('')
  const [sharedBranch, setSharedBranch] = useState('')
  const [targetBranch, setTargetBranch] = useState('')
  const [syncRemoteBase, setSyncRemoteBase] = useState(true)
  const [repositories, setRepositories] = useState([])
  const [picking, setPicking] = useState(false)
  const [inspecting, setInspecting] = useState(copySourceId ? 'copy-inspect' : null)
  const [inspectError, setInspectError] = useState(null)
  const [copiedFrom, setCopiedFrom] = useState(null)
  const [selectedCopyId, setSelectedCopyId] = useState(copySourceId ?? '')
  const [libraryOpen, setLibraryOpen] = useState(!copyIntent)
  const [runtimePreview, setRuntimePreview] = useState({ loading: false, data: null, error: false })
  const [runtimeTemplateId, setRuntimeTemplateId] = useState('')
  const [runtimePort, setRuntimePort] = useState('')
  const runtimeUserPicked = useRef(false)
  const runtimePortTouched = useRef(false)
  const catalog = useRepositoryCatalog()
  const pending = useRef(null)
  const dialog = useRef(null)
  const pickerReturn = useRef(null)
  const formRef = useRef(null)
  const errorRef = useRef(null)
  const branchInput = useRef(null)
  const titleCounts = useMemo(() => {
    const counts = new Map()
    for (const { title } of sources) counts.set(title, (counts.get(title) ?? 0) + 1)
    return counts
  }, [sources])
  const busy = operation?.state === 'creating' ? 'create' : inspecting
  const error = inspectError ?? (operation?.state === 'error' ? operation : null)
  const unknownResult = operation?.action === 'create' && operation.code === 'unknown'
  useEffect(() => {
    const modal = dialog.current
    if (!modal || picking) return
    modal.showModal()
    if (!pickerReturn.current) modal.querySelector(choosingSource ? '[name="copySource"]' : '[name="workspaceName"]')?.focus()
    return () => modal.close()
  }, [picking])
  useEffect(() => {
    if (!picking && !busy && pickerReturn.current) {
      pickerReturn.current.focus()
      pickerReturn.current = null
    }
  }, [picking, busy])
  useEffect(() => {
    if (copySourceId) void prepare({ action: 'copy-inspect', workspaceId: copySourceId })
    return () => { pending.current?.abort(); pending.current = null }
  }, [copySourceId])
  useEffect(() => {
    if (!error) return
    const field = formRef.current?.querySelector('[aria-invalid="true"]')
    ;(field ?? errorRef.current)?.focus()
  }, [error])
  useEffect(() => { if (copiedFrom !== null) branchInput.current?.focus() }, [copiedFrom])

  const repoPathKey = JSON.stringify(repositories.map(repo => repo.path))
  useEffect(() => {
    const paths = JSON.parse(repoPathKey)
    if (!paths.length) {
      setRuntimePreview({ loading: false, data: null, error: false })
      setRuntimeTemplateId('')
      if (!runtimePortTouched.current) setRuntimePort('')
      runtimeUserPicked.current = false
      return
    }
    const request = new AbortController()
    setRuntimePreview(current => ({ ...current, loading: true, error: false }))
    void runtimeRequest({ action: 'runtime-preview', repositories: paths }, request.signal).then(result => {
      if (request.signal.aborted) return
      if (result?.state !== 'ready') {
        setRuntimePreview({ loading: false, data: null, error: true })
        setRuntimeTemplateId('')
        return
      }
      setRuntimePreview({ loading: false, data: result, error: false })
      setRuntimeTemplateId(current => {
        if (runtimeUserPicked.current && (current === '' || result.candidates.some(item => item.id === current))) {
          return current
        }
        return result.recommendedId ?? ''
      })
      if (!runtimePortTouched.current && result.suggestedPort) {
        setRuntimePort(String(result.suggestedPort))
      }
    }, () => {
      if (!request.signal.aborted) {
        setRuntimePreview({ loading: false, data: null, error: true })
        setRuntimeTemplateId('')
      }
    })
    return () => request.abort()
  }, [repoPathKey])

  const branchFor = repo => repo.branch.trim() || sharedBranch.trim()
  const target = targetBranch.trim()
  const invalidTarget = Boolean(target) && !validTargetBranch(target)
  const selectedRuntimeCandidate = runtimePreview.data?.candidates?.find(item => item.id === runtimeTemplateId) ?? null
  const invalidRuntimePort = Boolean(runtimeTemplateId) && !validPortInput(runtimePort)
  const canSave = !invalidTarget && repositories.length > 0 && repositories.every(repo => repo.base)
  const ready = canSave && !invalidRuntimePort && name.trim() !== '' && repositories.every(repo => branchFor(repo))
  const updateRepository = (path, changes) => setRepositories(current => current.map(repo =>
    repo.path === path ? { ...repo, ...changes } : repo))
  const invalid = (repo, field) => error?.repository === repo.path && error?.field === field
    ? { 'aria-invalid': true, 'aria-describedby': 'ddw-creation-error' } : {}
  const readyRepository = repo => ({ ...repo, base: repo.suggestedBase, branch: '' })
  async function prepare(body) {
    setPicking(false)
    if (pending.current) return
    const request = new AbortController()
    pending.current = request
    setInspectError(null)
    setInspecting(body.action)
    try {
      const result = body.action === 'template'
        ? await inspectTemplate(body.template, repositories, creationRequest, request.signal)
        : await creationRequest(body, request.signal)
      if (request.signal.aborted) return
      if (result.state !== 'ready') setInspectError({ action: body.action, ...result })
      else if (body.action === 'template') {
        setRepositories(result.repositories)
        setTargetBranch(current => current.trim() ? current : body.template.targetBranch)
        setLibraryOpen(false)
        return true
      } else if (body.action === 'copy-inspect') {
        setName(current => current.trim() ? current : t('copyName', { name: result.title }))
        setRepositories(result.repositories.map(readyRepository))
        setCopiedFrom(result.title)
        setLibraryOpen(false)
      } else if (repositories.some(repo => repo.path === result.repository.path)) setInspectError({ code: 'duplicate' })
      else setRepositories(current => [...current, readyRepository(result.repository)])
    } catch {
      if (!request.signal.aborted) setInspectError({ action: body.action, code: 'unknown' })
    } finally {
      if (pending.current === request) pending.current = null
      if (!request.signal.aborted) setInspecting(null)
    }
  }
  const submit = event => {
    event.preventDefault()
    if (!ready || busy || picking || unknownResult) return
    setInspectError(null)
    onCreate({
      action: 'create', name: name.trim(), targetBranch: target,
      repositories: repositories.map(repo => ({ path: repo.path, base: repo.base, branch: branchFor(repo) })),
      ...(syncRemoteBase ? { syncRemoteBase: true } : {}),
      ...(runtimeTemplateId ? { runtime: { templateId: runtimeTemplateId, port: Number(runtimePort) } } : {}),
    })
  }
  const busyLabel = busy === 'create' ? (syncRemoteBase ? 'creatingWorkspaceSync' : 'creatingWorkspace') : busy === 'copy-inspect' ? 'copyLoading' : 'inspectingRepository'
  const hint = !name.trim() ? 'needName' : !repositories.length ? 'needRepo' : invalidTarget ? 'templateInvalidTarget'
    : invalidRuntimePort ? 'runtimePortInvalid' : !canSave ? 'templateChooseBase' : !ready ? 'needBranch' : 'creationReady'
  function close(event) {
    event.preventDefault()
    if (busy !== 'create' && !picking) onCancel()
  }
  return h(Fragment, null,
    h('dialog', { ref: dialog, className: 'ddw-create-dialog', id: 'ddw-creator', 'aria-labelledby': 'ddw-creator-title', onCancel: close },
    h('style', null, createStyles),
    h('header', null,
      h('span', { className: 'ddw-folder' }, h(Icon, { name: copyIntent ? 'copy' : 'folder', size: 20 })),
      h('div', null, h('h2', { id: 'ddw-creator-title' }, t(copyIntent ? 'copyWorkspace' : 'createWorkspace')),
        h('p', { className: 'ddw-meta' }, t('creationScope'))),
      !unknownResult && h('button', { type: 'button', className: 'ddw-control ddw-icon-btn', disabled: busy === 'create',
        'aria-label': t('gitClose'), onClick: close }, h(Icon, { name: 'close' }))),
    h('form', { ref: formRef, onSubmit: submit, 'aria-busy': Boolean(busy) },
      h('div', { className: 'ddw-create-body' },
      h('fieldset', { className: 'ddw-create-fields', disabled: Boolean(busy) },
        repositories.length === 0 && choosingSource && h(CopySource, {
          sources, selectedCopyId, setSelectedCopyId, titleCounts, prepare, t,
        }),
        h('div', { className: 'ddw-field-grid ddw-identity' },
          h('label', null, t('workspaceName'), h('input', {
            name: 'workspaceName', value: name, onChange: event => setName(event.target.value), placeholder: t('workspaceNameExample'), required: true,
          })),
          h('label', null, t('sharedBranch'), h('input', {
            ref: branchInput, value: sharedBranch, onChange: event => setSharedBranch(event.target.value), placeholder: t('sharedBranchExample'), spellCheck: false,
          })),
          h('label', null, t('gitTarget'), h('input', {
            value: targetBranch, placeholder: 'test', spellCheck: false, 'data-ddw-template-target': true,
            'aria-invalid': invalidTarget || undefined, onChange: event => setTargetBranch(event.target.value),
          }), invalidTarget && h('span', { className: 'ddw-error', role: 'alert' }, t('templateInvalidTarget')))),
        h('section', { className: 'ddw-source-section' },
          h('div', { className: 'ddw-section-head' },
            h('h3', null, repositories.length ? t('localRepositories') : t('selectRepositories'),
              repositories.length > 0 && h('span', { className: 'ddw-section-count' }, repositories.length)),
            h('div', { className: 'ddw-actions' },
              h('button', { type: 'button', className: 'ddw-control ddw-control-sm', 'aria-expanded': libraryOpen,
                'aria-controls': 'ddw-library-choices', onClick: () => setLibraryOpen(!libraryOpen) },
              h(Icon, { name: 'list', size: 14 }), t('savedRepositories'), h(Icon, { name: 'chevronDown', size: 12 })),
              h('button', {
                type: 'button', className: 'ddw-control ddw-control-sm', 'aria-haspopup': 'dialog',
                onClick: event => {
                  // DSH 的目录选择层不在本对话框内，交还顶层以免它被原生模态层遮住。
                  pickerReturn.current = event.currentTarget
                  dialog.current.close()
                  setPicking(true)
                },
              }, h(Icon, { name: 'folder', size: 14 }), t('chooseOtherRepository')))),
          copiedFrom !== null && h('p', { className: 'ddw-meta', role: 'status' }, t('copyLoaded', { name: copiedFrom })),
          repositories.length > 0 && h('div', { className: 'ddw-selected-repos' }, repositories.map(repo => h(RepositoryRow, {
            key: repo.path, repo, t, sharedBranch, invalid, updateRepository,
            remove: () => {
              if (repositories.length === 1) { setCopiedFrom(null); setLibraryOpen(true) }
              setRepositories(current => current.filter(item => item.path !== repo.path))
            },
          }))),
          repositories.length > 0 && h('label', { className: 'ddw-sync-remote-base' },
            h('input', {
              type: 'checkbox', checked: syncRemoteBase, 'data-ddw-sync-remote-base': true,
              onChange: event => setSyncRemoteBase(event.target.checked),
            }),
            h('span', null,
              h('strong', null, t('syncRemoteBaseLabel')),
              h('span', { className: 'ddw-meta' }, t('syncRemoteBaseHint')))),
          !libraryOpen && !repositories.length && !busy && h('p', { className: 'ddw-meta' }, t('chooseRepositories')),
          h('div', { id: 'ddw-library-choices', hidden: !libraryOpen,
            onKeyDown: event => { if (event.key === 'Enter' && event.target.type === 'search') event.preventDefault() } },
            h(SavedRepositoryList, {
              catalog, t, language, selectedPaths: repositories.map(repo => repo.path),
              onChoose: path => { void prepare({ action: 'inspect', path }) },
            })),
          !choosingSource && !repositories.length && !busy && h('details', { className: 'ddw-copy-choice' },
            h('summary', null, h(Icon, { name: 'copy', size: 14 }), t('copyFromWorkspace'), h(Icon, { name: 'chevronDown', size: 12 })),
            h(CopySource, { sources, selectedCopyId, setSelectedCopyId, titleCounts, prepare, t }))),
        repositories.length > 0 && h('section', { className: 'ddw-runtime-preview', 'data-ddw-runtime-preview': true },
          h('div', { className: 'ddw-section-head' },
            h('h3', null, t('runtimeSection')),
            runtimePreview.loading && h('span', { role: 'status', className: 'ddw-meta' }, t('runtimePreviewLoading'))),
          runtimePreview.error && h('p', { className: 'ddw-meta', role: 'status' }, t('runtimePreviewFailed')),
          runtimePreview.data && h('div', { className: 'ddw-runtime-preview-body' },
            runtimePreview.data.status === 'none'
              ? h('p', { className: 'ddw-meta', role: 'status' }, t('runtimeNoMatch'))
              : h(Fragment, null,
                runtimePreview.data.status === 'ambiguous' && !runtimeTemplateId
                  && h('p', { className: 'ddw-warn', role: 'status' }, t('runtimeAmbiguous')),
                h('div', { className: 'ddw-field-grid ddw-runtime-fields' },
                  h('label', null, t('runtimeTemplateLabel'),
                    h('select', {
                      value: runtimeTemplateId, 'data-ddw-create-runtime-template': true,
                      onChange: event => {
                        runtimeUserPicked.current = true
                        setRuntimeTemplateId(event.target.value)
                      },
                    },
                    h('option', { value: '' }, t('runtimeUnboundOption')),
                    runtimePreview.data.candidates.map(item => h('option', { key: item.id, value: item.id },
                      `${item.name} (${t(item.isMinimal ? 'runtimeRecommendedTag' : 'runtimeSupersetTag')})`)))),
                  runtimeTemplateId && h('label', null, t('runtimePortLabel'),
                    h('input', {
                      type: 'number', min: 1024, max: 65535, value: runtimePort,
                      'data-ddw-create-runtime-port': true,
                      'aria-invalid': invalidRuntimePort || undefined,
                      onChange: event => {
                        runtimePortTouched.current = true
                        setRuntimePort(event.target.value)
                      },
                    }))),
                runtimeTemplateId && h('p', { className: 'ddw-meta' }, t('runtimePortHint')),
                invalidRuntimePort && h('p', { className: 'ddw-error', role: 'alert' }, t('runtimePortInvalid')),
                selectedRuntimeCandidate && !selectedRuntimeCandidate.staticPathsReady
                  && h('p', { className: 'ddw-warn', role: 'status' },
                    t('runtimeStaticMissing', { vars: selectedRuntimeCandidate.missingStaticPaths.map(item => item.variable).join('、') })),
                selectedRuntimeCandidate && h(MountList, { mounts: selectedRuntimeCandidate.mounts, t })),
            runtimePreview.data.unavailable?.length > 0 && h('p', { className: 'ddw-meta' },
              t('runtimeUnavailableTemplates', { names: runtimePreview.data.unavailable.join('、') })))),
        h(TemplatePanel, { repositories, targetBranch, canSave, t, onApply: template => prepare({ action: 'template', template }) }),
        h('p', { className: 'ddw-meta ddw-create-permissions' }, h(Icon, { name: 'info', size: 14 }), t('gitPermissions'))),
      error && h(CreationError, { error, t, language, elementRef: errorRef })),
      h('footer', { className: 'ddw-actions' },
        busy ? h('div', { role: 'status', className: 'ddw-loading' }, h('progress', { 'aria-label': t(busyLabel) }), t(busyLabel))
          : !unknownResult && h('span', { className: 'ddw-meta', role: 'status' }, t(hint, { n: repositories.length })),
        h('button', {
          type: 'button', className: unknownResult ? 'ddw-control ddw-primary' : 'ddw-control',
          disabled: busy === 'create', onClick: onCancel,
        }, t(unknownResult ? 'verifyCreation' : 'cancelCreation')),
        !unknownResult && h('button', {
          type: 'submit', className: 'ddw-control ddw-primary', disabled: !ready || Boolean(busy) || picking,
        }, t('confirmCreation'))))),
    picking && h(RepositoryDirectoryPicker, {
      renderFactorySlot, t,
      onPick: path => { void prepare({ action: 'inspect', path }) }, onCancel: () => setPicking(false),
      onError: () => { setPicking(false); setInspectError({ code: 'picker' }) },
    }))
}
