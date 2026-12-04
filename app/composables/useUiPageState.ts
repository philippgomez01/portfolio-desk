// Gemeinsame Zustands-Logik der Seitengerüste (UiListPage, UiDetailPage, UiPublicPage).
// Reihenfolge: lädt → Fehler → nicht gefunden → leer → bereit. Reine Funktion, keine Tool-Abhängigkeit.
import { computed, type MaybeRefOrGetter, toValue } from 'vue'

export type UiPageStateName = 'loading' | 'error' | 'notFound' | 'empty' | 'ready'

export interface UiPageStateInput {
  /** Erst-Load läuft (nicht für Nachladen/Aktualisieren). */
  loading?: boolean
  /** Fehlertext (string) oder `true` (Standardtext); `null`/`false`/leer = kein Fehler. */
  error?: string | boolean | null
  notFound?: boolean
  empty?: boolean
}

export function uiPageState(p: UiPageStateInput): UiPageStateName {
  if (p.loading) return 'loading'
  if (p.error) return 'error'
  if (p.notFound) return 'notFound'
  if (p.empty) return 'empty'
  return 'ready'
}

/** Klartext für den Fehlerzustand: string wird übernommen, `true` ergibt den Fallback. */
export function uiPageErrorText(error: string | boolean | null | undefined, fallback: string): string {
  return typeof error === 'string' && error.trim() ? error : fallback
}

export function useUiPageState(input: MaybeRefOrGetter<UiPageStateInput>) {
  const state = computed(() => uiPageState(toValue(input)))
  return { state }
}
