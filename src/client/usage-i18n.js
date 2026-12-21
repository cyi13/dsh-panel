export const usageZh = {
  usageTitle: 'AI 用量', usageTotal: '已记录 {n} Token', usageCoverage: '已统计 {covered}/{count} 个会话',
  usageEmpty: '没有可统计的会话。', usageUnavailable: '暂无可统计的用量',
  usageMissing: '{n} 个会话缺少用量数据', usageZero: '{n} 个会话仅有零值，无法确认是否上报',
  'usage.uncachedInputTokens': '未缓存输入', 'usage.cacheReadTokens': '缓存读取',
  'usage.cacheWriteTokens': '缓存写入', 'usage.outputTokens': '输出（含推理）',
  usageScope: '仅汇总本工作区未归档、非空主会话中模型已上报的 Token。分叉会话可能重复计入历史，不代表实际账单。',
}

export const usageEn = {
  usageTitle: 'AI usage', usageTotal: '{n} tokens recorded', usageCoverage: '{covered}/{count} sessions counted',
  usageEmpty: 'No eligible sessions.', usageUnavailable: 'No usage available',
  usageMissing: 'Sessions missing usage: {n}', usageZero: 'Zero-only sessions with unconfirmed reporting: {n}',
  'usage.uncachedInputTokens': 'Uncached input', 'usage.cacheReadTokens': 'Cache reads',
  'usage.cacheWriteTokens': 'Cache writes', 'usage.outputTokens': 'Output incl. reasoning',
  usageScope: 'Provider-reported tokens for non-empty, unarchived main sessions in this workspace only. Forks may count shared history twice. Not a billing statement.',
}
