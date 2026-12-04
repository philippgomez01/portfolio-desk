// Teil von UiListTable (components/ui/list/Table.vue): Spaltenbreiten und fixierte Spalten — Grid-Spuren (`--lt-cols`), Kopf-Mindestbreite
// (Messung), Breite am Kopfrand ziehen, Doppelklick/`fitRequest`/`fitAll` (Breiten-Modi), kompakte Inhaltsbreite, sticky-Versatz der
// angehefteten Spalten (Messung per ResizeObserver) und der Trennschatten beim horizontalen Scrollen.
//
// - Spalten sind automatisch mind. so breit wie ihr Kopf: Titel + Hinweis + AKTIVE Indikatoren (Sortierpfeil, Filter/Schloss, Pin) werden
//   gemessen (`headMin`) und als Untergrenze in `gridCols` erzwungen — auch für feste `width`/gespeicherte `w`. Nie Ellipsis im Kopf (Desktop);
//   Ziehen kann nicht unter diese Breite. Wird die Summe zu breit, scrollt die Tabelle horizontal. Der Menü-Knopf zählt nicht (liegt bei Hover über
//   dem Kopfende); Touch (hover: none): im Fluss, gedimmt, zählt mit.
// - Kompakt (`compact`, nur Desktop): Kopftitel auf 2 Zeilen umbrochen — Mindestbreite einer Spalte = längstes Wort (+ Hinweis) statt voller Titel.
//   Breiten-Modi: Doppelklick auf den Rand = Kopfbreite (Shift/Alt = breitester Inhalt); `fitRequest` (aus useUiListColumns) setzt ALLE Spalten:
//   head | content | tight (eng, kurze Werte nie gekürzt). Gespeichert wird die Breite pro Nutzer (`w`). Feste `width: 'Npx'` bleibt Untergrenze.
// - Abgeschnittene Spaltentitel: Doppelklick auf den Spaltenrand («head») rechnet Zell-Padding, Lücken und den (noch fehlenden) Sortierpfeil mit
//   → Titel danach nie mit «…».
// - Spalten anheften (Excel «Fenster fixieren»): `UiListTableColumn.pinned` → Spalte sitzt links (nach der Auswahl-Spalte) per `position: sticky`
//   und bleibt beim horizontalen Scrollen stehen, die übrigen schieben sich darunter durch. Angeheftete werden immer zuerst gerendert.
//   Offsets werden aus den gemessenen Kopfzellen berechnet (ResizeObserver); Trennschatten erst bei scrollLeft > 0. Nur Desktop-Grid (> 720px).
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { UiListFilters, UiListTableColumn } from '../utils/uiListTypes'
import { uiListTrack } from '../utils/uiListTypes'
import { uiListMeasureNaturalLefts } from '../utils/uiListPin'
import { uiListHeadTrackW } from '../utils/uiListHeadTitle'
import { uiListCanHover as canHover, uiListCssEscape as esc } from '../utils/uiListTableDom'

/** Breiten-Modus: head = Kopfbreite, content = breitester Inhalt, tight = so eng wie möglich. */
export type UiListFitMode = 'head' | 'content' | 'tight'
type UiListCtl = { compact?: boolean; fitRequest?: { mode: UiListFitMode; id: number } | null; setWidth?: (key: string, w: number) => void }

