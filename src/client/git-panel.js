import { createElement as h, useEffect, useRef, useState } from 'react'
import { gitRoute, gitTargetKey } from './constants.js'
import { Delivery } from './delivery.js'
import { GitHistory, useGitHistory } from './git-history.js'
import { Icon } from './icons.js'

const progressType = 'application/x-ndjson'
const incompleteResponse = { state: 'error', code: 'response' }

async function gitRequest(body, onProgress) {
  try {
    const response = await fetch(gitRoute, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: progressType },
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      const error = await response.json()
      return error?.state === 'error' ? error : incompleteResponse
    }
    if (response.headers.get('content-type')?.split(';')[0] !== progressType || !response.body) return incompleteResponse
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let pending = ''
    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) return incompleteResponse
        pending += decoder.decode(value, { stream: true })
        const lines = pending.split('\n')
        pending = lines.pop()
        for (const line of lines) {
          const event = JSON.parse(line)
          if (event?.type === 'progress' && typeof event.step === 'string') onProgress(event)
          else if (event?.type === 'result' && typeof event.data?.state === 'string') return event.data
          else return incompleteResponse
        }
      }
    } finally {
      reader.releaseLock()
    }
  } catch {
    return { state: 'error', code: 'network' }
  }
}

const progressByAction = {
  fetch: 'gitFetching', 'push-preview': 'gitPreflighting', push: 'gitPushing',
  'mr-open-or-create': 'mrWorking', 'merge-preview': 'gitPreflighting', merge: 'mergeRunning',
}

function GitProgressLog({ trace, busy, showRepository = false, t }) {
  const logRef = useRef(null)
  const active = Boolean(busy)
  useEffect(() => {
    const log = logRef.current
    if (!log) return
    log.scrollTop = log.scrollHeight
    if (active) log.scrollIntoView({ block: 'nearest' })
  }, [active, trace.entries.length])
  const title = showRepository ? `${trace.repository} · ${t('gitProgressLog')}` : t('gitProgressLog')
  return h('div', { className: 'ddw-git-log' },
    h('div', { className: 'ddw-git-log-header' },
      h('strong', null, title),
      h('span', { className: 'ddw-git-progress', role: 'status' }, busy
        ? h('progress', { 'aria-label': t('gitBusy') }) : null,
      t(busy ? progressByAction[busy.action] : 'ended'))),
    h('ol', { className: 'ddw-git-log-list', ref: logRef, role: 'log', 'aria-label': title },
      ...trace.entries.map(({ step, params, tone, at }, index) => h('li', {
        key: index, className: tone === 'warn' ? 'ddw-warn' : undefined,
      }, h('time', { dateTime: new Date(at).toISOString() }, new Date(at).toLocaleTimeString([], { hour12: false })),
      h('span', null, t(`gitProgress.${step}`, params))))))
}

function RemoteChoice({ action, remotes, onRequest, onCancel, t }) {
  const [remote, setRemote] = useState('')
  return h('form', {
    className: 'ddw-git-detail ddw-git-detail-actions',
    onSubmit: event => { event.preventDefault(); if (remote) onRequest(action, { remote }) },
  },
  h('label', { className: 'ddw-git-target' }, t('gitChooseRemote'),
    h('select', { value: remote, onChange: event => setRemote(event.target.value) },
      h('option', { value: '', disabled: true }, t('gitSelectRemote')),
      ...remotes.map(name => h('option', { key: name, value: name }, name)))),
  h('button', { type: 'submit', className: 'ddw-control ddw-control-sm', disabled: !remote },
    t(action === 'fetch' ? 'gitFetch' : 'gitPreflightPush')),
  h('button', { type: 'button', className: 'ddw-control ddw-control-sm', onClick: onCancel }, t('gitCancel')))
}

