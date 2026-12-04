// Freitext-Eintrag im Combobox-Modus von UiInput (`creatable`). Reine Logik, Test: tests/ui-combo-create.test.mjs

export interface ComboCreateOpt { value: string | number; label: string }

/** Query, der als neuer Wert übernommen werden darf — sonst `null` (keine Erstellen-Zeile). */
export function comboCreateCandidate(
  query: string,
  options: ComboCreateOpt[],
  opts: { creatable?: boolean; validate?: (q: string) => boolean } = {},
): string | null {
  if (!opts.creatable) return null
  const q = query.trim()
  if (!q) return null
  const lq = q.toLowerCase()
  if (options.some((o) => String(o.value).toLowerCase() === lq || o.label.toLowerCase() === lq)) return null
  if (opts.validate && !opts.validate(q)) return null
  return q
}

export function comboCreateDefaultLabel(query: string): string {
  return `„${query}" übernehmen`
}

/** Combobox mit `creatable`: war der emittierte Wert ein frei getippter Text (kein Options-Wert)? Dann create(text) statt save(value). */
export function comboIsCreated(value: unknown, options: { value: string | number }[] | undefined): boolean {
  if (value == null || Array.isArray(value)) return false
  const s = String(value)
  return s.trim() !== '' && !(options ?? []).some((o) => String(o.value) === s)
}

/** Default-Text der Hinweis-Zeile (creatable, Suchtext leer). */
export const comboCreateDefaultHint = 'Nicht in der Liste? Namen eintippen'
