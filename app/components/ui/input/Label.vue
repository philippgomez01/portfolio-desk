<!-- @kit gruppe="Inputs / Label" zweck="Beschriftung eines Steuerelements mit Pflicht-Stern und optionalem Info-Icon." statt="Felder (UiInput, Select …) bringen ihr Floating-Label selbst mit; UiInputLabel nur für eigene Steuerelemente" beispiel="<UiInputLabel label='Name' required info='So steht es auf der Rechnung' />" -->
<template>
  <span class="ui-label" :class="uiText('label')">
    <slot>{{ label }}</slot><span v-if="required" class="req" aria-hidden="true">*</span><UiInputInfo :info="info" />
  </span>
</template>

<script setup lang="ts">
import { uiText } from '../../../utils/uiTextRoles'

defineProps<{
  label?: string
  required?: boolean
  /** Kurze Erklärung (Fachbegriff): kleines Info-Icon mit Tooltip hinter dem Label. */
  info?: string
}>()
</script>

<style scoped>
.ui-label {
  color: var(--neu);
}
.req { color: var(--error); margin-left: 2px; }
</style>
