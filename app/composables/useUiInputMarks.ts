// Autofill-/Geprüft-Marke von UiInput (✨ «automatisch ausgefüllt», grüner Haken «geprüft»): gilt nur, solange das Feld
// einen Wert hat. Berechnet einmal in Input.vue, gelesen von allen Teilen (Ruhezeile, Combobox, Textfeld, Datum).
import { computed } from 'vue'
import type { ComputedRef, Ref } from 'vue'

/** Welche Marke steht im Feld: ✨-Knopf, Haken-Knopf (Autofill bestätigt) oder Haken ohne Knopf (`valid`). */
export type UiInputMarkState = 'auto' | 'confirmed' | 'valid' | null

export interface UiInputMarks {
  /** ✨ + getönter Rahmen: vorausgefüllt, noch nicht bestätigt. */
  autoOn: ComputedRef<boolean>
  /** Vorausgefüllt und vom Menschen bestätigt (Haken statt ✨). */
  autoConfirmedOn: ComputedRef<boolean>
  /** Dauerhafter «geprüft»-Haken (`valid`), nur ohne Fehler. */
  validOn: ComputedRef<boolean>
  /** Irgendeine Marke sichtbar. */
  markOn: ComputedRef<boolean>
  markState: ComputedRef<UiInputMarkState>
  autoTitle: ComputedRef<string>
  markCheckTitle: ComputedRef<string>
}

/** Intern (UiInput): Zustand und Tooltips der Autofill-/Geprüft-Marke aus `autofilled`, `autofillConfirmed`, `valid`, `error`. */
export function useUiInputMarks(
  props: { readonly autofilled?: boolean | string; readonly autofillConfirmed?: boolean; readonly valid?: boolean | string; readonly error?: string },
  hasValue: Readonly<Ref<boolean>>,
): UiInputMarks {
  const autoOn = computed(() => !!props.autofilled && hasValue.value && !props.autofillConfirmed)
  const autoConfirmedOn = computed(() => !!props.autofilled && hasValue.value && !!props.autofillConfirmed)
  const validOn = computed(() => !!props.valid && hasValue.value && !props.error)
  const markOn = computed(() => autoOn.value || (autoConfirmedOn.value && !props.error) || validOn.value)
  const markState = computed<UiInputMarkState>(() => {
    if (autoOn.value) return 'auto'
    if (autoConfirmedOn.value && !props.error) return 'confirmed'
    return validOn.value ? 'valid' : null
  })
  const autoTitle = computed(() => {
    const base = (typeof props.autofilled === 'string' && props.autofilled) || ''
    return base || 'Automatisch ausgefüllt – zum Bestätigen klicken'
  })
  const markCheckTitle = computed(() => {
    if (autoConfirmedOn.value) return 'Automatisch ausgefüllt · geprüft'
    return (typeof props.valid === 'string' && props.valid) || 'Geprüft'
  })
  return { autoOn, autoConfirmedOn, validOn, markOn, markState, autoTitle, markCheckTitle }
}
