/**
 * The query catalogue: every analytical read in the application goes through
 * one of these functions.
 *
 * - All values are bound parameters (tagged templates), never string-built SQL.
 * - Numerics are cast to float8 and dates to text in SQL, so callers get plain
 *   JSON-safe values. Money is stored as NUMERIC; float is for presentation.
 * - The AI layer can only call these functions. It never writes SQL.
 */
import { Prisma } from '../generated/prisma/index.js'
import { usePrisma } from './db'

export interface ClientOverviewRow {
  id: string
  code: string
  name: string
  asOf: string | null
  navChf: number | null
  periodReturn: number | null
  ytdReturn: number | null
  unvaluedCount: number
  errors: number
  warnings: number
}

/** One row per client with its latest snapshot. `scope` null means all clients. */
export function listClientOverview(scope: string[] | null): Promise<ClientOverviewRow[]> {
  const filter = scope === null ? Prisma.empty : Prisma.sql`WHERE c.id = ANY(${scope}::text[])`
  return usePrisma().$queryRaw<ClientOverviewRow[]>`
    WITH latest AS (
      SELECT DISTINCT ON (client_id)
        client_id, as_of, nav_chf, period_return, ytd_return, unvalued_count
      FROM v_client_performance
      ORDER BY client_id, as_of DESC
    ),
    issues AS (
      SELECT
        q.client_id,
        COUNT(*) FILTER (WHERE q.severity = 'ERROR')   AS errors,
        COUNT(*) FILTER (WHERE q.severity = 'WARNING') AS warnings
      FROM v_data_quality_issue q
      JOIN latest l ON l.client_id = q.client_id AND l.as_of = q.as_of
      GROUP BY q.client_id
    )
    SELECT
      c.id, c.code, c.name,
      to_char(l.as_of, 'YYYY-MM-DD')      AS "asOf",
      l.nav_chf::float8                   AS "navChf",
      l.period_return::float8             AS "periodReturn",
      l.ytd_return::float8                AS "ytdReturn",
      COALESCE(l.unvalued_count, 0)::int  AS "unvaluedCount",
      COALESCE(i.errors, 0)::int          AS errors,
      COALESCE(i.warnings, 0)::int        AS warnings
    FROM client c
    LEFT JOIN latest l ON l.client_id = c.id
    LEFT JOIN issues i ON i.client_id = c.id
    ${filter}
    ORDER BY c.code`
}

export interface PerformanceRow {
  asOf: string
  navChf: number
  netFlowChf: number
  periodReturn: number | null
  ytdReturn: number | null
  cumulativeReturn: number | null
  unvaluedCount: number
}

export function getPerformance(clientId: string): Promise<PerformanceRow[]> {
  return usePrisma().$queryRaw<PerformanceRow[]>`
    SELECT
      to_char(as_of, 'YYYY-MM-DD')  AS "asOf",
      nav_chf::float8               AS "navChf",
      net_flow_chf::float8          AS "netFlowChf",
      period_return::float8         AS "periodReturn",
      ytd_return::float8            AS "ytdReturn",
      cumulative_return::float8     AS "cumulativeReturn",
      unvalued_count::int           AS "unvaluedCount"
    FROM v_client_performance
    WHERE client_id = ${clientId}
    ORDER BY as_of`
}

export type AllocationDimension = 'asset_class' | 'currency' | 'custodian'

export interface AllocationRow {
  dimension: AllocationDimension
  bucket: string
  valueChf: number
  weight: number
}

export function getAllocation(clientId: string, asOf: string): Promise<AllocationRow[]> {
  return usePrisma().$queryRaw<AllocationRow[]>`
    SELECT dimension, bucket, value_chf::float8 AS "valueChf", weight::float8 AS weight
    FROM v_allocation
    WHERE client_id = ${clientId} AND as_of = ${asOf}::date
    ORDER BY dimension, value_chf DESC`
}

export interface PositionRow {
  instrument: string
  isin: string | null
  assetClass: string
  currency: string
  custodian: string
  account: string
  quantity: number
  price: number
  marketValueLocal: number
  marketValueChf: number | null
  weight: number | null
}

export function getPositions(clientId: string, asOf: string): Promise<PositionRow[]> {
  return usePrisma().$queryRaw<PositionRow[]>`
    SELECT
      i.name                          AS instrument,
      i.isin,
      p.asset_class::text             AS "assetClass",
      p.currency::text                AS currency,
      c.name                          AS custodian,
      a.label                         AS account,
      p.quantity::float8              AS quantity,
      p.price::float8                 AS price,
      p.market_value_local::float8    AS "marketValueLocal",
      p.market_value_chf::float8      AS "marketValueChf",
      (p.market_value_chf / NULLIF(SUM(p.market_value_chf) OVER (), 0))::float8 AS weight
    FROM v_position_chf p
    JOIN instrument i ON i.id = p.instrument_id
    JOIN account a    ON a.id = p.account_id
    JOIN custodian c  ON c.id = p.custodian_id
    WHERE p.client_id = ${clientId} AND p.as_of = ${asOf}::date
    ORDER BY p.market_value_chf DESC NULLS LAST`
}

