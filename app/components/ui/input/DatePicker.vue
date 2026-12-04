<!-- @kit gruppe="Inputs / Picker Datum/Zeitraum" zweck="Datum, Uhrzeit oder beides wählen (Kit-Picker, nie das native Browser-Popup)." statt="Meist über UiInput type date, time oder datetime-local; Zeitraum → UiInputDateRangePicker bzw. UiInputPeriod" beispiel="<UiInputDatePicker v-model='date' precision='date' :min-date='today' />" -->
<template>
  <div ref="rootRef" class="ui-input-date-picker dp-root" :class="{ 'is-disabled': disabled, 'has-error': !!error, 'is-bare': bare, 'is-open': open, 'is-autofilled': !!autofilledTitle }">
    <!-- Trigger: eigener Slot (z.B. Listenzelle) oder das Standard-Feld -->
    <slot name="trigger" :open="open" :toggle="toggleOpen" :display="displayValue" :has-value="hasValue" :disabled="disabled">
      <DatePickerField
        :model-value="modelValue"
        :precision="precision"
        :placeholder="placeholder"
        :min-date="minDate"
        :max-date="maxDate"
        :disabled="disabled"
        :compact="compact"
        :open="open"
        :autofilled-title="autofilledTitle"
        :check-title="checkTitle"
        :check-clickable="checkClickable"
        @update="emit('update:modelValue', $event)"
        @clear="clear"
        @toggle="toggleOpen"
        @confirm-autofill="emit('confirm-autofill')"
      />
    </slot>

    <DatePopover ref="shellRef" prefix="dp" :open="open" :sheet="sheet" :pop-style="popoverStyle" label="Datum wählen" @dismiss="close">
      <!-- Schnellwahl -->
      <div v-if="!isTimeOnly && !monthMode" class="dp-quick">
        <DatePickerChip v-for="q in quickPicks" :key="q.label" :disabled="q.disabled" @click="pickDate(q.date)">{{ q.label }}</DatePickerChip>
      </div>

      <!-- Direkteingabe -->
      <div v-if="!isTimeOnly && !monthMode" class="dp-typed" :class="{ 'is-bad': typedBad }">
        <UiIcon name="pencil" :size="13" class="dp-typed-icon" />
        <!-- ui-kit: ok — Direkteingabe im Datepicker -->
        <input
          v-model="typed"
          type="text"
          class="dp-typed-input" :class="sheet ? uiText('lead') : uiText('small')"
          inputmode="numeric"
          :placeholder="isDateTime ? 'TT.MM.JJJJ  HH:MM' : 'TT.MM.JJJJ'"
          aria-label="Datum eingeben"
          @keydown.enter.prevent="commitTyped"
          @blur="commitTyped"
          @input="typedBad = false"
        />
      </div>

      <!-- Monat/Jahr-Kopf -->
      <DateNav v-if="!isTimeOnly && !monthMode && !showMonthPicker" prefix="dp" month :label="monthLabel" @prev="prevMonth" @next="nextMonth" @label="showMonthPicker = true" />

      <!-- Monat/Jahr-Raster -->
      <DateMonthPicker
        v-if="!isTimeOnly && (showMonthPicker || monthMode)"
        prefix="dp"
        :year="viewYear"
        :nav-label="navLabel"
        :show-years="showYearPicker"
        :year-grid-start="yearGridStart"
        :current-month="(monthMode ? selected?.getFullYear() === viewYear : true) ? viewMonth : -1"
        :today="todayD"
        @step="stepYear"
        @toggle-years="toggleYearPicker"
        @select-year="selectYear"
        @select-month="selectMonth"
      />

      <!-- Tagesraster -->
      <DateWeekGrid v-else-if="!isTimeOnly" prefix="dp" @keydown="onGridKey">
        <!-- lint-conventions: ok — Tageskachel im Datepicker -->
        <button
          v-for="cell in cells"
          :key="cell.key"
          type="button"
          class="dp-day"
          :data-iso="cell.key"
          :tabindex="cell.key === focusIso ? 0 : -1"
          :class="[{
            'is-other-month': !cell.current,
            'is-today': cell.isToday,
            'is-selected': cell.isSelected,
            'is-weekend': cell.isWeekend,
          }, sheet ? uiText('large') : (cell.isToday || cell.isSelected ? uiText('small-strong') : uiText('small'))]"
          :disabled="cell.isDisabled"
          :aria-label="cell.label"
          :aria-current="cell.isToday ? 'date' : undefined"
          :aria-selected="cell.isSelected"
          @click="pickDate(cell.date)"
        >{{ cell.day }}</button>
      </DateWeekGrid>

      <!-- Uhrzeit -->
      <DatePickerTime v-if="isDateTime || isTimeOnly" :model-value="modelValue" :precision="precision" :today="todayD" @update="emit('update:modelValue', $event)" />

      <!-- Fuss -->
      <DateFooter prefix="dp">
        <DateFootButton prefix="dp" variant="clear" :disabled="!hasValue" @click="clear(); close()">Löschen</DateFootButton>
        <template #actions>
          <DateFootButton v-if="!isTimeOnly" prefix="dp" @click="pickDate(todayD)">{{ monthMode ? 'Dieser Monat' : 'Heute' }}</DateFootButton>
          <DateFootButton v-if="isDateTime || isTimeOnly" prefix="dp" variant="done" @click="close">Fertig</DateFootButton>
        </template>
      </DateFooter>
    </DatePopover>
  </div>
