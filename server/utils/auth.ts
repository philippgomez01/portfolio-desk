import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { deleteCookie, getCookie, getHeader, setCookie, type H3Event } from 'h3'
import type { Role } from '../generated/prisma/index.js'
import { usePrisma } from './db'
import { parseEntraPrincipal } from './entra'
import { forbidden, unauthorized } from './http'

export interface SessionUser {
  id: string
  email: string
  name: string
  role: Role
}

const SESSION_HOURS = 12
const isProd = () => process.env.NODE_ENV === 'production'
export const authMode = (): 'local' | 'entra' => (process.env.AUTH_MODE === 'entra' ? 'entra' : 'local')

// The __Host- prefix makes the browser refuse the cookie unless it is Secure,
// has Path=/ and no Domain, so a sibling subdomain cannot overwrite it.
const cookieName = () => (isProd() ? '__Host-pd_session' : 'pd_session')

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export const hashPassword = (password: string) => bcrypt.hash(password, 12)

// Compared against when the email is unknown, so that response time does not
// reveal whether an account exists.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', 12)

export async function verifyPassword(password: string, hash: string | null | undefined): Promise<boolean> {
  const ok = await bcrypt.compare(password, hash ?? DUMMY_HASH)
  return ok && Boolean(hash)
}

export async function createSession(event: H3Event, userId: string): Promise<void> {
  // 256 bits from the OS CSPRNG. Only the hash is stored, so a leaked database
  // dump does not contain usable session tokens.
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000)
  await usePrisma().session.create({ data: { tokenHash: hashToken(token), userId, expiresAt } })
  setCookie(event, cookieName(), token, {
    httpOnly: true,
    secure: isProd(),
    sameSite: 'strict',
    path: '/',
    expires: expiresAt,
  })
}

export async function destroySession(event: H3Event): Promise<void> {
  const token = getCookie(event, cookieName())
  if (token) await usePrisma().session.deleteMany({ where: { tokenHash: hashToken(token) } })
  deleteCookie(event, cookieName(), { path: '/' })
}

async function resolveUser(event: H3Event): Promise<SessionUser | null> {
  const prisma = usePrisma()
  const select = { id: true, email: true, name: true, role: true } as const

  if (authMode() === 'entra') {
    const principal = parseEntraPrincipal(getHeader(event, 'x-ms-client-principal'))
    if (!principal) return null
    // Authentication is Entra's job; authorisation stays here. A valid tenant
    // account without a row in app_user gets nothing.
    return prisma.user.findUnique({ where: { email: principal.email }, select })
  }

  const token = getCookie(event, cookieName())
  if (!token) return null
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, expiresAt: true, user: { select } },
  })
  if (!session) return null
  if (session.expiresAt <= new Date()) {
    await prisma.session.deleteMany({ where: { id: session.id } })
    return null
  }
  return session.user
}

/** Current user or null. Resolved once per request. */
export async function getSessionUser(event: H3Event): Promise<SessionUser | null> {
  if (event.context.user === undefined) event.context.user = await resolveUser(event)
  return event.context.user as SessionUser | null
}

export async function requireUser(event: H3Event): Promise<SessionUser> {
  const user = await getSessionUser(event)
  if (!user) throw unauthorized()
  return user
}

export async function requireRole(event: H3Event, ...roles: Role[]): Promise<SessionUser> {
  const user = await requireUser(event)
  if (!roles.includes(user.role)) throw forbidden()
  return user
}
