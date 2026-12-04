<script setup lang="ts">
import type { UiListTableColumn } from '~/utils/uiListTypes'

const props = defineProps<{
  clientId: string
  accounts: { id: string; label: string; custodian: string }[]
  dates: string[]
  completeness: { asOf: string; accountsTotal: number; accountsReported: number }[]
  imports: {
    id: string
    asOf: string
    fileName: string
    fileSha256: string
    rowCount: number
    replacedCount: number
    createdAt: string
    createdBy: string
    account: string
  }[]
}>()
const emit = defineEmits<{ loaded: [asOf: string] }>()
const auth = useAuthStore()
const { chf, num, dateTime, severityTone, checkLabel } = useFormat()

interface Line {
  instrument: string
  isin: string | null
  before: { quantity: number; price: number; marketValue: number } | null
  after: { quantity: number; price: number; marketValue: number } | null
}
interface Issue {
  checkCode: string
  severity: 'ERROR' | 'WARNING' | 'INFO'
  instrument: string
  custodian: string
  detail: string
}
interface Result {
  committed: boolean
  asOf: string
  errors: { line: number; message: string }[]
  fileSha256?: string
  comparedWith?: { kind: 'same-date' | 'previous' | 'none'; asOf: string | null }
  added?: Line[]
  removed?: Line[]
  changed?: Line[]
  unchanged?: number
  issues?: { resolved: Issue[]; introduced: Issue[]; remaining: number }
  nav?: { before: number | null; after: number | null }
  completeness?: { accountsTotal: number; accountsReported: number }
}

// Month-ends a file can be loaded for: every existing one, plus the next.
const monthEnds = computed(() => {
  const latest = props.dates[0]
  const out = [...props.dates]
  if (latest) {
    const [y, m] = latest.split('-').map(Number) as [number, number]
    const next = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10)
    if (next <= new Date().toISOString().slice(0, 10)) out.unshift(next)
  }
  return out
})

const accountId = ref(props.accounts[0]?.id ?? '')
const asOf = ref(monthEnds.value[0] ?? '')
const fileName = ref('')
const content = ref('')
const busy = ref(false)
const failure = ref('')
const result = ref<Result | null>(null)
const picker = ref<HTMLInputElement | null>(null)

const accountOptions = computed(() => props.accounts.map((a) => ({ value: a.id, label: `${a.custodian} · ${a.label}` })))
const dateOptions = computed(() =>
  monthEnds.value.map((d) => ({ value: d, label: props.dates.includes(d) ? d : `${d} (new month)` })),
)
// The template download uses the chosen date if it exists, otherwise the latest one.
const templateDate = computed(() => (props.dates.includes(asOf.value) ? asOf.value : props.dates[0]))
const templateHref = computed(() =>
  templateDate.value ? `/api/clients/${props.clientId}/export?accountId=${accountId.value}&asOf=${templateDate.value}` : undefined,
)

watch([accountId, asOf], () => {
  result.value = null
})

async function onFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  failure.value = ''
  result.value = null
  if (!file) return
  if (file.size > 200_000) {
    failure.value = 'The file is larger than 200 KB.'
    return
  }
  fileName.value = file.name
  content.value = await file.text()
  await send(false)
}

async function send(commit: boolean) {
  if (!content.value) return
  busy.value = true
  failure.value = ''
  try {
    result.value = await $fetch<Result>(`/api/clients/${props.clientId}/imports`, {
      method: 'POST',
      body: { accountId: accountId.value, asOf: asOf.value, fileName: fileName.value, content: content.value, commit },
    })
    if (result.value.committed) emit('loaded', asOf.value)
  } catch (err) {
    const message = (err as { data?: { message?: string } }).data?.message
    failure.value = message ? `The file could not be processed: ${message}` : 'The file could not be processed.'
  } finally {
    busy.value = false
  }
}

function reset() {
  result.value = null
  content.value = ''
  fileName.value = ''
  if (picker.value) picker.value.value = ''
}

const ready = computed(() => result.value && !result.value.errors.length && !result.value.committed)
const changes = computed(() =>
  result.value && !result.value.errors.length
    ? [...(result.value.added ?? []), ...(result.value.changed ?? []), ...(result.value.removed ?? [])].map((l) => ({
        ...l,
        kind: l.before === null ? 'added' : l.after === null ? 'removed' : 'changed',
      }))
    : [],
)

