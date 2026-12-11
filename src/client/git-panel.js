import { createElement as h, Fragment, useEffect, useRef, useState } from 'react'
import { gitRoute, gitTargetKey } from './constants.js'
import { Icon } from './icons.js'

async function gitRequest(body) {
  try {
    const response = await fetch(gitRoute, {
      method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await response.json()
    return data && typeof data === 'object' ? data : { state: 'error', code: 'response' }
  } catch {
    return { state: 'error', code: 'network' }
  }
}

export function GitPanel({ card, statuses, loading, statusError, onClose, onChanged, t }) {
  const workspaceId = card.workspace.workspaceId
  const [targetBranch, setTargetBranch] = useState(() => {
    try { return window.localStorage.getItem(gitTargetKey(workspaceId)) || 'test' }
    catch { return 'test' }
  })
  const [busy, setBusy] = useState(null)
  const [notice, setNotice] = useState(null)
  const [requests, setRequests] = useState({})
  const [confirming, setConfirming] = useState(null)
  const closeRef = useRef(null)
  const repositories = statuses ?? []
  const target = targetBranch.trim() || 'test'
  const failed = statusError === true && repositories.length === 0

  function updateTargetBranch(value) {
    setTargetBranch(value)
    try {
      const trimmed = value.trim()
      if (trimmed && trimmed !== 'test') window.localStorage.setItem(gitTargetKey(workspaceId), trimmed)
      else window.localStorage.removeItem(gitTargetKey(workspaceId))
    } catch { /* 忽略无法保存浏览器偏好的情况 */ }
  }

  useEffect(() => {
    closeRef.current?.focus()
    // 合并请求进行中不响应 Esc，避免看起来像取消了操作。
    const onKey = event => { if (event.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  async function checkMergeRequest(repository, create) {
    setBusy(`mr:${repository.repositoryId}`)
    setNotice(null)
    const data = await gitRequest({
      action: 'mr', workspaceId, repositoryId: repository.repositoryId, create, title: card.title,
    })
    setBusy(null)
    if (data.state !== 'ready') {
      setNotice({ tone: 'error', text: data.message || t('gitUnavailable') })
      return
    }
    setRequests(current => ({ ...current, [repository.repositoryId]: data.mr }))
    // 创建或查到 MR 后尝试打开，用户仍在 GitLab 里完成评审；被拦截时给出手动入口。
    if (data.mr?.url) {
      const opened = window.open(data.mr.url, '_blank', 'noopener')
      if (!opened) setNotice({ tone: 'info', text: t('mrOpenBlocked') })
    }
  }

  async function merge(repository) {
    setBusy(`merge:${repository.repositoryId}`)
    setNotice(null)
    setConfirming(null)
    const data = await gitRequest({
      action: 'merge', workspaceId, repositoryId: repository.repositoryId, targetBranch: target,
    })
    setBusy(null)
    if (data.state !== 'ready') {
      setNotice({ tone: 'error', text: data.message || t('gitUnavailable') })
      return
    }
    const result = data.result
    setNotice({
      tone: 'ok',
      text: result.alreadyUpToDate
        ? t('mergeUpToDate', { remote: result.remote, target: result.targetBranch })
        : t('mergeDone', { source: result.sourceBranch, remote: result.remote, target: result.targetBranch, commit: result.targetCommit }),
    })
    onChanged?.()
  }

  function statusLine(status) {
    if (status.unavailable) return status.reason || t('gitUnavailable')
    return status.branch ?? t('gitDetached')
  }

  const title = t('gitPanelTitle')
  const dirtyCount = repositories.filter(item => !item.unavailable && item.dirty).length
  return h('div', { className: 'ddw-overlay', onClick: event => { if (event.target === event.currentTarget && !busy) onClose() } },
    h('section', { className: 'ddw-git-dialog', role: 'dialog', 'aria-modal': true, 'aria-label': title, 'data-ddw-git': true },
      h('header', { className: 'ddw-git-header' },
        h('div', { className: 'ddw-git-title-group' },
          h('div', { className: 'ddw-git-title-row' },
            h('h2', null, title),
            h('span', { className: 'ddw-git-workspace-pill' }, card.title)),
          h('p', { className: 'ddw-meta' }, [
            t('repos', { n: repositories.length }),
            dirtyCount > 0 ? `${dirtyCount} ${t('gitDirty')}` : undefined,
          ].filter(Boolean).join(' · '))),
        h('button', { type: 'button', ref: closeRef, className: 'ddw-control ddw-icon-btn', 'aria-label': t('gitClose'), title: t('gitClose'), onClick: onClose },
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
          onClick: () => onChanged?.(),
        }, h(Icon, { name: 'refresh', size: 13 }), t('gitRefresh'))),
      h('div', { className: 'ddw-git-body' },
        notice && h('p', {
          role: notice.tone === 'error' ? 'alert' : 'status',
          className: notice.tone === 'error' ? 'ddw-notice ddw-error' : 'ddw-notice',
        }, notice.text),
        loading && repositories.length === 0
          ? h('p', { className: 'ddw-empty', role: 'status' }, t('gitLoading'))
          : failed
            ? h('p', { className: 'ddw-empty ddw-error', role: 'alert' }, t('gitUnavailable'))
            : repositories.length === 0 && h('p', { className: 'ddw-empty' }, t('gitNoRepos')),
        repositories.length > 0 && h('ul', { className: 'ddw-git-list' }, ...repositories.map(repository => {
          const request = requests[repository.repositoryId]
          const mrBusy = busy === `mr:${repository.repositoryId}`
          const mergeBusy = busy === `merge:${repository.repositoryId}`
          return h('li', { key: repository.repositoryId, className: 'ddw-git-repo' },
            h('div', { className: 'ddw-git-row' },
              h('div', { className: 'ddw-git-info' },
                h('div', { className: 'ddw-git-head' },
                  h('strong', null, repository.name),
                  h('span', { className: `ddw-git-branch${repository.unavailable ? ' ddw-error' : ''}` },
                    h(Icon, { name: 'branch', size: 12 }), statusLine(repository))),
                !repository.unavailable && h('div', { className: 'ddw-git-flags' },
                  h('span', { className: repository.dirty ? 'ddw-git-flag ddw-warn' : 'ddw-git-flag ddw-meta' },
                    h('span', { className: 'ddw-git-flag-dot', 'aria-hidden': true }),
                    t(repository.dirty ? 'gitDirty' : 'gitClean')),
                  repository.ahead > 0 && h('span', { className: 'ddw-git-chip' }, t('gitAhead', { n: repository.ahead })),
                  repository.behind > 0 && h('span', { className: 'ddw-git-chip' }, t('gitBehind', { n: repository.behind })),
                  h('span', { className: 'ddw-meta' }, t('mrBase', { branch: repository.mrTarget || t('mrDefaultTarget') }))),
                repository.unavailable && h('p', { className: 'ddw-error ddw-git-reason' }, repository.reason)),
              h('div', { className: 'ddw-git-actions' },
                h('button', {
                  type: 'button', className: 'ddw-control ddw-control-sm', disabled: Boolean(busy) || repository.unavailable,
                  onClick: () => { void checkMergeRequest(repository, false) },
                }, h(Icon, { name: 'search', size: 13 }), mrBusy ? t('gitBusy') : t('mrQuery')),
                mergeBusy ? h('span', { className: 'ddw-meta ddw-git-status', role: 'status' }, t('mergeRunning'))
                  : confirming === repository.repositoryId
                    ? h(Fragment, null,
                      h('button', {
                        type: 'button', className: 'ddw-control ddw-control-sm ddw-primary', disabled: Boolean(busy),
                        onClick: () => { void merge(repository) },
                      }, t('mergeConfirm', { branch: target })),
                      h('button', { type: 'button', className: 'ddw-control ddw-control-sm', onClick: () => setConfirming(null) }, t('mergeCancel')))
                    : h('button', {
                      type: 'button', className: 'ddw-control ddw-control-sm', disabled: Boolean(busy) || repository.unavailable || repository.branch === null,
                      onClick: () => { setConfirming(repository.repositoryId); setNotice(null) },
                    }, h(Icon, { name: 'branch', size: 13 }), t('mergeAction', { branch: target })))),
            request !== undefined && h('div', { className: 'ddw-git-mr' },
              request === null
                ? h(Fragment, null,
                  h('span', { className: 'ddw-meta' }, t('mrNone')),
                  h('button', {
                    type: 'button', className: 'ddw-control ddw-control-sm', disabled: Boolean(busy) || repository.unavailable,
                    onClick: () => { void checkMergeRequest(repository, true) },
                  }, mrBusy ? t('mrCreating') : t('mrCreate')))
                : h(Fragment, null,
                  h('div', { className: 'ddw-git-mr-meta' },
                    h('span', { className: 'ddw-git-mr-id' }, t(request.created ? 'mrCreated' : 'mrFound', { iid: request.iid })),
                    h('span', { className: 'ddw-meta' }, t('mrTarget', { branch: request.target }))),
                  h('button', { type: 'button', className: 'ddw-control ddw-control-sm', onClick: () => window.open(request.url, '_blank', 'noopener') },
                    t('mrOpen')))))
        }))),
      h('footer', { className: 'ddw-git-footer' },
        h('p', { className: 'ddw-meta' }, t('gitHint')))))
}
