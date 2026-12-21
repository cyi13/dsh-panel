import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { usageEn, usageZh } from '../src/client/usage-i18n.js'

// React 由 DSH 提供，样式由插件打包时注入。纯计算测试不加载这两个浏览器依赖。
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react') return { shortCircuit: true, url: 'data:text/javascript,export const createElement = null' }
    if (specifier === './usage.css') return { shortCircuit: true, url: 'data:text/javascript,export default ""' }
    return next(specifier, context)
  },
})
const { workspaceUsage } = await import('../src/client/usage.js').finally(() => hooks.deregister())

const sample = { uncachedInputTokens: 3, cacheReadTokens: 11, cacheWriteTokens: 2, outputTokens: 7 }
const summary = tokenUsage => ({ projectionValues: { tokenUsage } })
const rows = (...ids) => ids.map(id => ({ id }))

test('只汇总当前工作区卡片列出的会话，缓存与输出分别相加，推理不重复计入', () => {
  const result = workspaceUsage(rows('a', 'b'), {
    a: summary({ ...sample, reasoningTokens: 5 }), b: summary(sample),
    get unrelated() { assert.fail('不得读取其他工作区或已排除的会话') },
  })
  assert.equal(result.state, 'ready')
  assert.equal(result.total, 46n)
  assert.deepEqual(result.totals, { uncachedInputTokens: 6n, cacheReadTokens: 22n, cacheWriteTokens: 4n, outputTokens: 14n })
  assert.equal(result.covered, 2)
  assert.equal(result.missing, 0)
})

test('空工作区、无投影、全零投影分开处理，均不把缺失当成已统计的 0', () => {
  const empty = workspaceUsage([], {})
  assert.equal(empty.state, 'empty')
  assert.equal(empty.total, null)
  const result = workspaceUsage(rows('a', 'b', 'c'), {
    a: { projectionValues: { contextPressure: { projectedTokens: 123 } } },
    b: summary({ uncachedInputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 }),
  })
  assert.equal(result.state, 'unavailable')
  assert.equal(result.total, null)
  assert.equal(result.zero, 1)
  assert.equal(result.missing, 2)
})

test('四项任一缺失、非法或无法精确表示时只汇总其余有效会话', () => {
  const summaries = { valid: summary({ ...sample, cacheReadTokens: 0 }) }
  for (const [index, value] of [undefined, -1, 1.5, NaN, '4', Number.MAX_SAFE_INTEGER + 1].entries()) {
    summaries[index] = summary({ ...sample, outputTokens: value })
  }
  const result = workspaceUsage(rows(...Object.keys(summaries)), summaries)
  assert.equal(result.state, 'partial')
  assert.equal(result.covered, 1)
  assert.equal(result.missing, 6)
  assert.equal(result.total, 12n)
})

test('大计数求和不丢精度，用量双语键完整', () => {
  const result = workspaceUsage(rows('a', 'b'), {
    a: summary({ ...sample, outputTokens: Number.MAX_SAFE_INTEGER }), b: summary(sample),
  })
  assert.equal(result.total, BigInt(Number.MAX_SAFE_INTEGER) + 39n)
  assert.deepEqual(Object.keys(usageEn).sort(), Object.keys(usageZh).sort())
  for (const key of Object.keys(sample)) assert.ok(usageZh[`usage.${key}`])
})
