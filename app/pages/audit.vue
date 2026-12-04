<script setup lang="ts">
const { dateTime } = useFormat()
const { data, error } = await useFetch('/api/audit')

const columns = [
  { key: 'at', label: 'When' },
  { key: 'userEmail', label: 'Who' },
  { key: 'action', label: 'Action' },
  { key: 'entity', label: 'Subject' },
  { key: 'meta', label: 'Details' },
]
</script>

<template>
  <UiPage
    title="Audit log"
    subtitle="The 200 most recent entries. The table is append-only: the database rejects any change or deletion."
  >
    <UiInlineError v-if="error" message="The audit log could not be loaded." />

    <div v-else>
      <UiDataTable :columns="columns" :rows="data?.entries ?? []" empty-text="No entries yet." empty-icon="history">
        <template #cell-at="{ row }"><span class="nowrap tnum">{{ dateTime(String(row.at)) }}</span></template>
        <template #cell-userEmail="{ row }">{{ row.userEmail ?? '–' }}</template>
        <template #cell-action="{ row }"><code class="mono">{{ row.action }}</code></template>
        <template #cell-entity="{ row }">{{ row.entity ?? '–' }}</template>
        <template #cell-meta="{ row }">
          <code v-if="row.meta" class="mono meta">{{ JSON.stringify(row.meta) }}</code>
        </template>
      </UiDataTable>
    </div>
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
