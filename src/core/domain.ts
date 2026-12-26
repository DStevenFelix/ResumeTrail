import { z } from 'zod'
import MiniSearch from 'minisearch'
import type { Settings, Plan, Workspace, Checkpoint, TabSnapshot, AiText } from './types'
import type { ScanTab } from '../ports/browser-port'
export const now = () => new Date().toISOString()
export const id = () => crypto.randomUUID()
export function ai(text: string, editedByUser = false): AiText {
  return { source: 'ai', text, editedByUser, generatedAt: now() }
}
export const defaults: Settings = {
  language: 'auto',
  model: { baseUrl: '', apiKey: '', model: '', temperature: 0.2, structuredMode: 'unknown' },
  consent: { accepted: false, excerptsAllowed: false },
  mode: 'review',
  auto: { saveWorkspaces: false, groupTabs: false },
  defaults: {
    scan: 'current_window',
    createGroup: false,
    resumeNewWindow: true,
    dedupeOnResume: true,
    stripQueryOnSave: false,
  },
  excludedDomains: [],
  limits: {
    maxTabsPerRun: 60,
    maxExcerptChars: 2000,
    maxExcerptPages: 12,
    maxToolSteps: 6,
    runTimeoutMs: 120000,
    callTimeoutMs: 60000,
    tokenBudget: 30000,
  },
}
export const endpoint = (url: string) => {
  const u = new URL(url)
  if (
    (u.protocol !== 'https:' &&
      !(u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))) ||
    u.username ||
    u.password ||
    u.search ||
    u.hash
  )
    throw Error('invalid_endpoint')
  return u
}
export function allowed(raw: string) {
  if (!URL.canParse(raw)) return false
  const u = new URL(raw)
  return (
    ['http:', 'https:'].includes(u.protocol) &&
    !u.username &&
    !u.password &&
    u.hostname !== 'chromewebstore.google.com' &&
    !(u.hostname === 'chrome.google.com' && u.pathname.startsWith('/webstore'))
  )
}
export const blocked = (host: string, settings: Settings) =>
  settings.excludedDomains.some((d) => host === d || host.endsWith('.' + d))
export function scan(input: ScanTab[], s: Settings) {
  const tabs: Record<string, ScanTab> = {}
  const excluded = { restricted: 0, byUser: 0, overLimit: 0 }
  const skipped: { title: string; why: string }[] = []
  let count = 0
  for (const t of input) {
    if (['about:blank', 'chrome://newtab/', 'chrome://new-tab-page/'].includes(t.url)) continue
    const why = !allowed(t.url)
      ? 'restricted'
      : blocked(new URL(t.url).hostname, s)
        ? 'byUser'
        : count >= s.limits.maxTabsPerRun
          ? 'overLimit'
          : null
    if (why) {
      excluded[why]++
      skipped.push({ title: t.title, why })
      continue
    }
    tabs['t' + ++count] = t
  }
  return {
    tabs,
    skipped,
    scope: {
      mode: s.defaults.scan,
      windowIds: [...new Set(input.map((t) => t.windowId))],
      scannedAt: now(),
      tabCount: count + skipped.length,
      excluded,
    },
  }
}
export type Scan = ReturnType<typeof scan>
export function metadata(t: { title: string; url: string; pinned: boolean }, ref: string) {
  const u = new URL(t.url)
  return {
    ref,
    title: t.title.slice(0, 120),
    domain: u.hostname,
    path: u.pathname.slice(0, 160),
    pinned: t.pinned,
  }
}
export type Library = {
  workspaces: Workspace[]
  checkpoints: Checkpoint[]
  tabSnapshots: TabSnapshot[]
}
export function search(lib: Library, q: string) {
  const date = q.match(/昨天|今天|yesterday|today/i)?.[0]
  const day = new Date()
  if (date && /昨天|yesterday/i.test(date)) day.setDate(day.getDate() - 1)
  const pool = lib.workspaces.filter(
    (w) => !date || new Date(w.updatedAt).toDateString() === day.toDateString(),
  )
  const term = q
    .replace(date ?? '', '')
    .trim()
    .toLowerCase()
  if (!term) return pool
  const index = new MiniSearch({ fields: ['name', 'content'] })
  const docs = pool.map((w) => ({
    id: w.id,
    name: w.name,
    content: [
      w.description,
      ...lib.checkpoints
        .filter((c) => c.workspaceId === w.id)
        .flatMap((c) => [c.goalSummary?.text, c.userProgressNote?.text]),
      ...lib.tabSnapshots.filter((t) => t.workspaceId === w.id).flatMap((t) => [t.title, t.domain]),
    ].join(' '),
  }))
  index.addAll(docs)
  const ids = new Set(index.search(term, { prefix: true }).map((r) => r.id))
  return pool.filter(
    (w, i) => ids.has(w.id) || (w.name + ' ' + docs[i]!.content).toLowerCase().includes(term),
  )
}
export const nameSchema = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .refine((s) => ![...s].some((c) => c.charCodeAt(0) < 32))
export function validate(p: Plan, lib: Library) {
  const refs = p.workspaces.flatMap((w) => w.members.map((m) => m.ref))
  const all = refs.concat(p.unassigned.map((u) => u.ref))
  if (!p.resume && !refs.length) throw Error('empty')
  if (
    new Set(all).size !== all.length ||
    Object.keys(p.refMap).length !== all.length ||
    all.some((r) => !Object.hasOwn(p.refMap, r) || !allowed(p.refMap[r]!.url))
  )
    throw Error('invalid_refs')
  if (new Set(p.workspaces.map((w) => w.name.trim())).size !== p.workspaces.length)
    throw Error('duplicate_name')
  for (const w of p.workspaces) {
    if (!nameSchema.safeParse(w.name).success || !w.members.length)
      throw Error('invalid_name_or_empty')
    if (
      w.action === 'append' &&
      !lib.workspaces.some((x) => x.id === w.targetWorkspaceId && x.status === 'active')
    )
      throw Error('invalid_workspace')
  }
  if (
    p.resume &&
    (!lib.workspaces.some((w) => w.id === p.resume!.workspaceId) ||
      !lib.checkpoints.some(
        (c) =>
          c.id === p.resume!.checkpointId &&
          c.workspaceId === p.resume!.workspaceId &&
          c.tabCount > 0,
      ))
  )
    throw Error('invalid_checkpoint')
  if (
    p.proposedDestructive.some(
      (d) => d.type !== 'close_tabs' || d.refs.some((r) => !refs.includes(r)),
    )
  )
    throw Error('invalid_action')
}
export function auto(p: Plan, s: Settings, unique: boolean) {
  return (
    s.mode === 'auto' &&
    !p.proposedDestructive.length &&
    (!p.resume || unique) &&
    p.workspaces.every((w) => s.auto.saveWorkspaces && (!w.createGroup || s.auto.groupTabs))
  )
}
export function basePlan(data: Scan, runId: string): Plan {
  return {
    id: id(),
    kind: 'smart_save',
    createdAt: now(),
    trigger: 'button',
    scope: data.scope,
    refMap: data.tabs,
    workspaces: [],
    unassigned: [],
    permissionsNeeded: [],
    risks: [],
    proposedDestructive: [],
    status: 'proposed',
    runId,
    modelCallIds: [],
  }
}
