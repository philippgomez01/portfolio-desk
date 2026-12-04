// Kit-Toast-Composable. Die App-Shell mountet den
// <UiToastViewport> selbst — Tools müssen nichts einbinden.
// useUiToast().push('Gespeichert', 'success')
//
// Jeder Toast läuft `timeout` ms (Default 10 s, Fortschrittsbalken zeigt die Restzeit;
// Hover/Anheften pausiert) und verschwindet dann. `timeout: 0` = bleibt, bis er
// geschlossen wird (nur für Dinge, die eine Entscheidung brauchen).
// Alle Toasts landen zusätzlich in der Historie (localStorage), die der Dock im
// Benachrichtigungs-Panel unter «Toasts» zeigt — verpasste Meldungen gehen nicht verloren.
import { createUiHostRegistry } from '../utils/uiHostRegistry'

export type UiToastTone = 'neutral' | 'success' | 'warning' | 'danger'
/** Erlaubte Töne beim Aufruf von `push()`: Soll-Wert `error`; `danger` ist veraltet (wirkt gleich, wird intern zu `danger` gespeichert). */
export type UiToastToneInput = 'neutral' | 'success' | 'warning' | 'error' | 'danger'
const toToastTone = (t: UiToastToneInput | undefined): UiToastTone => (t === 'error' ? 'danger' : t ?? 'neutral')

export interface UiToastItem {
  id: number
  message: string
  tone: UiToastTone
  timeout: number
  /** Optionale Aktion im Toast (z.B. „Rückgängig") — schliesst den Toast beim Klick. */
  action?: { label: string; onClick: () => void }
  /** Zweite Aktion neben `action` (z.B. „Zurück" mit Pfeil-links-Icon) — schliesst den Toast beim Klick. */
  secondaryAction?: { label: string; onClick: () => void }
}

export interface UiToastHistoryItem {
  id: string
  message: string
  tone: UiToastTone
  /** Epoch ms */
  at: number
  /** Der Toast hatte eine Aktion (nur noch als Hinweis — die Funktion überlebt keinen Reload). */
  hadAction?: boolean
  /** Art des Eintrags (z.B. 'trade'): erscheint im Dock in einem eigenen Tab statt unter «Toasts». */
  kind?: string
}

export interface UiToastPushOpts {
  /** Art für die Historie (eigener Dock-Tab pro kind). */
  kind?: string
  /** `false` = Toast anzeigen, aber nicht in die Historie schreiben (Wiederholungs-Toasts). */
  history?: boolean
  /** Zweite Aktion neben `action`. */
  secondaryAction?: { label: string; onClick: () => void }
}

export const UI_TOAST_DEFAULT_TIMEOUT = 10_000
const HISTORY_KEY = 'ui:toast-history'
const SEEN_KEY = 'ui:toast-seen'
const SEEN_KINDS_KEY = 'ui:toast-seen-kinds'
const HISTORY_MAX = 50

const toasts = ref<UiToastItem[]>([])
const history = ref<UiToastHistoryItem[]>([])
const seenAt = ref(0)
const seenKinds = ref<Record<string, number>>({})
let seq = 0
let hydrated = false
const pinned = ref(false)

// Fokus-Routing: ein Toast erscheint nur im Fenster, das gerade den Fokus hat.
// Fenster derselben Origin sprechen über BroadcastChannel: ein nicht fokussiertes Fenster
// reicht den Toast weiter (ohne action — Callbacks leben nur im Ursprungsfenster); das
// fokussierte Fenster zeigt ihn und antwortet mit «claim». Kommt innerhalb von CLAIM_WAIT_MS
// kein claim (kein Fenster fokussiert / keine anderen Fenster), zeigt das Ursprungsfenster
// ihn selbst — samt action. So hängt nie ein Toast fest. Historie schreibt nur das
// Ursprungsfenster (Empfänger nicht, sonst Doppeleinträge).
const CLAIM_WAIT_MS = 150
const TOAST_CHANNEL = 'ui:toast-focus'
type ToastWire = { t: 'toast' | 'claim'; mid: string; message?: string; tone?: UiToastTone; timeout?: number }
let channel: BroadcastChannel | null = null
const pendingClaims = new Map<string, (claimed: boolean) => void>()
function windowFocused(): boolean {
  return document.visibilityState === 'visible' && document.hasFocus()
}
function ensureChannel() {
  if (channel || typeof BroadcastChannel === 'undefined') return channel
  channel = new BroadcastChannel(TOAST_CHANNEL)
  channel.onmessage = (e: MessageEvent<ToastWire>) => {
    const m = e.data
    if (!m || typeof m.mid !== 'string') return
    if (m.t === 'claim') {
      pendingClaims.get(m.mid)?.(true)
    } else if (m.t === 'toast' && typeof m.message === 'string' && windowFocused()) {
      channel?.postMessage({ t: 'claim', mid: m.mid } satisfies ToastWire)
      showLocal(m.message, m.tone || 'neutral', m.timeout ?? UI_TOAST_DEFAULT_TIMEOUT)
    }
  }
  return channel
}
function showLocal(message: string, tone: UiToastTone, timeout: number, action?: UiToastItem['action'], secondaryAction?: UiToastItem['secondaryAction']) {
  toasts.value = [...toasts.value, { id: ++seq, message, tone, timeout, action, secondaryAction }]
}