function GitPreview({ action, preview, onRequest, onCancel, title, t }) {
  const { sourceBranch, sourceCommit, targetBranch, remote, token } = preview
  if (action === 'mr-open-or-create') {
    return h('div', { className: 'ddw-git-detail', role: 'group', 'aria-label': t('mrReview') },
      h('strong', { className: 'ddw-warn' }, t('mrReview')),
      h('div', { className: 'ddw-git-preview-refs' }, `${remote}/${preview.remoteSourceBranch} → ${targetBranch}`),
      h('div', null, t('gitProgress.mrRemoteDiffers', { localCommit: sourceCommit.slice(0, 8), remoteCommit: preview.remoteCommit.slice(0, 8) })),
      h('div', { className: 'ddw-git-detail-actions' },
        h('button', { type: 'button', className: 'ddw-control ddw-control-sm', onClick: onCancel }, t('gitCancel')),
        h('button', { type: 'button', className: 'ddw-control ddw-control-sm', onClick: () => onRequest('push-preview') }, t('gitPreflightPush')),
        h('button', { type: 'button', className: 'ddw-control ddw-control-sm ddw-primary',
          onClick: () => onRequest(action, { expectedBranch: sourceBranch, title, token }) }, t('mrUseRemote'))))
  }
  const target = `${remote}/${targetBranch}`
  const isPush = action === 'push-preview'
  const confirmAction = isPush ? 'push' : 'merge'
  const confirmArgs = isPush ? { remote, token } : { targetBranch, remote, token }

  return h('div', { className: 'ddw-git-detail', role: 'group', 'aria-label': t('gitPreflight') },
    h('strong', null, t(isPush ? 'gitPreflightPush' : 'mergePreflight')),
    h('div', { className: 'ddw-git-preview-refs' },
      sourceBranch, ' · ', h('code', { title: sourceCommit }, sourceCommit.slice(0, 8)),
      ' → ', target),
    isPush && h('div', { className: 'ddw-meta' },
      preview.ahead === null ? t('gitPushNoComparison') : t('gitPushAhead', { n: preview.ahead }),
      preview.behind > 0 ? ` · ${t('gitBehind', { n: preview.behind })}` : null),
    isPush && preview.upstreamNew && h('div', null, t('gitSetUpstream', { branch: target })),
    !isPush && h('div', { className: preview.dirty ? 'ddw-warn' : 'ddw-meta' },
      t(preview.dirty ? 'mergeDirtyHint' : 'mergeCommittedHint')),
    h('div', { className: 'ddw-git-detail-actions' },
      h('button', {
        type: 'button', className: 'ddw-control ddw-control-sm ddw-primary',
        onClick: () => onRequest(confirmAction, confirmArgs),
      }, t(isPush ? 'gitPushConfirm' : 'mergeConfirm')),
      h('button', { type: 'button', className: 'ddw-control ddw-control-sm', onClick: onCancel }, t('gitCancel'))))
}

function ActionNotice({ notice, showRepository = false, t }) {
  const { tone, repository, text, mrURL } = notice
  const color = tone === 'error' ? 'ddw-error' : tone === 'warn' ? 'ddw-warn' : 'ddw-meta'
  return h('p', { role: tone === 'error' ? 'alert' : 'status', className: `ddw-git-message ${color}` },
    showRepository ? `${repository}: ` : null, text,
    mrURL && h('button', {
      type: 'button', className: 'ddw-control ddw-control-sm', onClick: () => window.open(mrURL, '_blank', 'noopener'),
    }, t('mrOpen')))
}

