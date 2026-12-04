<!-- @kit gruppe="Anzeige / Hinweise" zweck="Kleines Info-Icon mit Tooltip hinter einem Label für Fachbegriffe (info-Prop der Felder)." statt="Sichtbarer Hinweis im Seitenfluss → UiBanner; Fehlerzeile unter Formular → UiInlineError" beispiel="<UiInputInfo info='Erklärung zum Fachbegriff' />" -->
<template>
  <span
    v-if="info"
    class="ui-info"
    role="img"
    tabindex="0"
    v-tooltip="info"
    :aria-label="info"
    @click.stop.prevent
    @mousedown.stop
  ><UiIcon name="info" :size="13" /></span>
</template>

<script setup lang="ts">
// Info-Icon für Feldlabels (`info`-Prop an UiInput/UiInputLabel/Checkbox/Switch).
defineProps<{ info?: string }>()
</script>

<style scoped>
.ui-info {
  display: inline-flex;
  vertical-align: middle;
  margin-left: var(--spacing-xs);
  color: var(--neu);
  cursor: help;
  /* Floating-Label hat pointer-events:none — das Icon bleibt bedienbar */
  pointer-events: auto;
  border-radius: 50%;
}
.ui-info:hover { color: var(--pri); }
.ui-info:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; color: var(--pri); }
</style>
