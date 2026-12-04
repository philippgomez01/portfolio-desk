<!-- @kit gruppe="intern" zweck="Teil von UiInputDatePicker: Standardfeld (Trigger) mit Wert-Segmenten, Marke, Löschen-Knopf und Chevron." -->
<template>
  <!-- lint-conventions: ok — Feld-Trigger des eigenen Datepickers -->
  <div
    class="ui-date-field dp-wrap"
    :class="{ 'dp-wrap--cell': compact }"
    role="combobox"
    aria-haspopup="dialog"
    :aria-expanded="open"
    :aria-disabled="disabled || undefined"
    :tabindex="disabled ? -1 : 0"
    @click="onWrapClick"
    @keydown="onWrapKey"
    @focus="onWrapFocus"
    @blur="activeSeg = null"
  >
    <UiIcon v-if="!compact || !hasValue" :name="isTimeOnly ? 'clock' : 'calendar'" :size="compact ? 14 : 15" class="dp-lead" />
    <span v-if="!compact && hasValue" class="dp-value dp-segs" :class="uiText('value')">
      <template v-if="weekdayLabel">{{ weekdayLabel }}, </template>
      <template v-for="s in segs" :key="s.key">
        <span v-if="s.sep" class="dp-sep">{{ s.sep }}</span>
        <span class="dp-seg" :class="{ 'is-active': activeSeg === s.key }" @click.stop="selectSeg(s.key)">{{ segText(s.key) }}</span>
      </template>
    </span>
    <span v-else-if="!compact || hasValue" class="dp-value" :class="[{ 'dp-placeholder': !hasValue }, !hasValue ? uiText('large') : uiText('value')]">{{ displayValue }}</span>
    <button v-if="autofilledTitle && hasValue && !compact" type="button" class="dp-auto" v-tooltip="autofilledTitle" :aria-label="autofilledTitle" @mousedown.stop @click.stop.prevent="emit('confirm-autofill')"><UiIcon name="sparkles" :size="14" /></button>
    <button v-else-if="checkTitle && checkClickable && hasValue && !compact" type="button" class="dp-auto dp-valid" v-tooltip="checkTitle" :aria-label="checkTitle" @mousedown.stop @click.stop.prevent="emit('confirm-autofill')"><UiIcon name="check" :size="14" /></button>
    <span v-else-if="checkTitle && hasValue && !compact" class="dp-auto dp-valid" role="img" v-tooltip="checkTitle" :aria-label="checkTitle"><UiIcon name="check" :size="14" /></span>
    <!-- lint-conventions: ok — Icon-Knopf im Feld, kein UiIconButton (Fokus-Falle) -->
    <button v-if="hasValue && !disabled && !compact" type="button" class="dp-clear" tabindex="-1" title="Löschen" aria-label="Löschen" @click.stop="emit('clear')">
      <UiIcon name="x" :size="12" />
    </button>
    <UiIcon v-if="!compact" :name="open ? 'chevron-up' : 'chevron-down'" :size="13" class="dp-chev" />
  </div>
</template>

<script setup lang="ts">
// Standardfeld von UiInputDatePicker (Fallback des Slots `trigger`). Segment-Bearbeitung per Tastatur/Klick in
// `useUiDatePickerSegments`; meldet neue Werte (`update`), Löschen, Auf-/Zuklappen und das Bestätigen der Marke
// an den Picker. CSS für die Wurzel `.dp-wrap` steht im Picker (sie trägt dessen Scope), hier nur das Innere.
import { ref } from 'vue'
import { useUiDatePickerSegments } from '../../../composables/useUiDatePickerSegments'
import { useUiDatePickerValue } from '../../../composables/useUiDatePickerValue'
import { uiDateStartOfToday } from '../../../utils/uiDatePicker'
import type { UiDatePickerPrecision } from '../../../utils/uiDatePicker'
import { uiText } from '../../../utils/uiTextRoles'

const props = defineProps<{
  modelValue?: string | null
  precision?: UiDatePickerPrecision
  placeholder?: string
  minDate?: string
  maxDate?: string
  disabled?: boolean
  compact?: boolean
  /** Popover offen (Chevron, `aria-expanded`). */
  open: boolean
  autofilledTitle?: string
  checkTitle?: string
  checkClickable?: boolean
}>()

const emit = defineEmits<{ update: [value: string]; clear: []; toggle: []; 'confirm-autofill': [] }>()

const today = ref(uiDateStartOfToday())
const value = useUiDatePickerValue(props, today)
const { isTimeOnly, hasValue, displayValue } = value
const { activeSeg, segs, weekdayLabel, segText, selectSeg, onWrapFocus, onWrapClick, onWrapKey } = useUiDatePickerSegments(
  value,
  {
    emitValue: (v) => emit('update', v),
    clear: () => emit('clear'),
    toggleOpen: () => emit('toggle'),
    isOpen: () => props.open,
    compact: () => !!props.compact,
    disabled: () => !!props.disabled,
  },
)
</script>

<style scoped>
.dp-auto { display: inline-flex; flex-shrink: 0; color: var(--pri); cursor: pointer; padding: 0; border: none; background: none; font: inherit; }
.dp-auto.dp-valid { color: var(--success); }
span.dp-auto { cursor: help; }

.dp-lead { color: var(--neu); flex-shrink: 0; }
.dp-chev { color: var(--neu); flex-shrink: 0; }

.dp-wrap--cell .dp-value { color: inherit; flex: none; }
.dp-wrap--cell .dp-lead { color: var(--neu); }
.dp-value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--field-value-color, var(--neu));
  user-select: none;
}
.dp-placeholder { color: var(--field-placeholder-color, var(--neu)); }
.dp-segs { flex: 0 1 auto; user-select: none; }
.dp-seg { padding: 1px 2px; margin: 0 -1px; border-radius: var(--radius-s); cursor: text; }
.dp-seg:hover { background: var(--pri-25); }
.dp-seg.is-active { background: var(--pri); color: var(--sur); }
.dp-wrap:not(:focus) .dp-seg.is-active { background: transparent; color: inherit; }

.dp-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: none;
  border-radius: var(--radius-s);
  color: var(--neu);
  cursor: pointer;
  transition: color 100ms, background 100ms;
}
.dp-clear:hover { color: var(--neu); background: var(--pri-25); }
.dp-clear:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
