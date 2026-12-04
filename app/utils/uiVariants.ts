// Gemeinsamer Varianten-Wortschatz aller Kit-Komponenten (docs/komponenten-standard.md, Regel 7).
// `tone` = Farbe (Theme-Namen), `size` = Grösse, `orientation` = Ausrichtung, `variant` = Form/Art.
// Alte Werte (`danger`, `default`, `muted`, `warn`, `down`, `ok`) bleiben in den Komponenten gültig;
// die Funktionen hier übersetzen sie in den Soll-Wortschatz.

/** Farbe mit den Theme-Namen (`var(--error)` usw.). */
export type UiTone = 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'error'
/** Grösse: `touch` = Tablet/Kasse (grosse Trefferfläche). */
export type UiSize = 'sm' | 'md' | 'lg' | 'touch'
/** Ausrichtung. */
export type UiOrientation = 'horizontal' | 'vertical'
/** Form des `UiButton` (auch `UiCopyButton`, `UiFilePick`). `danger` ist veraltet → `error`. */
export type UiButtonVariant = 'primary' | 'ghost' | 'mint' | 'text' | 'danger' | 'error' | 'success' | 'warning'

/** Alte Ton-Wörter → Soll-Wort. */
export const UI_TONE_ALIAS: Readonly<Record<string, UiTone>> = {
  danger: 'error',
  default: 'neutral',
  muted: 'neutral',
  warn: 'warning',
  down: 'error',
  ok: 'success',
}

/** Alten Ton-Wert auf den Soll-Wortschatz bringen (`danger` → `error`). Unbekannte Werte (`outline`, `auto` …) bleiben unverändert. */
export function uiTone<T extends string | null | undefined>(value: T): T extends string ? UiTone | T : T {
  if (typeof value !== 'string') return value as never
  return (UI_TONE_ALIAS[value] ?? value) as never
}

/** Alte Grössen-Werte normalisieren (`default` → `md`). Unbekannte Werte bleiben unverändert. */
export function uiSize<T extends string | null | undefined>(value: T): T extends string ? UiSize | T : T {
  if (value === 'default') return 'md' as never
  return value as never
}

/** Neue Prop `orientation` gewinnt; sonst gilt der alte Wert (`direction`/`layout`). */
export function uiOrientation<T extends string | null | undefined>(orientation: UiOrientation | null | undefined, legacy: T): UiOrientation | T {
  return orientation ?? legacy
}
