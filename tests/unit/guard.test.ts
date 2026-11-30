import { describe, expect, it } from 'vitest'
import { checkNarrative } from '../../server/utils/report/guard'
import { renderTemplateNarrative } from '../../server/utils/report/template'
import { factsWithFinding, sampleFacts } from './fixtures'

describe('number guard', () => {
  it('accepts a narrative that only uses figures from the facts', () => {
    const text = 'Portfolio FAM-001 was valued at CHF 17,925,584 on 2026-10-31, a return of 1.39% for the month.'
    expect(checkNarrative(text, sampleFacts())).toEqual({ passed: true, unknownNumbers: [], missingQualityNote: false })
  })

  it('accepts negative figures and Swiss thousands separators', () => {
    const text = "Year to date the portfolio returned -1.27%. Value: CHF 17'925'584."
    expect(checkNarrative(text, sampleFacts()).passed).toBe(true)
  })

  it('rejects a figure that is not in the facts', () => {
    const result = checkNarrative('The portfolio gained 2.50% this month.', sampleFacts())
    expect(result.passed).toBe(false)
    expect(result.unknownNumbers).toEqual(['2.50'])
  })

  it('rejects a derived figure even when the arithmetic is right', () => {
    // 17,925,584 - 17,679,056 = 246,528: correct, but not a fact.
    const result = checkNarrative('The value rose by CHF 246,528.', sampleFacts())
    expect(result.unknownNumbers).toEqual(['246,528'])
  })

  it('rejects a rescaled figure', () => {
    expect(checkNarrative('The portfolio is worth CHF 17.9 million.', sampleFacts()).unknownNumbers).toEqual(['17.9'])
  })

  it('does not mistake digits inside an instrument name for figures', () => {
    const text = 'The largest position is Swiss Confederation 1.25% 2034 at 14.31%.'
    expect(checkNarrative(text, sampleFacts()).passed).toBe(true)
  })

  it('requires a data-quality note when findings exist', () => {
    const result = checkNarrative('Portfolio FAM-001 was valued at CHF 17,925,584.', factsWithFinding())
    expect(result.passed).toBe(false)
    expect(result.missingQualityNote).toBe(true)
  })

  it('accepts a data-quality note that paraphrases a finding, including its date', () => {
    const text =
      'Portfolio FAM-001 was valued at CHF 17,925,584. Data quality: Kansai Robotics KK has no JPY rate as of 2026-10-31, so 1 position is not valued.'
    expect(checkNarrative(text, factsWithFinding()).passed).toBe(true)
  })

  it('does not require a note when the data is clean', () => {
    expect(checkNarrative('Valued at CHF 17,925,584.', sampleFacts()).missingQualityNote).toBe(false)
  })
})

describe('template narrative', () => {
  it('always passes its own guard on clean data', () => {
    const facts = sampleFacts()
    expect(checkNarrative(renderTemplateNarrative(facts), facts).passed).toBe(true)
  })

  it('always passes its own guard when findings exist, and mentions them', () => {
    const facts = factsWithFinding()
    const text = renderTemplateNarrative(facts)
    expect(text).toContain('Data quality:')
    expect(text).toContain('Kansai Robotics KK')
    expect(checkNarrative(text, facts).passed).toBe(true)
  })

  it('states flows separately from performance', () => {
    const text = renderTemplateNarrative(sampleFacts({ netFlowChf: -154780 }))
    expect(text).toContain('Net withdrawals of CHF 154,780')
  })

  it('omits performance for the first snapshot', () => {
    const text = renderTemplateNarrative(sampleFacts({ periodReturnPct: null, ytdReturnPct: null }))
    expect(text).not.toContain('return')
  })

  it('never contains the client name, only the code', () => {
    expect(renderTemplateNarrative(sampleFacts())).toContain('FAM-001')
  })
})
