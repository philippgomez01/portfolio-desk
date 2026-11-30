import { defineEventHandler } from 'h3'
import { clientScope } from '../../utils/access'
import { requireUser } from '../../utils/auth'
import { listClientOverview } from '../../utils/queries'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return { clients: await listClientOverview(await clientScope(user)) }
})
