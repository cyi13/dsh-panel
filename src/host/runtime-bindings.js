import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import net from 'node:net'
import { dirname, join } from 'node:path'
import { isValidTemplateId } from './runtime-templates.js'

export const DEFAULT_PORT_MIN = 28000
export const DEFAULT_PORT_MAX = 29999

// WHATWG Fetch 浏览器非安全端口中的高位常见项（1024 以上）
const UNSAFE_BROWSER_PORTS = new Set([
  1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061,
  6000, 6566, 6665, 6666, 6667, 6668, 6669, 6697, 10080,
])

const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/
const PROJECT_NAME = /^[a-z0-9][a-z0-9_-]*$/

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isText(value) {
  return typeof value === 'string' && value.trim() !== ''
}

export class RuntimeBindingError extends Error {
  constructor(code, message, extra = {}) {
    super(message)
    this.name = 'RuntimeBindingError'
    this.code = code
    Object.assign(this, extra)
  }
}

export function validateRuntimePort(port) {
  const num = typeof port === 'string' && /^\d+$/.test(port.trim()) ? Number(port.trim()) : port
  if (!Number.isInteger(num) || num < 1024 || num > 65535) {
    throw new RuntimeBindingError('invalid_port', '端口号必须是 1024 到 65535 之间的整数。')
  }
  if (UNSAFE_BROWSER_PORTS.has(num)) {
    throw new RuntimeBindingError('unsafe_port', `端口 ${num} 属于浏览器限制端口，请改用其他端口。`)
  }
  return num
}

export function deriveProjectName(workspaceId) {
  if (!isText(workspaceId)) throw new RuntimeBindingError('invalid_workspace', '工作区标识无效。')
  const normalized = workspaceId.trim()
  const hash = createHash('sha256').update(normalized).digest('hex').slice(0, 8)
  const slug = normalized.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20)
  return slug ? `dsh-${slug}-${hash}` : `dsh-${hash}`
}

export function probeTcpPort(port, host = '127.0.0.1') {
  return new Promise(resolve => {
    const server = net.createServer()
    server.unref()
    server.once('error', () => resolve(false))
    server.once('listening', () => {
      server.close(() => resolve(true))
    })
    server.listen({ port, host, exclusive: true })
  })
}

export function findBoundPortConflicts(bindings, port, excludeWorkspaceId) {
  const conflicts = []
  for (const [workspaceId, binding] of Object.entries(bindings ?? {})) {
    if (workspaceId === excludeWorkspaceId) continue
    if (binding?.port === port) conflicts.push(workspaceId)
  }
  return conflicts
}

export async function suggestRuntimePort({
  bindings = {},
  excludeWorkspaceId,
  minPort = DEFAULT_PORT_MIN,
  maxPort = DEFAULT_PORT_MAX,
  probe = probeTcpPort,
  signal,
} = {}) {
  const reserved = new Set()
  for (const [workspaceId, binding] of Object.entries(bindings)) {
    if (workspaceId === excludeWorkspaceId) continue
    if (Number.isInteger(binding?.port)) reserved.add(binding.port)
  }
  for (let port = minPort; port <= maxPort; port += 1) {
    signal?.throwIfAborted()
    if (reserved.has(port) || UNSAFE_BROWSER_PORTS.has(port)) continue
    if (await probe(port)) return port
  }
  throw new RuntimeBindingError('no_available_port', `未能在高位端口段 ${minPort}-${maxPort} 探测到可用端口。`)
}

function validateStoredBinding(binding) {
  if (!isRecord(binding)) return false
  if (!isValidTemplateId(binding.templateId)) return false
  if (typeof binding.projectName !== 'string' || !PROJECT_NAME.test(binding.projectName)) return false
  if (!Number.isInteger(binding.port) || binding.port < 1024 || binding.port > 65535) return false
  if (!Array.isArray(binding.selectedRepositories)) return false
  return binding.selectedRepositories.every(item =>
    isRecord(item)
    && typeof item.variable === 'string' && ENV_NAME.test(item.variable)
    && isText(item.repositoryId)
    && isText(item.commonDir))
}

export function createRuntimeBindingsStore({ file }) {
  let writeChain = Promise.resolve()

  async function readAll(signal) {
    try {
      const source = await fs.readFile(file, { encoding: 'utf8', signal })
      const parsed = JSON.parse(source)
      if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.bindings)) {
        throw new RuntimeBindingError('bindings_corrupt', '运行环境绑定文件格式无效。')
      }
      for (const binding of Object.values(parsed.bindings)) {
        if (!validateStoredBinding(binding)) {
          throw new RuntimeBindingError('bindings_corrupt', '运行环境绑定记录存在无效条目。')
        }
      }
      return parsed.bindings
    } catch (error) {
      if (error.code === 'ENOENT') return {}
      if (error instanceof RuntimeBindingError) throw error
      throw new RuntimeBindingError('bindings_read_failed', '无法读取运行环境绑定记录。')
    }
  }

  async function writeAtomic(next) {
    const parent = dirname(file)
    await fs.mkdir(parent, { recursive: true, mode: 0o700 })
    const temp = join(parent, `.runtime-bindings-${randomUUID()}.tmp`)
    try {
      await fs.writeFile(temp, `${JSON.stringify({ version: 1, bindings: next }, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
      await fs.rename(temp, file)
    } catch (error) {
      await fs.rm(temp, { force: true }).catch(() => {})
      throw new RuntimeBindingError('bindings_write_failed', '未能保存运行环境绑定记录。')
    }
  }

  function mutate(updater) {
    const run = async () => {
      const current = await readAll()
      const next = await updater(current)
      await writeAtomic(next)
      return next
    }
    writeChain = writeChain.then(run, run)
    return writeChain
  }

  return {
    readAll,
    async get(workspaceId, signal) {
      if (!isText(workspaceId)) return null
      const all = await readAll(signal)
      return Object.hasOwn(all, workspaceId) ? all[workspaceId] : null
    },
    async save(workspaceId, binding) {
      if (!isText(workspaceId)) throw new RuntimeBindingError('invalid_workspace', '工作区标识无效。')
      const record = {
        templateId: binding.templateId,
        projectName: binding.projectName ?? deriveProjectName(workspaceId),
        port: validateRuntimePort(binding.port),
        selectedRepositories: binding.selectedRepositories.map(({ variable, repositoryId, commonDir }) => ({
          variable,
          repositoryId,
          commonDir,
        })),
        updatedAt: new Date().toISOString(),
      }
      if (!validateStoredBinding(record)) {
        throw new RuntimeBindingError('invalid_binding', '运行环境绑定参数无效。')
      }
      await mutate(current => ({ ...current, [workspaceId]: record }))
      return record
    },
    async remove(workspaceId) {
      if (!isText(workspaceId)) return
      await mutate(current => {
        if (!Object.hasOwn(current, workspaceId)) return current
        const next = { ...current }
        delete next[workspaceId]
        return next
      })
    },
  }
}
