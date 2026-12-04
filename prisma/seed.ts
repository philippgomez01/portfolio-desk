/**
 * Demo data. Everything here is fictional: families, banks, instruments,
 * identifiers and prices. The generator is seeded, so every run produces the
 * same numbers and the documentation can refer to them.
 *
 * A few defects are planted on purpose so that the data-quality view has
 * something to find (see "Planted defects" below).
 */
import bcrypt from 'bcryptjs'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient, type AssetClass, type Role } from '../server/generated/prisma/index.js'
import { loadDotEnv } from '../server/utils/env'

loadDotEnv()

if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to seed demo data with NODE_ENV=production.')
}
const password = process.env.SEED_PASSWORD
if (!password) throw new Error('SEED_PASSWORD is not set (see .env.example).')

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
})

// --- deterministic randomness ----------------------------------------------

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(20261031)
/** Roughly normal, mean 0, standard deviation 1. */
const gauss = () => (rand() + rand() + rand() + rand() - 2) * Math.sqrt(3)

// --- calendar: 13 month-ends, Oct 2025 to Oct 2026 --------------------------

const monthEnds: Date[] = []
for (let i = 0; i < 13; i++) {
  monthEnds.push(new Date(Date.UTC(2025, 10 + i, 0)))
}
const iso = (d: Date) => d.toISOString().slice(0, 10)
const last = monthEnds.length - 1

// --- reference data ---------------------------------------------------------

const custodians = [
  { key: 'alpine', name: 'Alpine Private Bank', country: 'CH' },
  { key: 'lakeside', name: 'Lakeside Cantonal Bank', country: 'CH' },
  { key: 'rocher', name: 'Banque du Rocher', country: 'LU' },
  { key: 'harbour', name: 'Harbour Trust', country: 'SG' },
] as const

type Path = 'cash' | 'listed' | 'quarterly' | 'annual'
interface InstrumentSpec {
  key: string
  isin: string | null
  name: string
  assetClass: AssetClass
  currency: string
  start: number
  drift: number
  vol: number
  path: Path
}

const instruments: InstrumentSpec[] = [
  { key: 'CASH_CHF', isin: null, name: 'Cash CHF', assetClass: 'CASH', currency: 'CHF', start: 1, drift: 0, vol: 0, path: 'cash' },
  { key: 'CASH_USD', isin: null, name: 'Cash USD', assetClass: 'CASH', currency: 'USD', start: 1, drift: 0, vol: 0, path: 'cash' },
  { key: 'CASH_EUR', isin: null, name: 'Cash EUR', assetClass: 'CASH', currency: 'EUR', start: 1, drift: 0, vol: 0, path: 'cash' },
  { key: 'EQ_CH', isin: 'ZZ0000000011', name: 'Helvetia Industrials AG', assetClass: 'EQUITY', currency: 'CHF', start: 84, drift: 0.006, vol: 0.035, path: 'listed' },
  { key: 'EQ_US', isin: 'ZZ0000000029', name: 'Northfield Technologies Inc', assetClass: 'EQUITY', currency: 'USD', start: 212, drift: 0.012, vol: 0.06, path: 'listed' },
  { key: 'EQ_EU', isin: 'ZZ0000000037', name: 'Rheinland Pharma SE', assetClass: 'EQUITY', currency: 'EUR', start: 57, drift: 0.004, vol: 0.04, path: 'listed' },
  { key: 'EQ_UK', isin: 'ZZ0000000045', name: 'Albion Utilities plc', assetClass: 'EQUITY', currency: 'GBP', start: 9.4, drift: 0.003, vol: 0.03, path: 'listed' },
  { key: 'EQ_JP', isin: 'ZZ0000000052', name: 'Kansai Robotics KK', assetClass: 'EQUITY', currency: 'JPY', start: 3100, drift: 0.008, vol: 0.05, path: 'listed' },
  { key: 'FD_GLOB', isin: 'ZZ0000000060', name: 'Global Equity Index Fund', assetClass: 'FUND', currency: 'USD', start: 148, drift: 0.008, vol: 0.035, path: 'listed' },
  { key: 'FD_EM', isin: 'ZZ0000000078', name: 'Emerging Markets Bond Fund', assetClass: 'FUND', currency: 'USD', start: 96, drift: 0.004, vol: 0.02, path: 'listed' },
  { key: 'BD_CH', isin: 'ZZ0000000086', name: 'Swiss Confederation 1.25% 2034', assetClass: 'BOND', currency: 'CHF', start: 101.2, drift: 0.001, vol: 0.006, path: 'listed' },
  { key: 'BD_EU', isin: 'ZZ0000000094', name: 'Eurozone Corporate 3.10% 2031', assetClass: 'BOND', currency: 'EUR', start: 98.5, drift: 0.0015, vol: 0.008, path: 'listed' },
  { key: 'RE_ZH', isin: null, name: 'Residential property, Zurich (direct)', assetClass: 'REAL_ESTATE', currency: 'CHF', start: 4_200_000, drift: 0.02, vol: 0, path: 'annual' },
  { key: 'PE_1', isin: null, name: 'Alpine Growth Partners III LP', assetClass: 'PRIVATE_EQUITY', currency: 'USD', start: 2_500_000, drift: 0.025, vol: 0.02, path: 'quarterly' },
]

