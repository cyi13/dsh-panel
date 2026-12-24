import { homedir } from 'node:os'
import { join } from 'node:path'
import { createWorkspace, inspectRepository, inspectWorkspaceCleanup, inspectWorkspaceCopy, WorkspaceCreateError } from './create-workspace.js'
import { editorRoute, openDirectoryInEditor, registerEditor } from './editors.js'
import { gitRoute, registerGit } from './git-actions.js'
import { createRepositoryCatalog, RepositoryCatalogError } from './repository-catalog.js'
import { createRuntimeBindingsStore, RuntimeBindingError } from './runtime-bindings.js'
import { createRuntimeManager, RuntimeError } from './runtime-manager.js'
import {
  deleteTemplate,
  importComposeDraft,
  listTemplatesDetailed,
  readTemplateForEdit,
  saveTemplate,
  TemplateStoreError,
  validateTemplateDraft,
} from './runtime-template-store.js'
import { isValidTemplateId, listRuntimeTemplates } from './runtime-templates.js'
import { registerRuntimeTools } from './runtime-tools.js'
import { abortSignalOf, createWorkspaceMeta } from './workspace-repos.js'

export const inject = ['workspaceRegistry', 'connection']
export const creationRoute = '/api/dsh-panel/creation'
export const runtimeRoute = '/api/dsh-panel/runtime'
export { editorRoute, gitRoute }

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function failure(code) {
  return json({ state: 'error', code }, 500)
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isText(value) {
  return typeof value === 'string' && value.trim() !== ''
}

async function parseTrustedPost(request, signal) {
  const site = request.headers.get('sec-fetch-site')
  if (!request.headers.get('origin') || (site !== null && site !== 'same-origin')) {
    return { error: json({ state: 'error', code: 'origin' }, 403) }
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return { error: json({ state: 'error', code: 'content-type' }, 415) }
  }
  let data
  try { data = await request.json() } catch { return { error: json({ state: 'error', code: 'input' }, 400) } }
  if (!isRecord(data)) return { error: json({ state: 'error', code: 'input' }, 400) }
  if (signal?.aborted) return { error: json({ state: 'error', code: 'cancelled' }, 400) }
  return { data }
}

function registerCreation(ctx, { workspaceMeta, runtimeManager, directory, runtimeTemplates }) {
  const registry = ctx.workspaceRegistry
  const root = join(directory, 'workspaces')
  const catalog = createRepositoryCatalog({ file: join(directory, 'workspace-repositories.json'), inspect: inspectRepository })

  // Exact Connection routes already enforce the Host/Origin policy and admit only owners.
  // This is a user-confirmed host operation, not an agent tool or an expansion of Session permissions.
  ctx.connection.fetch.register({
    path: creationRoute,
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      const signal = abortSignalOf(request.signal)
      const parsed = await parseTrustedPost(request, signal)
      if (parsed.error) return parsed.error
      const { data } = parsed
      try {
        switch (data.action) {
          case 'runtime-template-list': {
            if (Object.keys(data).length !== 1) return json({ state: 'error', code: 'input' }, 400)
            try {
              return json({ state: 'ready', ...await listRuntimeTemplates(runtimeTemplates, signal) })
            } catch {
              return failure('runtime-template-read')
            }
          }
          case 'catalog-list': return json({ state: 'ready', repositories: await catalog.list() })
          case 'catalog-add': return json({ state: 'ready', repositories: await catalog.add(data.path) })
          case 'catalog-scan': return json({ state: 'ready', ...await catalog.scan(data.path, signal) })
          case 'catalog-add-many': return json({ state: 'ready', repositories: await catalog.addMany(data.paths) })
          case 'catalog-remove': return json({ state: 'ready', repositories: await catalog.remove(data.path) })
          case 'cleanup-check': {
            if (!isText(data.workspaceId)) return json({ state: 'error', code: 'input' }, 400)
            const workspace = registry.get(data.workspaceId)
            if (!workspace) throw new WorkspaceCreateError('cleanup_unavailable')
            const directory = registry.environments.mainDirectory(workspace.defaultEnvironmentId)
            const report = await inspectWorkspaceCleanup(root, directory, {
              signal,
              async readRepositories() {
                const all = await workspaceMeta.readAll(signal)
                return Object.hasOwn(all, workspace.id) ? all[workspace.id]?.repositories : {}
              },
            })
            const runtime = await runtimeManager.inspectCleanup(workspace.id, signal)
            return json({ state: 'ready', ...report, ...(runtime ? { runtime } : {}) })
          }
          case 'copy-inspect': {
            if (!isText(data.workspaceId)) return json({ state: 'error', code: 'input' }, 400)
            const source = registry.get(data.workspaceId)
            if (!source) throw new WorkspaceCreateError('copy_unavailable')
            const directory = registry.environments.mainDirectory(source.defaultEnvironmentId)
            return json({ state: 'ready', title: source.title, repositories: await inspectWorkspaceCopy(root, directory) })
          }
          case 'inspect': return json({ state: 'ready', repository: await inspectRepository(data.path, { signal }) })
          case 'create': {
            let createdRepositories = []
            const workspace = await createWorkspace({
              root, name: data.name, repositories: data.repositories,
              syncRemoteBase: data.syncRemoteBase === true,
              // Registry publication is the commit point. Browser disconnects do not interrupt a started transaction.
              publish: async ({ path, name, repositories }) => {
                createdRepositories = repositories
                return (await registry.create(path, name)).id
              },
            })
            let metadataWarning = false
            try {
              await workspaceMeta.recordWorkspaceRepositories(
                workspace.workspaceId,
                createdRepositories.map(({ name, base }) => ({ key: name, baseBranch: base })),
              )
            } catch {
              metadataWarning = true
            }
            let runtimeBindingWarning = false
            if (isRecord(data.runtime) && isText(data.runtime.templateId)) {
              try {
                await runtimeManager.bindWorkspace(
                  workspace.workspaceId,
                  { templateId: data.runtime.templateId.trim(), port: data.runtime.port },
                  { createdRepositories },
                )
              } catch {
                runtimeBindingWarning = true
              }
            }
            return json({
              state: 'ready',
              workspace,
              ...(metadataWarning ? { metadataWarning: true } : {}),
              ...(runtimeBindingWarning ? { runtimeBindingWarning: true } : {}),
            }, 201)
          }
          default: return json({ state: 'error', code: 'input' }, 400)
        }
      } catch (error) {
        if (signal?.aborted) return json({ state: 'error', code: 'cancelled' }, 400)
        if (error instanceof WorkspaceCreateError) {
          return json({
            state: 'error', code: error.code, message: error.message, residual: error.residual,
            repository: error.repository, field: error.field,
          }, 400)
        }
        if (error instanceof RepositoryCatalogError) {
          const storageError = error.code === 'catalog_read' || error.code === 'catalog_write'
          return json({ state: 'error', code: error.code, message: error.message, repository: error.repository }, storageError ? 500 : 400)
        }
        if (error instanceof RuntimeError || error instanceof RuntimeBindingError) {
          return json({ state: 'error', code: error.code, message: error.message }, 400)
        }
        return failure('creation-failed')
      }
    },
  })
}

