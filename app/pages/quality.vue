<script setup lang="ts">
const { severityTone, checkLabel } = useFormat()
const { data, error } = await useFetch('/api/quality')

const issues = computed(() => data.value?.issues ?? [])
const latest = computed(() => issues.value[0]?.asOf ?? null)
const onlyLatest = ref('latest')
const shown = computed(() =>
  onlyLatest.value === 'latest' ? issues.value.filter((i) => i.asOf === latest.value) : issues.value,
)

const columns = [
  { key: 'severity', label: 'Severity' },
  { key: 'clientCode', label: 'Client' },
  { key: 'asOf', label: 'Valued on' },
  { key: 'checkCode', label: 'Check' },
  { key: 'instrument', label: 'Position' },
  { key: 'detail', label: 'Finding' },
]
</script>

<template>
  <div class="stack">
    <div>
      <h1>Data quality</h1>
      <p class="muted">
        Findings are computed in the database from the custody data on every request. Nothing is corrected
        automatically.
      </p>
    </div>

    <p v-if="error" class="muted" role="alert">The findings could not be loaded.</p>

    <UiCard v-else flush>
      <template #actions>
        <UiTabs
          v-model="onlyLatest"
          :tabs="[
            { key: 'latest', label: 'Latest month' },
            { key: 'all', label: 'All months', count: issues.length },
          ]"
        />
      </template>
      <UiTable :columns="columns" :rows="shown" empty="No findings.">
        <template #severity="{ row }">
          <UiPill :tone="severityTone(row.severity)">{{ row.severity.toLowerCase() }}</UiPill>
        </template>
        <template #clientCode="{ row }">
          <NuxtLink :to="`/clients/${row.clientId}`">{{ row.clientCode }}</NuxtLink>
        </template>
        <template #checkCode="{ row }">{{ checkLabel(row.checkCode) }}</template>
        <template #instrument="{ row }">
          {{ row.instrument }}
          <div class="muted small">{{ row.custodian }}</div>
        </template>
      </UiTable>
    </UiCard>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.82rem;
}
</style>
