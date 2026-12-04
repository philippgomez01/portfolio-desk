// Autocomplete-Vorschläge für freie Textfelder (UiInput `suggestions`). Reine Zustandslogik, Test: tests/ui-suggest.test.mjs
// Das Feld bleibt ein normales Textfeld; Vorschläge sind nur ein Angebot — Auswahl setzt NIE selbst einen Wert.

export interface SuggestState {
  focused: boolean
  /** Per Esc/Auswahl geschlossen — bleibt zu, bis zur nächsten Eingabe (oder ↑/↓). */
  dismissed: boolean
  /** -1 = keine Zeile aktiv (Enter verhält sich dann wie im normalen Formular). */
  active: number
}

export interface SuggestCtx { count: number; loading?: boolean }

export interface SuggestResult {
  state: SuggestState
  /** Index der gewählten Zeile → Komponente emittiert `suggest-select`. */
  select?: number
  /** Taste wurde verbraucht (preventDefault). */
  handled?: boolean
}

export type SuggestAction =
  | { type: 'focus' }
  | { type: 'blur' }
  | { type: 'input' }
  | { type: 'hover'; index: number }
  | { type: 'pick'; index: number }
  | { type: 'key'; key: string }
  | { type: 'suggestions' }

export const suggestInitial = (): SuggestState => ({ focused: false, dismissed: false, active: -1 })

export function suggestVisible(s: SuggestState, ctx: SuggestCtx): boolean {
  return s.focused && !s.dismissed && (ctx.count > 0 || !!ctx.loading)
}

export function suggestReduce(s: SuggestState, a: SuggestAction, ctx: SuggestCtx): SuggestResult {
  const n = ctx.count
  switch (a.type) {
    case 'focus': return { state: { focused: true, dismissed: false, active: -1 } }
    case 'blur': return { state: { focused: false, dismissed: s.dismissed, active: -1 } }
    case 'input': return { state: { ...s, dismissed: false, active: -1 } }
    case 'suggestions': return { state: { ...s, active: -1 } }
    case 'hover': return { state: { ...s, active: a.index } }
    case 'pick': return { state: { ...s, dismissed: true, active: -1 }, select: a.index }
    case 'key': {
      const visible = suggestVisible(s, ctx)
      if (a.key === 'Escape') {
        return visible ? { state: { ...s, dismissed: true, active: -1 }, handled: true } : { state: s }
      }
      if (a.key === 'ArrowDown' || a.key === 'ArrowUp') {
        if (!s.focused || n === 0) return { state: s }
        if (!visible) return { state: { ...s, dismissed: false, active: a.key === 'ArrowDown' ? 0 : n - 1 }, handled: true }
        const next = a.key === 'ArrowDown'
          ? (s.active + 1) % n
          : (s.active <= 0 ? n - 1 : s.active - 1)
        return { state: { ...s, active: next }, handled: true }
      }
      if (a.key === 'Enter') {
        if (visible && s.active >= 0 && s.active < n) {
          return { state: { ...s, dismissed: true, active: -1 }, select: s.active, handled: true }
        }
        return { state: s }
      }
      return { state: s }
    }
  }
}