export function GitPanel({ card, statuses, loading, statusError, onClose, onChanged, t }) {
  const workspaceId = card.workspace.workspaceId
  const [targetBranch, setTargetBranch] = useState(() => {
    try { return window.localStorage.getItem(gitTargetKey(workspaceId)) || 'test' }
    catch { return 'test' }
  })
  const [busy, setBusy] = useState(null)
  const [trace, setTrace] = useState(null)
  const [notice, setNotice] = useState(null)
  const [requests, setRequests] = useState({})
  const [followUp, setFollowUp] = useState(null)
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  const followUpRef = useRef(null)
  const triggerRef = useRef(null)
  const batchFocus = useRef(false)
  const repositories = statuses ?? []
  const target = targetBranch.trim() || 'test'
  const failed = statusError === true && repositories.length === 0
  const { history, record } = useGitHistory(workspaceId)

  async function request(body, onProgress) {
    const repository = repositories.find(item => item.repositoryId === body.repositoryId)
    const data = await gitRequest(body, onProgress)
    record(body, data, repositoryLabel(repository))
    return data
  }

  function repositoryLabel(repository) {
    return repositories.some(item => item.name === repository.name && item.repositoryId !== repository.repositoryId)
      ? `${repository.name} (${repository.repositoryId})` : repository.name
  }

  function updateTargetBranch(value) {
    setTargetBranch(value)
    if (followUp?.action === 'merge-preview') {
      triggerRef.current = null
      setFollowUp(null)
    }
    try {
      const trimmed = value.trim()
      if (trimmed && trimmed !== 'test') window.localStorage.setItem(gitTargetKey(workspaceId), trimmed)
      else window.localStorage.removeItem(gitTargetKey(workspaceId))
    } catch { /* 忽略无法保存浏览器偏好的情况 */ }
  }

  useEffect(() => {
    if (busy) dialogRef.current?.focus()
    else if (batchFocus.current) {
      batchFocus.current = false
      dialogRef.current?.querySelector('[data-ddw-batch-result]')?.focus()
    }
    else if (followUp) followUpRef.current?.focus()
    else if (triggerRef.current?.isConnected) triggerRef.current.focus()
    else if (!dialogRef.current?.contains(document.activeElement) || document.activeElement === dialogRef.current) closeRef.current?.focus()
  }, [busy, followUp])
  useEffect(() => {
    if (!dialogRef.current?.contains(document.activeElement)) dialogRef.current?.focus()
  }, [loading, statuses])

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      // 关闭并不能撤销已发出的请求。
      if (!busy) {
        if (followUp) setFollowUp(null)
        else onClose()
      }
      return
    }
    if (event.key !== 'Tab') return
    const controls = [...event.currentTarget.querySelectorAll('button:enabled, input:enabled, select:enabled, summary, a[href], textarea:enabled')]
      .filter(element => element.getClientRects().length > 0)
    const first = controls[0]
    const last = controls.at(-1)
    const active = document.activeElement
    if (!first || active === event.currentTarget || (event.shiftKey ? active === first : active === last)) {
      event.preventDefault()
      const next = event.shiftKey ? last : first
      next?.focus()
    }
  }

  async function runAction(repository, action, args = {}, continuation = false) {
    const { repositoryId } = repository
    const label = repositoryLabel(repository)
    if (!continuation) setTrace({ repositoryId, repository: label, entries: [] })
    setBusy({ repositoryId, action })
    setNotice(null)
    setFollowUp(null)
    const data = await request({ action, workspaceId, repositoryId, ...args }, event => {
      const entry = { ...event, at: Date.now() }
      setTrace(current => ({ ...current, entries: [...current.entries, entry] }))
    })
    setBusy(null)
    const show = (tone, text, mrURL) => setNotice({ repositoryId, repository: label, tone, text, mrURL })
    if (data.state === 'choose-remote') {
      setFollowUp({ repositoryId, action, remotes: data.remotes })
      return
    }
    if (data.state !== 'ready') {
      const unknown = data.code === 'network' || data.code === 'response'
      show('error', data.message || t(unknown ? 'gitResultUnknown' : 'gitActionFailed'))
      if (['source_changed', 'preview_stale', 'metadata_unavailable'].includes(data.code)) onChanged?.()
      return
    }
    if (data.preview) {
      setFollowUp({ repositoryId, action, preview: data.preview })
      if (data.preview.sourceBranch !== repository.branch) onChanged?.()
      return
    }
    if (action === 'mr-open-or-create') {
      setRequests(current => ({ ...current, [repositoryId]: { branch: data.sourceBranch, mr: data.mr } }))
      const text = t(data.mr.created ? 'mrCreated' : 'mrFound', { iid: data.mr.iid })
      show('ok', `${text} · ${t('mrBranchUsed', { branch: data.sourceBranch })}`, data.mr.url)
      window.open(data.mr.url, '_blank', 'noopener')
      onChanged?.()
      return
    }
    const result = data.result
    if (action === 'fetch') {
      show('ok', t('gitFetched', { remote: result.remote }))
    } else if (action === 'push') {
      const text = t('gitPushed', { remote: result.remote, branch: result.targetBranch })
      show(result.upstreamError ? 'warn' : 'ok', result.upstreamError ? `${text} ${result.upstreamError}` : text)
    } else if (action === 'merge') {
      show('ok', result.alreadyUpToDate
        ? t('mergeUpToDate', { remote: result.remote, target: result.targetBranch })
        : t('mergeDone', { source: result.sourceBranch, remote: result.remote, target: result.targetBranch, commit: result.targetCommit }))
    }
    onChanged?.()
  }

  function statusLine(status) {
    if (status.unavailable) return status.reason || t('gitUnavailable')
    return status.branch ?? t('gitDetached')
  }

  const title = t('gitPanelTitle')
  const dirtyCount = repositories.filter(item => !item.unavailable && item.dirty).length
  const missingTraceRow = trace && !repositories.some(item => item.repositoryId === trace.repositoryId)
  return h('div', {
    className: 'ddw-overlay',
    // 会话面板以 document 上的 pointerdown 判断点击外部；弹窗通过 Portal 挂在面板外，
    // 阻止指针事件继续冒泡，避免操作弹窗时同时关闭会话面板及其中的 Git 弹窗。
    onPointerDown: event => { event.stopPropagation() },
    onClick: event => { if (event.target === event.currentTarget && !busy) onClose() },
  },
    h('section', {
      ref: dialogRef, className: 'ddw-git-dialog', role: 'dialog', 'aria-modal': true, 'aria-label': title,
      'data-ddw-git': true, tabIndex: -1, onKeyDown: handleKeyDown,
    },
      h('header', { className: 'ddw-git-header' },
        h('div', { className: 'ddw-git-title-group' },
          h('div', { className: 'ddw-git-title-row' },
            h('h2', null, title),
            h('span', { className: 'ddw-git-workspace-pill' }, card.title)),
          h('p', { className: 'ddw-meta' }, [
            t('repos', { n: repositories.length }),
            dirtyCount > 0 ? `${dirtyCount} ${t('gitDirty')}` : undefined,
          ].filter(Boolean).join(' · '))),
        h('button', { type: 'button', ref: closeRef, className: 'ddw-control ddw-icon-btn', 'aria-label': t('gitClose'), title: t('gitClose'), disabled: Boolean(busy), onClick: onClose },
          h(Icon, { name: 'close', size: 15 }))),
      h('div', { className: 'ddw-git-toolbar' },
        h('label', { className: 'ddw-git-target' },
          h(Icon, { name: 'branch', size: 14 }),
          h('span', null, t('gitTarget')),
          h('input', {
            value: targetBranch, spellCheck: false, disabled: Boolean(busy),
            onChange: event => updateTargetBranch(event.target.value),
          })),
        h('button', {
          type: 'button', className: 'ddw-control ddw-control-sm', disabled: Boolean(busy) || loading,
          onClick: () => { triggerRef.current = null; setFollowUp(null); onChanged?.() },
        }, h(Icon, { name: 'refresh', size: 13 }), t('gitRefresh'))),
      h('div', { className: 'ddw-git-body' },
        h(Delivery, { card, repositories, repositoryLabel, target, request, busy, loading, onChanged, t,
          onStart: () => { triggerRef.current = null; setBusy({ action: 'batch' }); setFollowUp(null); setNotice(null); setTrace(null) },
          onEnd: () => { batchFocus.current = true; setBusy(null) },
        }),
        h(GitHistory, { history, t }),
        missingTraceRow && h(GitProgressLog, { trace, busy, showRepository: true, t }),
        notice && !repositories.some(item => item.repositoryId === notice.repositoryId)
          && h(ActionNotice, { notice, showRepository: true, t }),
        loading && repositories.length === 0
          ? h('p', { className: 'ddw-empty', role: 'status' }, t('gitLoading'))
          : failed
            ? h('p', { className: 'ddw-empty ddw-error', role: 'alert' }, t('gitUnavailable'))
            : repositories.length === 0 && h('p', { className: 'ddw-empty' }, t('gitNoRepos')),
        repositories.length > 0 && h('ul', { className: 'ddw-git-list' }, ...repositories.map(repository => {
          const { repositoryId } = repository
          const checked = requests[repositoryId]
          const request = checked?.branch === repository.branch ? checked?.mr : undefined
          const rowBusy = busy?.repositoryId === repositoryId ? busy : null
          const rowTrace = trace?.repositoryId === repositoryId ? trace : null
          const rowNotice = notice?.repositoryId === repositoryId ? notice : null
          const step = followUp?.repositoryId === repositoryId ? followUp : null
          const blocked = Boolean(busy) || loading || repository.unavailable
          const noBranch = repository.branch === null
          const onRequest = (action, args) => { void runAction(repository, action, args, true) }
          const begin = (action, args) => event => {
            triggerRef.current = event.currentTarget
            void runAction(repository, action, args)
          }
          const onCancel = () => setFollowUp(null)
          return h('li', { key: repository.repositoryId, className: 'ddw-git-repo' },
            h('div', { className: 'ddw-git-row' },
              h('div', { className: 'ddw-git-info' },
                h('div', { className: 'ddw-git-head' },
                  h('strong', null, repositoryLabel(repository)),
                  h('span', { className: `ddw-git-branch${repository.unavailable ? ' ddw-error' : ''}` },
                    h(Icon, { name: 'branch', size: 12 }), statusLine(repository))),
                !repository.unavailable && h('div', { className: 'ddw-git-flags' },
                  h('span', { className: repository.dirty ? 'ddw-git-flag ddw-warn' : 'ddw-git-flag ddw-meta' },
                    h('span', { className: 'ddw-git-flag-dot', 'aria-hidden': true }),
                    t(repository.dirty ? 'gitDirty' : 'gitClean')),
                  h('span', { className: 'ddw-meta' }, repository.upstream
                    ? t('gitUpstream', { branch: repository.upstream }) : t('gitNoUpstream')),
                  repository.ahead > 0 && h('span', { className: 'ddw-git-chip' }, t('gitAhead', { n: repository.ahead })),
                  repository.behind > 0 && h('span', { className: 'ddw-git-chip' }, t('gitBehind', { n: repository.behind })),
                  repository.metadataError ? h('span', { className: 'ddw-error' }, t('mrMetadataError'))
                    : h('span', { className: 'ddw-meta' }, t('mrBase', { branch: repository.mrTarget || t('mrDefaultTarget') }))),
                repository.unavailable && h('p', { className: 'ddw-error ddw-git-reason' }, repository.reason)),
              h('div', { className: 'ddw-git-actions' },
                h('button', {
                  type: 'button', className: 'ddw-control ddw-control-sm', disabled: blocked,
                  onClick: begin('fetch'),
                }, h(Icon, { name: 'refresh', size: 13 }), t('gitFetch')),
                h('button', {
                  type: 'button', className: 'ddw-control ddw-control-sm', disabled: blocked || noBranch,
                  onClick: begin('push-preview'),
                }, t('gitPush')),
                h('button', {
                  type: 'button', className: 'ddw-control ddw-control-sm', disabled: blocked || noBranch || repository.metadataError,
                  title: t(repository.metadataError ? 'mrMetadataError' : 'mrOpenOrCreateHint'),
                  onClick: begin('mr-open-or-create', { expectedBranch: repository.branch, title: card.title }),
                }, h(Icon, { name: 'search', size: 13 }), t('mrOpenOrCreate')),
                h('button', {
                  type: 'button', className: 'ddw-control ddw-control-sm', disabled: blocked || noBranch,
                  onClick: begin('merge-preview', { targetBranch: target }),
                }, h(Icon, { name: 'branch', size: 13 }), t('mergeAction', { branch: target })))),
            rowTrace && h(GitProgressLog, { trace: rowTrace, busy: rowBusy, t }),
            rowNotice && (!rowNotice.mrURL || !request) && h(ActionNotice, { notice: rowNotice, t }),
            request && h('div', { className: 'ddw-git-mr' },
              h('div', { className: 'ddw-git-mr-meta' },
                h('span', { className: 'ddw-git-mr-id' }, t(request.created ? 'mrCreated' : 'mrFound', { iid: request.iid })),
                h('span', { className: 'ddw-meta' }, t('mrTarget', { branch: request.target }))),
              h('button', { type: 'button', className: 'ddw-control ddw-control-sm', onClick: () => window.open(request.url, '_blank', 'noopener') },
                t('mrOpen'))),
            step && h('div', { ref: followUpRef, tabIndex: -1 }, step.remotes
              ? h(RemoteChoice, { action: step.action, remotes: step.remotes, onRequest, onCancel, t })
              : h(GitPreview, { action: step.action, preview: step.preview, title: card.title, onRequest, onCancel, t })))
        }))),
      h('footer', { className: 'ddw-git-footer' },
        h('p', { className: 'ddw-meta' }, t('gitHint')))))
}