/** One price per month-end and instrument, shared by all holders. */
function pricePath(spec: InstrumentSpec): number[] {
  const out: number[] = []
  let price = spec.start
  monthEnds.forEach((d, i) => {
    const month = d.getUTCMonth() + 1
    if (i > 0) {
      if (spec.path === 'listed') price *= 1 + spec.drift + spec.vol * gauss()
      // Private equity is revalued at quarter-end, real estate at year-end.
      if (spec.path === 'quarterly' && month % 3 === 0) price *= 1 + spec.drift + spec.vol * gauss()
      if (spec.path === 'annual' && month === 12) price *= 1 + spec.drift
    }
    out.push(spec.path === 'cash' ? 1 : Number(price.toFixed(spec.start > 1000 ? 0 : 4)))
  })
  return out
}

// --- holdings ---------------------------------------------------------------

interface Holding { instrument: string; quantity: number }
interface AccountSpec { custodian: string; label: string; holdings: Holding[] }
interface ClientSpec { code: string; name: string; accounts: AccountSpec[] }

const clients: ClientSpec[] = [
  {
    code: 'FAM-001',
    name: 'Aldermoor Family',
    accounts: [
      { custodian: 'alpine', label: 'Core mandate CHF', holdings: [
        { instrument: 'CASH_CHF', quantity: 1_200_000 },
        { instrument: 'EQ_CH', quantity: 18_000 },
        { instrument: 'BD_CH', quantity: 25_000 },
        { instrument: 'RE_ZH', quantity: 1 },
      ] },
      { custodian: 'rocher', label: 'Euro mandate', holdings: [
        { instrument: 'CASH_EUR', quantity: 400_000 },
        { instrument: 'EQ_EU', quantity: 22_000 },
        { instrument: 'BD_EU', quantity: 15_000 },
      ] },
      { custodian: 'harbour', label: 'Growth and private markets', holdings: [
        { instrument: 'CASH_USD', quantity: 650_000 },
        { instrument: 'EQ_US', quantity: 6_000 },
        { instrument: 'FD_GLOB', quantity: 12_000 },
        { instrument: 'PE_1', quantity: 1 },
      ] },
    ],
  },
  {
    code: 'FAM-002',
    name: 'Brightwater Family',
    accounts: [
      { custodian: 'lakeside', label: 'Conservative mandate', holdings: [
        { instrument: 'CASH_CHF', quantity: 800_000 },
        { instrument: 'EQ_CH', quantity: 9_000 },
        { instrument: 'BD_CH', quantity: 40_000 },
      ] },
      { custodian: 'alpine', label: 'International funds', holdings: [
        { instrument: 'CASH_USD', quantity: 300_000 },
        { instrument: 'FD_GLOB', quantity: 20_000 },
        { instrument: 'FD_EM', quantity: 15_000 },
        { instrument: 'EQ_UK', quantity: 120_000 },
      ] },
    ],
  },
  {
    code: 'FAM-003',
    name: 'Castellan Family',
    accounts: [
      { custodian: 'alpine', label: 'Equity mandate', holdings: [
        { instrument: 'CASH_CHF', quantity: 2_500_000 },
        { instrument: 'EQ_CH', quantity: 30_000 },
        { instrument: 'EQ_US', quantity: 4_000 },
        { instrument: 'EQ_JP', quantity: 5_000 },
      ] },
      { custodian: 'rocher', label: 'Euro income', holdings: [
        { instrument: 'CASH_EUR', quantity: 900_000 },
        { instrument: 'BD_EU', quantity: 30_000 },
        { instrument: 'EQ_EU', quantity: 10_000 },
      ] },
    ],
  },
]

