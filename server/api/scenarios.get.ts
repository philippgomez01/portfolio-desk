import { defineEventHandler } from 'h3'
import { requireUser } from '../utils/auth'
import { listScenarios } from '../utils/queries'

export default defineEventHandler(async (event) => {
  await requireUser(event)
  return { scenarios: await listScenarios() }
})
