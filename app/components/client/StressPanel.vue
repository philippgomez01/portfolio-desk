<script setup lang="ts">
import type { UiListTableColumn } from '~/utils/uiListTypes'

const props = defineProps<{ clientId: string; asOf: string }>()
const { num, pct, assetClass } = useFormat()

interface Shock {
  kind: 'ASSET_CLASS' | 'CURRENCY'
  key: string
  shock: number
}
interface StressResult {
  scenario: string
  shocks: Shock[]
  buckets: { dimension: string; bucket: string; valueChf: number; stressedValueChf: number; impactChf: number; impactOfNav: number | null }[]
  positions: {
    instrument: string
    assetClass: string
    currency: string
    custodian: string
    valueChf: number
    classShock: number
    fxShock: number
    stressedValueChf: number
    impactChf: number
  }[]
  explanation: { text: string; generator: string; replacedAfterCheck: boolean; unknownNumbers: string[] }
}

const { data: scenarioData } = useFetch('/api/scenarios', { lazy: true })
const scenarios = computed(() => scenarioData.value?.scenarios ?? [])

const selected = ref<string>('')
const running = ref(false)
const runError = ref('')
const result = ref<StressResult | null>(null)

// Custom scenario: shocks in percent, as typed.
const CUSTOM_CLASSES = ['EQUITY', 'BOND', 'FUND', 'REAL_ESTATE', 'PRIVATE_EQUITY'] as const
const CUSTOM_CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY'] as const
const custom = reactive<Record<string, string>>(
  Object.fromEntries([...CUSTOM_CLASSES, ...CUSTOM_CURRENCIES].map((k) => [k, ''])),
)
const customShocks = computed<Shock[]>(() => {
  const out: Shock[] = []
  for (const key of CUSTOM_CLASSES) {
    const v = Number(custom[key])
    if (custom[key] !== '' && Number.isFinite(v) && v !== 0) out.push({ kind: 'ASSET_CLASS', key, shock: v / 100 })
  }
  for (const key of CUSTOM_CURRENCIES) {
    const v = Number(custom[key])
    if (custom[key] !== '' && Number.isFinite(v) && v !== 0) out.push({ kind: 'CURRENCY', key, shock: v / 100 })
  }
  return out
})

async function run(code: string) {
  selected.value = code
  if (code === 'custom' && !customShocks.value.length) {
    result.value = null
    return
  }
  running.value = true
  runError.value = ''
  try {
    result.value = await $fetch<StressResult>(`/api/clients/${props.clientId}/stress`, {
      method: 'POST',
      body: code === 'custom' ? { asOf: props.asOf, shocks: customShocks.value } : { asOf: props.asOf, scenario: code },
    })
  } catch (err) {
    const message = (err as { data?: { message?: string } }).data?.message
    runError.value = message ? `The scenario could not be run: ${message}` : 'The scenario could not be run.'
  } finally {
    running.value = false
  }
}

watch(
  () => props.asOf,
  () => {
    if (selected.value) run(selected.value)
  },
)

const total = computed(() => result.value?.buckets.find((b) => b.dimension === 'total') ?? null)
const byClass = computed(() => (result.value?.buckets ?? []).filter((b) => b.dimension === 'asset_class'))
const byCurrency = computed(() => (result.value?.buckets ?? []).filter((b) => b.dimension === 'currency'))

const shockLabel = (s: Shock) =>
  `${s.kind === 'ASSET_CLASS' ? assetClass(s.key) : `${s.key}/CHF`} ${pct(s.shock)}`

type Row = StressResult['positions'][number]
const positions = useTableView(() => result.value?.positions ?? [], {
  sort: 'impactChf',
  dir: 'asc',
  label: (row, key) => (key === 'assetClass' ? assetClass(row.assetClass) : String(row[key as keyof Row] ?? '–')),
})
const columns: UiListTableColumn[] = [
  { key: 'instrument', label: 'Position', sortable: true, mobile: 'main', width: 'minmax(220px, 2fr)' },
  { key: 'assetClass', label: 'Class', sortable: true, filter: 'values' },
  { key: 'currency', label: 'Currency', sortable: true, filter: 'values' },
  { key: 'valueChf', label: 'Value (CHF)', sortable: true, firstDir: 'desc', align: 'right' },
  { key: 'classShock', label: 'Price / FX shock', sortable: true, align: 'right' },
  { key: 'impactChf', label: 'Impact (CHF)', sortable: true, firstDir: 'asc', align: 'right', filter: 'number' },
]

const bucketColumns: UiListTableColumn[] = [
  { key: 'bucket', label: 'Bucket', mobile: 'main', width: '2fr' },
  { key: 'impactChf', label: 'Impact (CHF)', align: 'right' },
  { key: 'impactOfNav', label: 'Of NAV', align: 'right' },
]
</script>

