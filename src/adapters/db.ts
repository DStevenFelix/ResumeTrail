import { Dexie, type Table } from 'dexie'
import { z } from 'zod'
import { allowed, nameSchema, now, id } from '../core/domain'
import type {
  Workspace,
  Checkpoint,
  TabSnapshot,
  Run,
  Operation,
  ModelCallRecord,
  Plan,
} from '../core/types'
const uuid = z.uuid(),
  date = z.iso.datetime(),
  url = z.string().refine(allowed)
const ai = z.strictObject({
  source: z.literal('ai'),
  text: z.string(),
  editedByUser: z.boolean(),
  generatedAt: date,
})
const confidence = z.enum(['high', 'medium', 'low'])
const workspace = z.strictObject({
  id: uuid,
  name: nameSchema,
  description: z.string().optional(),
  status: z.enum(['active', 'archived']),
  createdAt: date,
  updatedAt: date,
  latestCheckpointId: uuid.nullable(),
  schemaVersion: z.literal(1),
})
const checkpoint = z.strictObject({
  id: uuid,
  workspaceId: uuid,
  createdAt: date,
  createdBy: z.enum(['quick', 'smart', 'organize', 'manual', 'switch']),
  goalSummary: ai.optional(),
  userProgressNote: z.strictObject({ text: z.string(), editedAt: date }).optional(),
  aiNextSteps: z.array(ai).max(3),
  analysis: z.strictObject({
    usedContent: z.boolean(),
    model: z.string().optional(),
    status: z.enum(['none', 'ok', 'partial', 'failed']),
  }),
  tabCount: z.int().positive(),
})
const snapshot = z.strictObject({
  id: uuid,
  workspaceId: uuid,
  checkpointId: uuid,
  order: z.int().nonnegative(),
  title: z.string(),
  url,
  domain: z.string(),
  pinned: z.boolean(),
  savedAt: date,
  classification: z
    .strictObject({
      reason: z.string(),
      reasonSource: z.enum(['metadata', 'content', 'user', 'none']),
      confidence: confidence.optional(),
    })
    .optional(),
  excerpt: z.strictObject({ text: z.string(), capturedAt: date }).optional(),
})
const run = z.strictObject({
  id: uuid,
  kind: z.enum(['quick', 'smart', 'organize', 'command', 'resume', 'manual']),
  status: z.enum([
    'running',
    'awaiting_review',
    'executing',
    'completed',
    'failed',
    'cancelled',
    'interrupted',
  ]),
  stage: z.string(),
  planId: uuid.optional(),
  startedAt: date,
  updatedAt: date,
})
const operation = z.strictObject({
  id: uuid,
  runId: uuid,
  planId: uuid.optional(),
  seq: z.int(),
  type: z.enum([
    'save_checkpoint',
    'group_tabs',
    'open_checkpoint',
    'close_tabs',
    'delete_workspace',
    'delete_checkpoint',
    'import_overwrite',
    'update_meta',
    'read_tool',
  ]),
  args: z.string(),
  status: z.enum(['pending', 'success', 'failed', 'skipped', 'cancelled']),
  verified: z.boolean().nullable(),
  error: z.object({ code: z.string(), message: z.string() }).optional(),
  reversible: z.enum(['no', 'best_effort', 'yes']),
  startedAt: date,
  finishedAt: date.optional(),
})
const modelCall = z.strictObject({
  id: uuid,
  runId: uuid,
  stage: z.enum(['triage', 'plan', 'agent_step', 'insight', 'probe']),
  model: z.string(),
  endpointHost: z.string(),
  promptTokens: z.number().optional(),
  completionTokens: z.number().optional(),
  usageEstimated: z.boolean(),
  latencyMs: z.number(),
  status: z.enum(['ok', 'error', 'invalid_output', 'timeout', 'aborted']),
  sentFields: z.array(z.string()),
  tabCountSent: z.int(),
  excerptCountSent: z.int(),
  at: date,
  error: z.string().optional(),
})
// 计划只存审计摘要，过期标签 ID 不能用于重放。
const summary = z.strictObject({
  id: uuid,
  runId: uuid,
  kind: z.string(),
  status: z.string(),
  count: z.int(),
  createdAt: date,
})
const archive = z.strictObject({
  schemaVersion: z.literal(1),
  exportedAt: date,
  workspaces: z.array(workspace),
  checkpoints: z.array(checkpoint),
  tabSnapshots: z.array(snapshot),
  operations: z.array(operation),
  runs: z.array(run),
  modelCalls: z.array(modelCall),
  plans: z.array(summary),
})
export function verifyArchive(raw: unknown) {
  const data = archive.parse(raw)
  for (const rows of [
    data.workspaces,
    data.checkpoints,
    data.tabSnapshots,
    data.runs,
    data.operations,
    data.modelCalls,
    data.plans,
  ])
    if (new Set(rows.map((x) => x.id)).size !== rows.length) throw Error('duplicate_id')
  const ws = new Map(data.workspaces.map((w) => [w.id, w]))
  const cps = new Map(data.checkpoints.map((c) => [c.id, c]))
  const counts = new Map<string, Set<number>>()
  for (const t of data.tabSnapshots) {
    const c = cps.get(t.checkpointId)
    if (
      !c ||
      t.workspaceId !== c.workspaceId ||
      t.order >= c.tabCount ||
      new URL(t.url).hostname !== t.domain
    )
      throw Error('invalid_snapshot')
    if (!counts.has(c.id)) counts.set(c.id, new Set())
    counts.get(c.id)!.add(t.order)
  }
  for (const c of data.checkpoints)
    if (!ws.has(c.workspaceId) || counts.get(c.id)?.size !== c.tabCount)
      throw Error('invalid_checkpoint')
  for (const w of data.workspaces)
    if (
      w.latestCheckpointId
        ? cps.get(w.latestCheckpointId)?.workspaceId !== w.id
        : data.checkpoints.some((c) => c.workspaceId === w.id)
    )
      throw Error('invalid_workspace')
  return data
}
export class Database extends Dexie {
  workspaces!: Table<Workspace, string>
  checkpoints!: Table<Checkpoint, string>
  tabSnapshots!: Table<TabSnapshot, string>
  operations!: Table<Operation, string>
  runs!: Table<Run, string>
  modelCalls!: Table<ModelCallRecord, string>
  plans!: Table<z.infer<typeof summary>, string>
  constructor(name = 'ResumeTrail') {
    super(name)
    this.version(1).stores({
      workspaces: 'id,status,updatedAt',
      checkpoints: 'id,workspaceId,createdAt',
      tabSnapshots: 'id,checkpointId,workspaceId',
      runs: 'id,status,updatedAt',
      operations: 'id,runId,seq',
      modelCalls: 'id,runId,at',
      plans: 'id,runId,status',
    })
  }
  async library() {
    return this.transaction(
      'r',
      this.workspaces,
      this.checkpoints,
      this.tabSnapshots,
      async () => ({
        workspaces: await this.workspaces.orderBy('updatedAt').reverse().toArray(),
        checkpoints: await this.checkpoints.orderBy('createdAt').reverse().toArray(),
        tabSnapshots: await this.tabSnapshots.toCollection().sortBy('order'),
      }),
    )
  }
  async save(w: Workspace, c: Checkpoint, tabs: TabSnapshot[], append: boolean) {
    await this.transaction('rw', this.workspaces, this.checkpoints, this.tabSnapshots, async () => {
      if (append) {
        const current = await this.workspaces.get(w.id)
        if (current?.status !== 'active') throw Error('invalid_workspace')
        await this.workspaces.update(w.id, { latestCheckpointId: c.id, updatedAt: c.createdAt })
      } else await this.workspaces.add(workspace.parse(w))
      await this.checkpoints.add(checkpoint.parse(c))
      await this.tabSnapshots.bulkAdd(tabs.map((t) => snapshot.parse(t)))
    })
    const stored = await this.tabs(c.id)
    if (
      (await this.checkpoints.get(c.id))?.tabCount !== tabs.length ||
      stored.length !== tabs.length ||
      stored.some((t, i) => t.url !== tabs[i]!.url)
    )
      throw Error('verify_failed')
  }
  tabs(cid: string) {
    return this.tabSnapshots.where({ checkpointId: cid }).sortBy('order')
  }
  async remove(wid: string, cid?: string) {
    await this.transaction('rw', this.workspaces, this.checkpoints, this.tabSnapshots, async () => {
      if (cid) {
        if ((await this.checkpoints.get(cid))?.workspaceId !== wid)
          throw Error('invalid_checkpoint')
        await this.tabSnapshots.where({ checkpointId: cid }).delete()
        await this.checkpoints.delete(cid)
        const latest = (
          await this.checkpoints.where({ workspaceId: wid }).reverse().sortBy('createdAt')
        )[0]
        await this.workspaces.update(wid, {
          latestCheckpointId: latest?.id ?? null,
          updatedAt: now(),
        })
        return
      }
      await this.tabSnapshots.where({ workspaceId: wid }).delete()
      await this.checkpoints.where({ workspaceId: wid }).delete()
      await this.workspaces.delete(wid)
    })
    if (cid ? await this.checkpoints.get(cid) : await this.workspaces.get(wid))
      throw Error('verify_failed')
  }
  record(p: Plan) {
    return this.plans.put({
      id: p.id,
      runId: p.runId,
      kind: p.kind,
      status: p.status,
      count: p.workspaces.length,
      createdAt: p.createdAt,
    })
  }
  async backup(excludeRun?: string) {
    return this.transaction('r', this.tables, async () =>
      verifyArchive({
        schemaVersion: 1,
        exportedAt: now(),
        ...Object.fromEntries(
          await Promise.all(
            this.tables.map(async (t) => [
              t.name,
              t.name === 'runs' && excludeRun
                ? await this.runs.where('id').notEqual(excludeRun).toArray()
                : await t.toArray(),
            ]),
          ),
        ),
      }),
    )
  }
  async restore(raw: unknown, replace: boolean) {
    const data = verifyArchive(raw)
    return this.transaction('rw', this.tables, async () => {
      let imported = 0,
        skipped = 0
      for (const t of this.tables) {
        if (replace) await t.clear()
        const rows = data[t.name as keyof typeof data]
        if (!Array.isArray(rows)) throw Error('invalid_archive')
        const existing = new Set(await t.toCollection().primaryKeys())
        const add = rows.filter((r) => !existing.has(r.id))
        await t.bulkAdd(add)
        imported += add.length
        skipped += rows.length - add.length
      }
      await this.backup()
      return { imported, skipped }
    })
  }
  async clearData() {
    await this.transaction('rw', this.tables, async () => {
      for (const t of this.tables) {
        await t.clear()
        if (await t.count()) throw Error('verify_failed')
      }
    })
  }
}
export const db = new Database()
export function newRun(kind: Run['kind']): Run {
  return { id: id(), kind, status: 'running', startedAt: now(), updatedAt: now(), stage: kind }
}
