import fs from 'node:fs/promises'
import { isAbsolute, relative } from 'node:path'

const EMPTY_PARAMETERS = {
  type: 'object',
  properties: {},
  additionalProperties: false,
}

const LOGS_PARAMETERS = {
  type: 'object',
  properties: {
    service: {
      type: 'string',
      description: 'Optional Compose service name in the current workspace runtime (for example: nginx, app, frontend). Omit to read logs from all services.',
    },
    tail: {
      type: 'integer',
      description: 'Optional number of recent log lines to return (default 80, clamped to 1-200).',
    },
  },
  additionalProperties: false,
}

const STATUS_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['workspaceTitle', 'state', 'entries', 'containers', 'mounts'],
  properties: {
    workspaceTitle: { type: 'string' },
    state: { type: 'string', enum: ['unbound', 'unavailable', 'stopped', 'starting', 'running', 'failed'] },
    templateId: { type: 'string' },
    templateName: { type: 'string' },
    projectName: { type: 'string' },
    port: { type: 'integer' },
    entryReachable: { type: 'boolean' },
    entries: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['url', 'service'],
        properties: {
          name: { type: 'string' },
          url: { type: 'string' },
          service: { type: 'string' },
        },
      },
    },
    containers: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['service', 'state', 'status'],
        properties: {
          service: { type: 'string' },
          state: { type: 'string' },
          status: { type: 'string' },
        },
      },
    },
    mounts: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'source'],
        properties: {
          name: { type: 'string' },
          source: { type: 'string', enum: ['worktree', 'base'] },
        },
      },
    },
    error: { type: 'string' },
    errorDetail: { type: 'string' },
    hint: { type: 'string' },
  },
}

const LOGS_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['projectName', 'tail', 'logs'],
  properties: {
    projectName: { type: 'string' },
    service: { type: 'string' },
    tail: { type: 'integer' },
    logs: { type: 'string' },
  },
}

async function canonicalPath(target) {
  if (typeof target !== 'string' || !isAbsolute(target)) return null
  try { return await fs.realpath(target) } catch { return target }
}

function isWithin(parent, child) {
  const diff = relative(parent, child)
  return diff === '' || (!diff.startsWith('..') && !isAbsolute(diff))
}

async function resolveCallerWorkspace(exec, workspaceRegistry) {
  const session = exec?.agent?.session
  if (!session) {
    throw new Error('dsh-panel 运行环境工具只能在 DSH 会话上下文中调用。')
  }
  const bySession = workspaceRegistry.resolveBySession(session.id)
  if (bySession) return bySession

  const cwd = await canonicalPath(session.header?.cwd)
  if (cwd) {
    let best = null
    let bestLength = -1
    let ambiguous = false
    for (const ws of workspaceRegistry.list()) {
      const wsPath = workspaceRegistry.environments.mainDirectory(ws.defaultEnvironmentId)
      if (!isWithin(wsPath, cwd)) continue
      if (wsPath.length > bestLength) {
        best = ws
        bestLength = wsPath.length
        ambiguous = false
      } else if (wsPath.length === bestLength) {
        ambiguous = true
      }
    }
    if (ambiguous) throw new Error('当前会话的目录匹配多个 DSH 工作区，无法确定要操作的运行环境。')
    if (best) return best
  }
  throw new Error('当前会话未关联到已登记的 DSH 工作区，无法操作运行环境。')
}

function projectStatusPayload(workspace, runtime) {
  const binding = runtime.binding
  const error = runtime.configError?.message ?? runtime.lastError?.message ?? runtime.dockerError?.message
  const errorDetail = runtime.lastError?.detail || runtime.dockerError?.detail || undefined
  const payload = {
    workspaceTitle: workspace.title ?? workspace.id,
    state: runtime.state,
    entries: (binding?.entries ?? []).map(item => ({
      ...(item.name ? { name: item.name } : {}),
      url: item.url,
      service: item.service,
    })),
    containers: (runtime.containers ?? []).map(item => ({
      service: item.service,
      state: item.state,
      status: item.status,
    })),
    mounts: (binding?.mounts ?? []).map(item => ({
      name: item.name,
      source: item.source,
    })),
  }
  if (binding) {
    payload.templateId = binding.templateId
    payload.templateName = binding.templateName
    payload.projectName = binding.projectName
    payload.port = binding.port
  }
  if (typeof runtime.entryReachable === 'boolean') payload.entryReachable = runtime.entryReachable
  if (error) payload.error = error
  if (errorDetail) payload.errorDetail = errorDetail
  if (runtime.state === 'unbound') {
    payload.hint = '当前工作区尚未在 dsh-panel 绑定运行环境模板，请提示用户在工作区环境区选择模板绑定。'
  } else if (runtime.state === 'stopped') {
    payload.hint = '当前运行环境已停止，可调用 panel_runtime_start 通过 dsh-panel 启动。'
  } else if (runtime.state === 'running') {
    payload.hint = '容器已启动；entryReachable 仅表示入口端口可连通，业务可用性请通过实际页面或接口核实。'
  }
  return payload
}

