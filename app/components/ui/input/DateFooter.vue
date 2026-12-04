<!-- @kit gruppe="intern" zweck="Teil der Datums-Picker: Fusszeile des Popovers (links Inhalt, Abstandhalter, rechts Aktionen)." -->
<template>
  <div class="ui-date-footer" :class="`${prefix}-footer`">
    <slot />
    <span :class="`${prefix}-foot-spacer`" />
    <slot name="actions" />
  </div>
</template>

<script setup lang="ts">
// Gemeinsamer Fuss von UiInputDatePicker (`dp`: Löschen | Heute, Fertig) und UiInputDateRangePicker (`dr`:
// Zusammenfassung | Abbrechen, Aktualisieren). Knöpfe: DateFootButton.
defineProps<{
  /** Klassen-Präfix des Pickers: `dp` (Datum) oder `dr` (Zeitraum). */
  prefix: 'dp' | 'dr'
}>()

defineSlots<{
  default?: () => unknown
  actions?: () => unknown
}>()
</script>

<style scoped>
.dp-footer, .dr-footer {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  margin-top: var(--space-xs);
  padding-top: var(--space-xs);
  border-top: 1px solid var(--neu-25);
}
.dp-foot-spacer, .dr-foot-spacer { flex: 1; }
</style>
