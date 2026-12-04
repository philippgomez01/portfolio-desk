// Passwort-Manager-Autofill und `autocomplete` der UiInput-Controls: Prop `noAutofill` (sonst injizierter Default aus
// provideNoAutofill) → data-lpignore & Co., Ersatz-Token statt `off`, bei text/search nativ type=search. Regeln: utils/uiNoAutofill.ts.
import { computed } from 'vue'
import { noAutofillApplies, noAutofillAttrs, noAutofillAutocomplete, noAutofillNativeType, resolveNoAutofill } from '../utils/uiNoAutofill'
import { useNoAutofillDefault } from './useNoAutofill'

// Sensible `autocomplete` default from `type` alone (only tokens a bare type
// unambiguously implies) — password managers key off the attribute far more
// reliably than off `type`/`name`/`label` heuristics. Anything semantically
// richer (a person's name, a company, a job title, an address line — same
// `type="text"` either way) can't be inferred here and still needs an
// explicit `autocomplete` prop from the caller (e.g. "name", "organization").
const AUTOCOMPLETE_BY_TYPE: Partial<Record<string, string>> = {
  email: 'email',
  tel: 'tel',
  url: 'url',
}

/** Intern (UiInput): Autofill-Attribute, wirksames `autocomplete` und nativer Typ der Eingabe. */
export function useUiInputNoAutofill(props: { readonly noAutofill?: boolean; readonly type: string; readonly autocomplete?: string }) {
  const injectedNoAutofill = useNoAutofillDefault()
  const noAutofillOn = computed(() => resolveNoAutofill(props.noAutofill, injectedNoAutofill))
  const noAutofillData = computed(() => {
    const { autocomplete: _ac, ...data } = noAutofillAttrs(noAutofillOn.value, props.type, props.autocomplete)
    return data
  })
  const noAutofillActive = computed(() => noAutofillApplies(noAutofillOn.value, props.type, props.autocomplete))
  // Chrome ignoriert `off` (Adress-Autofill) → bei noAutofill unbekannter Token; andere explizite Tokens bleiben.
  const effectiveAutocomplete = computed(() =>
    noAutofillActive.value ? noAutofillAutocomplete(props.autocomplete) : (props.autocomplete ?? AUTOCOMPLETE_BY_TYPE[props.type]))
  // text/search → nativ type=search (LastPass hängt sich dort nicht an); Optik per CSS neutralisiert.
  const nativeSearchType = computed(() => noAutofillNativeType(noAutofillOn.value, props.type, props.autocomplete))
  return { noAutofillData, noAutofillActive, effectiveAutocomplete, nativeSearchType }
}
