import { defineEventHandler, getRouterParam } from 'h3'
import { z } from 'zod'
import { assertCanWrite, assertClientAccess } from '../../../utils/access'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { MAX_FILE_BYTES, parseCustodyFile } from '../../../utils/custody/csv'
import { loadCustodyFile } from '../../../utils/custody/load'
import { usePrisma } from '../../../utils/db'
import { badRequest, rateLimit, validateBody } from '../../../utils/http'

const isMonthEnd = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) return false
  return new Date(d.getTime() + 86_400_000).getUTCDate() === 1
}

const Body = z
  .object({
    accountId: z.string().min(1).max(40),
    asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isMonthEnd, 'must be a month-end'),
    fileName: z.string().min(1).max(200),
    content: z.string().min(1).max(MAX_FILE_BYTES),
    commit: z.boolean(),
  })
  .strict()

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  assertCanWrite(user)
  const clientId = getRouterParam(event, 'id')!
  await assertClientAccess(event, user, clientId)
  rateLimit(event, 'import', 30, 60_000)

  const body = await validateBody(event, Body)
  const account = await usePrisma().account.findFirst({ where: { id: body.accountId, clientId }, select: { id: true } })
  if (!account) throw badRequest('account does not belong to this client')
  if (body.asOf > new Date().toISOString().slice(0, 10)) throw badRequest('asOf cannot be in the future')

  const { rows, errors } = parseCustodyFile(body.content)
  if (errors.length) {
    return { committed: false, errors, asOf: body.asOf }
  }

  const result = await loadCustodyFile({
    clientId,
    accountId: body.accountId,
    asOf: body.asOf,
    fileName: body.fileName,
    content: body.content,
    rows,
    userId: user.id,
    commit: body.commit,
  })

  if (result.committed) {
    await audit(event, user, 'custody.imported', 'import_batch', result.batchId!, {
      clientId,
      accountId: body.accountId,
      asOf: body.asOf,
      rows: rows.length,
      sha256: result.fileSha256,
    })
  }
  return result
})