/** External flows. They move the matching cash balance from that month on. */
const flows = [
  { client: 'FAM-001', custodian: 'alpine', cash: 'CASH_CHF', date: '2026-03-12', amount: 500_000 },
  { client: 'FAM-001', custodian: 'harbour', cash: 'CASH_USD', date: '2026-07-20', amount: -200_000 },
  { client: 'FAM-002', custodian: 'lakeside', cash: 'CASH_CHF', date: '2026-01-15', amount: 250_000 },
  { client: 'FAM-003', custodian: 'rocher', cash: 'CASH_EUR', date: '2026-05-08', amount: -150_000 },
]

/**
 * Reference indices, hedged to CHF: a mix of the equity and bond markets the
 * instruments above trade in, plus a little noise of their own. The noise has
 * its own generator, so adding the indices does not change any portfolio
 * figure above.
 */
const benchmarks = [
  { code: 'CONS_CHF', name: 'Conservative CHF index, hedged (25% equities)', equity: 0.25, clients: ['FAM-002'] },
  { code: 'BAL_CHF', name: 'Balanced CHF index, hedged (50% equities)', equity: 0.5, clients: ['FAM-001'] },
  { code: 'GROWTH_CHF', name: 'Growth CHF index, hedged (75% equities)', equity: 0.75, clients: ['FAM-003'] },
]
const EQUITY_MARKET = ['EQ_CH', 'EQ_US', 'EQ_EU', 'FD_GLOB']
const BOND_MARKET = ['BD_CH', 'BD_EU']
const benchRand = mulberry32(42)
const benchGauss = () => (benchRand() + benchRand() + benchRand() + benchRand() - 2) * Math.sqrt(3)

