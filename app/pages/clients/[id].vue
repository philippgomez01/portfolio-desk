<script setup lang="ts">
const route = useRoute()
const auth = useAuthStore()
const { chf, num, pct, assetClass, dateTime, severityTone, checkLabel } = useFormat()

const id = String(route.params.id)
const { data, error } = await useFetch(`/api/clients/${id}`)
const { data: reportData, refresh: refreshReports } = await useFetch(`/api/clients/${id}/reports`)

const tab = ref('overview')
const current = computed(() => data.value?.performance.find((p) => p.asOf === data.value?.asOf) ?? null)
const issues = computed(() => data.value?.issues ?? [])
const blocking = computed(() => issues.value.filter((i) => i.severity !== 'INFO'))

// The chart axis shows plain numbers, so the series is in CHF millions.
const navSeries = computed(() => [
  { label: 'Net asset value', values: (data.value?.performance ?? []).map((p) => Math.round(p.navChf / 1e4) / 100) },
])
const navLabels = computed(() => (data.value?.performance ?? []).map((p) => p.asOf.slice(0, 7)))

const returnTone = (value: number | null | undefined) =>
  value === null || value === undefined || value === 0 ? 'neutral' : value > 0 ? 'success' : 'error'

// One colour per bucket, shared by the bar and its legend.
const SEGMENT_COLORS = ['var(--pri)', 'var(--pri-50)', 'var(--neu-75)', 'var(--pri-25)', 'var(--neu-50)', 'var(--neu-25)']

function breakdown(title: string, dimension: 'asset_class' | 'currency' | 'custodian') {
  const rows = (data.value?.allocation ?? [])
    .filter((a) => a.dimension === dimension)
    .map((a, i) => ({
      label: dimension === 'asset_class' ? assetClass(a.bucket) : a.bucket.trim(),
      weight: a.weight,
      share: pct(a.weight, false),
      detail: chf(a.valueChf),
      color: SEGMENT_COLORS[i % SEGMENT_COLORS.length]!,
    }))
  return { title, rows, segments: rows.map((r) => ({ label: r.label, value: r.weight, color: r.color })) }
}

const breakdowns = computed(() => [
  breakdown('By asset class', 'asset_class'),
  breakdown('By currency', 'currency'),
  breakdown('By custodian', 'custodian'),
])

const tabs = computed(() => [
  { id: 'overview', label: 'Overview' },
  { id: 'positions', label: 'Positions', count: data.value?.positions.length },
  { id: 'quality', label: 'Data quality', count: issues.value.length },
  { id: 'report', label: 'Monthly report' },
  { id: 'ask', label: 'Ask' },
])

const positionColumns = [
  { key: 'instrument', label: 'Position' },
  { key: 'assetClass', label: 'Class' },
  { key: 'custodian', label: 'Custodian' },
  { key: 'quantity', label: 'Quantity', align: 'right' as const },
  { key: 'price', label: 'Price', align: 'right' as const },
  { key: 'marketValueChf', label: 'Value (CHF)', align: 'right' as const },
  { key: 'weight', label: 'Weight', align: 'right' as const },
]

const issueColumns = [
  { key: 'severity', label: 'Severity' },
  { key: 'checkCode', label: 'Check' },
  { key: 'instrument', label: 'Position' },
  { key: 'detail', label: 'Finding' },
]

// --- monthly report ---------------------------------------------------------

const period = ref(data.value?.asOf ?? '')
const generating = ref(false)
const reportError = ref('')

async function generate() {
  generating.value = true
  reportError.value = ''
  try {
    await $fetch(`/api/clients/${id}/reports`, { method: 'POST', body: { period: period.value } })
    await refreshReports()
  } catch {
    reportError.value = 'The report could not be generated.'
  } finally {
    generating.value = false
  }
}

const unknownNumbers = (notes: unknown): string[] =>
  (notes as { unknownNumbers?: string[] } | null)?.unknownNumbers ?? []

// --- questions --------------------------------------------------------------

const question = ref('')
const asking = ref(false)
const askError = ref('')
const answer = ref<{ answer: string; mode: string; queries: string[]; asOf: string } | null>(null)
const suggestions = [
  'What is the currency exposure?',
  'How did the portfolio perform this year?',
  'What are the largest positions?',
  'Are there data quality issues?',
]