</template>

<script setup lang="ts">
// Datums-/Zeit-Picker. Diese Datei ist der Verteiler: Schnittstelle (Props, Events, Slot `trigger`), Ansichtsmonat,
// Tagesraster, Schnellwahl, Direkteingabe und Fuss. Teile: DatePickerField (Standardfeld), DatePickerTime (Uhrzeit),
// DatePickerChip; gemeinsam mit UiInputDateRangePicker: DatePopover, DateNav, DateMonthPicker, DateWeekGrid,
// DateFooter, DateFootButton, useUiDatePickerPopover/-MonthYear, utils/uiDatePicker.ts. Aufbau: docs/hintergrund/eingabefelder.md.
import { computed, ref, watch } from 'vue'
import { useUiDatePickerMonthYear } from '../../../composables/useUiDatePickerMonthYear'
import { useUiDatePickerPopover } from '../../../composables/useUiDatePickerPopover'
import { useUiDatePickerTime } from '../../../composables/useUiDatePickerTime'
import { useUiDatePickerValue } from '../../../composables/useUiDatePickerValue'
import { dateToIso as toIso } from '../../../utils/uiDateRange'
import {
  UI_DATE_MONTHS_LONG, uiDateDayLabel, uiDateGridMove, uiDateMondayIndex, uiDatePad as pad, uiDatePickerParseTyped, uiDateStartOfToday,
} from '../../../utils/uiDatePicker'
import DateFootButton from './DateFootButton.vue'
import DateFooter from './DateFooter.vue'
import DateMonthPicker from './DateMonthPicker.vue'
import DateNav from './DateNav.vue'
import DatePickerChip from './DatePickerChip.vue'
import DatePickerField from './DatePickerField.vue'
import DatePickerTime from './DatePickerTime.vue'
import DatePopover from './DatePopover.vue'
import DateWeekGrid from './DateWeekGrid.vue'
import { uiText } from '../../../utils/uiTextRoles'

type Precision = 'day' | 'month' | 'datetime' | 'time'

