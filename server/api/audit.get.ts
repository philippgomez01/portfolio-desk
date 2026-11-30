import { defineEventHandler } from 'h3'
import { requireRole } from '../utils/auth'
import { usePrisma } from '../utils/db'

export default defineEventHandler(async (event) => {
  await requireRole(event, 'ADMIN', 'AUDITOR')
  const rows = await usePrisma().auditLog.findMany({ orderBy: { id: 'desc' }, take: 200 })
  return {
    // BigInt ids are not JSON-serialisable.
    entries: rows.map((r) => ({ ...r, id: r.id.toString() })),
  }
})
