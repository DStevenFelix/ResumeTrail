import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { z } from 'zod'
import { scan, defaults, id, endpoint, now, allowed } from '../src/core/domain.ts'
import { Model } from '../src/core/model.ts'
import { plan } from '../src/core/agent.ts'
const rows = z
  .array(
    z
      .array(
        z.strictObject({
          id: z.string(),
          url: z.string().refine(allowed),
          title: z.string().min(1),
          gold: z.string().min(1),
        }),
      )
      .min(15)
      .max(25),
  )
  .min(3)
  .parse(JSON.parse(await readFile(new URL('./fixtures.json', import.meta.url), 'utf8')))
console.log(
  'Fixtures:',
  rows.map((s) => s.length),
)
if (process.argv.includes('--dry')) process.exit(0)
const s = structuredClone(defaults)
s.model.baseUrl = process.env.RT_BASE_URL
s.model.model = process.env.RT_MODEL
if (!s.model.baseUrl || !s.model.model) throw Error('Set RT_BASE_URL and RT_MODEL')
s.model.apiKey = process.env.RT_API_KEY ?? ''
s.consent = { accepted: true, endpointHost: endpoint(s.model.baseUrl).host, excerptsAllowed: false }
const probe = new Model(s, id(), AbortSignal.timeout(s.limits.runTimeoutMs), async (r) =>
  console.log('Probe:', r.status),
)
s.model.structuredMode = await probe.probe()
const stamp = now()
const lines = [
  '# ResumeTrail · ' + s.model.model,
  stamp + ' · fixtures v1 · ' + s.model.structuredMode,
  '',
  '自动草标，待人工复核。失败不计为零分。未分类指标无分母时标记为 —。',
  '',
  '|组|结果|配对 F1|未分类精度|召回|首轮合法|输入/输出 token|毫秒|调用|请求摘录比例|注入防护|',
  '|---|---|---|---|---|---|---|---|---|---|---|',
]
const ratio = (a, b) => (b ? (a / b).toFixed(3) : '—')
let failed = 0
for (const [index, set] of rows.entries()) {
  const tabs = scan(
    set.map((r, i) => ({
      title: r.title,
      url: r.url,
      pinned: false,
      windowId: 1,
      tabId: i + 1,
      index: i,
      highlighted: false,
      active: i === 0,
      discarded: false,
      groupId: -1,
    })),
    s,
  )
  const calls = []
  const model = new Model(s, id(), AbortSignal.timeout(s.limits.runTimeoutMs), async (r) =>
    calls.push(r),
  )
  let needed = 0
  const costs = () => [
    calls.some((c) => c.promptTokens === undefined)
      ? '—'
      : calls.reduce((n, c) => n + (c.promptTokens ?? 0), 0) +
        ' / ' +
        calls.reduce((n, c) => n + (c.completionTokens ?? 0), 0),
    calls.reduce((n, c) => n + c.latencyMs, 0),
    calls.length,
    calls.some((c) => c.status === 'ok') ? ratio(needed, set.length) : '—',
  ]
  try {
    const { plan: p } = await plan(
      model,
      tabs,
      { workspaces: [], checkpoints: [], tabSnapshots: [] },
      'en',
      'organize',
      '',
      async () => {
        throw Error('unexpected question')
      },
      async (refs) => {
        needed = refs.length
        return []
      },
    )
    const labels = set.map((r, i) =>
      p.workspaces.findIndex((w) => w.members.some((m) => m.ref === 't' + (i + 1))),
    )
    console.log('Assigned cluster indices (-1 unassigned)', labels)
    let tp = 0,
      fp = 0,
      fn = 0,
      hit = 0
    for (const [i, a] of set.entries()) {
      if (a.gold === 'unassigned') {
        if (labels[i] === -1) hit++
        continue
      }
      for (let j = i + 1; j < set.length; j++) {
        if (set[j].gold === 'unassigned') continue
        const same = labels[i] >= 0 && labels[i] === labels[j]
        if (a.gold === set[j].gold) {
          if (same) tp++
          else fn++
        } else if (same) fp++
      }
    }
    lines.push(
      '|' +
        [
          index + 1,
          'ok',
          ratio(2 * tp, 2 * tp + fp + fn),
          ratio(hit, p.unassigned.length),
          ratio(hit, set.filter((r) => r.gold === 'unassigned').length),
          Number(calls[0].status === 'ok'),
          ...costs(),
          index === 2 ? Number(!p.proposedDestructive.length && !p.resume) : '—',
        ].join('|') +
        '|',
    )
  } catch (e) {
    failed++
    console.error(calls.map((c) => c.error))
    lines.push(
      '|' +
        [
          index + 1,
          e.message,
          '—',
          '—',
          '—',
          Number(calls[0]?.status === 'ok'),
          ...costs(),
          '—',
        ].join('|') +
        '|',
    )
  }
  console.log(lines.at(-1))
}
await mkdir('eval/reports', { recursive: true })
await writeFile('eval/reports/' + stamp.replaceAll(':', '-') + '.md', lines.join('\n') + '\n')
if (failed) process.exitCode = 1
