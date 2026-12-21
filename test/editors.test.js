import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs/promises'
import { devNull, tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { BUILTIN_EDITORS, loadEditorRegistry, resolveEditorTarget } from '../src/host/editors.js'

async function tempDir(t) {
  const root = await fs.realpath(await fs.mkdtemp(join(tmpdir(), 'dsh-panel-editors-test-')))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  return root
}

function initGit(dir) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)))
  Object.assign(env, { GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: devNull })
  execFileSync('git', ['-c', `core.hooksPath=${devNull}`, 'init', '--quiet', '--initial-branch=main'], { cwd: dir, env })
}

test('Winc 等多根编辑器打开多仓库父目录时自动生成不污染原目录的 .code-workspace', async t => {
  const root = await tempDir(t)
  const generatedDir = join(root, 'generated')
  const multiDir = join(root, 'multi-project')
  const repoA = join(multiDir, 'service-a')
  const repoB = join(multiDir, 'service-b')
  await fs.mkdir(repoA, { recursive: true })
  await fs.mkdir(repoB, { recursive: true })
  await fs.mkdir(join(multiDir, 'docs'), { recursive: true })
  initGit(repoA)
  initGit(repoB)

  const target = await resolveEditorTarget(multiDir, {
    workspaceId: 'ws-multi',
    targetMode: 'code-workspace',
    generatedDir,
  })

  assert.equal(target, join(generatedDir, 'ws-multi.code-workspace'))
  const manifest = JSON.parse(await fs.readFile(target, 'utf8'))
  assert.deepEqual(manifest, {
    folders: [
      { name: 'service-a', path: repoA },
      { name: 'service-b', path: repoB },
    ],
  })
  // 原目录保持干净，没有被写入额外文件。
  assert.deepEqual((await fs.readdir(multiDir)).sort(), ['docs', 'service-a', 'service-b'])

  // directory 模式的编辑器（如 Zed）仍然打开父目录本身。
  const dirTarget = await resolveEditorTarget(multiDir, {
    workspaceId: 'ws-multi',
    targetMode: 'directory',
    generatedDir,
  })
  assert.equal(dirTarget, multiDir)
})

test('已有 workspace.code-workspace 或唯一自定义 .code-workspace 时优先复用，单 Git 根直接打开目录', async t => {
  const root = await tempDir(t)
  const generatedDir = join(root, 'generated')

  // 1) 单 Git 根直接返回目录
  const singleRepo = join(root, 'single-repo')
  await fs.mkdir(singleRepo)
  initGit(singleRepo)
  assert.equal(await resolveEditorTarget(singleRepo, { workspaceId: 'ws-single', targetMode: 'code-workspace', generatedDir }), singleRepo)

  // 2) 根目录已有唯一自定义 *.code-workspace 时优先使用
  const customDir = join(root, 'custom-ws')
  await fs.mkdir(customDir)
  const customFile = join(customDir, 'team.code-workspace')
  await fs.writeFile(customFile, '{"folders":[]}')
  assert.equal(await resolveEditorTarget(customDir, { workspaceId: 'ws-custom', targetMode: 'code-workspace', generatedDir }), customFile)

  // 3) 根目录同时有 workspace.code-workspace 时优先级最高
  const primaryFile = join(customDir, 'workspace.code-workspace')
  await fs.writeFile(primaryFile, '{"folders":[]}')
  assert.equal(await resolveEditorTarget(customDir, { workspaceId: 'ws-custom', targetMode: 'code-workspace', generatedDir }), primaryFile)
})

test('支持通过自定义配置文件扩展新编辑器或覆盖内置定义', async t => {
  const root = await tempDir(t)
  const configFile = join(root, 'panel-editors.json')

  const defaults = await loadEditorRegistry(configFile)
  assert.equal(defaults.length, BUILTIN_EDITORS.length)
  assert.equal(defaults.find(item => item.id === 'winc')?.target, 'code-workspace')
  assert.equal(defaults.find(item => item.id === 'winc')?.openMode, 'cli-when-running')

  await fs.writeFile(configFile, JSON.stringify({
    editors: [
      {
        id: 'sublime',
        name: 'Sublime Text',
        bundleIds: ['com.sublimetext.4'],
        target: 'directory',
        cli: 'path:subl',
        followArgs: ['{target}'],
      },
      { id: 'invalid id!', name: 'Bad', bundleIds: ['com.bad'] },
    ],
  }))
  const merged = await loadEditorRegistry(configFile)
  const sublime = merged.find(item => item.id === 'sublime')
  assert.ok(sublime)
  assert.equal(sublime.name, 'Sublime Text')
  assert.deepEqual(sublime.follow.args({ target: '/tmp/a' }), ['/tmp/a'])
  assert.equal(merged.some(item => item.id === 'invalid id!'), false)
})
