import { defineEventHandler, getQuery, getRouterParam } from 'h3'
import { assertClientAccess } from '../../../utils/access'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { usePrisma } from '../../../utils/db'
import { badRequest, notFound } from '../../../utils/http'
import { getAllocation, getIssues, getPerformance, getPositions, getSnapshotDates } from '../../../utils/queries'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const clientId = getRouterParam(event, 'id')!
  await assertClientAccess(event, user, clientId)

  const client = await usePrisma().client.findUnique({
    where: { id: clientId },
    select: { id: true, code: true, name: true },
  })
  if (!client) throw notFound()

  const dates = await getSnapshotDates(clientId)
  if (!dates.length) return { client, dates, asOf: null, performance: [], allocation: [], positions: [], issues: [] }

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
  return { client, dates, asOf, performance, allocation, positions, issues }
})