/** Stress scenarios. Shocks are fractions: -0.25 is minus 25%. */
const scenarios: {
  code: string
  name: string
  description: string
  shocks: { kind: 'ASSET_CLASS' | 'CURRENCY'; key: string; shock: number }[]
}[] = [
  {
    code: 'EQUITY_CRASH',
    name: 'Equity sell-off',
    description: 'Listed equities fall by a quarter; equity funds and private equity follow with a lag.',
    shocks: [
      { kind: 'ASSET_CLASS', key: 'EQUITY', shock: -0.25 },
      { kind: 'ASSET_CLASS', key: 'FUND', shock: -0.18 },
      { kind: 'ASSET_CLASS', key: 'PRIVATE_EQUITY', shock: -0.15 },
    ],
  },
  {
    code: 'RATES_UP',
    name: 'Rates up 2 points',
    description: 'Bond prices fall, property is revalued down, funds lose a little.',
    shocks: [
      { kind: 'ASSET_CLASS', key: 'BOND', shock: -0.08 },
      { kind: 'ASSET_CLASS', key: 'REAL_ESTATE', shock: -0.1 },
      { kind: 'ASSET_CLASS', key: 'FUND', shock: -0.04 },
    ],
  },
  {
    code: 'CHF_STRONG',
    name: 'Strong franc',
    description: 'Safe-haven flows: every foreign currency loses against the Swiss franc.',
    shocks: [
      { kind: 'CURRENCY', key: 'USD', shock: -0.1 },
      { kind: 'CURRENCY', key: 'EUR', shock: -0.07 },
      { kind: 'CURRENCY', key: 'GBP', shock: -0.08 },
      { kind: 'CURRENCY', key: 'JPY', shock: -0.06 },
    ],
  },
  {
    code: 'STAGFLATION',
    name: 'Stagflation',
    description: 'Equities and bonds fall together, property softens, the dollar weakens.',
    shocks: [
      { kind: 'ASSET_CLASS', key: 'EQUITY', shock: -0.15 },
      { kind: 'ASSET_CLASS', key: 'FUND', shock: -0.12 },
      { kind: 'ASSET_CLASS', key: 'BOND', shock: -0.06 },
      { kind: 'ASSET_CLASS', key: 'REAL_ESTATE', shock: -0.05 },
      { kind: 'ASSET_CLASS', key: 'PRIVATE_EQUITY', shock: -0.1 },
      { kind: 'CURRENCY', key: 'USD', shock: -0.05 },
    ],
  },
]

const users: { email: string; name: string; role: Role; clients: string[] }[] = [
  { email: 'admin@portfolio-desk.test', name: 'Alex Admin', role: 'ADMIN', clients: [] },
  { email: 'advisor.one@portfolio-desk.test', name: 'Robin Advisor', role: 'ADVISOR', clients: ['FAM-001', 'FAM-002'] },
  { email: 'advisor.two@portfolio-desk.test', name: 'Sam Advisor', role: 'ADVISOR', clients: ['FAM-003'] },
  { email: 'auditor@portfolio-desk.test', name: 'Morgan Auditor', role: 'AUDITOR', clients: [] },
]

// --- write ------------------------------------------------------------------

