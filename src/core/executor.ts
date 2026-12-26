import { ai, id, now, validate, allowed, type Library } from './domain'
import type {
  Plan,
  Operation,
  Settings,
  Checkpoint,
  Workspace,
  TabSnapshot,
  Run,
  OpType,
} from './types'
import type { BrowserPort, GroupBeforeState } from '../ports/browser-port'
export interface StorePort {
  library(): Promise<Library>
  save(w: Workspace, c: Checkpoint, tabs: TabSnapshot[], append: boolean): Promise<void>
  tabs(cid: string): Promise<TabSnapshot[]>
  record(p: Plan): Promise<unknown>
  operations: { put(op: Operation): Promise<unknown> }
  runs: { put(run: Run): Promise<unknown> }
}
type Undo = { before: GroupBeforeState[]; groupId: number; urls: string[] }
export const undoLog = new Map<string, Undo>()
export class Executor {
  seq = 0
  saved: string[] = []
  skipped: string[] = []
  closed = 0
  opens?: Awaited<ReturnType<BrowserPort['openUrls']>>
  constructor(
    readonly store: StorePort,
    readonly port: BrowserPort,
    readonly run: Run,
    readonly signal: AbortSignal,
  ) {}
  async stage(status: Run['status'], stage: string) {
    Object.assign(this.run, { status, stage, updatedAt: now() })
    await this.store.runs.put(this.run)
  }
  async operation<T>(type: OpType, args: string, act: (op: Operation) => Promise<T>) {
    this.signal.throwIfAborted()
    const op: Operation = {
      id: id(),
      runId: this.run.id,
      seq: ++this.seq,
      type,
      args,
      status: 'pending',
      verified: null,
      reversible: 'no',
      startedAt: now(),
    }
    await this.store.operations.put(op)
    try {
      this.signal.throwIfAborted()
      const result = await act(op)
      op.status = 'success'
      op.verified = true
      return result
    } catch (error) {
      op.verified = false
      op.status = this.signal.aborted ? 'cancelled' : 'failed'
      op.error = {
        code: this.signal.aborted
          ? 'user_cancelled'
          : error instanceof Error && error.message === 'verify_failed'
            ? 'verify_failed'
            : 'unknown',
        message: error instanceof Error ? error.message.slice(0, 240) : 'unknown',
      }
      throw error
    } finally {
      op.finishedAt = now()
      await this.store.operations.put(op)
    }
  }
  async undo(key: string) {
    const data = undoLog.get(key)
    if (!data) throw Error('expired')
    return this.operation('group_tabs', 'undo', async () => {
      const tabs = await this.port.getTabsByIds(data.before.map((b) => b.tabId))
      const valid = tabs.flatMap((t, i) =>
        t &&
        t.url === data.urls[i] &&
        t.groupId === data.groupId &&
        t.windowId === data.before[i]!.windowId
          ? [t.tabId]
          : [],
      )
      const result = await this.port.restoreGroupState(data.before, valid)
      undoLog.delete(key)
      return result
    })
  }
  async open(urls: string[], newWindow: boolean, dedupe: boolean, pinned: string[] = []) {
    return this.operation('open_checkpoint', String(urls.length), async () => {
      if (!urls.length || !urls.every(allowed)) throw Error('restricted_page')
      const result = await this.port.openUrls(urls, {
        newWindow,
        dedupe,
        pinned,
        signal: this.signal,
      })
      this.opens = result
      this.signal.throwIfAborted()
      if (
        result.failed.length === urls.length ||
        (await this.port.getTabsByIds(result.opened.map((t) => t.tabId))).some((t) => !t)
      )
        throw Error('verify_failed')
      return result
    })
  }
  async execute(
    p: Plan,
    s: Settings,
    note: string,
    confirmClose: (urls: string[]) => Promise<boolean>,
  ) {
    const lib = await this.store.library()
    validate(p, lib)
    this.run.planId = p.id
    await this.stage('executing', p.kind)
    p.status = 'approved'
    await this.store.record(p)
    const savedRefs = new Set<string>()
    const current = async (refs: string[]) => {
      const live = await this.port.getTabsByIds(refs.map((r) => p.refMap[r]!.tabId))
      return live.flatMap((t, i) => {
        const ref = refs[i]!,
          old = p.refMap[ref]!
        if (t && t.url === old.url && t.windowId === old.windowId) return [{ ref, t }]
        this.skipped.push(old.title + ' · ' + (t ? 'tab_changed' : 'tab_missing'))
        return []
      })
    }
    try {
      for (const w of p.workspaces) {
        this.signal.throwIfAborted()
        const rows = await current(w.members.map((m) => m.ref))
        if (!rows.length) throw Error('tab_missing')
        const wid = w.action === 'append' ? w.targetWorkspaceId! : id(),
          cid = id(),
          stamp = now()
        const workspace: Workspace = {
          id: wid,
          name: w.name.trim(),
          status: 'active',
          createdAt: stamp,
          updatedAt: stamp,
          latestCheckpointId: cid,
          schemaVersion: 1,
        }
        const manual = this.run.kind === 'quick' || this.run.kind === 'manual'
        const cp: Checkpoint = {
          id: cid,
          workspaceId: wid,
          createdAt: stamp,
          createdBy: manual
            ? w.action === 'append'
              ? 'manual'
              : 'quick'
            : p.kind === 'switch'
              ? 'switch'
              : p.kind === 'organize'
                ? 'organize'
                : 'smart',
          tabCount: rows.length,
          goalSummary: w.goalSummary ? ai(w.goalSummary, w.edited) : undefined,
          userProgressNote: note ? { text: note, editedAt: stamp } : undefined,
          aiNextSteps: w.nextSteps.map((t) => ai(t, w.edited)),
          analysis: {
            usedContent: w.members.some((m) => m.reasonSource === 'content'),
            model: manual ? undefined : s.model.model,
            status: manual ? 'none' : 'ok',
          },
        }
        const snapshots = rows.map(({ ref, t }, order) => {
          const u = new URL(t.url)
          if (s.defaults.stripQueryOnSave) u.search = ''
          const m = w.members.find((x) => x.ref === ref)!
          return {
            id: id(),
            workspaceId: wid,
            checkpointId: cid,
            title: t.title,
            url: u.href,
            domain: u.hostname,
            pinned: t.pinned,
            savedAt: stamp,
            order,
            classification: {
              reason: m.reason,
              reasonSource: m.reasonSource,
              confidence: m.confidence,
            },
          }
        })
        await this.operation('save_checkpoint', cid, () =>
          this.store.save(workspace, cp, snapshots, w.action === 'append'),
        )
        this.saved.push(cid)
        rows.forEach((r) => savedRefs.add(r.ref))
      }
      for (const [index, w] of p.workspaces.entries()) {
        if (!w.createGroup) continue
        const rows = await current(w.members.map((m) => m.ref).filter((r) => savedRefs.has(r)))
        for (const windowId of new Set(rows.map((r) => r.t.windowId))) {
          const group = rows.filter((r) => r.t.windowId === windowId)
          const ids = group.map((r) => r.t.tabId)
          await this.operation('group_tabs', String(ids.length), async (op) => {
            const before = await this.port.captureGroupState(ids)
            this.signal.throwIfAborted()
            const colors = ['green', 'blue', 'purple', 'orange', 'cyan'] as const
            const { groupId } = await this.port.groupTabs(ids, {
              windowId,
              title: w.name,
              color: colors[index % colors.length]!,
            })
            undoLog.set(op.id, { before, groupId, urls: group.map((r) => r.t.url) })
            op.reversible = 'best_effort'
          })
        }
      }
      if (p.resume) {
        if (this.skipped.length && p.kind === 'switch') throw Error('tab_changed')
        const tabs = await this.store.tabs(p.resume.checkpointId)
        if (tabs.some((t) => t.workspaceId !== p.resume!.workspaceId))
          throw Error('invalid_checkpoint')
        await this.open(
          tabs.map((t) => t.url),
          p.resume.newWindow,
          p.resume.dedupe,
          tabs.filter((t) => t.pinned).map((t) => t.url),
        )
      }
      for (const d of p.proposedDestructive) {
        this.signal.throwIfAborted()
        const refs = d.refs.filter((r) => savedRefs.has(r))
        if (
          !refs.length ||
          this.opens?.failed.length ||
          !(await confirmClose(refs.map((r) => p.refMap[r]!.url)))
        )
          continue
        this.signal.throwIfAborted()
        const live = await current(refs)
        if (live.length)
          await this.operation('close_tabs', String(live.length), async () => {
            await this.port.closeTabs(live.map((r) => r.t.tabId))
            this.closed += live.length
          })
      }
      p.status = 'executed'
    } catch (e) {
      p.status = this.signal.aborted ? 'cancelled' : 'failed'
      throw e
    } finally {
      await this.store.record(p)
    }
  }
}
