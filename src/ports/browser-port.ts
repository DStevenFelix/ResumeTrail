import type { ScanMode } from '../core/types'

export type TabGroupColor =
  'grey' | 'blue' | 'red' | 'yellow' | 'green' | 'pink' | 'purple' | 'cyan' | 'orange'
export interface ScanTab {
  tabId: number
  windowId: number
  index: number
  title: string
  url: string
  pinned: boolean
  highlighted: boolean
  active: boolean
  groupId: number
  discarded: boolean
}
export type ExcerptResult =
  | { ok: true; title: string; description?: string; text: string }
  | { ok: false; reason: 'no_permission' | 'restricted' | 'inject_failed' | 'empty' }
export interface GroupBeforeState {
  tabId: number
  groupId: number
  groupTitle?: string
  groupColor?: TabGroupColor
  windowId: number
}

export interface BrowserPort {
  getCurrentWindowId(): Promise<number>
  /** 仅 normal 窗口；不含隐身；不含本扩展自身页面；返回当时快照 */
  listTabs(mode: ScanMode): Promise<ScanTab[]>
  getTabsByIds(ids: number[]): Promise<Array<ScanTab | null>>
  hasOriginPermission(originPattern: string): Promise<boolean>
  /** 必须在用户手势的同步调用栈内调用 */
  requestOriginPermissions(originPatterns: string[]): Promise<boolean>
  readExcerpt(tabId: number, opts: { maxChars: number; expected: string }): Promise<ExcerptResult>
  captureGroupState(tabIds: number[]): Promise<GroupBeforeState[]>
  /** 同一窗口内的 tabIds；跨窗口由调用方（Executor）按窗口拆分 */
  groupTabs(
    tabIds: number[],
    opts: { windowId: number; title: string; color: TabGroupColor },
  ): Promise<{ groupId: number }>
  restoreGroupState(
    before: GroupBeforeState[],
    groupedTabIds: number[],
  ): Promise<{ restored: number; failed: number }>
  openUrls(
    urls: string[],
    opts: { newWindow: boolean; dedupe: boolean; signal?: AbortSignal; pinned?: string[] },
  ): Promise<{
    opened: Array<{ url: string; tabId: number }>
    skippedDuplicates: string[]
    failed: Array<{ url: string; error: string }>
    windowId?: number
  }>
  closeTabs(tabIds: number[]): Promise<void> // 仅 Executor 在逐次确认后调用
}
