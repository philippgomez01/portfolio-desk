import { defineEventHandler } from 'h3'
import { z } from 'zod'
import { audit } from '../../utils/audit'
import { authMode, createSession, verifyPassword } from '../../utils/auth'
import { usePrisma } from '../../utils/db'
import { notFound, rateLimit, unauthorized, validateBody } from '../../utils/http'

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(320),
  password: z.string().min(1).max(200),
})

export default defineEventHandler(async (event) => {
  // In Entra mode there is no password login at all.
  if (authMode() !== 'local') throw notFound()
  rateLimit(event, 'login', 10, 60_000)

  const { email, password } = await validateBody(event, Body)
  const user = await usePrisma().user.findUnique({ where: { email } })

  // Same work and same answer whether the account exists or not.
  if (!(await verifyPassword(password, user?.passwordHash)) || !user) {
    await audit(event, null, 'login.failed', 'user', undefined, { email })
    throw unauthorized()
  }

  await createSession(event, user.id)
  await audit(event, user, 'login.succeeded')
  return { user: { id: user.id, email: user.email, name: user.name, role: user.role } }
})
