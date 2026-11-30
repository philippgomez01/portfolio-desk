import type { H3Event } from 'h3'
import type { SessionUser } from './auth'
import { audit } from './audit'
import { usePrisma } from './db'
import { forbidden, notFound } from './http'

/**
 * The single authorisation rule for client data.
 *   ADMIN, AUDITOR: every client.
 *   ADVISOR:        only clients assigned through user_client.
 */
export function canAccessClient(
  user: Pick<SessionUser, 'role'>,
  assignedClientIds: readonly string[],
  clientId: string,
): boolean {
  if (user.role === 'ADMIN' || user.role === 'AUDITOR') return true
  return assignedClientIds.includes(clientId)
}

/** Auditors read; they never create or change anything. */
export const canWrite = (user: Pick<SessionUser, 'role'>): boolean => user.role !== 'AUDITOR'

async function assignedClientIds(userId: string): Promise<string[]> {
  const rows = await usePrisma().userClient.findMany({ where: { userId }, select: { clientId: true } })
  return rows.map((r) => r.clientId)
}

/** Client ids the user may see, or null for "no restriction". */
export async function clientScope(user: SessionUser): Promise<string[] | null> {
  if (user.role === 'ADMIN' || user.role === 'AUDITOR') return null
  return assignedClientIds(user.id)
}

/**
 * Throws unless the user may see the client. Unknown and forbidden clients
 * both answer 404, so the API does not confirm which client ids exist.
 */
export async function assertClientAccess(event: H3Event, user: SessionUser, clientId: string): Promise<void> {
  const assigned = user.role === 'ADVISOR' ? await assignedClientIds(user.id) : []
  if (canAccessClient(user, assigned, clientId)) {
    const exists = await usePrisma().client.count({ where: { id: clientId } })
    if (exists) return
    throw notFound()
  }
  await audit(event, user, 'access.denied', 'client', clientId)
  throw notFound()
}

export function assertCanWrite(user: SessionUser): void {
  if (!canWrite(user)) throw forbidden()
}
