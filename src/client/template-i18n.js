export const templateZh = {
  templates: '需求模板', templateName: '模板名称', templateSelect: '选择模板',
  templateSave: '保存为模板', templateApply: '带入模板', templateDelete: '删除模板',
  templateHint: '仅在此浏览器保存仓库路径、基准和测试分支。带入时重新读取仓库，保留已填内容及已选仓库。',
  templateApplied: '已带入「{name}」，请核对仓库和基准分支。',
  templateSaved: '模板「{name}」已保存。', templateDeleted: '模板「{name}」已删除。',
  templateDuplicate: '已有同名模板，请填写其他名称。',
  templateReadFailed: '无法读取本地模板，请检查浏览器存储。仍可手动创建工作区。',
  templateWriteFailed: '无法更新本地模板。请检查浏览器存储或重新打开表单核对模板列表。',
  templateMissingBase: '本地基准「{branch}」已不存在，请重新选择。',
  templateBaseKept: '模板基准「{branch}」已不存在，保留了你已选的基准。',
  templateChooseBase: '重新选择基准分支', templateInvalidTarget: '请输入有效的测试分支名。',
  templateTargetWarning: '「{name}」已创建，但未能保存测试分支。请在「仓库与 Git」中重新设置。',
}

export const templateEn = {
  templates: 'Task templates', templateName: 'Template name', templateSelect: 'Choose a template',
  templateSave: 'Save as template', templateApply: 'Apply template', templateDelete: 'Delete template',
  templateHint: 'Only repository paths, base branches and the test branch are saved in this browser. Applying a template rechecks repositories and keeps your entries and selections.',
  templateApplied: 'Applied “{name}”. Check the repositories and base branches.',
  templateSaved: 'Saved template “{name}”.', templateDeleted: 'Deleted template “{name}”.',
  templateDuplicate: 'A template with this name already exists. Enter a different name.',
  templateReadFailed: 'Could not read local templates. Check browser storage. You can still create a workspace manually.',
  templateWriteFailed: 'Could not update local templates. Check browser storage or reopen the form to review the template list.',
  templateMissingBase: 'Local base “{branch}” no longer exists. Choose another base.',
  templateBaseKept: 'Template base “{branch}” no longer exists. Your selected base was kept.',
  templateChooseBase: 'Choose another base branch', templateInvalidTarget: 'Enter a valid test branch name.',
  templateTargetWarning: 'Created “{name}”, but could not save the test branch. Set it in Repositories and Git.',
}
