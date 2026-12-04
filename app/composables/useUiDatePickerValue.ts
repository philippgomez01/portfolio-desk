import { computed } from 'vue'
import type { Ref } from 'vue'
import { UI_DATE_DEFAULT_TIME, uiDatePad as pad, uiDatePickerBuild, uiDatePickerParse } from '../utils/uiDatePicker'
import type { UiDatePickerPrecision } from '../utils/uiDatePicker'

/** Was UiInputDatePicker und seine Teile (Feld, Uhrzeit) vom Wert brauchen — Props von UiInputDatePicker. */
export interface UiDatePickerValueProps {
  modelValue?: string | null
  placeholder?: string
  minDate?: string
  maxDate?: string
  precision?: UiDatePickerPrecision
}

/**
 * Wert von UiInputDatePicker: gelesen (`parsed`), Anzeige-Text, Uhrzeit, Grenzen `minDate`/`maxDate` und
 * `build()` für den nächsten Wert. `today` = Ersatz-Datum, wenn ein Wert ohne Datum gebaut wird.
 */
export function useUiDatePickerValue(props: UiDatePickerValueProps, today: Ref<Date>) {
  const precision = computed<UiDatePickerPrecision>(() => props.precision ?? 'day')
  const monthMode = computed(() => precision.value === 'month')
  const isDateTime = computed(() => precision.value === 'datetime')
  const isTimeOnly = computed(() => precision.value === 'time')

  const parsed = computed(() => uiDatePickerParse(props.modelValue, isTimeOnly.value))
  const selected = computed(() => parsed.value?.date ?? null)
  const hasValue = computed(() => !!parsed.value)
  const hour = computed(() => parsed.value?.h ?? UI_DATE_DEFAULT_TIME.h)
  const minute = computed(() => parsed.value?.m ?? UI_DATE_DEFAULT_TIME.m)
  const timeKey = computed(() => (parsed.value ? `${pad(hour.value)}:${pad(minute.value)}` : ''))

  const minD = computed(() => uiDatePickerParse(props.minDate, isTimeOnly.value)?.date ?? null)
  const maxD = computed(() => uiDatePickerParse(props.maxDate, isTimeOnly.value)?.date ?? null)
  const outOfRange = (d: Date) => (!!minD.value && d < minD.value) || (!!maxD.value && d > maxD.value)

  const displayValue = computed(() => {
    const p = parsed.value
    if (!p) {
      if (props.placeholder) return props.placeholder
      return isTimeOnly.value ? 'HH:MM' : monthMode.value ? 'Monat wählen' : 'Datum wählen'
    }
    if (isTimeOnly.value) return `${pad(p.h)}:${pad(p.m)}`
    const d = p.date!
    if (monthMode.value) return d.toLocaleDateString('de-CH', { month: 'long', year: 'numeric' })
    const day = d.toLocaleDateString('de-CH', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })
    return isDateTime.value ? `${day}, ${pad(p.h)}:${pad(p.m)}` : day
  })

  function build(date: Date | null, h: number, m: number): string {
    return uiDatePickerBuild(precision.value, date, h, m, today.value)
  }

  return { monthMode, isDateTime, isTimeOnly, parsed, selected, hasValue, hour, minute, timeKey, outOfRange, displayValue, build }
}
