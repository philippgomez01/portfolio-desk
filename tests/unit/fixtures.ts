import type { ReportFacts } from '../../server/utils/report/facts'

/** A small, internally consistent set of report facts. */
export function sampleFacts(overrides: Partial<ReportFacts> = {}): ReportFacts {
  return {
    clientCode: 'FAM-001',
    period: '2026-10-31',
    reportingCurrency: 'CHF',
    navChf: 17925584,
    previousNavChf: 17679056,
    netFlowChf: 0,
    periodReturnPct: 1.39,
    ytdReturnPct: -1.27,
    allocation: {
      assetClass: [
        { bucket: 'EQUITY', valueChf: 10755350, weightPct: 60 },
        { bucket: 'BOND', valueChf: 7170234, weightPct: 40 },
      ],
      currency: [
        { bucket: 'CHF', valueChf: 9909020, weightPct: 55.28 },
        { bucket: 'USD', valueChf: 8016564, weightPct: 44.72 },
      ],
      custodian: [{ bucket: 'Alpine Private Bank', valueChf: 17925584, weightPct: 100 }],
    },
    topPositions: [
      {
        instrument: 'Swiss Confederation 1.25% 2034',
        assetClass: 'BOND',
        currency: 'CHF',
        valueChf: 2564333,
        weightPct: 14.31,
      },
    ],
    dataQuality: { errors: 0, warnings: 0, unvaluedPositions: 0, items: [] },
    ...overrides,
  }
}

export const factsWithFinding = (): ReportFacts =>
  sampleFacts({
    dataQuality: {
      errors: 1,
      warnings: 0,
      unvaluedPositions: 1,
      items: [
        {
          severity: 'ERROR',
          check: 'MISSING_FX_RATE',
          instrument: 'Kansai Robotics KK',
          custodian: 'Alpine Private Bank',
          detail: 'No JPY/CHF rate on or before 2026-10-31; position is excluded from NAV.',
        },
      ],
    },
  })
