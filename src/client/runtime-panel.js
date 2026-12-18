import { createElement as h, useEffect, useRef, useState } from 'react'
import { runtimeRoute } from './constants.js'
import { Icon } from './icons.js'

export async function runtimeRequest(body, signal) {
  const response = await fetch(runtimeRoute, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (response.status === 401 || response.status === 403) return { state: 'error', code: 'forbidden' }
  return response.json()
}

export function validPortInput(value) {
  const trimmed = String(value ?? '').trim()
  if (!/^\d+$/.test(trimmed)) return false
  const num = Number(trimmed)
  return Number.isInteger(num) && num >= 1024 && num <= 65535
}

export function MountList({ mounts, t }) {
  if (!mounts?.length) return null
  return h('ul', { className: 'ddw-runtime-mounts', 'aria-label': t('runtimeMountsTitle') },
    mounts.map(item => h('li', { key: item.variable },
      h('span', { className: 'ddw-runtime-mount-name' }, item.name),
      h('span', { className: item.source === 'worktree' ? 'ddw-runtime-tag ddw-runtime-tag-wt' : 'ddw-runtime-tag' },
        t(item.source === 'worktree' ? 'runtimeMountWorktree' : 'runtimeMountBase')))))
}

export function RuntimeSection({ workspaceId, t }) {
  const [view, setView] = useState({ loading: true })
  const [revision, setRevision] = useState(0)
  const [busyAction, setBusyAction] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [bindPanel, setBindPanel] = useState(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    const request = new AbortController()
    void runtimeRequest({ action: 'runtime-status', workspaceId }, request.signal).then(result => {
      if (request.signal.aborted) return
      if (result?.state === 'ready' && result.runtime) setView({ runtime: result.runtime })
      else setView({ error: true })
    }, () => {
      if (!request.signal.aborted) setView({ error: true })
    })
    return () => request.abort()
  }, [workspaceId, revision])

  function refresh() {
    setActionError(null)
    setConfirmRemove(false)
    setView(current => ({ ...current, loading: true }))
    setRevision(value => value + 1)
  }

  async function runAction(action, extra = {}) {
    if (busyAction) return
    setBusyAction(action)
    setActionError(null)
    setConfirmRemove(false)
    try {
      // 写操作不绑定组件卸载 AbortController，允许 Host 独立完成。
      const result = await runtimeRequest({ action, workspaceId, ...extra })
      if (!mounted.current) return
      if (result?.state === 'ready' && result.runtime) {
        setView({ runtime: result.runtime })
        if (action === 'runtime-bind') setBindPanel(null)
      } else {
        setActionError({
          message: result?.message || t('runtimeActionFailed'),
          projectName: result?.projectName,
          detail: result?.detail,
        })
        setRevision(value => value + 1)
      }
    } catch {
      if (mounted.current) setActionError({ message: t('runtimeActionFailed') })
    } finally {
      if (mounted.current) setBusyAction(null)
    }
  }

  async function openBindPanel() {
    setActionError(null)
    setConfirmRemove(false)
    setBindPanel({ loading: true })
    try {
      const result = await runtimeRequest({ action: 'runtime-preview', workspaceId })
      if (!mounted.current) return
      if (result?.state !== 'ready') {
        setBindPanel({ error: result?.message || t('runtimePreviewFailed') })
        return
      }
      const existing = result.currentBinding
      const chosen = existing?.templateId && result.candidates.some(c => c.id === existing.templateId)
        ? existing.templateId
        : (result.recommendedId ?? '')
      const port = existing?.port ?? result.suggestedPort ?? ''
      setBindPanel({
        preview: result,
        templateId: chosen,
        port: port === '' ? '' : String(port),
      })
    } catch {
      if (mounted.current) setBindPanel({ error: t('runtimePreviewFailed') })
    }
  }

  const runtime = view.runtime
  const state = runtime?.state ?? 'unbound'
  const effectiveBusy = busyAction ?? runtime?.busyAction ?? null
  const binding = runtime?.binding
  const isRunning = state === 'running'
  const canStart = Boolean(binding) && state !== 'unavailable' && !isRunning && !effectiveBusy
  const canStop = Boolean(binding) && (isRunning || runtime?.hasContainers) && !effectiveBusy
  const canRemove = Boolean(binding) && (runtime?.hasContainers || isRunning) && !effectiveBusy
  const canRebind = !isRunning && !effectiveBusy
  const primaryEntry = binding?.entries?.[0]
  const workingKey = effectiveBusy === 'runtime-start' || effectiveBusy === 'starting' ? 'runtimeWorkingStart'
    : effectiveBusy === 'runtime-stop' || effectiveBusy === 'stopping' ? 'runtimeWorkingStop'
      : effectiveBusy === 'runtime-remove' || effectiveBusy === 'removing' ? 'runtimeWorkingRemove'
        : effectiveBusy === 'runtime-bind' || effectiveBusy === 'binding' ? 'runtimeWorkingBind' : null

  const activeError = actionError ?? (runtime?.configError ? {
    message: runtime.configError.message,
    projectName: binding?.projectName,
  } : runtime?.lastError ? {
    message: runtime.lastError.message,
    projectName: runtime.lastError.projectName ?? binding?.projectName,
    detail: runtime.lastError.detail,
  } : runtime?.dockerError ? {
    message: runtime.dockerError.message,
    projectName: binding?.projectName,
    detail: runtime.dockerError.detail,
  } : null)

  const selectedBindCandidate = bindPanel?.preview?.candidates?.find(item => item.id === bindPanel.templateId)
  const bindPortInvalid = Boolean(bindPanel?.templateId) && !validPortInput(bindPanel.port)

  return h('div', { className: 'ddw-runtime', 'data-ddw-runtime': state },
    h('div', { className: 'ddw-env-head' },
      view.loading && !runtime
        ? h('span', { role: 'status' }, h('progress', { 'aria-label': t('runtimeLoading') }), t('runtimeLoading'))
        : view.error
          ? h('span', { role: 'alert', className: 'ddw-env-error' }, t('runtimeStatusError'))
          : h('span', { className: 'ddw-runtime-title' },
            h('strong', null, binding ? binding.templateName : t('runtimeSection')),
            h('span', { className: `ddw-runtime-badge ddw-runtime-state-${state}`, 'data-ddw-runtime-state': state },
              t(`runtimeState.${state}`))),
      h('button', {
        type: 'button', disabled: Boolean(view.loading || effectiveBusy),
        title: t('runtimeRefresh'), 'aria-label': t('runtimeRefresh'), onClick: refresh,
      }, h(Icon, { name: 'refresh', size: 13 }))),
    binding && h('div', { className: 'ddw-runtime-meta' },
      h('span', null, t('runtimePortSummary', { port: binding.port })),
      runtime.containers?.length > 0 && h('span', null,
        t('runtimeContainersSummary', { running: runtime.runningCount ?? 0, total: runtime.containers.length })),
      isRunning && runtime.entryReachable !== null && h('span', {
        className: runtime.entryReachable ? 'ddw-runtime-reachable' : 'ddw-env-dirty',
      }, t(runtime.entryReachable ? 'runtimeEntryReachable' : 'runtimeEntryUnreachable'))),
    binding?.portConflicts?.length > 0 && h('p', { className: 'ddw-env-dirty ddw-runtime-note', role: 'status' },
      t('runtimePortConflictWarn', { names: binding.portConflicts.join('、') })),
    workingKey && h('p', { role: 'status', className: 'ddw-runtime-note' }, t(workingKey)),
    activeError && h('div', { role: 'alert', className: 'ddw-runtime-error' },
      h('p', { className: 'ddw-env-error' }, activeError.message),
      activeError.projectName && h('p', { className: 'ddw-runtime-project' },
        t('runtimeProjectLabel', { project: activeError.projectName })),
      activeError.detail && h('pre', { className: 'ddw-runtime-detail' }, activeError.detail)),
    !view.error && h('div', { className: 'ddw-env-actions' },
      binding && h('button', {
        type: 'button', disabled: !canStart, 'data-ddw-runtime-start': true,
        onClick: () => { void runAction('runtime-start') },
      }, h(Icon, { name: 'play', size: 12 }), t('runtimeStart')),
      binding && h('button', {
        type: 'button', disabled: !canStop, 'data-ddw-runtime-stop': true,
        onClick: () => { void runAction('runtime-stop') },
      }, h(Icon, { name: 'stop', size: 12 }), t('runtimeStop')),
      primaryEntry && h('a', {
        className: 'ddw-runtime-link', href: primaryEntry.url, target: '_blank', rel: 'noopener noreferrer',
        'data-ddw-runtime-open': true,
      }, h(Icon, { name: 'external', size: 12 }), t('runtimeOpenSite')),
      !binding && h('button', {
        type: 'button', disabled: Boolean(effectiveBusy), 'data-ddw-runtime-bind-open': true,
        onClick: () => { void openBindPanel() },
      }, h(Icon, { name: 'link', size: 12 }), t('runtimeBindAction')),
      binding && canRebind && h('button', {
        type: 'button', 'data-ddw-runtime-rebind-open': true,
        onClick: () => { void openBindPanel() },
      }, t('runtimeRebindAction')),
      canRemove && !confirmRemove && h('button', {
        type: 'button', 'data-ddw-runtime-remove': true,
        onClick: () => setConfirmRemove(true),
      }, h(Icon, { name: 'trash', size: 12 }), t('runtimeRemoveAction'))),
    confirmRemove && binding && h('div', { className: 'ddw-runtime-confirm', role: 'alert' },
      h('p', null, t('runtimeRemoveHint', { project: binding.projectName })),
      h('div', { className: 'ddw-env-actions' },
        h('button', {
          type: 'button', className: 'ddw-runtime-danger', 'data-ddw-runtime-remove-confirm': true,
          disabled: Boolean(effectiveBusy), onClick: () => { void runAction('runtime-remove') },
        }, t('runtimeRemoveConfirm')),
        h('button', { type: 'button', onClick: () => setConfirmRemove(false) }, t('runtimeCancel')))),
    bindPanel && h('div', { className: 'ddw-runtime-bind-panel', 'data-ddw-runtime-bind-panel': true },
      bindPanel.loading
        ? h('p', { role: 'status' }, t('runtimePreviewLoading'))
        : bindPanel.error
          ? h('p', { role: 'alert', className: 'ddw-env-error' }, bindPanel.error)
          : h('div', { className: 'ddw-runtime-bind-form' },
            bindPanel.preview.status === 'none'
              ? h('p', { className: 'ddw-runtime-note' }, t('runtimeNoMatch'))
              : bindPanel.preview.status === 'ambiguous' && !bindPanel.templateId
                ? h('p', { className: 'ddw-env-dirty ddw-runtime-note' }, t('runtimeAmbiguous'))
                : null,
            h('label', null, t('runtimeTemplateLabel'),
              h('select', {
                value: bindPanel.templateId, 'data-ddw-runtime-template-select': true,
                onChange: event => setBindPanel(current => ({ ...current, templateId: event.target.value })),
              },
              h('option', { value: '' }, t('runtimeUnboundOption')),
              bindPanel.preview.candidates.map(item => h('option', { key: item.id, value: item.id },
                `${item.name} (${t(item.isMinimal ? 'runtimeRecommendedTag' : 'runtimeSupersetTag')})`)))),
            bindPanel.templateId && h('label', null, t('runtimePortLabel'),
              h('input', {
                type: 'number', min: 1024, max: 65535, value: bindPanel.port, 'data-ddw-runtime-port-input': true,
                onChange: event => setBindPanel(current => ({ ...current, port: event.target.value })),
              })),
            bindPortInvalid && h('p', { className: 'ddw-env-error', role: 'alert' }, t('runtimePortInvalid')),
            selectedBindCandidate && !selectedBindCandidate.staticPathsReady && h('p', { className: 'ddw-env-dirty', role: 'status' },
              t('runtimeStaticMissing', { vars: selectedBindCandidate.missingStaticPaths.map(item => item.variable).join('、') })),
            selectedBindCandidate && h(MountList, { mounts: selectedBindCandidate.mounts, t }),
            h('div', { className: 'ddw-env-actions' },
              h('button', {
                type: 'button', 'data-ddw-runtime-bind-save': true,
                disabled: Boolean(effectiveBusy) || bindPortInvalid,
                onClick: () => {
                  void runAction('runtime-bind', {
                    templateId: bindPanel.templateId || null,
                    port: bindPanel.templateId ? Number(bindPanel.port) : undefined,
                  })
                },
              }, t('runtimeSaveBinding')),
              h('button', { type: 'button', onClick: () => setBindPanel(null) }, t('runtimeCancel'))))))
}
