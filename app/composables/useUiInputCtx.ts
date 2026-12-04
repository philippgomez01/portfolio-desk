// Interner Kontext von UiInput: Input.vue stellt ihn bereit, die Teil-Komponenten (InputSettleRow, InputCombobox,
// InputAffixEnd) lesen daraus die Props, den gemeinsamen Zustand und die Ausgänge — so muss nicht jede Prop
// einzeln durchgereicht werden. Nur innerhalb von UiInput nutzen.
import { inject, provide } from 'vue'
import type { InjectionKey, Ref } from 'vue'
import type { SelectOption } from '../components/ui/input/Input.vue'
import type { UiInputMarks } from './useUiInputMarks'

export type UiInputType = 'text' | 'email' | 'number' | 'password' | 'url' | 'tel' | 'search' | 'select' | 'textarea' | 'time' | 'date' | 'month' | 'datetime-local' | 'color' | 'combobox' | 'list'

/** Die Props von UiInput, die die Teile lesen (gleiche Namen und Typen wie in Input.vue; dort dokumentiert). */
export interface UiInputCtxProps {
  readonly modelValue?: string | number | string[] | null
  readonly type: UiInputType
  readonly label?: string
  readonly info?: string
  readonly placeholder?: string
  readonly required?: boolean
  readonly disabled?: boolean
  readonly error?: string
  readonly autocomplete?: string
  readonly noAutofill?: boolean
  readonly options?: SelectOption[]
  readonly multi?: boolean
  readonly creatable?: boolean
  readonly createLabel?: (query: string) => string
  readonly createValidate?: (query: string) => boolean
  readonly createHint?: string
  readonly createHintAction?: boolean
  readonly mobileSheet?: boolean
  readonly editCurrent?: boolean
  readonly prefix?: string
  readonly suffix?: string
  readonly domainHint?: string | null
  readonly suffixSelectOptions?: string[]
  readonly suffixSelectValue?: string
  readonly actionIcon?: string
  readonly actionLabel?: string
  readonly actionDisabled?: boolean
  readonly actionTitle?: string
  readonly copyable?: boolean
  readonly settleEmptyText?: string
  readonly linkable?: boolean
}

/** Die Events von UiInput, die die Teile auslösen (Signaturen wie in Input.vue). */
export interface UiInputCtxEmit {
  (e: 'update:suffixSelectValue', v: string): void
  (e: 'action'): void
  (e: 'confirm-autofill'): void
  (e: 'search', query: string): void
  (e: 'blur', ev: FocusEvent): void
  (e: 'focus', ev: FocusEvent): void
}

export interface UiInputCtx {
  props: UiInputCtxProps
  emit: UiInputCtxEmit
  /** Label schwebt im Rahmen (statt eigener Label-Zeile). */
  isFloating: Readonly<Ref<boolean>>
  /** Darstellung als Tabellenzeile (`layout="row"` bzw. aus UiFieldRows). */
  isRow: Readonly<Ref<boolean>>
  /** Feld hat einen Wert (leere Liste/'' = nein). */
  hasValue: Readonly<Ref<boolean>>
  /** Combobox-Menü bzw. -Sheet offen (die Ruhezeile wartet damit). Schreibt InputCombobox. */
  comboOpen: Ref<boolean>
  /** Autofill-/Geprüft-Marke (✨ bzw. Haken). */
  marks: UiInputMarks
  /** Speicher-Status: extern (`saving`/`saved`) oder eigenes Autosave. */
  status: { saving: Readonly<Ref<boolean>>; saved: Readonly<Ref<boolean>>; error: Readonly<Ref<boolean>> }
  /** Einziger Ausgang für neue Werte (emittiert update:modelValue, bei `immediate` auch change, plant Autosave). */
  emitValue: (value: unknown, opts?: { immediate?: boolean }) => void
  /** Ruhezeile (settle): Fokus rein → Zuklappen abbrechen; Fokus raus → ggf. zuklappen; Aufklappen. */
  settle: { cancel: () => void; blurred: () => void; expand: () => void }
}

const KEY: InjectionKey<UiInputCtx> = Symbol('ui-input-ctx')

/** Intern (UiInput): stellt den Kontext für die Teil-Komponenten bereit. */
export function provideUiInputCtx(ctx: UiInputCtx) {
  provide(KEY, ctx)
}

/** Intern (UiInput): Kontext in einer Teil-Komponente lesen (wirft ausserhalb von UiInput). */
export function useUiInputCtx(): UiInputCtx {
  const ctx = inject(KEY, null)
  if (!ctx) throw new Error('useUiInputCtx: nur innerhalb von UiInput nutzbar')
  return ctx
}
