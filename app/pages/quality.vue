<script setup lang="ts">
import type { UiListTableColumn } from '~/utils/uiListTypes'

const { severityTone, checkLabel } = useFormat()
const { data, error } = await useFetch('/api/quality')

const issues = computed(() => data.value?.issues ?? [])
const latest = computed(() => issues.value[0]?.asOf ?? null)
const scope = ref('latest')
const inScope = computed(() =>
  scope.value === 'latest' ? issues.value.filter((i) => i.asOf === latest.value) : issues.value,
)

type Issue = (typeof issues.value)[number]
const SEVERITY_RANK: Record<string, number> = { ERROR: 3, WARNING: 2, INFO: 1 }

const table = useTableView(() => inScope.value, {
  sort: 'severity',
  dir: 'desc',
  value: (row, key) => (key === 'severity' ? SEVERITY_RANK[row.severity] ?? 0 : row[key as keyof Issue]),
  label: (row, key) =>
    key === 'severity'
      ? row.severity.toLowerCase()
      : key === 'checkCode'
        ? checkLabel(row.checkCode)
        : String(row[key as keyof Issue] ?? '–'),
})

const tabs = computed(() => [
  { id: 'latest', label: 'Latest month' },
  { id: 'all', label: 'All months', count: issues.value.length },
])

const columns: UiListTableColumn[] = [
  { key: 'severity', label: 'Severity', sortable: true, firstDir: 'desc', filter: 'values' },
  { key: 'clientCode', label: 'Client', sortable: true, filter: 'values' },
  { key: 'asOf', label: 'Valued on', sortable: true, firstDir: 'desc', filter: 'values' },
  { key: 'checkCode', label: 'Check', sortable: true, filter: 'values' },
  { key: 'instrument', label: 'Position', sortable: true, mobile: 'main' },
  { key: 'detail', label: 'Finding', width: '2fr' },
]
</script>

<template>
  <UiPage
    title="Data quality"
    subtitle="Findings are computed in the database from the custody data on every request. Nothing is corrected automatically."
  >
    <template v-if="!error" #toolbar>
      <UiTabs v-model="scope" :tabs="tabs" />
    </template>

    <UiInlineError v-if="error" message="The findings could not be loaded." />

    <UiListTable
      v-else
      v-model:sort="table.sort.value"
      v-model:dir="table.dir.value"
      v-model:filters="table.filters.value"
      :columns="columns"
      :rows="table.shown.value"
      :row-to="(row) => `/clients/${row.clientId}`"
      :row-label="(row) => `${row.clientCode}: ${checkLabel(row.checkCode)}`"
      :filter-options="table.filterOptions"
      :labels="TABLE_LABELS"
      empty-text="No findings."
    >
      <template #cell-severity="{ row }">
        <UiPill :tone="severityTone(row.severity)" dot>{{ row.severity.toLowerCase() }}</UiPill>
      </template>
      <template #cell-clientCode="{ row }"><span class="code">{{ row.clientCode }}</span></template>
      <template #cell-asOf="{ row }"><span class="tnum">{{ row.asOf }}</span></template>
      <template #cell-checkCode="{ row }">{{ checkLabel(row.checkCode) }}</template>
      <template #cell-instrument="{ row }">
        {{ row.instrument }}
        <div class="small">{{ row.custodian }}</div>
      </template>
      <template #cell-detail="{ row }"><span class="detail">{{ row.detail }}</span></template>
    </UiListTable>
  </UiPage>
</template>

<style scoped>
.detail {
  overflow-wrap: anywhere;
}

.code {
  white-space: nowrap;
  color: var(--pri);
}
</style>