const changeColumns: UiListTableColumn[] = [
  { key: 'kind', label: 'Change' },
  { key: 'instrument', label: 'Position', mobile: 'main', width: 'minmax(220px, 2fr)' },
  { key: 'quantity', label: 'Quantity', align: 'right', width: 'minmax(150px, 1fr)' },
  { key: 'price', label: 'Price', align: 'right', width: 'minmax(150px, 1fr)' },
  { key: 'marketValue', label: 'Reported value', align: 'right', width: 'minmax(190px, 1.2fr)' },
]
const issueColumns: UiListTableColumn[] = [
  { key: 'severity', label: 'Severity' },
  { key: 'checkCode', label: 'Check' },
  { key: 'instrument', label: 'Position', mobile: 'main' },
  { key: 'detail', label: 'Finding', width: '2fr' },
]
const historyColumns: UiListTableColumn[] = [
  { key: 'createdAt', label: 'Loaded', width: 'minmax(150px, 1fr)' },
  { key: 'asOf', label: 'Month-end' },
  { key: 'account', label: 'Account', mobile: 'main', width: '1.5fr' },
  { key: 'fileName', label: 'File', width: '1.5fr' },
  { key: 'rowCount', label: 'Rows', align: 'right' },
  { key: 'createdBy', label: 'By' },
]

const diff = (before: number | undefined, after: number | undefined, digits: number) =>
  before === undefined ? num(after, digits) : after === undefined ? num(before, digits) : before === after ? num(after, digits) : `${num(before, digits)} → ${num(after, digits)}`
</script>

