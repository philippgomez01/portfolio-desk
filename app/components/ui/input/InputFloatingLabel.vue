<!-- @kit gruppe="intern" zweck="Teil von UiInput: schwebendes Label im Feldrahmen (ruht wie ein Platzhalter, hebt sich auf die Rahmenlinie)." -->
<template>
  <span class="ui-input__floating-label floating-label" :class="[{ 'is-raised': raised }, raised ? uiText('label') : uiText('value')]">
    {{ label }}<span v-if="required" class="req" aria-hidden="true">*</span><UiInputInfo :info="info" />
  </span>
</template>

<script setup lang="ts">
import { uiText } from '../../../utils/uiTextRoles'

// Teil von UiInput: das Floating-Label der Felder (Standard, Combobox, Datum). Ruht mittig wie ein Platzhalter, solange
// das Feld leer und ohne Fokus ist; angehoben sitzt es auf der Rahmenlinie (Hintergrund-Flicken schneidet den Rahmen).
// Grösse/Fehler/Autofill/Textarea steuern die Klassen der umgebenden Feld-Hülle (.field, .wrap-shell).
defineProps<{
  label?: string
  required?: boolean
  /** Kurze Erklärung zum Label: Info-Icon mit Tooltip. */
  info?: string
  /** Angehoben (Fokus, Wert, Select/Farbe/Datum, linke Beigabe). */
  raised?: boolean
}>()
</script>

<style scoped>
.floating-label {
  font-family: var(--font-label);
  position: absolute;
  /* text start must line up exactly with .ctrl's padding-left — subtract our
     own left padding so the visible glyph, not the box edge, aligns */
  left: calc(var(--space-m) - var(--space-xxxs));
  top: 50%;
  transform: translateY(-50%);
  max-width: calc(100% - var(--space-m) - var(--_lab-r, var(--space-m)) - 4px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0 var(--space-xxxs);
  color: var(--neu);
  background: transparent;
  pointer-events: none;
  transition: top 140ms ease, font-size 140ms ease, color 140ms ease, background-color 140ms ease;
}
.floating-label.is-raised {
  /* angehoben liegt es auf der Rahmenlinie — dort ist rechts nichts im Weg */
  max-width: calc(100% - 2 * var(--space-m) - 4px);
  z-index: 1;
  top: 0;
  color: var(--neu);
  background: linear-gradient(to bottom, transparent 50%, var(--sur) 50%);
}
.field.has-error .floating-label.is-raised { color: var(--error); }
.floating-label .req { color: var(--error); margin-left: 2px; }
.field.size-sm .floating-label:not(.is-raised) { font-size: var(--p-s); left: calc(var(--space-s) - var(--space-xxxs)); }
.field.size-touch .floating-label:not(.is-raised) { font-size: var(--font-size-touch); left: calc(var(--spacing-md2) - var(--space-xxxs)); }
.field.size-touch .floating-label.is-raised { font-size: var(--p-s); }
/* Textarea: Ruhe-Label sitzt oben (wie die erste Zeile), nicht mittig in der Fläche. */
.wrap-shell:has(.is-textarea) .floating-label:not(.is-raised) {
  top: calc(var(--space-s) + 0.5em + 0.7em);
}
/* Label liegt halb auf dem Rand: obere Hälfte = transparent (echter Grund), untere = getönte Box → keine Lücke */
.wrap-shell.is-autofilled .floating-label.is-raised {
  background: linear-gradient(to bottom, transparent 50%, var(--_af-bg) 50%);
}
</style>
