<script setup lang="ts">
const { severityTone, checkLabel } = useFormat()
const { data, error } = await useFetch('/api/quality')

const issues = computed(() => data.value?.issues ?? [])
const latest = computed(() => issues.value[0]?.asOf ?? null)
const scope = ref('latest')
const shown = computed(() =>
  scope.value === 'latest' ? issues.value.filter((i) => i.asOf === latest.value) : issues.value,
)

const tabs = computed(() => [
  { id: 'latest', label: 'Latest month' },
  { id: 'all', label: 'All months', count: issues.value.length },
])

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
  <UiPage
    title="Data quality"
    subtitle="Findings are computed in the database from the custody data on every request. Nothing is corrected automatically."
  >
    <template v-if="!error" #toolbar>
      <UiTabs v-model="scope" :tabs="tabs" />
    </template>

    <UiInlineError v-if="error" message="The findings could not be loaded." />

    <div v-else>
      <UiDataTable
        :columns="columns"
        :rows="shown"
        :row-key="(_row, index) => index"
        empty-text="No findings."
        empty-icon="check-circle"
      >
        <template #cell-severity="{ row }">
          <UiPill :tone="severityTone(row.severity)" dot>{{ row.severity.toLowerCase() }}</UiPill>
        </template>
        <template #cell-clientCode="{ row }">
          <NuxtLink class="nowrap" :to="`/clients/${row.clientId}`">{{ row.clientCode }}</NuxtLink>
        </template>
        <template #cell-asOf="{ row }"><span class="nowrap tnum">{{ row.asOf }}</span></template>
        <template #cell-checkCode="{ row }">{{ checkLabel(row.checkCode) }}</template>
        <template #cell-instrument="{ row }">
          {{ row.instrument }}
          <div class="small">{{ row.custodian }}</div>
        </template>
      </UiDataTable>
    </div>
  </UiPage>
</template>

<style scoped>
.nowrap {
  white-space: nowrap;
}
</style>
