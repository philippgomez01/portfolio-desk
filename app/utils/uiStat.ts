// Kennzahlen (UiStatCard, UiStatStrip): Ton-Werte → bestehende Klassen.
export type UiStatTone = 'neutral' | 'success' | 'warning' | 'error' | 'info' | 'default' | 'danger' | 'muted'

/** Soll-Wert `error` → bestehende Klasse `tone-danger`; `neutral`/`default`/leer → keine Klasse; sonst `tone-<wert>`. */
export function uiStatToneClass(tone?: UiStatTone | null): string | undefined {
  if (!tone || tone === 'neutral' || tone === 'default') return undefined
  return `tone-${tone === 'error' ? 'danger' : tone}`
}
