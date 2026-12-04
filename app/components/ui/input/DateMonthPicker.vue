<!-- @kit gruppe="intern" zweck="Teil der Datums-Picker: Monats- und Jahreswahl (Kopf mit Jahr + Raster aus 12 Monaten bzw. 12 Jahren)." -->
<template>
  <div class="ui-date-month-picker" :class="`${prefix}-month-picker`">
    <DateNav :prefix="prefix" :label="navLabel" @prev="emit('step', -1)" @next="emit('step', 1)" @label="emit('toggle-years')" />
    <div v-if="showYears" :class="`${prefix}-month-grid`">
      <!-- lint-conventions: ok — Jahreskachel im Datums-Picker -->
      <button v-for="n in 12" :key="n" type="button" :class="[`${prefix}-month-btn`, { 'is-current': yearGridStart + n - 1 === year }, (yearGridStart + n - 1 === year) ? uiText('small-strong') : uiText('small')]" @click="emit('select-year', yearGridStart + n - 1)">{{ yearGridStart + n - 1 }}</button>
    </div>
    <div v-else :class="`${prefix}-month-grid`">
      <!-- lint-conventions: ok — Monatskachel im Datums-Picker -->
      <button v-for="(m, i) in UI_DATE_MONTHS_SHORT" :key="i" type="button" :class="[`${prefix}-month-btn`, { 'is-current': i === currentMonth, 'is-today': i === today.getMonth() && year === today.getFullYear() }, (i === currentMonth) ? uiText('small-strong') : uiText('small')]" @click="emit('select-month', i)">{{ m }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
// Gemeinsame Monats-/Jahreswahl von UiInputDatePicker (`dp`, 3 Spalten) und UiInputDateRangePicker (`dr`,
// 4 Spalten). Zustand hält `useUiDatePickerMonthYear` im Picker; dieses Teil zeigt nur an und meldet Klicks.
import { UI_DATE_MONTHS_SHORT } from '../../../utils/uiDatePicker'
import DateNav from './DateNav.vue'
import { uiText } from '../../../utils/uiTextRoles'

defineProps<{
  /** Klassen-Präfix des Pickers: `dp` (Datum) oder `dr` (Zeitraum). */
  prefix: 'dp' | 'dr'
  /** Jahr der Monatskacheln. */
  year: number
  /** Beschriftung des Kopfs (Jahr bzw. Jahresspanne). */
  navLabel: string | number
  /** Jahresraster statt Monatsraster. */
  showYears?: boolean
  /** Erstes Jahr im Jahresraster. */
  yearGridStart: number
  /** Monat (0–11), der als gewählt markiert ist; -1 = keiner. */
  currentMonth: number
  today: Date
}>()

const emit = defineEmits<{ step: [delta: 1 | -1]; 'toggle-years': []; 'select-year': [year: number]; 'select-month': [month: number] }>()
</script>

<style scoped>
.dp-month-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--spacing-xs); padding-top: var(--spacing-xs); }
.dr-month-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--spacing-xs); padding-top: var(--spacing-xs); }
.dp-month-btn, .dr-month-btn {
  padding: var(--space-s) var(--space-xxs);
  border: 1px solid transparent;
  background: none;
  border-radius: var(--radius-m);
  color: var(--neu);
  cursor: pointer;
  transition: background 100ms;
}
.dp-month-btn:hover, .dr-month-btn:hover { background: var(--pri-25); }
.dp-month-btn.is-today:not(.is-current), .dr-month-btn.is-today:not(.is-current) { border-color: var(--pri); color: var(--pri); }
.dp-month-btn.is-current, .dr-month-btn.is-current { background: var(--pri); color: var(--sur); }
.dp-month-btn:focus-visible, .dr-month-btn:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
