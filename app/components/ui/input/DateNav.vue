<!-- @kit gruppe="intern" zweck="Teil der Datums-Picker: Kopf mit Pfeil zurück, Monat/Jahr-Beschriftung (öffnet die Monats-/Jahreswahl) und Pfeil weiter." -->
<template>
  <div class="ui-date-nav" :class="`${prefix}-nav`">
    <span v-if="ghostPrev" :class="[`${prefix}-nav-btn`, `${prefix}-nav-ghost`]" />
    <!-- lint-conventions: ok — Navigationspfeil im Datums-Picker -->
    <button v-else type="button" :class="`${prefix}-nav-btn`" :title="month ? 'Vorheriger Monat' : undefined" :aria-label="month ? 'Vorheriger Monat' : 'Zurück'" @click="emit('prev')"><UiIcon name="chevron-left" :size="16" /></button>
    <!-- lint-conventions: ok — Monats-/Jahresauswahl im Datums-Picker -->
    <button type="button" :class="[uiText('body-strong'), `${prefix}-month-label`]" @click="emit('label')">
      {{ label }}<UiIcon name="chevron-down" :size="13" />
    </button>
    <span v-if="ghostNext" :class="[`${prefix}-nav-btn`, `${prefix}-nav-ghost`]" />
    <!-- lint-conventions: ok — Navigationspfeil im Datums-Picker -->
    <button v-else type="button" :class="`${prefix}-nav-btn`" :title="month ? 'Nächster Monat' : undefined" :aria-label="month ? 'Nächster Monat' : 'Weiter'" @click="emit('next')"><UiIcon name="chevron-right" :size="16" /></button>
  </div>
</template>

<script setup lang="ts">
import { uiText } from '../../../utils/uiTextRoles'

// Gemeinsamer Kopf von UiInputDatePicker (`dp`) und UiInputDateRangePicker (`dr`) — im Tagesraster (`month`:
// «Vorheriger/Nächster Monat» mit Tooltip) und in der Monats-/Jahreswahl («Zurück»/«Weiter»). Im Zeitraum-Picker
// mit zwei Monaten steht statt eines Pfeils ein leerer Platzhalter (`ghostPrev`/`ghostNext`).
defineProps<{
  /** Klassen-Präfix des Pickers: `dp` (Datum) oder `dr` (Zeitraum). */
  prefix: 'dp' | 'dr'
  /** Beschriftung der Mitte, z. B. «Februar 2024», «2024» oder «2019–2030». */
  label: string | number
  /** Kopf des Tagesrasters: Pfeile blättern Monate (Tooltip «Vorheriger/Nächster Monat»). */
  month?: boolean
  /** Leerer Platz statt des Pfeils zurück. */
  ghostPrev?: boolean
  /** Leerer Platz statt des Pfeils weiter. */
  ghostNext?: boolean
}>()

const emit = defineEmits<{ prev: []; next: []; label: [] }>()
</script>

<style scoped>
.dp-nav, .dr-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--spacing-xs); }
.dp-nav-btn, .dr-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  background: none;
  border-radius: var(--radius-s);
  color: var(--neu);
  cursor: pointer;
  transition: background 100ms, color 100ms;
}
.dp-nav-btn:hover, .dr-nav-btn:hover { background: var(--pri-25); color: var(--neu); }
.dr-nav-ghost { cursor: default; pointer-events: none; }
.dp-month-label, .dr-month-label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xxs);
  padding: var(--space-xxs) var(--space-xs);
  border: none;
  background: none;
  border-radius: var(--radius-s);
  color: var(--neu);
  cursor: pointer;
  transition: background 100ms;
}
.dp-month-label:hover, .dr-month-label:hover { background: var(--pri-25); }
.dp-nav-btn:focus-visible, .dp-month-label:focus-visible,
.dr-nav-btn:focus-visible, .dr-month-label:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