// kit-standard: kontrolliert — Wahl desselben Datums meldet `update:modelValue` erneut (UiInput klappt den Kalender darauf zu) — defineModel würde diese Wahl verschlucken.
const props = withDefaults(defineProps<{
  /** day `YYYY-MM-DD` · month `YYYY-MM-01` · datetime `YYYY-MM-DDTHH:mm` · time `HH:mm` */
  modelValue?: string | null
  disabled?: boolean
  error?: string
  placeholder?: string
  minDate?: string
  maxDate?: string
  precision?: Precision
  /** Kein Feld-Rahmen — der Aufrufer liefert den Trigger über den Slot `trigger`. */
  bare?: boolean
  /** Kompakte Inline-Zelle (Listen/Tabellen): kein Rahmen, nur Wert bzw. Icon. */
  compact?: boolean
  /** Tooltip-Text, wenn das Feld automatisch vorausgefüllt ist (setzt Tönung + sparkles-Icon). */
  autofilledTitle?: string
  /** Dauerhafter grüner Haken (valid / autofillConfirmed) mit Tooltip; `checkClickable` = Klick emittiert `confirm-autofill`. */
  checkTitle?: string
  checkClickable?: boolean
}>(), {
  precision: 'day',
})

const emit = defineEmits<{ 'update:modelValue': [value: string | null]; 'confirm-autofill': [] }>()

const todayD = ref(uiDateStartOfToday())
const { monthMode, isDateTime, isTimeOnly, selected, hasValue, hour, minute, outOfRange, displayValue, build } = useUiDatePickerValue(props, todayD)
const { rootRef, shellRef, popEl, open, sheet, popoverStyle, detectSheet, show, focusDay } = useUiDatePickerPopover({ width: () => 308, onOutside: () => close() })
const { commitFocusedTime } = useUiDatePickerTime(hour, minute, (h, m) => emit('update:modelValue', build(selected.value ?? todayD.value, h, m)), () => popEl.value)

// ── Zustand ────────────────────────────────────────────────────────────────
const typed = ref('')
const typedBad = ref(false)

// Ansichtsmonat
const viewMonth = ref((selected.value ?? todayD.value).getMonth())
const viewYear = ref((selected.value ?? todayD.value).getFullYear())
const focusIso = ref(toIso(selected.value ?? todayD.value))
const { showMonthPicker, showYearPicker, yearGridStart, navLabel, toggleYearPicker, selectYear, step: stepYear, reset: resetMonthYear } = useUiDatePickerMonthYear(viewYear)

const monthLabel = computed(() => `${UI_DATE_MONTHS_LONG[viewMonth.value]} ${viewYear.value}`)

// ── Kalenderzellen ─────────────────────────────────────────────────────────
interface Cell { key: string; day: number; date: Date; label: string; current: boolean; isToday: boolean; isSelected: boolean; isDisabled: boolean; isWeekend: boolean }

const cells = computed<Cell[]>(() => {
  const first = new Date(viewYear.value, viewMonth.value, 1)
  const startDow = uiDateMondayIndex(first) // Montag = 0
  const start = new Date(first)
  start.setDate(1 - startDow)
  const out: Cell[] = []
  for (let i = 0; i < 42; i++) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    d.setHours(0, 0, 0, 0)
    out.push({
      key: toIso(d),
      day: d.getDate(),
      date: d,
      label: uiDateDayLabel(d),
      current: d.getMonth() === viewMonth.value,
      isToday: d.getTime() === todayD.value.getTime(),
      isSelected: !!selected.value && d.getTime() === new Date(selected.value.getFullYear(), selected.value.getMonth(), selected.value.getDate()).getTime(),
      isDisabled: outOfRange(d),
      isWeekend: uiDateMondayIndex(d) >= 5,
    })
  }
  // letzte Zeile weglassen, wenn sie komplett im Folgemonat liegt
  if (out.slice(-7).every(c => !c.current)) out.splice(-7)
  return out
})