export interface IssueRow {
  clientId: string
  clientCode: string
  asOf: string
  checkCode: string
  severity: 'ERROR' | 'WARNING' | 'INFO'
  instrument: string
  custodian: string
  detail: string
}

/**
 * Data-quality findings. `scope` null means all clients. Optional filters
 * narrow to one client and/or one valuation date.
 */
export function getIssues(
  scope: string[] | null,
  filter: { clientId?: string; asOf?: string } = {},
): Promise<IssueRow[]> {
  const where: Prisma.Sql[] = []
  if (scope !== null) where.push(Prisma.sql`q.client_id = ANY(${scope}::text[])`)
  if (filter.clientId) where.push(Prisma.sql`q.client_id = ${filter.clientId}`)
  if (filter.asOf) where.push(Prisma.sql`q.as_of = ${filter.asOf}::date`)
  const clause = where.length ? Prisma.sql`WHERE ${Prisma.join(where, ' AND ')}` : Prisma.empty

  return usePrisma().$queryRaw<IssueRow[]>`
    SELECT
      q.client_id                     AS "clientId",
      cl.code                         AS "clientCode",
      to_char(q.as_of, 'YYYY-MM-DD')  AS "asOf",
      q.check_code                    AS "checkCode",
      q.severity,
      i.name                          AS instrument,
      cu.name                         AS custodian,
      q.detail
    FROM v_data_quality_issue q
    JOIN client cl    ON cl.id = q.client_id
    JOIN instrument i ON i.id = q.instrument_id
    JOIN account a    ON a.id = q.account_id
    JOIN custodian cu ON cu.id = a.custodian_id
    ${clause}
    ORDER BY q.as_of DESC,
             CASE q.severity WHEN 'ERROR' THEN 0 WHEN 'WARNING' THEN 1 ELSE 2 END,
             cl.code, i.name`
}

// --- risk against the benchmark ---------------------------------------------

export interface RiskSeriesRow {
  asOf: string
  periodReturn: number | null
  benchmarkReturn: number | null
  cumulativeReturn: number
  benchmarkCumulativeReturn: number
  drawdown: number
}

export function getRiskSeries(clientId: string): Promise<RiskSeriesRow[]> {
  return usePrisma().$queryRaw<RiskSeriesRow[]>`
    SELECT
      to_char(as_of, 'YYYY-MM-DD')          AS "asOf",
      period_return::float8                 AS "periodReturn",
      benchmark_return::float8              AS "benchmarkReturn",
      cumulative_return::float8             AS "cumulativeReturn",
      benchmark_cumulative_return::float8   AS "benchmarkCumulativeReturn",
      drawdown::float8                      AS drawdown
    FROM v_client_risk_series
    WHERE client_id = ${clientId}
    ORDER BY as_of`
}

export interface RiskSummary {
  benchmark: string | null
  months: number
  totalReturn: number | null
  benchmarkTotalReturn: number | null
  volatility: number | null
  benchmarkVolatility: number | null
  trackingError: number | null
  informationRatio: number | null
  beta: number | null
  correlation: number | null
  maxDrawdown: number | null
  worstMonth: number | null
  bestMonth: number | null
}

export async function getRiskSummary(clientId: string): Promise<RiskSummary | null> {
  const rows = await usePrisma().$queryRaw<RiskSummary[]>`
    SELECT
      b.name                              AS benchmark,
      r.months::int                       AS months,
      r.total_return::float8              AS "totalReturn",
      r.benchmark_total_return::float8    AS "benchmarkTotalReturn",
      r.volatility::float8                AS volatility,
      r.benchmark_volatility::float8      AS "benchmarkVolatility",
      r.tracking_error::float8            AS "trackingError",
      r.information_ratio::float8         AS "informationRatio",
      r.beta::float8                      AS beta,
      r.correlation::float8               AS correlation,
      r.max_drawdown::float8              AS "maxDrawdown",
      r.worst_month::float8               AS "worstMonth",
      r.best_month::float8                AS "bestMonth"
    FROM v_client_risk r
    JOIN client c          ON c.id = r.client_id
    LEFT JOIN benchmark b  ON b.id = c.benchmark_id
    WHERE r.client_id = ${clientId}`
  return rows[0] ?? null
}

export interface ContributionRow {
  assetClass: string
  /** Contribution in the month ending on the valuation date. */
  month: number | null
  /** Sum of the monthly contributions in the calendar year to date. */
  ytd: number | null
}

export function getContributions(clientId: string, asOf: string): Promise<ContributionRow[]> {
  return usePrisma().$queryRaw<ContributionRow[]>`
    SELECT
      asset_class::text                                                         AS "assetClass",
      SUM(contribution) FILTER (WHERE as_of = ${asOf}::date)::float8            AS month,
      SUM(contribution)::float8                                                 AS ytd
    FROM v_return_contribution
    WHERE client_id = ${clientId}
      AND as_of <= ${asOf}::date
      AND date_trunc('year', as_of::timestamp) = date_trunc('year', ${asOf}::date::timestamp)
    GROUP BY asset_class
    ORDER BY SUM(contribution) DESC`
}