function registerRuntime(ctx, { runtimeManager, bindingsStore, runtimeTemplates, homeDir }) {
  ctx.connection.fetch.register({
    path: runtimeRoute,
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      const signal = abortSignalOf(request.signal)
      const parsed = await parseTrustedPost(request, signal)
      if (parsed.error) return parsed.error
      const { data } = parsed
      try {
        if (data.action === 'runtime-preview' && Array.isArray(data.repositories)) {
          if (!data.repositories.every(isText)) return json({ state: 'error', code: 'input' }, 400)
          return json({ state: 'ready', ...await runtimeManager.previewByPaths(data.repositories, { signal }) })
        }
        if (data.action === 'template-list') {
          return json({
            state: 'ready',
            ...await listTemplatesDetailed({
              templatesRoot: runtimeTemplates,
              homeDir,
              bindingsStore,
              workspaceRegistry: ctx.workspaceRegistry,
              signal,
            }),
          })
        }
        if (data.action === 'template-read') {
          if (!isText(data.id)) return json({ state: 'error', code: 'input' }, 400)
          return json({
            state: 'ready',
            template: await readTemplateForEdit({
              templatesRoot: runtimeTemplates,
              id: data.id.trim(),
              homeDir,
              bindingsStore,
              workspaceRegistry: ctx.workspaceRegistry,
              signal,
            }),
          })
        }
        if (data.action === 'template-validate') {
          return json({
            state: 'ready',
            ...await validateTemplateDraft({
              templatesRoot: runtimeTemplates,
              homeDir,
              draft: data.draft,
              signal,
            }),
          })
        }
        if (data.action === 'template-import-compose') {
          if (!isText(data.path)) return json({ state: 'error', code: 'input' }, 400)
          return json({
            state: 'ready',
            draft: await importComposeDraft(data.path.trim(), { homeDir, signal }),
          })
        }
        if (data.action === 'template-save') {
          const mode = data.mode === 'create' ? 'create' : 'edit'
          return json({
            state: 'ready',
            ...await saveTemplate({
              templatesRoot: runtimeTemplates,
              homeDir,
              draft: data.draft,
              mode,
              copyFromId: isText(data.copyFromId) ? data.copyFromId.trim() : undefined,
              bindingsStore,
              workspaceRegistry: ctx.workspaceRegistry,
            }),
          }, mode === 'create' ? 201 : 200)
        }
        if (data.action === 'template-delete') {
          if (!isText(data.id)) return json({ state: 'error', code: 'input' }, 400)
          return json({
            state: 'ready',
            ...await deleteTemplate({
              templatesRoot: runtimeTemplates,
              id: data.id.trim(),
              bindingsStore,
              workspaceRegistry: ctx.workspaceRegistry,
            }),
          })
        }
        if (data.action === 'template-open-dir') {
          if (!isText(data.id) || !isValidTemplateId(data.id.trim())) return json({ state: 'error', code: 'input' }, 400)
          const opened = await openDirectoryInEditor(join(runtimeTemplates, data.id.trim()), {
            editorId: isText(data.editor) ? data.editor.trim() : undefined,
            signal,
          })
          return json({ state: 'ready', ...opened })
        }
        if (!isText(data.workspaceId)) return json({ state: 'error', code: 'input' }, 400)
        const workspaceId = data.workspaceId.trim()
        switch (data.action) {
          case 'runtime-status':
            return json({ state: 'ready', runtime: await runtimeManager.getStatus(workspaceId, signal) })
          case 'runtime-preview':
            return json({ state: 'ready', ...await runtimeManager.previewForWorkspace(workspaceId, signal) })
          case 'runtime-bind': {
            const templateId = data.templateId === null ? null : isText(data.templateId) ? data.templateId.trim() : undefined
            if (templateId === undefined) return json({ state: 'error', code: 'input' }, 400)
            await runtimeManager.bindWorkspace(workspaceId, { templateId, port: data.port })
            return json({ state: 'ready', runtime: await runtimeManager.getStatus(workspaceId) })
          }
          case 'runtime-start':
            // 写操作不受浏览器断连中止，防止 Compose 启动被拦腰中断。
            return json({ state: 'ready', runtime: await runtimeManager.start(workspaceId) })
          case 'runtime-stop':
            return json({ state: 'ready', runtime: await runtimeManager.stop(workspaceId) })
          case 'runtime-remove':
            return json({ state: 'ready', runtime: await runtimeManager.remove(workspaceId) })
          default:
            return json({ state: 'error', code: 'input' }, 400)
        }
      } catch (error) {
        if (signal?.aborted && (data.action === 'runtime-status' || data.action === 'runtime-preview' || data.action === 'template-list' || data.action === 'template-read' || data.action === 'template-validate')) {
          return json({ state: 'error', code: 'cancelled' }, 400)
        }
        if (error instanceof TemplateStoreError) {
          return json({
            state: 'error',
            code: error.code,
            message: error.message,
            ...(error.errors ? { errors: error.errors } : {}),
            ...(error.warnings ? { warnings: error.warnings } : {}),
          }, 400)
        }
        if (error instanceof RuntimeError || error instanceof RuntimeBindingError) {
          const storageError = error.code === 'bindings_read_failed' || error.code === 'bindings_write_failed' || error.code === 'bindings_corrupt'
          return json({
            state: 'error',
            code: error.code,
            message: error.message,
            ...(error.projectName ? { projectName: error.projectName } : {}),
            ...(error.detail ? { detail: error.detail } : {}),
          }, storageError ? 500 : 400)
        }
        return failure('runtime-failed')
      }
    },
  })
}

export function apply(ctx) {
  const homeDir = homedir()
  const directory = join(homeDir, 'DSH')
  const runtimeTemplates = join(directory, 'runtime-templates')
  const workspaceMeta = createWorkspaceMeta({ file: join(directory, 'panel-meta.json') })
  const bindingsStore = createRuntimeBindingsStore({ file: join(directory, 'runtime-bindings.json') })
  const runtimeManager = createRuntimeManager({
    templatesRoot: runtimeTemplates,
    homeDir,
    bindingsStore,
    workspaceRegistry: ctx.workspaceRegistry,
  })
  registerCreation(ctx, { workspaceMeta, runtimeManager, directory, runtimeTemplates })
  registerRuntime(ctx, { runtimeManager, bindingsStore, runtimeTemplates, homeDir })
  registerRuntimeTools(ctx, { runtimeManager })
  registerEditor(ctx)
  registerGit(ctx, { workspaceMeta })
}
