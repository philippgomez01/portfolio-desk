import { defineEventHandler, getRouterParam } from 'h3'
import { z } from 'zod'
import { assertClientAccess } from '../../../utils/access'
import { audit } from '../../../utils/audit'
import { requireUser } from '../../../utils/auth'
import { usePrisma } from '../../../utils/db'
import { badRequest, rateLimit, validateBody } from '../../../utils/http'
import { getSnapshotDates, listScenarios, stressPositions, stressSummary, type Shock } from '../../../utils/queries'
import { assembleStressFacts, explainStress } from '../../../utils/stress/explain'

const ASSET_CLASSES = ['CASH', 'EQUITY', 'BOND', 'FUND', 'REAL_ESTATE', 'PRIVATE_EQUITY'] as const

const ShockInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ASSET_CLASS'), key: z.enum(ASSET_CLASSES), shock: z.number().gt(-0.95).lte(1) }),
  z.object({ kind: z.literal('CURRENCY'), key: z.string().regex(/^[A-Z]{3}$/).refine((c) => c !== 'CHF'), shock: z.number().gt(-0.95).lte(1) }),
])

// Either a stored scenario by code, or custom shocks. Never both.
const Body = z.union([
  z.object({ asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), scenario: z.string().max(40) }).strict(),
  z.object({ asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), shocks: z.array(ShockInput).min(1).max(20) }).strict(),
])

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const clientId = getRouterParam(event, 'id')!
  await assertClientAccess(event, user, clientId)
  rateLimit(event, 'stress', 30, 60_000)

  const body = await validateBody(event, Body)
  if (!(await getSnapshotDates(clientId)).includes(body.asOf)) {
    throw badRequest('asOf must be one of the available valuation dates')
  }

  let name: string
  let shocks: Shock[]
  if ('scenario' in body) {
    const scenario = (await listScenarios()).find((s) => s.code === body.scenario)
    if (!scenario) throw badRequest('unknown scenario')
    name = scenario.name
    shocks = scenario.shocks
  } else {
    const keys = body.shocks.map((s) => `${s.kind}:${s.key}`)
    if (new Set(keys).size !== keys.length) throw badRequest('each asset class or currency may appear once')
    name = 'Custom scenario'
    shocks = body.shocks
  }

  const client = await usePrisma().client.findUniqueOrThrow({ where: { id: clientId }, select: { code: true } })
  const [buckets, positions] = await Promise.all([
    stressSummary(clientId, body.asOf, shocks),
    stressPositions(clientId, body.asOf, shocks),
  ])
  const facts = assembleStressFacts({ clientCode: client.code, asOf: body.asOf, scenario: name, shocks, buckets, positions })
  const explanation = await explainStress(facts)

  await audit(event, user, 'stress.run', 'client', clientId, {
    asOf: body.asOf,
    scenario: 'scenario' in body ? body.scenario : 'custom',
    generator: explanation.generator,
  })
  return { scenario: name, shocks, buckets, positions, explanation }
})