function hydrate() {
  if (hydrated || import.meta.server) return
  hydrated = true
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    if (Array.isArray(raw)) history.value = raw.filter((h) => h && typeof h.message === 'string').slice(0, HISTORY_MAX)
    seenAt.value = Number(localStorage.getItem(SEEN_KEY)) || 0
    seenKinds.value = JSON.parse(localStorage.getItem(SEEN_KINDS_KEY) || '{}') || {}
  } catch { /* defekter Eintrag → leere Historie */ }
  // Andere Tabs/Tools derselben Origin: Historie live nachziehen.
  window.addEventListener('storage', (e) => {
    if (e.key === HISTORY_KEY) {
      try { history.value = JSON.parse(e.newValue || '[]') } catch { /* ignorieren */ }
    } else if (e.key === SEEN_KEY) {
      seenAt.value = Number(e.newValue) || 0
    } else if (e.key === SEEN_KINDS_KEY) {
      try { seenKinds.value = JSON.parse(e.newValue || '{}') || {} } catch { /* ignorieren */ }
    }
  })
}
function persist() {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history.value)) } catch { /* Quota/Private Mode */ }
}

/**
 * Toast anzeigen (Viewport hängt in AppShell/Dock, nie selbst einbinden).
 * @example useUiToast().push('Gespeichert', 'success')
 * @example useUiToast().push('Gelöscht', 'neutral', 8000, { label: 'Rückgängig', onClick: undo })
 * @example useUiToast().push('Verschoben', 'success', 8000, { label: 'Öffnen', onClick: open }, { secondaryAction: { label: 'Zurück', onClick: undo } })
 */
export function useUiToast() {
  hydrate()
  function push(message: string, toneInput: UiToastToneInput = 'neutral', timeout = UI_TOAST_DEFAULT_TIMEOUT, action?: UiToastItem['action'], opts?: UiToastPushOpts) {
    if (import.meta.server) return
    const tone = toToastTone(toneInput)
    const id = ++seq
    const ch = ensureChannel()
    if (!ch || windowFocused()) {
      showLocal(message, tone, timeout, action, opts?.secondaryAction)
    } else {
      const mid = `${Date.now()}-${Math.random().toString(36).slice(2)}`
      const timer = setTimeout(() => {
        pendingClaims.delete(mid)
        showLocal(message, tone, timeout, action, opts?.secondaryAction)
      }, CLAIM_WAIT_MS)
      pendingClaims.set(mid, () => { clearTimeout(timer); pendingClaims.delete(mid) })
      ch.postMessage({ t: 'toast', mid, message, tone, timeout } satisfies ToastWire)
    }
    if (opts?.history === false) return
    history.value = [
      { id: `${Date.now()}-${id}`, message, tone, at: Date.now(), hadAction: !!action || !!opts?.secondaryAction || undefined, kind: opts?.kind || undefined },
      ...history.value,
    ].slice(0, HISTORY_MAX)
    persist()
  }
  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }
  function setPinned(value: boolean) {
    pinned.value = value
  }
  function togglePinned() {
    pinned.value = !pinned.value
  }
  /** Historie leeren (Tab «Toasts» → «Leeren»). Ohne `kind` nur die Einträge ohne kind, mit `kind` nur diese Art. */
  function clearHistory(kind?: string) {
    history.value = history.value.filter((h) => (h.kind || '') !== (kind || ''))
    persist()
  }
  /** Alles bis jetzt als gesehen markieren (Tab «Toasts» geöffnet). */
  function markHistorySeen(kind?: string) {
    if (kind) {
      seenKinds.value = { ...seenKinds.value, [kind]: Date.now() }
      try { localStorage.setItem(SEEN_KINDS_KEY, JSON.stringify(seenKinds.value)) } catch { /* ignorieren */ }
      return
    }
    seenAt.value = Date.now()
    try { localStorage.setItem(SEEN_KEY, String(seenAt.value)) } catch { /* ignorieren */ }
  }
  /** Toasts (ohne kind) seit dem letzten Öffnen des Tabs. */
  const unseenCount = computed(() => history.value.filter((h) => !h.kind && h.at > seenAt.value).length)
  /** Ungesehene Einträge je kind. */
  const unseenByKind = computed(() => {
    const out: Record<string, number> = {}
    for (const h of history.value) if (h.kind && h.at > (seenKinds.value[h.kind] || 0)) out[h.kind] = (out[h.kind] || 0) + 1
    return out
  })
  return { toasts, push, dismiss, pinned, togglePinned, setPinned, history, unseenCount, unseenByKind, clearHistory, markHistorySeen }
}

// Nur eine Viewport-Instanz rendert (Dock und AppShell mounten beide einen) —
// gleiches Muster wie UiImageViewerHost (utils/uiHostRegistry.ts).
const hosts = createUiHostRegistry()
export function claimToastHost(id: symbol): void { hosts.claim(id) }
export function releaseToastHost(id: symbol): void { hosts.release(id) }
export function isToastHost(id: symbol): boolean { return hosts.isActive(id) }
