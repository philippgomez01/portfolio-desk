import { defineEventHandler } from 'h3'
import { audit } from '../../utils/audit'
import { destroySession, getSessionUser } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  await destroySession(event)
  if (user) await audit(event, user, 'logout')
  return { ok: true }
})
