import { createElement as h, useEffect, useRef, useState } from 'react'

function report(data, action, t) {
  if (data.state === 'choose-remote') return { tone: 'warn', text: t('batchSkipRemote') }
  if (data.state !== 'ready') {
    const unknown = ['network', 'response'].includes(data.code)
    return { tone: 'error', text: data.message || t(unknown ? 'gitResultUnknown' : 'gitActionFailed') }
  }
  if (action === 'delivery-status') {
    const { mr, remoteSourceBranch, targetBranch } = data
    const text = `${remoteSourceBranch} → ${targetBranch} · ` + (mr ? [
      `!${mr.iid} ${mr.state}`, mr.conflicts && t('deliveryConflict'),
      mr.pipeline ? `CI: ${mr.pipeline.status}` : t('pipelineMissing'),
    ].filter(Boolean).join(' · ') : t('noMR'))
    return { text, mr, tone: mr?.conflicts || mr?.pipeline?.status === 'failed' ? 'warn' : 'ok' }
  }
  if (data.preview) {
    const p = data.preview
    if (action === 'sync-base-preview') {
      const modeLabel = p.alreadyUpToDate ? t('syncAlreadyLatest')
        : t(p.mode === 'fast-forward' ? 'syncModeFastForward' : 'syncModeMerge')
      const countLabel = !p.alreadyUpToDate && p.commitsTotal > 0 ? t('syncCommitCount', { n: p.commitsTotal }) : ''
      const text = [`${p.remote}/${p.baseBranch} · ${p.baseCommit.slice(0, 8)} → ${p.sourceBranch}`, modeLabel, countLabel].filter(Boolean).join(' · ')
      return { text, preview: p.alreadyUpToDate ? undefined : p, tone: p.alreadyUpToDate ? 'skipped' : 'ok' }
    }
    const merge = action === 'merge-preview'
    if (merge && typeof p.alreadyUpToDate !== 'boolean') return { tone: 'error', text: t('simulationMissing') }
    const details = merge ? [t(p.alreadyUpToDate ? 'noMerge' : 'simulated'), p.dirty && t('localOnly')]
      : [p.ahead === null ? t('gitPushNoComparison') : t('gitPushAhead', { n: p.ahead }),
        p.behind > 0 && t('gitBehind', { n: p.behind }), p.upstreamNew && t('gitSetUpstream', { branch: `${p.remote}/${p.targetBranch}` })]
    const text = [`${p.sourceBranch} · ${p.sourceCommit.slice(0, 8)} → ${p.remote}/${p.targetBranch}`, ...details].filter(Boolean).join(' · ')
    return { text, preview: p.alreadyUpToDate ? undefined : p, tone: p.alreadyUpToDate ? 'skipped' : 'ok' }
  }
  const r = data.result
  if (action === 'fetch') return { tone: 'ok', text: t('gitFetched', { remote: r.remote }) }
  if (action === 'sync-base') {
    return {
      tone: r.alreadyUpToDate ? 'skipped' : 'ok',
      text: r.alreadyUpToDate
        ? t('syncUpToDate', { remote: r.remote, branch: r.baseBranch })
        : t(r.mode === 'fast-forward' ? 'syncDoneFastForward' : 'syncDoneMerge', {
          remote: r.remote, base: r.baseBranch, source: r.sourceBranch, commit: r.headCommit,
        }),
    }
  }
  if (action === 'push') return { tone: r.upstreamError ? 'warn' : 'ok',
    text: [t('gitPushed', { remote: r.remote, branch: r.targetBranch }), r.upstreamError].filter(Boolean).join(' · ') }
  return { tone: 'ok', text: t(r.alreadyUpToDate ? 'mergeUpToDate' : 'mergeDone', {
    remote: r.remote, source: r.sourceBranch, target: r.targetBranch, commit: r.targetCommit,
  }) }
}

function BatchLine({ row }) {
  return h('li', { 'data-tone': row.tone }, h('strong', null, row.label),
    h('span', null, row.text),
    row.mr && h('a', { href: row.mr.url, target: '_blank', rel: 'noopener noreferrer' }, `!${row.mr.iid}`),
    row.mr?.pipeline?.url && h('a', { href: row.mr.pipeline.url, target: '_blank', rel: 'noopener noreferrer' }, 'CI'))
}

