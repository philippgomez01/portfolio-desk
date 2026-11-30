import { describe, expect, it } from 'vitest'
import { canAccessClient, canWrite } from '../../server/utils/access'
import { matchIntent } from '../../server/utils/ai/ask'
import { parseEntraPrincipal } from '../../server/utils/entra'
import { assembleFacts } from '../../server/utils/report/facts'

describe('client access rule', () => {
  it('lets an advisor see assigned clients only', () => {
    expect(canAccessClient({ role: 'ADVISOR' }, ['a', 'b'], 'a')).toBe(true)
    expect(canAccessClient({ role: 'ADVISOR' }, ['a', 'b'], 'c')).toBe(false)
    expect(canAccessClient({ role: 'ADVISOR' }, [], 'a')).toBe(false)
  })

  it('lets admins and auditors see every client', () => {
    expect(canAccessClient({ role: 'ADMIN' }, [], 'c')).toBe(true)
    expect(canAccessClient({ role: 'AUDITOR' }, [], 'c')).toBe(true)
  })

  it('keeps auditors read-only', () => {
    expect(canWrite({ role: 'AUDITOR' })).toBe(false)
    expect(canWrite({ role: 'ADVISOR' })).toBe(true)
    expect(canWrite({ role: 'ADMIN' })).toBe(true)
  })
})

describe('Entra principal header', () => {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64')

  it('reads email and name from the claims', () => {
    const header = encode({
      claims: [
        { typ: 'name', val: 'Robin Advisor' },
        { typ: 'preferred_username', val: 'Robin.Advisor@Example.com' },
      ],
    })
    expect(parseEntraPrincipal(header)).toEqual({ email: 'robin.advisor@example.com', name: 'Robin Advisor' })
  })

  it('falls back to the legacy email claim', () => {
    const header = encode({
      claims: [{ typ: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress', val: 'a@example.com' }],
    })
    expect(parseEntraPrincipal(header)?.email).toBe('a@example.com')
  })

  it.each([
    ['missing header', undefined],
    ['empty header', ''],
    ['not base64 JSON', '%%%not-json%%%'],
    ['no claims array', encode({ foo: 'bar' })],
    ['no usable email claim', encode({ claims: [{ typ: 'name', val: 'Someone' }] })],
    ['email without @', encode({ claims: [{ typ: 'email', val: 'not-an-email' }] })],
    ['non-string claim value', encode({ claims: [{ typ: 'email', val: { $ne: null } }] })],
  ])('rejects %s', (_label, header) => {
    expect(parseEntraPrincipal(header)).toBeNull()
  })
})

describe('built-in question routing', () => {
  it.each([
    ['What is the currency exposure?', 'currency'],
    ['How much USD do we hold?', 'currency'],
    ['Which banks hold the assets?', 'custodian'],
    ['How did the portfolio perform this year?', 'performance'],
    ['What are the largest positions?', 'positions'],
    ['Show the asset allocation', 'asset_class'],
    ['Are there data quality issues?', 'quality'],
    ['Is the USD figure reliable?', 'quality'],
    ['Tell me a joke', 'unknown'],
  ])('%s -> %s', (question, intent) => {
    expect(matchIntent(question)).toBe(intent)
  })
})

describe('report facts', () => {
  const performance = [
    { asOf: '2026-09-30', navChf: 1000.4, netFlowChf: 0, periodReturn: null, ytdReturn: null, cumulativeReturn: null, unvaluedCount: 0 },
    { asOf: '2026-10-31', navChf: 1100.6, netFlowChf: 50.2, periodReturn: 0.048878, ytdReturn: 0.048878, cumulativeReturn: 0.048878, unvaluedCount: 1 },
  ]
  const base = {
    clientCode: 'FAM-009',
    period: '2026-10-31',
    performance,
    allocation: [
      { dimension: 'currency' as const, bucket: 'CHF', valueChf: 660.36, weight: 0.6 },
      { dimension: 'currency' as const, bucket: 'USD', valueChf: 440.24, weight: 0.4 },
    ],
    positions: [
      { instrument: 'A', isin: null, assetClass: 'EQUITY', currency: 'CHF', custodian: 'X', account: 'Y', quantity: 1, price: 1, marketValueLocal: 660.36, marketValueChf: 660.36, weight: 0.6 },
      { instrument: 'B', isin: null, assetClass: 'EQUITY', currency: 'JPY', custodian: 'X', account: 'Y', quantity: 1, price: 1, marketValueLocal: 5, marketValueChf: null, weight: null },
    ],
    issues: [
      { clientId: 'c', clientCode: 'FAM-009', asOf: '2026-10-31', checkCode: 'MISSING_FX_RATE', severity: 'ERROR' as const, instrument: 'B', custodian: 'X', detail: 'd' },
      { clientId: 'c', clientCode: 'FAM-009', asOf: '2026-10-31', checkCode: 'PRICE_UNCHANGED', severity: 'INFO' as const, instrument: 'A', custodian: 'X', detail: 'd' },
    ],
  }

  it('rounds once: money to whole CHF, returns to two-decimal percent', () => {
    const facts = assembleFacts(base)
    expect(facts.navChf).toBe(1101)
    expect(facts.previousNavChf).toBe(1000)
    expect(facts.netFlowChf).toBe(50)
    expect(facts.periodReturnPct).toBe(4.89)
    expect(facts.allocation.currency).toEqual([
      { bucket: 'CHF', valueChf: 660, weightPct: 60 },
      { bucket: 'USD', valueChf: 440, weightPct: 40 },
    ])
  })

  it('leaves unvalued positions out of the top list and reports them as a finding', () => {
    const facts = assembleFacts(base)
    expect(facts.topPositions.map((p) => p.instrument)).toEqual(['A'])
    expect(facts.dataQuality.unvaluedPositions).toBe(1)
  })

  it('counts errors and warnings but not informational findings', () => {
    const facts = assembleFacts(base)
    expect(facts.dataQuality.errors).toBe(1)
    expect(facts.dataQuality.warnings).toBe(0)
    expect(facts.dataQuality.items).toHaveLength(1)
  })

  it('refuses a period without a snapshot', () => {
    expect(() => assembleFacts({ ...base, period: '2026-11-30' })).toThrow(/No snapshot/)
  })
})
