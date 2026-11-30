import { createError, getRequestIP, readBody, type H3Event } from 'h3'
import type { ZodType } from 'zod'

export const unauthorized = () => createError({ statusCode: 401, statusMessage: 'Unauthorized' })
export const forbidden = () => createError({ statusCode: 403, statusMessage: 'Forbidden' })
export const notFound = () => createError({ statusCode: 404, statusMessage: 'Not found' })
export const badRequest = (message: string) =>
  createError({ statusCode: 400, statusMessage: 'Bad request', message })

/** Parse and validate a JSON body. Unknown input never reaches a handler. */
export async function validateBody<T>(event: H3Event, schema: ZodType<T>): Promise<T> {
  const result = schema.safeParse(await readBody(event))
  if (!result.success) {
    throw badRequest(result.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '))
  }
  return result.data
}

// --- rate limiting ----------------------------------------------------------
// In-memory fixed window. Good for one instance; with several replicas this
// moves to Postgres or the ingress (see docs/SECURITY.md).

const windows = new Map<string, { count: number; resetAt: number }>()

export function rateLimit(event: H3Event, bucket: string, max: number, windowMs: number): void {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  const key = `${bucket}:${ip}`
  const now = Date.now()
  const entry = windows.get(key)
  if (!entry || entry.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs })
    return
  }
  entry.count += 1
  if (entry.count > max) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  }
}
