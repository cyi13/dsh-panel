import { createElement as h, useState } from 'react'

const actions = new Map([['fetch', 'gitFetch'], ['sync-base', 'historySyncBase'], ['push', 'gitPush'], ['merge', 'historyMerge'], ['mr-open-or-create', 'mrOpenOrCreate']])
const outcomes = ['ok', 'partial', 'failed', 'unknown', 'created', 'found', 'unchanged']

function readHistory(key) {
  const raw = window.localStorage.getItem(key)
  const items = raw === null ? [] : JSON.parse(raw)
  if (!Array.isArray(items) || !items.every(item => actions.has(item?.action) && outcomes.includes(item.outcome)
    && Number.isFinite(item.time) && Number.isFinite(new Date(item.time).valueOf())
    && typeof item.name === 'string' && typeof item.detail === 'string')) {
    throw new Error('Invalid Git history')
  }
  return items
}

function summarize({ action }, data, name) {
  if (!actions.has(action) || data.preview || data.state === 'choose-remote') return null
  const { result, mr } = data
  const outcome = data.state !== 'ready' ? (['network', 'response', 'cancelled'].includes(data.code) ? 'unknown' : 'failed')
    : mr ? (mr.created ? 'created' : 'found') : result.upstreamError ? 'partial' : result.alreadyUpToDate ? 'unchanged' : 'ok'
  // 仅持久化白名单字段；请求里有预检令牌，响应中可能含地址或诊断，不保存原始数据。
  const detail = mr ? `!${mr.iid} → ${mr.target}`
    : action === 'sync-base' && result ? `${[result.remote, result.baseBranch].filter(Boolean).join('/')} → ${result.sourceBranch}`
      : result ? [result.remote, result.targetBranch].filter(Boolean).join('/') : ''
  return { time: Date.now(), action, name, outcome, detail }
}

export function useGitHistory(workspaceId) {
  const key = `dsh-panel.history:${workspaceId}`
  const [history, setHistory] = useState(() => {
    try { return { items: readHistory(key) } } catch { return { items: [], error: true } }
  })
  function record(body, data, name) {
    const entry = summarize(body, data, name)
    if (!entry) return
    try {
      const items = [entry, ...readHistory(key)]
      window.localStorage.setItem(key, JSON.stringify(items))
      setHistory({ items })
    } catch { setHistory(previous => ({ ...previous, error: true })) }
  }
  return { history, record }
}

export function GitHistory({ history, t }) {
  return h('div', { className: 'ddw-history' },
    history.error && h('p', { role: 'alert', className: 'ddw-warn' }, t('historyStorageError')),
    history.items.length > 0 && h('details', { className: 'ddw-delivery' },
      h('summary', null, t('historyTitle', { n: history.items.length })),
      h('ul', null, history.items.map(({ action, name, detail, outcome, time }, index) => h('li', {
        key: index, 'data-tone': outcome === 'failed' ? 'error' : ['partial', 'unknown'].includes(outcome) ? 'warn' : 'ok',
      }, h('strong', null, name), h('span', null, [t(actions.get(action)), detail, t(`outcome.${outcome}`)].filter(Boolean).join(' · ')),
      h('time', { dateTime: new Date(time).toISOString() }, new Date(time).toLocaleString()))))))
}
