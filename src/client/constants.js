export const panel = 'dsh-panel'
export const route = '/api/dsh-panel'
export const creationRoute = `${route}/creation`
export const editorRoute = `${route}/editor`
export const gitRoute = `${route}/git`
export const runtimeRoute = `${route}/runtime`

export const activeStates = ['waiting', 'running', 'failed', 'unread']

// 兼容早期版本保存在浏览器中的偏好键；读取时回退，写入只更新新键。
export const memoryKey = workspaceId => `dsh-panel.last-session:${workspaceId}`
export const legacyMemoryKey = workspaceId => `dsh.devdesk-workspace-cards.last-session:${workspaceId}`
export const cardPinsKey = 'dsh-panel.pinned'
export const recentCollapsedKey = 'dsh-panel.recent-collapsed'
export const legacyCardPinsKey = 'dsh.devdesk-workspace-cards.pinned'
export const preferredEditorKey = 'dsh-panel.preferred-editor'
export const globalFollowKey = 'dsh-panel.editor-follow'
export const workspaceFollowKey = workspaceId => `dsh-panel.editor-follow:${workspaceId}`
export const followKey = (editor, workspaceId) => `dsh-panel.${editor}-follow:${workspaceId}`
export const legacyFollowKey = (editor, workspaceId) => `dsh.devdesk-workspace-cards.${editor}-follow:${workspaceId}`
export const gitTargetKey = workspaceId => `dsh-panel.git-target:${workspaceId}`
