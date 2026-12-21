import { createElement as h, Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { creationRoute } from './constants.js'
import { Icon } from './icons.js'
import { runtimeRequest } from './runtime-panel.js'
import pageStyles from './runtime-templates-page.css'

const RESERVED_VARS = new Set(['DSH_PORT'])

const BLANK_SCAFFOLD = {
  id: 'my-runtime',
  name: '自定义运行环境',
  compose: `services:\n  web:\n    image: nginx:alpine\n    ports:\n      - "127.0.0.1:\${DSH_PORT:?required}:80"\n    volumes:\n      - {type: bind, source: "\${APP_DIR:?required}", target: /usr/share/nginx/html, read_only: true, bind: {create_host_path: false}}\n`,
  variables: [{ variable: 'APP_DIR', kind: 'repository', path: '' }],
  entries: [{ name: 'Web', scheme: 'http', hostname: 'localhost', path: '/', service: 'web', containerPort: 80 }],
}

export function extractComposeMeta(composeText) {
  const text = typeof composeText === 'string' ? composeText : ''
  const variables = []
  const seenVars = new Set()
  const services = []
  const seenServices = new Set()
  let inServices = false
  let serviceIndent = null
  for (const rawLine of text.split(/\r?\n/)) {
    const clean = rawLine.replace(/^\s*#.*$/, '')
    if (!clean.trim()) continue
    const unescaped = clean.replace(/\$\$/g, '')
    for (const match of unescaped.matchAll(/\$\{([A-Z_][A-Z0-9_]*)(?:[:?+-][^}]*)?\}/g)) {
      const name = match[1]
      if (RESERVED_VARS.has(name) || seenVars.has(name)) continue
      seenVars.add(name)
      variables.push(name)
    }
    const indent = rawLine.match(/^ */)?.[0].length ?? 0
    if (indent === 0) {
      if (/^services\s*:\s*(?:#.*)?$/.test(rawLine)) {
        inServices = true
        serviceIndent = null
      } else if (/^[A-Za-z0-9_.-]+\s*:/.test(rawLine)) {
        inServices = false
        serviceIndent = null
      }
      continue
    }
    if (inServices) {
      const m = rawLine.match(/^( +)([a-zA-Z0-9][a-zA-Z0-9._-]*)\s*:\s*(?:#.*)?$/)
      if (m) {
        if (serviceIndent === null) serviceIndent = m[1].length
        if (m[1].length === serviceIndent && !seenServices.has(m[2])) {
          seenServices.add(m[2])
          services.push(m[2])
        }
      }
    }
  }
  return { variables, services }
}

function repoShortName(pathValue, variable) {
  const trimmed = String(pathValue ?? '').trim().replace(/\/+$/, '')
  if (trimmed) return trimmed.split('/').pop()
  return variable || '仓库'
}

async function fetchSavedCatalog(signal) {
  try {
    const response = await fetch(creationRoute, {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'catalog-list' }), signal,
    })
    const result = response.ok && await response.json()
    return result?.state === 'ready' && Array.isArray(result.repositories) ? result.repositories : []
  } catch {
    return []
  }
}

function DirectoryPicker({ renderFactorySlot, onPick, onCancel, t }) {
  return renderFactorySlot('directory.browser', { open: true, busy: false, onPicked: onPick, onCancel, onError: onCancel }, {
    fallback: h('div', { className: 'ddw-tpl-alert-soft ddw-tpl-alert-err', role: 'alert' }, t('pickerUnavailable'), ' ',
      h('button', { type: 'button', className: 'ddw-control ddw-control-sm', onClick: onCancel }, t('runtimeCancel'))),
  })
}

function TemplateEditor({
  initial,
  mode,
  copyFromId,
  catalog,
  localHosts,
  editorId,
  renderFactorySlot,
  onSaved,
  onCancel,
  t,
}) {
  const [id, setId] = useState(initial.id ?? '')
  const [name, setName] = useState(initial.name ?? '')
  const [compose, setCompose] = useState(initial.compose ?? '')
  const [variables, setVariables] = useState(() => (initial.variables ?? []).map(item => ({ ...item })))
  const [entries, setEntries] = useState(() => (initial.entries ?? []).map(item => ({
    name: item.name ?? '',
    scheme: item.scheme ?? 'http',
    hostname: item.hostname ?? 'localhost',
    path: item.path ?? '/',
    service: item.service ?? '',
    containerPort: String(item.containerPort ?? 80),
  })))
  const [pickingIndex, setPickingIndex] = useState(null)
  const [busy, setBusy] = useState(null)
  const [checkResult, setCheckResult] = useState(null)
  const [openError, setOpenError] = useState(false)

  const composeMeta = useMemo(() => extractComposeMeta(compose), [compose])
  const mappedNames = useMemo(() => new Set(variables.map(item => item.variable.trim()).filter(Boolean)), [variables])
  const missingVars = useMemo(() => composeMeta.variables.filter(v => !mappedNames.has(v)), [composeMeta.variables, mappedNames])
  const hostSet = useMemo(() => new Set((localHosts ?? ['localhost']).map(item => item.toLowerCase())), [localHosts])
  const [advancedOpen, setAdvancedOpen] = useState(() => Boolean(initial.manifestError) || missingVars.length > 0)

  const repoRows = variables.map((row, index) => ({ row, index })).filter(({ row }) => row.kind !== 'static')
  const staticCount = variables.length - repoRows.length

  function buildDraft() {
    return {
      id: id.trim(),
      name: name.trim(),
      compose,
      variables: variables.map(item => ({
        variable: item.variable.trim(),
        kind: item.kind === 'static' ? 'static' : 'repository',
        path: item.path.trim(),
      })),
      entries: entries.map(item => ({
        ...(item.name.trim() ? { name: item.name.trim() } : {}),
        scheme: item.scheme,
        hostname: item.hostname.trim(),
        path: item.path.trim(),
        service: item.service.trim(),
        containerPort: Number(item.containerPort),
      })),
    }
  }

  function syncMissingVars() {
    setVariables(current => [
      ...current,
      ...missingVars.map(variable => ({ variable, kind: 'repository', path: '' })),
    ])
    setCheckResult(null)
  }

  async function validate() {
    if (busy) return
    setBusy('validate')
    setCheckResult(null)
    try {
      const result = await runtimeRequest({ action: 'template-validate', draft: buildDraft() })
      if (result?.state === 'ready') {
        setCheckResult({ ok: result.valid, errors: result.errors ?? [], warnings: result.warnings ?? [] })
        if (!result.valid) setAdvancedOpen(true)
      } else {
        setCheckResult({ ok: false, errors: result?.errors ?? [result?.message || t('runtimeActionFailed')], warnings: [] })
      }
    } catch {
      setCheckResult({ ok: false, errors: [t('runtimeActionFailed')], warnings: [] })
    } finally {
      setBusy(null)
    }
  }

  async function save(event) {
    event.preventDefault()
    if (busy) return
    setBusy('save')
    setCheckResult(null)
    try {
      const result = await runtimeRequest({
        action: 'template-save',
        mode,
        ...(copyFromId ? { copyFromId } : {}),
        draft: buildDraft(),
      })
      if (result?.state === 'ready' && result.template) {
        onSaved(result.template)
      } else {
        setCheckResult({
          ok: false,
          errors: result?.errors?.length ? result.errors : [result?.message || t('runtimeActionFailed')],
          warnings: result?.warnings ?? [],
        })
        setAdvancedOpen(true)
      }
    } catch {
      setCheckResult({ ok: false, errors: [t('runtimeActionFailed')], warnings: [] })
    } finally {
      setBusy(null)
    }
  }

  async function openDir() {
    setOpenError(false)
    try {
      const result = await runtimeRequest({ action: 'template-open-dir', id: initial.id, editor: editorId })
      if (result?.state !== 'ready') setOpenError(true)
    } catch {
      setOpenError(true)
    }
  }

  const titleKey = mode === 'edit' ? 'runtimeTemplateEditTitle' : copyFromId ? 'runtimeTemplateCopyTitle' : 'runtimeTemplateCreateTitle'
  const boundWorkspaces = initial.boundWorkspaces ?? []

  return h('form', { className: 'ddw-tpl-editor', 'data-ddw-template-editor': true, onSubmit: save },
    h('div', { className: 'ddw-tpl-editor-head' },
      h('h2', null, t(titleKey), mode === 'edit' && h('span', { className: 'ddw-tpl-id-pill' }, initial.id)),
      h('div', { className: 'ddw-actions' },
        mode === 'edit' && editorId && h('button', {
          type: 'button', className: 'ddw-control ddw-control-sm', onClick: () => { void openDir() },
        }, h(Icon, { name: 'editor', size: 13 }), t('runtimeTemplateOpenDir')),
        h('button', {
          type: 'button', className: 'ddw-control ddw-control-sm', disabled: Boolean(busy), 'data-ddw-tpl-validate': true,
          onClick: () => { void validate() },
        }, t(busy === 'validate' ? 'runtimeTemplateValidating' : 'runtimeTemplateValidate')),
        h('button', {
          type: 'submit', className: 'ddw-control ddw-control-sm ddw-primary', disabled: Boolean(busy), 'data-ddw-tpl-save': true,
        }, t(busy === 'save' ? 'runtimeTemplateSaving' : 'runtimeTemplateSave')),
        h('button', { type: 'button', className: 'ddw-control ddw-control-sm', disabled: Boolean(busy), onClick: onCancel }, t('runtimeCancel')))),
    openError && h('p', { className: 'ddw-tpl-alert-soft ddw-tpl-alert-err', role: 'alert' }, t('runtimeTemplateOpenDirFailed')),
    initial.importedFrom && h('p', { className: 'ddw-tpl-alert-soft ddw-tpl-alert-info', role: 'status' },
      t('runtimeTemplateImportedHint', { from: initial.importedFrom, n: initial.convertedPathsCount ?? 0 })),
    copyFromId && h('p', { className: 'ddw-tpl-alert-soft ddw-tpl-alert-info', role: 'status' }, t('runtimeTemplateCopyHint', { source: copyFromId })),
    mode === 'edit' && boundWorkspaces.length > 0 && h('p', { className: 'ddw-tpl-alert-soft ddw-tpl-alert-warn', role: 'status' },
      t('runtimeTemplateBoundNotice', { n: boundWorkspaces.length, names: boundWorkspaces.map(w => w.title).join('、') })),
    initial.manifestError && h('p', { className: 'ddw-tpl-alert-soft ddw-tpl-alert-err', role: 'alert' }, initial.manifestError),
    missingVars.length > 0 && h('div', { className: 'ddw-tpl-missing-bar', role: 'status' },
      h('span', null, t('runtimeTemplateMissingVars', { n: missingVars.length, vars: missingVars.join('、') })),
      h('button', {
        type: 'button', className: 'ddw-control ddw-control-sm', 'data-ddw-tpl-sync-vars': true, onClick: syncMissingVars,
      }, t('runtimeTemplateSyncVars'))),
    checkResult && h('div', {
      role: checkResult.ok ? 'status' : 'alert',
      className: `ddw-tpl-result ${checkResult.ok ? 'ddw-tpl-alert-ok' : 'ddw-tpl-alert-err'}`,
      'data-ddw-tpl-check-result': checkResult.ok ? 'ok' : 'error',
    },
    checkResult.ok && h('strong', null, t('runtimeTemplateValidOk')),
    checkResult.errors?.length > 0 && h('ul', null, checkResult.errors.map((msg, i) => h('li', { key: i }, msg))),
    checkResult.warnings?.length > 0 && h('ul', { className: 'ddw-warn' }, checkResult.warnings.map((msg, i) => h('li', { key: i }, msg)))),

    // ① 模板名称与 ID
    h('div', { className: 'ddw-tpl-section' },
      h('h3', { className: 'ddw-tpl-section-title' }, h('span', { className: 'ddw-tpl-step' }, '1'), t('runtimeTemplateNameLabel')),
      h('div', { className: 'ddw-tpl-grid-2' },
        h('label', null, t('runtimeTemplateNameLabel'),
          h('input', {
            value: name, required: true, 'data-ddw-tpl-name': true,
            onChange: event => { setName(event.target.value); setCheckResult(null) },
          })),
        h('label', null, t('runtimeTemplateIdLabel'),
          h('input', {
            value: id, required: true, disabled: mode === 'edit', spellCheck: false, 'data-ddw-tpl-id': true,
            onChange: event => { setId(event.target.value); setCheckResult(null) },
          })))),

    // ② 关联的 Git 仓库（隐藏晦涩的变量名编辑，只选仓库目录）
    h('div', { className: 'ddw-tpl-section' },
      h('div', { className: 'ddw-section-head' },
        h('h3', { className: 'ddw-tpl-section-title' }, h('span', { className: 'ddw-tpl-step' }, '2'), t('runtimeTemplateReposSimpleTitle')),
        h('span', { className: 'ddw-meta' }, t('repos', { n: repoRows.length }))),
      h('p', { className: 'ddw-meta' }, t('runtimeTemplateReposSimpleHint')),
      repoRows.length === 0
        ? h('p', { className: 'ddw-meta' }, t('runtimeTemplateVarsEmpty'))
        : h('div', { className: 'ddw-tpl-item-list' },
          repoRows.map(({ row, index }) => {
            const hasCatalog = catalog.length > 0
            return h('div', { key: index, className: 'ddw-tpl-simple-repo' },
              h('div', { className: 'ddw-tpl-simple-repo-head' },
                h('strong', null, repoShortName(row.path, row.variable)),
                h('span', { className: 'ddw-tpl-id-pill' }, row.variable || '—')),
              h('div', { className: 'ddw-tpl-var-bottom', 'data-has-catalog': String(hasCatalog) },
                h('label', null, t('runtimeTemplateVarPath'),
                  h('input', {
                    value: row.path, placeholder: 'code/backend/app', spellCheck: false,
                    onChange: event => {
                      const path = event.target.value
                      setVariables(current => current.map((item, i) => i === index ? { ...item, path } : item))
                      setCheckResult(null)
                    },
                  })),
                hasCatalog && h('label', null, t('runtimeTemplatePickCatalog'),
                  h('select', {
                    value: '', 'aria-label': t('runtimeTemplatePickCatalog'),
                    onChange: event => {
                      const chosen = event.target.value
                      if (!chosen) return
                      setVariables(current => current.map((item, i) => i === index ? { ...item, path: chosen } : item))
                      setCheckResult(null)
                    },
                  },
                  h('option', { value: '' }, t('runtimeTemplatePickCatalog')),
                  catalog.map(repo => h('option', { key: repo.path, value: repo.path }, `${repo.name} — ${repo.path}`)))),
                h('button', {
                  type: 'button', className: 'ddw-control', onClick: () => setPickingIndex(index),
                }, h(Icon, { name: 'folder', size: 13 }), t('runtimeTemplatePickDir'))))
          }))),

    // ③ 访问地址（透明展示 /etc/hosts 机制并支持下拉点选）
    h('div', { className: 'ddw-tpl-section' },
      h('div', { className: 'ddw-section-head' },
        h('h3', { className: 'ddw-tpl-section-title' }, h('span', { className: 'ddw-tpl-step' }, '3'), t('runtimeTemplateEntriesSimpleTitle')),
        h('button', {
          type: 'button', className: 'ddw-control ddw-control-sm', 'data-ddw-tpl-add-entry': true,
          onClick: () => setEntries(current => [...current, {
            name: '', scheme: 'http', hostname: 'localhost', path: '/', service: composeMeta.services[0] ?? 'nginx', containerPort: '80',
          }]),
        }, h(Icon, { name: 'plus', size: 13 }), t('runtimeTemplateAddEntry'))),
      h('p', { className: 'ddw-meta' }, t('runtimeTemplateHostsExplain')),
      entries.length === 0
        ? h('p', { className: 'ddw-meta' }, t('runtimeTemplateEntriesEmpty'))
        : h('div', { className: 'ddw-tpl-item-list' },
          entries.map((entry, index) => {
            const hostLower = entry.hostname.trim().toLowerCase()
            const isLocalhost = hostLower === 'localhost'
            const isMapped = hostLower !== '' && hostSet.has(hostLower)
            return h('div', { key: index, className: 'ddw-tpl-simple-entry' },
              h('div', { className: 'ddw-tpl-simple-entry-grid' },
                h('label', null, t('runtimeTemplatePickHost'),
                  h('select', {
                    value: isMapped ? hostLower : '',
                    'data-ddw-tpl-host-select': index,
                    onChange: event => {
                      const host = event.target.value
                      if (!host) return
                      setEntries(current => current.map((item, i) => i === index ? { ...item, hostname: host } : item))
                      setCheckResult(null)
                    },
                  },
                  h('option', { value: '' }, t('runtimeTemplatePickHost')),
                  (localHosts ?? ['localhost']).map(host => h('option', { key: host, value: host }, host)))),
                h('label', null, t('runtimeTemplateEntryHost'),
                  h('input', {
                    value: entry.hostname, placeholder: 'localhost', spellCheck: false,
                    'data-ddw-tpl-host-input': index,
                    onChange: event => {
                      setEntries(current => current.map((item, i) => i === index ? { ...item, hostname: event.target.value } : item))
                      setCheckResult(null)
                    },
                  })),
                h('label', null, t('runtimeTemplateEntryPath'),
                  h('input', {
                    value: entry.path, placeholder: '/', spellCheck: false,
                    onChange: event => setEntries(current => current.map((item, i) => i === index ? { ...item, path: event.target.value } : item)),
                  })),
                h('button', {
                  type: 'button', className: 'ddw-control ddw-icon-btn', 'aria-label': t('runtimeTemplateDelete'),
                  onClick: () => setEntries(current => current.filter((_, i) => i !== index)),
                }, h(Icon, { name: 'close', size: 14 }))),
              hostLower && h('p', {
                className: `ddw-tpl-host-hint ${isLocalhost || isMapped ? 'ddw-tpl-host-hint-ok' : 'ddw-tpl-host-hint-warn'}`,
                'data-ddw-tpl-host-status': isLocalhost || isMapped ? 'ok' : 'missing',
              }, isLocalhost
                ? t('runtimeTemplateHostLocalhostOk')
                : isMapped
                  ? t('runtimeTemplateHostMappedOk')
                  : t('runtimeTemplateHostMissingWarn', { host: hostLower })))
          }))),

    // ④ 高级配置（默认折叠：Compose YAML、静态路径、变量名与服务端口）
    h('details', {
      className: 'ddw-tpl-advanced',
      open: advancedOpen,
      onToggle: event => setAdvancedOpen(event.currentTarget.open),
    },
    h('summary', null,
      h('span', null, t('runtimeTemplateAdvancedSummary')),
      h('span', { className: 'ddw-meta' },
        t('runtimeTemplateAdvancedStats', { services: composeMeta.services.length, statics: staticCount }))),
    h('div', { className: 'ddw-tpl-advanced-body' },
      h('div', { className: 'ddw-tpl-code-shell' },
        h('div', { className: 'ddw-tpl-code-bar' },
          h('span', null, 'compose.yml'),
          h('div', { className: 'ddw-tpl-chips' },
            composeMeta.services.map(svc => h('span', { key: svc, className: 'ddw-tpl-chip' }, svc)))),
        h('textarea', {
          className: 'ddw-tpl-compose', value: compose, required: true, spellCheck: false, 'data-ddw-tpl-compose': true,
          'aria-label': t('runtimeTemplateComposeLabel'),
          onChange: event => { setCompose(event.target.value); setCheckResult(null) },
        })),
      h('p', { className: 'ddw-meta' }, t('runtimeTemplateComposeHint')),
      h('div', { className: 'ddw-section-head' },
        h('h3', { className: 'ddw-tpl-section-title' }, t('runtimeTemplateVarsTitle')),
        h('button', {
          type: 'button', className: 'ddw-control ddw-control-sm', 'data-ddw-tpl-add-var': true,
          onClick: () => setVariables(current => [...current, { variable: '', kind: 'repository', path: '' }]),
        }, h(Icon, { name: 'plus', size: 13 }), t('runtimeTemplateAddVar'))),
      h('div', { className: 'ddw-tpl-item-list' },
        variables.map((row, index) => h('div', { key: index, className: 'ddw-tpl-var-row', 'data-ddw-tpl-var-row': index },
          h('div', { className: 'ddw-tpl-var-top' },
            h('label', null, t('runtimeTemplateVarName'),
              h('input', {
                value: row.variable, placeholder: 'APP_DIR', spellCheck: false,
                onChange: event => {
                  const value = event.target.value
                  setVariables(current => current.map((item, i) => i === index ? { ...item, variable: value } : item))
                  setCheckResult(null)
                },
              })),
            h('label', null, t('runtimeTemplateVarKind'),
              h('select', {
                value: row.kind,
                onChange: event => {
                  const kind = event.target.value
                  setVariables(current => current.map((item, i) => i === index ? { ...item, kind } : item))
                  setCheckResult(null)
                },
              },
              h('option', { value: 'repository' }, t('runtimeTemplateVarKindRepo')),
              h('option', { value: 'static' }, t('runtimeTemplateVarKindStatic')))),
            h('button', {
              type: 'button', className: 'ddw-control ddw-icon-btn', 'aria-label': t('runtimeTemplateDelete'),
              onClick: () => { setVariables(current => current.filter((_, i) => i !== index)); setCheckResult(null) },
            }, h(Icon, { name: 'close', size: 14 }))),
          h('div', { className: 'ddw-tpl-var-bottom', 'data-has-catalog': 'false' },
            h('label', null, t('runtimeTemplateVarPath'),
              h('input', {
                value: row.path, placeholder: 'docker/shared-config', spellCheck: false,
                onChange: event => {
                  const path = event.target.value
                  setVariables(current => current.map((item, i) => i === index ? { ...item, path } : item))
                  setCheckResult(null)
                },
              })),
            h('button', {
              type: 'button', className: 'ddw-control', onClick: () => setPickingIndex(index),
            }, h(Icon, { name: 'folder', size: 13 }), t('runtimeTemplatePickDir')))))),
      entries.length > 0 && h('div', { className: 'ddw-tpl-item-list' },
        entries.map((entry, index) => h('div', { key: index, className: 'ddw-tpl-entry-row' },
          h('div', { className: 'ddw-tpl-entry-bottom' },
            h('label', null, t('runtimeTemplateEntryScheme'),
              h('select', {
                value: entry.scheme,
                onChange: event => setEntries(current => current.map((item, i) => i === index ? { ...item, scheme: event.target.value } : item)),
              }, h('option', { value: 'http' }, 'http'), h('option', { value: 'https' }, 'https'))),
            h('label', null, t('runtimeTemplateEntryService'),
              composeMeta.services.length > 0
                ? h('select', {
                  value: composeMeta.services.includes(entry.service) ? entry.service : '',
                  onChange: event => setEntries(current => current.map((item, i) => i === index ? { ...item, service: event.target.value } : item)),
                },
                !composeMeta.services.includes(entry.service) && h('option', { value: '' }, entry.service || '—'),
                composeMeta.services.map(svc => h('option', { key: svc, value: svc }, svc)))
                : h('input', {
                  value: entry.service, placeholder: 'nginx', spellCheck: false,
                  onChange: event => setEntries(current => current.map((item, i) => i === index ? { ...item, service: event.target.value } : item)),
                })),
            h('label', null, t('runtimeTemplateEntryPort'),
              h('input', {
                type: 'number', min: 1, max: 65535, value: entry.containerPort,
                onChange: event => setEntries(current => current.map((item, i) => i === index ? { ...item, containerPort: event.target.value } : item)),
              })))))))),

    pickingIndex !== null && h(DirectoryPicker, {
      renderFactorySlot, t,
      onCancel: () => setPickingIndex(null),
      onPick: pickedPath => {
        const idx = pickingIndex
        setPickingIndex(null)
        setVariables(current => current.map((item, i) => i === idx ? { ...item, path: pickedPath } : item))
        setCheckResult(null)
      },
    }))
}

export function RuntimeTemplatesPanel({ renderFactorySlot, editorId, onClose, t }) {
  const [listState, setListState] = useState({ loading: true, templates: [], invalid: [], localHosts: ['localhost'], error: false })
  const [catalog, setCatalog] = useState([])
  const [editing, setEditing] = useState(null)
  const [importing, setImporting] = useState(false)
  const [pickingImport, setPickingImport] = useState(false)
  const [notice, setNotice] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [revision, setRevision] = useState(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    const request = new AbortController()
    setListState(current => ({ ...current, loading: true, error: false }))
    void Promise.all([
      runtimeRequest({ action: 'template-list' }, request.signal),
      fetchSavedCatalog(request.signal),
    ]).then(([res, savedRepos]) => {
      if (request.signal.aborted) return
      setCatalog(savedRepos)
      if (res?.state === 'ready') {
        setListState({
          loading: false,
          templates: res.templates ?? [],
          invalid: res.invalid ?? [],
          localHosts: res.localHosts ?? ['localhost'],
          error: false,
        })
      } else {
        setListState(current => ({ ...current, loading: false, error: true }))
      }
    }, () => {
      if (!request.signal.aborted) setListState(current => ({ ...current, loading: false, error: true }))
    })
    return () => request.abort()
  }, [revision])

  async function openForEdit(id, asCopy = false) {
    setNotice(null)
    setConfirmDeleteId(null)
    setBusyId(id)
    try {
      const result = await runtimeRequest({ action: 'template-read', id })
      if (!mounted.current) return
      if (result?.state === 'ready' && result.template) {
        const tpl = result.template
        setEditing({
          mode: asCopy ? 'create' : 'edit',
          ...(asCopy ? { copyFromId: tpl.id } : {}),
          initial: asCopy ? {
            ...tpl,
            id: `${tpl.id}-copy`,
            name: `${tpl.name}（副本）`,
            boundWorkspaces: [],
          } : tpl,
        })
      } else {
        setNotice({ error: true, text: result?.message || t('runtimeTemplatesLoadError') })
      }
    } catch {
      if (mounted.current) setNotice({ error: true, text: t('runtimeTemplatesLoadError') })
    } finally {
      if (mounted.current) setBusyId(null)
    }
  }

  async function handleImportPath(pickedPath) {
    setPickingImport(false)
    setImporting(true)
    setNotice(null)
    try {
      const result = await runtimeRequest({ action: 'template-import-compose', path: pickedPath })
      if (!mounted.current) return
      if (result?.state === 'ready' && result.draft) {
        setEditing({
          mode: 'create',
          initial: { ...result.draft, boundWorkspaces: [] },
        })
      } else {
        setNotice({ error: true, text: result?.message || t('runtimeActionFailed') })
      }
    } catch {
      if (mounted.current) setNotice({ error: true, text: t('runtimeActionFailed') })
    } finally {
      if (mounted.current) setImporting(false)
    }
  }

  function startBlank() {
    setNotice(null)
    setConfirmDeleteId(null)
    setEditing({
      mode: 'create',
      initial: {
        ...BLANK_SCAFFOLD,
        variables: BLANK_SCAFFOLD.variables.map(item => ({ ...item })),
        entries: BLANK_SCAFFOLD.entries.map(item => ({ ...item })),
        boundWorkspaces: [],
      },
    })
  }

  async function openDir(id) {
    setNotice(null)
    try {
      const result = await runtimeRequest({ action: 'template-open-dir', id, editor: editorId })
      if (result?.state !== 'ready') setNotice({ error: true, text: t('runtimeTemplateOpenDirFailed') })
    } catch {
      setNotice({ error: true, text: t('runtimeTemplateOpenDirFailed') })
    }
  }

  async function removeTemplate(id) {
    setBusyId(id)
    setNotice(null)
    try {
      const result = await runtimeRequest({ action: 'template-delete', id })
      if (!mounted.current) return
      if (result?.state === 'ready') {
        setConfirmDeleteId(null)
        setNotice({ error: false, text: t('runtimeTemplateDeleted', { id }) })
        setRevision(v => v + 1)
      } else {
        setNotice({ error: true, text: result?.message || t('runtimeActionFailed') })
      }
    } catch {
      if (mounted.current) setNotice({ error: true, text: t('runtimeActionFailed') })
    } finally {
      if (mounted.current) setBusyId(null)
    }
  }

  return h('section', { className: 'ddw-tpl-page', 'data-ddw-runtime-templates': true },
    h('style', null, pageStyles),
    h('div', { className: 'ddw-tpl-hero' },
      h('div', { className: 'ddw-tpl-hero-main' },
        h('span', { className: 'ddw-tpl-hero-icon' }, h(Icon, { name: 'board', size: 18 })),
        h('div', { className: 'ddw-tpl-hero-text' },
          h('h2', null, t('runtimeTemplatesTitle'),
            !listState.loading && !listState.error && h('span', { className: 'ddw-section-count' }, listState.templates.length)),
          h('p', { className: 'ddw-meta' }, t('runtimeTemplatesHint')))),
      h('div', { className: 'ddw-actions' },
        !editing && h('button', {
          type: 'button', className: 'ddw-control ddw-primary', disabled: importing,
          'data-ddw-tpl-import': true, onClick: () => setPickingImport(true),
        }, h(Icon, { name: 'folder', size: 14 }), t(importing ? 'runtimeTemplateImporting' : 'runtimeTemplateImportCompose')),
        !editing && h('button', {
          type: 'button', className: 'ddw-control', 'data-ddw-tpl-new-blank': true, onClick: startBlank,
        }, h(Icon, { name: 'plus', size: 14 }), t('runtimeTemplateScaffoldBlank')),
        !editing && h('button', {
          type: 'button', className: 'ddw-control ddw-icon-btn', title: t('refresh'), 'aria-label': t('refresh'),
          onClick: () => setRevision(v => v + 1),
        }, h(Icon, { name: 'refresh', size: 14 })),
        h('button', { type: 'button', className: 'ddw-control', onClick: onClose }, t('runtimeTemplatesBack')))),
    notice && h('p', { className: `ddw-tpl-alert-soft ${notice.error ? 'ddw-tpl-alert-err' : 'ddw-tpl-alert-ok'}`, role: notice.error ? 'alert' : 'status' }, notice.text),
    editing
      ? h(TemplateEditor, {
        initial: editing.initial,
        mode: editing.mode,
        copyFromId: editing.copyFromId,
        catalog,
        localHosts: listState.localHosts,
        editorId,
        renderFactorySlot,
        t,
        onCancel: () => setEditing(null),
        onSaved: saved => {
          setEditing(null)
          setNotice({ error: false, text: t('runtimeTemplateSaved', { name: saved.name }) })
          setRevision(v => v + 1)
        },
      })
      : h(Fragment, null,
        listState.loading && h('div', { role: 'status', className: 'ddw-loading' },
          h('progress', { 'aria-label': t('runtimeTemplatesLoading') }), t('runtimeTemplatesLoading')),
        listState.error && h('p', { className: 'ddw-tpl-alert-soft ddw-tpl-alert-err', role: 'alert' }, t('runtimeTemplatesLoadError')),
        !listState.loading && !listState.error && listState.templates.length === 0 && listState.invalid.length === 0
          && h('div', { className: 'ddw-tpl-empty' }, h(Icon, { name: 'board', size: 22 }), h('span', null, t('runtimeTemplatesEmpty'))),
        h('div', { className: 'ddw-tpl-list' },
          listState.templates.map(item => h('article', { key: item.id, className: 'ddw-tpl-card', 'data-ddw-tpl-card': item.id },
            h('div', { className: 'ddw-tpl-card-head' },
              h('div', { className: 'ddw-tpl-card-title' },
                h('div', { className: 'ddw-tpl-card-name-row' },
                  h('h3', null, item.name),
                  h('span', { className: 'ddw-tpl-id-pill' }, item.id)),
                h('div', { className: 'ddw-tpl-chips' },
                  h('span', { className: `ddw-tpl-badge ${item.health.ok ? 'ddw-tpl-badge-ok' : 'ddw-tpl-badge-warn'}` },
                    h('span', { className: 'ddw-dot' }),
                    t(item.health.ok ? 'runtimeTemplateHealthOk' : 'runtimeTemplateHealthWarn')),
                  item.boundWorkspaces.length > 0 && h('span', { className: 'ddw-tpl-badge ddw-tpl-badge-brand' },
                    t('runtimeTemplateInUse', { n: item.boundWorkspaces.length })))),
              h('div', { className: 'ddw-actions' },
                h('button', {
                  type: 'button', className: 'ddw-control ddw-control-sm', disabled: busyId === item.id,
                  'data-ddw-tpl-edit': item.id, onClick: () => { void openForEdit(item.id, false) },
                }, t('runtimeTemplateEdit')),
                h('button', {
                  type: 'button', className: 'ddw-control ddw-icon-btn', disabled: busyId === item.id,
                  title: t('runtimeTemplateCopy'), 'aria-label': t('runtimeTemplateCopy'),
                  'data-ddw-tpl-copy': item.id, onClick: () => { void openForEdit(item.id, true) },
                }, h(Icon, { name: 'copy', size: 14 })),
                editorId && h('button', {
                  type: 'button', className: 'ddw-control ddw-icon-btn',
                  title: t('runtimeTemplateOpenDir'), 'aria-label': t('runtimeTemplateOpenDir'),
                  onClick: () => { void openDir(item.id) },
                }, h(Icon, { name: 'editor', size: 14 })),
                h('button', {
                  type: 'button', className: 'ddw-control ddw-icon-btn',
                  disabled: busyId === item.id || item.boundWorkspaces.length > 0,
                  title: item.boundWorkspaces.length > 0 ? t('runtimeTemplateInUse', { n: item.boundWorkspaces.length }) : t('runtimeTemplateDelete'),
                  'aria-label': t('runtimeTemplateDelete'),
                  'data-ddw-tpl-delete': item.id,
                  onClick: () => setConfirmDeleteId(item.id),
                }, h(Icon, { name: 'trash', size: 14 })))),
            item.repositories.length > 0 && h('div', { className: 'ddw-tpl-repo-pills' },
              item.repositories.map(repo => h('span', { key: repo.variable, className: 'ddw-tpl-repo-pill', title: `${repo.variable} → ~/${repo.relativePath}` },
                h(Icon, { name: 'branch', size: 12 }), repo.name))),
            item.entries.length > 0 && h('div', { className: 'ddw-tpl-entries' },
              item.entries.map((entry, idx) => h('div', { key: idx, className: 'ddw-tpl-entry-pill' },
                h('span', { className: 'ddw-tpl-entry-url', title: `${entry.scheme}://${entry.hostname}:<port>${entry.path}` },
                  h(Icon, { name: 'external', size: 12 }),
                  `${entry.scheme}://${entry.hostname}:<port>${entry.path}`),
                h('span', {
                  className: `ddw-tpl-badge ${entry.hostMapped !== false ? 'ddw-tpl-badge-ok' : 'ddw-tpl-badge-warn'}`,
                  title: entry.hostMapped === false ? t('runtimeTemplateHostMissingWarn', { host: entry.hostname }) : undefined,
                }, t(entry.hostMapped !== false ? 'runtimeTemplateHostBadgeOk' : 'runtimeTemplateHostBadgeMissing'))))),
            !item.health.ok && h('p', { className: 'ddw-tpl-alert-soft ddw-tpl-alert-warn' },
              [
                item.health.unavailableRepositories.length > 0 && `不可用仓库：${item.health.unavailableRepositories.map(r => r.variable).join('、')}`,
                item.health.missingStaticPaths.length > 0 && `缺失静态路径：${item.health.missingStaticPaths.map(s => s.variable).join('、')}`,
              ].filter(Boolean).join('；')),
            confirmDeleteId === item.id && h('div', { className: 'ddw-tpl-confirm', role: 'alert' },
              h('span', null, t('runtimeTemplateDeleteHint', { id: item.id })),
              h('div', { className: 'ddw-actions' },
                h('button', {
                  type: 'button', className: 'ddw-control ddw-control-sm ddw-tpl-danger', 'data-ddw-tpl-delete-confirm': item.id,
                  disabled: busyId === item.id, onClick: () => { void removeTemplate(item.id) },
                }, t('runtimeTemplateDeleteConfirm')),
                h('button', {
                  type: 'button', className: 'ddw-control ddw-control-sm', onClick: () => setConfirmDeleteId(null),
                }, t('runtimeCancel')))),
            item.attachedFiles.length > 0 && h('div', { className: 'ddw-tpl-card-foot' },
              h('span', null, t('runtimeTemplateAttached', { files: '' }).replace(/[:：]\s*$/, '')),
              h('div', { className: 'ddw-tpl-chips' },
                item.attachedFiles.map(f => h('span', { key: f.name, className: 'ddw-tpl-chip' },
                  f.kind === 'directory' ? `${f.name}/` : f.name))))))),
        listState.invalid.length > 0 && h('div', { className: 'ddw-tpl-alert-soft ddw-tpl-alert-err' },
          h('p', { style: { margin: '0 0 8px' } }, t('runtimeTemplateInvalidSection')),
          h('div', { className: 'ddw-actions' },
            listState.invalid.map(badId => h('button', {
              key: badId, type: 'button', className: 'ddw-control ddw-control-sm',
              onClick: () => { void openForEdit(badId, false) },
            }, `${badId} · ${t('runtimeTemplateEdit')}`))))),
    pickingImport && h(DirectoryPicker, {
      renderFactorySlot, t,
      onCancel: () => setPickingImport(false),
      onPick: pickedPath => { void handleImportPath(pickedPath) },
    }))
}
