export type Id = string // crypto.randomUUID()
export type ISODate = string // new Date().toISOString()

export interface AiText {
  text: string
  source: 'ai'
  generatedAt: ISODate
  editedByUser: boolean
}
export interface UserText {
  text: string
  editedAt: ISODate
}

export interface Workspace {
  id: Id
  name: string
  description?: string
  status: 'active' | 'archived'
  createdAt: ISODate
  updatedAt: ISODate
  latestCheckpointId: Id | null
  schemaVersion: 1
}

export interface Checkpoint {
  id: Id
  workspaceId: Id
  createdAt: ISODate
  createdBy: 'quick' | 'smart' | 'organize' | 'manual' | 'switch'
  goalSummary?: AiText // AI；用户可编辑（editedByUser=true）
  userProgressNote?: UserText // 用户原文；AI 永不写入（INV-04）
  aiNextSteps: AiText[] // AI 建议，≤3
  analysis: { usedContent: boolean; model?: string; status: 'none' | 'ok' | 'partial' | 'failed' }
  tabCount: number
}

export interface TabSnapshot {
  id: Id
  checkpointId: Id
  workspaceId: Id
  order: number
  title: string
  url: string
  domain: string
  pinned: boolean
  savedAt: ISODate
  classification?: {
    reason: string
    reasonSource: 'metadata' | 'content' | 'user' | 'none'
    confidence?: 'high' | 'medium' | 'low'
  }
  excerpt?: { text: string; capturedAt: ISODate } // 可空；仅在用户授权读取时存在
}

export type ScanMode = 'current_window' | 'all_normal_windows'
export interface ScanScope {
  mode: ScanMode
  windowIds: number[]
  scannedAt: ISODate
  tabCount: number
  excluded: { restricted: number; byUser: number; overLimit: number }
}

export type PlanKind = 'organize' | 'smart_save' | 'resume' | 'switch'
export type Confidence = 'high' | 'medium' | 'low'

export interface PlanMember {
  ref: string
  reason: string
  reasonSource: 'metadata' | 'content' | 'user'
  confidence: Confidence
}
export interface PlanWorkspace {
  edited?: boolean
  planKey: string // 'w1'...
  action: 'create' | 'append'
  targetWorkspaceId?: Id // append 时必填且必须存在
  name: string
  goalSummary?: string
  nextSteps: string[]
  members: PlanMember[]
  createGroup: boolean // 是否创建 Chrome 原生标签组（用户可改；初值取 settings）
}
export interface PlanUnassigned {
  ref: string
  why: 'low_confidence' | 'restricted' | 'excluded_by_user' | 'over_limit' | 'model_unassigned'
}
export interface PlanResume {
  workspaceId: Id
  checkpointId: Id
  newWindow: boolean
  dedupe: boolean
}
export interface PlanRisk {
  code: 'metadata_only' | 'restricted_pages' | 'tabs_changed' | 'partial_content' | 'over_limit'
  message: string
}
export interface PlanDestructive {
  type: 'close_tabs'
  refs: string[]
} // 默认空数组

export interface Plan {
  id: Id
  kind: PlanKind
  createdAt: ISODate
  trigger: 'button' | 'nl'
  userText?: string
  scope: ScanScope
  refMap: Record<string, { tabId: number; windowId: number; url: string; title: string }> // 仅本次运行有效
  workspaces: PlanWorkspace[]
  unassigned: PlanUnassigned[]
  resume?: PlanResume
  permissionsNeeded: string[] // origin match patterns，如 "https://example.com/*"
  risks: PlanRisk[]
  proposedDestructive: PlanDestructive[]
  status: 'proposed' | 'edited' | 'approved' | 'rejected' | 'executed' | 'failed' | 'cancelled'
  runId: Id
  modelCallIds: Id[]
}

export type OpType =
  | 'save_checkpoint'
  | 'group_tabs'
  | 'open_checkpoint'
  | 'close_tabs'
  | 'delete_workspace'
  | 'delete_checkpoint'
  | 'import_overwrite'
  | 'update_meta'
  | 'read_tool'
export interface Operation {
  id: Id
  runId: Id
  planId?: Id
  seq: number
  type: OpType
  args: unknown
  status: 'pending' | 'success' | 'failed' | 'skipped' | 'cancelled'
  verified: boolean | null
  error?: { code: ErrorCode; message: string }
  reversible: 'no' | 'best_effort' | 'yes'
  undoData?: unknown
  startedAt: ISODate
  finishedAt?: ISODate
}
export type ErrorCode =
  | 'model_unavailable'
  | 'model_invalid_output'
  | 'permission_denied'
  | 'tab_changed'
  | 'tab_missing'
  | 'store_failed'
  | 'verify_failed'
  | 'user_cancelled'
  | 'budget_exceeded'
  | 'restricted_page'
  | 'unknown'

export interface Run {
  id: Id
  kind: 'quick' | 'smart' | 'organize' | 'command' | 'resume' | 'manual'
  status:
    | 'running'
    | 'awaiting_review'
    | 'executing'
    | 'completed'
    | 'failed'
    | 'cancelled'
    | 'interrupted'
  stage: string
  planId?: Id
  startedAt: ISODate
  updatedAt: ISODate
}

export interface ModelCallRecord {
  id: Id
  runId: Id
  stage: 'triage' | 'plan' | 'agent_step' | 'insight' | 'probe'
  model: string
  endpointHost: string
  promptTokens?: number
  completionTokens?: number
  usageEstimated: boolean
  latencyMs: number
  status: 'ok' | 'error' | 'invalid_output' | 'timeout' | 'aborted'
  sentFields: Array<
    | 'title'
    | 'domain'
    | 'path'
    | 'excerpt'
    | 'existing_workspaces'
    | 'user_text'
    | 'workspace_notes'
  >
  tabCountSent: number
  excerptCountSent: number
  error?: string
  at: ISODate
} // 不存提示词与响应原文

export interface Settings {
  language: 'auto' | 'zh-CN' | 'en'
  model: {
    baseUrl: string
    apiKey: string
    model: string
    temperature: number
    structuredMode: 'json_schema' | 'json_object' | 'prompt_only' | 'unknown'
  }
  consent: {
    accepted: boolean
    endpointHost?: string
    acceptedAt?: ISODate
    excerptsAllowed: boolean
  }
  mode: 'review' | 'auto'
  auto: { saveWorkspaces: boolean; groupTabs: boolean } // 默认全 false
  defaults: {
    scan: ScanMode
    createGroup: boolean
    resumeNewWindow: boolean
    dedupeOnResume: boolean
    stripQueryOnSave: boolean
  }
  excludedDomains: string[]
  limits: {
    maxTabsPerRun: number
    maxExcerptChars: number
    maxExcerptPages: number
    maxToolSteps: number
    runTimeoutMs: number
    callTimeoutMs: number
    tokenBudget: number
  }
}
