import type { H3Event } from 'h3'
import type { Prisma } from '../generated/prisma/index.js'
import type { SessionUser } from './auth'
import { usePrisma } from './db'

/**
 * Append one audit entry. The table rejects UPDATE, DELETE and TRUNCATE at
 * database level, so entries cannot be altered afterwards.
 *
 * `meta` must never contain secrets, portfolio figures or question text.
 * Record what was done and to which entity, not the data itself.
 */
export async function audit(
  _event: H3Event | null,
  user: Pick<SessionUser, 'id' | 'email'> | null,
  action: string,
  entity?: string,
  entityId?: string,
  meta?: Prisma.InputJsonObject,
): Promise<void> {
  await usePrisma().auditLog.create({
    data: {
      userId: user?.id ?? null,
      userEmail: user?.email ?? null,
      action,
      entity: entity ?? null,
      entityId: entityId ?? null,
      meta,
    },
  })
}