export interface CompletenessRow {
  asOf: string
  accountsTotal: number
  accountsReported: number
}

export function getCompleteness(clientId: string): Promise<CompletenessRow[]> {
  return usePrisma().$queryRaw<CompletenessRow[]>`
    SELECT
      to_char(as_of, 'YYYY-MM-DD')  AS "asOf",
      accounts_total::int           AS "accountsTotal",
      accounts_reported::int        AS "accountsReported"
    FROM v_snapshot_completeness
    WHERE client_id = ${clientId}
    ORDER BY as_of DESC`
}

// --- stress scenarios -------------------------------------------------------

export interface Shock {
  kind: 'ASSET_CLASS' | 'CURRENCY'
  key: string
  /** Fraction: -0.25 means minus 25%. */
  shock: number
}

export interface ScenarioRow {
  code: string
  name: string
  description: string
  shocks: Shock[]
}

export async function listScenarios(): Promise<ScenarioRow[]> {
  const rows = await usePrisma().scenario.findMany({
    orderBy: { name: 'asc' },
    select: { code: true, name: true, description: true, shocks: { select: { kind: true, key: true, shock: true } } },
  })
  return rows.map((r) => ({ ...r, shocks: r.shocks.map((s) => ({ ...s, shock: Number(s.shock) })) }))
}

export interface StressRow {
  instrument: string
  assetClass: string
  currency: string
  custodian: string
  valueChf: number
  classShock: number
  fxShock: number
  stressedValueChf: number
  impactChf: number
}

/** Every valued position revalued under the shocks (SQL function stress_positions). */
export function stressPositions(clientId: string, asOf: string, shocks: Shock[]): Promise<StressRow[]> {
  return usePrisma().$queryRaw<StressRow[]>`
    SELECT
      i.name                          AS instrument,
      s.asset_class                   AS "assetClass",
      s.currency,
      cu.name                         AS custodian,
      s.value_chf::float8             AS "valueChf",
      s.class_shock::float8           AS "classShock",
      s.fx_shock::float8              AS "fxShock",
      s.stressed_value_chf::float8    AS "stressedValueChf",
      s.impact_chf::float8            AS "impactChf"
    FROM stress_positions(${clientId}, ${asOf}::date, ${JSON.stringify(shocks)}::jsonb) s
    JOIN "position" p  ON p.id = s.position_id
    JOIN instrument i  ON i.id = p.instrument_id
    JOIN account a     ON a.id = p.account_id
    JOIN custodian cu  ON cu.id = a.custodian_id
    ORDER BY s.impact_chf, s.value_chf DESC`
}

export interface StressBucketRow {
  dimension: 'total' | 'asset_class' | 'currency'
  bucket: string
  valueChf: number
  stressedValueChf: number
  impactChf: number
  /** Impact of this bucket as a fraction of the whole valued portfolio. */
  impactOfNav: number | null
}

/** Totals of stress_positions by asset class, by currency and overall, in one pass. */
export function stressSummary(clientId: string, asOf: string, shocks: Shock[]): Promise<StressBucketRow[]> {
  return usePrisma().$queryRaw<StressBucketRow[]>`
    WITH s AS (
      SELECT * FROM stress_positions(${clientId}, ${asOf}::date, ${JSON.stringify(shocks)}::jsonb)
    ),
    total AS (SELECT SUM(value_chf) AS nav FROM s)
    SELECT
      CASE
        WHEN GROUPING(s.asset_class) = 0 THEN 'asset_class'
        WHEN GROUPING(s.currency) = 0    THEN 'currency'
        ELSE 'total'
      END                                                      AS dimension,
      COALESCE(s.asset_class, s.currency, 'TOTAL')             AS bucket,
      SUM(s.value_chf)::float8                                 AS "valueChf",
      SUM(s.stressed_value_chf)::float8                        AS "stressedValueChf",
      SUM(s.impact_chf)::float8                                AS "impactChf",
      (SUM(s.impact_chf) / NULLIF(MAX(t.nav), 0))::float8      AS "impactOfNav"
    FROM s CROSS JOIN total t
    GROUP BY GROUPING SETS ((s.asset_class), (s.currency), ())
    ORDER BY 1, SUM(s.impact_chf)`
}

/** Valuation dates that exist for a client, newest first. */
export async function getSnapshotDates(clientId: string): Promise<string[]> {
  const rows = await usePrisma().$queryRaw<{ asOf: string }[]>`
    SELECT to_char(as_of, 'YYYY-MM-DD') AS "asOf"
    FROM v_client_nav
    WHERE client_id = ${clientId}
    ORDER BY as_of DESC`
  return rows.map((r) => r.asOf)
}
