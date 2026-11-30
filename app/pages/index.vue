<script setup lang="ts">
const { chf, pct } = useFormat()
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
  <div class="stack">
    <div>
      <h1>Clients</h1>
      <p class="muted">Latest month-end valuation for the clients assigned to you.</p>
    </div>

    <p v-if="error" class="muted" role="alert">The client list could not be loaded.</p>

    <template v-else>
      <div class="grid-4">
        <UiStat label="Clients" :value="String(clients.length)" />
        <UiStat label="Assets under supervision" :value="chf(total)" />
        <UiStat label="Open findings" :value="String(open)" note="Errors and warnings, latest month" />
      </div>

      <UiCard flush>
        <UiTable :columns="columns" :rows="clients" :row-key="(row) => row.id" empty="No clients are assigned to you.">
          <template #code="{ row }">
            <NuxtLink :to="`/clients/${row.id}`" class="client">{{ row.name }}</NuxtLink>
            <div class="muted code">{{ row.code }}</div>
          </template>
          <template #asOf="{ row }">{{ row.asOf ?? '–' }}</template>
          <template #navChf="{ row }">{{ chf(row.navChf) }}</template>
          <template #periodReturn="{ row }">{{ pct(row.periodReturn) }}</template>
          <template #ytdReturn="{ row }">{{ pct(row.ytdReturn) }}</template>
          <template #quality="{ row }">
            <span class="row pills">
              <UiPill v-if="row.errors" tone="crit">{{ row.errors }} error{{ row.errors === 1 ? '' : 's' }}</UiPill>
              <UiPill v-if="row.warnings" tone="warn">
                {{ row.warnings }} warning{{ row.warnings === 1 ? '' : 's' }}
              </UiPill>
              <UiPill v-if="!row.errors && !row.warnings" tone="ok">Clean</UiPill>
            </span>
          </template>
        </UiTable>
      </UiCard>
    </template>
  </div>
</template>

<style scoped>
.client {
  font-weight: 600;
}

.code {
  font-size: 0.82rem;
}

.pills {
  gap: 6px;
}
</style>
