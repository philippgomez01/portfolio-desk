<!-- @kit gruppe="intern" zweck="Teil der Datums-Picker: Text-Knopf im Fuss (Löschen, Heute, Abbrechen; gefüllt: Fertig, Aktualisieren)." -->
<template>
  <!-- lint-conventions: ok — Fussaktion im Datums-Picker -->
  <button type="button" class="ui-date-foot-button" :class="[uiText('small'), `${prefix}-foot-btn`, variant && `${prefix}-foot-${variant}`]" :disabled="disabled"><slot /></button>
</template>

<script setup lang="ts">
import { uiText } from '../../../utils/uiTextRoles'

// Knopf im Fuss der Datums-Picker. `variant`: `done` = gefüllt (Fertig/Aktualisieren), `clear` = neutral (Löschen,
// nur `dp`). Klick fällt als natives `click` an den Knopf durch. Der Zeitraum-Picker (`dr`) hat mehr Innenabstand.
defineProps<{
  /** Klassen-Präfix des Pickers: `dp` (Datum) oder `dr` (Zeitraum). */
  prefix: 'dp' | 'dr'
  /** Art: `done` gefüllt, `clear` neutral; ohne = Text-Knopf in Primärfarbe. */
  variant?: 'done' | 'clear'
  disabled?: boolean
}>()
</script>

<style scoped>
.dp-foot-btn, .dr-foot-btn {
  border: none;
  background: none;
  border-radius: var(--radius-s);
  color: var(--pri);
  cursor: pointer;
  transition: background 100ms;
}
.dp-foot-btn { padding: 5px var(--space-xs); }
.dr-foot-btn { padding: var(--spacing-xs) var(--space-m); }
.dp-foot-btn:hover:not(:disabled), .dr-foot-btn:hover:not(:disabled) { background: var(--pri-25); }
.dp-foot-btn:disabled, .dr-foot-btn:disabled { opacity: 0.35; cursor: default; }
.dp-foot-clear { color: var(--neu); }
.dp-foot-done, .dr-foot-done { background: var(--pri); color: var(--sur); }
.dp-foot-done:hover:not(:disabled), .dr-foot-done:hover:not(:disabled) { background: var(--pri-75); }
.dp-foot-btn:focus-visible, .dr-foot-btn:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