<template>
  <div class="stack">
    <UiCard pad="lg">
      <UiSectionHeader title="Load a custody file" />
      <p class="small hint">
        One CSV per account and month-end, as the bank delivers it. The file replaces the account's positions for that
        date. Nothing is saved until you confirm: the preview writes the file inside a database transaction, reads the
        data-quality checks and NAV, and rolls back.
      </p>

      <p v-if="!auth.canWrite" class="small">Your role is read-only.</p>
      <template v-else>
        <div class="row end controls">
          <div class="field wide"><UiInput v-model="accountId" type="select" label="Account" :options="accountOptions" /></div>
          <div class="field"><UiInput v-model="asOf" type="select" label="Month-end" :options="dateOptions" /></div>
          <!-- ui-kit: ok — native file picker, opened by the kit button next to it -->
          <input ref="picker" type="file" accept=".csv,text/csv" class="hidden" @change="onFile" />
          <UiButton icon="upload" :loading="busy && !result" @click="picker?.click()">Choose file</UiButton>
          <UiButton v-if="templateHref" variant="ghost" icon="download" :href="templateHref">
            Current file for {{ templateDate }}
          </UiButton>
        </div>
        <p class="small">
          Columns: <code class="mono">isin, instrument, currency, quantity, price, market_value</code>. Download the
          current file, edit it, and load it back to see the checks react.
        </p>
      </template>
      <UiInlineError :message="failure" />
    </UiCard>

    <template v-if="result">
      <UiCard v-if="result.errors.length" pad="lg" accent="error">
        <UiSectionHeader :title="`${fileName}: ${result.errors.length} problem${result.errors.length === 1 ? '' : 's'}`">
          <template #actions><UiPill tone="error" icon="x-circle">Not loaded</UiPill></template>
        </UiSectionHeader>
        <p class="small hint">Fix the file and choose it again. Rows are never guessed or skipped.</p>
        <ul class="errors">
          <li v-for="e in result.errors" :key="`${e.line}-${e.message}`" class="small">
            <strong>{{ e.line ? `Line ${e.line}` : 'File' }}:</strong> {{ e.message }}
          </li>
        </ul>
      </UiCard>

      <template v-else>
        <UiBanner
          v-if="result.committed"
          tone="success"
          title="Loaded"
          :body="`${fileName} is now the custody file for ${result.asOf}. The data-quality checks and figures already use it.`"
        >
          <template #actions><UiButton variant="ghost" @click="reset">Load another</UiButton></template>
        </UiBanner>

        <div class="grid-4">
          <UiStatCard
            label="Positions in the file"
            :value="(result.added?.length ?? 0) + (result.changed?.length ?? 0) + (result.unchanged ?? 0)"
            :sub="`${result.added?.length ?? 0} new · ${result.changed?.length ?? 0} changed · ${result.removed?.length ?? 0} gone`"
          />
          <UiStatCard
            label="NAV on this date"
            :value="chf(result.nav?.after)"
            :sub="result.nav?.before === null ? 'No valuation before' : `Before: ${chf(result.nav?.before)}`"
          />
          <UiStatCard
            label="Findings resolved"
            :value="result.issues?.resolved.length ?? 0"
            :tone="(result.issues?.resolved.length ?? 0) > 0 ? 'success' : 'neutral'"
          />
          <UiStatCard
            label="Findings introduced"
            :value="result.issues?.introduced.length ?? 0"
            :tone="(result.issues?.introduced.length ?? 0) > 0 ? 'warning' : 'neutral'"
            :sub="`${result.issues?.remaining ?? 0} unchanged`"
          />
        </div>

        <UiBanner
          v-if="result.completeness && result.completeness.accountsReported < result.completeness.accountsTotal"
          tone="warning"
          title="Month incomplete"
          :body="`${result.completeness.accountsReported} of ${result.completeness.accountsTotal} custody files for ${result.asOf} would be loaded. NAV and returns for that date stay understated until all are in.`"
        />

        <UiCard pad="lg">
          <UiSectionHeader
            title="Changes"
            :subtitle="
              result.comparedWith?.kind === 'same-date'
                ? `Against the file loaded for ${result.asOf}`
                : result.comparedWith?.kind === 'previous'
                  ? `Against the previous month-end, ${result.comparedWith.asOf}`
                  : 'First file for this account'
            "
          >
            <template v-if="ready" #actions>
              <UiButton variant="ghost" @click="reset">Discard</UiButton>
              <UiButton icon="database" :loading="busy" @click="send(true)">Load into database</UiButton>
            </template>
          </UiSectionHeader>
          <UiListTable
            :columns="changeColumns"
            :rows="changes"
            row-key="instrument"
            :labels="TABLE_LABELS"
            :empty-text="`No differences. ${result.unchanged ?? 0} positions unchanged.`"
          >
            <template #cell-kind="{ row }">
              <UiPill size="sm" :tone="row.kind === 'added' ? 'success' : row.kind === 'removed' ? 'error' : 'warning'">
                {{ row.kind }}
              </UiPill>
            </template>
            <template #cell-instrument="{ row }">
              {{ row.instrument }}
              <div class="small">{{ row.isin ?? 'no ISIN' }}</div>
            </template>
            <template #cell-quantity="{ row }"><span class="tnum">{{ diff(row.before?.quantity, row.after?.quantity, 0) }}</span></template>
            <template #cell-price="{ row }"><span class="tnum">{{ diff(row.before?.price, row.after?.price, 2) }}</span></template>
            <template #cell-marketValue="{ row }"><span class="tnum">{{ diff(row.before?.marketValue, row.after?.marketValue, 0) }}</span></template>
          </UiListTable>
        </UiCard>

        <UiCard v-for="group in [
          { title: 'Findings this file resolves', rows: result.issues?.resolved ?? [], empty: 'None.' },
          { title: 'Findings this file introduces', rows: result.issues?.introduced ?? [], empty: 'None.' },
        ]" :key="group.title" pad="lg">
          <UiSectionHeader :title="group.title" :count="group.rows.length" />
          <UiListTable :columns="issueColumns" :rows="group.rows" :labels="TABLE_LABELS" :empty-text="group.empty">
            <template #cell-severity="{ row }">
              <UiPill :tone="severityTone(row.severity)" dot>{{ row.severity.toLowerCase() }}</UiPill>
            </template>
            <template #cell-checkCode="{ row }">{{ checkLabel(row.checkCode) }}</template>
            <template #cell-instrument="{ row }">
              {{ row.instrument }}
              <div class="small">{{ row.custodian }}</div>
            </template>
            <template #cell-detail="{ row }"><span>{{ row.detail }}</span></template>
          </UiListTable>
        </UiCard>
      </template>
    </template>

    <UiCard pad="lg">
      <UiSectionHeader title="Loaded files" subtitle="Each load is kept with the file's SHA-256 and who loaded it." :count="imports.length" />
      <UiListTable :columns="historyColumns" :rows="imports" row-key="id" :labels="TABLE_LABELS" empty-text="No files loaded yet. The demo data came from the seed script.">
        <template #cell-createdAt="{ row }">{{ dateTime(row.createdAt) }}</template>
        <template #cell-fileName="{ row }">
          {{ row.fileName }}
          <div class="small mono">{{ row.fileSha256.slice(0, 12) }}…</div>
        </template>
      </UiListTable>
    </UiCard>
  </div>
</template>

<style scoped>
.hint {
  margin-bottom: var(--space-s);
}

.controls {
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-s);
  margin-bottom: var(--space-xs);
}

.field {
  width: 220px;
}

.field.wide {
  width: 320px;
}

.hidden {
  display: none;
}

.errors {
  display: grid;
  gap: var(--space-xxs);
  margin: 0;
  padding-left: var(--space-m);
}
</style>
