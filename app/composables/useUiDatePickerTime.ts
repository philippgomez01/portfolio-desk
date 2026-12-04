import type { Ref } from 'vue'
import { uiDatePad as pad } from '../utils/uiDatePicker'

/**
 * Uhrzeit von UiInputDatePicker (Teil `DatePickerTime` und Schliessen im Picker): Stunde/Minute tippen, mit ↑/↓
 * blättern, Schnellwahl, Enter springt weiter. `setTime` meldet den neuen Wert, `popEl()` = das offene Popover.
 */
export function useUiDatePickerTime(
  hour: Ref<number>,
  minute: Ref<number>,
  setTime: (h: number, m: number) => void,
  popEl: () => HTMLElement | null | undefined,
) {
  function setTimeKey(t: string) {
    const [h, m] = t.split(':').map(Number)
    setTime(h!, m!)
  }

  function stepTime(which: 'h' | 'm', delta: number) {
    if (which === 'h') setTime((hour.value + delta + 24) % 24, minute.value)
    else setTime(hour.value, (minute.value + delta + 60) % 60)
  }

  function onTimeInput(which: 'h' | 'm', el: HTMLInputElement) {
    const n = parseInt(el.value.replace(/\D/g, ''), 10)
    if (Number.isNaN(n)) { el.value = pad(which === 'h' ? hour.value : minute.value); return }
    const v = Math.min(which === 'h' ? 23 : 59, Math.max(0, n))
    if (which === 'h') setTime(v, minute.value)
    else setTime(hour.value, v)
  }

  /** Sofort übernehmen, sobald der Wert nicht mehr erweitert werden kann (2 Ziffern; Stunde: 1 Ziffer ≥ 3). */
  function onTimeType(which: 'h' | 'm', el: HTMLInputElement) {
    const digits = el.value.replace(/\D/g, '')
    if (!digits) return
    if (digits.length >= 2 || (which === 'h' && +digits >= 3)) onTimeInput(which, el)
  }

  function onTimeEnter(which: 'h' | 'm', el: HTMLInputElement) {
    onTimeInput(which, el)
    const inputs = popEl()?.querySelectorAll<HTMLInputElement>('.dp-time-input')
    const next = inputs?.[which === 'h' ? 1 : 0]
    if (which === 'h' && next) next.focus()
    else { el.blur(); popEl()?.querySelector<HTMLElement>('.dp-foot-done')?.focus() }
  }

  /** Noch fokussiertes Zeitfeld übernehmen (Touch/Safari feuert kein change vor dem Schliessen). */
  function commitFocusedTime() {
    const el = document.activeElement
    if (!(el instanceof HTMLInputElement) || !el.classList.contains('dp-time-input') || !popEl()?.contains(el)) return
    const which = el.getAttribute('aria-label') === 'Stunde' ? 'h' : 'm'
    onTimeInput(which, el)
    el.blur()
  }

  return { setTimeKey, stepTime, onTimeInput, onTimeType, onTimeEnter, commitFocusedTime }
}