// ── Schnellwahl ────────────────────────────────────────────────────────────
const quickPicks = computed(() => {
  const t = todayD.value
  const add = (n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d }
  const toMonday = ((8 - t.getDay()) % 7) || 7 // nächster Montag, nie heute
  const list = [
    { label: 'Heute', date: add(0) },
    { label: 'Morgen', date: add(1) },
    { label: 'Nächster Mo.', date: add(toMonday) },
    { label: 'In 1 Woche', date: add(7) },
  ]
  return list.map(q => ({ ...q, disabled: outOfRange(q.date) }))
})

// ── Öffnen/Schliessen ──────────────────────────────────────────────────────
function toggleOpen() {
  if (props.disabled) return
  if (open.value) { close(); return }
  todayD.value = uiDateStartOfToday()
  detectSheet()
  const base = selected.value ?? todayD.value
  viewMonth.value = base.getMonth()
  viewYear.value = base.getFullYear()
  focusIso.value = toIso(base)
  resetMonthYear()
  typed.value = ''
  typedBad.value = false
  show()
}

function close() {
  commitFocusedTime()
  open.value = false
  resetMonthYear()
}

// ── Aktionen ───────────────────────────────────────────────────────────────
/** Ansicht und Fokus auf `d` setzen. */
function showDate(d: Date) {
  viewMonth.value = d.getMonth()
  viewYear.value = d.getFullYear()
  focusIso.value = toIso(d)
}

/** Tag wählen. Tagesmodus schliesst, Datum+Zeit bleibt für die Uhrzeit offen. */
function pickDate(d: Date) {
  if (outOfRange(d)) return
  emit('update:modelValue', build(d, hour.value, minute.value))
  showDate(d)
  if (!isDateTime.value) close()
}

function clear() {
  emit('update:modelValue', null)
}

// Direkteingabe: 6.10. · 06.10.26 · 6.10.2026 14:30 · 2026-10-06
function commitTyped() {
  if (!typed.value.trim()) { typedBad.value = false; return }
  const p = uiDatePickerParseTyped(typed.value, viewYear.value)
  if (!p || outOfRange(p.date)) { typedBad.value = true; return }
  typedBad.value = false
  emit('update:modelValue', build(p.date, p.h ?? hour.value, p.m ?? minute.value))
  showDate(p.date)
  typed.value = ''
  if (!isDateTime.value) close()
}

function prevMonth() {
  if (viewMonth.value === 0) { viewMonth.value = 11; viewYear.value-- } else viewMonth.value--
}
function nextMonth() {
  if (viewMonth.value === 11) { viewMonth.value = 0; viewYear.value++ } else viewMonth.value++
}

function selectMonth(m: number) {
  if (monthMode.value) {
    emit('update:modelValue', `${viewYear.value}-${pad(m + 1)}-01`)
    close()
    return
  }
  viewMonth.value = m
  showMonthPicker.value = false
}

// Tastatur im Tagesraster: Pfeile ±1/±7, Pos1/Ende = Wochenanfang/-ende, Bild ↑/↓ = Monat
function onGridKey(e: KeyboardEvent) {
  const cur = /^(\d{4})-(\d{2})-(\d{2})$/.exec(focusIso.value)
  if (!cur) return
  const d = new Date(+cur[1]!, +cur[2]! - 1, +cur[3]!)
  if (!uiDateGridMove(d, e.key)) return
  e.preventDefault()
  showDate(d)
  focusDay(() => focusIso.value)
}

watch(selected, (d) => {
  if (!d) return
  showDate(d)
})
</script>

<style scoped>
/* ── Root / Trigger (Wurzel des Teils DatePickerField trägt diesen Scope) ── */
.dp-root { position: relative; width: 100%; }
.dp-root.is-bare { width: auto; display: inline-flex; max-width: 100%; }

