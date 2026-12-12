import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gitTargetKey } from '../src/client/constants.js'
import { templateEn, templateZh } from '../src/client/template-i18n.js'
import {
  inspectTemplate, readTemplates, rememberTarget, templateFromForm, templatesKey, validTargetBranch, writeTemplates,
} from '../src/client/templates.js'

const repos = [{ path: '/dev/api', base: 'release' }, { path: '/dev/web', base: 'dev' }]
const template = { name: '联调', targetBranch: 'qa/功能', repositories: repos }
const inspect = (path, branches) => ({ state: 'ready', repository: { path, name: path.slice(5), branches, suggestedBase: 'main' } })
const memory = () => {
  const values = new Map()
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }
}

test('模板仅保存命名、路径、本地基准和测试分支，删除不改变原始输入', () => {
  const storage = memory()
  const inputs = repos.map(repo => ({ ...repo, branch: 'feature/do-not-copy', branches: ['dev', 'release'], name: 'project' }))
  const saved = templateFromForm(' 联调 ', ' qa/功能 ', inputs)
  assert.deepEqual(saved, template)
  assert.equal(templateFromForm('常用', '', inputs).targetBranch, 'test')
  writeTemplates(storage, [], [saved])
  assert.deepEqual(readTemplates(storage), [template])
  writeTemplates(storage, [saved], [])
  assert.deepEqual(readTemplates(storage), [])
  assert.equal(inputs[0].branch, 'feature/do-not-copy')
})

test('损坏、越界、含新分支、重复仓库与同名模板不能读写，不覆盖存储', () => {
  const storage = memory()
  for (const raw of [
    '{', 'null', '{}', '[null]', JSON.stringify([template, template]),
    ...[
      { name: ' ' }, { name: 1 }, { targetBranch: 'bad ref' }, { repositories: [] },
      { repositories: [repos[0], repos[0]] }, { repositories: [{ ...repos[0], branch: 'feature' }] },
      { repositories: [{ path: 'relative', base: 'main' }] }, { repositories: [{ path: '/dev/\0', base: 'main' }] },
      { repositories: [{ path: '/dev/api', base: null }] },
    ].map(fields => JSON.stringify([{ ...template, ...fields }])),
  ]) {
    storage.setItem(templatesKey, raw)
    assert.throws(() => readTemplates(storage))
    assert.throws(() => writeTemplates(storage, [], [template]))
    assert.equal(storage.getItem(templatesKey), raw)
  }
  const clean = memory()
  assert.throws(() => writeTemplates(clean, [], [template, template]))
  assert.deepEqual(readTemplates(clean), [])
})

test('写入拒绝或其他页面已更新时保留原模板，不替用户清空列表', () => {
  const storage = memory()
  writeTemplates(storage, [], [template])
  assert.throws(() => writeTemplates(storage, [], []))
  storage.setItem = () => { throw new Error('quota') }
  assert.throws(() => writeTemplates(storage, [template], []))
  assert.deepEqual(readTemplates(storage), [template])
})

test('逐仓重新 inspect：保留已有选择与新分支，模板基准缺失不选 suggestedBase', async () => {
  const calls = []
  const existing = [{ path: '/dev/other', base: 'main', branch: 'other' }, { path: '/dev/api', base: 'mine', branch: 'mine/new' }]
  const signal = new AbortController().signal
  const result = await inspectTemplate(template, existing, async (body, actualSignal) => {
    assert.equal(actualSignal, signal)
    calls.push(body)
    return inspect(body.path, ['main', 'mine'])
  }, signal)
  assert.deepEqual(calls, repos.map(({ path }) => ({ action: 'inspect', path })))
  assert.equal(result.state, 'ready')
  const [other, api, web] = result.repositories
  assert.deepEqual(other, existing[0])
  assert.equal(api.base, 'mine')
  assert.equal(api.branch, 'mine/new')
  assert.equal(api.missingBase, 'release')
  assert.equal(web.base, '')
  assert.equal(web.branch, '')
  assert.equal(web.missingBase, 'dev')
  const fresh = await inspectTemplate(template, [], ({ path }) => inspect(path, ['main', 'release', 'dev']), signal)
  assert.deepEqual(fresh.repositories.map(({ base, branch }) => [base, branch]), [['release', ''], ['dev', '']])
})

test('单个仓库不可读取、网络断开或真实路径改变时不应用部分结果', async () => {
  for (const fail of [
    () => ({ state: 'error', code: 'invalid_repository' }), () => { throw new Error('network') },
    () => inspect('/dev/elsewhere', ['dev']),
  ]) {
    const result = await inspectTemplate(template, [], ({ path }) => path === '/dev/api' ? inspect(path, ['release']) : fail(), new AbortController().signal)
    assert.equal(result.state, 'error')
    assert.equal(result.repository, '/dev/web')
    assert.equal(result.repositories, undefined)
  }
})

test('中途取消模板读取后，不请求下一仓库', async () => {
  const controller = new AbortController()
  let count = 0
  await assert.rejects(inspectTemplate(template, [], ({ path }) => {
    count++
    controller.abort()
    return inspect(path, ['main'])
  }, controller.signal), { name: 'AbortError' })
  assert.equal(count, 1)
})

test('仅创建成功时保存测试分支，写入失败不改变已创建状态或已有告警', t => {
  const storage = memory()
  globalThis.window = { localStorage: storage }
  t.after(() => { delete globalThis.window })
  const result = { state: 'ready', workspace: { workspaceId: 'new' }, metadataWarning: true }
  rememberTarget({ state: 'error' }, 'qa')
  rememberTarget(result, '')
  assert.equal(storage.getItem(gitTargetKey('new')), null)
  assert.equal(rememberTarget(result, 'qa'), result)
  assert.equal(storage.getItem(gitTargetKey('new')), 'qa')
  storage.setItem = () => { throw new Error('quota') }
  assert.deepEqual(rememberTarget(result, 'staging'), { ...result, targetWarning: true })
  assert.equal(storage.getItem(gitTargetKey('new')), 'qa')
})

test('测试分支支持中文和斜杠，拒绝非法引用；模板中英文键一致', () => {
  assert.equal(validTargetBranch('qa/集成-1.0'), true)
  for (const invalid of ['', '-bad', 'a b', 'a/', '.dev', 'a..b', 'x.lock', 'a//b', 'qa/@{1}', 'x[', 'x\\y']) {
    assert.equal(validTargetBranch(invalid), false)
  }
  assert.deepEqual(Object.keys(templateEn).sort(), Object.keys(templateZh).sort())
})
