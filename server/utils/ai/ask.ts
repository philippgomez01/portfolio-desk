import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { getAllocation, getIssues, getPerformance, getPositions } from '../queries'
import { assetClassLabel, fmtChf, fmtPct } from '../report/format'
import { aiModel, textOf, useAnthropic } from './client'

/**
 * Natural-language questions about one client's portfolio.
 *
 * The model never writes SQL and never chooses which client it looks at. It
 * can only call the tools below, each of which is a fixed, parameterised query
 * from the query catalogue. The client and valuation date are bound here, on
 * the server, after the caller's access has been checked. So the worst a
 * manipulated prompt can do is ask for data the user was already allowed to
 * see.
 */
export interface AskContext {
  clientId: string
  clientCode: string
  asOf: string
}

export interface AskResult {
  answer: string
  mode: 'ai' | 'builtin'
  /** Names of the queries that were run to answer, for display and audit. */
  queries: string[]
}

const DIMENSIONS = ['asset_class', 'currency', 'custodian'] as const
const AllocationInput = z.object({ dimension: z.enum(DIMENSIONS) })

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'get_performance',
    description:
      'Month-end history for the portfolio: net asset value in CHF, net external cash flow, monthly return, year-to-date return and cumulative return. Returns are fractions (0.0125 means 1.25%). Use for any question about value over time, returns or flows.',
    strict: true,
    input_schema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
  {
    name: 'get_allocation',
    description:
      'Breakdown of the portfolio at the current valuation date by one dimension, with CHF value and weight (a fraction) per bucket. Use for exposure and concentration questions, for example currency exposure or how much sits with each custodian bank.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: { dimension: { type: 'string', enum: [...DIMENSIONS] } },
      required: ['dimension'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_positions',
    description:
      'Every position at the current valuation date: instrument, asset class, currency, custodian, quantity, price, value in instrument currency, value in CHF and portfolio weight, largest first. A null CHF value means the position could not be valued.',
    strict: true,
    input_schema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
  {
    name: 'get_data_quality',
    description:
      'Open data-quality findings at the current valuation date (missing or stale FX rates, value mismatches, frozen prices, positions that disappeared). Call this whenever an answer depends on the figures being complete.',
    strict: true,
    input_schema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
]

async function runTool(name: string, input: unknown, ctx: AskContext): Promise<unknown> {
  switch (name) {
    case 'get_performance':
      return getPerformance(ctx.clientId)
    case 'get_allocation': {
      const { dimension } = AllocationInput.parse(input)
      return (await getAllocation(ctx.clientId, ctx.asOf)).filter((row) => row.dimension === dimension)
    }
    case 'get_positions':
      return getPositions(ctx.clientId, ctx.asOf)
    case 'get_data_quality':
      return getIssues(null, { clientId: ctx.clientId, asOf: ctx.asOf })
    default:
      throw new Error(`Unknown tool: ${name}`)
  }
}

const system = (ctx: AskContext) => `You answer questions from advisors at a multi-family office about one client portfolio, identified only by the code ${ctx.clientCode}. The current valuation date is ${ctx.asOf} and the reporting currency is CHF.

Answer from the tools, not from memory: every figure you state must come from a tool result in this conversation. If the tools cannot answer the question, say so plainly rather than estimating.

If the answer depends on the data being complete, check data quality and mention any finding that affects it.

Describe the portfolio; do not give investment advice or forecasts. Keep answers short: lead with the figure asked for, then at most a few sentences of context. Plain text, no markdown.`

const MAX_TURNS = 6

async function askModel(anthropic: Anthropic, question: string, ctx: AskContext): Promise<AskResult> {
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: question }]
  const queries: string[] = []

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await anthropic.messages.create({
      model: aiModel(),
      max_tokens: 16000,
      system: system(ctx),
      tools: TOOLS,
      messages,
    })

    if (response.stop_reason === 'refusal') {
      return { answer: 'The assistant declined to answer this question.', mode: 'ai', queries }
    }
    if (response.stop_reason === 'max_tokens') {
      throw new Error('Model response was cut off (max_tokens)')
    }

    const calls = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
    if (response.stop_reason !== 'tool_use' || calls.length === 0) {
      return { answer: textOf(response.content) || 'No answer was produced.', mode: 'ai', queries }
    }

    // Echo the full assistant turn (including thinking blocks) unchanged.
    messages.push({ role: 'assistant', content: response.content })

    const results: Anthropic.ToolResultBlockParam[] = await Promise.all(
      calls.map(async (call): Promise<Anthropic.ToolResultBlockParam> => {
        try {
          const data = await runTool(call.name, call.input, ctx)
          queries.push(call.name)
          return { type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(data) }
        } catch {
          // Details stay in the server log; the model only learns that it failed.
          return { type: 'tool_result', tool_use_id: call.id, is_error: true, content: 'Tool call failed.' }
        }
      }),
    )
    messages.push({ role: 'user', content: results })
  }

  return { answer: 'The question needed more steps than allowed. Try a narrower question.', mode: 'ai', queries }
}

