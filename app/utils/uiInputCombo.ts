// Reine Helfer der UiInput-Combobox (Label-Suche, Filter, Tooltip, Mehrfachwahl). Genutzt von useUiInputCombo,
// InputComboChips und der Ruhezeile (InputSettleRow); Test: tests/ui-input-zerlegt-helfer.vitest.ts.
import type { SelectOption } from '../components/ui/input/Input.vue'

/** Wert → Label aller Optionen (Schlüssel als String; bei doppelten Werten gewinnt die letzte Option). */
export function uiInputComboLabels(options: readonly SelectOption[]): Map<string, string> {
  const m = new Map<string, string>()
  for (const o of options) m.set(String(o.value), o.label)
  return m
}

/** Label zu einem Wert, sonst der Wert selbst (z. B. frei angelegte Werte einer creatable-Combobox). */
export function uiInputComboLabelOf(labels: Map<string, string>, v: string): string {
  return labels.get(v) || v
}

/** Trifft der (kleingeschriebene) Suchtext Label, Code, Wert oder Gruppe der Option? */
export function uiInputComboMatch(o: SelectOption, q: string): boolean {
  return o.label.toLowerCase().includes(q) ||
    String(o.code || '').toLowerCase().includes(q) ||
    String(o.value).toLowerCase().includes(q) ||
    String(o.group || '').toLowerCase().includes(q)
}

/** Tooltip einer Option: `title` + `hint` (zweite Zeile). */
export function uiInputComboOptionTitle(o: SelectOption): string | undefined {
  const t = [o.title, o.hint].filter(Boolean).join('\n')
  return t || undefined
}

/** Mehrfachwahl ohne den Wert `v` (Vergleich als String; kein Array = leere Liste). */
export function uiInputComboWithout(value: unknown, v: string | number): string[] {
  const s = String(v)
  return (Array.isArray(value) ? value : []).filter((x) => x !== s)
}