async function ask(text = question.value) {
  if (text.trim().length < 3) return
  question.value = text
  asking.value = true
  askError.value = ''
  try {
    answer.value = await $fetch(`/api/clients/${id}/ask`, { method: 'POST', body: { question: text } })
  } catch {
    askError.value = 'The question could not be answered right now.'
  } finally {
    asking.value = false
  }
}
</script>

<template>
  <UiPage v-if="error || !data" title="Client not found" subtitle="It does not exist or is not assigned to you.">
    <UiButton variant="ghost" icon="arrow-left" to="/">Back to clients</UiButton>
  </UiPage>

  <UiPage
    v-else
    :title="data.client.name"
    :subtitle="`${data.client.code} · valued on ${data.asOf ?? 'no data'} · reporting currency CHF`"
  >
    <template #above><UiBackLink to="/" label="Clients" /></template>
    <template #toolbar><UiTabs v-model="tab" :tabs="tabs" /></template>

    <div class="stack">
      <UiBanner
        v-if="blocking.length"
        tone="warning"
        title="Provisional valuation"
        :body="`${blocking.length} open finding${blocking.length === 1 ? '' : 's'} affect${blocking.length === 1 ? 's' : ''} this valuation.`"
      >
        <template #actions><UiButton variant="ghost" @click="tab = 'quality'">Review</UiButton></template>
      </UiBanner>

      <template v-if="tab === 'overview'">
        <div class="grid-4">
          <UiStatCard label="Net asset value" :value="num(current?.navChf, 0)" unit="CHF" />
          <UiStatCard
            label="Month"
            :value="pct(current?.periodReturn)"
            :tone="returnTone(current?.periodReturn)"
            sub="Flow-adjusted"
          />
          <UiStatCard
            label="Year to date"
            :value="pct(current?.ytdReturn)"
            :tone="returnTone(current?.ytdReturn)"
            sub="Chain-linked"
          />
          <UiStatCard label="Net flow, month" :value="num(current?.netFlowChf, 0)" unit="CHF" />
        </div>

        <UiCard pad="lg">
          <UiSectionHeader title="Net asset value, month-end, CHF m" />
          <UiLineChart :series="navSeries" :labels="navLabels" :height="240" :baseline-zero="false" />
        </UiCard>

        <div class="grid-3">
          <UiCard v-for="b in breakdowns" :key="b.title" pad="lg">
            <UiSectionHeader :title="b.title" />
            <UiStackedBar :segments="b.segments" :height="12" />
            <dl class="kv-grid alloc">
              <template v-for="row in b.rows" :key="row.label">
                <dt><span class="swatch" :style="{ background: row.color }" />{{ row.label }}</dt>
                <dd class="tnum">
                  {{ row.share }}
                  <div class="small">{{ row.detail }}</div>
                </dd>
              </template>
            </dl>
          </UiCard>
        </div>
      </template>

      <div v-else-if="tab === 'positions'">
        <UiDataTable
          :columns="positionColumns"
          :rows="data.positions"
          :row-key="(_row, index) => index"
          empty-text="No positions."
        >
          <template #cell-instrument="{ row }">
            {{ row.instrument }}
            <div class="small">{{ row.isin ?? 'no ISIN' }} · {{ row.currency }}</div>
          </template>
          <template #cell-assetClass="{ row }">{{ assetClass(row.assetClass) }}</template>
          <template #cell-custodian="{ row }">
            {{ row.custodian }}
            <div class="small">{{ row.account }}</div>
          </template>
          <template #cell-quantity="{ row }"><span class="tnum">{{ num(row.quantity, 0) }}</span></template>
          <template #cell-price="{ row }"><span class="tnum">{{ num(row.price) }}</span></template>
          <template #cell-marketValueChf="{ row }">
            <span v-if="row.marketValueChf !== null" class="tnum">{{ num(row.marketValueChf, 0) }}</span>
            <UiPill v-else tone="error">not valued</UiPill>
          </template>
          <template #cell-weight="{ row }"><span class="tnum">{{ pct(row.weight, false) }}</span></template>
        </UiDataTable>
      </div>

      <div v-else-if="tab === 'quality'">
        <UiDataTable
          :columns="issueColumns"
          :rows="issues"
          :row-key="(_row, index) => index"
          empty-text="No findings for this valuation date."
          empty-icon="check-circle"
        >
          <template #cell-severity="{ row }">
            <UiPill :tone="severityTone(row.severity)" dot>{{ row.severity.toLowerCase() }}</UiPill>
          </template>
          <template #cell-checkCode="{ row }">{{ checkLabel(row.checkCode) }}</template>
          <template #cell-instrument="{ row }">
            {{ row.instrument }}
            <div class="small">{{ row.custodian }}</div>
          </template>
        </UiDataTable>
      </div>

      <template v-else-if="tab === 'report'">
        <UiCard pad="lg">
          <UiSectionHeader title="Generate a monthly report" />
          <p class="small hint">
            Figures are computed in SQL. The wording is checked against them before it is saved.
          </p>
          <div v-if="auth.canWrite" class="row end">
            <FormSelect
              v-model="period"
              label="Month-end"
              :options="data.dates.map((d) => ({ value: d, label: d }))"
            />
            <UiButton icon="file-text" :loading="generating" @click="generate">
              {{ generating ? 'Generating…' : 'Generate report' }}
            </UiButton>
          </div>
          <p v-else class="small">Your role is read-only.</p>
          <UiInlineError :message="reportError" />
        </UiCard>

        <UiEmptyState v-if="!reportData?.reports.length" card icon="file-text" title="No reports yet" />
        <UiCard
          v-for="report in reportData?.reports ?? []"
          :key="report.id"
          pad="lg"
          :accent="report.guardPassed ? 'success' : 'error'"
        >
          <UiSectionHeader :title="`Report for ${report.period}`">
            <template #actions>
              <UiPill v-if="report.guardPassed" tone="success" icon="check">Figures verified</UiPill>
              <UiPill v-else tone="error" icon="alert-triangle">Check failed · do not distribute</UiPill>
            </template>
          </UiSectionHeader>
          <p class="small">
            {{ report.generator === 'template' ? 'Standard template' : `Written by ${report.generator}` }} ·
            {{ report.createdBy }} · {{ dateTime(String(report.createdAt)) }}
          </p>
          <UiInlineError v-if="!report.guardPassed">
            <span v-if="unknownNumbers(report.guardNotes).length">
              Figures not found in the data: {{ unknownNumbers(report.guardNotes).join(', ') }}.
            </span>
            <span v-else>The text does not mention the open data-quality findings.</span>
          </UiInlineError>
          <p class="narrative">{{ report.narrative }}</p>
        </UiCard>
      </template>

      <template v-else>
        <UiCard pad="lg">
          <UiSectionHeader title="Ask about this portfolio" />
          <p class="small hint">
            Answers come from fixed database queries scoped to this client. The assistant cannot run its own SQL.
          </p>
          <form class="row end" @submit.prevent="ask()">
            <FormField
              v-model="question"
              label="Question"
              hide-label
              placeholder="For example: what is the USD exposure?"
              :maxlength="500"
            />
            <UiButton type="submit" icon="send" :loading="asking">{{ asking ? 'Asking…' : 'Ask' }}</UiButton>
          </form>
          <div class="suggestions">
            <UiPill v-for="s in suggestions" :key="s" tone="outline" @click="ask(s)">{{ s }}</UiPill>
          </div>
          <UiInlineError :message="askError" />
        </UiCard>

        <UiCard v-if="answer" pad="lg">
          <UiSectionHeader title="Answer">
            <template #actions>
              <UiPill tone="info">{{ answer.mode === 'ai' ? 'AI model' : 'Built-in, no AI provider' }}</UiPill>
            </template>
          </UiSectionHeader>
          <p class="narrative">{{ answer.answer }}</p>
          <p class="small sources">
            Valuation date {{ answer.asOf }}<span v-if="answer.queries.length"> · queries run:</span>
            <code v-for="(q, i) in answer.queries" :key="i" class="mono">{{ q }}</code>
          </p>
        </UiCard>
      </template>
    </div>
  </UiPage>
</template>

<style scoped>
.end {
  align-items: flex-end;
}

.hint {
  margin-bottom: var(--space-s);
}

.alloc {
  margin-top: var(--space-s);
  grid-template-columns: 1fr auto;
}

.alloc dt {
  display: flex;
  align-items: baseline;
  gap: var(--space-xs);
}

.alloc dd {
  text-align: right;
}

.alloc dd .small {
  white-space: nowrap;
}

.swatch {
  width: 10px;
  height: 10px;
  border-radius: var(--radius-pill);
  flex-shrink: 0;
}

.suggestions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
  margin-top: var(--space-s);
}

.narrative {
  margin-top: var(--space-s);
  max-width: 72ch;
  white-space: pre-line;
}

.sources {
  margin-top: var(--space-s);
}

.sources code {
  margin-left: var(--space-xs);
}
</style>
