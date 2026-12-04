<!-- @kit gruppe="Diagramme / Kennzahlen" zweck="Einzelne Kennzahl-Karte: Icon, grosse Zahl, Label und Unterzeile." statt="Mehrere Kennzahlen in einer Zeile → UiStatStrip; Schlüssel/Wert-Liste → UiKeyValue" beispiel="<UiStatCard label='Umsatz' :value='12400' unit='CHF' sub='+8 % zum Vormonat' icon='chart' />" -->
<template>
  <div class="ui-stat-card" :class="{ 'is-clickable': clickable }">
    <div v-if="icon" class="stat-icon" :class="toneClass">
      <UiIcon :name="icon" :size="18" />
    </div>
    <div class="stat-body">
      <UiStatValue class="stat-value" :class="uiText('kpi-large')" :value="value" :unit="unit" :tone="tone" />
      <div class="stat-label" :class="uiText('small')">{{ label }}</div>
      <div v-if="sub || $slots.sub" class="stat-sub" :class="uiText('meta')"><slot name="sub">{{ sub }}</slot></div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Vertikale KPI-Karte (Icon + grosse Zahl + Label + optional Sub).
// Ergänzt UiStatStrip (horizontales Zellen-Grid) für einzelne/gerasterte Karten.
import { computed } from 'vue'
import UiStatValue from './StatValue.vue'
import { uiStatToneClass } from '../../utils/uiStat'
import { uiText } from '../../utils/uiTextRoles'

const props = defineProps<{
  label: string
  value: string | number
  unit?: string
  sub?: string
  icon?: string
  /** Farbe von Icon und Zahl; `neutral` = ohne Farbe (wie weglassen). @deprecated `danger` — nutze 'error' (rendert gleich). */
  tone?: 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'danger'
  clickable?: boolean
}>()

// Soll-Werte auf bestehende Klassen: `error` → `tone-danger`, `neutral` → keine Klasse.
const toneClass = computed(() => uiStatToneClass(props.tone))
</script>

<style scoped>
.ui-stat-card {
  display: flex;
  align-items: flex-start;
  gap: var(--space-s);
  padding: var(--space-m);
  background: var(--sur);
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-m);
}
.ui-stat-card.is-clickable { cursor: pointer; transition: border-color var(--transition), box-shadow var(--transition); }
.ui-stat-card.is-clickable:hover { border-color: var(--neu-50); box-shadow: var(--shadow-s); }
.stat-icon {
  display: inline-flex; align-items: center; justify-content: center;
  width: 34px; height: 34px; flex-shrink: 0;
  border-radius: var(--radius-s);
  background: var(--pri-25);
  color: var(--neu);
}
.stat-icon.tone-success { background: var(--success-25); color: var(--success); }
.stat-icon.tone-warning { background: var(--warning-25); color: var(--warning); }
.stat-icon.tone-danger  { background: var(--error-25);  color: var(--error); }
.stat-icon.tone-info    { background: var(--info-25);    color: var(--info); }
.stat-body { min-width: 0; }
.stat-value {
  font-family: var(--font-heading);
  color: var(--neu);
  font-variant-numeric: tabular-nums;
}
.stat-value.tone-success { color: var(--success); }
.stat-value.tone-warning { color: var(--warning); }
.stat-value.tone-danger  { color: var(--error); }
.stat-value.tone-info    { color: var(--info); }
.stat-label { margin-top: var(--space-xxxs); color: var(--neu); }
.stat-sub { margin-top: var(--space-xxs); color: var(--neu); }
</style>