// --- built-in answers (no AI provider) --------------------------------------

export type Intent = 'currency' | 'custodian' | 'asset_class' | 'performance' | 'quality' | 'positions' | 'unknown'

/** Keyword routing for the handful of questions the desk asks most. */
export function matchIntent(question: string): Intent {
  const q = question.toLowerCase()
  if (/\b(quality|issue|issues|missing|stale|wrong|error|errors|complete|reliable)\b/.test(q)) return 'quality'
  if (/\b(currency|currencies|fx|usd|eur|gbp|chf|jpy|dollar|euro)\b/.test(q)) return 'currency'
  if (/\b(custodian|custodians|bank|banks)\b/.test(q)) return 'custodian'
  if (/\b(perform|performance|return|returns|ytd|gain|loss|nav|worth|value)\b/.test(q)) return 'performance'
  if (/\b(asset class|asset classes|allocation|equity|equities|bond|bonds|cash|real estate|private equity)\b/.test(q)) return 'asset_class'
  if (/\b(largest|biggest|top|position|positions|holding|holdings)\b/.test(q)) return 'positions'
  return 'unknown'
}

async function askBuiltin(question: string, ctx: AskContext): Promise<AskResult> {
  const intent = matchIntent(question)
  const done = (answer: string, ...queries: string[]): AskResult => ({ answer, mode: 'builtin', queries })

  if (intent === 'currency' || intent === 'custodian' || intent === 'asset_class') {
    const rows = (await getAllocation(ctx.clientId, ctx.asOf)).filter((r) => r.dimension === intent)
    const label = intent === 'asset_class' ? assetClassLabel : (b: string) => b.trim()
    const parts = rows.map((r) => `${label(r.bucket)} ${fmtPct(r.weight * 100)} (${fmtChf(r.valueChf)})`)
    return done(`${ctx.clientCode} on ${ctx.asOf}, by ${intent.replace('_', ' ')}: ${parts.join(', ')}.`, 'get_allocation')
  }
  if (intent === 'performance') {
    const latest = (await getPerformance(ctx.clientId)).at(-1)
    if (!latest) return done('No valuation history is available.', 'get_performance')
    const month = latest.periodReturn === null ? 'n/a' : fmtPct(latest.periodReturn * 100)
    const ytd = latest.ytdReturn === null ? 'n/a' : fmtPct(latest.ytdReturn * 100)
    return done(
      `${ctx.clientCode} was valued at ${fmtChf(latest.navChf)} on ${latest.asOf}. Month: ${month}. Year to date: ${ytd}.`,
      'get_performance',
    )
  }
  if (intent === 'quality') {
    const issues = await getIssues(null, { clientId: ctx.clientId, asOf: ctx.asOf })
    if (!issues.length) return done(`No open data-quality findings for ${ctx.clientCode} on ${ctx.asOf}.`, 'get_data_quality')
    return done(issues.map((i) => `[${i.severity}] ${i.instrument}: ${i.detail}`).join('\n'), 'get_data_quality')
  }
  if (intent === 'positions') {
    const top = (await getPositions(ctx.clientId, ctx.asOf)).filter((p) => p.marketValueChf !== null).slice(0, 5)
    return done(
      `Largest positions on ${ctx.asOf}: ` +
        top.map((p) => `${p.instrument} ${fmtChf(p.marketValueChf!)} (${fmtPct((p.weight ?? 0) * 100)})`).join('; ') +
        '.',
      'get_positions',
    )
  }
  return done(
    'No AI provider is configured, so only standard questions are answered: currency exposure, custodian split, asset allocation, performance, largest positions and data quality.',
  )
}

export async function answerQuestion(question: string, ctx: AskContext): Promise<AskResult> {
  const anthropic = useAnthropic()
  return anthropic ? askModel(anthropic, question, ctx) : askBuiltin(question, ctx)
}
