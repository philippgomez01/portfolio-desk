<!-- @kit gruppe="Diagramme / Charts" zweck="Horizontaler 100-Prozent-Balken: Verteilung mehrerer Anteile, optional mit Legende." statt="Ein einzelner Fortschritt → UiProgress; Kreisanteile → UiDonutChart" beispiel="<UiStackedBar :segments='[{ label: `Offen`, value: 4 }, { label: `Bezahlt`, value: 12 }]' show-legend />" -->
<template>
  <div class="ui-stackedbar">
    <div class="stack-track" :style="{ height: `${height}px` }">
      <div
        v-for="(seg, i) in visibleSegments"
        :key="`${seg.label}-${i}`"
        class="stack-seg"
        :style="{ width: `${seg.pct}%`, background: seg.color }"
        :title="`${seg.label}: ${seg.value}`"
      />
    </div>
    <UiLegend v-if="showLegend" class="stack-legend" :items="legendItems" size="sm" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { uiChartVar } from '../../utils/uiTone'
// Horizontale 100%-Stacked-Verteilung (z.B. Severity critical/high/medium/low).
// Segmente flex-/prozentbasiert, Tooltip nativ via title, Pill-Radius aussen,
// min-width 2px pro Segment > 0. `showLegend` rendert UiLegend darunter.
export interface StackSegment {
  label: string
  value: number
  color?: string
}

const props = withDefaults(defineProps<{
  segments: StackSegment[]
  /** Balkenhöhe in px */
  height?: number
  /** Legende unter dem Balken anzeigen */
  showLegend?: boolean
}>(), {
  height: 10,
  showLegend: false,
})

const total = computed(() =>
  props.segments.reduce((sum, s) => sum + Math.max(0, s.value), 0),
)

const visibleSegments = computed(() => {
  const t = total.value || 1
  return props.segments
    .map((s, i) => ({
      label: s.label,
      value: s.value,
      color: s.color || uiChartVar(i),
      pct: (Math.max(0, s.value) / t) * 100,
    }))
    .filter(s => s.value > 0)
})

const legendItems = computed(() =>
  props.segments.map((s, i) => ({
    label: s.label,
    color: s.color || uiChartVar(i),
    value: s.value,
  })),
)
</script>

<style scoped>
.ui-stackedbar {
  width: 100%;
  min-width: 0;
}
.stack-track {
  display: flex;
  width: 100%;
  border-radius: var(--radius-pill);
  overflow: hidden;
  background: var(--sur);
}
.stack-seg {
  min-width: 2px;
  transition: opacity var(--dur-s) var(--ease);
}
.stack-seg:hover {
  opacity: 0.8;
}
.stack-legend {
  margin-top: var(--space-xxs);
}
</style>
