import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { constants as fsConstants } from 'node:fs'
import fs from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'
import { abortSignalOf, discoverWorkspaceRepositories } from './workspace-repos.js'

export const editorRoute = '/api/dsh-panel/editor'

const execFileAsync = promisify((file, args, options, callback) => execFile(file, args, options, callback))
const safeEnvKeys = ['HOME', 'PATH', 'USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'LANG', 'LC_ALL']
const editorIdPattern = /^[a-z0-9][a-z0-9_-]{0,31}$/

/**
 * Built-in macOS editor definitions.
 * Adding another editor only requires adding one declarative entry here (or in ~/DSH/panel-editors.json).
 */
export const BUILTIN_EDITORS = [
  {
    id: 'zed',
    name: 'Zed',
    bundleIds: ['dev.zed.Zed', 'dev.zed.Zed-Preview'],
    target: 'directory',
    openMode: 'bundle',
    follow: {
      cli: [{ kind: 'bundle', relativePath: 'Contents/MacOS/cli' }],
      // 多窗口模式：不传 --existing，已打开该目录时聚焦对应窗口，未打开时新开窗口而不覆写其他项目。
      args: ({ bundle, target }) => ['--zed', bundle, '--', target],
    },
  },
  {
    id: 'vscode',
    name: 'VS Code',
    bundleIds: ['com.microsoft.VSCode'],
    target: 'code-workspace',
    openMode: 'bundle',
    // 多窗口模式：通过 macOS LaunchServices (open -b) 先激活应用再投递 open-file，
    // 已打开的工作区稳定置顶对应窗口，未打开的工作区新开窗口不覆写其他项目。
    follow: { mode: 'open' },
  },
  {
    id: 'winc',
    name: 'Winc',
    bundleIds: ['com.deeix.winc'],
    target: 'code-workspace',
    openMode: 'cli-when-running',
    follow: {
      cli: [{ kind: 'path', name: 'winc' }],
      args: ({ target }) => [target],
    },
  },
  {
    id: 'cursor',
    name: 'Cursor',
    bundleIds: ['com.todesktop.230313mzl4w4u92'],
    target: 'code-workspace',
    openMode: 'bundle',
    follow: { mode: 'open' },
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    bundleIds: ['com.exafunction.windsurf'],
    target: 'code-workspace',
    openMode: 'bundle',
    follow: { mode: 'open' },
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    bundleIds: ['com.google.antigravity'],
    target: 'code-workspace',
    openMode: 'bundle',
    follow: { mode: 'open' },
  },
  {
    id: 'trae',
    name: 'Trae',
    bundleIds: ['com.trae.app'],
    target: 'code-workspace',
    openMode: 'bundle',
    follow: { mode: 'open' },
  },
]

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isText(value) {
  return typeof value === 'string' && value.trim() !== ''
}

function parseCustomCli(spec) {
  if (!isText(spec)) return null
  const value = spec.trim()
  if (value.startsWith('bundle:')) {
    const relativePath = value.slice('bundle:'.length).trim()
    if (!relativePath || isAbsolute(relativePath) || relativePath.includes('..')) return null
    return { kind: 'bundle', relativePath }
  }
  if (value.startsWith('path:')) {
    const name = value.slice('path:'.length).trim()
    if (!/^[A-Za-z0-9._-]+$/.test(name)) return null
    return { kind: 'path', name }
  }
  if (isAbsolute(value) && !value.includes('\0')) return { kind: 'absolute', path: value }
  return null
}

function normalizeCustomEditor(raw) {
  if (!isRecord(raw)) return null
  if (typeof raw.id !== 'string' || !editorIdPattern.test(raw.id)) return null
  if (!isText(raw.name) || !Array.isArray(raw.bundleIds)) return null
  const bundleIds = raw.bundleIds.filter(id => isText(id)).map(id => id.trim())
  if (bundleIds.length === 0) return null
  const target = raw.target === 'code-workspace' ? 'code-workspace' : 'directory'
  const openMode = raw.openMode === 'cli-when-running' ? 'cli-when-running' : 'bundle'
  const cliSpec = parseCustomCli(raw.cli)
  const followArgs = Array.isArray(raw.followArgs) && raw.followArgs.every(item => typeof item === 'string')
    ? raw.followArgs
    : ['{target}']
  const follow = raw.followMode === 'open'
    ? { mode: 'open' }
    : cliSpec ? {
      cli: [cliSpec],
      args: ({ bundle, target: targetPath }) => followArgs.map(arg => arg
        .replaceAll('{target}', targetPath)
        .replaceAll('{bundle}', bundle ?? '')),
    } : null
  return { id: raw.id, name: raw.name.trim(), bundleIds, target, openMode, follow }
}

/** Load built-in editors merged with optional user-defined editors from ~/DSH/panel-editors.json. */
export async function loadEditorRegistry(configFile = join(homedir(), 'DSH', 'panel-editors.json')) {
  const map = new Map(BUILTIN_EDITORS.map(item => [item.id, item]))
  try {
    await fs.access(configFile, fsConstants.R_OK)
    const source = await fs.readFile(configFile, 'utf8')
    const parsed = JSON.parse(source)
    const entries = Array.isArray(parsed) ? parsed : isRecord(parsed) && Array.isArray(parsed.editors) ? parsed.editors : []
    for (const raw of entries) {
      const normalized = normalizeCustomEditor(raw)
      if (normalized) map.set(normalized.id, normalized)
    }
  } catch {
    // 自定义编辑器文件不存在或格式损坏时退回内置列表，不阻塞正常使用。
  }
  return [...map.values()]
}

function buildInstalledProbeScript(registry) {
  const entries = registry.map(({ id, bundleIds }) => ({ id, bundleIds }))
  return `
ObjC.import('AppKit');
const registry = ${JSON.stringify(entries)};
function findInstalled(bundleIds) {
  for (const bid of bundleIds) {
    const url = $.NSWorkspace.sharedWorkspace.URLForApplicationWithBundleIdentifier(bid);
    if (url && url.path) return { bundleId: bid, bundle: ObjC.unwrap(url.path) };
  }
  return null;
}
const result = {};
for (const item of registry) result[item.id] = findInstalled(item.bundleIds);
JSON.stringify({ installed: result });
`
}

function buildVisibilityProbeScript(registry) {
  const byBundleId = {}
  for (const item of registry) {
    for (const bid of item.bundleIds) byBundleId[bid] = item.id
  }
  return `
ObjC.import('AppKit');
ObjC.import('CoreGraphics');
const bundleToEditor = ${JSON.stringify(byBundleId)};
const screens = $.NSScreen.screens;
function visibleEditor() {
  const list = $.CGWindowListCopyWindowInfo($.kCGWindowListOptionOnScreenOnly | $.kCGWindowListExcludeDesktopElements, 0);
  const windows = ObjC.deepUnwrap(ObjC.castRefToObject(list));
  if (!Array.isArray(windows)) return null;
  const ordinary = windows.filter(w => w.kCGWindowLayer === 0 && w.kCGWindowAlpha > 0
    && w.kCGWindowBounds?.Width > 0 && w.kCGWindowBounds?.Height > 0);
  const [front, ...behind] = ordinary;
  if (!front || front.kCGWindowOwnerPID !== Number($.NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier)) return null;
  const frame = front.kCGWindowBounds;
  const displays = [];
  for (let i = 0; i < Number(screens.count); i++) {
    const id = Number(ObjC.unwrap(screens.objectAtIndex(i).deviceDescription.objectForKey('NSScreenNumber')));
    displays.push($.CGDisplayBounds(id));
  }
  if (displays.length === 0) return null;
  const beside = behind.find(({ kCGWindowBounds: b }) => displays.some(d => {
    const x = Math.max(b.X, d.origin.x), y = Math.max(b.Y, d.origin.y);
    const right = Math.min(b.X + b.Width, d.origin.x + d.size.width);
    const bottom = Math.min(b.Y + b.Height, d.origin.y + d.size.height);
    return x < right && y < bottom && (x < frame.X || y < frame.Y ||
      right > frame.X + frame.Width || bottom > frame.Y + frame.Height);
  }));
  if (!beside) return null;
  const app = $.NSRunningApplication.runningApplicationWithProcessIdentifier(beside.kCGWindowOwnerPID);
  const id = ObjC.unwrap(app.bundleIdentifier);
  const editor = bundleToEditor[id] ?? null;
  return editor ? { editor, bundleId: id, bundle: ObjC.unwrap(app.bundleURL.path) } : null;
}
function runningEditors() {
  const apps = $.NSWorkspace.sharedWorkspace.runningApplications;
  const found = [];
  for (let i = 0; i < Number(apps.count); i++) {
    const app = apps.objectAtIndex(i);
    const id = ObjC.unwrap(app.bundleIdentifier);
    const editor = bundleToEditor[id] ?? null;
    if (editor && Number(app.activationPolicy) === 0) found.push({ editor, bundleId: id, bundle: ObjC.unwrap(app.bundleURL.path) });
  }
  return found;
}
JSON.stringify({ screenCount: Number(screens.count), visible: visibleEditor(), running: runningEditors() });
`
}

async function isExecutable(path) {
  try {
    await fs.access(path, fsConstants.X_OK)
    return true
  } catch {
    return false
  }
}

async function resolveCli(editor, bundlePath) {
  if (!editor.follow?.cli?.length) return null
  for (const source of editor.follow.cli) {
    if (source.kind === 'bundle') {
      if (!isText(bundlePath) || !isAbsolute(bundlePath)) continue
      const candidate = join(bundlePath, source.relativePath)
      if (await isExecutable(candidate)) return candidate
    } else if (source.kind === 'absolute') {
      if (await isExecutable(source.path)) return source.path
    } else if (source.kind === 'path') {
      const dirs = [
        ...(process.env.PATH ?? '').split(':').filter(Boolean),
        '/usr/local/bin', '/opt/homebrew/bin', join(homedir(), '.local', 'bin'),
      ]
      const seen = new Set()
      for (const dir of dirs) {
        const candidate = join(dir, source.name)
        if (seen.has(candidate)) continue
        seen.add(candidate)
        if (await isExecutable(candidate)) return candidate
      }
    }
  }
  return null
}

async function ensureGeneratedCodeWorkspace(directory, repositories, { workspaceId, generatedDir }) {
  const safeId = isText(workspaceId) && /^[A-Za-z0-9._-]+$/.test(workspaceId)
    ? workspaceId
    : createHash('sha256').update(directory).digest('hex').slice(0, 16)
  const manifestPath = join(generatedDir, `${safeId}.code-workspace`)
  const content = `${JSON.stringify({
    folders: repositories.map(({ name, path }) => ({ name, path })),
  }, null, 2)}\n`
  try {
    const existing = await fs.readFile(manifestPath, 'utf8')
    if (existing === content) return manifestPath
  } catch { /* 尚不存在或不可读时重新生成 */ }
  await fs.mkdir(generatedDir, { recursive: true, mode: 0o700 })
  const temp = join(generatedDir, `.${safeId}-${randomUUID()}.tmp`)
  try {
    await fs.writeFile(temp, content, { encoding: 'utf8', mode: 0o600 })
    await fs.rename(temp, manifestPath)
  } catch (error) {
    await fs.rm(temp, { force: true }).catch(() => {})
    throw error
  }
  return manifestPath
}

/**
 * Resolve the path passed to an editor for a registered workspace.
 * For `.code-workspace` compatible editors (VS Code, Winc, Cursor, etc.):
 * 1) Prefer an existing ordinary `workspace.code-workspace` in the workspace root;
 * 2) Otherwise prefer a unique `*.code-workspace` file in the workspace root;
 * 3) Otherwise, if the workspace root itself is not a Git repo but contains child Git repos,
 *    generate/update a multi-root `.code-workspace` file under `~/DSH/code-workspaces/` so the
 *    editor opens all child Git repositories in a single window without polluting the source folder.
 */
export async function resolveEditorTarget(directory, { workspaceId, targetMode, generatedDir = join(homedir(), 'DSH', 'code-workspaces'), signal } = {}) {
  if (targetMode !== 'code-workspace') return directory
  const primary = join(directory, 'workspace.code-workspace')
  const info = await fs.lstat(primary).catch(error => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  if (info !== null) {
    if (!info.isFile()) throw new Error('invalid workspace manifest file')
    return primary
  }

  // 如果工作区根目录有唯一一个自定义的 *.code-workspace 文件（普通文件），直接使用它。
  try {
    const entries = await fs.readdir(directory)
    const customFiles = entries.filter(name => name.endsWith('.code-workspace') && name !== 'workspace.code-workspace')
    if (customFiles.length === 1) {
      const candidate = join(directory, customFiles[0])
      const stat = await fs.lstat(candidate)
      if (stat.isFile()) return candidate
    }
  } catch { /* 忽略无法列出目录的情况，继续回退 */ }

  // 多仓库父目录（或位于子目录中的自建 worktree 工作区）自动生成多文件夹 .code-workspace。
  const repositories = await discoverWorkspaceRepositories(directory, signal)
  const isSingleRootRepo = repositories.length === 1 && repositories[0].repositoryId === '.'
  if (repositories.length > 0 && !isSingleRootRepo) {
    return ensureGeneratedCodeWorkspace(directory, repositories, { workspaceId, generatedDir })
  }
  return directory
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function failure(code) {
  return json({ state: 'error', code }, 500)
}

function scopedEnv() {
  return Object.fromEntries(safeEnvKeys
    .filter(name => process.env[name] !== undefined)
    .map(name => [name, process.env[name]]))
}

function isEditorRequest(data, validIds) {
  if (!isRecord(data)) return false
  if (data.action === 'capabilities') return Object.keys(data).length === 1
  if (!isText(data.workspaceId) || Object.keys(data).length !== 3) return false
  if (data.action === 'open') return typeof data.editor === 'string' && validIds.has(data.editor)
  return data.action === 'follow' && Array.isArray(data.editors) && data.editors.length > 0
    && data.editors.length <= validIds.size && data.editors.every(editor => validIds.has(editor))
    && new Set(data.editors).size === data.editors.length
}

async function launchFollow(editor, candidate, target, env, timeout) {
  if (editor.follow?.mode === 'open') {
    const bundleId = isText(candidate.bundleId) ? candidate.bundleId : editor.bundleIds[0]
    await execFileAsync('/usr/bin/open', ['-b', bundleId, target], { env, timeout })
    return true
  }
  const cli = await resolveCli(editor, candidate.bundle)
  if (cli === null) return false
  const args = editor.follow.args({ bundle: candidate.bundle, target })
  const options = {
    env: editor.follow.minimalPath ? { ...env, PATH: '/usr/bin:/bin' } : env,
    timeout,
  }
  await execFileAsync(cli, args, options)
  return true
}

export async function openDirectoryInEditor(directory, { editorId, configFile, signal } = {}) {
  if (process.platform !== 'darwin') throw new Error('unsupported_platform')
  const realDir = await fs.realpath(directory)
  if (!(await fs.stat(realDir)).isDirectory()) throw new Error('directory_unavailable')
  const editors = await loadEditorRegistry(configFile)
  const editor = editors.find(item => item.id === editorId) ?? editors[0]
  if (!editor) throw new Error('editor_unavailable')
  const env = scopedEnv()
  const options = { env, timeout: 5000 }
  let bundleId = editor.bundleIds[0]
  if (editor.bundleIds.length > 1) {
    try {
      const probe = JSON.parse(await execFileAsync('/usr/bin/osascript', ['-l', 'JavaScript', '-e', buildInstalledProbeScript([editor])], {
        env, signal, timeout: 2000,
      }))
      const installedId = probe?.installed?.[editor.id]?.bundleId
      if (isText(installedId)) bundleId = installedId
    } catch { /* 回退到首个默认 bundleId */ }
  }
  await execFileAsync('/usr/bin/open', ['-b', bundleId, realDir], options)
  return { editor: editor.id }
}

export function registerEditor(ctx, { editorConfigFile, generatedWorkspacesDir } = {}) {
  const registry = ctx.workspaceRegistry
  ctx.connection.fetch.register({
    path: editorRoute,
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      const signal = abortSignalOf(request.signal)
      const host = request.headers.get('host') ?? ''
      if (!/^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])(?::\d+)?$/i.test(host)) {
        return json({ state: 'error', code: 'local_only' }, 403)
      }
      const site = request.headers.get('sec-fetch-site')
      if (!request.headers.get('origin') || (site !== null && site !== 'same-origin')) {
        return json({ state: 'error', code: 'origin' }, 403)
      }
      if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return json({ state: 'error', code: 'content-type' }, 415)
      }
      let data
      try { data = await request.json() } catch { return json({ state: 'error', code: 'input' }, 400) }
      const editors = await loadEditorRegistry(editorConfigFile)
      const editorMap = new Map(editors.map(item => [item.id, item]))
      if (!isEditorRequest(data, editorMap)) return json({ state: 'error', code: 'input' }, 400)

      if (data.action === 'capabilities') {
        if (process.platform !== 'darwin') return json({ state: 'ready', editors: [] })
        try {
          const raw = await execFileAsync('/usr/bin/osascript', ['-l', 'JavaScript', '-e', buildInstalledProbeScript(editors)], {
            signal, timeout: 3000,
          })
          const parsed = JSON.parse(raw)
          const installed = isRecord(parsed?.installed) ? parsed.installed : {}
          const available = []
          for (const item of editors) {
            const match = installed[item.id]
            if (!isRecord(match) || !isText(match.bundle)) continue
            const canFollow = item.follow?.mode === 'open' ? true : (await resolveCli(item, match.bundle)) !== null
            available.push({ id: item.id, name: item.name, canFollow })
          }
          return json({ state: 'ready', editors: available })
        } catch {
          return json({ state: 'ready', editors: [] })
        }
      }

      const workspace = registry.get(data.workspaceId)
      if (!workspace) return json({ state: 'error', code: 'workspace_unavailable' }, 404)
      if (process.platform !== 'darwin') {
        return data.action === 'follow'
          ? json({ state: 'skipped' })
          : json({ state: 'error', code: 'unsupported_platform' }, 501)
      }

      try {
        const directory = await fs.realpath(registry.environments.mainDirectory(workspace.defaultEnvironmentId))
        if (!(await fs.stat(directory)).isDirectory()) return json({ state: 'error', code: 'workspace_unavailable' }, 404)
        const env = scopedEnv()
        const options = { env, timeout: 5000 }

        if (data.action === 'follow') {
          const probe = JSON.parse(await execFileAsync('/usr/bin/osascript', ['-l', 'JavaScript', '-e', buildVisibilityProbeScript(editors)], {
            env, signal, timeout: 2500,
          }))
          // 每次联动按当前逻辑屏幕数判断；单屏分屏或后台运行都不应抢走 DSH 焦点。
          if (!Number.isInteger(probe?.screenCount) || probe.screenCount < 1) return failure('editor-follow')
          if (probe.screenCount === 1) return json({ state: 'skipped', reason: 'single_screen' })
          // 优先旁边可见且在允许列表中的编辑器；若旁边露着的是其他编辑器，继续查找正在运行的目标编辑器。
          const visible = probe?.visible && data.editors.includes(probe.visible.editor) ? probe.visible : undefined
          const candidate = visible
            ?? (Array.isArray(probe?.running) ? probe.running.find(app => data.editors.includes(app.editor)) : undefined)
          if (!candidate) return json({ state: 'skipped' })
          const editor = editorMap.get(candidate.editor)
          if (!editor || !isText(candidate.bundle) || !isAbsolute(candidate.bundle)) return failure('editor-follow')
          const target = await resolveEditorTarget(directory, {
            workspaceId: data.workspaceId,
            targetMode: editor.target,
            generatedDir: generatedWorkspacesDir,
            signal,
          })
          signal?.throwIfAborted()
          const launched = await launchFollow(editor, candidate, target, env, 5000)
          return json({ state: launched ? 'ready' : 'skipped' })
        }

        const editor = editorMap.get(data.editor)
        const target = await resolveEditorTarget(directory, {
          workspaceId: data.workspaceId,
          targetMode: editor.target,
          generatedDir: generatedWorkspacesDir,
          signal,
        })
        signal?.throwIfAborted()

        if (editor.openMode === 'cli-when-running') {
          try {
            const probe = JSON.parse(await execFileAsync('/usr/bin/osascript', ['-l', 'JavaScript', '-e', buildVisibilityProbeScript([editor])], {
              env, signal, timeout: 2000,
            }))
            const running = probe?.visible?.editor === editor.id ? probe.visible
              : Array.isArray(probe?.running) ? probe.running.find(app => app.editor === editor.id) : null
            if (running && isText(running.bundle) && isAbsolute(running.bundle)) {
              const launched = await launchFollow(editor, running, target, env, 5000)
              if (launched) return json({ state: 'ready' })
            }
          } catch {
            // 运行探针或 CLI 切换失败时回退到 macOS open -b，确保手动打开始终可用。
          }
        }

        let bundleId = editor.bundleIds[0]
        if (editor.bundleIds.length > 1) {
          try {
            const probe = JSON.parse(await execFileAsync('/usr/bin/osascript', ['-l', 'JavaScript', '-e', buildInstalledProbeScript([editor])], {
              env, signal, timeout: 2000,
            }))
            const installedId = probe?.installed?.[editor.id]?.bundleId
            if (isText(installedId)) bundleId = installedId
          } catch { /* 回退到首个默认 bundleId */ }
        }
        await execFileAsync('/usr/bin/open', ['-b', bundleId, target], options)
        return json({ state: 'ready' })
      } catch {
        return failure(data.action === 'follow' ? 'editor-follow' : 'editor-open')
      }
    },
  })
}
