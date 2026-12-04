<script setup lang="ts">
import type { UiListTableColumn } from '~/utils/uiListTypes'

const { dateTime } = useFormat()
const { data, error } = await useFetch('/api/audit')

const entries = computed(() => data.value?.entries ?? [])
type Entry = (typeof entries.value)[number]

const table = useTableView(() => entries.value, {
  sort: 'at',
  dir: 'desc',
  value: (row, key) => (key === 'at' ? String(row.at) : row[key as keyof Entry]),
  label: (row, key) => String(row[key as keyof Entry] ?? '–'),
})

const columns: UiListTableColumn[] = [
  { key: 'at', label: 'When', sortable: true, firstDir: 'desc' },
  { key: 'userEmail', label: 'Who', sortable: true, filter: 'values' },
  { key: 'action', label: 'Action', sortable: true, filter: 'values', mobile: 'main' },
  { key: 'entity', label: 'Subject', sortable: true, filter: 'values' },
  { key: 'meta', label: 'Details', width: '2fr' },
]
</script>

<template>
  <UiPage
    title="Audit log"
    subtitle="The 200 most recent entries. The table is append-only: the database rejects any change or deletion."
  >
    <UiInlineError v-if="error" message="The audit log could not be loaded." />

    <UiListTable
      v-else
      v-model:sort="table.sort.value"
      v-model:dir="table.dir.value"
      v-model:filters="table.filters.value"
      :columns="columns"
      :rows="table.shown.value"
      row-key="id"
      :filter-options="table.filterOptions"
      :labels="TABLE_LABELS"
      empty-text="No entries yet."
    >
      <template #cell-at="{ row }"><span class="nowrap tnum">{{ dateTime(String(row.at)) }}</span></template>
      <template #cell-userEmail="{ row }">{{ row.userEmail ?? '–' }}</template>
      <template #cell-action="{ row }"><code class="mono">{{ row.action }}</code></template>
      <template #cell-entity="{ row }">{{ row.entity ?? '–' }}</template>
      <template #cell-meta="{ row }">
        <code v-if="row.meta" class="mono meta">{{ JSON.stringify(row.meta) }}</code>
      </template>
    </UiListTable>
  </UiPage>
</template>

<style scoped>
.nowrap {
  white-space: nowrap;
}

.meta {
  overflow-wrap: anywhere;
}
</style>
