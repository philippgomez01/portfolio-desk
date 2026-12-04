import { computed, ref } from 'vue'
import type { Ref } from 'vue'

/**
 * Gemeinsamer Kern der Datums-Picker: Zustand der Monats-/Jahreswahl (Teil `DateMonthPicker`). `year` = das Jahr,
 * das die Monatskacheln zeigen (wird beim Blättern/Wählen verändert). Jahresraster = 12 Jahre ab `yearGridStart`.
 */
export function useUiDatePickerMonthYear(year: Ref<number>) {
  const showMonthPicker = ref(false)
  const showYearPicker = ref(false)
  const yearGridStart = ref(0)

  /** Beschriftung des Kopfs: Jahr bzw. «2019–2030» im Jahresraster. */
  const navLabel = computed(() => (showYearPicker.value ? `${yearGridStart.value}–${yearGridStart.value + 11}` : year.value))

  function toggleYearPicker() {
    showYearPicker.value = !showYearPicker.value
    if (showYearPicker.value) yearGridStart.value = year.value - 5
  }
  function selectYear(y: number) {
    year.value = y
    showYearPicker.value = false
  }
  /** Pfeile im Kopf: im Jahresraster ±12 Jahre, sonst ±1 Jahr. */
  function step(delta: 1 | -1) {
    if (showYearPicker.value) yearGridStart.value += 12 * delta
    else year.value += delta
  }
  /** Beide Raster zu (beim Öffnen/Schliessen des Pickers). */
  function reset() {
    showMonthPicker.value = false
    showYearPicker.value = false
  }

  return { showMonthPicker, showYearPicker, yearGridStart, navLabel, toggleYearPicker, selectYear, step, reset }
}
