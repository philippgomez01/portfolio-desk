// Passwort-Manager-Autofill abschalten (UiInput `noAutofill`). Reine Logik, Test: tests/ui-no-autofill.test.mjs

/** Autocomplete-Tokens, bei denen der Passwort-Manager IMMER arbeiten darf. */
const KEEP_TOKENS = ['current-password', 'new-password', 'username', 'one-time-code']

/** Von Chrome NICHT erkannter autocomplete-Token: Chrome ignoriert `off` für Adress-/Karten-Autofill, füllt unbekannte Tokens aber nie. */
export const NO_AUTOFILL_TOKEN = 'x-no-autofill'

/** Effektiver Wert: Prop (falls gesetzt) > injizierter Default > false. */
export function resolveNoAutofill(prop: boolean | undefined, injected: boolean | undefined): boolean {
  return prop ?? injected ?? false
}

/** Login-/Passwortfelder sind ausgenommen (type=password oder passwortnahes autocomplete). */
export function noAutofillApplies(enabled: boolean, type: string | undefined, autocomplete: string | undefined): boolean {
  if (!enabled || type === 'password') return false
  const tokens = (autocomplete ?? '').toLowerCase().split(/\s+/)
  return !tokens.some((t) => KEEP_TOKENS.includes(t))
}

/** autocomplete-Wert bei aktivem noAutofill: leer/`off` → Token, andere explizite Tokens (name, email …) bleiben. */
export function noAutofillAutocomplete(autocomplete: string | undefined): string {
  const t = autocomplete?.trim().toLowerCase()
  return !t || t === 'off' ? NO_AUTOFILL_TOKEN : (autocomplete as string)
}

/** Nativer input-type: text/search → `search` (LastPass hängt sich an search-Inputs nicht an), sonst unverändert (undefined). */
export function noAutofillNativeType(enabled: boolean, type: string | undefined, autocomplete: string | undefined): 'search' | undefined {
  if (!noAutofillApplies(enabled, type, autocomplete)) return undefined
  return type === undefined || type === 'text' || type === 'search' ? 'search' : undefined
}

/** Attribute fürs Eingabe-Element ({} wenn nichts zu tun ist). Explizites `autocomplete` des Aufrufers gewinnt. */
export function noAutofillAttrs(enabled: boolean, type: string | undefined, autocomplete: string | undefined): Record<string, string> {
  if (!noAutofillApplies(enabled, type, autocomplete)) return {}
  return {
    autocomplete: noAutofillAutocomplete(autocomplete),
    'data-lpignore': 'true',
    'data-1p-ignore': 'true',
    'data-bwignore': 'true',
    'data-form-type': 'other',
  }
}