async function main() {
  // The audit log is append-only by design and is left alone.
  await prisma.$executeRawUnsafe(
    'TRUNCATE report, import_batch, cash_flow, "position", fx_rate, instrument, account, custodian, user_client, session, client, benchmark_level, benchmark, scenario_shock, scenario, app_user CASCADE',
  )

  for (const s of scenarios) {
    await prisma.scenario.create({
      data: { code: s.code, name: s.name, description: s.description, shocks: { create: s.shocks } },
    })
  }

  // FX: monthly rates. JPY has none at all and GBP stops two months early.
  // Planted defects 1 and 2 (MISSING_FX_RATE, STALE_FX_RATE).
  const fxStart: Record<string, number> = { USD: 0.8, EUR: 0.93, GBP: 1.07 }
  const fxRows: { currency: string; asOf: Date; rateToChf: number }[] = []
  for (const [currency, start] of Object.entries(fxStart)) {
    let rate = start
    monthEnds.forEach((asOf, i) => {
      if (i > 0) rate *= 1 + 0.012 * gauss()
      if (currency === 'GBP' && i > last - 2) return
      fxRows.push({ currency, asOf, rateToChf: Number(rate.toFixed(6)) })
    })
  }
  await prisma.fxRate.createMany({ data: fxRows })

  const custodianId: Record<string, string> = {}
  for (const c of custodians) {
    custodianId[c.key] = (await prisma.custodian.create({ data: { name: c.name, country: c.country } })).id
  }

  const instrumentId: Record<string, string> = {}
  const prices: Record<string, number[]> = {}
  for (const spec of instruments) {
    instrumentId[spec.key] = (
      await prisma.instrument.create({
        data: { isin: spec.isin, name: spec.name, assetClass: spec.assetClass, currency: spec.currency },
      })
    ).id
    prices[spec.key] = pricePath(spec)
  }
  // Planted defect 3 (PRICE_UNCHANGED): the price feed for one stock froze.
  prices.EQ_UK![last - 1] = prices.EQ_UK![last - 2]!
  prices.EQ_UK![last] = prices.EQ_UK![last - 2]!

  // Market returns, equally weighted within equities and within bonds.
  const marketReturn = (keys: string[], i: number) =>
    keys.reduce((sum, k) => sum + prices[k]![i]! / prices[k]![i - 1]! - 1, 0) / keys.length
  const benchmarkId: Record<string, string> = {}
  for (const b of benchmarks) {
    let level = 100
    const levels = monthEnds.map((asOf, i) => {
      if (i > 0) {
        const r = b.equity * marketReturn(EQUITY_MARKET, i) + (1 - b.equity) * marketReturn(BOND_MARKET, i)
        level *= 1 + r + 0.003 * benchGauss()
      }
      return { asOf, level: Number(level.toFixed(4)) }
    })
    const created = await prisma.benchmark.create({
      data: { code: b.code, name: b.name, levels: { create: levels } },
    })
    for (const code of b.clients) benchmarkId[code] = created.id
  }

  const clientId: Record<string, string> = {}
  for (const client of clients) {
    const created = await prisma.client.create({
      data: { code: client.code, name: client.name, benchmarkId: benchmarkId[client.code] ?? null },
    })
    clientId[client.code] = created.id

    for (const account of client.accounts) {
      const acc = await prisma.account.create({
        data: { clientId: created.id, custodianId: custodianId[account.custodian]!, label: account.label },
      })
      const accountFlows = flows.filter((f) => f.client === client.code && f.custodian === account.custodian)

      for (const f of accountFlows) {
        const spec = instruments.find((s) => s.key === f.cash)!
        await prisma.cashFlow.create({
          data: {
            accountId: acc.id,
            valueDate: new Date(`${f.date}T00:00:00Z`),
            currency: spec.currency,
            amount: f.amount,
            kind: f.amount > 0 ? 'DEPOSIT' : 'WITHDRAWAL',
          },
        })
      }

      const rows = []
      for (const holding of account.holdings) {
        for (let i = 0; i < monthEnds.length; i++) {
          const asOf = monthEnds[i]!
          // Planted defect 4 (POSITION_DISAPPEARED): missing from the last file.
          if (client.code === 'FAM-002' && holding.instrument === 'FD_EM' && i === last) continue

          let quantity = holding.quantity
          for (const f of accountFlows) {
            if (f.cash === holding.instrument && f.date <= iso(asOf)) quantity += f.amount
          }
          const price = prices[holding.instrument]![i]!
          let marketValue = Number((quantity * price).toFixed(2))
          // Planted defect 5 (VALUE_MISMATCH): custodian reported a wrong value.
          if (client.code === 'FAM-001' && holding.instrument === 'EQ_EU' && i === last - 1) {
            marketValue = Number((marketValue * 0.97).toFixed(2))
          }
          rows.push({ accountId: acc.id, instrumentId: instrumentId[holding.instrument]!, asOf, quantity, price, marketValue })
        }
      }
      await prisma.position.createMany({ data: rows })
    }
  }

  const passwordHash = await bcrypt.hash(password!, 12)
  for (const u of users) {
    await prisma.user.create({
      data: {
        email: u.email,
        name: u.name,
        role: u.role,
        passwordHash,
        clients: { create: u.clients.map((code) => ({ clientId: clientId[code]! })) },
      },
    })
  }

  const counts = {
    clients: await prisma.client.count(),
    positions: await prisma.position.count(),
    fxRates: await prisma.fxRate.count(),
    users: await prisma.user.count(),
  }
  console.log('Seeded', counts)
  console.log('Demo users (password = SEED_PASSWORD):', users.map((u) => `${u.email} [${u.role}]`).join(', '))
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
