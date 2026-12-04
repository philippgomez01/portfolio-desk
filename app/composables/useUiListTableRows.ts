// Teil von UiListTable (components/ui/list/Table.vue): Bedienung der Zeilen — Klick/Enter (`row-click`), Klick im Auswahl-Modus,
// Klick in eine bearbeitbare Zelle (Formular-Tabellen), Long-Press (Auswahl-Modus mobil, `row-longpress`, Schnell-Sheet) und die
// Mobil-Erkennung samt Klasse `ui-list-bulk-active` auf <html>.
//
// - Mobil (≤720px): Long-Press (450 ms) auf eine Zeile startet den Auswahl-Modus, Checkbox links in der Karte, Tap toggelt; die Bulk-Leiste ist
//   fix am unteren Rand. Dabei steht die Klasse `ui-list-bulk-active` auf <html> — Tools blenden damit eigene Bottom-Bars aus
//   (`html.ui-list-bulk-active .meine-bar { display: none }`); die Kit-Suchleiste (UiListToolbar) weicht automatisch. Die Bulk-Leiste sitzt über der UiAppRail-Leiste
//   (`bottom: var(--bottomnav-h, 0px)`), die Navigation bleibt bedienbar.
// - Long-Press (Touch/Stift, nicht Maus): `@row-longpress="(row) => …"` — nur aktiv, wenn ein Listener gebunden ist. Delegiert, 450 ms,
//   Bewegung > 10px (Scrollen)/pointerup/pointercancel bricht ab; erkannt = vibrate(10), der folgende Klick (Zeilen-Link) wird geschluckt,
//   contextmenu unterdrückt. Nicht auf button/input/select/textarea/.lt-act (Kebab). Typisch: UiListQuickSheet öffnen. Ist der Listener
//   gebunden, startet Long-Press NICHT mehr den Auswahl-Modus (dann über UiListToolbar «Auswählen»). `.lt-hit` + Links in Zellen sind
//   draggable=false (sonst startet Chrome beim langen Drücken einen Link-Drag und feuert pointercancel).
// - Zeilen-Klick ohne URL: `@row-click="(row, event) => …"` (nur aktiv, wenn ein Listener gebunden ist UND die Zeile keinen `rowTo` hat — `rowTo` hat Vorrang).
//   Zeile bekommt `cursor: pointer`, `tabindex=0` und Enter. Klicks auf Buttons/Links/Inputs/Select/Textarea/Label/Summary/Menüs, Kopier-/Stift-Knöpfe
//   (sind Buttons), die Aktionsspalte (`.lt-act`/Kebab) und die Auswahl-Checkbox zählen nicht, ebenso Klicks bei markiertem Text. Im Auswahl-Modus
//   (`selectable`) toggelt weiterhin die Auswahl (Long-Press-Klick wird geschluckt) — kein `row-click`.
// - Klick in die Zeile (auch auf eine Zelle mit `edit`) ÖFFNET die Zeile (`rowTo` bzw. `row-click`; Cmd/Ctrl-/Mittelklick = neuer Tab, Ziehen/Markieren
//   navigiert bei row-click nicht). Ausnahme Formular-Tabellen: Zeilen OHNE `rowTo` und OHNE `row-click`-Listener (und ausserhalb des Auswahl-Modus)
//   starten den Editor per Klick irgendwo in die bearbeitbare Zelle (`uiListClickEditsCell`).
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { UiListTableGroup } from '../utils/uiListTypes'
import { uiListClickEditsCell } from '../utils/uiListColMenu'
import type { UiListKey } from '../utils/uiListSelect'

