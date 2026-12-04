import { createHash } from 'node:crypto'
import type { Prisma } from '../../generated/prisma/index.js'
import { usePrisma } from '../db'
import type { CustodyRow, RowError } from './csv'

/**
 * Loading a custody file.
 *
 * The file replaces the account's snapshot for that month-end. Preview and
 * load run the same code inside one database transaction: the rows are
 * written, the data-quality view and NAV are read before and after, and the
 * transaction is then either committed (load) or rolled back (preview). So
 * the preview shows exactly what the database would say after loading,
 * computed by the same SQL, not by a separate simulation.
 */

export interface SnapshotLine {
  instrument: string
  isin: string | null
  before: { quantity: number; price: number; marketValue: number } | null
  after: { quantity: number; price: number; marketValue: number } | null
}

export interface IssueLine {
  checkCode: string
  severity: 'ERROR' | 'WARNING' | 'INFO'
  instrument: string
  custodian: string
  detail: string
}

export interface ImportResult {
  committed: boolean
  batchId: string | null
  asOf: string
  fileSha256: string
  errors: RowError[]
  /** What the file was compared with: the same date, the account's previous month-end, or nothing. */
  comparedWith: { kind: 'same-date' | 'previous' | 'none'; asOf: string | null }
  added: SnapshotLine[]
  removed: SnapshotLine[]
  changed: SnapshotLine[]
  unchanged: number
  issues: { resolved: IssueLine[]; introduced: IssueLine[]; remaining: number }
  nav: { before: number | null; after: number | null }
  completeness: { accountsTotal: number; accountsReported: number }
}

/** Thrown inside the transaction to roll a preview back with its result. */
class PreviewRollback extends Error {
  constructor(readonly result: ImportResult) {
    super('preview rollback')
  }
}

type Tx = Prisma.TransactionClient

interface IssueRow extends IssueLine {
  key: string
}

async function issuesAt(tx: Tx, clientId: string, asOf: string): Promise<IssueRow[]> {
  return tx.$queryRaw<IssueRow[]>`
    SELECT
      q.check_code || ':' || q.account_id || ':' || q.instrument_id AS key,
      q.check_code AS "checkCode",
      q.severity,
      i.name       AS instrument,
      cu.name      AS custodian,
      q.detail
    FROM v_data_quality_issue q
    JOIN instrument i ON i.id = q.instrument_id
    JOIN account a    ON a.id = q.account_id
    JOIN custodian cu ON cu.id = a.custodian_id
    WHERE q.client_id = ${clientId} AND q.as_of = ${asOf}::date`
}

async function navAt(tx: Tx, clientId: string, asOf: string): Promise<number | null> {
  const rows = await tx.$queryRaw<{ nav: number | null }[]>`
    SELECT nav_chf::float8 AS nav FROM v_client_nav WHERE client_id = ${clientId} AND as_of = ${asOf}::date`
  return rows[0]?.nav ?? null
}

