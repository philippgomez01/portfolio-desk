import { defineEventHandler, getQuery, getRouterParam } from 'h3'
import { assertClientAccess } from '../../../utils/access'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { usePrisma } from '../../../utils/db'
import { badRequest, notFound } from '../../../utils/http'
import {
  getAllocation,
  getCompleteness,
  getIssues,
  getPerformance,
  getPositions,
  getSnapshotDates,
} from '../../../utils/queries'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const clientId = getRouterParam(event, 'id')!
  await assertClientAccess(event, user, clientId)

  const client = await usePrisma().client.findUnique({
    where: { id: clientId },
    select: { id: true, code: true, name: true },
  })
  if (!client) throw notFound()

  const [dates, accounts, completeness, imports] = await Promise.all([
    getSnapshotDates(clientId),
    usePrisma().account.findMany({
      where: { clientId },
      orderBy: { label: 'asc' },
      select: { id: true, label: true, custodian: { select: { name: true } } },
    }),
    getCompleteness(clientId),
    usePrisma().importBatch.findMany({
      where: { account: { clientId } },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        asOf: true,
        fileName: true,
        fileSha256: true,
        rowCount: true,
        replacedCount: true,
        createdAt: true,
        createdBy: { select: { name: true } },
        account: { select: { label: true, custodian: { select: { name: true } } } },
      },
    }),
  ])
  const extra = {
    accounts: accounts.map((a) => ({ id: a.id, label: a.label, custodian: a.custodian.name })),
    completeness,
    imports: imports.map((b) => ({
      id: b.id,
      asOf: b.asOf.toISOString().slice(0, 10),
      fileName: b.fileName,
      fileSha256: b.fileSha256,
      rowCount: b.rowCount,
      replacedCount: b.replacedCount,
      createdAt: b.createdAt.toISOString(),
      createdBy: b.createdBy.name,
      account: `${b.account.custodian.name} · ${b.account.label}`,
    })),
  }
  if (!dates.length) {
    return { client, dates, asOf: null, performance: [], allocation: [], positions: [], issues: [], ...extra }
  }

  const requested = getQuery(event).asOf
  if (requested !== undefined && (typeof requested !== 'string' || !dates.includes(requested))) {
    throw badRequest('asOf must be one of the available valuation dates')
  }
  const asOf = (requested as string | undefined) ?? dates[0]!

  const [performance, allocation, positions, issues] = await Promise.all([
    getPerformance(clientId),
    getAllocation(clientId, asOf),
    getPositions(clientId, asOf),
    getIssues(null, { clientId, asOf }),
  ])

  await audit(event, user, 'client.viewed', 'client', clientId, { asOf })
  return { client, dates, asOf, performance, allocation, positions, issues, ...extra }
})
