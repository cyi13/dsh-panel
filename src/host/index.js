import { homedir } from 'node:os'
import { join } from 'node:path'
import { createWorkspace, inspectRepository, inspectWorkspaceCleanup, inspectWorkspaceCopy, WorkspaceCreateError } from './create-workspace.js'
import { editorRoute, registerEditor } from './editors.js'
import { gitRoute, registerGit } from './git-actions.js'
import { createRepositoryCatalog, RepositoryCatalogError } from './repository-catalog.js'
import { abortSignalOf, createWorkspaceMeta } from './workspace-repos.js'

export const inject = ['workspaceRegistry', 'connection']
export const creationRoute = '/api/dsh-panel/creation'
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

function registerCreation(ctx, { workspaceMeta }) {
  const registry = ctx.workspaceRegistry
  const directory = join(homedir(), 'DSH')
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
      const site = request.headers.get('sec-fetch-site')
      if (!request.headers.get('origin') || (site !== null && site !== 'same-origin')) {
        return json({ state: 'error', code: 'origin' }, 403)
      }
      if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return json({ state: 'error', code: 'content-type' }, 415)
      }
      let data
      try { data = await request.json() } catch { return json({ state: 'error', code: 'input' }, 400) }
      if (!isRecord(data)) return json({ state: 'error', code: 'input' }, 400)
      if (signal?.aborted) return json({ state: 'error', code: 'cancelled' }, 400)
      try {
        switch (data.action) {
          case 'catalog-list': return json({ state: 'ready', repositories: await catalog.list() })
          case 'catalog-add': return json({ state: 'ready', repositories: await catalog.add(data.path) })
          case 'catalog-scan': return json({ state: 'ready', ...await catalog.scan(data.path, signal) })
          case 'catalog-add-many': return json({ state: 'ready', repositories: await catalog.addMany(data.paths) })
          case 'catalog-remove': return json({ state: 'ready', repositories: await catalog.remove(data.path) })
          case 'cleanup-check': {
            if (!isText(data.workspaceId)) return json({ state: 'error', code: 'input' }, 400)
            const workspace = registry.get(data.workspaceId)
            if (!workspace) throw new WorkspaceCreateError('cleanup_unavailable')
            const report = await inspectWorkspaceCleanup(root, workspace.path, {
              signal,
              async readRepositories() {
                const all = await workspaceMeta.readAll(signal)
                return Object.hasOwn(all, workspace.id) ? all[workspace.id]?.repositories : {}
              },
            })
            return json({ state: 'ready', ...report })
          }
          case 'copy-inspect': {
            if (!isText(data.workspaceId)) return json({ state: 'error', code: 'input' }, 400)
            const source = registry.get(data.workspaceId)
            if (!source) throw new WorkspaceCreateError('copy_unavailable')
            return json({ state: 'ready', title: source.title, repositories: await inspectWorkspaceCopy(root, source.path) })
          }
          case 'inspect': return json({ state: 'ready', repository: await inspectRepository(data.path, { signal }) })
          case 'create': {
            let createdRepositories = []
            const workspace = await createWorkspace({
              root, name: data.name, repositories: data.repositories,
              // Registry publication is the commit point. Browser disconnects do not interrupt a started transaction.
              publish: async ({ path, name, repositories }) => {
                createdRepositories = repositories
                return (await registry.create(path, name)).id
              },
            })
            try {
              await workspaceMeta.recordWorkspaceRepositories(
                workspace.workspaceId,
                createdRepositories.map(({ name, base }) => ({ key: name, baseBranch: base })),
              )
            } catch {
              return json({ state: 'ready', workspace, metadataWarning: true }, 201)
            }
            return json({ state: 'ready', workspace }, 201)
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
        return failure('creation-failed')
      }
    },
  })
}

export function apply(ctx) {
  const workspaceMeta = createWorkspaceMeta({ file: join(homedir(), 'DSH', 'panel-meta.json') })
  registerCreation(ctx, { workspaceMeta })
  registerEditor(ctx)
  registerGit(ctx, { workspaceMeta })
}
