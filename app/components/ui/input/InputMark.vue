<!-- @kit gruppe="intern" zweck="Teil von UiInput: Autofill-/Geprüft-Marke im Feld (✨-Knopf bzw. grüner Haken)." -->
<template>
  <button v-if="state === 'auto'" type="button" class="ui-input__mark aff-auto" v-tooltip="autoTitle" :aria-label="autoTitle" @mousedown.stop @click.stop.prevent="emit('confirm')"><UiIcon name="sparkles" :size="14" /></button>
  <button v-else-if="state === 'confirmed'" type="button" class="ui-input__mark aff-valid is-btn" v-tooltip="checkTitle" :aria-label="checkTitle" @mousedown.stop @click.stop.prevent="emit('confirm')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg></button>
  <span v-else-if="state === 'valid'" class="ui-input__mark aff-valid" role="img" v-tooltip="checkTitle" :aria-label="checkTitle"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg></span>
</template>

<script setup lang="ts">
// Teil von UiInput: die Marke eines vorausgefüllten (`autofilled`) bzw. geprüften (`valid`) Felds — in der Ruhezeile,
// in der Combobox und am Ende des Standardfelds. ✨ und der Bestätigt-Haken sind Knöpfe (emittieren `confirm`), der
// `valid`-Haken ist nur ein Zeichen. Zustand kommt aus useUiInputMarks.
import type { UiInputMarkState } from '../../../composables/useUiInputMarks'

defineProps<{
  /** Welche Marke: `auto` = ✨, `confirmed` = Haken-Knopf, `valid` = Haken; null = keine. */
  state: UiInputMarkState
  /** Tooltip des ✨. */
  autoTitle?: string
  /** Tooltip des Hakens. */
  checkTitle?: string
}>()

const emit = defineEmits<{
  /** Klick auf ✨ bzw. Bestätigt-Haken. */
  confirm: []
}>()
</script>

<style scoped>
.aff-auto {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  color: var(--pri);
  cursor: pointer;
  /* Klick-Knopf (Autofill bestätigen): native Button-Optik weg */
  padding: 0;
  border: none;
  background: none;
  border-radius: var(--radius-s);
  font: inherit;
}
.aff-auto:hover { background: var(--pri-25); }
.aff-auto:focus-visible, .aff-valid.is-btn:focus-visible { outline: none; box-shadow: var(--focus-ring-input, var(--focus-ring)); }
/* Dauerhafter grüner «geprüft»-Haken (valid / autofillConfirmed) — gleiche Stelle/Grösse wie ✨ */
.aff-valid {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  color: var(--success);
  cursor: help;
}
.aff-valid.is-btn { cursor: pointer; padding: 0; border: none; background: none; border-radius: var(--radius-s); font: inherit; }
.aff-valid.is-btn:hover { background: var(--success-25); }
</style>