/* Gleiche Optik wie das Standard-Feld (UiInput .wrap) */
.dp-wrap {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  width: 100%;
  height: var(--ctl-s);
  padding: 0 var(--space-m);
  background: var(--sur);
  border: 1px solid var(--field-border-color, var(--neu-25));
  border-radius: var(--radius-m);
  cursor: pointer;
  box-sizing: border-box;
  transition: border-color 120ms, box-shadow 120ms;
}
.dp-wrap:hover { border-color: var(--neu-50); }
.dp-root.is-open .dp-wrap,
.dp-wrap:focus-visible {
  outline: none;
  border-color: var(--pri);
  box-shadow: 0 0 0 3px var(--pri-25);
}
.dp-root.is-autofilled .dp-wrap {
  background: color-mix(in srgb, var(--pri) 25%, var(--sur));
  border-color: color-mix(in srgb, var(--pri) 25%, var(--neu-25));
}
.dp-root.is-autofilled.is-open .dp-wrap,
.dp-root.is-autofilled .dp-wrap:focus-visible { border-color: var(--pri); }
.dp-root.has-error .dp-wrap { border-color: var(--error); }
.dp-root.is-disabled .dp-wrap { opacity: 0.5; cursor: not-allowed; }

/* Inline-Zelle: wie ein Listenwert, Rahmen erst beim Hover/Öffnen */
.dp-wrap--cell {
  width: auto;
  height: auto;
  min-height: 26px;
  padding: 0 var(--spacing-xs);
  gap: var(--spacing-xs);
  background: transparent;
  border-color: transparent;
  border-radius: var(--radius-s);
}
.dp-wrap--cell:hover { border-color: transparent; background: var(--pri-25); }
.dp-root:has(.dp-wrap--cell) { width: auto; display: inline-flex; max-width: 100%; }

/* ── Popover-Inhalt (Hülle: DatePopover) ───────────────────────── */
.dp-layer.is-sheet .dp-day { width: 100%; height: 44px; }

/* ── Schnellwahl (Chips: DatePickerChip) ──────────────────────── */
.dp-quick { display: flex; flex-wrap: wrap; gap: var(--spacing-xs); margin-bottom: var(--space-xs); }

/* ── Direkteingabe ────────────────────────────────────────────── */
.dp-typed {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  height: 32px;
  padding: 0 var(--space-xs);
  margin-bottom: var(--space-xs);
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-s);
  background: var(--sur);
  transition: border-color 120ms;
}
.dp-typed:focus-within { border-color: var(--pri); }
.dp-typed.is-bad { border-color: var(--error); }
.dp-typed-icon { color: var(--neu); flex-shrink: 0; }
.dp-typed-input {
  flex: 1;
  min-width: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: none;
  border-radius: 0;
  outline: none;
  box-shadow: none;
  background: transparent;
  color: var(--neu);
  user-select: text;
}
.dp-typed-input:focus { border: none; box-shadow: none; }
.dp-day:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

/* ── Tage (Kopf + Raster: DateWeekGrid) ───────────────────────── */
.dp-day {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 36px;
  padding: 0;
  border: 1px solid transparent;
  background: none;
  border-radius: var(--radius-pill);
  font-variant-numeric: tabular-nums;
  color: var(--neu);
  cursor: pointer;
  transition: background 100ms, color 100ms;
}
.dp-day:hover:not(:disabled):not(.is-selected) { background: var(--fill-hover); }
.dp-day.is-weekend { color: var(--neu); }
.dp-day.is-other-month { color: var(--neu); }
.dp-day.is-today:not(.is-selected) { border-color: var(--pri); color: var(--pri); }
.dp-day.is-selected { background: var(--pri); color: var(--sur); }
.dp-day.is-selected:hover { background: var(--pri-75); }
.dp-day:disabled { opacity: 0.3; cursor: not-allowed; }

/* ── Uhrzeit (Inhalt: DatePickerTime) ─────────────────────────── */
.dp-time {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xs);
  margin-top: var(--space-xs);
  padding-top: var(--space-xs);
  border-top: 1px solid var(--neu-25);
}
.dp-time.is-first { margin-top: 0; padding-top: 0; border-top: none; }
</style>