export function useUiListTableWidths(o: {
  props: {
    columns: UiListTableColumn[]
    rows?: any[]
    groups?: unknown[]
    selectable?: boolean
    actionsWidth: string
    fitRequest?: { mode: UiListFitMode; id: number } | null
  }
  ctl: ComputedRef<UiListCtl | undefined>
  isCompact: ComputedRef<boolean>
  minW: ComputedRef<number>
  cols: ComputedRef<UiListTableColumn[]>
  viewCols: ComputedRef<UiListTableColumn[]>
  hasActions: ComputedRef<boolean>
  hasPin: ComputedRef<boolean>
  hasHeadActions: ComputedRef<boolean>
  rootEl: Ref<HTMLElement | null>
  headEl: Ref<HTMLElement | null>
  resizing: Ref<string | null>
  dragKey: Ref<string | null>
  selActive: ComputedRef<boolean>
  sort: Ref<string>
  dir: Ref<string>
  filters: Ref<UiListFilters>
  filterActive: (k: string) => boolean
  isLocked: (k: string) => boolean
  headCell: (k: string) => HTMLElement | null
  emit: (event: any, ...args: any[]) => void
}) {
  const { props, ctl, isCompact, minW, cols, viewCols, hasActions, hasPin, hasHeadActions, rootEl, headEl, resizing, dragKey, selActive, sort, dir, filters, filterActive, isLocked, headCell, emit } = o
  // Mindestbreite des Kopfs je Spalte (px), gemessen in measureHeads().
  const headMin = reactive<Record<string, number>>({})
  // Kompakt: gemessene Inhaltsbreite je Spalte (nur ohne manuelle Breite `w` genutzt).
  const autoW = reactive<Record<string, number>>({})
  function colTrack(c: UiListTableColumn) {
    const hm = headMin[c.key] ?? 0
    if (c.w) return `${Math.max(c.w, minW.value)}px` // manuelle Breite gewinnt, auch wenn der Titel dann abgeschnitten ist
    // Kompakt: Spalten ohne manuelle Breite = Inhaltsbreite (Tabelle füllt nicht mehr die ganze Breite).
    if (isCompact.value && autoW[c.key]) return `${Math.max(autoW[c.key]!, hm)}px`
    return uiListTrack(c.width, hm)
  }
  const hasPinned = computed(() => cols.value.some((c) => c.pinned))
  const lastPinnedKey = computed(() => cols.value.filter((c) => c.pinned).pop()?.key)
  const gridCols = computed(() => [
    ...(props.selectable ? ['var(--lt-sel-w, 28px)'] : []),
    ...viewCols.value.map(colTrack),
    ...(hasActions.value || hasPin.value ? [hasHeadActions.value ? `minmax(${props.actionsWidth}, max-content)` : props.actionsWidth] : []),
  ].join(' '))

  // Spaltenbreite: rechten Rand im Kopf ziehen; Doppelklick = Autofit (voller Titel bzw. breiteste Zelle).
  function onResizeStart(e: PointerEvent, k: string) {
    const cell = (e.currentTarget as HTMLElement).closest('.th-cell') as HTMLElement | null
    if (!cell) return
    e.preventDefault()
    const startX = e.clientX, startW = cell.getBoundingClientRect().width
    resizing.value = k
    const move = (ev: PointerEvent) => emit('resize', { key: k, w: Math.max(minW.value, Math.round(startW + ev.clientX - startX)) })
    const up = () => { resizing.value = null; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  // Spaltenbreiten-Modi (Doppelklick auf den Rand / Spalten-Dialog «Breiten»):
  //   head    = Titel einzeilig + Hinweis + aktive Werkzeuge (nie abgeschnitten)
  //   content = breitester Zelleninhalt (mind. Kopf-Untergrenze `headMin`, gedeckelt 600px)
  //   tight   = so eng wie möglich: Kopf zählt nur als längstes Wort (2 Zeilen, braucht `compact`), Zellen max. TIGHT_CAP —
  //             kurze Werte (Zahlen, Codes) werden nie gekürzt, lange Texte mit …
  const TIGHT_CAP = 96
  function headFullW(k: string) {
    const head = rootEl.value?.querySelector<HTMLElement>(`.th-cell[data-col="${esc(k)}"]`)
    if (!head) return 0
    const ws: number[] = []
    for (const ch of Array.from(head.children) as HTMLElement[]) {
      if (ch.classList.contains('th-resize')) continue
      const lab = ch.querySelector<HTMLElement>('.th-label')
      ws.push(lab ? textW(lab, lab.textContent ?? '') + thExtraW(ch, lab) + sortReserve(head, ch) : headChildW(ch))
    }
    return trackW(head, ws)
  }
  // Natürliche (ungekürzte) Inhaltsbreite einer Zelle: rechter Rand des letzten Textknotens/Bilds relativ zur Zelle.
  function cellNaturalW(cell: HTMLElement) {
    const base = cell.getBoundingClientRect().left
    let right = base
    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (!t.textContent?.trim() || (t.parentElement?.closest('.lt-vh'))) continue
      range.selectNodeContents(t)
      const b = range.getBoundingClientRect()
      if (b.width) right = Math.max(right, b.right)
    }
    cell.querySelectorAll<HTMLElement>('img, svg, canvas').forEach((el) => { const b = el.getBoundingClientRect(); if (b.width) right = Math.max(right, b.right) })
    return right - base + 4
  }
  function contentW(k: string) {
    let w = 0, i = 0
    for (const cell of Array.from(rootEl.value?.querySelectorAll<HTMLElement>(`.lt-cell[data-col="${esc(k)}"]`) ?? [])) {
      if (cell.closest('.lt-skel')) continue
      w = Math.max(w, cellNaturalW(cell))
      if (++i >= 400) break
    }
    return Math.min(600, w)
  }
  function fitWidth(k: string, mode: UiListFitMode) {
    const hm = headMin[k] ?? 0
    const w = mode === 'head' ? headFullW(k)
      : mode === 'content' ? Math.max(hm, contentW(k))
      : Math.max(hm, Math.min(contentW(k), TIGHT_CAP))
    return Math.max(minW.value, hm, Math.ceil(w))
  }
  function measureAutoW() {
    if (!isCompact.value || !rootEl.value) return
    for (const c of cols.value) {
      if (c.w) continue
      const w = Math.min(contentW(c.key), 600)
      if (w && autoW[c.key] !== Math.ceil(w)) autoW[c.key] = Math.ceil(w)
    }
  }
  /** Doppelklick auf den Rand: Kopfbreite; mit Shift/Alt: breitester Inhalt. */
  function autofit(k: string, e?: MouseEvent) {
    emit('resize', { key: k, w: fitWidth(k, e?.shiftKey || e?.altKey ? 'content' : 'head') })
  }
  /** Alle (verschiebbaren/ziehbaren) Spalten auf einen Modus setzen — misst nach dem nächsten Frame (Dichte/Kopf sind dann umgestellt). */
  async function fitAll(mode: UiListFitMode) {
    await nextTick()
    await new Promise<void>((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : r()))
    measureHeads()
    await nextTick()
    for (const c of cols.value) {
      if (!c.resizable) continue
      const w = fitWidth(c.key, mode)
      emit('resize', { key: c.key, w })
      ctl.value?.setWidth?.(c.key, w)
    }
  }
  if (import.meta.client) watch(() => props.fitRequest ?? ctl.value?.fitRequest, (r) => { if (r) fitAll(r.mode) })

  // Breite eines Kopf-Kinds im Ruhezustand. Der Menü-Knopf (`.th-menu`) zählt nur auf Touch mit (dort steht er im Fluss); mit Maus ist er
  // visuell versteckt (Werkzeuge in der Kopf-Pille) und belegt keine Breite.
  function headChildW(ch: HTMLElement) {
    if (ch.classList.contains('th-menu') && canHover()) return 0
    return ch.getBoundingClientRect().width
  }

  // Kopf-Mindestbreite: Titel (volle scrollWidth) + Hinweis + aktive Indikatoren (Sortierpfeil steckt im Titel-Knopf, Filter/Schloss, Pin).
  // Breite eines Textes in der Schrift des Labels (einzeilig, ohne Umbruch) — für kompakte Köpfe (längstes Wort / Volltext).
  function textW(lab: HTMLElement, text: string) {
    const host = lab.parentElement ?? lab
    const cs = getComputedStyle(lab)
    const s = document.createElement('span')
    s.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;pointer-events:none'
    s.style.fontSize = cs.fontSize; s.style.fontFamily = cs.fontFamily; s.style.fontWeight = cs.fontWeight
    s.style.letterSpacing = cs.letterSpacing; s.style.textTransform = cs.textTransform
    s.textContent = text
    host.appendChild(s)
    const w = s.getBoundingClientRect().width
    host.removeChild(s)
    return w
  }
  // Kopf-Spurbreite = Kinder + Lücke (`.th-cell` gap) + padding-inline der `.th-cell` (steckt in der Spur von gridCols) + Rundungsreserve.
  function trackW(cell: HTMLElement, ws: number[]) {
    const cs = getComputedStyle(cell)
    const gap = parseFloat(cs.columnGap) || 0
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)
    return uiListHeadTrackW(ws, gap, padX)
  }
  // Sortierbare, noch nicht sortierte Spalte: Platz für den Pfeil (13px + 4px Lücke) vorhalten, damit der Titel nach dem Sortieren nicht kürzt.
  function sortReserve(cell: HTMLElement, th: HTMLElement) {
    const c = props.columns.find((x) => x.key === cell.dataset.col)
    if (!c?.sortable || sort.value === c.key || !th.classList.contains('th')) return 0
    return 17
  }
  /** Breite der Geschwister des Labels im Titel-Knopf (Sortierpfeil) inkl. Lücke. */
  function thExtraW(th: HTMLElement, lab: HTMLElement) {
    let w = 0
    for (const x of Array.from(th.children) as HTMLElement[]) if (x !== lab) w += x.getBoundingClientRect().width + 4
    return w
  }
  // Kompakt: Titel wrappt auf 2 Zeilen → Untergrenze = längstes Wort + Hinweis + Indikatoren.
  function measureHeadsCompact(head: HTMLElement) {
    for (const el of Array.from(head.querySelectorAll<HTMLElement>('.th-cell[data-col]'))) {
      const ws: number[] = []
      for (const ch of Array.from(el.children) as HTMLElement[]) {
        if (ch.classList.contains('th-resize')) continue
        const lab = ch.querySelector<HTMLElement>('.th-label')
        if (lab) {
          const words = (lab.textContent ?? '').trim().split(/\s+/)
          const longest = words.reduce((a, b) => (b.length > a.length ? b : a), '')
          ws.push(Math.min(textW(lab, longest), textW(lab, lab.textContent ?? '')) + thExtraW(ch, lab) + sortReserve(el, ch))
        } else ws.push(headChildW(ch))
      }
      const v = Math.ceil(trackW(el, ws))
      const k = el.dataset.col!
      if (v > 0 && headMin[k] !== v) headMin[k] = v
    }
  }
  function measureHeads() {
    const head = headEl.value
    if (!head) return
    if (isCompact.value) return measureHeadsCompact(head)
    for (const el of Array.from(head.querySelectorAll<HTMLElement>('.th-cell[data-col]'))) {
      const ws: number[] = []
      for (const ch of Array.from(el.children) as HTMLElement[]) {
        if (ch.classList.contains('th-resize')) continue
        const lab = ch.querySelector<HTMLElement>('.th-label')
        ws.push(lab ? lab.scrollWidth + thExtraW(ch, lab) + sortReserve(el, ch) : headChildW(ch))
      }
      const k = el.dataset.col!
      const v = Math.ceil(trackW(el, ws))
      if (v > 0 && headMin[k] !== v) headMin[k] = v
    }
  }

  // Angeheftete Spalten: sticky-`left` = natürliche x-Position der Kopfzelle (bei scrollLeft 0) — folgt echten Spurbreiten (minmax/fr).
  const pinLeft = reactive<Record<string, number>>({})
  const scrolled = ref(false)
  function measurePins() {
    const head = headEl.value
    if (!head || dragKey.value || !head.offsetWidth || !hasPinned.value) return
    const els: HTMLElement[] = []
    const keys: string[] = []
    for (const c of cols.value) {
      if (!c.pinned) { delete pinLeft[c.key]; continue }
      const el = headCell(c.key)
      if (!el || !el.offsetWidth) continue
      els.push(el); keys.push(c.key)
    }
    // sticky-Zellen würden bei scrollLeft > 0 ihren Sticky-Versatz in offsetLeft mitliefern → natürlich messen
    const lefts = uiListMeasureNaturalLefts(els)
    keys.forEach((k, i) => { if (pinLeft[k] !== lefts[i]) pinLeft[k] = lefts[i]! })
  }
  const onScrollX = () => { scrolled.value = (rootEl.value?.scrollLeft ?? 0) > 0 }
  const pinStyle = (c: UiListTableColumn) => c.pinned && pinLeft[c.key] != null ? { '--lt-pl': `${pinLeft[c.key]}px` } : undefined
  const firstPinnedKey = computed(() => cols.value.find((c) => c.pinned)?.key)
  const pinClass = (c: UiListTableColumn) => c.pinned ? ['lt-pin', { 'lt-pin-first': c.key === firstPinnedKey.value, 'lt-pin-last': c.key === lastPinnedKey.value }] : undefined
  if (import.meta.client) {
    let ro: ResizeObserver | null = null
    onMounted(() => {
      measureHeads()
      document.fonts?.ready.then(measureHeads)
      measurePins()
      onScrollX()
      rootEl.value?.addEventListener('scroll', onScrollX, { passive: true })
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => { measurePins(); if (isCompact.value) measureHeads() })
        if (rootEl.value) ro.observe(rootEl.value)
        if (headEl.value) ro.observe(headEl.value)
      }
    })
    onBeforeUnmount(() => { ro?.disconnect(); rootEl.value?.removeEventListener('scroll', onScrollX) })
    watch([gridCols, () => cols.value.map((c) => `${c.key}${c.pinned ? '*' : ''}`).join(), dragKey, selActive], () => nextTick(measurePins), { flush: 'post' })
    watch(() => props.columns.map((c) => `${c.key}|${c.label}|${!!c.sortable}|${!!c.filter}|${!!c.movable}|${!!c.pinnable}`).join(), () => nextTick(measureHeads))
    watch(isCompact, () => nextTick(() => { for (const k of Object.keys(headMin)) delete headMin[k]; measureHeads(); measureAutoW() }))
    watch(() => [props.rows, props.groups, props.columns.map((c) => c.key).join()], () => nextTick(measureAutoW), { flush: 'post' })
    onMounted(() => { measureAutoW(); document.fonts?.ready.then(measureAutoW) })
    watch(() => Object.values(filters.value).map((f) => f?.values?.length ?? 0).join(), () => nextTick(measureHeads))
    // Aktive Indikatoren (Sortierpfeil, Filter/Schloss, angeheftet) stehen im Kopf → Mindestbreite neu messen.
    watch(() => [sort.value, dir.value, cols.value.map((c) => `${c.pinned ? 1 : 0}${c.filter && (filterActive(c.key) || isLocked(c.key)) ? 1 : 0}`).join()].join('|'), () => nextTick(measureHeads))
  }
  return { gridCols, hasPinned, scrolled, onResizeStart, autofit, fitAll, pinStyle, pinClass }
}
