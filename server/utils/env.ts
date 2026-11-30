import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Minimal .env loader for scripts that run outside Nuxt (seed, tests).
 * Existing environment variables always win.
 */
export function loadDotEnv(file = resolve(process.cwd(), '.env')): void {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return
  }
  for (const line of text.split('\n')) {
    const eq = line.indexOf('=')
    if (eq < 1 || line.trimStart().startsWith('#')) continue
    const key = line.slice(0, eq).trim()
    if (key && !(key in process.env)) {
      process.env[key] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '')
    }
  }
}
