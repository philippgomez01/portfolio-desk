<script setup lang="ts">
import type { UiListTableColumn } from '~/utils/uiListTypes'

const props = defineProps<{ clientId: string; asOf: string }>()
const { pct, num, assetClass } = useFormat()

const { data, pending, error } = useFetch(() => `/api/clients/${props.clientId}/risk`, {
  query: computed(() => ({ asOf: props.asOf })),
  lazy: true,
})

const s = computed(() => data.value?.summary ?? null)
const series = computed(() => data.value?.series ?? [])
const labels = computed(() => series.value.map((p) => p.asOf.slice(0, 7)))

// Charts show percent; the figures themselves come from v_client_risk_series.
const toPct = (v: number) => Math.round(v * 10000) / 100
const cumulative = computed(() => [
  { label: 'Portfolio', values: series.value.map((p) => toPct(p.cumulativeReturn)), color: 'var(--pri)' },
  { label: 'Benchmark', values: series.value.map((p) => toPct(p.benchmarkCumulativeReturn)), color: 'var(--neu-50)' },
])
const drawdown = computed(() => [
  { label: 'Drawdown', values: series.value.map((p) => toPct(p.drawdown)), color: 'var(--pri)' },
])

const tone = (v: number | null | undefined) => (v === null || v === undefined || v === 0 ? 'neutral' : v > 0 ? 'success' : 'error')

const contributions = useTableView(() => data.value?.contributions ?? [], {
  sort: 'ytd',
  dir: 'desc',
  label: (row, key) => (key === 'assetClass' ? assetClass(row.assetClass) : String(row[key as keyof typeof row] ?? '–')),
})
const columns: UiListTableColumn[] = [
  { key: 'assetClass', label: 'Asset class', sortable: true, mobile: 'main', width: '2fr' },
  { key: 'month', label: 'Month', sortable: true, firstDir: 'desc', align: 'right' },
  { key: 'ytd', label: 'Year to date', sortable: true, firstDir: 'desc', align: 'right' },
]
</script>

<template>
  <div class="stack">
    <UiInlineError v-if="error" message="Risk figures could not be loaded." />
    <UiSkeletonCard v-else-if="pending && !data" />
    <UiEmptyState v-else-if="!s" card icon="chart" title="Not enough history for risk figures" />

    <template v-else>
      <div class="grid-4">
        <UiStatCard
          label="Return, full history"
          :value="pct(s.totalReturn)"
          :tone="tone(s.totalReturn)"
          :sub="`Benchmark ${pct(s.benchmarkTotalReturn)} · ${s.months} months`"
        />
        <UiStatCard label="Volatility, annualised" :value="pct(s.volatility, false)" :sub="`Benchmark ${pct(s.benchmarkVolatility, false)}`" />
        <UiStatCard label="Maximum drawdown" :value="pct(s.maxDrawdown)" :tone="tone(s.maxDrawdown)" sub="From the running peak" />
        <UiStatCard
          label="Tracking error"
          :value="pct(s.trackingError, false)"
          :sub="`Information ratio ${num(s.informationRatio)}`"
        />
      </div>
      <div class="grid-4">
        <UiStatCard label="Beta to benchmark" :value="num(s.beta)" sub="Regression slope" />
        <UiStatCard label="Correlation" :value="num(s.correlation)" />
        <UiStatCard label="Best month" :value="pct(s.bestMonth)" :tone="tone(s.bestMonth)" />
        <UiStatCard label="Worst month" :value="pct(s.worstMonth)" :tone="tone(s.worstMonth)" />
      </div>

      <UiCard pad="lg">
        <UiSectionHeader title="Cumulative return, %" :subtitle="s.benchmark ? `Against ${s.benchmark}` : 'No benchmark assigned'" />
        <UiLegend :items="cumulative.map((c) => ({ label: c.label, color: c.color }))" />
        <UiLineChart :series="cumulative" :labels="labels" :height="220" :fill="false" :baseline-zero="false" />
      </UiCard>

      <div class="grid-2">
        <UiCard pad="lg">
          <UiSectionHeader title="Drawdown, %" subtitle="Distance from the highest value so far" />
          <UiLineChart :series="drawdown" :labels="labels" :height="180" :baseline-zero="false" />
        </UiCard>

        <UiCard pad="lg">
          <UiSectionHeader
            title="Contribution to return"
            :subtitle="`By asset class, ${asOf}. The contributions of a month add up to the portfolio return.`"
          />
          <UiListTable
            v-model:sort="contributions.sort.value"
            v-model:dir="contributions.dir.value"
            v-model:filters="contributions.filters.value"
            :columns="columns"
            :rows="contributions.shown.value"
            row-key="assetClass"
            :labels="TABLE_LABELS"
            empty-text="No contributions for this date."
          >
            <template #cell-assetClass="{ row }">{{ assetClass(row.assetClass) }}</template>
            <template #cell-month="{ row }">
              <UiPill size="sm" :tone="tone(row.month)">{{ pct(row.month) }}</UiPill>
            </template>
            <template #cell-ytd="{ row }">
              <UiPill size="sm" :tone="tone(row.ytd)">{{ pct(row.ytd) }}</UiPill>
            </template>
          </UiListTable>
        </UiCard>
      </div>

      <p class="small">
        Monthly returns are flow-adjusted (Modified Dietz). Volatility and tracking error are annualised from monthly
        figures. Beta and correlation come from PostgreSQL's regression aggregates over the same months. The benchmark
        is hedged to CHF.
      </p>
    </template>
  </div>
</template>

<style scoped>
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-m);
}

@media (max-width: 960px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
