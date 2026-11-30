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
  <div class="stack">
    <div>
      <h1>Audit log</h1>
      <p class="muted">
        The 200 most recent entries. The table is append-only: the database rejects any change or deletion.
      </p>
    </div>

    <p v-if="error" class="muted" role="alert">The audit log could not be loaded.</p>

    <UiCard v-else flush>
      <UiTable :columns="columns" :rows="data?.entries ?? []" :row-key="(row) => row.id" empty="No entries yet.">
        <template #at="{ row }"><span class="nowrap num">{{ dateTime(String(row.at)) }}</span></template>
        <template #userEmail="{ row }">{{ row.userEmail ?? '–' }}</template>
        <template #action="{ row }"><code>{{ row.action }}</code></template>
        <template #entity="{ row }">
          <span v-if="row.entity">{{ row.entity }}</span>
          <span v-else>–</span>
        </template>
        <template #meta="{ row }">
          <code v-if="row.meta" class="meta">{{ JSON.stringify(row.meta) }}</code>
        </template>
      </UiTable>
    </UiCard>
  </div>
</template>

<style scoped>
.nowrap {
  white-space: nowrap;
}

code {
  font-family: var(--mono);
  font-size: 0.85rem;
}

.meta {
  color: var(--text-2);
  overflow-wrap: anywhere;
}
</style>