export function Delivery({ card, repositories, repositoryLabel, target, request, busy, loading, onStart, onEnd, onChanged, t }) {
  const { workspaceId } = card.workspace
  const [excluded, setExcluded] = useState(() => new Set())
  const [round, setRound] = useState(null)
  const [checks, setChecks] = useState(() => new Map())
  const [copy, setCopy] = useState(null)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const available = repositories.filter(repo => !repo.unavailable)
  const selected = available.filter(repo => !excluded.has(repo.repositoryId))
  const running = busy?.action === 'batch'
  const locked = Boolean(busy) || loading
  const rows = round?.rows ?? []
  const isPreview = round?.action === 'push-preview' || round?.action === 'merge-preview' || round?.action === 'sync-base-preview'
  const stale = (isPreview || round?.action === 'delivery-status') &&
    (round.source !== repositories || (round.action === 'merge-preview' && target !== round.target))
  const currentCopy = copy && copy.source === repositories && copy.target === target && copy.excluded === excluded
  const confirmed = isPreview && !stale ? rows.filter(row => row.preview && !excluded.has(row.id)) : []
  if (!available.length && !round && !copy) return null

  function select(ids) {
    setExcluded(new Set(ids))
    setCopy(null)
  }

  async function run(action) {
    if (locked) return
    const writing = action === 'push' || action === 'merge' || action === 'sync-base'
    const queue = writing ? confirmed : selected.map(repo => ({ id: repo.repositoryId, label: repositoryLabel(repo), repo }))
    if (!queue.length) return
    const current = { action, target, source: repositories, total: queue.length, done: 0,
      rows: (writing ? rows : queue).map(row => ({ ...row, preview: undefined,
        ...(writing && !row.preview ? {} : queue.includes(row) ? { tone: 'pending', text: t('batchPending') }
          : { tone: 'skipped', text: t('batchSkipped') }) })) }
    const publish = () => setRound({ ...current, rows: [...current.rows] })
    setCopy(null)
    onStart()
    publish()
    try {
      for (const item of queue) {
        if (!mounted.current) return
        const { id, label, repo, preview } = item
        const index = current.rows.findIndex(row => row.id === id)
        const update = patch => {
          current.rows[index] = { ...current.rows[index], ...patch }
          publish()
        }
        current.name = label
        const args = { action, workspaceId, repositoryId: id }
        if (writing) Object.assign(args, { remote: preview.remote, token: preview.token })
        if (action === 'sync-base') args.baseBranch = preview.baseBranch
        if (action === 'merge' || action === 'merge-preview') args.targetBranch = target
        if (action === 'merge-preview') args.simulate = true
        if (action === 'delivery-status') args.expectedBranch = repo.branch
        const data = await request(args, event => {
          if (mounted.current) update({ text: t(`gitProgress.${event.step}`, event.params) })
        })
        if (!mounted.current) return
        const result = report(data, action, t)
        current.done++
        update(result)
        if (action === 'delivery-status') setChecks(previous => new Map(previous).set(id, { ...result, repo }))
      }
    } finally {
      if (mounted.current) {
        onEnd()
        if (writing || action === 'fetch') onChanged()
      }
    }
  }

  async function copyReport() {
    const lines = selected.map(repo => {
      const check = checks.get(repo.repositoryId)
      const valid = check?.repo === repo
      return [repositoryLabel(repo), repo.branch ?? t('gitDetached'), repo.dirty && t('gitDirty'),
        valid ? check.text : t('notChecked'), valid && check.mr?.url, valid && check.mr?.pipeline?.url].filter(Boolean).join(' · ')
    })
    const text = [card.title, `${t('gitTarget')}: ${target}`, ...lines].join('\n')
    const context = { source: repositories, target, excluded }
    try { await navigator.clipboard.writeText(text); setCopy({ ...context, ok: true }) }
    catch { setCopy({ ...context, ok: false, text }) }
  }
  const counts = { ok: 0, errors: 0, skipped: 0 }
  for (const row of rows) counts[row.tone === 'ok' || row.tone === 'skipped' ? row.tone : 'errors']++
  const button = (action, label) => h('button', { type: 'button', className: 'ddw-control ddw-control-sm',
    'data-ddw-batch': action, disabled: locked || !selected.length, onClick: () => { void run(action) } }, label)
  return h('details', { className: 'ddw-delivery' }, h('summary', null, t('delivery')),
    h('div', { className: 'ddw-actions', role: 'group', 'aria-label': t('selectRepos') },
      h('label', null, h('input', { type: 'checkbox', disabled: locked || !available.length,
        checked: selected.length > 0 && selected.length === available.length,
        onChange: event => select(event.target.checked ? [] : available.map(item => item.repositoryId)) }), t('selectAllRepos')),
      available.map(repo => h('label', { key: repo.repositoryId }, h('input', { type: 'checkbox', disabled: locked,
        checked: !excluded.has(repo.repositoryId), 'data-ddw-batch-repo': repo.repositoryId,
        onChange: event => {
          const next = new Set(excluded)
          if (event.target.checked) next.delete(repo.repositoryId)
          else next.add(repo.repositoryId)
          select(next)
        } }), repositoryLabel(repo)))),
    h('div', { className: 'ddw-actions' }, button('fetch', t('batchFetch')), button('sync-base-preview', t('batchSyncBase')),
      button('push-preview', t('batchPush')), button('merge-preview', t('batchMerge', { branch: target })), button('delivery-status', t('checkDelivery')),
      h('button', { type: 'button', className: 'ddw-control ddw-control-sm', disabled: locked || !selected.length,
        onClick: copyReport }, t('copyDelivery'))),
    currentCopy && h('div', { role: 'status' }, t(copy.ok ? 'copyDone' : 'copyFailed'),
      !copy.ok && h('textarea', { readOnly: true, value: copy.text, 'aria-label': t('copyDelivery') })),
    round && h('div', { role: 'status', tabIndex: -1, 'data-ddw-batch-result': true }, running && h('progress', { value: round.done, max: round.total }),
      t(running ? 'batchProgress' : stale ? isPreview ? 'deliveryStale' : 'checkStale' : isPreview ? 'batchDone' : 'batchComplete', running || isPreview ? {
        name: round.name ?? '', done: round.done, total: round.total,
      } : counts)),
    !stale && rows.length > 0 && h('ul', null, rows.map(row => h(BatchLine, { row, key: row.id }))),
    confirmed.length > 0 && !running && h('div', { className: 'ddw-actions' }, h('span', { className: 'ddw-meta' }, t('batchHint')),
      h('button', { type: 'button', className: 'ddw-control ddw-control-sm', disabled: locked, onClick: () => setRound(null) }, t('gitCancel')),
      h('button', { type: 'button', className: 'ddw-control ddw-control-sm ddw-primary', disabled: locked, 'data-ddw-confirm-batch': true,
        onClick: () => {
          const next = round.action === 'push-preview' ? 'push' : round.action === 'sync-base-preview' ? 'sync-base' : 'merge'
          void run(next)
        } },
      t(round.action === 'push-preview' ? 'batchConfirmPush' : round.action === 'sync-base-preview' ? 'batchConfirmSyncBase' : 'batchConfirmMerge', { n: confirmed.length }))))
}
