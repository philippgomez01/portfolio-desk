import { defineEventHandler } from 'h3'
import { clientScope } from '../utils/access'
import { requireUser } from '../utils/auth'
import { getIssues } from '../utils/queries'

/** Data-quality findings across every client the user may see. */
export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  return { issues: await getIssues(await clientScope(user)) }
})
