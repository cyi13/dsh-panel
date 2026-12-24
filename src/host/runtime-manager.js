import { spawn } from 'node:child_process'
import net from 'node:net'
import { inspectRepositoryIdentity } from './create-workspace.js'
import {
  deriveProjectName,
  findBoundPortConflicts,
  probeTcpPort,
  RuntimeBindingError,
  suggestRuntimePort,
  validateRuntimePort,
} from './runtime-bindings.js'
import {
  buildEntryUrl,
  inspectTemplateStaticPaths,
  isValidTemplateId,
  loadRuntimeTemplate,
  matchRuntimeTemplates,
  resolveTemplateRepositories,
} from './runtime-templates.js'
import { inspectWorkspaceRepositories } from './workspace-repos.js'

const MAX_STDERR_CHARS = 1500
const MAX_STDERR_LINES = 20
const MAX_LOG_CHARS = 8000
const SERVICE_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/

export class RuntimeError extends Error {
  constructor(code, message, extra = {}) {
    super(message)
    this.name = 'RuntimeError'
    this.code = code
    Object.assign(this, extra)
  }
}

function sanitizeText(text) {
  return String(text ?? '').replace(/((?:PASS|PASSWORD|SECRET|TOKEN|KEY)[A-Za-z0-9_]*[=: ]+)[^\s"']+/gi, '$1<REDACTED>')
}

function summarizeErrorOutput(stderr, stdout = '') {
  const combined = [stderr, stdout].filter(Boolean).join('\n').trim()
  if (!combined) return ''
  // 脱敏常见凭据片段，防止意外输出进前端或日志
  const sanitized = sanitizeText(combined)
  const lines = sanitized.split(/\r?\n/).filter(Boolean).slice(-MAX_STDERR_LINES)
  const text = lines.join('\n')
  return text.length > MAX_STDERR_CHARS ? `…${text.slice(-MAX_STDERR_CHARS)}` : text
}

function defaultRunDocker(args, { env, cwd, signal } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, {
      cwd,
      env: env ? { ...process.env, ...env } : process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      signal,
    })
    const stdout = []
    const stderr = []
    child.stdout.setEncoding('utf8').on('data', chunk => stdout.push(chunk))
    child.stderr.setEncoding('utf8').on('data', chunk => stderr.push(chunk))
    child.once('error', error => {
      if (signal?.aborted) reject(signal.reason)
      else reject(new RuntimeError('docker_unavailable', '无法调用本机 Docker，请确认 Docker / OrbStack 已启动。', { detail: error.message }))
    })
    child.once('close', code => {
      resolve({ code: code ?? 1, stdout: stdout.join(''), stderr: stderr.join('') })
    })
  })
}

function defaultCheckEntryReachable(port, host = '127.0.0.1', timeoutMs = 400) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host, port })
    let settled = false
    const finish = value => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(value)
    }
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
  })
}

export function parseComposePsJson(output) {
  const trimmed = (output ?? '').trim()
  if (!trimmed) return []
  const items = []
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed)
    if (Array.isArray(parsed)) items.push(...parsed)
  } else {
    for (const line of trimmed.split(/\r?\n/)) {
      const text = line.trim()
      if (!text) continue
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) items.push(...parsed)
      else if (parsed && typeof parsed === 'object') items.push(parsed)
    }
  }
  return items.map(item => ({
    service: String(item.Service ?? item.service ?? ''),
    name: String(item.Name ?? item.name ?? ''),
    state: String(item.State ?? item.state ?? '').toLowerCase(),
    status: String(item.Status ?? item.status ?? ''),
    health: String(item.Health ?? item.health ?? '').toLowerCase(),
  }))
}

