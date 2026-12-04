// Teil von UiListTable (components/ui/list/Table.vue): Spaltenmenü (Markup `.lt-colmenu`) und Kopf-Pille (Markup `.lt-headfloat`, beide in Table.vue) —
// welche Spalte offen ist, Position, Einträge je Fähigkeit, Ausführen (sortieren, filtern, anheften, verschieben), Tastatur, Schliessen.
//
// Spaltenkopf (seit 0.20.0): Titel allein, daneben NUR aktive Indikatoren — Sortierpfeil ↑/↓ (im Titel-Knopf), gefüllter Trichter mit Zähler bzw.
// Schloss (lockedFilters; Klick öffnet den Filter-Popover), kleiner Pin bei angehefteter Spalte. Werkzeuge (seit 0.21.1): Maus → Hover auf den Kopf zeigt
// nach ~150 ms eine Kopf-Pille ÜBER der rechten oberen Kopfkante (wie Kopieren/Stift der Zellen, `.lt-headfloat`, uiListColPill): ↑ ↓ | Filter | Pin |
// ← →, ein Klick = Aktion (aktiver Pfeil erneut = Sortierung aufheben). Nichts überdeckt den Titel, der Kopf reserviert keine Breite. Zusätzlich das
// Spaltenmenü: Knopf ▾ (Touch: immer im Fluss, gedimmt; Maus: nur bei Tastaturfokus sichtbar), Rechtsklick auf den Kopf, Alt+↓ auf dem Titel. Einträge je Fähigkeit (utils/uiListColMenu.ts): Aufsteigend/Absteigend (aktive markiert) +
// «Sortierung entfernen» (sort = ''), «Filtern …» (öffnet den Filter-Popover) + «Filter entfernen», «Spalte anheften/lösen» (emit `pin`),
// «Nach links/rechts verschieben». Spalte ohne Fähigkeiten = kein Knopf. Menü: Popover an body, ↑/↓/Pos1/Ende, Enter, Esc (Fokus zurück).
// Klick auf den Titel (oder freie Kopffläche) sortiert weiterhin direkt. Labels `colMenu, sortClear, filterMenu, filterRemove, pinnedCol, moveLeft, moveRight`.
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { UiListTableColumn, UiListTableDir } from '../utils/uiListTypes'
import { uiListCellFloat, uiListColMenu, uiListColPill, uiListHasColMenu, uiListMoveNeighbors } from '../utils/uiListColMenu'
import type { UiListColMenuEntry, UiListFloatOwner } from '../utils/uiListColMenu'
import { uiListHeadTitleSync } from '../utils/uiListHeadTitle'
import { uiListCanHover as canHover } from '../utils/uiListTableDom'
import type { UiListTableFilterApi } from './useUiListTableFilter'
import { useUiFloatingLayer } from './useUiFloatingLayer'