function renderJsonContent(_args, value) {
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
}

export function buildRuntimeTools({ workspaceRegistry, runtimeManager }) {
  return [
    {
      name: 'panel_runtime_status',
      description: 'Inspect the current workspace local Docker Compose runtime environment managed by dsh-panel. Returns binding state, template, public entry URLs (with fixed port), container statuses, mount sources (worktree vs base), and error summaries. Always call this before testing local web pages or APIs instead of inspecting Docker or compose files directly.',
      parameters: EMPTY_PARAMETERS,
      output: { schema: STATUS_OUTPUT_SCHEMA, render: renderJsonContent },
      isConcurrencySafe: () => true,
      presentCall: () => ({ card: 'generic', title: '查询当前工作区运行环境状态', kind: 'read' }),
      async execute(_args, exec) {
        const workspace = await resolveCallerWorkspace(exec, workspaceRegistry)
        const runtime = await runtimeManager.getStatus(workspace.id, exec.signal)
        return projectStatusPayload(workspace, runtime)
      },
    },
    {
      name: 'panel_runtime_start',
      description: 'Start the bound Docker Compose runtime environment for the current workspace through dsh-panel. Uses the workspace bound template, worktrees, and locked port; never falls back to base repos when a worktree is missing and never changes the port on conflict. Use this instead of running docker compose commands directly.',
      parameters: EMPTY_PARAMETERS,
      output: { schema: STATUS_OUTPUT_SCHEMA, render: renderJsonContent },
      presentCall: () => ({ card: 'generic', title: '通过 dsh-panel 启动当前工作区运行环境', kind: 'execute' }),
      async execute(_args, exec) {
        const workspace = await resolveCallerWorkspace(exec, workspaceRegistry)
        const runtime = await runtimeManager.start(workspace.id)
        return projectStatusPayload(workspace, runtime)
      },
    },
    {
      name: 'panel_runtime_stop',
      description: 'Stop the running Docker Compose containers for the current workspace through dsh-panel without removing volumes or affecting other workspaces. Use this instead of running docker stop/compose commands directly.',
      parameters: EMPTY_PARAMETERS,
      output: { schema: STATUS_OUTPUT_SCHEMA, render: renderJsonContent },
      presentCall: () => ({ card: 'generic', title: '通过 dsh-panel 停止当前工作区运行环境', kind: 'execute' }),
      async execute(_args, exec) {
        const workspace = await resolveCallerWorkspace(exec, workspaceRegistry)
        const runtime = await runtimeManager.stop(workspace.id)
        return projectStatusPayload(workspace, runtime)
      },
    },
    {
      name: 'panel_runtime_logs',
      description: 'Read recent sanitized logs from the current workspace Compose runtime services managed by dsh-panel (e.g. nginx, app, frontend) for troubleshooting 500/502 or startup errors, without direct Docker access.',
      parameters: LOGS_PARAMETERS,
      output: { schema: LOGS_OUTPUT_SCHEMA, render: renderJsonContent },
      isConcurrencySafe: () => true,
      presentCall: args => ({
        card: 'generic',
        title: args?.service ? `查看运行环境日志（${args.service}）` : '查看运行环境日志',
        kind: 'read',
      }),
      async execute(args, exec) {
        const workspace = await resolveCallerWorkspace(exec, workspaceRegistry)
        const service = typeof args?.service === 'string' ? args.service.trim() : undefined
        const tail = typeof args?.tail === 'number' && Number.isInteger(args.tail) ? args.tail : 80
        return runtimeManager.logs(workspace.id, { service, tail, signal: exec.signal })
      },
    },
  ]
}

export function registerRuntimeTools(ctx, { runtimeManager }) {
  if (typeof ctx.inject !== 'function') return
  ctx.inject(['tools'], toolCtx => {
    if (typeof toolCtx.tools?.register !== 'function') return
    const tools = buildRuntimeTools({ workspaceRegistry: ctx.workspaceRegistry, runtimeManager })
    for (const tool of tools) {
      toolCtx.tools.register(tool)
    }
  })
}