export function createRuntimeManager({
  templatesRoot,
  homeDir,
  bindingsStore,
  workspaceRegistry,
  runDocker = defaultRunDocker,
  probePort = probeTcpPort,
  checkEntryReachable = defaultCheckEntryReachable,
  resolveIdentity = inspectRepositoryIdentity,
  inspectRepositories = inspectWorkspaceRepositories,
}) {
  const queues = new Map()
  const activeOps = new Map()
  const lastErrors = new Map()

  function enqueue(workspaceId, action, task) {
    const previous = queues.get(workspaceId) ?? Promise.resolve()
    const run = async () => {
      activeOps.set(workspaceId, action)
      try {
        return await task()
      } finally {
        if (activeOps.get(workspaceId) === action) activeOps.delete(workspaceId)
      }
    }
    const next = previous.then(run, run)
    queues.set(workspaceId, next)
    const cleanup = () => {
      if (queues.get(workspaceId) === next) queues.delete(workspaceId)
    }
    next.then(cleanup, cleanup)
    return next
  }

  function requireWorkspace(workspaceId) {
    const workspace = workspaceRegistry.get(workspaceId)
    if (!workspace) throw new RuntimeError('workspace_not_found', '找不到对应的 DSH 工作区。')
    return workspace
  }

  function workspaceDirectory(workspace) {
    return workspaceRegistry.environments.mainDirectory(workspace.defaultEnvironmentId)
  }

  async function inspectComposeProject(projectName, { all = true, signal } = {}) {
    const args = ['compose', '-p', projectName, 'ps', ...(all ? ['-a'] : []), '--format', 'json']
    const result = await runDocker(args, { signal })
    if (result.code !== 0) {
      throw new RuntimeError('compose_ps_failed', '无法查询容器状态。', {
        projectName,
        detail: summarizeErrorOutput(result.stderr, result.stdout),
      })
    }
    return parseComposePsJson(result.stdout)
  }

  async function inspectProjectVolumes(projectName, { signal } = {}) {
    const result = await runDocker([
      'volume', 'ls',
      '--filter', `label=com.docker.compose.project=${projectName}`,
      '--format', '{{.Name}}',
    ], { signal })
    if (result.code !== 0) return []
    return result.stdout.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  }

  async function resolveWorkspaceRepositoryMap(workspacePath, signal) {
    const discovered = await inspectRepositories(workspacePath, signal)
    const byId = new Map()
    for (const item of discovered) byId.set(item.repositoryId, item)
    return { discovered, byId }
  }

  async function inspectBindingValidity(workspace, binding, signal) {
    let template
    try {
      template = await loadRuntimeTemplate(templatesRoot, binding.templateId, { homeDir, signal })
    } catch {
      signal?.throwIfAborted()
      return {
        ok: false,
        code: 'template_unavailable',
        message: `已绑定的运行模板「${binding.templateId}」不存在或配置无效。`,
      }
    }

    const staticStatus = await inspectTemplateStaticPaths(template, homeDir)
    if (!staticStatus.ready) {
      const names = staticStatus.missing.map(item => item.variable).join('、')
      return {
        ok: false,
        template,
        code: 'static_path_missing',
        message: `缺少模板所需的本机静态目录：${names}。`,
        missingStaticPaths: staticStatus.missing,
      }
    }

    let templateRepos
    try {
      templateRepos = await resolveTemplateRepositories(template, { homeDir, signal, resolveIdentity })
    } catch {
      signal?.throwIfAborted()
      return {
        ok: false,
        template,
        code: 'base_repository_unavailable',
        message: `模板「${template.name}」预设的原始 Git 仓库不可用。`,
      }
    }

    let discoveredMap
    try {
      discoveredMap = (await resolveWorkspaceRepositoryMap(workspaceDirectory(workspace), signal)).byId
    } catch {
      signal?.throwIfAborted()
      return {
        ok: false,
        template,
        code: 'workspace_unavailable',
        message: '工作区目录当前不可访问。',
      }
    }

    const selectedByVariable = new Map()
    for (const selected of binding.selectedRepositories) {
      const templateRepo = templateRepos.repositories.find(item => item.variable === selected.variable)
      if (!templateRepo) {
        return {
          ok: false,
          template,
          code: 'template_changed',
          message: `模板「${template.name}」已不包含绑定变量 ${selected.variable}，请先停止并在确认后重新绑定。`,
        }
      }
      if (templateRepo.commonDir !== selected.commonDir) {
        return {
          ok: false,
          template,
          code: 'template_changed',
          message: `模板「${template.name}」中 ${selected.variable} 指向的原始仓库已变化，请核对后重新绑定。`,
        }
      }
      const discovered = discoveredMap.get(selected.repositoryId)
      if (!discovered || !discovered.path) {
        return {
          ok: false,
          template,
          code: 'worktree_missing',
          message: `已选需求 Worktree「${selected.repositoryId}」缺失或不可访问，已拒绝启动（不会回退到基础仓库）。`,
        }
      }
      let identity
      try {
        identity = await resolveIdentity(discovered.path, { signal })
      } catch {
        signal?.throwIfAborted()
        return {
          ok: false,
          template,
          code: 'worktree_missing',
          message: `已选需求 Worktree「${selected.repositoryId}」不再是有效的 Git 工作树，已拒绝启动（不会回退到基础仓库）。`,
        }
      }
      if (identity.commonDir !== selected.commonDir) {
        return {
          ok: false,
          template,
          code: 'worktree_mismatch',
          message: `工作区目录「${selected.repositoryId}」与模板预设原始仓库不同源，已拒绝启动（不会回退到基础仓库）。`,
        }
      }
      selectedByVariable.set(selected.variable, {
        variable: selected.variable,
        repositoryId: selected.repositoryId,
        worktreePath: identity.path,
        selectedName: identity.name,
      })
    }

    const env = { DSH_PORT: String(binding.port) }
    const mounts = []
    for (const repo of templateRepos.repositories) {
      const picked = selectedByVariable.get(repo.variable)
      env[repo.variable] = picked ? picked.worktreePath : repo.fullPath
      mounts.push({
        variable: repo.variable,
        name: repo.name,
        source: picked ? 'worktree' : 'base',
        ...(picked ? { repositoryId: picked.repositoryId } : {}),
      })
    }
    for (const item of template.staticPaths) {
      env[item.variable] = item.fullPath
    }

    return { ok: true, template, env, mounts }
  }

  async function previewByPaths(repositoryPaths, { excludeWorkspaceId, signal } = {}) {
    const match = await matchRuntimeTemplates({
      templatesRoot,
      homeDir,
      repositoryPaths,
      signal,
      resolveIdentity,
    })
    const bindings = await bindingsStore.readAll(signal)
    let suggestedPort = null
    let portError = null
    if (match.candidates.length > 0) {
      try {
        suggestedPort = await suggestRuntimePort({ bindings, excludeWorkspaceId, probe: probePort, signal })
      } catch (error) {
        portError = error.message
      }
    }
    return {
      status: match.status,
      recommendedId: match.recommendedId,
      candidates: match.candidates,
      invalid: match.invalid,
      unavailable: match.unavailable,
      selectedRepositories: match.selected.map(({ name }) => ({ name })),
      suggestedPort,
      portError,
    }
  }

  async function previewForWorkspace(workspaceId, signal) {
    const workspace = requireWorkspace(workspaceId)
    const { discovered } = await resolveWorkspaceRepositoryMap(workspaceDirectory(workspace), signal)
    const paths = discovered.filter(item => item.path !== null).map(item => item.path)
    const preview = await previewByPaths(paths, { excludeWorkspaceId: workspaceId, signal })
    const existing = await bindingsStore.get(workspaceId, signal)
    return {
      ...preview,
      currentBinding: existing ? { templateId: existing.templateId, port: existing.port, projectName: existing.projectName } : null,
    }
  }

  async function bindWorkspace(workspaceId, { templateId, port }, { createdRepositories, signal } = {}) {
    return enqueue(workspaceId, 'binding', async () => {
      const workspace = requireWorkspace(workspaceId)
      const existing = await bindingsStore.get(workspaceId)

      if (templateId === null) {
        if (!existing) return { state: 'unbound', binding: null }
        let containers = []
        try { containers = await inspectComposeProject(existing.projectName, { all: true }) } catch { /* 留给下面判断 */ }
        if (containers.some(item => item.state === 'running')) {
          throw new RuntimeError('runtime_running', '请先停止运行中的容器后再解除绑定。')
        }
        await bindingsStore.remove(workspaceId)
        lastErrors.delete(workspaceId)
        return { state: 'unbound', binding: null }
      }

      if (!isValidTemplateId(templateId)) {
        throw new RuntimeError('invalid_template', '所选运行环境模板无效。')
      }

      // 已有绑定时，运行中禁止改绑；切换成不同模板前要求先移除旧项目容器，防止产生孤儿容器。
      if (existing) {
        let containers = []
        try { containers = await inspectComposeProject(existing.projectName, { all: true }) } catch { containers = [] }
        if (containers.some(item => item.state === 'running')) {
          throw new RuntimeError('runtime_running', '容器正在运行，请先停止后再更改绑定。')
        }
        if (existing.templateId !== templateId && containers.length > 0) {
          throw new RuntimeError('runtime_not_removed', '切换模板前请先点击「移除环境」清理旧模板创建的容器与卷。')
        }
      }

      let template
      try {
        template = await loadRuntimeTemplate(templatesRoot, templateId, { homeDir, signal })
      } catch {
        throw new RuntimeError('template_unavailable', `模板「${templateId}」不存在或配置无效。`)
      }
      const templateRepos = await resolveTemplateRepositories(template, { homeDir, signal, resolveIdentity })
        .catch(() => { throw new RuntimeError('base_repository_unavailable', `模板「${template.name}」预设的原始 Git 仓库不可用。`) })

      const repoEntries = createdRepositories
        ? createdRepositories.map(item => ({ repositoryId: item.name, path: item.path, commonDir: item.commonDir }))
        : (await resolveWorkspaceRepositoryMap(workspaceDirectory(workspace), signal)).discovered
            .filter(item => item.path !== null)
            .map(item => ({ repositoryId: item.repositoryId, path: item.path }))

      if (repoEntries.length === 0) {
        throw new RuntimeError('no_repositories', '工作区内没有可绑定的 Git 仓库。')
      }

      const selectedRepositories = []
      const seenCommonDirs = new Set()
      for (const entry of repoEntries) {
        const commonDir = entry.commonDir ?? (await resolveIdentity(entry.path, { signal })).commonDir
        if (seenCommonDirs.has(commonDir)) {
          throw new RuntimeError('duplicate_repository', '工作区包含指向同一原始 Git 仓库的重复目录，无法绑定运行环境。')
        }
        seenCommonDirs.add(commonDir)
        const matched = templateRepos.byCommonDir.get(commonDir)
        if (!matched) {
          throw new RuntimeError('template_mismatch', `模板「${template.name}」未覆盖工作区仓库「${entry.repositoryId}」。`)
        }
        selectedRepositories.push({
          variable: matched.variable,
          repositoryId: entry.repositoryId,
          commonDir,
        })
      }

      const allBindings = await bindingsStore.readAll(signal)
      const resolvedPort = port === undefined || port === null || port === ''
        ? (existing?.port ?? await suggestRuntimePort({ bindings: allBindings, excludeWorkspaceId: workspaceId, probe: probePort, signal }))
        : validateRuntimePort(port)

      const record = await bindingsStore.save(workspaceId, {
        templateId: template.id,
        projectName: existing?.projectName ?? deriveProjectName(workspaceId),
        port: resolvedPort,
        selectedRepositories,
      })
      lastErrors.delete(workspaceId)
      return {
        binding: record,
        portConflicts: findBoundPortConflicts(allBindings, resolvedPort, workspaceId),
      }
    })
  }

  async function getStatus(workspaceId, signal) {
    const workspace = requireWorkspace(workspaceId)
    const binding = await bindingsStore.get(workspaceId, signal)
    const busyAction = activeOps.get(workspaceId) ?? null
    if (!binding) {
      return {
        state: 'unbound',
        busyAction,
        binding: null,
        containers: [],
        entryReachable: null,
        configError: null,
        lastError: null,
      }
    }

    const validity = await inspectBindingValidity(workspace, binding, signal)
    const template = validity.template ?? null
    const entries = (template?.entries ?? []).map(entry => ({
      ...entry,
      url: buildEntryUrl(entry, binding.port),
    }))

    let containers = []
    let dockerError = null
    try {
      containers = await inspectComposeProject(binding.projectName, { all: true, signal })
    } catch (error) {
      signal?.throwIfAborted()
      dockerError = error
    }

    const runningContainers = containers.filter(item => item.state === 'running')
    const hasRunning = runningContainers.length > 0
    let entryReachable = null
    if (hasRunning) {
      entryReachable = await checkEntryReachable(binding.port)
    }

    const lastError = lastErrors.get(workspaceId) ?? null
    let state
    if (busyAction === 'starting') state = 'starting'
    else if (!validity.ok) state = 'unavailable'
    else if (hasRunning) state = 'running'
    else if (lastError) state = 'failed'
    else state = 'stopped'

    const allBindings = await bindingsStore.readAll(signal)
    const boundConflicts = findBoundPortConflicts(allBindings, binding.port, workspaceId)
      .map(id => workspaceRegistry.get(id)?.title ?? id)

    return {
      state,
      busyAction,
      binding: {
        templateId: binding.templateId,
        templateName: template?.name ?? binding.templateId,
        projectName: binding.projectName,
        port: binding.port,
        mounts: validity.mounts ?? binding.selectedRepositories.map(item => ({
          variable: item.variable,
          name: item.repositoryId,
          source: 'worktree',
          repositoryId: item.repositoryId,
        })),
        entries,
        portConflicts: boundConflicts,
      },
      containers,
      hasContainers: containers.length > 0,
      runningCount: runningContainers.length,
      entryReachable,
      dockerError: dockerError ? { code: dockerError.code, message: dockerError.message, detail: dockerError.detail } : null,
      configError: validity.ok ? null : {
        code: validity.code,
        message: validity.message,
        missingStaticPaths: validity.missingStaticPaths,
      },
      lastError,
    }
  }

  async function start(workspaceId) {
    return enqueue(workspaceId, 'starting', async () => {
      const workspace = requireWorkspace(workspaceId)
      const binding = await bindingsStore.get(workspaceId)
      if (!binding) throw new RuntimeError('runtime_unbound', '当前工作区尚未绑定运行环境模板。')

      const validity = await inspectBindingValidity(workspace, binding)
      if (!validity.ok) {
        const failure = {
          code: validity.code,
          message: validity.message,
          projectName: binding.projectName,
          detail: '',
          at: new Date().toISOString(),
        }
        lastErrors.set(workspaceId, failure)
        throw new RuntimeError(validity.code, validity.message, { projectName: binding.projectName })
      }

      // 若项目当前未处于运行状态，启动前明确校验端口冲突，绝不自动换号。
      let currentContainers = []
      try {
        currentContainers = await inspectComposeProject(binding.projectName, { all: true })
      } catch (error) {
        const failure = {
          code: error.code ?? 'docker_unavailable',
          message: error.message,
          projectName: binding.projectName,
          detail: error.detail ?? '',
          at: new Date().toISOString(),
        }
        lastErrors.set(workspaceId, failure)
        throw error
      }

      const alreadyRunning = currentContainers.some(item => item.state === 'running')
      if (!alreadyRunning) {
        const allBindings = await bindingsStore.readAll()
        const conflicts = findBoundPortConflicts(allBindings, binding.port, workspaceId)
        const portFree = await probePort(binding.port)
        if (!portFree) {
          const conflictNames = conflicts.map(id => workspaceRegistry.get(id)?.title ?? id)
          const hint = conflictNames.length > 0
            ? `端口 ${binding.port} 已被占用（关联工作区：${conflictNames.join('、')}），请停止冲突环境或在已停止状态下手动改绑端口。`
            : `宿主机端口 127.0.0.1:${binding.port} 已被其他进程占用，启动已中止（不会自动换号）。`
          const failure = {
            code: 'port_conflict',
            message: hint,
            projectName: binding.projectName,
            detail: '',
            at: new Date().toISOString(),
          }
          lastErrors.set(workspaceId, failure)
          throw new RuntimeError('port_conflict', hint, { projectName: binding.projectName })
        }
      }

      const result = await runDocker(
        ['compose', '-p', binding.projectName, '-f', validity.template.composePath, 'up', '-d'],
        { cwd: validity.template.directory, env: validity.env },
      )
      if (result.code !== 0) {
        const detail = summarizeErrorOutput(result.stderr, result.stdout)
        const failure = {
          code: 'compose_up_failed',
          message: `启动失败（项目 ${binding.projectName}，退出码 ${result.code}）。`,
          projectName: binding.projectName,
          detail,
          at: new Date().toISOString(),
        }
        lastErrors.set(workspaceId, failure)
        throw new RuntimeError('compose_up_failed', failure.message, { projectName: binding.projectName, detail })
      }

      lastErrors.delete(workspaceId)
      if (activeOps.get(workspaceId) === 'starting') activeOps.delete(workspaceId)
      return getStatus(workspaceId)
    })
  }

  async function stop(workspaceId) {
    return enqueue(workspaceId, 'stopping', async () => {
      requireWorkspace(workspaceId)
      const binding = await bindingsStore.get(workspaceId)
      if (!binding) throw new RuntimeError('runtime_unbound', '当前工作区尚未绑定运行环境模板。')

      // 仅按 -p <project> 停止，不传 -f <compose>，不依赖 Worktree 或模板仍存在。
      const result = await runDocker(['compose', '-p', binding.projectName, 'stop'])
      if (result.code !== 0) {
        const detail = summarizeErrorOutput(result.stderr, result.stdout)
        throw new RuntimeError('compose_stop_failed', `停止失败（项目 ${binding.projectName}）。`, {
          projectName: binding.projectName,
          detail,
        })
      }
      if (activeOps.get(workspaceId) === 'stopping') activeOps.delete(workspaceId)
      return getStatus(workspaceId)
    })
  }

  async function remove(workspaceId) {
    return enqueue(workspaceId, 'removing', async () => {
      requireWorkspace(workspaceId)
      const binding = await bindingsStore.get(workspaceId)
      if (!binding) throw new RuntimeError('runtime_unbound', '当前工作区尚未绑定运行环境模板。')

      // 仅按 -p <project> 移除当前项目的容器、网络与命名卷，不传 -f，不操作其他工作区。
      const result = await runDocker(['compose', '-p', binding.projectName, 'down', '-v'])
      if (result.code !== 0) {
        const detail = summarizeErrorOutput(result.stderr, result.stdout)
        throw new RuntimeError('compose_remove_failed', `移除运行环境失败（项目 ${binding.projectName}）。`, {
          projectName: binding.projectName,
          detail,
        })
      }
      lastErrors.delete(workspaceId)
      if (activeOps.get(workspaceId) === 'removing') activeOps.delete(workspaceId)
      return getStatus(workspaceId)
    })
  }

  async function logs(workspaceId, { service, tail = 80, signal } = {}) {
    requireWorkspace(workspaceId)
    const binding = await bindingsStore.get(workspaceId, signal)
    if (!binding) throw new RuntimeError('runtime_unbound', '当前工作区尚未绑定运行环境模板。')
    let targetService = ''
    if (service !== undefined && service !== null && String(service).trim() !== '') {
      targetService = String(service).trim()
      if (!SERVICE_NAME.test(targetService)) {
        throw new RuntimeError('invalid_service', '服务名格式无效。')
      }
    }
    const lineCount = Number.isInteger(tail) ? Math.min(Math.max(tail, 1), 200) : 80
    const args = ['compose', '-p', binding.projectName, 'logs', '--no-color', '--tail', String(lineCount)]
    if (targetService) args.push(targetService)
    const result = await runDocker(args, { signal })
    if (result.code !== 0) {
      const detail = summarizeErrorOutput(result.stderr, result.stdout)
      throw new RuntimeError('compose_logs_failed', `读取日志失败（项目 ${binding.projectName}）。`, {
        projectName: binding.projectName,
        detail,
      })
    }
    const combined = sanitizeText([result.stdout, result.stderr].filter(Boolean).join('\n').trim())
    const output = combined.length > MAX_LOG_CHARS ? `…${combined.slice(-MAX_LOG_CHARS)}` : combined
    return {
      projectName: binding.projectName,
      ...(targetService ? { service: targetService } : {}),
      tail: lineCount,
      logs: output,
    }
  }

  async function inspectCleanup(workspaceId, signal) {
    const binding = await bindingsStore.get(workspaceId, signal).catch(() => null)
    const projectName = binding?.projectName ?? deriveProjectName(workspaceId)
    if (!binding) {
      // 未绑定工作区快速检查是否残留历史项目容器或卷
      try {
        const [containers, volumes] = await Promise.all([
          inspectComposeProject(projectName, { all: true, signal }),
          inspectProjectVolumes(projectName, { signal }),
        ])
        if (containers.length === 0 && volumes.length === 0) return null
        return {
          bound: false,
          projectName,
          runningContainers: containers.filter(item => item.state === 'running').length,
          containers: containers.length,
          volumes: volumes.length,
          unavailable: false,
        }
      } catch {
        signal?.throwIfAborted()
        return null
      }
    }
    try {
      const [containers, volumes] = await Promise.all([
        inspectComposeProject(projectName, { all: true, signal }),
        inspectProjectVolumes(projectName, { signal }),
      ])
      return {
        bound: true,
        templateId: binding.templateId,
        port: binding.port,
        projectName,
        runningContainers: containers.filter(item => item.state === 'running').length,
        containers: containers.length,
        volumes: volumes.length,
        unavailable: false,
      }
    } catch {
      signal?.throwIfAborted()
      return {
        bound: true,
        templateId: binding.templateId,
        port: binding.port,
        projectName,
        runningContainers: null,
        containers: null,
        volumes: null,
        unavailable: true,
      }
    }
  }

  return {
    previewByPaths,
    previewForWorkspace,
    bindWorkspace,
    getStatus,
    start,
    stop,
    remove,
    logs,
    inspectCleanup,
  }
}

export { RuntimeBindingError }
