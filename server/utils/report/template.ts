import type { ReportFacts } from './facts'
import { assetClassLabel, fmtChf, fmtPct } from './format'

/**
 * Deterministic narrative. Used when no AI provider is configured and as the
 * fallback when a model declines or fails, so report generation never depends
 * on an external service being available.
 */
export function renderTemplateNarrative(facts: ReportFacts): string {
  const paragraphs: string[] = []

  let summary = `Portfolio ${facts.clientCode} was valued at ${fmtChf(facts.navChf)} on ${facts.period}.`
  if (facts.periodReturnPct !== null) {
    summary += ` The return for the month was ${fmtPct(facts.periodReturnPct)}`
    summary += facts.ytdReturnPct !== null ? ` and ${fmtPct(facts.ytdReturnPct)} for the year to date.` : '.'
  }
  if (facts.netFlowChf !== 0) {
    const direction = facts.netFlowChf > 0 ? 'Net deposits' : 'Net withdrawals'
    summary += ` ${direction} of ${fmtChf(Math.abs(facts.netFlowChf))} during the month are excluded from the return.`
  }
  paragraphs.push(summary)

  const list = (rows: { bucket: string; weightPct: number }[], label: (bucket: string) => string) =>
    rows.map((r) => `${label(r.bucket)} ${fmtPct(r.weightPct)}`).join(', ')

  if (facts.allocation.assetClass.length) {
    paragraphs.push(
      `By asset class the portfolio holds ${list(facts.allocation.assetClass, assetClassLabel)}. ` +
        `By currency: ${list(facts.allocation.currency, (b) => b)}. ` +
        `By custodian: ${list(facts.allocation.custodian, (b) => b)}.`,
    )
  }

  if (facts.topPositions.length) {
    const top = facts.topPositions
      .map((p) => `${p.instrument} (${fmtChf(p.valueChf)}, ${fmtPct(p.weightPct)})`)
      .join('; ')
    paragraphs.push(`Largest positions: ${top}.`)
  }

  const dq = facts.dataQuality
  if (dq.errors > 0 || dq.warnings > 0 || dq.unvaluedPositions > 0) {
    const details = dq.items.map((i) => `${i.instrument} at ${i.custodian}: ${i.detail}`).join(' ')
    paragraphs.push(
      `Data quality: the figures above are provisional. ${details}`.trim() +
        ' These points should be resolved before the report is shared.',
    )
  }

  return paragraphs.join('\n\n')
}
