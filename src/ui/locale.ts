import type { Translate } from './views'
const terms: Record<string, [string, string]> = {
  quick: ['快速保存', 'Quick Save'],
  smart: ['智能保存', 'Smart Save'],
  organize: ['整理标签', 'Organize'],
  resume: ['恢复', 'Resume'],
  manual: ['手动操作', 'Manual action'],
  command: ['指令', 'Command'],
  switch: ['切换任务', 'Switch tasks'],
  smart_save: ['智能保存', 'Smart Save'],
  button: ['按钮', 'Button'],
  nl: ['指令', 'Command'],
  running: ['运行中', 'Running'],
  awaiting_review: ['待审阅', 'Awaiting review'],
  executing: ['执行中', 'Executing'],
  completed: ['已完成', 'Completed'],
  failed: ['失败', 'Failed'],
  cancelled: ['已取消', 'Cancelled'],
  interrupted: ['已中断', 'Interrupted'],
  pending: ['待执行', 'Pending'],
  skipped: ['已跳过', 'Skipped'],
  success: ['成功', 'Success'],
  error: ['错误', 'Error'],
  ok: ['成功', 'Success'],
  timeout: ['超时', 'Timed out'],
  aborted: ['已停止', 'Stopped'],
  invalid_output: ['输出不合规', 'Invalid output'],
  save_checkpoint: ['保存检查点', 'Save checkpoint'],
  group_tabs: ['标签分组', 'Group tabs'],
  open_checkpoint: ['打开检查点', 'Open checkpoint'],
  close_tabs: ['关闭标签页', 'Close tabs'],
  delete_workspace: ['删除工作区', 'Delete workspace'],
  delete_checkpoint: ['删除检查点', 'Delete checkpoint'],
  import_overwrite: ['导入数据', 'Import data'],
  update_meta: ['更新记录', 'Edit details'],
  list_tabs: ['读取标签页', 'List tabs'],
  get_workspace: ['读取工作区', 'Read space'],
  get_checkpoint: ['读取检查点', 'Read checkpoint'],
  read_page_excerpt: ['读取摘录', 'Read excerpt'],
  search_workspaces: ['搜索工作区', 'Search spaces'],
  high: ['高置信度', 'High confidence'],
  medium: ['中等置信度', 'Medium confidence'],
  low: ['低置信度', 'Low confidence'],
  metadata: ['标题与路径', 'Title and path'],
  content: ['页面内容', 'Page text'],
  user: ['手动指定', 'Manual'],
  none: ['未标注', 'Unspecified'],
  triage: ['初步分类', 'Classify'],
  plan: ['生成方案', 'Plan'],
  agent_step: ['指令处理', 'Command step'],
  insight: ['生成建议', 'Suggestions'],
  probe: ['连接测试', 'Connection test'],
  title: ['标题', 'Title'],
  domain: ['域名', 'Domain'],
  path: ['路径', 'Path'],
  excerpt: ['摘录', 'Excerpt'],
  existing_workspaces: ['工作区', 'Workspaces'],
  user_text: ['用户输入', 'User input'],
  workspace_notes: ['笔记', 'Notes'],
  unknown: ['未检测', 'Not tested'],
  json_schema: ['JSON 架构', 'JSON schema'],
  json_object: ['JSON 对象', 'JSON object'],
  prompt_only: ['提示词模式', 'Prompt only'],
  tab_changed: ['页面已改变', 'Page changed'],
  tab_missing: ['标签已关闭', 'Tab closed'],
  invalid_checkpoint: ['找不到检查点', 'Checkpoint not found'],
  invalid_workspace: ['工作区不可用', 'Workspace unavailable'],
  duplicate_name: ['工作区名称重复', 'Duplicate workspace name'],
  invalid_name_or_empty: [
    '请填写有效的工作区名称并选择标签页',
    'Enter a valid name and select tabs',
  ],
  invalid_snapshot: ['快照与检查点不匹配', 'Snapshot does not match checkpoint'],
  duplicate_id: ['备份中存在重复记录', 'Duplicate backup entries'],
  invalid_archive: ['无法读取该备份', 'Invalid backup'],
  verify_failed: ['核验失败', 'Verification failed'],
  permission_denied: ['未授权', 'Access denied'],
  restricted_page: ['受限页面', 'Restricted page'],
  empty: ['没有选择标签页', 'No tabs selected'],
  model_invalid_output: ['模型输出不符合要求', 'Invalid model output'],
  user_cancelled: ['用户取消', 'User cancelled'],
  invalid_refs: ['页面引用无效', 'Invalid tab reference'],
}
export function label(t: Translate, key: string) {
  const item = Object.hasOwn(terms, key) ? terms[key] : undefined
  return item ? t(...item) : key
}
export function dateText(t: Translate, iso: string, full = false) {
  const date = new Date(iso)
  const current = new Date()
  const today = current.toDateString() === date.toDateString()
  return new Intl.DateTimeFormat(t('zh-CN', 'en'), {
    ...(full || !today
      ? {
          month: 'short',
          day: 'numeric',
          year: full || date.getFullYear() !== current.getFullYear() ? 'numeric' : undefined,
        }
      : {}),
    ...(full || today ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(date)
}
export function tabCount(t: Translate, n: number) {
  return t(n + ' 个标签页', n + (n === 1 ? ' tab' : ' tabs'))
}
