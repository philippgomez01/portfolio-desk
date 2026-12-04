import { inject, provide, unref, computed, type InjectionKey, type Ref, type ComputedRef } from 'vue'

export const NO_AUTOFILL_KEY: InjectionKey<Ref<boolean> | ComputedRef<boolean>> = Symbol('ui-no-autofill')

/** App-weiter Default für `UiInput noAutofill` (z.B. in app.vue: `provideNoAutofill(true)`).
    Ein Feld kann mit `:no-autofill="false"` wieder aussteigen. */
export function provideNoAutofill(value: boolean | Ref<boolean> = true) {
  provide(NO_AUTOFILL_KEY, computed(() => !!unref(value)))
}

/** Injizierter Default (undefined, wenn kein provideNoAutofill aktiv ist). */
export function useNoAutofillDefault(): boolean | undefined {
  return inject(NO_AUTOFILL_KEY, null)?.value
}
