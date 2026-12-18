import { createElement as h, useEffect, useRef, useState } from 'react'
import { creationRoute } from './constants.js'

export function Cleanup({ card, t }) {
  const [check, setCheck] = useState(null)
  const pending = useRef(null)
  useEffect(() => () => pending.current?.abort(), [])
  // 不能让运行中的会话结束后，之前检查的文件快照自动变成可清理。
  const activity = JSON.stringify(card.rows.map(row => [row.id, row.updatedAt, row.state === 'running' || row.state === 'waiting']))
  useEffect(() => {
    pending.current?.abort()
    setCheck(previous => previous ? { state: 'stale' } : null)
  }, [activity])
  async function inspect() {
    const request = new AbortController()
    pending.current = request
    setCheck({ state: 'loading' })
    try {
      const response = await fetch(creationRoute, {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cleanup-check', workspaceId: card.workspace.workspaceId }), signal: request.signal,
      })
      const result = response.ok && await response.json()
      if (!request.signal.aborted) setCheck(result?.state === 'ready' ? result : { state: 'error' })
    } catch { if (!request.signal.aborted) setCheck({ state: 'error' }) }
  }
  const active = card.counts.running + card.counts.waiting
  const ready = check?.state === 'ready'
  const runtime = check?.runtime
  const runtimeIssue = Boolean(runtime && (runtime.unavailable || runtime.runningContainers > 0 || runtime.containers > 0 || runtime.volumes > 0))
  const issues = active > 0 || !check?.managed || check.extraFiles || !check.repositories.length || runtimeIssue || check.repositories.some(repo =>
    !repo.managed || repo.unavailable || !repo.clean || repo.ahead !== 0 || !repo.merged)
  return h('section', { className: 'ddw-cleanup' },
    h('button', { type: 'button', className: 'ddw-control', disabled: check?.state === 'loading', onClick: inspect }, t('cleanupCheck')),
    h('p', { className: 'ddw-meta' }, t('cleanupScope')),
    check?.state === 'loading' && h('progress', { 'aria-label': t('cleanupCheck') }),
    check?.state === 'error' && h('p', { className: 'ddw-error', role: 'alert' }, t('cleanupError')),
    check?.state === 'stale' && h('p', { className: 'ddw-warn', role: 'status' }, t('cleanupStale')),
    ready && h('div', { role: 'status', 'data-ddw-check': issues ? 'review' : 'checked' },
      h('strong', { className: issues ? 'ddw-warn' : undefined }, t(issues ? 'cleanupReview' : 'cleanupChecked')),
      active > 0 && h('p', null, t('cleanupActive', { n: active })),
      !check.managed && h('p', null, t('cleanupOwnership')),
      check.extraFiles && h('p', null, t('cleanupExtra')),
      runtime?.unavailable && h('p', null, t('cleanupRuntimeUnavailable', { project: runtime.projectName })),
      !runtime?.unavailable && runtime?.runningContainers > 0 && h('p', null,
        t('cleanupRuntimeRunning', { project: runtime.projectName, n: runtime.runningContainers })),
      !runtime?.unavailable && (runtime?.containers > 0 || runtime?.volumes > 0) && h('p', null,
        t('cleanupRuntimeResidual', { project: runtime.projectName, containers: runtime.containers, volumes: runtime.volumes })),
      check.repositories.map(repo => h('p', { key: repo.name }, h('strong', null, repo.name), ' · ',
        repo.unavailable ? t('gitUnavailable') : [repo.branch ?? t('gitDetached'), !repo.managed && t('cleanupOwnership'),
          t(repo.clean === null ? 'cleanupUnknownFiles' : repo.clean ? 'gitClean' : 'cleanupChanges'),
          repo.ahead === null ? t('cleanupUnknownUpstream') : t('gitAhead', { n: repo.ahead }),
          repo.merged === null ? t('cleanupUnknownBase') : t(repo.merged ? 'cleanupMerged' : 'cleanupNotMerged', { branch: repo.baseBranch }),
        ].filter(Boolean).join(' · ')))))
}