export function useUiListTableRows(o: {
  props: { selectable?: boolean; rowTo?: (row: any) => string | undefined; quickSheet?: boolean; cellCopy?: boolean }
  emit: (event: any, ...args: any[]) => void
  rootEl: Ref<HTMLElement | null>
  allGroups: ComputedRef<UiListTableGroup[]>
  selActive: ComputedRef<boolean>
  selectMode: Ref<boolean>
  toggleKey: (k: UiListKey, range?: boolean) => void
  openQuickSheet: (row: any, rowEl?: HTMLElement | null) => void
}) {
  const { props, emit, rootEl, allGroups, selActive, selectMode, toggleKey } = o
  /** Im Modus: Klick auf die Zeile toggelt statt zu navigieren (capture, damit der NuxtLink nicht mehr reagiert). */
  function onRowClickCapture(e: MouseEvent, k: UiListKey) {
    if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return }
    if (!selActive.value || e.metaKey || e.ctrlKey || e.button !== 0) return
    const t = e.target as HTMLElement
    if (t.closest?.('a:not(.lt-hit), button, input, select, textarea, summary, label, [role="menu"]')) return
    e.preventDefault(); e.stopPropagation()
    toggleKey(k, e.shiftKey)
  }

  // Mobil: Long-Press startet den Auswahl-Modus.
  const isMobile = ref(false)
  let mq: MediaQueryList | null = null
  const onMq = () => { isMobile.value = !!mq?.matches }
  let lpTimer: ReturnType<typeof setTimeout> | null = null
  let lpX = 0, lpY = 0
  let suppressClick = false
  /** Schluckt den synthetischen Klick nach einem Long-Press GLOBAL (document, capture): sein Ziel kann schon ein teleportierter Scrim sein. */
  let swallowOff: (() => void) | null = null
  function swallowNextClick() {
    if (!import.meta.client) return
    swallowOff?.()
    const off = () => { document.removeEventListener('click', h, true); clearTimeout(t); if (swallowOff === off) swallowOff = null }
    const h = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); off() }
    const t = setTimeout(off, 700)
    document.addEventListener('click', h, true)
    swallowOff = off
  }
  function lpCancel() { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null } }
  function onRowPointerDown(e: PointerEvent, k: UiListKey) {
    if (hasRowLp) return
    if (!props.selectable || !isMobile.value || e.pointerType === 'mouse' || selActive.value) return
    if ((e.target as HTMLElement).closest?.('button, input, select, textarea, summary, label')) return
    lpX = e.clientX; lpY = e.clientY
    lpCancel()
    lpTimer = setTimeout(() => {
      lpTimer = null
      suppressClick = true
      setTimeout(() => { suppressClick = false }, 700)
      swallowNextClick()
      selectMode.value = true
      toggleKey(k)
      navigator.vibrate?.(10)
    }, 450)
  }
  function onRowPointerMove(e: PointerEvent) { if (lpTimer && Math.hypot(e.clientX - lpX, e.clientY - lpY) > 8) lpCancel() }
  function onRowContext(e: Event) { if (lpTimer || suppressClick) e.preventDefault() }
  // Delegierter Long-Press `row-longpress` (nur mit gebundenem Listener).
  const vnodeProps = getCurrentInstance()?.vnode.props ?? {}
  const hasRowLp = !!(vnodeProps.onRowLongpress || vnodeProps['onRow-longpress'])
  // Natives Schnell-Sheet: nur ohne eigenen Listener und ohne Bulk-Auswahl (dort gehört Long-Press dem Auswahl-Modus).
  const nativeLp = computed(() => !hasRowLp && props.quickSheet && !props.selectable && props.cellCopy)
  /** Formular-Tabellen (Zeile ohne `rowTo` und ohne `row-click`): Klick irgendwo in eine bearbeitbare Zelle (ausser Kopieren/Links/Knöpfe) startet
   *  direkt den Editor; Text markieren (Ziehen) nicht. Zeilen MIT Ziel öffnen beim Klick die Zeile — bearbeitet wird dort über den Stift (Hover-Pille). */
  function onCellEditClick(e: MouseEvent) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || selActive.value || suppressClick) return
    const t = e.target as HTMLElement
    if (t.closest?.('a:not(.lt-hit), button, input, select, textarea, summary, label, [role="menu"], .iec-editor, .iec-acts, .lt-act, .lt-sel')) return
    const sel = typeof getSelection === 'function' ? getSelection() : null
    if (sel && !sel.isCollapsed) return
    const row = e.currentTarget as HTMLElement
    for (const c of Array.from(row.querySelectorAll<HTMLElement>(':scope > .lt-cell'))) {
      const r = c.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) continue
      const iec = c.querySelector<HTMLElement>('.iec[data-editable]:not(.is-claimed)')
      if (!iec) return
      e.preventDefault(); e.stopPropagation()
      iec.dispatchEvent(new Event('iec-edit'))
      return
    }
  }
  function onRowCapture(e: MouseEvent, k: UiListKey, row: any) {
    if (props.selectable) onRowClickCapture(e, k)
    if (!e.cancelBubble && uiListClickEditsCell({ link: !!props.rowTo?.(row), rowClick: rowClickable(row), selecting: selActive.value })) onCellEditClick(e)
  }
  // Zeilen-Klick ohne URL (nur mit gebundenem Listener; `rowTo` hat Vorrang).
  const hasRowClick = !!(vnodeProps.onRowClick || vnodeProps['onRow-click'])
  const rowClickable = (row: any) => hasRowClick && !props.rowTo?.(row)
  function onRowActivate(e: MouseEvent, row: any) {
    if (!rowClickable(row) || e.button !== 0) return
    const t = e.target as HTMLElement
    if (t.closest?.('a, button, input, select, textarea, summary, label, [role="menu"], .lt-act, .lt-sel')) return
    const sel = typeof getSelection === 'function' ? getSelection() : null
    if (sel && !sel.isCollapsed && (e.currentTarget as HTMLElement).contains(sel.anchorNode)) return
    emit('row-click', row, e)
  }
  function onRowEnter(e: KeyboardEvent, row: any) {
    if (rowClickable(row)) { e.preventDefault(); emit('row-click', row, e) }
  }
  const rlActive = computed(() => hasRowLp || nativeLp.value)
  let rlTimer: ReturnType<typeof setTimeout> | null = null
  let rlX = 0, rlY = 0
  let rlFired = false
  function rlCancel() { if (rlTimer) { clearTimeout(rlTimer); rlTimer = null } }
  function rlRowAt(t: HTMLElement) {
    const el = t.closest?.('.lt-row') as HTMLElement | null
    if (!el || !rootEl.value) return undefined
    const rows = Array.from(rootEl.value.querySelectorAll('.lt-row'))
    const idx = rows.indexOf(el)
    return idx < 0 ? undefined : { row: allGroups.value.flatMap((g) => g.items)[idx], el }
  }
  function rlDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' || selActive.value) return
    const t = e.target as HTMLElement
    if (t.closest?.('button, input, select, textarea, .lt-act')) return
    const hit = rlRowAt(t)
    if (hit === undefined) return
    const { row, el } = hit
    rlFired = false
    rlCancel()
    rlX = e.clientX; rlY = e.clientY
    rlTimer = setTimeout(() => {
      rlTimer = null
      rlFired = true
      setTimeout(() => { rlFired = false }, 700)
      swallowNextClick()
      navigator.vibrate?.(10)
      if (hasRowLp) emit('row-longpress', row)
      else o.openQuickSheet(row, el)
    }, 450)
  }
  function rlMove(e: PointerEvent) { if (rlTimer && Math.hypot(e.clientX - rlX, e.clientY - rlY) > 10) rlCancel() }
  function rlClick(e: MouseEvent) { if (!rlFired) return; rlFired = false; e.preventDefault(); e.stopPropagation() }
  function rlContext(e: Event) { if (rlTimer || rlFired) e.preventDefault() }
  if (import.meta.client) onBeforeUnmount(() => { rlCancel(); swallowOff?.() })
  const mobileBulk = computed(() => selActive.value && isMobile.value)
  if (import.meta.client) {
    onMounted(() => {
      mq = matchMedia('(max-width: 720px)')
      onMq()
      mq.addEventListener('change', onMq)
    })
    onBeforeUnmount(() => { mq?.removeEventListener('change', onMq); lpCancel(); swallowOff?.(); document.documentElement.classList.remove('ui-list-bulk-active') })
    watch(mobileBulk, (on) => document.documentElement.classList.toggle('ui-list-bulk-active', !!on), { immediate: true })
  }
  return {
    nativeLp, hasRowClick, rowClickable, rlActive, mobileBulk, lpCancel, onRowPointerDown, onRowPointerMove, onRowContext, onRowCapture,
    onRowActivate, onRowEnter, rlDown, rlMove, rlClick, rlCancel, rlContext,
  }
}
