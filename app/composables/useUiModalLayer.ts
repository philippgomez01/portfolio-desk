import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { ComputedRef } from 'vue'

/**
 * Gemeinsames Grundgerüst für Overlays mit Scrim (LayoutModal, LayoutDrawer):
 * ESC, Klick auf den Hintergrund, Sperre des Seiten-Scrolls, Aufräumen beim Abbau und Stapel-Reihenfolge.
 *
 * Stapel (Modul-Zustand, keine `window`/`document`-Zugriffe beim Import):
 * - ESC trifft nur das zuletzt geöffnete Overlay (ein einziger keydown-Listener am document, solange eins offen ist).
 * - Hintergrund-Klick wirkt nur beim obersten Overlay.
 * - Die Scroll-Sperre zählt mit: `body.style.overflow` wird beim ersten Overlay gemerkt und erst nach dem letzten
 *   exakt wiederhergestellt.
 * - Höhere Ebenen bekommen `z-index: calc(var(--z-modal, 2100) + n)`, damit sie auch dann oben liegen, wenn ihr
 *   Teleport im DOM vor dem unteren steht. Die unterste Ebene bekommt keinen Style (CSS-Default bleibt).
 *
 * Die Komponente schliesst sich nie selbst: `onClose` meldet nur (z. B. `update:open` + `close`), offen bleibt,
 * solange `open()` true liefert.
 *
 * Leichte Ebenen (`kind: 'light'`, Menüs/Popover — meist über `useUiFloatingLayer`): liegen im SELBEN Stapel, damit
 * ESC immer das zuletzt Geöffnete trifft (Menü im Dialog → erst das Menü, dann der Dialog). Sie sperren keinen Scroll,
 * bekommen keinen z-index-Style und zählen weder für die Ebenen-Nummer noch für «oberstes Overlay» beim
 * Hintergrund-Klick eines Dialogs (der wirkt bei offenem Menü wie bisher).
 *
 * «ESC beansprucht» (`uiClaimEscape(e)`): Ein Menü, das ESC lokal am Feld/Panel behandelt und das Ereignis NICHT stoppt
 * (z. B. Combobox, Tabellen-Menü), markiert es damit als erledigt — der Stapel-Listener schliesst dann nichts mehr.
 * Nötig, weil Vue die Ebene im echten Browser schon zwischen zwei Listenern (Mikrotask) austrägt: ohne Markierung
 * träfe dasselbe ESC am document danach den Dialog darunter. Andere Listener sehen das Ereignis weiterhin.
 */
export interface UiModalLayerOptions {
  /** Ist das Overlay offen? (reaktiv gelesen, z. B. `() => props.open`) */
  open: () => boolean
  /** Meldung «bitte schliessen» (ESC, Hintergrund-Klick). */
  onClose: () => void
  /** Hintergrund-Klick schliesst (Default true). */
  closeOnBackdrop?: () => boolean
  /** Ebene ganz aus (z. B. Vorschau-Galerie inline): keine Sperre, kein ESC, nicht im Stapel. */
  disabled?: boolean
  /** `'modal'` (Default, Scrim + Scroll-Sperre) oder `'light'` (Menü/Popover: nur ESC-Reihenfolge, s. oben). */
  kind?: 'modal' | 'light'
  /** ESC (Stapel-Listener) statt `onClose` — bekommt das Ereignis (z. B. für `preventDefault`). Default: `onClose()`. */
  onEscape?: (e: KeyboardEvent) => void
}

export interface UiModalLayer {
  /** An `@click.self` des Scrims hängen. */
  onBackdrop: () => void
  /** An `:style` des Scrims hängen (z-index nur für höhere Ebenen). */
  layerStyle: ComputedRef<Record<string, string> | undefined>
  /** Ist diese Ebene gerade die oberste offene? (Modal-Ebene: unter den Modal-Ebenen; leichte Ebene: im ganzen Stapel.) */
  isTop: () => boolean
}

interface Layer { id: symbol; close: (e: KeyboardEvent) => void; light: boolean }

const stack: Layer[] = []
let savedOverflow = ''
const claimed = new WeakSet<Event>()

/** ESC als von einem Menü lokal erledigt markieren — der Overlay-Stapel schliesst damit keinen Dialog darunter (Kopfkommentar). */
export function uiClaimEscape(e: Event): void { claimed.add(e) }

const modalCount = () => stack.reduce((n, l) => n + (l.light ? 0 : 1), 0)

function onDocKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || claimed.has(e)) return
  stack[stack.length - 1]?.close(e)
}

function push(layer: Layer): number {
  if (typeof document === 'undefined') return 0
  const existing = stack.findIndex((l) => l.id === layer.id)
  if (existing !== -1) stack.splice(existing, 1)
  else {
    if (stack.length === 0) document.addEventListener('keydown', onDocKey)
    if (!layer.light && modalCount() === 0) savedOverflow = document.body.style.overflow
  }
  if (layer.light) { stack.push(layer); return 0 }
  const level = modalCount()
  stack.push(layer)
  document.body.style.overflow = 'hidden'
  return level
}

function remove(id: symbol) {
  const i = stack.findIndex((l) => l.id === id)
  if (i === -1) return
  const [gone] = stack.splice(i, 1)
  if (typeof document === 'undefined') return
  if (!gone!.light && modalCount() === 0) document.body.style.overflow = savedOverflow
  if (stack.length === 0) document.removeEventListener('keydown', onDocKey)
}

export function useUiModalLayer(opts: UiModalLayerOptions): UiModalLayer {
  const id = Symbol('ui-modal-layer')
  const light = opts.kind === 'light'
  const layer: Layer = { id, close: (e) => (opts.onEscape ? opts.onEscape(e) : opts.onClose()), light }
  // Bleibt nach dem Schliessen stehen, damit die Ausblend-Animation nicht unter die untere Ebene rutscht.
  const level = ref(0)

  // Nicht im Stapel (zu oder `disabled`) zählt als oberste — dann gibt es nichts darüber abzuwägen.
  // Modal-Ebenen schauen nur auf Modal-Ebenen (ein offenes Menü ändert den Hintergrund-Klick nicht).
  const isTop = () => {
    if (!stack.some((l) => l.id === id)) return true
    if (light) return stack[stack.length - 1]?.id === id
    for (let i = stack.length - 1; i >= 0; i--) if (!stack[i]!.light) return stack[i]!.id === id
    return true
  }

  if (!opts.disabled) {
    watch(
      opts.open,
      (isOpen) => {
        if (isOpen) level.value = push(layer)
        else remove(id)
      },
      { immediate: true },
    )
    onBeforeUnmount(() => remove(id))
  }

  function onBackdrop() {
    if (opts.closeOnBackdrop && !opts.closeOnBackdrop()) return
    if (!isTop()) return
    opts.onClose()
  }

  const layerStyle = computed(() =>
    level.value > 0 ? { zIndex: `calc(var(--z-modal, 2100) + ${level.value})` } : undefined,
  )

  return { onBackdrop, layerStyle, isTop }
}
