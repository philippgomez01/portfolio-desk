<script setup lang="ts">
const { chf, num, pct } = useFormat()
const { data, error } = await useFetch('/api/clients')

const clients = computed(() => data.value?.clients ?? [])
const total = computed(() => clients.value.reduce((sum, c) => sum + (c.navChf ?? 0), 0))
const open = computed(() => clients.value.reduce((sum, c) => sum + c.errors + c.warnings, 0))

const columns = [
  { key: 'code', label: 'Client' },
  { key: 'asOf', label: 'Valued on' },
  { key: 'navChf', label: 'Net asset value', align: 'right' as const },
  { key: 'periodReturn', label: 'Month', align: 'right' as const },
  { key: 'ytdReturn', label: 'Year to date', align: 'right' as const },
  { key: 'quality', label: 'Data quality' },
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

      <div>
        <UiDataTable :columns="columns" :rows="clients" empty-text="No clients are assigned to you.">
          <template #cell-code="{ row }">
            <NuxtLink :to="`/clients/${row.id}`" class="client">{{ row.name }}</NuxtLink>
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
        </UiDataTable>
      </div>
    </div>
  </UiPage>
</template>

<style scoped>
.client {
  font-weight: var(--font-weight-semibold);
}

.pills {
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-xxs);
}
</style>
