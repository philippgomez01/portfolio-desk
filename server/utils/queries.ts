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

/** Valuation dates that exist for a client, newest first. */
export async function getSnapshotDates(clientId: string): Promise<string[]> {
  const rows = await usePrisma().$queryRaw<{ asOf: string }[]>`
    SELECT to_char(as_of, 'YYYY-MM-DD') AS "asOf"
    FROM v_client_nav
    WHERE client_id = ${clientId}
    ORDER BY as_of DESC`
  return rows.map((r) => r.asOf)
}
