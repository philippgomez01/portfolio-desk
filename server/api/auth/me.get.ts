import { defineEventHandler } from 'h3'
import { getSessionUser } from '../../utils/auth'

/** Current user, or `{ user: null }`. Never an error, so the client can call it on every load. */
export default defineEventHandler(async (event) => {
  return { user: await getSessionUser(event) }
})
