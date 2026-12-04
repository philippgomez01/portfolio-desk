import { createError, defineEventHandler, getRouterParam, setResponseHeader } from 'h3'
import { assertClientAccess } from '../../../utils/access'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { usePrisma } from '../../../utils/db'
import { notFound } from '../../../utils/http'
import type { ReportFacts } from '../../../utils/report/facts'
import { renderReportPdf } from '../../../utils/report/pdf'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = getRouterParam(event, 'id')!
  const report = await usePrisma().report.findUnique({
    where: { id },
    include: {
      client: { select: { code: true, name: true } },
      createdBy: { select: { name: true } },
      reviewedBy: { select: { name: true } },
    },
  })
  if (!report) throw notFound()
  await assertClientAccess(event, user, report.clientId)

  // A text with figures that are not in the data is never printed, not even as a draft.
  if (!report.guardPassed) {
    throw createError({ statusCode: 409, statusMessage: 'Conflict', message: 'This report failed the number check.' })
  }

  const pdf = await renderReportPdf({
    clientCode: report.client.code,
    clientName: report.client.name,
    facts: report.facts as unknown as ReportFacts,
    narrative: report.narrative,
    generator: report.generator,
    createdBy: report.createdBy.name,
    createdAt: report.createdAt,
    status: report.status,
    reviewedBy: report.reviewedBy?.name ?? null,
    reviewedAt: report.reviewedAt,
  })

  await audit(event, user, 'report.exported', 'report', id, { clientId: report.clientId, status: report.status })
  const period = report.period.toISOString().slice(0, 10)
  setResponseHeader(event, 'Content-Type', 'application/pdf')
  setResponseHeader(
    event,
    'Content-Disposition',
    `attachment; filename="report-${report.client.code}-${period}${report.status === 'APPROVED' ? '' : '-draft'}.pdf"`,
  )
  return Buffer.from(pdf)
})