export function useUiListTableColMenu(o: {
  cols: ComputedRef<UiListTableColumn[]>
  sort: Ref<string>
  dir: Ref<UiListTableDir>
  sortTo: (k: string, d: UiListTableDir) => void
  f: UiListTableFilterApi
  emit: (event: any, ...args: any[]) => void
  headCell: (k: string) => HTMLElement | null
  resizing: Ref<string | null>
  dragKey: Ref<string | null>
  isHeadDragging: () => boolean
}) {
  const { cols, sort, dir, sortTo, f, emit, headCell, resizing, dragKey } = o
  const { L, filterActive, isLocked, lockedText, openFilter, closeFilter, clearCol, fKey } = f
  // Spaltenmenü (Knopf ▾ am Kopfende, Rechtsklick auf den Kopf, Alt+↓ auf dem Titel): Sortieren, Filtern, Anheften, Verschieben —
  // nur Einträge, die die Spalte kann (uiListColMenu). Popover an body teleportiert (wie der Filter-Popover), Tastatur ↑/↓/Pos1/Ende/Enter/Esc.
  const MENU_W = 232
  const mKey = ref<string | null>(null)
  const mPos = reactive({ left: 0, top: null as number | null, bottom: null as number | null })
  const mEl = ref<HTMLElement | null>(null)
  let mTrigger: HTMLElement | null = null
  const mCol = computed(() => cols.value.find((c) => c.key === mKey.value))
  const colMenuOf = (c: UiListTableColumn): UiListColMenuEntry[] => uiListColMenu(c, {
    sort: sort.value, dir: dir.value, filtered: filterActive(c.key), locked: isLocked(c.key), cols: cols.value,
  })
  const mItems = computed(() => (mCol.value ? colMenuOf(mCol.value) : []))
  const MENU_ICON: Record<string, string> = {
    'sort-asc': 'arrow-up', 'sort-desc': 'arrow-down', 'sort-clear': 'x', filter: 'filter', 'filter-clear': 'x',
    pin: 'pin', unpin: 'pin', 'move-left': 'arrow-left', 'move-right': 'arrow-right',
  }
  function menuLabel(it: UiListColMenuEntry) {
    const l = L.value
    switch (it.id) {
      case 'sort-asc': return l.sortAsc
      case 'sort-desc': return l.sortDesc
      case 'sort-clear': return l.sortClear
      case 'filter': return it.disabled ? lockedText.value : l.filterMenu
      case 'filter-clear': return l.filterRemove
      case 'pin': return l.pinCol
      case 'unpin': return l.unpinCol
      case 'move-left': return l.moveLeft
      case 'move-right': return l.moveRight
    }
  }
  function openColMenu(c: UiListTableColumn, trigger: HTMLElement | null) {
    if (mKey.value === c.key) return closeColMenu(true)
    const cell = headCell(c.key)
    const anchor = trigger ?? cell
    if (!anchor || !cell) return
    const r = anchor.getBoundingClientRect(), rc = cell.getBoundingClientRect()
    if (!rc.width) return
    closeFilter()
    const est = 40 + colMenuOf(c).length * 34
    const below = window.innerHeight - rc.bottom - 12, above = rc.top - 12
    const up = est > below && above > below
    const left = c.align === 'right' ? rc.left : r.right - MENU_W
    mPos.left = Math.max(8, Math.min(left, window.innerWidth - MENU_W - 8))
    mPos.top = up ? null : rc.bottom + 4
    mPos.bottom = up ? window.innerHeight - rc.top + 4 : null
    const mb = cell.querySelector<HTMLElement>('.th-menu')
    mTrigger = trigger ?? (mb && canHover() ? null : mb) ?? cell.querySelector<HTMLElement>('.th')
    mKey.value = c.key
    nextTick(() => mEl.value?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"]), [role="menuitemradio"]')?.focus())
  }
  function closeColMenu(refocus = false) {
    if (!mKey.value) return
    mKey.value = null
    const t = mTrigger
    if (refocus && t) nextTick(() => { if (t.isConnected) t.focus() })
  }
  function runMenu(it: UiListColMenuEntry) {
    const c = mCol.value
    if (!c || it.disabled) return
    const trigger = mTrigger
    closeColMenu(it.id !== 'filter')
    switch (it.id) {
      case 'sort-asc': sortTo(c.key, 'asc'); break
      case 'sort-desc': sortTo(c.key, 'desc'); break
      case 'sort-clear': sort.value = ''; break
      case 'filter': nextTick(() => openFilter(c, headCell(c.key), trigger)); break
      case 'filter-clear': clearCol(c.key); break
      case 'pin': emit('pin', c.key, true); break
      case 'unpin': emit('pin', c.key, false); break
      case 'move-left': { const p = uiListMoveNeighbors(cols.value, c.key).prev; if (p) emit('move', { from: c.key, to: p, after: false }); break }
      case 'move-right': { const n = uiListMoveNeighbors(cols.value, c.key).next; if (n) emit('move', { from: c.key, to: n, after: true }); break }
    }
  }
  function onMenuKey(e: KeyboardEvent) {
    const items = Array.from(mEl.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])') ?? [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeColMenu(true) }
    else if (e.key === 'Tab') closeColMenu()
    else if (!items.length) return
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]!.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length]!.focus() }
    else if (e.key === 'Home') { e.preventDefault(); items[0]!.focus() }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]!.focus() }
  }
  /** Alt+↓ (bzw. Kontextmenü-Taste) auf dem Spaltentitel öffnet das Menü. */
  function onHeadKey(c: UiListTableColumn, e: KeyboardEvent) {
    if (!uiListHasColMenu(c)) return
    if ((e.altKey && e.key === 'ArrowDown') || e.key === 'ContextMenu') { e.preventDefault(); openColMenu(c, null) }
  }
  function onHeadContext(c: UiListTableColumn, e: MouseEvent) {
    if (!uiListHasColMenu(c) || (e.target as HTMLElement).closest?.('.th-resize')) return
    e.preventDefault()
    openColMenu(c, null)
  }
  // Esc (Rückfall bei Fokus ausserhalb; im Menü: onMenuKey mit stopPropagation) + Klick daneben: Overlay-Stapel.
  useUiFloatingLayer({
    open: () => !!mKey.value,
    onClose: () => closeColMenu(true),
    outside: {
      inside: () => [mEl.value],
      ignore: (t) => !!(t as HTMLElement).closest?.('.th-menu'),
      onOutside: () => closeColMenu(),
    },
  })
  function onMenuScroll(e: Event) { if (!mEl.value?.contains(e.target as Node)) closeColMenu() }
  function onMenuResize() { closeColMenu() }
  watch(mKey, (k) => {
    if (!import.meta.client) return
    if (k) {
      window.addEventListener('scroll', onMenuScroll, true)
      window.addEventListener('resize', onMenuResize)
    } else {
      window.removeEventListener('scroll', onMenuScroll, true)
      window.removeEventListener('resize', onMenuResize)
    }
  })
  onBeforeUnmount(() => { mKey.value = null })

  // Kopf-Pille (Maus/Hover-Geräte): Hover auf einen Spaltenkopf zeigt nach ~150 ms die Werkzeuge der Spalte als Pille ÜBER der rechten oberen
  // Kopfkante (wie Kopieren/Stift der Zellen, gleicher Koordinator uiListCellFloat → höchstens eine Pille). Ein Klick = Aktion, kein Menü dazwischen;
  // nichts liegt über dem Titel, der Kopf reserviert keine Breite. Touch: Knopf ▾ + Menü. Tastatur: Alt+↓ / Kontextmenü-Taste / Knopf ▾ (Fokus).
  const hKey = ref<string | null>(null)
  const hPos = reactive({ left: 0, top: 0, below: false })
  let hWant: string | null = null
  let hHideT: ReturnType<typeof setTimeout> | null = null
  const hCol = computed(() => cols.value.find((c) => c.key === hKey.value))
  const hItems = computed(() => (hCol.value ? uiListColPill(hCol.value, {
    sort: sort.value, dir: dir.value, filtered: filterActive(hCol.value.key), locked: isLocked(hCol.value.key), cols: cols.value,
  }) : []))
  function placeHeadPill(k: string | null) {
    const c = k ? cols.value.find((x) => x.key === k) : undefined
    const cell = k ? headCell(k) : null
    if (!c || !cell || !uiListHasColMenu(c) || resizing.value || dragKey.value || o.isHeadDragging() || mKey.value || fKey.value === k) { hKey.value = null; return }
    const r = cell.getBoundingClientRect()
    if (!r.width) { hKey.value = null; return }
    const below = r.top < 44
    hPos.left = Math.max(48, Math.min(r.right, window.innerWidth - 8))
    hPos.top = below ? r.bottom + 4 : r.top - 4
    hPos.below = below
    hKey.value = k
  }
  const headOwner: UiListFloatOwner = { show() { placeHeadPill(hWant) }, hide() { hKey.value = null } }
  function clearHeadHide() { if (hHideT) { clearTimeout(hHideT); hHideT = null } }
  function onHeadEnter(c: UiListTableColumn, e: PointerEvent) {
    if (e.pointerType === 'touch' || !canHover()) return
    // Tooltip nur bei abgeschnittenem Titel (einmalige Messung beim Betreten, kein ResizeObserver)
    uiListHeadTitleSync((e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('.th-label'), c.label)
    if (!uiListHasColMenu(c)) return
    clearHeadHide()
    hWant = c.key
    if (hKey.value) placeHeadPill(c.key) // Pille schon offen → ohne Verzögerung zur Nachbarspalte
    else uiListCellFloat.request(headOwner)
  }
  function headHide(now = false) {
    uiListCellFloat.cancel(headOwner)
    clearHeadHide()
    const done = () => { hHideT = null; hKey.value = null; hWant = null; uiListCellFloat.released(headOwner) }
    if (now || !hKey.value) done()
    else hHideT = setTimeout(done, 180)
  }
  function headKeep() { uiListCellFloat.cancel(); clearHeadHide() }
  function pillIcon(it: UiListColMenuEntry) { return it.disabled && it.id === 'filter' ? 'lock' : MENU_ICON[it.id]! }
  function pillTitle(it: UiListColMenuEntry) {
    if ((it.id === 'sort-asc' || it.id === 'sort-desc') && it.on) return L.value.sortClear
    return menuLabel(it) ?? ''
  }
  /** Nach Verschieben/Anheften wandert die Spalte → Pille folgt ihr (sofern sie noch offen ist). */
  function followHeadPill(k: string) {
    nextTick(() => requestAnimationFrame(() => { if (hKey.value === k) placeHeadPill(k) }))
  }
  function runPill(it: UiListColMenuEntry) {
    const c = hCol.value
    if (!c || it.disabled) return
    switch (it.id) {
      case 'sort-asc': case 'sort-desc': {
        if (it.on) sort.value = ''
        else sortTo(c.key, it.id === 'sort-asc' ? 'asc' : 'desc')
        break
      }
      case 'filter': {
        headHide(true)
        const cell = headCell(c.key)
        openFilter(c, cell, cell?.querySelector<HTMLElement>('.th') ?? null)
        break
      }
      case 'pin': case 'unpin': emit('pin', c.key, it.id === 'pin'); followHeadPill(c.key); break
      case 'move-left': case 'move-right': {
        const n = uiListMoveNeighbors(cols.value, c.key)
        if (it.id === 'move-left' && n.prev) emit('move', { from: c.key, to: n.prev, after: false })
        if (it.id === 'move-right' && n.next) emit('move', { from: c.key, to: n.next, after: true })
        followHeadPill(c.key)
        break
      }
    }
  }
  function onHeadScroll() { if (hKey.value || hWant) headHide(true) }
  if (import.meta.client) {
    watch([resizing, dragKey, mKey, fKey], () => { if (resizing.value || dragKey.value || mKey.value || (fKey.value && fKey.value === hKey.value)) headHide(true) })
    watch(hKey, (k, old) => {
      if (k && !old) window.addEventListener('scroll', onHeadScroll, true)
      else if (!k && old) window.removeEventListener('scroll', onHeadScroll, true)
    })
    onBeforeUnmount(() => { window.removeEventListener('scroll', onHeadScroll, true); clearHeadHide(); uiListCellFloat.released(headOwner) })
  }

  return {
    MENU_W, MENU_ICON, mKey, mPos, mEl, mCol, mItems, menuLabel, openColMenu, closeColMenu, runMenu, onMenuKey, onHeadKey, onHeadContext,
    hCol, hPos, hItems, onHeadEnter, headHide, headKeep, pillIcon, pillTitle, runPill,
  }
}
