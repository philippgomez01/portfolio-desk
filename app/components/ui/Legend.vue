<!-- @kit gruppe="Diagramme / Charts" zweck="Farb-Legende zu Charts: Farbbox, Label und optionaler Wert in einer Reihe." beispiel="<UiLegend :items='[{ label: `Offen`, value: 4 }, { label: `Bezahlt`, value: 12 }]' />" -->
<template>
  <div class="ui-legend" :class="`size-${size}`">
    <div v-for="(it, i) in items" :key="`${it.label}-${i}`" class="legend-item">
      <span class="legend-swatch" :style="{ background: it.color || defaultColor(i) }" />
      <span class="legend-label" :class="size === 'sm' ? uiText('meta') : uiText('small')">{{ it.label }}</span>
      <span v-if="it.value !== undefined" class="legend-value" :class="size === 'sm' ? uiText('meta') : uiText('small')">{{ it.value }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { uiChartVar } from '../../utils/uiTone'
import { uiText } from '../../utils/uiTextRoles'
// Farb-Legende für Charts: Flex-Wrap-Reihe aus Farbbox + Label + optionalem Wert.
// Fehlende Farben werden zyklisch aus --pri..4 vergeben.
export interface LegendItem {
  label: string
  color?: string
  value?: number | string
}

withDefaults(defineProps<{
  items: LegendItem[]
  size?: 'sm' | 'md'
}>(), {
  size: 'sm',
})

function defaultColor(i: number) {
  return uiChartVar(i)
}
</script>

<style scoped>
.ui-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xxxs) var(--space-s);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xxs);
  min-width: 0;
}
.legend-swatch {
  width: 10px;
  height: 10px;
  border-radius: var(--radius-s);
  flex-shrink: 0;
}
.legend-label {
  color: var(--neu);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.legend-value {
  color: var(--neu);
  font-family: var(--font-code);
  font-variant-numeric: tabular-nums;
}
</style>
