<!-- @kit gruppe="intern" zweck="Teil von UiInput: gewählte Werte einer Mehrfach-Combobox als entfernbare Chips unter dem Feld." -->
<template>
  <div class="ui-input__combo-chips combo-chips" @mousedown.stop @click.stop>
    <span v-for="v in values" :key="v" class="combo-chip" :class="uiText('meta')">
      {{ uiInputComboLabelOf(labels, v) }}
      <button
        type="button"
        class="combo-chip-x"
        :disabled="disabled"
        v-tooltip="'Entfernen'"
        aria-label="Entfernen"
        @click="emit('remove', v)"
      >
        <UiIcon name="x" :size="11" />
      </button>
    </span>
  </div>
</template>

<script setup lang="ts">
// Teil von UiInput (type="combobox" + multi): je gewählter Wert ein Chip mit Label und ×. Entfernen meldet `remove`,
// den neuen Wert setzt UiInput.
import { computed } from 'vue'
import { uiInputComboLabelOf, uiInputComboLabels } from '../../../utils/uiInputCombo'
import type { SelectOption } from './Input.vue'
import { uiText } from '../../../utils/uiTextRoles'

const props = defineProps<{
  /** Gewählte Werte (Reihenfolge = Anzeige). */
  values: string[]
  options?: SelectOption[]
  disabled?: boolean
}>()

const emit = defineEmits<{
  remove: [value: string]
}>()

const labels = computed(() => uiInputComboLabels(props.options ?? []))
</script>

<style scoped>
.combo-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-xs);
  margin-top: 2px;
}
.combo-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xxs);
  padding: var(--space-xxs) var(--space-xxs) var(--space-xxs) 10px;
  border-radius: var(--radius-pill);
  background: var(--pri-25);
  color: var(--pri);
  border: 1px solid var(--pri-25);
}
.combo-chip-x {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px; height: 18px;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--pri-25);
  color: var(--pri);
  cursor: pointer;
  padding: 0;
  transition: background 120ms;
}
.combo-chip-x:hover:not(:disabled) {
  background: var(--pri-25);
}
.combo-chip-x:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
