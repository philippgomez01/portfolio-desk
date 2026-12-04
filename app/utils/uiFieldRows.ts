// Injection-Key für `UiFieldRows` → `UiInput`/`UiInputCheckbox` (Default-Layout 'row').
// Plus die reine Zebra-Logik (testbar ohne DOM).
import type { InjectionKey } from 'vue'

export interface UiFieldRowsContext { layout: 'row' | 'stack' }
export const UI_FIELD_ROWS_KEY: InjectionKey<UiFieldRowsContext> = Symbol('ui-field-rows')

// Tool-weites Default-Layout für `UiEntityForm` (`app.provide(UI_FORM_LAYOUT_KEY, 'rows')`); ohne Provide bleibt 'grid'.
export const UI_FORM_LAYOUT_KEY: InjectionKey<'grid' | 'rows'> = Symbol('ui-form-layout')

/** Zebra-/Letzte-Zeile-Flags je Zeile in DOM-Reihenfolge (Index 0 = erste Zeile, hell). */
export function fieldRowFlags(count: number): { odd: boolean; last: boolean }[] {
  return Array.from({ length: count }, (_, i) => ({ odd: i % 2 === 1, last: i === count - 1 }))
}