<template>
  <div class="stack">
    <UiCard pad="lg">
      <UiSectionHeader title="Stress scenarios" :subtitle="`Positions valued on ${asOf}, revalued in SQL under each shock.`" />
      <div class="tiles">
        <UiTile
          v-for="s in scenarios"
          :key="s.code"
          :title="s.name"
          :description="s.description"
          indicator="radio"
          :selected="selected === s.code"
          :disabled="running"
          @click="run(s.code)"
        />
        <UiTile
          title="Custom scenario"
          description="Set your own price and currency moves."
          indicator="radio"
          :selected="selected === 'custom'"
          :disabled="running"
          @click="selected = 'custom'"
        />
      </div>

      <div v-if="selected === 'custom'" class="custom">
        <p class="small">Price moves by asset class, in its own currency, in %:</p>
        <div class="inputs">
          <div v-for="key in CUSTOM_CLASSES" :key="key" class="shock">
            <UiInput v-model="custom[key]" type="number" :label="assetClass(key)" suffix="%" />
          </div>
        </div>
        <p class="small">Moves of foreign currencies against CHF, in %:</p>
        <div class="inputs">
          <div v-for="key in CUSTOM_CURRENCIES" :key="key" class="shock">
            <UiInput v-model="custom[key]" type="number" :label="`${key}/CHF`" suffix="%" />
          </div>
        </div>
        <UiButton icon="lightning" :loading="running" :disabled="!customShocks.length" @click="run('custom')">
          Run custom scenario
        </UiButton>
      </div>
      <UiInlineError :message="runError" />
    </UiCard>

    <template v-if="result && total">
      <div class="grid-4">
        <UiStatCard label="Valued portfolio today" :value="num(total.valueChf, 0)" unit="CHF" />
        <UiStatCard label="Under the scenario" :value="num(total.stressedValueChf, 0)" unit="CHF" />
        <UiStatCard
          label="Impact"
          :value="num(total.impactChf, 0)"
          unit="CHF"
          :tone="total.impactChf < 0 ? 'error' : total.impactChf > 0 ? 'success' : 'neutral'"
        />
        <UiStatCard label="Impact on NAV" :value="pct(total.impactOfNav)" :sub="result.scenario" />
      </div>

      <UiCard pad="lg">
        <UiSectionHeader title="What drives the result">
          <template #actions>
            <UiPill tone="info">{{ result.explanation.generator === 'template' ? 'Standard template' : 'AI model, figures checked' }}</UiPill>
          </template>
        </UiSectionHeader>
        <div class="shocks">
          <UiPill v-for="s in result.shocks" :key="`${s.kind}-${s.key}`" size="sm" tone="outline">{{ shockLabel(s) }}</UiPill>
        </div>
        <UiInlineError v-if="result.explanation.replacedAfterCheck">
          The model's text contained figures not in the data ({{ result.explanation.unknownNumbers.join(', ') }}) and was
          replaced by the template.
        </UiInlineError>
        <p class="narrative">{{ result.explanation.text }}</p>
      </UiCard>

      <div class="grid-2">
        <UiCard v-for="b in [{ title: 'By asset class', rows: byClass }, { title: 'By currency', rows: byCurrency }]" :key="b.title" pad="lg">
          <UiSectionHeader :title="b.title" />
          <UiListTable :columns="bucketColumns" :rows="b.rows" row-key="bucket" :labels="TABLE_LABELS">
            <template #cell-bucket="{ row }">{{ b.title === 'By asset class' ? assetClass(row.bucket) : row.bucket }}</template>
            <template #cell-impactChf="{ row }"><span class="tnum">{{ num(row.impactChf, 0) }}</span></template>
            <template #cell-impactOfNav="{ row }"><span class="tnum">{{ pct(row.impactOfNav) }}</span></template>
          </UiListTable>
        </UiCard>
      </div>

      <UiCard pad="lg">
        <UiSectionHeader title="By position" subtitle="Largest losses first. Unvalued positions are not included." />
        <UiListTable
          v-model:sort="positions.sort.value"
          v-model:dir="positions.dir.value"
          v-model:filters="positions.filters.value"
          :columns="columns"
          :rows="positions.shown.value"
          :filter-options="positions.filterOptions"
          :filter-range="positions.filterRange"
          :labels="TABLE_LABELS"
          empty-text="No positions match."
        >
          <template #cell-instrument="{ row }">
            {{ row.instrument }}
            <div class="small">{{ row.custodian }}</div>
          </template>
          <template #cell-assetClass="{ row }">{{ assetClass(row.assetClass) }}</template>
          <template #cell-valueChf="{ row }"><span class="tnum">{{ num(row.valueChf, 0) }}</span></template>
          <template #cell-classShock="{ row }">
            <span class="tnum">{{ row.classShock ? pct(row.classShock) : '–' }} / {{ row.fxShock ? pct(row.fxShock) : '–' }}</span>
          </template>
          <template #cell-impactChf="{ row }">
            <UiPill size="sm" :tone="row.impactChf < 0 ? 'error' : 'neutral'">{{ num(row.impactChf, 0) }}</UiPill>
          </template>
        </UiListTable>
      </UiCard>
    </template>

    <UiEmptyState v-else-if="!running" card icon="lightning" title="Pick a scenario" sub="The result appears here." />
  </div>
</template>

<style scoped>
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--space-s);
  margin-top: var(--space-s);
}

.custom {
  display: grid;
  gap: var(--space-s);
  margin-top: var(--space-m);
  justify-items: start;
}

.inputs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-s);
  width: 100%;
}

.shock {
  width: 160px;
}

.shocks {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
  margin-top: var(--space-xs);
}

.narrative {
  margin-top: var(--space-s);
  max-width: 72ch;
  white-space: pre-line;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-m);
}

@media (max-width: 960px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
