import { onBeforeUnmount, watch } from 'vue'
import { uiClaimEscape, useUiModalLayer } from './useUiModalLayer'

/**
 * Grundgerüst für Menüs/Popover (am Anker oder frei schwebend): ESC und «Klick daneben» einmal gelöst.
 *
 * - **Stapel:** Beim Öffnen meldet sich das Menü als leichte Ebene im Stapel von LayoutModal/LayoutDrawer an
 *   (`useUiModalLayer({ kind: 'light' })`): ESC schliesst immer das zuletzt Geöffnete — ein Menü im Dialog schliesst
 *   beim ersten ESC nur sich, das zweite ESC den Dialog. Keine Scroll-Sperre, kein Hintergrund, kein z-index.
 * - **ESC-Weg** (`escape`): `'stack'` (Default) = gemeinsamer keydown-Listener des Stapels am document (Bubble-Phase,
 *   wie LayoutModal); `'capture'` = eigener Listener am document in der Capture-Phase mit `stopPropagation`, nur wenn
 *   dieses Menü die oberste Ebene ist (für Popover, deren ESC nichts darunter erreichen darf, z. B. Farbwähler).
 *   Ein eigener ESC-Handler im Panel (mit `stopPropagation`, z. B. UiOptionMenu) darf bleiben — der Stapel ist dann
 *   nur Rückfall, wenn der Fokus ausserhalb des Panels liegt.
 * - **Klick daneben** (`outside`, optional): ein Listener am document in der Capture-Phase, nur solange offen.
 *   Ereignis `pointerdown` (Default), `mousedown` oder `click`. Klicks in `inside()` (Menü, Anker …) zählen nicht;
 *   `ignore(target)` nimmt weitere Ziele aus (z. B. teleportierte Unter-Popover). Andere Ebenen werden dabei NICHT
 *   geprüft — verschachtelte Menüs schliessen wie bisher jedes für sich.
 *
 * - **Lokales ESC ohne stopPropagation** (z. B. `@keydown.esc` am Feld einer Combobox): Handler ruft `claimEscape(e)`,
 *   wenn er wirklich etwas geschlossen hat — sonst schliesst derselbe Tastendruck am document den Dialog darunter
 *   (im Browser trägt Vue die Ebene schon vor dem document-Listener aus). Das Ereignis läuft unverändert weiter.
 *
 * Die Komponente schliesst sich nicht selbst: `onClose` meldet nur (kontrollierte Komponenten emittieren dort).
 */
export interface UiFloatingLayerOptions {
  /** Ist das Menü offen? (reaktiv gelesen) */
  open: () => boolean
  /** Meldung «bitte schliessen» (ESC). */
  onClose: () => void
  /** ESC-Weg, s. oben (Default `'stack'`). */
  escape?: 'stack' | 'capture'
  /** ESC statt `onClose` — bekommt das Ereignis (z. B. `preventDefault` wie ein früherer eigener Listener). */
  onEscape?: (e: KeyboardEvent) => void
  /** «Klick daneben» (weglassen = kein Listener, z. B. bei transparenter Klick-Fläche wie UiPopover). */
  outside?: {
    /** Welches Ereignis (Default `pointerdown`), immer Capture-Phase am document. */
    event?: 'pointerdown' | 'mousedown' | 'click'
    /** Elemente, in denen ein Klick NICHT «daneben» ist (Menü, Anker). */
    inside: () => Array<Node | null | undefined>
    /** Weitere Ziele ausnehmen. */
    ignore?: (target: Node) => boolean
    /** Was bei «daneben» passiert (Default `onClose`). */
    onOutside?: (e: Event) => void
  }
}

export interface UiFloatingLayer {
  /** Ist dieses Menü gerade die oberste Ebene im Stapel? */
  isTop: () => boolean
  /** Lokal behandeltes ESC als erledigt markieren (s. oben, `uiClaimEscape`). */
  claimEscape: (e: Event) => void
}

export function useUiFloatingLayer(opts: UiFloatingLayerOptions): UiFloatingLayer {
  const escape = opts.escape ?? 'stack'
  // Bei 'capture' erreicht ein ESC den Stapel-Listener nur, wenn eine andere Ebene oben liegt (dann trifft er die).
  const onEsc = (e: KeyboardEvent) => (opts.onEscape ? opts.onEscape(e) : opts.onClose())
  const layer = useUiModalLayer({ open: opts.open, onClose: () => opts.onClose(), onEscape: onEsc, kind: 'light' })

  function onCaptureKey(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !layer.isTop()) return
    e.stopPropagation()
    onEsc(e)
  }

  const outsideEvent = opts.outside?.event ?? 'pointerdown'
  function onOutside(e: Event) {
    const o = opts.outside
    const t = e.target as Node | null
    if (!o || !t) return
    if (o.inside().some((el) => el?.contains(t))) return
    if (o.ignore?.(t)) return
    ;(o.onOutside ?? (() => opts.onClose()))(e)
  }

  let attached = false
  function attach() {
    if (attached || typeof document === 'undefined') return
    attached = true
    if (escape === 'capture') document.addEventListener('keydown', onCaptureKey, true)
    if (opts.outside) document.addEventListener(outsideEvent, onOutside, true)
  }
  function detach() {
    if (!attached || typeof document === 'undefined') return
    attached = false
    document.removeEventListener('keydown', onCaptureKey, true)
    document.removeEventListener(outsideEvent, onOutside, true)
  }
  watch(opts.open, (o) => (o ? attach() : detach()), { immediate: true })
  onBeforeUnmount(detach)

  return { isTop: layer.isTop, claimEscape: uiClaimEscape }
}
