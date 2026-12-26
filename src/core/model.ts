import { z } from 'zod'
import { endpoint, id, now } from './domain.ts'
import type { Settings, ModelCallRecord } from './types'
export function wrap(tag: string, value: unknown) {
  return '<' + tag + '>\n' + JSON.stringify(value).replaceAll('</', '<\\/') + '\n</' + tag + '>'
}
export function extractJson(text: string): unknown {
  const start = text.indexOf('{')
  if (start < 0) throw Error('model_invalid_output')
  let depth = 0,
    quoted = false,
    escaped = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (escaped) {
      escaped = false
      continue
    }
    if (quoted && c === '\\') {
      escaped = true
      continue
    }
    if (c === '"') quoted = !quoted
    if (quoted) continue
    if (c === '{') depth++
    if (c === '}' && !--depth) return JSON.parse(text.slice(start, i + 1))
  }
  throw Error('model_invalid_output')
}
export type Message = { role: 'user' | 'system' | 'assistant'; content: string }
const responseSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }).nullish(),
})
export class Model {
  spent = 0
  ids: string[] = []
  fields = new Set<ModelCallRecord['sentFields'][number]>()
  tabs = 0
  excerpts = 0
  constructor(
    readonly settings: Settings,
    readonly runId: string,
    readonly signal: AbortSignal,
    readonly log: (rec: ModelCallRecord) => Promise<unknown>,
  ) {}
  async request<T>(
    stage: ModelCallRecord['stage'],
    messages: Message[],
    schema: z.ZodType<T>,
    verify: (result: T) => void = () => {},
    mode = this.settings.model.structuredMode,
  ): Promise<T> {
    const { model, consent, limits } = this.settings
    const url = endpoint(model.baseUrl)
    if (!consent.accepted || consent.endpointHost !== url.host) throw Error('permission_denied')
    const spec = z.toJSONSchema(schema, { target: 'draft-7', unrepresentable: 'any' })
    const json = JSON.stringify(spec)
    const input = messages.map((m, i) =>
      i ? m : { ...m, content: m.content + '\nRespond with one JSON object matching ' + json },
    )
    for (let attempt = 0; attempt < 2; attempt++) {
      this.signal.throwIfAborted()
      const t = performance.now()
      const estimated = Math.ceil(JSON.stringify(input).length / 4)
      if (estimated + this.spent >= limits.tokenBudget) throw Error('budget_exceeded')
      const signal = AbortSignal.any([this.signal, AbortSignal.timeout(limits.callTimeoutMs)])
      const rec: ModelCallRecord = {
        id: id(),
        runId: this.runId,
        model: model.model,
        stage,
        at: now(),
        latencyMs: 0,
        endpointHost: url.host,
        status: 'error',
        sentFields: [...this.fields],
        tabCountSent: this.tabs,
        excerptCountSent: this.excerpts,
        usageEstimated: true,
      }
      this.ids.push(rec.id)
      try {
        const response = await fetch(model.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
          method: 'POST',
          credentials: 'omit',
          redirect: 'error',
          signal,
          headers: {
            'Content-Type': 'application/json',
            ...(model.apiKey ? { Authorization: 'Bearer ' + model.apiKey } : {}),
          },
          body: JSON.stringify({
            model: model.model,
            temperature: model.temperature,
            max_tokens: Math.min(
              limits.tokenBudget - this.spent - estimated,
              stage === 'probe' ? 128 : 1024 + 200 * this.tabs,
            ),
            messages: input,
            stream: false,
            response_format:
              mode === 'json_schema'
                ? { type: mode, json_schema: { name: stage, strict: false, schema: spec } }
                : mode === 'json_object'
                  ? { type: mode }
                  : undefined,
          }),
        })
        if (!response.ok) throw Error('HTTP ' + response.status)
        const body = responseSchema.parse(await response.json())
        const text = body.choices[0]!.message.content
        rec.usageEstimated = !body.usage
        rec.promptTokens = body.usage?.prompt_tokens ?? estimated
        rec.completionTokens = body.usage?.completion_tokens ?? Math.ceil(text.length / 4)
        this.spent += rec.promptTokens + rec.completionTokens
        if (this.spent > limits.tokenBudget) throw Error('budget_exceeded')
        signal.throwIfAborted()
        try {
          const value = schema.parse(extractJson(text))
          verify(value)
          rec.status = 'ok'
          return value
        } catch (e) {
          rec.status = 'invalid_output'
          const reason =
            e instanceof z.ZodError
              ? e.issues.map((i) => i.path.join('.') + ' ' + i.code).join(',')
              : e instanceof SyntaxError
                ? 'invalid JSON'
                : String(e)
          rec.error = reason.slice(0, 600)
          if (attempt || stage === 'probe') throw Error('model_invalid_output', { cause: e })
          input.push({
            role: 'user',
            content:
              'Your previous output failed validation: ' +
              reason.slice(0, 600) +
              '. Return corrected JSON only.',
          })
        }
      } catch (e) {
        if (signal.aborted)
          rec.status =
            this.signal.aborted && this.signal.reason?.message !== 'run_timeout'
              ? 'aborted'
              : 'timeout'
        rec.error ??= e instanceof Error && /^HTTP \d{3}$/.test(e.message) ? e.message : rec.status
        if (e instanceof z.ZodError || e instanceof SyntaxError)
          throw Error('model_invalid_output', { cause: e })
        throw e
      } finally {
        rec.latencyMs = Math.round(performance.now() - t)
        await this.log(rec)
      }
    }
    throw Error('model_invalid_output')
  }
  async probe() {
    for (const mode of ['json_schema', 'json_object', 'prompt_only'] as const) {
      try {
        await this.request(
          'probe',
          [{ role: 'user', content: 'Return JSON {"ok":true}.' }],
          z.strictObject({ ok: z.literal(true) }),
          undefined,
          mode,
        )
        return mode
      } catch (e) {
        if (
          !(e instanceof Error) ||
          mode === 'prompt_only' ||
          !['HTTP 400', 'HTTP 422', 'model_invalid_output'].includes(e.message)
        )
          throw e
      }
    }
    throw Error('model_unavailable')
  }
}
