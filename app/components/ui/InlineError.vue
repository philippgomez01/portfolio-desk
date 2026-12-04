<!-- @kit gruppe="Anzeige / Hinweise" zweck="Fehlerzeile unter einem Formular oder Block; rendert nichts, wenn leer." statt="Fehler/Hinweis als Streifen mit Ton und Aktion → UiBanner; Erklärung am Label → UiInputInfo" beispiel="<UiInlineError :message='error' />" -->
<template>
  <p v-if="message || $slots.default" class="ui-inline-error" :class="uiText('small')" role="alert"><slot>{{ message }}</slot></p>
</template>

<script setup lang="ts">
import { uiText } from '../../utils/uiTextRoles'

// Fehlerzeile unter einem Formular/Block; rendert nichts, wenn leer.
defineProps<{ message?: string | null }>()
</script>

<style scoped>
.ui-inline-error { margin: 0; color: var(--error); }
</style>
