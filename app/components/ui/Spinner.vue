<!-- @kit gruppe="Anzeige / Spinner" zweck="Drehender Lade-Indikator, wenn Dauer und Form unbekannt sind." statt="Bekannter Fortschritt → UiProgress; Platzhalter in Inhaltsform → UiSkeleton; Erst-Load einer Fläche → UiViewGate" beispiel="<UiSpinner size='md' label='Lädt' />" -->
<template>
  <span class="ui-spinner spinner" :class="[`spinner-${size}`, { 'spinner-inherit': tone === 'inherit' }]" role="status" :aria-label="label">
    <UiIcon name="loader" :size="iconSize" class="spinner-icon" />
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  /** `xs` = 10px (z. B. in Häkchen-Feldern). Default unverändert `md`. */
  size?: 'xs' | 'sm' | 'md' | 'lg'
  /** `neutral` (Default) = `--neu`; `inherit` = erbt die Textfarbe der Umgebung.
   *  @deprecated `default` — nutze 'neutral' (wirkt gleich). */
  tone?: 'neutral' | 'inherit' | 'default'
  /** Screenreader-Label */
  label?: string
}>(), {
  size: 'md',
  tone: 'neutral',
  label: 'Lädt…',
})

const iconSize = computed(() => ({ xs: 10, sm: 14, md: 20, lg: 28 })[props.size])
</script>

<style scoped>
.spinner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--neu);
}
.spinner-icon { animation: wspin 800ms linear infinite; display: block; }
.spinner-inherit { color: inherit; }
</style>