async function completenessAt(tx: Tx, clientId: string, asOf: string) {
  const rows = await tx.$queryRaw<{ accountsTotal: number; accountsReported: number }[]>`
    SELECT accounts_total::int AS "accountsTotal", accounts_reported::int AS "accountsReported"
    FROM v_snapshot_completeness WHERE client_id = ${clientId} AND as_of = ${asOf}::date`
  return rows[0] ?? { accountsTotal: 0, accountsReported: 0 }
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-9

export async function loadCustodyFile(input: {
  clientId: string
  accountId: string
  asOf: string
  fileName: string
  content: string
  rows: CustodyRow[]
  userId: string
  commit: boolean
}): Promise<ImportResult> {
  const fileSha256 = createHash('sha256').update(input.content, 'utf8').digest('hex')
  const asOfDate = new Date(`${input.asOf}T00:00:00Z`)

  const empty: ImportResult = {
    committed: false,
    batchId: null,
    asOf: input.asOf,
    fileSha256,
    errors: [],
    comparedWith: { kind: 'none', asOf: null },
    added: [],
    removed: [],
    changed: [],
    unchanged: 0,
    issues: { resolved: [], introduced: [], remaining: 0 },
    nav: { before: null, after: null },
    completeness: { accountsTotal: 0, accountsReported: 0 },
  }

  // 1. Match rows to the instrument master. The import never creates instruments.
  const instruments = await usePrisma().instrument.findMany({
    where: {
      OR: [
        { isin: { in: input.rows.map((r) => r.isin).filter((i): i is string => i !== null) } },
        { isin: null, name: { in: input.rows.filter((r) => r.isin === null).map((r) => r.instrument) } },
      ],
    },
    select: { id: true, isin: true, name: true, currency: true },
  })
  const errors: RowError[] = []
  const matched: { row: CustodyRow; instrumentId: string; name: string }[] = []
  const seen = new Map<string, number>()
  for (const row of input.rows) {
    const instrument = row.isin
      ? instruments.find((i) => i.isin === row.isin)
      : instruments.find((i) => i.isin === null && i.name === row.instrument)
    if (!instrument) {
      errors.push({
        line: row.line,
        message: row.isin ? `ISIN ${row.isin} is not in the instrument master.` : `No instrument without ISIN is named "${row.instrument}".`,
      })
      continue
    }
    if (instrument.currency.trim() !== row.currency) {
      errors.push({ line: row.line, message: `${instrument.name} is held in ${instrument.currency.trim()}, the file says ${row.currency}.` })
      continue
    }
    const earlier = seen.get(instrument.id)
    if (earlier !== undefined) {
      errors.push({ line: row.line, message: `${instrument.name} already appears on line ${earlier}.` })
      continue
    }
    seen.set(instrument.id, row.line)
    matched.push({ row, instrumentId: instrument.id, name: instrument.name })
  }
  if (errors.length) return { ...empty, errors }

  // 2. Write, measure, then commit or roll back.
  const run = async (tx: Tx): Promise<ImportResult> => {
    const current = await tx.position.findMany({
      where: { accountId: input.accountId, asOf: asOfDate },
      include: { instrument: { select: { name: true, isin: true } } },
    })
    let comparedWith: ImportResult['comparedWith'] = { kind: 'same-date', asOf: input.asOf }
    let baseline = current
    if (!current.length) {
      const previous = await tx.position.findFirst({
        where: { accountId: input.accountId, asOf: { lt: asOfDate } },
        orderBy: { asOf: 'desc' },
        select: { asOf: true },
      })
      comparedWith = previous ? { kind: 'previous', asOf: previous.asOf.toISOString().slice(0, 10) } : { kind: 'none', asOf: null }
      baseline = previous
        ? await tx.position.findMany({
            where: { accountId: input.accountId, asOf: previous.asOf },
            include: { instrument: { select: { name: true, isin: true } } },
          })
        : []
    }

    const issuesBefore = await issuesAt(tx, input.clientId, input.asOf)
    const navBefore = await navAt(tx, input.clientId, input.asOf)

    await tx.position.deleteMany({ where: { accountId: input.accountId, asOf: asOfDate } })
    await tx.position.createMany({
      data: matched.map(({ row, instrumentId }) => ({
        accountId: input.accountId,
        instrumentId,
        asOf: asOfDate,
        quantity: row.quantity,
        price: row.price,
        marketValue: row.marketValue,
      })),
    })

    const issuesAfter = await issuesAt(tx, input.clientId, input.asOf)
    const navAfter = await navAt(tx, input.clientId, input.asOf)
    const completeness = await completenessAt(tx, input.clientId, input.asOf)

    // Differences against the baseline snapshot.
    const byInstrument = new Map(baseline.map((p) => [p.instrumentId, p]))
    const added: SnapshotLine[] = []
    const changed: SnapshotLine[] = []
    let unchanged = 0
    for (const { row, instrumentId, name } of matched) {
      const after = { quantity: row.quantity, price: row.price, marketValue: row.marketValue }
      const old = byInstrument.get(instrumentId)
      byInstrument.delete(instrumentId)
      if (!old) {
        added.push({ instrument: name, isin: row.isin, before: null, after })
        continue
      }
      const before = { quantity: Number(old.quantity), price: Number(old.price), marketValue: Number(old.marketValue) }
      if (same(before.quantity, after.quantity) && same(before.price, after.price) && same(before.marketValue, after.marketValue)) {
        unchanged++
      } else {
        changed.push({ instrument: name, isin: row.isin, before, after })
      }
    }
    const removed: SnapshotLine[] = [...byInstrument.values()].map((p) => ({
      instrument: p.instrument.name,
      isin: p.instrument.isin,
      before: { quantity: Number(p.quantity), price: Number(p.price), marketValue: Number(p.marketValue) },
      after: null,
    }))

    const beforeKeys = new Set(issuesBefore.map((i) => i.key))
    const afterKeys = new Set(issuesAfter.map((i) => i.key))
    const strip = ({ key: _key, ...line }: IssueRow): IssueLine => line

    let batchId: string | null = null
    if (input.commit) {
      batchId = (
        await tx.importBatch.create({
          data: {
            accountId: input.accountId,
            asOf: asOfDate,
            fileName: input.fileName.slice(0, 200),
            fileSha256,
            rowCount: matched.length,
            replacedCount: current.length,
            createdById: input.userId,
          },
          select: { id: true },
        })
      ).id
    }

    return {
      ...empty,
      committed: input.commit,
      batchId,
      comparedWith,
      added,
      removed,
      changed,
      unchanged,
      issues: {
        resolved: issuesBefore.filter((i) => !afterKeys.has(i.key)).map(strip),
        introduced: issuesAfter.filter((i) => !beforeKeys.has(i.key)).map(strip),
        remaining: issuesAfter.filter((i) => beforeKeys.has(i.key)).length,
      },
      nav: { before: navBefore, after: navAfter },
      completeness,
    }
  }

  try {
    return await usePrisma().$transaction(
      async (tx) => {
        const result = await run(tx)
        if (!input.commit) throw new PreviewRollback(result)
        return result
      },
      { timeout: 20_000 },
    )
  } catch (err) {
    if (err instanceof PreviewRollback) return err.result
    throw err
  }
}
