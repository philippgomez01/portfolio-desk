import { defineEventHandler, getQuery, getRouterParam } from 'h3'
import { assertClientAccess } from '../../../utils/access'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { badRequest } from '../../../utils/http'
import { getContributions, getRiskSeries, getRiskSummary, getSnapshotDates } from '../../../utils/queries'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const clientId = getRouterParam(event, 'id')!
  await assertClientAccess(event, user, clientId)

  const dates = await getSnapshotDates(clientId)
  if (!dates.length) return { asOf: null, summary: null, series: [], contributions: [] }

  const requested = getQuery(event).asOf
  if (requested !== undefined && (typeof requested !== 'string' || !dates.includes(requested))) {
    throw badRequest('asOf must be one of the available valuation dates')
  }
  const asOf = (requested as string | undefined) ?? dates[0]!

  const [summary, series, contributions] = await Promise.all([
    getRiskSummary(clientId),
    getRiskSeries(clientId),
    getContributions(clientId, asOf),
  ])

  await audit(event, user, 'risk.viewed', 'client', clientId, { asOf })
  return { asOf, summary, series, contributions }
})
