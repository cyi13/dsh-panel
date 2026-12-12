import { gitTargetKey } from './constants.js'

export const templatesKey = 'dsh-panel.templates'

// 模板只存可重复使用的选项，不保存需求名、新分支名、分支列表或工作树内容。
export function templateFromForm(name, targetBranch, repositories) {
  return {
    name: name.trim(), targetBranch: targetBranch.trim() || 'test',
    repositories: repositories.map(({ path, base }) => ({ path, base })),
  }
}

// 与 Host 的 refs/heads/<branch> 检查一致；仓库和本地引用是否存在须再次由 Host 确认。
export function validTargetBranch(branch) {
  return typeof branch === 'string' && !branch.startsWith('-') && !branch.endsWith('.')
    && !/[\x00-\x20\x7f~^:?*\[\\]/.test(branch) && !branch.includes('..') && !branch.includes('@{')
    && branch.split('/').every(part => part && !part.startsWith('.') && !part.endsWith('.lock'))
}

function validate(templates) {
  const names = new Set()
  if (!Array.isArray(templates)) throw new Error('Invalid template list')
  for (const template of templates) {
    const { name, targetBranch, repositories } = template
    if (Object.keys(template).length !== 3 || typeof name !== 'string' || !name || name !== name.trim() || name.includes('\0') || names.has(name)
      || !validTargetBranch(targetBranch) || !Array.isArray(repositories) || !repositories.length) {
      throw new Error('Invalid workspace template')
    }
    names.add(name)
    const paths = new Set()
    for (const repository of repositories) {
      const { path, base } = repository
      if (Object.keys(repository).length !== 2 || typeof path !== 'string' || !/^(?:\/|[A-Za-z]:[/\\]|\\\\)/.test(path) || path.includes('\0')
        || paths.has(path) || !validTargetBranch(base)) throw new Error('Invalid template repository')
      paths.add(path)
    }
  }
}

export function readTemplates(storage) {
  const raw = storage.getItem(templatesKey)
  const items = raw === null ? [] : JSON.parse(raw)
  validate(items)
  return items
}

export function writeTemplates(storage, current, next) {
  validate(next)
  // 另一个标签页修改过列表时，不能拿打开表单时的旧副本覆盖它。
  if (JSON.stringify(current) !== JSON.stringify(readTemplates(storage))) throw new Error('Template list changed')
  storage.setItem(templatesKey, JSON.stringify(next))
}

export async function inspectTemplate(template, current, request, signal) {
  const repositories = new Map(current.map(repo => [repo.path, repo]))
  for (const { path, base } of template.repositories) {
    let result
    try { result = await request({ action: 'inspect', path }, signal) }
    catch { result = { state: 'error', code: 'unknown' } }
    signal.throwIfAborted()
    if (result?.state !== 'ready') return { ...result, state: 'error', action: 'inspect', repository: path }
    const repo = result.repository
    // 目录已被改成指向其他仓库的链接时，不能替用户改选新的真实路径。
    if (repo?.path !== path || !Array.isArray(repo.branches)) {
      return { state: 'error', action: 'inspect', code: 'repository_changed', repository: path }
    }
    const previous = repositories.get(path)
    const selected = previous ? previous.base || previous.missingBase : base
    const available = repo.branches.includes(selected)
    repositories.set(path, {
      ...repo, branch: previous?.branch ?? '', base: available ? selected : '',
      missingBase: !available ? selected : !repo.branches.includes(base) ? base : undefined,
    })
  }
  return { state: 'ready', repositories: [...repositories.values()] }
}

export function rememberTarget(result, targetBranch) {
  if (result.state !== 'ready' || !targetBranch) return result
  const key = gitTargetKey(result.workspace.workspaceId)
  try { window.localStorage.setItem(key, targetBranch) }
  catch { return { ...result, targetWarning: true } }
  return result
}
