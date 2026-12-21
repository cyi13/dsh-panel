import { useEffect, useRef, useState } from 'react'
import { gitRoute, gitTargetKey } from './constants.js'

export function readStoredTarget(workspaceId) {
  try { return window.localStorage.getItem(gitTargetKey(workspaceId))?.trim() || 'test' }
  catch { return 'test' }
}

export function formatChangeSummary(changes, t) {
  if (!changes) return ''
  return [
    changes.conflicted > 0 && t('gitConflictedCount', { n: changes.conflicted }),
    changes.staged > 0 && t('gitStagedCount', { n: changes.staged }),
    changes.unstaged > 0 && t('gitUnstagedCount', { n: changes.unstaged }),
    changes.untracked > 0 && t('gitUntrackedCount', { n: changes.untracked }),
  ].filter(Boolean).join(' · ')
}

export function formatCommitTime(iso, t, now = Date.now()) {
  if (!iso) return ''
  const at = Date.parse(iso)
  if (!Number.isFinite(at)) return ''
  const minutes = Math.max(0, Math.floor((now - at) / 60_000))
  if (minutes < 1) return t('recentTime.now')
  if (minutes < 60) return t('recentTime.minutes', { n: minutes })
  if (minutes < 24 * 60) return t('recentTime.hours', { n: Math.floor(minutes / 60) })
  const days = Math.floor(minutes / (24 * 60))
  if (days < 30) return t('recentTime.days', { n: days })
  if (days < 365) return t('recentTime.months', { n: Math.floor(days / 30) })
  return t('recentTime.years', { n: Math.floor(days / 365) })
}

export async function readStatuses(workspaceId, signal, fresh = true, targetBranch) {
  const payload = { action: 'status', workspaceId, fresh }
  if (workspaceId && targetBranch) payload.targetBranch = targetBranch
  const response = await fetch(gitRoute, {
    method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), signal,
  })
  const data = response.ok && await response.json()
  if (data?.state !== 'ready' || !Array.isArray(data.repositories)) throw new Error('Git status unavailable')
  return workspaceId ? data.repositories.filter(item => item.workspaceId === workspaceId) : data.repositories
}

export function useBoardGit(workspaces, ready) {
  const [states, setStates] = useState(() => new Map())
  const requests = useRef(new Map())
  const paths = useRef(null)
  const registryKey = JSON.stringify(workspaces.map(({ workspaceId, path }) => [workspaceId, path]))

  async function refresh(workspaceId, fresh = true, targetBranch) {
    const ids = workspaceId ? [workspaceId] : workspaces.map(item => item.workspaceId)
    if (!ids.length) return
    const request = new AbortController()
    requests.current.get(workspaceId)?.abort()
    requests.current.set(workspaceId, request)
    // 每个工作区只接受最后发起的读请求，较慢的全量返回不覆盖已刷新的单卡。
    setStates(previous => {
      const next = new Map(previous)
      for (const id of ids) next.set(id, { rows: previous.get(id)?.rows, loading: true, request })
      return next
    })
    let rows
    try {
      rows = await readStatuses(workspaceId, request.signal, fresh, targetBranch)
    } catch {
      if (request.signal.aborted) return
    }
    if (request.signal.aborted) return
    requests.current.delete(workspaceId)
    const groups = new Map(ids.map(id => [id, []]))
    for (const row of rows ?? []) groups.get(row.workspaceId)?.push(row)
    setStates(previous => {
      const next = new Map(previous)
      for (const id of ids) {
        if (previous.get(id)?.request === request) next.set(id, rows ? { rows: groups.get(id) } : { error: true })
      }
      return next
    })
  }
  useEffect(() => () => {
    for (const request of requests.current.values()) request.abort()
    requests.current.clear()
    paths.current = null
  }, [])
  useEffect(() => {
    if (!ready) return
    const old = paths.current
    const current = new Map(workspaces.map(item => [item.workspaceId, item.path]))
    paths.current = current
    if (!old) { void refresh(undefined, false); return }
    setStates(previous => new Map([...previous].filter(([id]) => current.has(id) && current.get(id) === old.get(id))))
    for (const [id, path] of current) if (path !== old.get(id)) void refresh(id)
  }, [ready, registryKey])
  return { states, refresh, loading: [...states.values()].some(entry => entry.loading) }
}
