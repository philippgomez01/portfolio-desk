<!-- @kit gruppe="intern" zweck="Teil von UiInputDatePicker: Uhrzeit-Zeile (Stunde/Minute tippen oder blättern, Schnellwahl)." -->
<template>
  <div ref="rootEl" class="ui-date-time dp-time" :class="{ 'is-first': isTimeOnly }">
    <UiIcon name="clock" :size="15" class="dp-time-icon" />
    <div class="dp-time-fields">
      <!-- ui-kit: ok — Stundenfeld im Datepicker -->
      <input
        class="dp-time-input" :class="uiText('large')"
        type="text"
        inputmode="numeric"
        maxlength="2"
        aria-label="Stunde"
        :value="pad(hour)"
        @focus="($event.target as HTMLInputElement).select()"
        @input="onTimeType('h', $event.target as HTMLInputElement)"
        @change="onTimeInput('h', ($event.target as HTMLInputElement))"
        @keydown.enter.prevent="onTimeEnter('h', $event.target as HTMLInputElement)"
        @keydown.up.prevent="stepTime('h', 1)"
        @keydown.down.prevent="stepTime('h', -1)"
      />
      <span class="dp-time-sep" :class="uiText('body-strong')">:</span>
      <!-- ui-kit: ok — Minutenfeld im Datepicker -->
      <input
        class="dp-time-input" :class="uiText('large')"
        type="text"
        inputmode="numeric"
        maxlength="2"
        aria-label="Minute"
        :value="pad(minute)"
        @focus="($event.target as HTMLInputElement).select()"
        @input="onTimeType('m', $event.target as HTMLInputElement)"
        @change="onTimeInput('m', ($event.target as HTMLInputElement))"
        @keydown.enter.prevent="onTimeEnter('m', $event.target as HTMLInputElement)"
        @keydown.up.prevent="stepTime('m', 5)"
        @keydown.down.prevent="stepTime('m', -5)"
      />
    </div>
    <div class="dp-time-quick">
      <DatePickerChip v-for="t in TIME_QUICK" :key="t" small :on="timeKey === t" @click="setTimeKey(t)">{{ t }}</DatePickerChip>
    </div>
  </div>
</template>

<script setup lang="ts">
// Uhrzeit-Zeile von UiInputDatePicker (`datetime` unter dem Kalender, `time` allein). Liest Stunde/Minute aus dem
// Wert und meldet den neuen Wert als `update`; Logik in `useUiDatePickerTime`. Wurzel-CSS (`.dp-time`) im Picker.
import { computed, ref } from 'vue'
import { useUiDatePickerTime } from '../../../composables/useUiDatePickerTime'
import { useUiDatePickerValue } from '../../../composables/useUiDatePickerValue'
import { uiDatePad as pad } from '../../../utils/uiDatePicker'
import type { UiDatePickerPrecision } from '../../../utils/uiDatePicker'
import DatePickerChip from './DatePickerChip.vue'
import { uiText } from '../../../utils/uiTextRoles'

const props = defineProps<{
  modelValue?: string | null
  precision?: UiDatePickerPrecision
  /** Datum für den Wert, solange noch keins gewählt ist (heute). */
  today: Date
}>()

const emit = defineEmits<{ update: [value: string] }>()

const TIME_QUICK = ['08:00', '09:00', '12:00', '17:00', '18:00']

const { isTimeOnly, selected, hour, minute, timeKey, build } = useUiDatePickerValue(props, computed(() => props.today))
const rootEl = ref<HTMLElement | null>(null)
const { setTimeKey, stepTime, onTimeInput, onTimeType, onTimeEnter } = useUiDatePickerTime(
  hour,
  minute,
  (h, m) => emit('update', build(selected.value ?? props.today, h, m)),
  () => rootEl.value?.closest<HTMLElement>('.dp-popover'),
)
</script>

<style scoped>
.dp-time-icon { color: var(--neu); }
.dp-time-fields { display: inline-flex; align-items: center; gap: 2px; }
.dp-time-sep { color: var(--neu); }
.dp-time-input {
  width: 44px;
  height: 34px;
  padding: 0;
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-s);
  background: var(--sur);
  text-align: center;
  font-variant-numeric: tabular-nums;
  color: var(--neu);
  user-select: text;
  -webkit-user-select: text;
}
.dp-time-input:focus { outline: none; border-color: var(--color-focus, var(--pri)); box-shadow: var(--focus-ring-input, var(--focus-ring)); }
.dp-time-quick { display: flex; flex-wrap: wrap; gap: var(--space-xxs); min-width: 0; flex: 1 1 100%; }
.dp-layer.is-sheet .dp-time-input { font-size: var(--p-xl); }
</style>
