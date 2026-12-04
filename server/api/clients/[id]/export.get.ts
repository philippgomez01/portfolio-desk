import { defineEventHandler, getQuery, getRouterParam, setResponseHeader } from 'h3'
import { assertClientAccess } from '../../../utils/access'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { CUSTODY_COLUMNS, csvField } from '../../../utils/custody/csv'
import { usePrisma } from '../../../utils/db'
import { badRequest } from '../../../utils/http'

/** One account's snapshot as a custody file, in the format the import reads. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const clientId = getRouterParam(event, 'id')!
  await assertClientAccess(event, user, clientId)

  const { accountId, asOf } = getQuery(event)
  if (typeof accountId !== 'string' || typeof asOf !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
    throw badRequest('accountId and asOf are required')
  }
  const account = await usePrisma().account.findFirst({
    where: { id: accountId, clientId },
    select: { label: true, custodian: { select: { name: true } } },
  })
  if (!account) throw badRequest('account does not belong to this client')

  const positions = await usePrisma().position.findMany({
    where: { accountId, asOf: new Date(`${asOf}T00:00:00Z`) },
    include: { instrument: { select: { isin: true, name: true, currency: true } } },
    orderBy: { instrument: { name: 'asc' } },
  })

  const lines = [CUSTODY_COLUMNS.join(',')]
  for (const p of positions) {
    lines.push(
      [
        p.instrument.isin ?? '',
        csvField(p.instrument.name),
        p.instrument.currency.trim(),
        p.quantity.toString(),
        p.price.toString(),
        p.marketValue.toString(),
      ].join(','),
    )
  }

  await audit(event, user, 'custody.exported', 'account', accountId, { clientId, asOf })
  const slug = `${account.custodian.name}-${account.label}`.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  setResponseHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
  setResponseHeader(event, 'Content-Disposition', `attachment; filename="${slug}-${asOf}.csv"`)
  return lines.join('\n') + '\n'
})
