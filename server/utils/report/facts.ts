import { usePrisma } from '../db'
import {
  getAllocation,
  getIssues,
  getPerformance,
  getPositions,
  type AllocationRow,
  type IssueRow,
  type PerformanceRow,
  type PositionRow,
} from '../queries'

/**
 * Everything a monthly report may state, computed by the database and rounded
 * once, here. The narrative (written by a model or by the template) may only
 * use these figures; `guard.ts` enforces that mechanically.
 *
 * The client appears by pseudonymous code only. The family name is never part
 * of the facts, so it cannot reach an external AI provider.
 */
export interface ReportFacts {
  clientCode: string
  period: string
  reportingCurrency: 'CHF'
  navChf: number
  previousNavChf: number | null
  netFlowChf: number
  periodReturnPct: number | null
  ytdReturnPct: number | null
  allocation: Record<'assetClass' | 'currency' | 'custodian', { bucket: string; valueChf: number; weightPct: number }[]>
  topPositions: { instrument: string; assetClass: string; currency: string; valueChf: number; weightPct: number }[]
  dataQuality: {
    errors: number
    warnings: number
    unvaluedPositions: number
    items: { severity: string; check: string; instrument: string; custodian: string; detail: string }[]
  }
}

const chf = (n: number) => Math.round(n)
const pct = (fraction: number | null) => (fraction === null ? null : Math.round(fraction * 10000) / 100)

export interface FactInputs {
  clientCode: string
  period: string
  performance: PerformanceRow[]
  allocation: AllocationRow[]
  positions: PositionRow[]
  issues: IssueRow[]
}

/** Pure assembly step, separated from I/O so it can be unit-tested. */
export function assembleFacts(input: FactInputs): ReportFacts {
  const current = input.performance.find((p) => p.asOf === input.period)
  if (!current) throw new Error(`No snapshot for period ${input.period}`)
  const index = input.performance.indexOf(current)
  const previous = index > 0 ? input.performance[index - 1]! : null

  const slice = (dimension: AllocationRow['dimension']) =>
    input.allocation
      .filter((a) => a.dimension === dimension)
      .map((a) => ({ bucket: a.bucket.trim(), valueChf: chf(a.valueChf), weightPct: pct(a.weight)! }))

  const reportable = input.issues.filter((i) => i.severity !== 'INFO')

  return {
    clientCode: input.clientCode,
    period: input.period,
    reportingCurrency: 'CHF',
    navChf: chf(current.navChf),
    previousNavChf: previous ? chf(previous.navChf) : null,
    netFlowChf: chf(current.netFlowChf),
    periodReturnPct: pct(current.periodReturn),
    ytdReturnPct: pct(current.ytdReturn),
    allocation: {
      assetClass: slice('asset_class'),
      currency: slice('currency'),
      custodian: slice('custodian'),
    },
    topPositions: input.positions
      .filter((p) => p.marketValueChf !== null && p.weight !== null)
      .slice(0, 5)
      .map((p) => ({
        instrument: p.instrument,
        assetClass: p.assetClass,
        currency: p.currency.trim(),
        valueChf: chf(p.marketValueChf!),
        weightPct: pct(p.weight)!,
      })),
    dataQuality: {
      errors: reportable.filter((i) => i.severity === 'ERROR').length,
      warnings: reportable.filter((i) => i.severity === 'WARNING').length,
      unvaluedPositions: current.unvaluedCount,
      items: reportable.map((i) => ({
        severity: i.severity,
        check: i.checkCode,
        instrument: i.instrument,
        custodian: i.custodian,
        detail: i.detail,
      })),
    },
  }
}

export async function loadReportFacts(clientId: string, period: string): Promise<ReportFacts> {
  const client = await usePrisma().client.findUniqueOrThrow({ where: { id: clientId }, select: { code: true } })
  const [performance, allocation, positions, issues] = await Promise.all([
    getPerformance(clientId),
    getAllocation(clientId, period),
    getPositions(clientId, period),
    getIssues(null, { clientId, asOf: period }),
  ])
  return assembleFacts({ clientCode: client.code, period, performance, allocation, positions, issues })
}
