import { createElement as h, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import environmentStyles from './environment.css'
import { GitPanel } from './git-panel.js'
import { readStatuses } from './git-status.js'
import { Icon } from './icons.js'
import styles from './styles.css'

function RepositoryList({ statuses, t }) {
  return h('ul', { 'aria-label': t('repos', { n: statuses.length }) }, statuses.map(repo => {
    const { repositoryId, name, branch, unavailable, dirty, ahead, behind } = repo
    const duplicate = statuses.some(item => item.name === name && item.repositoryId !== repositoryId)
    return h('li', { key: repositoryId, 'data-ddw-repository-id': repositoryId },
      h('strong', null, duplicate ? `${name} (${repositoryId})` : name),
      unavailable
        ? h('span', { className: 'ddw-env-error', title: repo.reason }, t('gitUnavailable'))
        : h('span', { className: 'ddw-env-branch' }, h(Icon, { name: 'branch', size: 12 }), branch ?? t('gitDetached')),
      !unavailable && h('span', { className: 'ddw-env-flags' },
        h('span', { className: dirty ? 'ddw-env-dirty' : undefined }, t(dirty ? 'gitDirty' : 'gitClean')),
        ahead > 0 && h('span', null, t('gitAhead', { n: ahead })),
        behind > 0 && h('span', null, t('gitBehind', { n: behind }))))
  }))
}

export function makeEnvironment(ctx, editorNavigation, editorPreference) {
  function WorkspaceEnvironment({ workspace, Portal, t }) {
    const { workspaceId } = workspace
    const { available, selected } = useSyncExternalStore(editorPreference.subscribe, editorPreference.getSnapshot)
    const editor = editorNavigation.open && available.find(item => item.id === selected)
    const [opening, setOpening] = useState(false)
    const [visible, setVisible] = useState(false)
    const [revision, setRevision] = useState(0)
    const [git, setGit] = useState({ loading: true })
    const trigger = useRef(null)

    useEffect(() => {
      const request = new AbortController()
      void readStatuses(workspaceId, request.signal).then(statuses => {
        if (!request.signal.aborted) setGit({ statuses })
      }, () => {
        if (!request.signal.aborted) setGit({ statusError: true })
      })
      return () => request.abort()
    }, [workspaceId, revision])

    function refresh() {
      setGit({ loading: true })
      setRevision(value => value + 1)
    }

    async function openEditor() {
      setOpening(true)
      try { await editorNavigation.open(workspaceId) }
      catch {
        if (editorNavigation.open) ctx.contextMenus.notify(t('openInEditorFailed', { editor: editor.name }))
      } finally { setOpening(false) }
    }

    const { statuses, loading, statusError } = git
    const hasRepos = statuses?.length > 0
    if (!editor && !visible && statuses?.length === 0) return null
    return h('div', { className: 'ddw-environment', 'data-ddw-environment': true, 'data-workspace-id': workspaceId },
      h('style', null, environmentStyles),
      (hasRepos || loading || statusError) && h('div', { className: 'ddw-env-head' },
        loading ? h('span', { role: 'status' }, h('progress', { 'aria-label': t('gitLoading') }), t('gitLoading'))
          : statusError ? h('span', { role: 'alert', className: 'ddw-env-error' }, t('gitUnavailable'))
            : h('span', null, t('repos', { n: statuses.length })),
        h('button', {
          type: 'button', disabled: loading, title: t('gitRefresh'), 'aria-label': t('gitRefresh'), onClick: refresh,
        }, h(Icon, { name: 'refresh', size: 13 }))),
      hasRepos && h(RepositoryList, { statuses, t }),
      (hasRepos || editor || visible) && h('div', { className: 'ddw-env-actions' },
        (hasRepos || visible) && h('button', {
          type: 'button', ref: trigger, 'data-ddw-environment-git': true, 'aria-haspopup': 'dialog',
          onClick: () => { setVisible(true); refresh() },
        }, h(Icon, { name: 'branch', size: 13 }), t('gitAction')),
        editor && h('button', {
          type: 'button', 'data-ddw-environment-editor': true, disabled: opening, onClick: openEditor,
        }, h(Icon, { name: 'folder', size: 13 }), opening ? t('opening') : t('openInEditor', { editor: editor.name }))),
      visible && h(Portal, null, h('div', { className: 'ddw-env-dialog' },
        h('style', null, `@scope (.ddw-env-dialog) {${styles}}`),
        h(GitPanel, {
          card: { title: workspace.title, workspace }, statuses, loading, statusError, t,
          onClose: () => { setVisible(false); trigger.current?.focus() }, onChanged: refresh,
        }))))
  }

  return function Environment({ sessionId, useWorkspaces, useDocumentPortal, t }) {
    const workspace = useWorkspaces(state => state.items.find(item => item.sessionIds.includes(sessionId)))
    const Portal = useDocumentPortal()
    // 工作区切换时连同旧请求、弹窗和操作状态一起卸载，不展示上一工作区的数据。
    return workspace ? h(WorkspaceEnvironment, { key: workspace.workspaceId, workspace, Portal, t }) : null
  }
}
