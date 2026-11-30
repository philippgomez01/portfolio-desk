import { defineConfig } from 'prisma/config'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

// Load .env for the CLI (migrate / generate) without pulling in dotenv.
const here = dirname(fileURLToPath(import.meta.url))
try {
  for (const line of readFileSync(resolve(here, '.env'), 'utf8').split('\n')) {
    const eq = line.indexOf('=')
    if (eq < 1 || line.trimStart().startsWith('#')) continue
    const key = line.slice(0, eq).trim()
    if (key && !(key in process.env)) {
      process.env[key] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '')
    }
  }
} catch {
  // No .env file: rely on the real environment (CI, containers).
}

export default defineConfig({
  schema: './prisma/schema.prisma',
  migrations: { path: './prisma/migrations' },
  // `prisma generate` never connects, so a placeholder keeps installs working
  // in environments that have no database yet (CI install step, image build).
  datasource: {
    url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/portfolio_desk_dev',
  },
})
