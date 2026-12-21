import { createElement as h } from 'react'
import { Icon } from './icons.js'
import styles from './usage.css'

const buckets = ['uncachedInputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'outputTokens']

// DSH tokenUsage 是会话摘要投影。四项互斥，推理已计入输出；初始全零不能证明用量为零。
export function workspaceUsage(rows, summaries) {
  const totals = Object.fromEntries(buckets.map(key => [key, 0n]))
  let covered = 0
  let zero = 0
  for (const { id } of rows) {
    const usage = summaries[id]?.projectionValues?.tokenUsage
    if (!usage || !buckets.every(key => Number.isSafeInteger(usage[key]) && usage[key] >= 0)) continue
    if (buckets.every(key => usage[key] === 0)) {
      zero++
      continue
    }
    for (const key of buckets) totals[key] += BigInt(usage[key])
    covered++
  }
  const count = rows.length
  const state = !count ? 'empty' : !covered ? 'unavailable' : covered === count ? 'ready' : 'partial'
  const total = covered ? buckets.reduce((sum, key) => sum + totals[key], 0n) : null
  return { state, count, covered, zero, missing: count - covered - zero, totals, total }
}

export function Usage({ card, summaries, t }) {
  const { state, count, covered, zero, missing, totals, total } = workspaceUsage(card.rows, summaries)
  const title = t('usageTitle')
  return h('section', { className: 'ddw-usage', 'data-ddw-usage': state, 'aria-label': title },
    h('style', null, styles),
    h('div', { className: 'ddw-usage-head' }, h(Icon, { name: 'activity' }), h('strong', null, title),
      state === 'ready' && h('span', { className: 'ddw-meta' }, t('usageCoverage', { covered, count })),
      total !== null && h('strong', { 'data-ddw-usage-total': String(total) }, t('usageTotal', { n: total.toLocaleString() }))),
    count === 0 ? h('span', null, t('usageEmpty'))
      : state !== 'ready' && h('span', { className: 'ddw-usage-warning' }, [
        covered ? t('usageCoverage', { covered, count }) : t('usageUnavailable'),
        missing > 0 && t('usageMissing', { n: missing }), zero > 0 && t('usageZero', { n: zero }),
      ].filter(Boolean).join(' · ')),
    total !== null && h('dl', null, buckets.map(key => h('div', { key },
      h('dt', null, t(`usage.${key}`)), h('dd', null, totals[key].toLocaleString())))),
    h('span', null, t('usageScope')))
}
