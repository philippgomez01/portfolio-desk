import { createError, defineEventHandler, getRouterParam } from 'h3'
import { z } from 'zod'
import { assertClientAccess } from '../../../utils/access'
import { answerQuestion } from '../../../utils/ai/ask'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { usePrisma } from '../../../utils/db'
import { badRequest, rateLimit, validateBody } from '../../../utils/http'
import { getSnapshotDates } from '../../../utils/queries'

const Body = z.object({ question: z.string().trim().min(3).max(500) })

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const clientId = getRouterParam(event, 'id')!
  await assertClientAccess(event, user, clientId)
  rateLimit(event, 'ask', 20, 60_000)

  const { question } = await validateBody(event, Body)
  const [client, dates] = await Promise.all([
    usePrisma().client.findUniqueOrThrow({ where: { id: clientId }, select: { code: true } }),
    getSnapshotDates(clientId),
  ])
  if (!dates.length) throw badRequest('No valuation data for this client')

  let result
  try {
    result = await answerQuestion(question, { clientId, clientCode: client.code, asOf: dates[0]! })
  } catch (err) {
    console.error('[ask] failed:', err)
    throw createError({ statusCode: 502, statusMessage: 'The assistant is unavailable' })
  }

  // The audit entry records that a question was asked and which queries ran,
  // not the question text or the answer.
  await audit(event, user, 'question.asked', 'client', clientId, { mode: result.mode, queries: result.queries })
  return { ...result, asOf: dates[0] }
})
