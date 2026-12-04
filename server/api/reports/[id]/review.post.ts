import { createError, defineEventHandler, getRouterParam } from 'h3'
import { z } from 'zod'
import { assertCanWrite, assertClientAccess } from '../../../utils/access'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { usePrisma } from '../../../utils/db'
import { notFound, validateBody } from '../../../utils/http'

const Body = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('APPROVED'), note: z.string().trim().max(500).optional() }).strict(),
  z.object({ decision: z.literal('REJECTED'), note: z.string().trim().min(3).max(500) }).strict(),
])

const conflict = (message: string) => createError({ statusCode: 409, statusMessage: 'Conflict', message })

/**
 * Four-eyes review. The same rules are enforced again by constraints and a
 * trigger on the report table; this handler only turns them into readable
 * errors before the database would refuse.
 */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  assertCanWrite(user)
  const id = getRouterParam(event, 'id')!
  const report = await usePrisma().report.findUnique({
    where: { id },
    select: { id: true, clientId: true, createdById: true, status: true, guardPassed: true },
  })
  if (!report) throw notFound()
  await assertClientAccess(event, user, report.clientId)

  const body = await validateBody(event, Body)
  if (report.createdById === user.id) throw conflict('A report cannot be reviewed by the person who generated it.')
  if (report.status !== 'DRAFT') throw conflict('This report has already been reviewed.')
  if (body.decision === 'APPROVED' && !report.guardPassed) {
    throw conflict('A report that failed the number check cannot be approved.')
  }

  // Conditional update: two reviewers at the same moment cannot both decide.
  const updated = await usePrisma().report.updateMany({
    where: { id, status: 'DRAFT' },
    data: { status: body.decision, reviewedById: user.id, reviewedAt: new Date(), reviewNote: body.note || null },
  })
  if (updated.count !== 1) throw conflict('This report has already been reviewed.')

  await audit(event, user, `report.${body.decision.toLowerCase()}`, 'report', id, { clientId: report.clientId })
  return { id, status: body.decision }
})
