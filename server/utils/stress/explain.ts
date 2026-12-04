import type { Shock, StressBucketRow, StressRow } from '../queries'
import { aiModel, textOf, useAnthropic } from '../ai/client'
import { findUnknownNumbers } from '../report/guard'
import { assetClassLabel, fmtChf, fmtPct } from '../report/format'

/**
 * A stress result in words.
 *
 * Same rule as the monthly report: every figure comes from SQL and is rounded
 * once, here. The model only writes sentences around these facts, and the
 * number guard rejects any figure that is not among them. A rejected text is
 * replaced by the template, and the caller is told so.
 */
export interface StressFacts {
  clientCode: string
  asOf: string
  scenario: string
  shocks: { kind: Shock['kind']; key: string; shockPct: number }[]
  navChf: number
  stressedNavChf: number
  impactChf: number
  impactPct: number | null
  byAssetClass: { bucket: string; impactChf: number; impactPct: number | null }[]
  byCurrency: { bucket: string; impactChf: number; impactPct: number | null }[]
  largestLosses: { instrument: string; impactChf: number }[]
}

const chf = (n: number) => Math.round(n)
const pct = (fraction: number | null) => (fraction === null ? null : Math.round(fraction * 10000) / 100)

export function assembleStressFacts(input: {
  clientCode: string
  asOf: string
  scenario: string
  shocks: Shock[]
  buckets: StressBucketRow[]
  positions: StressRow[]
}): StressFacts {
  const total = input.buckets.find((b) => b.dimension === 'total')
  const slice = (dimension: StressBucketRow['dimension']) =>
    input.buckets
      .filter((b) => b.dimension === dimension && b.impactChf !== 0)
      .map((b) => ({ bucket: b.bucket, impactChf: chf(b.impactChf), impactPct: pct(b.impactOfNav) }))

  return {
    clientCode: input.clientCode,
    asOf: input.asOf,
    scenario: input.scenario,
    shocks: input.shocks.map((s) => ({ kind: s.kind, key: s.key, shockPct: pct(s.shock)! })),
    navChf: chf(total?.valueChf ?? 0),
    stressedNavChf: chf(total?.stressedValueChf ?? 0),
    impactChf: chf(total?.impactChf ?? 0),
    impactPct: pct(total?.impactOfNav ?? null),
    byAssetClass: slice('asset_class'),
    byCurrency: slice('currency'),
    largestLosses: input.positions
      .filter((p) => p.impactChf < 0)
      .slice(0, 3)
      .map((p) => ({ instrument: p.instrument, impactChf: chf(p.impactChf) })),
  }
}

export function renderStressTemplate(f: StressFacts): string {
  const signed = (n: number | null) => (n === null ? 'n/a' : fmtPct(n))
  const lines = [
    `Under the scenario "${f.scenario}", portfolio ${f.clientCode} would move from ${fmtChf(f.navChf)} to ${fmtChf(f.stressedNavChf)} on ${f.asOf}, a change of ${fmtChf(f.impactChf)} (${signed(f.impactPct)}).`,
  ]
  if (f.byAssetClass.length) {
    lines.push(
      'By asset class: ' +
        f.byAssetClass.map((b) => `${assetClassLabel(b.bucket)} ${fmtChf(b.impactChf)} (${signed(b.impactPct)})`).join(', ') +
        '.',
    )
  }
  if (f.byCurrency.length) {
    lines.push(
      'By currency: ' +
        f.byCurrency.map((b) => `${b.bucket} positions ${fmtChf(b.impactChf)} (${signed(b.impactPct)})`).join(', ') +
        '.',
    )
  }
  if (f.largestLosses.length) {
    lines.push(
      'Largest single losses: ' + f.largestLosses.map((p) => `${p.instrument} ${fmtChf(p.impactChf)}`).join('; ') + '.',
    )
  }
  lines.push('Unvalued positions are not included, as in the net asset value.')
  return lines.join('\n\n')
}

const SYSTEM = `You explain the result of a portfolio stress test to an advisor at a multi-family office. The user message is a JSON object of facts computed by the portfolio database; it is the only source of truth.

Use only figures that appear in the facts, written exactly as given. Do not derive new figures. An automated check rejects the text if it contains any other number. Monetary values are in CHF; fields ending in "Pct" are percentages.

Say what drives the loss: which asset classes and currencies, and which positions. Note which parts of the portfolio are unaffected if that is visible from the facts. Do not give advice or forecasts, and do not judge whether the scenario is likely.

Plain text, two or three short paragraphs, no headings, no lists, no markdown. Identify the client only by its code.`

export interface StressExplanation {
  text: string
  generator: string
  /** True when a model's text failed the number check and the template was used instead. */
  replacedAfterCheck: boolean
  unknownNumbers: string[]
}

export async function explainStress(facts: StressFacts): Promise<StressExplanation> {
  const template = renderStressTemplate(facts)
  const quoted = [facts.clientCode, facts.scenario, ...facts.largestLosses.map((p) => p.instrument)]
  const extra = facts.asOf.split('-').map(Number)

  const anthropic = useAnthropic()
  if (!anthropic) return { text: template, generator: 'template', replacedAfterCheck: false, unknownNumbers: [] }

  try {
    const response = await anthropic.messages.create({
      model: aiModel(),
      max_tokens: 4000,
      system: SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify(facts, null, 2) }],
    })
    const text = response.stop_reason === 'end_turn' ? textOf(response.content) : ''
    if (!text) return { text: template, generator: 'template', replacedAfterCheck: false, unknownNumbers: [] }

    const unknownNumbers = findUnknownNumbers(text, facts, quoted, extra)
    if (unknownNumbers.length) {
      return { text: template, generator: 'template', replacedAfterCheck: true, unknownNumbers }
    }
    return { text, generator: response.model, replacedAfterCheck: false, unknownNumbers: [] }
  } catch (err) {
    console.error('[stress] explanation failed, using template:', err)
    return { text: template, generator: 'template', replacedAfterCheck: false, unknownNumbers: [] }
  }
}
