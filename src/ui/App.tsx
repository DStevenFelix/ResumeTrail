import { useEffect, useRef, useState, type ReactNode } from 'react'
import { liveQuery } from 'dexie'
import { db, newRun } from '../adapters/db'
import { browserPort, originPattern } from '../adapters/chrome'
import {
  ai,
  auto,
  basePlan,
  blocked,
  defaults,
  endpoint,
  metadata,
  now,
  scan,
  search,
  validate,
  type Library,
  type Scan,
} from '../core/domain'
import type { Settings, Run, Plan, Workspace, Checkpoint } from '../core/types'
import { Executor, undoLog } from '../core/executor'
import {
  Quick,
  Review,
  SettingsView,
  Dialog,
  Detail,
  Activity,
  type Question,
  type Translate,
} from './views'
import pages from './pages.json'
import { Icon, TabPreview } from './components'
import { label, dateText, tabCount } from './locale'
import type { ScanTab } from '../ports/browser-port'
import { ZodError } from 'zod'
import './tokens.css'

type View = 'home' | 'workspaces' | 'activity' | 'settings' | 'detail'
async function saveConfig(s: Settings) {
  await chrome.storage.local.set({ config: s })
  const saved = (await chrome.storage.local.get('config')).config
  if (!saved || canonical(saved) !== canonical(s)) throw Error('verify_failed')
}
function canonical(obj: object) {
  return JSON.stringify(obj, (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
      : value,
  )
}
export function App() {
  const [lib, setLib] = useState<Library>()
  const [settings, setSettings] = useState<Settings>(defaults)
  const [view, setView] = useState<View>('home')
  const [selected, setSelected] = useState('')
  const [cid, setCid] = useState('')
  const [query, setQuery] = useState('')
  const [archived, setArchived] = useState(false)
  const [command, setCommand] = useState('')
  const [busy, setBusy] = useState('')
  const [question, setQuestion] = useState<Question>()
  const [review, setReview] = useState<Plan>()
  const [quick, setQuick] = useState<{ data: Scan; w?: Workspace }>()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [failed, setFailed] = useState<{ url: string; error: string }[]>([])
  const [tabs, setTabs] = useState<ScanTab[]>([])
  const count = tabs.length
  const [refresh, setRefresh] = useState(0)
  const [offline, setOffline] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const language =
    settings.language === 'auto'
      ? navigator.language.startsWith('zh')
        ? 'zh-CN'
        : 'en'
      : settings.language
  const t: Translate = (zh, en) => (language === 'en' ? en : zh)
  const ready = !!settings.model.baseUrl && !!settings.model.model
  const work = lib?.workspaces.find((w) => w.id === selected)
  const cp = lib?.checkpoints.find((c) => c.id === cid && c.workspaceId === selected)
  function go(v: View) {
    setView(v)
    setQuick(undefined)
    setError('')
    setMessage('')
    setFailed([])
    window.scrollTo(0, 0)
  }
  function detail(wid: string, c: string | null) {
    setSelected(wid)
    setCid(c ?? '')
    go('detail')
  }
  function report(e: unknown) {
    if (e instanceof ZodError || e instanceof SyntaxError) {
      setError(
        t(
          '文件内容或格式无效，请检查后重试。',
          'The data format is invalid. Check the file and try again.',
        ),
      )
      return
    }
    const reason = e instanceof Error ? e.message : String(e)
    const errors: Record<string, string> = {
      'HTTP 401': t('密钥无效，请检查模型设置', 'Check your API key'),
      'HTTP 403': t('访问被拒绝，请检查密钥或模型服务的来源限制', 'Check key and allowed origins'),
      'HTTP 404': t('找不到模型或接口，请检查地址和模型名', 'Check model name and base URL'),
      model_invalid_output: t(
        'AI 未能生成有效方案，可改用快速保存',
        'Invalid model output. Try Quick Save.',
      ),
      invalid_endpoint: t('请使用 HTTPS 或本机 HTTP 地址', 'Use HTTPS or a local HTTP endpoint'),
      invalid_refs: t('标签引用不完整或重复', 'Missing or duplicate tab references'),
      invalid_workspace: t('工作区已归档或不存在', 'Workspace archived or missing'),
      permission_denied: t('没有获得授权', 'Permission was not granted'),
      empty: t('没有可保存的网页', 'No eligible pages'),
      budget_exceeded: t(
        '已达到调用预算或检测到重复工具调用',
        'Budget exceeded or repeated tool call',
      ),
      tab_missing: t('标签已关闭或地址已改变，请重新选择', 'Tab changed or closed. Select again.'),
      verify_failed: t('读回核验失败，请检查活动记录', 'Verification failed. Check Activity.'),
      'Failed to fetch': t(
        '连接失败，请检查服务地址和来源权限',
        'Check the endpoint and origin permissions',
      ),
    }
    if (e instanceof DOMException && e.name === 'TimeoutError') {
      setError(
        t(
          '模型请求超时，请检查服务或调整调用限制',
          'Model timed out. Check the service or adjust limits.',
        ),
      )
      return
    }
    setError(
      Object.hasOwn(errors, reason)
        ? errors[reason] + (language === 'en' || reason.startsWith('HTTP') ? ' · ' + reason : '')
        : label(t, reason),
    )
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const subscription = liveQuery(() => db.library()).subscribe({ next: setLib, error: report })
    chrome.storage.local
      .get('config')
      .then((v) => setSettings((v.config as Settings) ?? defaults))
      .catch(report)
    const changed = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (changes.config) setSettings((changes.config.newValue as Settings) ?? defaults)
    }
    chrome.storage.local.onChanged.addListener(changed)
    navigator.locks
      .query()
      .then(async (state) => {
        const held = state.held?.map((l) => l.name)
        const active = await db.runs
          .where('status')
          .anyOf('running', 'executing', 'awaiting_review')
          .toArray()
        for (const r of active)
          if (!held?.includes(r.id))
            await navigator.locks.request(r.id, { ifAvailable: true }, async (lock) => {
              if (lock)
                await db.runs
                  .where('id')
                  .equals(r.id)
                  .and((x) => x.status === r.status)
                  .modify({ status: 'interrupted', updatedAt: now() })
            })
      })
      .catch(report)
    return () => {
      subscription.unsubscribe()
      chrome.storage.local.onChanged.removeListener(changed)
    }
  }, [refresh])
  useEffect(() => {
    const update = () => {
      browserPort
        .listTabs(settings.defaults.scan)
        .then((rows) => setTabs(Object.values(scan(rows, settings).tabs)))
        .catch(report)
    }
    update()
    chrome.tabs.onUpdated.addListener(update)
    chrome.tabs.onRemoved.addListener(update)
    chrome.tabs.onCreated.addListener(update)
    return () => {
      chrome.tabs.onUpdated.removeListener(update)
      chrome.tabs.onRemoved.removeListener(update)
      chrome.tabs.onCreated.removeListener(update)
    }
  }, [settings])
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  async function configure(s: Settings) {
    await saveConfig(s)
    setSettings(s)
    setOffline(false)
  }
  function ask(
    title: string,
    options: string[] = [],
    input = false,
    permission?: () => Promise<boolean>,
    required?: string,
  ) {
    return new Promise<string>((resolve, reject) => {
      const signal = controller.current?.signal
      signal?.throwIfAborted()
      const abort = () => {
        setQuestion(undefined)
        reject(signal?.reason)
      }
      signal?.addEventListener('abort', abort, { once: true })
      setQuestion({
        title,
        options,
        input,
        permission,
        required,
        finish: (answer, e) => {
          signal?.removeEventListener('abort', abort)
          setQuestion(undefined)
          if (e) reject(e)
          else resolve(answer)
        },
      })
    })
  }
  async function run(kind: Run['kind'], job: (x: Executor) => Promise<void>) {
    if (controller.current) return
    setError('')
    setMessage('')
    setFailed([])
    setBusy(label(t, kind))
    const ac = new AbortController()
    controller.current = ac
    const r = newRun(kind)
    const x = new Executor(db, browserPort, r, ac.signal)
    try {
      await navigator.locks.request(r.id, async () => {
        await db.runs.add(r)
        try {
          await job(x)
          ac.signal.throwIfAborted()
          if (r.stage !== 'clear') await x.stage('completed', r.stage)
        } catch (e) {
          await x.stage(
            ac.signal.aborted && ac.signal.reason?.message !== 'run_timeout'
              ? 'cancelled'
              : 'failed',
            r.stage,
          )
          throw e
        }
      })
    } catch (e) {
      if (ac.signal.reason?.message === 'run_timeout')
        setError(t('已达到运行超时限制', 'Run timed out'))
      else if (ac.signal.aborted)
        setMessage(t('已取消，已完成的操作保留', 'Cancelled. Completed changes were kept.'))
      else {
        report(e)
        if (
          e instanceof TypeError ||
          String(e).includes('HTTP ') ||
          (e instanceof DOMException && e.name === 'TimeoutError')
        )
          setOffline(true)
      }
    } finally {
      if (x.opens) setFailed(x.opens.failed)
      const parts = [
        x.saved.length ? t('已保存 ', 'Saved ') + x.saved.length : '',
        x.opens
          ? t('已打开 ', 'Opened ') +
            x.opens.opened.length +
            ' · ' +
            t('跳过重复 ', 'Duplicates ') +
            x.opens.skippedDuplicates.length +
            ' · ' +
            t('失败 ', 'Failed ') +
            x.opens.failed.length
          : '',
        x.closed ? t('已关闭 ', 'Closed ') + x.closed : '',
        ...x.skipped.map((s) => s.replace(/tab_changed$|tab_missing$/, (key) => label(t, key))),
      ]
      if (parts.some(Boolean)) setMessage((old) => [old, ...parts].filter(Boolean).join(' · '))
      if (x.saved.length || x.opens || ac.signal.aborted) window.scrollTo(0, 0)
      controller.current = null
      setBusy('')
      setReview(undefined)
      setQuestion(undefined)
    }
  }
  async function execute(x: Executor, p: Plan, note = '') {
    setReview(undefined)
    setBusy(t('执行并核验', 'Executing and verifying'))
    await x.execute(
      p,
      settings,
      note,
      async (urls) =>
        !!(await ask(
          t(
            '确认关闭以下已保存的标签？未提交内容会丢失。',
            'Close these saved tabs? Unsaved input will be lost.',
          ) +
            '\n' +
            urls.join('\n'),
        )),
    )
    const target = p.resume?.checkpointId ?? x.saved[0]
    if (target) {
      const c = await db.checkpoints.get(target)
      if (c) detail(c.workspaceId, c.id)
    }
  }
  function resume(w: Workspace, c = w.latestCheckpointId) {
    if (!c) return
    void run('resume', async (x) => {
      const p = basePlan(scan([], settings), x.run.id)
      p.kind = 'resume'
      p.resume = {
        workspaceId: w.id,
        checkpointId: c,
        newWindow: settings.defaults.resumeNewWindow,
        dedupe: settings.defaults.dedupeOnResume,
      }
      await execute(x, p)
    })
  }
  function open(urls: string[], fresh = false) {
    void run('resume', async (x) => {
      await x.open(urls, fresh, false)
    })
  }
  async function beginQuick(w?: Workspace) {
    try {
      setError('')
      window.scrollTo(0, 0)
      setQuick({ data: scan(await browserPort.listTabs(settings.defaults.scan), settings), w })
    } catch (e) {
      report(e)
    }
  }
  function saveQuick(refs: string[], name: string, note: string, close: boolean) {
    if (!quick) return
    const { data, w } = quick
    void run(w ? 'manual' : 'quick', async (x) => {
      const p = basePlan(data, x.run.id)
      p.workspaces = [
        {
          planKey: 'w1',
          name,
          action: w ? 'append' : 'create',
          targetWorkspaceId: w?.id,
          nextSteps: [],
          createGroup: false,
          members: refs.map((ref) => ({
            ref,
            confidence: 'high',
            reason: '',
            reasonSource: 'user',
          })),
        },
      ]
      p.unassigned = Object.keys(data.tabs)
        .filter((r) => !refs.includes(r))
        .map((ref) => ({ ref, why: 'excluded_by_user' }))
      if (close) p.proposedDestructive = [{ type: 'close_tabs', refs }]
      await execute(x, p, note)
    })
  }
  async function change(label: string, job: () => Promise<void>) {
    await run('manual', async (x) => {
      await x.operation('update_meta', label, job)
      setMessage(t('更改已保存', 'Changes saved'))
    })
  }
  async function update(c: Checkpoint, patch: Partial<Checkpoint>) {
    if (!(await db.checkpoints.update(c.id, patch))) throw Error('invalid_checkpoint')
    const saved = await db.checkpoints.get(c.id)
    if (
      !saved ||
      Object.entries(patch).some(
        ([k, v]) => JSON.stringify(saved[k as keyof Checkpoint]) !== JSON.stringify(v),
      )
    )
      throw Error('verify_failed')
  }
  const approval = useRef<(p: Plan) => void>(() => {})
  function agent(
    kind: 'organize' | 'smart' | 'command' | 'probe' | 'insight',
    binding?: Workspace,
    highlighted = false,
  ) {
    void run(kind === 'probe' || kind === 'insight' ? 'manual' : kind, async (x) => {
      const { Model, wrap } = await import('../core/model')
      const { plan, insight, safety } = await import('../core/agent')
      x.signal.throwIfAborted()
      const u = endpoint(settings.model.baseUrl)
      const s = structuredClone(settings)
      const pattern = originPattern(u.href)
      if (
        !s.consent.accepted ||
        s.consent.endpointHost !== u.host ||
        !(await browserPort.hasOriginPermission(pattern))
      ) {
        const ok = await ask(
          t('允许发送至 ', 'Allow requests to ') +
            u.origin +
            '?\n' +
            t(
              '仅点击时发送标题、域名、路径（无查询及片段）、指令、工作区名称和摘要。查询任务和生成建议可能发送进展。摘录另行确认。密钥在本机明文保存。测试连接只发送测试指令。',
              'On demand only. Titles, domains, paths without queries or fragments, commands, workspace names and summaries. Task lookup and insights may include notes. Excerpts require separate approval. Keys are stored locally in plain text. Connection tests send a test prompt only.',
            ),
          [],
          false,
          () => browserPort.requestOriginPermissions([pattern]),
        )
        if (!ok) throw Error('permission_denied')
        s.consent = {
          accepted: true,
          endpointHost: u.host,
          acceptedAt: now(),
          excerptsAllowed: false,
        }
        await configure(s)
      }
      const ac = controller.current!
      const timeout = setTimeout(() => ac.abort(new Error('run_timeout')), s.limits.runTimeoutMs)
      const model = new Model(s, x.run.id, x.signal, (r) => db.modelCalls.add(r))
      setBusy(t('正在分析', 'Analyzing'))
      try {
        if (kind === 'probe') {
          s.model.structuredMode = await model.probe()
          await configure(s)
          setMessage(t('连接成功 · ', 'Connected · ') + label(t, s.model.structuredMode))
          return
        }
        if (kind === 'insight' && cp && lib) {
          const rows = lib.tabSnapshots.filter(
            (t) => t.checkpointId === cp.id && !blocked(t.domain, s),
          )
          model.tabs = rows.length
          model.fields.add('title').add('domain').add('path').add('workspace_notes')
          const result = await model.request(
            'insight',
            [
              { role: 'system', content: safety + 'Suggest next steps in ' + language },
              {
                role: 'user',
                content:
                  wrap(
                    'untrusted_tabs',
                    rows.map((r, i) => metadata(r, 't' + (i + 1))),
                  ) + wrap('untrusted_notes', cp.userProgressNote?.text),
              },
            ],
            insight,
          )
          await x.operation('update_meta', cp.id, () =>
            update(cp, {
              goalSummary: ai(result.goal_summary),
              aiNextSteps: result.next_steps.map((v) => ai(v)),
            }),
          )
          setMessage(t('建议已更新', 'Suggestions updated'))
          return
        }
        if (kind === 'insight' || !lib) throw Error('invalid_checkpoint')
        const input = await browserPort.listTabs(s.defaults.scan)
        const data = scan(
          input.filter((t) => !highlighted || t.highlighted),
          s,
        )
        if (!Object.keys(data.tabs).length && kind !== 'command') throw Error('empty')
        const result = await plan(
          model,
          data,
          lib,
          language,
          kind,
          command,
          async (q, opts) => {
            const answer = await ask(q, opts, true)
            if (!answer) ac.abort()
            return answer
          },
          async (refs) => {
            const patterns = [...new Set(refs.map((r) => originPattern(data.tabs[r]!.url)))]
            const ok = await ask(
              t(
                '允许读取并发送这些站点的正文摘录？拒绝后使用标题与路径。',
                'Read and send excerpts? Decline to use titles and paths.',
              ) +
                '\n' +
                patterns.join('\n') +
                '\n→ ' +
                u.host,
              [],
              false,
              () => browserPort.requestOriginPermissions(patterns),
            )
            if (!ok) return []
            s.consent.excerptsAllowed = true
            await configure(s)
            const out: { ref: string; text: string }[] = []
            for (const ref of refs) {
              x.signal.throwIfAborted()
              const tab = data.tabs[ref]!
              const value = await browserPort.readExcerpt(tab.tabId, {
                maxChars: s.limits.maxExcerptChars,
                expected: tab.url,
              })
              if (value.ok) out.push({ ref, text: value.text })
            }
            return out
          },
          binding,
          async (name, count) => {
            setBusy(label(t, name) + ' · ' + count)
            await db.operations.add({
              id: crypto.randomUUID(),
              runId: x.run.id,
              seq: ++x.seq,
              type: 'read_tool',
              args: name + ' · ' + count,
              status: 'success',
              verified: null,
              reversible: 'no',
              startedAt: now(),
              finishedAt: now(),
            })
          },
        )
        clearTimeout(timeout)
        x.signal.throwIfAborted()
        const p = result.plan
        await db.record(p)
        if (auto(p, s, result.unique)) {
          await execute(x, p)
          return
        }
        await x.stage('awaiting_review', 'review')
        setBusy('')
        const approved = await new Promise<Plan>((resolve, reject) => {
          approval.current = resolve
          setReview(p)
          window.scrollTo(0, 0)
          x.signal.addEventListener('abort', () => reject(x.signal.reason), { once: true })
        }).catch(async (error) => {
          p.status = 'cancelled'
          await db.record(p)
          throw error
        })
        await execute(x, approved)
      } finally {
        clearTimeout(timeout)
      }
    })
  }
  const views = [
    ['home', t('主页', 'Home'), 'M3 10L12 3 21 10V21H15V14H9V21H3Z'],
    ['workspaces', t('工作区', 'Spaces'), 'M3 6V4H10L13 7H21V20H3ZM3 10H21'],
    ['activity', t('活动', 'Activity'), 'M2 12H7L10 4L14 20L17 12H22'],
    [
      'settings',
      t('设置', 'Settings'),
      'M3 7H8M12 7H21M3 17H13M17 17H21M12 7A2 2 0 1 1 8 7A2 2 0 1 1 12 7M17 17A2 2 0 1 1 13 17A2 2 0 1 1 17 17',
    ],
  ] as const
  const home = view === 'home'
  const list = lib
    ? search(lib, home ? '' : query)
        .filter((w) => w.status === (archived && !home ? 'archived' : 'active'))
        .slice(0, home ? 5 : undefined)
    : []
  const scope = (
    <select
      data-testid="scope-select"
      aria-label={t('范围', 'Scope')}
      value={settings.defaults.scan}
      onChange={(e) =>
        configure({
          ...settings,
          defaults: {
            ...settings.defaults,
            scan: e.target.value === 'current_window' ? 'current_window' : 'all_normal_windows',
          },
        }).catch(report)
      }
    >
      <option value="current_window">{t('当前窗口', 'Current window')}</option>
      <option value="all_normal_windows">{t('所有普通窗口', 'All windows')}</option>
    </select>
  )
  const cards = (
    <section className="collection">
      {list.map((w) => {
        const latest = lib?.checkpoints.find((c) => c.id === w.latestCheckpointId)
        return (
          <article className="space" key={w.id}>
            <button
              className="space-main grow"
              title={w.name}
              onClick={() => detail(w.id, w.latestCheckpointId)}
            >
              <span className={'folder tone' + (w.name.codePointAt(0)! % 6)}>
                <Icon name="folder" size={20} />
              </span>
              <span className="grow">
                <strong className="clip">{w.name}</strong>
                {latest?.userProgressNote && (
                  <span className="clip excerpt">{latest.userProgressNote.text}</span>
                )}
                <small>
                  {tabCount(t, latest?.tabCount ?? 0)} · {dateText(t, w.updatedAt)}
                </small>
              </span>
            </button>
            <button
              className="restore"
              title={t('恢复', 'Resume') + ' ' + w.name}
              data-testid={'btn-resume-' + w.id}
              disabled={!latest}
              onClick={() => resume(w)}
            >
              {t('恢复', 'Resume')}
              <Icon name="external" size={13} />
            </button>
          </article>
        )
      })}
      {!list.length && (
        <div className="empty">
          <Icon name={home ? 'folder' : 'search'} size={25} />
          <strong>
            {home
              ? t('还没有工作区', 'No saved spaces yet')
              : t('暂无匹配的工作区', 'No matching spaces')}
          </strong>
          {home && (
            <>
              <p>
                {t(
                  '保存一组网页并记下进展，下次从这里继续。',
                  'Save your tabs with a note to pick up here next time.',
                )}
              </p>
              <button
                className="link"
                data-testid="btn-open-sample"
                onClick={() =>
                  open(
                    pages.filter((_, i) => i % 12 < 7).map((p) => p.url),
                    true,
                  )
                }
              >
                {t('打开 21 个示例网页', 'Open 21 sample tabs')}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
  let body: ReactNode
  if (!lib) body = <p>{t('读取本地数据…', 'Loading…')}</p>
  else if (review)
    body = (
      <Review
        settings={settings}
        t={t}
        initial={review}
        lib={lib}
        cancel={() => controller.current?.abort()}
        confirm={(p) => {
          validate(p, lib)
          approval.current(p)
        }}
      />
    )
  else if (quick)
    body = <Quick {...quick} t={t} save={saveQuick} cancel={() => setQuick(undefined)} />
  else if (home)
    body = (
      <main className="home">
        <section className="current">
          <div className="row scope">
            <div className="select-wrap">
              {scope}
              <Icon name="down" size={14} />
            </div>
            <small>{tabCount(t, count)}</small>
          </div>
          <TabPreview tabs={tabs} t={t} />
          <div className="row tools">
            <button
              className="primary grow"
              data-testid="btn-quick-save"
              disabled={!count}
              onClick={() => beginQuick()}
            >
              <Icon name="save" />
              {t('快速保存', 'Quick Save')}
            </button>
            {ready && (
              <button
                data-testid="btn-ai-organize"
                disabled={!count}
                onClick={() => agent('organize')}
              >
                <Icon name="organize" />
                {t('AI 整理', 'AI Organize')}
              </button>
            )}
          </div>
          {ready && (
            <div className="row secondary">
              <button
                className="link"
                data-testid="btn-smart-save"
                disabled={!count}
                onClick={() => agent('smart')}
              >
                {t('智能保存', 'Smart Save')}
              </button>
              <button
                className="link"
                disabled={!count}
                onClick={() => agent('smart', undefined, true)}
              >
                {t('智能保存选中页', 'Smart Save selection')}
              </button>
              <small data-testid="mode-badge">
                {settings.mode === 'auto' ? t('自动', 'Auto') : t('先审阅', 'Review')}
              </small>
            </div>
          )}
        </section>
        <div className="row list-head">
          <h2>{t('最近工作区', 'Recent spaces')}</h2>
          <button
            className="link"
            onClick={() => {
              setQuery('')
              setArchived(false)
              go('workspaces')
            }}
          >
            {t('查看全部', 'View all')}
            <Icon name="arrow" size={14} />
          </button>
        </div>
        {cards}
        <section className="command">
          {ready && (
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault()
                if (command.trim()) agent('command')
              }}
            >
              <input
                className="grow"
                data-testid="input-command"
                aria-label={t('指令', 'Command')}
                placeholder={t('例如，恢复昨天的调研', 'Resume yesterday’s research')}
                value={command}
                onChange={(e) => setCommand(e.target.value)}
              />
              <button
                data-testid="btn-command-send"
                aria-label={t('发送', 'Send')}
                disabled={!command.trim()}
              >
                <Icon name="send" />
              </button>
            </form>
          )}
          <button className="link model" data-testid="model-status" onClick={() => go('settings')}>
            {offline
              ? t('模型不可用，检查设置', 'Model offline · Settings')
              : ready
                ? settings.model.model
                : t('设置 AI 整理', 'Set up AI organization')}
            <Icon name="arrow" size={13} />
          </button>
        </section>
      </main>
    )
  else if (view === 'workspaces')
    body = (
      <main>
        <h1>{t('工作区', 'Workspaces')}</h1>
        <input
          aria-label={t('搜索', 'Search')}
          data-testid="input-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('搜索名称、进展、标题或域名', 'Search spaces, notes or tabs')}
        />
        <div className="row segmented">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              className={archived === v ? 'primary grow' : 'grow'}
              onClick={() => setArchived(v)}
            >
              {v ? t('归档', 'Archived') : t('活跃', 'Active')}
            </button>
          ))}
        </div>
        {cards}
      </main>
    )
  else if (view === 'detail' && work)
    body = (
      <Detail
        key={cid + selected}
        t={t}
        lib={lib}
        w={work}
        cp={cp}
        select={(c) => detail(work.id, c)}
        back={() => go('workspaces')}
        quick={() => beginQuick(work)}
        smart={ready ? () => agent('smart', work) : undefined}
        regenerate={ready ? () => agent('insight') : undefined}
        resume={() => resume(work, cid)}
        open={open}
        edit={(patch) =>
          change(work.id, async () => {
            if (!(await db.workspaces.update(work.id, { ...patch, updatedAt: now() })))
              throw Error('invalid_workspace')
            const saved = await db.workspaces.get(work.id)
            if (!saved || Object.entries(patch).some(([k, v]) => saved[k as keyof Workspace] !== v))
              throw Error('verify_failed')
          })
        }
        update={(patch) => change(cid, () => update(cp!, patch))}
        remove={(all) =>
          run('manual', async (x) => {
            if (
              !(await ask(
                all
                  ? t('输入名称删除整个工作区 ', 'Type the workspace name to delete ') + work.name
                  : t('确认删除这个检查点？', 'Delete this checkpoint?'),
                [],
                all,
                undefined,
                all ? work.name : undefined,
              ))
            )
              return
            await x.operation(
              all ? 'delete_workspace' : 'delete_checkpoint',
              all ? work.id : cid,
              () => db.remove(work.id, all ? undefined : cid),
            )
            if (all) go('workspaces')
            else detail(work.id, (await db.workspaces.get(work.id))?.latestCheckpointId ?? null)
          })
        }
      />
    )
  else if (view === 'activity')
    body = (
      <Activity
        t={t}
        undo={(key) =>
          run('manual', async (x) => {
            const r = await x.undo(key)
            setMessage(
              t('恢复 ', 'Restored ') + r.restored + t(' · 失败 ', ' · Failed ') + r.failed,
            )
          })
        }
        mark={(r) => db.runs.update(r.id, { stage: 'acknowledged' }).catch(report)}
      />
    )
  else if (view === 'settings')
    body = (
      <SettingsView
        t={t}
        config={settings}
        save={async (s) => {
          await configure(s)
          window.scrollTo(0, 0)
          setMessage(
            s.language === 'zh-CN' || (s.language === 'auto' && navigator.language.startsWith('zh'))
              ? '已保存设置'
              : 'Settings saved',
          )
          setError('')
        }}
        probe={() => agent('probe')}
        report={report}
        manage={(action, file) =>
          run('manual', async (x) => {
            if (action === 'export') {
              const a = document.createElement('a')
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify(await db.backup(x.run.id))], { type: 'application/json' }),
              )
              a.download = 'ResumeTrail-' + now().slice(0, 10) + '.json'
              a.click()
              setTimeout(() => URL.revokeObjectURL(a.href), 1000)
              return
            }
            if (action === 'clear') {
              if (
                !(await ask(
                  t(
                    '输入 CLEAR 清除全部数据和密钥',
                    'Type CLEAR to erase all data and credentials',
                  ),
                  [],
                  true,
                  undefined,
                  'CLEAR',
                ))
              )
                return
              await db.clearData()
              x.run.stage = 'clear'
              await configure(defaults)
              undoLog.clear()
              setCommand('')
              setQuery('')
              setCid('')
              setSelected('')
              setMessage(t('已清空', 'Cleared'))
              return
            }
            const replace = action === 'replace'
            if (
              !file ||
              (replace &&
                !(await ask(
                  t('覆盖当前全部工作区和历史？', 'Replace all workspaces and history?'),
                )))
            )
              return
            const raw: unknown = JSON.parse(await file.text())
            const result = await x.operation('import_overwrite', action, () =>
              db.restore(raw, replace),
            )
            undoLog.clear()
            setMessage(
              t('导入记录 ', 'Imported ') +
                result.imported +
                t(' · 跳过 ', ' · Skipped ') +
                result.skipped,
            )
          })
        }
      />
    )
  else body = <button onClick={() => go('home')}>{t('返回主页', 'Home')}</button>
  return (
    <>
      <header>
        <img width="24" height="24" src="/48.png" alt="" />
        ResumeTrail
        {view !== 'settings' && !quick && !review && (
          <label className="language">
            <Icon name="language" />
            <select
              aria-label={t('界面语言', 'Interface language')}
              data-testid="language-switch"
              value={settings.language}
              disabled={!!busy}
              onChange={(e) => {
                setMessage('')
                setError('')
                configure({ ...settings, language: e.target.value as Settings['language'] }).catch(
                  report,
                )
              }}
            >
              <option value="auto">{t('跟随系统', 'System')}</option>
              <option value="zh-CN">简体中文</option>
              <option value="en">English</option>
            </select>
            <Icon name="down" size={12} />
          </label>
        )}
      </header>
      {error && (
        <div role="alert" className="error">
          {error}
          <div className="row">
            <button
              onClick={() => {
                setError('')
                setRefresh(refresh + 1)
              }}
            >
              {t('重新读取', 'Reload')}
            </button>
            <button
              onClick={() => {
                go('home')
                void beginQuick()
              }}
            >
              {t('快速保存', 'Quick Save')}
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="status" className="notice">
          <span>{message}</span>
          <button
            className="link"
            aria-label={t('关闭提示', 'Dismiss')}
            onClick={() => setMessage('')}
          >
            <Icon name="close" />
          </button>
        </p>
      )}
      {failed.map((f, i) => (
        <article key={i}>
          {f.url}
          <small>{f.error}</small>
          <button onClick={() => open([f.url])}>{t('重试', 'Retry')}</button>
        </article>
      ))}
      <div inert={!!busy || !!question}>{body}</div>
      {busy && (
        <aside role="status">
          {busy}…{' '}
          <button data-testid="btn-cancel-run" onClick={() => controller.current?.abort()}>
            {t('取消', 'Cancel')}
          </button>
        </aside>
      )}
      {!review && !quick && (
        <nav inert={!!busy}>
          {views.map(([v, label, d]) => (
            <button
              key={v}
              data-testid={'nav-' + v}
              aria-current={(view === 'detail' ? 'workspaces' : view) === v ? 'page' : undefined}
              onClick={() => go(v)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              >
                <path d={d} />
              </svg>
              {label}
            </button>
          ))}
        </nav>
      )}
      {question && <Dialog t={t} q={question} />}
    </>
  )
}
