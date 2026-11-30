import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/index.js'

let client: PrismaClient | null = null

/** Single shared client. Never construct PrismaClient anywhere else. */
export function usePrisma(): PrismaClient {
  if (!client) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')
    client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
      log: ['error'],
    })
  }
  return client
}
