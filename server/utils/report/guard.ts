import type { ReportFacts } from './facts'

/**
 * The number guard.
 *
 * A language model can write a fluent sentence around a figure that exists
 * nowhere in the data. For a report about client money that is the failure
 * that matters, so it is checked mechanically instead of trusted:
 *
 *   1. Every number in the narrative must be a number from the facts.
 *   2. If the data has quality problems, the narrative must say so.
 *
 * A narrative that fails is still stored, flagged, and shown with a warning.
 * It is never silently "repaired".
 */
export interface GuardResult {
  passed: boolean
  /** Numbers found in the text that are not in the facts, as written. */
  unknownNumbers: string[]
  /** True when quality problems exist but the text has no data-quality note. */
  missingQualityNote: boolean
}

const TOLERANCE = 0.005

/** Every numeric value in the facts, by absolute value. */
function allowedNumbers(facts: ReportFacts): number[] {
  const out: number[] = []
  const walk = (value: unknown): void => {
    if (typeof value === 'number' && Number.isFinite(value)) out.push(Math.abs(value))
    else if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  walk(facts)
  // The reporting date may be written out ("31 October 2026", "2026-10-31").
  for (const part of facts.period.split('-')) out.push(Number(part))
  // Figures quoted inside finding texts and instrument names (dates, coupons)
  // may be repeated when the narrative paraphrases them.
  for (const quoted of quotedText(facts)) {
    for (const value of numbersIn(quoted)) out.push(value.value)
  }
  return out
}

/** Numbers in a text: digits with optional thousands separators (, ' ’) and decimals. */
function numbersIn(text: string): { written: string; value: number }[] {
  const found: { written: string; value: number }[] = []
  for (const match of text.matchAll(/\d[\d,'’]*(?:\.\d+)?/g)) {
    const written = match[0].replace(/[,'’]+$/, '')
    const value = Number(written.replace(/[,'’]/g, ''))
    if (Number.isFinite(value)) found.push({ written, value })
  }
  return found
}

/** Text that legitimately contains digits and is not a figure. */
function quotedText(facts: ReportFacts): string[] {
  return [
    facts.clientCode,
    ...facts.topPositions.map((p) => p.instrument),
    ...facts.dataQuality.items.flatMap((i) => [i.instrument, i.detail]),
  ]
}

export function checkNarrative(narrative: string, facts: ReportFacts): GuardResult {
  // Longest first, so that one name containing another is removed whole.
  let text = narrative
  for (const quoted of quotedText(facts).sort((a, b) => b.length - a.length)) {
    if (quoted) text = text.split(quoted).join(' ')
  }

  const allowed = allowedNumbers(facts)
  const unknown = new Set<string>()

  for (const { written, value } of numbersIn(text)) {
    if (!allowed.some((a) => Math.abs(a - value) < TOLERANCE)) unknown.add(written)
  }

  const hasProblems =
    facts.dataQuality.errors > 0 || facts.dataQuality.warnings > 0 || facts.dataQuality.unvaluedPositions > 0
  const missingQualityNote = hasProblems && !/data[\s-]quality/i.test(narrative)

  return {
    passed: unknown.size === 0 && !missingQualityNote,
    unknownNumbers: [...unknown],
    missingQualityNote,
  }
}
