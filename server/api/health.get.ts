import { createError, defineEventHandler } from 'h3'
import { usePrisma } from '../utils/db'

/** Liveness and database reachability for the container platform. No data, no auth. */
export default defineEventHandler(async () => {
  try {
    await usePrisma().$queryRaw`SELECT 1`
    return { status: 'ok' }
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'Database unavailable' })
  }
})
