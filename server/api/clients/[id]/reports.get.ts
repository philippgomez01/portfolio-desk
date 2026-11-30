import { defineEventHandler, getRouterParam } from 'h3'
import { assertClientAccess } from '../../../utils/access'
import { requireUser } from '../../../utils/auth'
import { usePrisma } from '../../../utils/db'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const clientId = getRouterParam(event, 'id')!
  await assertClientAccess(event, user, clientId)

  const reports = await usePrisma().report.findMany({
    where: { clientId },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      id: true,
      period: true,
      narrative: true,
      generator: true,
      guardPassed: true,
      guardNotes: true,
      createdAt: true,
      createdBy: { select: { name: true } },
    },
  })
  return {
    reports: reports.map((r) => ({ ...r, period: r.period.toISOString().slice(0, 10), createdBy: r.createdBy.name })),
  }
})
