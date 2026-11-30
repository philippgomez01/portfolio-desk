<script setup lang="ts">
const route = useRoute()
const auth = useAuthStore()
const { chf, chfShort, num, pct, assetClass, dateTime, severityTone, checkLabel } = useFormat()

const id = String(route.params.id)
const { data, error } = await useFetch(`/api/clients/${id}`)
const { data: reportData, refresh: refreshReports } = await useFetch(`/api/clients/${id}/reports`)

const tab = ref('overview')
const current = computed(() => data.value?.performance.find((p) => p.asOf === data.value?.asOf) ?? null)
const issues = computed(() => data.value?.issues ?? [])
const blocking = computed(() => issues.value.filter((i) => i.severity !== 'INFO'))

const navPoints = computed(() => (data.value?.performance ?? []).map((p) => ({ label: p.asOf, value: p.navChf })))

function breakdown(dimension: 'asset_class' | 'currency' | 'custodian') {
  return (data.value?.allocation ?? [])
    .filter((a) => a.dimension === dimension)
    .map((a) => ({
      label: dimension === 'asset_class' ? assetClass(a.bucket) : a.bucket.trim(),
      weight: a.weight,
      detail: chf(a.valueChf),
    }))
}

const tabs = computed(() => [
  { key: 'overview', label: 'Overview' },
  { key: 'positions', label: 'Positions', count: data.value?.positions.length },
  { key: 'quality', label: 'Data quality', count: issues.value.length },
  { key: 'report', label: 'Monthly report' },
  { key: 'ask', label: 'Ask' },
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
  <div v-if="error || !data" class="stack">
    <h1>Client not found</h1>
    <p class="muted">It does not exist or is not assigned to you.</p>
    <NuxtLink to="/">Back to clients</NuxtLink>
  </div>

  <div v-else class="stack">
    <div>
      <NuxtLink to="/" class="back">← Clients</NuxtLink>
      <h1>{{ data.client.name }}</h1>
      <p class="muted">{{ data.client.code }} · valued on {{ data.asOf ?? 'no data' }} · reporting currency CHF</p>
    </div>

    <div v-if="blocking.length" class="notice" role="status">
      <UiPill tone="warn">Provisional</UiPill>
      <span>
        {{ blocking.length }} open finding{{ blocking.length === 1 ? '' : 's' }} affect this valuation.
        <UiButton variant="ghost" size="sm" @click="tab = 'quality'">Review</UiButton>
      </span>
    </div>

    <UiTabs v-model="tab" :tabs="tabs" />

    <template v-if="tab === 'overview'">
      <div class="grid-4">
        <UiStat label="Net asset value" :value="chf(current?.navChf)" />
        <UiStat label="Month" :value="pct(current?.periodReturn)" note="Flow-adjusted" />
        <UiStat label="Year to date" :value="pct(current?.ytdReturn)" note="Chain-linked" />
        <UiStat label="Net flow, month" :value="chf(current?.netFlowChf)" />
      </div>

      <UiCard title="Net asset value" hint="Month-end, CHF">
        <ChartLine :points="navPoints" :format="chf" :format-axis="chfShort" />
      </UiCard>

      <div class="grid-3">
        <UiCard title="By asset class"><ChartBars :rows="breakdown('asset_class')" /></UiCard>
        <UiCard title="By currency"><ChartBars :rows="breakdown('currency')" /></UiCard>
        <UiCard title="By custodian"><ChartBars :rows="breakdown('custodian')" /></UiCard>
      </div>
    </template>

    <UiCard v-else-if="tab === 'positions'" flush>
      <UiTable :columns="positionColumns" :rows="data.positions">
        <template #instrument="{ row }">
          {{ row.instrument }}
          <div class="muted small">{{ row.isin ?? 'no ISIN' }} · {{ row.currency }}</div>
        </template>
        <template #assetClass="{ row }">{{ assetClass(row.assetClass) }}</template>
        <template #custodian="{ row }">
          {{ row.custodian }}
          <div class="muted small">{{ row.account }}</div>
        </template>
        <template #quantity="{ row }">{{ num(row.quantity, 0) }}</template>
        <template #price="{ row }">{{ num(row.price) }}</template>
        <template #marketValueChf="{ row }">
          <span v-if="row.marketValueChf !== null">{{ num(row.marketValueChf, 0) }}</span>
          <UiPill v-else tone="crit">not valued</UiPill>
        </template>
        <template #weight="{ row }">{{ pct(row.weight, false) }}</template>
      </UiTable>
    </UiCard>

    <UiCard v-else-if="tab === 'quality'" flush>
      <UiTable :columns="issueColumns" :rows="issues" empty="No findings for this valuation date.">
        <template #severity="{ row }">
          <UiPill :tone="severityTone(row.severity)">{{ row.severity.toLowerCase() }}</UiPill>
        </template>
        <template #checkCode="{ row }">{{ checkLabel(row.checkCode) }}</template>
        <template #instrument="{ row }">
          {{ row.instrument }}
          <div class="muted small">{{ row.custodian }}</div>
        </template>
      </UiTable>
    </UiCard>

    <template v-else-if="tab === 'report'">
      <UiCard
        title="Generate a monthly report"
        hint="Figures are computed in SQL. The wording is checked against them before it is saved."
      >
        <div v-if="auth.canWrite" class="row end">
          <UiSelect v-model="period" label="Month-end" :options="data.dates.map((d) => ({ value: d, label: d }))" />
          <UiButton variant="primary" :loading="generating" @click="generate">
            {{ generating ? 'Generating…' : 'Generate report' }}
          </UiButton>
        </div>
        <p v-else class="muted">Your role is read-only.</p>
        <p v-if="reportError" class="error" role="alert">{{ reportError }}</p>
      </UiCard>

      <p v-if="!reportData?.reports.length" class="muted">No reports yet.</p>
      <UiCard v-for="report in reportData?.reports ?? []" :key="report.id" :title="`Report for ${report.period}`">
        <template #actions>
          <UiPill v-if="report.guardPassed" tone="ok">Figures verified</UiPill>
          <UiPill v-else tone="crit">Check failed · do not distribute</UiPill>
        </template>
        <p class="muted small">
          {{ report.generator === 'template' ? 'Standard template' : `Written by ${report.generator}` }} ·
          {{ report.createdBy }} · {{ dateTime(String(report.createdAt)) }}
        </p>
        <p v-if="!report.guardPassed" class="error">
          <span v-if="unknownNumbers(report.guardNotes).length">
            Figures not found in the data: {{ unknownNumbers(report.guardNotes).join(', ') }}.
          </span>
          <span v-else>The text does not mention the open data-quality findings.</span>
        </p>
        <p class="narrative">{{ report.narrative }}</p>
      </UiCard>
    </template>

    <template v-else>
      <UiCard
        title="Ask about this portfolio"
        hint="Answers come from fixed database queries scoped to this client. The assistant cannot run its own SQL."
      >
        <form class="row end" @submit.prevent="ask()">
          <UiField
            v-model="question"
            label="Question"
            hide-label
            placeholder="For example: what is the USD exposure?"
            :maxlength="500"
          />
          <UiButton type="submit" variant="primary" :loading="asking">{{ asking ? 'Asking…' : 'Ask' }}</UiButton>
        </form>
        <div class="row suggestions">
          <UiButton v-for="s in suggestions" :key="s" size="sm" @click="ask(s)">{{ s }}</UiButton>
        </div>
        <p v-if="askError" class="error" role="alert">{{ askError }}</p>
      </UiCard>

      <UiCard v-if="answer" title="Answer">
        <template #actions>
          <UiPill tone="info">{{ answer.mode === 'ai' ? 'AI model' : 'Built-in, no AI provider' }}</UiPill>
        </template>
        <p class="narrative">{{ answer.answer }}</p>
        <p class="muted small sources">
          Valuation date {{ answer.asOf }}<span v-if="answer.queries.length"> · queries run:</span>
          <code v-for="(q, i) in answer.queries" :key="i">{{ q }}</code>
        </p>
      </UiCard>
    </template>
  </div>
</template>

<style scoped>
.back {
  font-size: 0.9rem;
}

.small {
  font-size: 0.82rem;
}

.notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
}

.end {
  align-items: flex-end;
}

.suggestions {
  margin-top: 12px;
  gap: 8px;
}

.error {
  margin-top: 8px;
  color: var(--crit);
  font-size: 0.9rem;
}

.narrative {
  margin-top: 10px;
  max-width: 72ch;
  white-space: pre-line;
}

.sources {
  margin-top: 12px;
}

code {
  margin-left: 6px;
  font-family: var(--mono);
  font-size: 0.82rem;
}
</style>
