import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { createRepositoryCatalog } from '../src/host/repository-catalog.js'

async function fixture(t) {
  const root = await fs.mkdtemp(join(await fs.realpath(tmpdir()), 'dsh-catalog-test-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const file = join(root, 'dsh', 'workspace-repositories.json')
  const inspect = async input => {
    const path = await fs.realpath(input)
    return { path, name: basename(path), branches: ['fixture'] }
  }
  return { root, file, create: () => createRepositoryCatalog({ file, inspect }) }
}

test('并发添加按规范路径去重，重开后只恢复路径和名称', async t => {
  const { root, file, create } = await fixture(t)
  const a = join(root, 'repo-a')
  const b = join(root, 'repo-b')
  const alias = join(root, 'alias-a')
  await fs.mkdir(a)
  await fs.mkdir(b)
  await fs.symlink(a, alias)
  const catalog = create()
  assert.deepEqual(await catalog.list(), [])
  await Promise.all([catalog.add(a), catalog.add(alias), catalog.add(b)])
  const saved = await create().list()
  assert.deepEqual(saved.map(repo => repo.path).sort(), [a, b])
  assert.deepEqual(saved.map(repo => repo.name).sort(), ['repo-a', 'repo-b'])
  assert(saved.every(repo => Object.keys(repo).length === 2))
  if (process.platform !== 'win32') assert.equal((await fs.stat(file)).mode & 0o777, 0o600)
  assert.deepEqual(await catalog.remove(a), [{ path: b, name: 'repo-b' }])
  assert((await fs.stat(a)).isDirectory())
  await fs.rmdir(b)
  assert.deepEqual(await catalog.remove(b), [])
})

test('损坏列表不被覆盖；拒绝跟随配置文件软链接与相对路径', async t => {
  const { root, file, create } = await fixture(t)
  const catalog = create()
  await fs.mkdir(join(root, 'dsh'))
  const invalid = '{broken-fixture'
  await fs.writeFile(file, invalid)
  await assert.rejects(catalog.add(root), { code: 'catalog_read' })
  assert.equal(await fs.readFile(file, 'utf8'), invalid)
  const alias = `${file}.alias`
  await fs.symlink(file, alias)
  const symlinkCatalog = createRepositoryCatalog({ file: alias, inspect: () => ({ path: root, name: 'fixture' }) })
  if (process.platform !== 'win32') await assert.rejects(symlinkCatalog.remove(root), { code: 'catalog_read' })
  await assert.rejects(catalog.remove('relative'), { code: 'catalog_input' })
})

test('扫描包括选中目录和嵌套仓库，不遍历 Git 元数据及子级软链接', async t => {
  const { root, file } = await fixture(t)
  const source = join(root, 'parent')
  const nested = join(source, 'group', 'repo')
  const outside = join(root, 'outside')
  const invalid = join(source, 'unusable')
  await fs.mkdir(join(source, '.git', 'ignored', '.git'), { recursive: true })
  await fs.mkdir(nested, { recursive: true })
  await fs.writeFile(join(nested, '.git'), 'gitdir: worktree-fixture\n')
  await fs.mkdir(join(outside, '.git'), { recursive: true })
  await fs.mkdir(join(invalid, '.git'), { recursive: true })
  await fs.symlink(outside, join(source, 'linked'))
  const inspected = []
  const catalog = createRepositoryCatalog({ file, inspect: async (path, options) => {
    assert.equal(path, options.expectedPath)
    inspected.push(path)
    if (path === invalid) throw Object.assign(new Error('fixture'), { code: 'no_local_branches' })
    return { path, name: basename(path) }
  } })
  assert.deepEqual(await catalog.scan(source), {
    root: source,
    repositories: [
      { path: source, name: 'parent', relativePath: '.' },
      { path: nested, name: 'repo', relativePath: join('group', 'repo') },
    ],
    skippedDirectories: 0, skippedRepositories: 1,
  })
  assert.deepEqual(new Set(inspected), new Set([source, nested, invalid]))
  await assert.rejects(fs.access(file), { code: 'ENOENT' })
  await assert.rejects(catalog.scan(join(source, '.git')), { code: 'catalog_scan_read' })
})

test('取消扫描不继续读取余下候选，也不修改列表', async t => {
  const { root, file } = await fixture(t)
  for (const name of ['repo-a', 'repo-b']) await fs.mkdir(join(root, name, '.git'), { recursive: true })
  const request = new AbortController()
  let checked = 0
  const catalog = createRepositoryCatalog({ file, inspect: async (path, { signal }) => {
    checked++
    assert.equal(signal, request.signal)
    request.abort()
    return { path, name: basename(path) }
  } })
  await assert.rejects(catalog.scan(root, request.signal), { name: 'AbortError' })
  assert.equal(checked, 1)
  assert.deepEqual(await catalog.list(), [])
})

test('批量确认仅保存勾选路径，发现所选项已变化时整批不保存', async t => {
  const { root, create } = await fixture(t)
  const a = join(root, 'repo-a')
  const b = join(root, 'repo-b')
  const unused = join(root, 'unselected')
  for (const path of [a, b, unused]) await fs.mkdir(path)
  const catalog = create()
  await fs.rmdir(b)
  await fs.symlink(unused, b)
  await assert.rejects(catalog.addMany([a, b]), { code: 'catalog_scan_changed', repository: b })
  assert.deepEqual(await catalog.list(), [])
  await fs.unlink(b)
  await fs.mkdir(b)
  const expected = [a, b].map(path => ({ path, name: basename(path) }))
  assert.deepEqual(await catalog.addMany([a, b, a]), expected)
  assert.deepEqual(await create().list(), expected)
})
