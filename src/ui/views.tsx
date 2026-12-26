import { Icon, Site } from './components'
import { label, dateText, tabCount } from './locale'
import { useState, useRef, useEffect } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../adapters/db'
import { endpoint, ai, now, nameSchema, type Library, type Scan } from '../core/domain'
import type { Settings, Run, Workspace, Checkpoint, Plan, PlanMember } from '../core/types'
import { undoLog } from '../core/executor'
export type Translate = (zh: string, en: string) => string
export type Question = {
  title: string
  options: string[]
  input: boolean
  permission?: () => Promise<boolean>
  required?: string
  finish: (v: string, e?: unknown) => void
}
export function Dialog({ t, q }: { t: Translate; q: Question }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [answer, setAnswer] = useState('')
  useEffect(() => {
    ref.current!.showModal()
  }, [])
  return (
    <dialog ref={ref} onCancel={() => q.finish('')}>
      <h2>{q.title}</h2>
      {q.options.map((a) => (
        <button key={a} onClick={() => q.finish(a)}>
          {a}
        </button>
      ))}
      {q.input && (
        <input
          aria-label={t('回答', 'Answer')}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
      )}
      <div className="row">
        <button onClick={() => q.finish('')}>{t('取消', 'Cancel')}</button>
        <button
          className="primary"
          disabled={q.input && (!answer.trim() || (!!q.required && answer !== q.required))}
          onClick={() => {
            if (q.permission) {
              q.permission().then(
                (ok) => q.finish(ok ? 'yes' : ''),
                (e) => q.finish('', e),
              )
              return
            }
            q.finish(q.input ? answer : 'yes')
          }}
        >
          {q.permission ? t('授权', 'Allow') : t('确认', 'Confirm')}
        </button>
      </div>
    </dialog>
  )
}
export function Quick({
  data,
  w,
  t,
  save,
  cancel,
}: {
  data: Scan
  w?: Workspace
  t: Translate
  save: (refs: string[], name: string, note: string, close: boolean) => void
  cancel: () => void
}) {
  const [name, setName] = useState(w?.name ?? ''),
    [note, setNote] = useState(''),
    [close, setClose] = useState(false)
  const all = Object.keys(data.tabs)
  const [refs, setRefs] = useState(all)
  return (
    <main className="quick">
      <h1>{t('快速保存', 'Quick Save')}</h1>
      <label>
        {t('工作区名称', 'Workspace name')}
        <input
          data-testid="quick-name"
          disabled={!!w}
          autoFocus={!w}
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        {t('你的进展（可选）', 'Your progress (optional)')}
        <textarea
          autoFocus={!!w}
          data-testid="quick-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('做到哪一步了？', 'Where did you stop?')}
        />
      </label>
      <div className="row">
        <h2>
          {t('保存的标签页', 'Selected tabs')} · {refs.length} / {all.length}
        </h2>
        <button onClick={() => setRefs(refs.length === all.length ? [] : all)}>
          {refs.length === all.length ? t('全不选', 'None') : t('全选', 'All')}
        </button>
      </div>
      <article>
        {all.map((r) => (
          <label key={r}>
            <input
              type="checkbox"
              checked={refs.includes(r)}
              onChange={(e) =>
                setRefs(
                  e.target.checked
                    ? all.filter((k) => refs.includes(k) || k === r)
                    : refs.filter((k) => k !== r),
                )
              }
            />
            <Site host={new URL(data.tabs[r]!.url).hostname} />
            <span className="grow clip">
              {data.tabs[r]!.title}
              <small>{new URL(data.tabs[r]!.url).hostname}</small>
            </span>
          </label>
        ))}
        {data.skipped.map((v, i) => (
          <label key={i}>
            <input type="checkbox" disabled />
            {v.title} ·{' '}
            {v.why === 'restricted'
              ? t('受限页面', 'Restricted')
              : v.why === 'byUser'
                ? t('已排除', 'Excluded')
                : t('超出数量限制', 'Over limit')}
          </label>
        ))}
      </article>
      <label>
        <input type="checkbox" checked={close} onChange={(e) => setClose(e.target.checked)} />
        {t('保存后询问是否关闭这些标签', 'Ask to close saved tabs')}
      </label>
      <footer>
        <button onClick={cancel}>{t('取消', 'Cancel')}</button>
        <button
          className="primary grow"
          data-testid="btn-qs-save"
          disabled={!refs.length || !nameSchema.safeParse(name).success}
          onClick={() => save(refs, name, note, close)}
        >
          {t('保存检查点', 'Save checkpoint')}
        </button>
      </footer>
    </main>
  )
}
export function Review({
  initial,
  settings,
  t,
  lib,
  confirm,
  cancel,
}: {
  settings: Settings
  initial: Plan
  t: Translate
  lib: Library
  confirm: (p: Plan) => void
  cancel: () => void
}) {
  const [p, set] = useState(initial),
    [error, setError] = useState(''),
    [close, setClose] = useState(false)
  const update = (fn: (p: Plan) => void) => {
    const copy = structuredClone(p)
    fn(copy)
    copy.status = 'edited'
    set(copy)
  }
  function move(ref: string, to: string) {
    update((d) => {
      d.unassigned = d.unassigned.filter((u) => u.ref !== ref)
      for (const w of d.workspaces) w.members = w.members.filter((m) => m.ref !== ref)
      if (!to) {
        d.unassigned.push({ ref, why: 'excluded_by_user' })
        return
      }
      d.workspaces
        .find((w) => w.planKey === to)!
        .members.push({ ref, reason: '', reasonSource: 'user', confidence: 'high' })
    })
  }
  const member = (ref: string, key: string, m?: PlanMember) => (
    <div className="member" key={ref}>
      {p.refMap[ref]!.title}
      <small>
        {new URL(p.refMap[ref]!.url).hostname} ·{' '}
        {m
          ? label(t, m.confidence) +
            ' · ' +
            (m.reasonSource === 'content'
              ? t('正文', 'Content')
              : m.reasonSource === 'metadata'
                ? t('标题与路径', 'Metadata')
                : t('手动指定', 'Manual')) +
            ' ' +
            m.reason
          : t('未分配', 'Unassigned')}
      </small>
      <div className="row">
        <small>{t('移到', 'Move to')}</small>
        <select
          aria-label={t('移到', 'Move to')}
          data-testid={'plan-move-' + ref}
          value={key}
          onChange={(e) => move(ref, e.target.value)}
        >
          <option value="">{t('未分类', 'Unassigned')}</option>
          {p.workspaces.map((w) => (
            <option key={w.planKey} value={w.planKey}>
              {w.name}
            </option>
          ))}
        </select>
        {key && (
          <button data-testid={'plan-remove-' + ref} onClick={() => move(ref, '')}>
            {t('移除', 'Remove')}
          </button>
        )}
      </div>
    </div>
  )
  const excluded = Object.values(p.scope.excluded).reduce((a, b) => a + b, 0)
  return (
    <main data-testid="view-plan-review">
      <h1>{t('审阅方案', 'Review plan')}</h1>
      <small>
        {p.workspaces.length} {t('个工作区', 'spaces')} · {label(t, p.kind)} · {label(t, p.trigger)}{' '}
        · {p.scope.tabCount} {t('页，排除', 'tabs, excluded')} {excluded}
      </small>
      {p.workspaces.length > 1 && p.workspaces.every((w) => w.members.length === 1) && (
        <p className="notice">
          {t(
            '每个标签都被分到了单独的工作区。可用“移到”合并，或取消后快速保存。',
            'Each tab has its own space. Move tabs to combine them or cancel and use Quick Save.',
          )}
        </p>
      )}
      {p.risks.map((r) => (
        <p key={r.code}>
          {r.code === 'metadata_only'
            ? t('依据标题和网址路径分类', 'Based on titles and paths')
            : r.code === 'partial_content'
              ? t('部分摘录不可用', 'Some excerpts unavailable')
              : r.message}
        </p>
      ))}
      {p.workspaces.map((w, i) => (
        <article key={w.planKey}>
          {settings.mode === 'auto' && (
            <small>
              {settings.auto.saveWorkspaces
                ? t('允许自动保存', 'Auto save enabled')
                : t('保存需确认', 'Review save')}{' '}
              ·{' '}
              {w.createGroup &&
                (settings.auto.groupTabs
                  ? t('允许自动分组', 'Auto group enabled')
                  : t('分组需确认', 'Review group'))}
            </small>
          )}
          <small>
            {w.action === 'append'
              ? t('追加检查点', 'Append checkpoint')
              : t('新建工作区', 'New workspace')}
          </small>
          <input
            aria-label={t('名称', 'Name')}
            data-testid={'plan-ws-name-' + w.planKey}
            disabled={w.action === 'append'}
            value={w.name}
            maxLength={60}
            onChange={(e) =>
              update((d) => {
                d.workspaces[i]!.name = e.target.value
              })
            }
          />
          {w.members.map((m) => member(m.ref, w.planKey, m))}
          <label>
            <input
              type="checkbox"
              data-testid={'plan-group-' + w.planKey}
              checked={w.createGroup}
              onChange={(e) =>
                update((d) => {
                  d.workspaces[i]!.createGroup = e.target.checked
                })
              }
            />
            {t('创建 Chrome 标签组', 'Create Chrome group')}
          </label>
          <div className="ai">
            {t('AI 建议', 'AI suggestions')}
            <textarea
              aria-label={t('目标', 'Goal')}
              value={w.goalSummary ?? ''}
              onChange={(e) =>
                update((d) => {
                  d.workspaces[i]!.goalSummary = e.target.value
                  d.workspaces[i]!.edited = true
                })
              }
            />
            <textarea
              aria-label={t('建议', 'Suggestions')}
              value={w.nextSteps.join('\n')}
              onChange={(e) =>
                update((d) => {
                  d.workspaces[i]!.nextSteps = e.target.value.split('\n').slice(0, 3)
                  d.workspaces[i]!.edited = true
                })
              }
            />
          </div>
        </article>
      ))}
      {!!p.unassigned.length && (
        <article>
          <h2>{t('未分类', 'Unassigned')}</h2>
          {p.unassigned.map((u) => member(u.ref, ''))}
        </article>
      )}
      {p.resume && (
        <article>
          {t('恢复', 'Resume')} · {lib.workspaces.find((w) => w.id === p.resume!.workspaceId)?.name}
          <small>
            {lib.checkpoints
              .filter((c) => c.id === p.resume!.checkpointId)
              .map((c) => dateText(t, c.createdAt, true))}
          </small>
        </article>
      )}
      {!!p.workspaces.length && (
        <label>
          <input type="checkbox" checked={close} onChange={(e) => setClose(e.target.checked)} />
          {t('保存后询问是否关闭', 'Ask to close saved tabs')}
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button data-testid="btn-plan-cancel" onClick={cancel}>
          {t('取消', 'Cancel')}
        </button>
        <button
          className="primary grow"
          data-testid="btn-plan-confirm"
          onClick={() => {
            const d = structuredClone(p)
            d.workspaces = d.workspaces.filter((w) => w.members.length)
            d.workspaces.forEach((w) => {
              w.nextSteps = w.nextSteps.filter(Boolean)
            })
            if (close)
              d.proposedDestructive = [
                {
                  type: 'close_tabs',
                  refs: d.workspaces.flatMap((w) => w.members.map((m) => m.ref)),
                },
              ]
            try {
              confirm(d)
            } catch (e) {
              setError(e instanceof Error ? label(t, e.message) : String(e))
            }
          }}
        >
          {t('确认执行', 'Confirm plan')}
        </button>
      </footer>
    </main>
  )
}
export function Detail({
  w,
  cp,
  t,
  lib,
  select,
  open,
  quick,
  smart,
  back,
  edit,
  update,
  remove,
  resume,
  regenerate,
}: {
  w: Workspace
  cp?: Checkpoint
  t: Translate
  lib: Library
  select: (id: string) => void
  open: (urls: string[]) => void
  quick: () => void
  smart?: () => void
  back: () => void
  edit: (patch: Partial<Pick<Workspace, 'name' | 'description' | 'status'>>) => void
  update: (patch: Partial<Checkpoint>) => void
  remove: (all: boolean) => void
  resume: () => void
  regenerate?: () => void
}) {
  const [name, setName] = useState(w.name),
    [desc, setDesc] = useState(w.description ?? ''),
    [note, setNote] = useState(cp?.userProgressNote?.text ?? '')
  const [goal, setGoal] = useState(cp?.goalSummary?.text ?? ''),
    [next, setNext] = useState(cp?.aiNextSteps.map((a) => a.text).join('\n') ?? '')
  useEffect(() => {
    setGoal(cp?.goalSummary?.text ?? '')
    setNext(cp?.aiNextSteps.map((a) => a.text).join('\n') ?? '')
  }, [cp?.goalSummary?.generatedAt, cp?.aiNextSteps[0]?.generatedAt])
  const active = w.status === 'active'
  return (
    <main className="detail">
      <button className="link back" onClick={back}>
        ← {t('工作区', 'Spaces')}
      </button>
      <h1>{w.name}</h1>
      {w.description && <p>{w.description}</p>}
      {!cp ? (
        <p>{t('没有检查点', 'No checkpoints')}</p>
      ) : (
        <>
          <label>
            {t('检查点历史', 'Checkpoint history')}
            <select
              aria-label={t('历史', 'History')}
              value={cp.id}
              onChange={(e) => select(e.target.value)}
            >
              {lib.checkpoints
                .filter((c) => c.workspaceId === w.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {dateText(t, c.createdAt, true)} · {label(t, c.createdBy)}
                  </option>
                ))}
            </select>
          </label>
          <button className="primary wide" data-testid="btn-resume-checkpoint" onClick={resume}>
            <Icon name="external" />
            {t('恢复', 'Resume')} {tabCount(t, cp.tabCount)}
          </button>
          <article className="note">
            <strong>{t('我的进展', 'My progress')}</strong>
            <textarea
              data-testid="progress-editor"
              aria-label={t('我的进展', 'My progress')}
              placeholder={t('记下下一步要做的事…', 'What’s next?')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button
              className="link"
              disabled={note === (cp.userProgressNote?.text ?? '')}
              onClick={() =>
                update({ userProgressNote: note ? { text: note, editedAt: now() } : undefined })
              }
            >
              {t('保存进展', 'Save note')}
            </button>
          </article>
          <h2>
            {t('已保存的标签页', 'Saved tabs')} ({cp.tabCount})
          </h2>
          {lib.tabSnapshots
            .filter((r) => r.checkpointId === cp.id)
            .map((r) => (
              <button
                data-testid={'open-tab-' + r.id}
                className="link wide member"
                key={r.id}
                title={r.url}
                onClick={() => open([r.url])}
              >
                <Site host={r.domain} />
                <span className="grow">
                  <span className="clip">{r.title}</span>
                  <small>
                    {r.domain}{' '}
                    {r.classification?.reason &&
                      label(t, r.classification.reasonSource) + ' · ' + r.classification.reason}
                  </small>
                </span>
                <Icon name="external" size={14} />
              </button>
            ))}
          {(regenerate || goal || next || cp.goalSummary || cp.aiNextSteps.length > 0) && (
            <article className="ai">
              <strong>{t('AI 建议', 'AI suggestions')}</strong>
              <textarea
                placeholder={t('暂无目标', 'No goal yet')}
                aria-label={t('目标', 'Goal')}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
              />
              <textarea
                placeholder={t('每行一条，最多三条', 'Up to three lines')}
                aria-label={t('建议', 'Suggestions')}
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
              <button
                disabled={next.split('\n').length > 3}
                onClick={() =>
                  update({
                    goalSummary: goal ? ai(goal, true) : undefined,
                    aiNextSteps: next
                      .split('\n')
                      .filter(Boolean)
                      .map((v) => ai(v, true)),
                  })
                }
              >
                {t('保存编辑', 'Save edits')}
              </button>
              <button
                data-testid="btn-regenerate-insight"
                disabled={!regenerate}
                onClick={regenerate}
              >
                {t('重新生成', 'Regenerate')}
              </button>
            </article>
          )}
        </>
      )}
      {active && (
        <div className="row">
          <button data-testid="btn-save-checkpoint" className="grow" onClick={quick}>
            <Icon name="plus" /> {t('保存新检查点', 'Add checkpoint')}
          </button>
          <button disabled={!smart} onClick={smart}>
            {t('智能保存', 'Smart Save')}
          </button>
        </div>
      )}

      <details>
        <summary>{t('管理工作区', 'Manage workspace')}</summary>
        <input
          aria-label={t('名称', 'Name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <textarea
          aria-label={t('描述', 'Description')}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
        <button
          disabled={!nameSchema.safeParse(name).success}
          onClick={() => edit({ name: name.trim(), description: desc })}
        >
          {t('保存', 'Save')}
        </button>
        <button onClick={() => edit({ status: active ? 'archived' : 'active' })}>
          {active ? t('归档', 'Archive') : t('取消归档', 'Unarchive')}
        </button>
        <button className="danger" onClick={() => remove(true)}>
          {t('删除工作区', 'Delete space')}
        </button>
        {cp && (
          <button className="danger" onClick={() => remove(false)}>
            {t('删除此检查点', 'Delete checkpoint')}
          </button>
        )}
      </details>
    </main>
  )
}
export function SettingsView({
  config,
  t,
  save,
  probe,
  manage,
  report,
}: {
  config: Settings
  t: Translate
  save: (s: Settings) => Promise<void>
  probe: () => void
  manage: (action: string, file?: File) => void
  report: (e: unknown) => void
}) {
  const [s, set] = useState(config),
    [replace, setReplace] = useState(false)
  const [domains, setDomains] = useState(config.excludedDomains.join(', '))
  useEffect(() => {
    set(config)
    setDomains(config.excludedDomains.join(', '))
  }, [config])
  const patch = (fn: (v: Settings) => void) => {
    const d = structuredClone(s)
    fn(d)
    set(d)
  }
  const dirty = s !== config || domains !== config.excludedDomains.join(', ')
  const options = [
    ['createGroup', t('创建原生标签组', 'Create tab groups')],
    ['resumeNewWindow', t('新窗口恢复', 'Resume in new window')],
    ['dedupeOnResume', t('跳过重复网址', 'Skip duplicate URLs')],
    [
      'stripQueryOnSave',
      t('保存时移除查询参数，可能影响恢复', 'Strip queries when saving. Some links may break.'),
    ],
  ] as const
  const limits = [
    ['maxTabsPerRun', 1, 300, t('标签数', 'Tabs')],
    ['maxExcerptChars', 100, 10000, t('摘录字符', 'Excerpt characters')],
    ['maxExcerptPages', 1, 50, t('摘录页数', 'Excerpt pages')],
    ['maxToolSteps', 1, 20, t('工具步数', 'Steps')],
    ['tokenBudget', 1000, 250000, t('令牌预算', 'Tokens')],
    ['callTimeoutMs', 1000, 300000, t('单次超时 ms', 'Call timeout ms')],
    ['runTimeoutMs', 1000, 600000, t('总超时 ms', 'Run timeout ms')],
  ] as const
  return (
    <main className="settings">
      <h1>{t('设置', 'Settings')}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          try {
            const next = structuredClone(s)
            next.excludedDomains = domains
              .split(/[,，\s]+/)
              .filter(Boolean)
              .map((v) => new URL('https://' + v).hostname)
            if (next.model.baseUrl) endpoint(next.model.baseUrl)
            if (next.model.baseUrl !== config.model.baseUrl) {
              next.consent = { accepted: false, excerptsAllowed: false }
              if (next.model.apiKey === config.model.apiKey && config.model.baseUrl)
                next.model.apiKey = ''
            }
            if (
              next.model.baseUrl !== config.model.baseUrl ||
              next.model.model !== config.model.model
            )
              next.model.structuredMode = 'unknown'
            save(next).catch(report)
          } catch (error) {
            report(error)
          }
        }}
      >
        <label>
          {t('语言', 'Language')}
          <select
            value={s.language}
            onChange={(e) =>
              patch((v) => {
                v.language = e.target.value as Settings['language']
              })
            }
          >
            <option value="auto">{t('跟随系统', 'System')}</option>
            <option value="zh-CN">中文</option>
            <option value="en">English</option>
          </select>
        </label>
        <article>
          <h2>{t('模型连接', 'Model connection')}</h2>
          {(['baseUrl', 'model', 'apiKey'] as const).map((k) => (
            <label key={k}>
              {k === 'baseUrl'
                ? t('接口地址', 'Base URL')
                : k === 'model'
                  ? t('模型名', 'Model')
                  : t('API 密钥', 'API key')}
              <input
                data-testid={'model-' + k}
                autoComplete="off"
                type={k === 'apiKey' ? 'password' : k === 'baseUrl' ? 'url' : 'text'}
                value={s.model[k]}
                onChange={(e) =>
                  patch((v) => {
                    v.model[k] = e.target.value.trim()
                  })
                }
              />
            </label>
          ))}
          <small>
            {t(
              '密钥以明文保存在本机。更换地址会清除旧密钥。请填写含版本路径的地址，例如本机服务的 /v1。',
              'Keys are stored in plain text on this device. Changing the endpoint clears the old key. Include the version path, e.g. /v1.',
            )}
          </small>
          <label>
            {t('温度', 'Temperature')}
            <input
              required
              type="number"
              min="0"
              max="2"
              step=".1"
              value={s.model.temperature}
              onChange={(e) =>
                patch((v) => {
                  v.model.temperature = e.target.valueAsNumber
                })
              }
            />
          </label>
          <button
            data-testid="btn-test-connection"
            type="button"
            disabled={dirty || !s.model.baseUrl || !s.model.model}
            onClick={probe}
          >
            {t('测试连接', 'Test connection')}
          </button>{' '}
          <small>{dirty ? t('请先保存', 'Save first') : label(t, s.model.structuredMode)}</small>
        </article>
        <article>
          <h2>{t('隐私与权限', 'Privacy & permissions')}</h2>
          <p>{s.consent.accepted ? s.consent.endpointHost : t('未同意外发', 'No consent')}</p>
          <label>
            <input
              type="checkbox"
              checked={s.consent.excerptsAllowed}
              disabled={!config.consent.excerptsAllowed}
              onChange={(e) =>
                patch((v) => {
                  v.consent.excerptsAllowed = e.target.checked
                })
              }
            />
            {t('允许发送正文摘录（仍逐次询问）', 'Allow excerpts (ask each time)')}
          </label>
          <button
            type="button"
            disabled={!config.consent.accepted}
            onClick={() =>
              save({ ...config, consent: { accepted: false, excerptsAllowed: false } }).catch(
                report,
              )
            }
          >
            {t('撤销外发同意', 'Revoke consent')}
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                const { origins } = await chrome.permissions.getAll()
                if (origins?.length && !(await chrome.permissions.remove({ origins })))
                  throw Error('permission_denied')
                await save({ ...config, consent: { accepted: false, excerptsAllowed: false } })
              } catch (e) {
                report(e)
              }
            }}
          >
            {t('撤销所有站点授权', 'Remove site access')}
          </button>
          <label>
            {t('排除域名，逗号分隔', 'Excluded domains, comma separated')}
            <textarea value={domains} onChange={(e) => setDomains(e.target.value)} />
          </label>
        </article>
        <article>
          <h2>{t('执行模式', 'Approval')}</h2>
          <select
            aria-label={t('模式', 'Mode')}
            value={s.mode}
            onChange={(e) =>
              patch((v) => {
                v.mode = e.target.value === 'auto' ? 'auto' : 'review'
              })
            }
          >
            <option value="review">{t('先审阅', 'Review first')}</option>
            <option value="auto">{t('自动', 'Auto')}</option>
          </select>
          {s.mode === 'auto' && (
            <>
              <label>
                <input
                  type="checkbox"
                  data-testid="auto-save"
                  checked={s.auto.saveWorkspaces}
                  onChange={(e) =>
                    patch((v) => {
                      v.auto.saveWorkspaces = e.target.checked
                    })
                  }
                />
                {t('自动保存', 'Auto save')}
              </label>
              <label>
                <input
                  type="checkbox"
                  data-testid="auto-group"
                  checked={s.auto.groupTabs}
                  onChange={(e) =>
                    patch((v) => {
                      v.auto.groupTabs = e.target.checked
                    })
                  }
                />
                {t('自动分组', 'Auto group')}
              </label>
              <small>
                {t('关闭和删除仍需确认', 'Closing and deleting always require confirmation.')}
              </small>
            </>
          )}
          <h2>{t('默认行为', 'Defaults')}</h2>
          <label>
            <input
              type="checkbox"
              checked={s.defaults.scan === 'all_normal_windows'}
              onChange={(e) =>
                patch((v) => {
                  v.defaults.scan = e.target.checked ? 'all_normal_windows' : 'current_window'
                })
              }
            />
            {t('所有普通窗口', 'All windows')}
          </label>
          {options.map(([k, title]) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={s.defaults[k]}
                onChange={(e) =>
                  patch((v) => {
                    v.defaults[k] = e.target.checked
                  })
                }
              />
              {title}
            </label>
          ))}
          <details>
            <summary>{t('调用限制', 'Limits')}</summary>
            {limits.map(([k, min, max, title]) => (
              <label key={k}>
                {title}
                <input
                  type="number"
                  required
                  min={min}
                  max={max}
                  value={s.limits[k]}
                  onChange={(e) =>
                    patch((v) => {
                      v.limits[k] = e.target.valueAsNumber
                    })
                  }
                />
              </label>
            ))}
          </details>
        </article>
        <footer>
          <button data-testid="save-settings" className="primary grow">
            {t('保存设置', 'Save settings')}
          </button>
        </footer>
      </form>
      <article>
        <h2>{t('数据管理', 'Data')}</h2>
        <p>
          {t(
            '备份包含私人网址、笔记和活动记录，不含模型密钥。',
            'Backups contain private URLs, notes and activity. Keys are excluded.',
          )}
        </p>
        <button data-testid="btn-export" onClick={() => manage('export')}>
          {t('导出 JSON', 'Export JSON')}
        </button>
        <label>
          <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
          {t('覆盖导入（默认合并）', 'Replace instead of merge')}
        </label>
        <label>
          {t('导入 JSON', 'Import JSON')}
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) manage(replace ? 'replace' : 'merge', file)
              e.target.value = ''
            }}
          />
        </label>
        <button className="danger" onClick={() => manage('clear')}>
          {t('清除全部数据', 'Clear all data')}
        </button>
      </article>
      <small>ResumeTrail · {chrome.runtime.getManifest().version} · Chrome MV3</small>
      <small>
        {t(
          '数据保存在当前浏览器配置中。卸载前请导出备份。',
          'Data stays in your extension profile. Export before uninstalling.',
        )}
      </small>
    </main>
  )
}
async function historyRows() {
  return {
    runs: await db.runs.orderBy('updatedAt').reverse().toArray(),
    ops: await db.operations.orderBy('seq').toArray(),
    calls: await db.modelCalls.orderBy('at').toArray(),
  }
}
export function Activity({
  t,
  undo,
  mark,
}: {
  t: Translate
  undo: (key: string) => void
  mark: (r: Run) => void
}) {
  const [data, set] = useState<Awaited<ReturnType<typeof historyRows>>>(),
    [error, setError] = useState('')
  useEffect(() => {
    const sub = liveQuery(historyRows).subscribe({ next: set, error: (e) => setError(String(e)) })
    return () => sub.unsubscribe()
  }, [])
  return (
    <main className="activity">
      <h1>{t('活动记录', 'Activity')}</h1>
      {error ||
        (!data
          ? '…'
          : !data.runs.length
            ? t('暂无记录', 'No activity')
            : data.runs.map((r) => (
                <article key={r.id}>
                  <details>
                    <summary>
                      <span className={'dot ' + r.status} />
                      {label(t, r.kind)} · {label(t, r.status)}
                      <small>{dateText(t, r.updatedAt, true)}</small>
                    </summary>
                    {r.status === 'interrupted' && r.stage !== 'acknowledged' && (
                      <button onClick={() => mark(r)}>{t('标为已处理', 'Acknowledge')}</button>
                    )}
                    {data.ops
                      .filter((o) => o.runId === r.id)
                      .map((o) => (
                        <p key={o.id}>
                          {o.type === 'read_tool'
                            ? String(o.args)
                                .split(' · ')
                                .map((k) => label(t, k))
                                .join(' · ')
                            : label(t, o.type)}{' '}
                          · {label(t, o.status)} {o.verified ? '✓' : ''}{' '}
                          {o.error && label(t, o.error.code)} {o.error?.message}
                          {undoLog.has(o.id) && (
                            <button onClick={() => undo(o.id)}>
                              {t('撤销分组', 'Undo grouping')}
                            </button>
                          )}
                        </p>
                      ))}
                    {data.calls
                      .filter((c) => c.runId === r.id)
                      .map((c) => (
                        <p key={c.id}>
                          {label(t, c.stage)} · {c.model} · {label(t, c.status)} {c.error}
                          <small>
                            {c.latencyMs} ms · {c.usageEstimated ? '≈' : ''}
                            {c.promptTokens ?? '—'} / {c.completionTokens ?? '—'}{' '}
                            {t('令牌', 'tokens')}
                            <br />
                            {c.sentFields.map((f) => label(t, f)).join(t('、', ', '))} ·{' '}
                            {tabCount(t, c.tabCountSent)} · {c.excerptCountSent}{' '}
                            {t('段摘录', 'excerpts')}
                          </small>
                        </p>
                      ))}
                  </details>
                </article>
              )))}
    </main>
  )
}
