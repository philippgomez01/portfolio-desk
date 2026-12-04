<script setup lang="ts">
import type { UiListTableColumn } from '~/utils/uiListTypes'

const { chf, num, pct } = useFormat()
const { data, error } = await useFetch('/api/clients')

const clients = computed(() => data.value?.clients ?? [])
const total = computed(() => clients.value.reduce((sum, c) => sum + (c.navChf ?? 0), 0))
const open = computed(() => clients.value.reduce((sum, c) => sum + c.errors + c.warnings, 0))

type Client = (typeof clients.value)[number]

const qualityLabel = (c: Client) => (c.errors ? 'Errors' : c.warnings ? 'Warnings' : 'Clean')

const table = useTableView(() => clients.value, {
  sort: 'navChf',
  dir: 'desc',
  // Sort by severity first, then by number of findings.
  value: (row, key) => (key === 'quality' ? row.errors * 1000 + row.warnings : row[key as keyof Client]),
  label: (row, key) => (key === 'quality' ? qualityLabel(row) : String(row[key as keyof Client] ?? '–')),
})

const columns: UiListTableColumn[] = [
  { key: 'name', label: 'Client', sortable: true, mobile: 'main' },
  { key: 'asOf', label: 'Valued on', sortable: true, filter: 'values' },
  { key: 'navChf', label: 'Net asset value', sortable: true, firstDir: 'desc', align: 'right', filter: 'number' },
  { key: 'periodReturn', label: 'Month', sortable: true, firstDir: 'desc', align: 'right' },
  { key: 'ytdReturn', label: 'Year to date', sortable: true, firstDir: 'desc', align: 'right' },
  { key: 'quality', label: 'Data quality', sortable: true, firstDir: 'desc', filter: 'values' },
]
</script>

<template>
  <UiPage title="Clients" subtitle="Latest month-end valuation for the clients assigned to you.">
    <UiInlineError v-if="error" message="The client list could not be loaded." />

    <div v-else class="stack">
      <div class="grid-4">
        <UiStatCard label="Clients" :value="clients.length" icon="clients" />
        <UiStatCard label="Assets under supervision" :value="num(total, 0)" unit="CHF" icon="coins" />
        <UiStatCard
          label="Open findings"
          :value="open"
          icon="shield"
          :tone="open ? 'warning' : 'success'"
          sub="Errors and warnings, latest month"
        />
      </div>

      <UiListTable
        v-model:sort="table.sort.value"
        v-model:dir="table.dir.value"
        v-model:filters="table.filters.value"
        :columns="columns"
        :rows="table.shown.value"
        row-key="id"
        :row-to="(row) => `/clients/${row.id}`"
        :row-label="(row) => row.name"
        :filter-options="table.filterOptions"
        :filter-range="table.filterRange"
        :labels="TABLE_LABELS"
        empty-text="No clients match."
      >
        <template #cell-name="{ row }">
          <span class="client">{{ row.name }}</span>
          <div class="small">{{ row.code }}</div>
        </template>
        <template #cell-asOf="{ row }">{{ row.asOf ?? '–' }}</template>
        <template #cell-navChf="{ row }"><span class="tnum">{{ chf(row.navChf) }}</span></template>
        <template #cell-periodReturn="{ row }"><span class="tnum">{{ pct(row.periodReturn) }}</span></template>
        <template #cell-ytdReturn="{ row }"><span class="tnum">{{ pct(row.ytdReturn) }}</span></template>
        <template #cell-quality="{ row }">
          <span class="pills">
            <UiPill v-if="row.errors" tone="error" dot>{{ row.errors }} error{{ row.errors === 1 ? '' : 's' }}</UiPill>
            <UiPill v-if="row.warnings" tone="warning" dot>
              {{ row.warnings }} warning{{ row.warnings === 1 ? '' : 's' }}
            </UiPill>
            <UiPill v-if="!row.errors && !row.warnings" tone="success" dot>Clean</UiPill>
          </span>
        </template>
      </UiListTable>
    </div>
  </UiPage>
</template>

<style scoped>
.client {
  font-weight: var(--font-weight-semibold);
  color: var(--pri);
}

.pills {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-xxs);
}
</style>
