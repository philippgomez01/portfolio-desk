import { defineEventHandler, getRouterParam } from 'h3'
import { z } from 'zod'
import { assertCanWrite, assertClientAccess } from '../../../utils/access'
import { generateNarrative } from '../../../utils/ai/narrative'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { usePrisma } from '../../../utils/db'
import { badRequest, rateLimit, validateBody } from '../../../utils/http'
import { getSnapshotDates } from '../../../utils/queries'
import { loadReportFacts } from '../../../utils/report/facts'
import { checkNarrative } from '../../../utils/report/guard'
import { renderTemplateNarrative } from '../../../utils/report/template'

const Body = z.object({ period: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  assertCanWrite(user)
  const clientId = getRouterParam(event, 'id')!
  await assertClientAccess(event, user, clientId)
  rateLimit(event, 'report', 10, 60_000)

  const { period } = await validateBody(event, Body)
  if (!(await getSnapshotDates(clientId)).includes(period)) {
    throw badRequest('period must be one of the available valuation dates')
  }

  // 1. Figures come from SQL only.
  const facts = await loadReportFacts(clientId, period)

  // 2. Wording comes from the model when available, otherwise from the template.
  //    A provider outage must not block month-end, so failures fall back too.
  let narrative: string
  let generator: string
  try {
    const written = await generateNarrative(facts)
    narrative = written?.text ?? renderTemplateNarrative(facts)
    generator = written?.model ?? 'template'
  } catch (err) {
    console.error('[report] narrative generation failed, using template:', err)
    narrative = renderTemplateNarrative(facts)
    generator = 'template'
  }

  // 3. The wording is checked against the figures before anyone reads it.
  const guard = checkNarrative(narrative, facts)

  const report = await usePrisma().report.create({
    data: {
      clientId,
      period: new Date(`${period}T00:00:00Z`),
      facts: facts as object,
      narrative,
      generator,
      guardPassed: guard.passed,
      guardNotes: guard.passed
        ? undefined
        : { unknownNumbers: guard.unknownNumbers, missingQualityNote: guard.missingQualityNote },
      createdById: user.id,
    },
    select: { id: true },
  })

  await audit(event, user, 'report.generated', 'report', report.id, {
    clientId,
    period,
    generator,
    guardPassed: guard.passed,
  })
  return { id: report.id }
})
