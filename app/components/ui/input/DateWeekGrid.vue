<!-- @kit gruppe="intern" zweck="Teil der Datums-Picker: Wochentag-Kopf (Mo–So) und das 7-spaltige Tagesraster; die Tageszellen kommen über den Slot." -->
<template>
  <div class="ui-date-weekdays" :class="`${prefix}-weekdays`" aria-hidden="true">
    <span v-for="d in UI_DATE_WEEKDAYS" :key="d" :class="[uiText('small-strong'), `${prefix}-wd`]">{{ d }}</span>
  </div>
  <div class="ui-date-days" :class="`${prefix}-days`" role="grid" @keydown="emit('keydown', $event)">
    <slot />
  </div>
</template>

<script setup lang="ts">
// Gemeinsames Monatsraster von UiInputDatePicker (`dp`) und UiInputDateRangePicker (`dr`): Kopf + Raster, zwei
// Wurzeln (deshalb ohne Scope des Pickers — CSS für Kopf und Raster steht hier). Die Tageszellen rendert der
// Picker selbst (Slot, sein CSS); Tasten im Raster gehen als `keydown` an ihn (`uiDateGridMove`).
import { UI_DATE_WEEKDAYS } from '../../../utils/uiDatePicker'
import { uiText } from '../../../utils/uiTextRoles'

defineProps<{
  /** Klassen-Präfix des Pickers: `dp` (Datum) oder `dr` (Zeitraum). */
  prefix: 'dp' | 'dr'
}>()

const emit = defineEmits<{ keydown: [e: KeyboardEvent] }>()
</script>

<style scoped>
.dp-weekdays, .dp-days, .dr-weekdays, .dr-days { display: grid; grid-template-columns: repeat(7, 1fr); }
.dp-weekdays, .dr-weekdays { margin-bottom: 2px; }
.dp-wd, .dr-wd { text-align: center; padding: var(--space-xxs) 0; letter-spacing: var(--tracking-wide); color: var(--neu); }
.dp-days { gap: 2px; }
.dr-days { row-gap: 2px; }
</style>
