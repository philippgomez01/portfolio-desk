<!-- @kit gruppe="intern" zweck="Teil von UiInputDatePicker: Schnellwahl-Chip (Heute/Morgen … bzw. Uhrzeiten)." -->
<template>
  <!-- lint-conventions: ok — Schnellwahl-Chip im Datepicker -->
  <button type="button" class="ui-date-chip dp-chip" :class="[uiText('meta'), { 'dp-chip--sm': small, 'is-on': on }]" :disabled="disabled"><slot /></button>
</template>

<script setup lang="ts">
import { uiText } from '../../../utils/uiTextRoles'

// Chip der Schnellwahl (Tage) und der Uhrzeit-Schnellwahl (`small`, gewählte Zeit `on`). Klick fällt als natives
// `click` an den Knopf durch.
defineProps<{
  /** Kleiner Chip mit Ziffern gleicher Breite (Uhrzeiten). */
  small?: boolean
  /** Gewählt (gefüllt). */
  on?: boolean
  disabled?: boolean
}>()
</script>

<style scoped>
.dp-chip {
  height: 26px;
  padding: 0 var(--space-xs);
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--neu);
  cursor: pointer;
  transition: background 100ms, color 100ms, border-color 100ms;
}
.dp-chip:hover:not(:disabled) { background: var(--pri-25); color: var(--neu); border-color: var(--neu-50); }
.dp-chip:disabled { opacity: 0.35; cursor: not-allowed; }
.dp-chip.is-on { background: var(--pri); border-color: var(--pri); color: var(--sur); }
.dp-chip--sm { height: 24px; padding: 0 var(--spacing-xs); font-variant-numeric: tabular-nums; }
.dp-chip:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
