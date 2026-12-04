// Teil von UiListTable (components/ui/list/Table.vue): Chip-Zeile der aktiven Filter über dem Kopf und das Menü «+ Filter»
// (Markup `.lt-chips`/`.lt-addmenu` in Table.vue). Öffnet den Filter-Popover über useUiListTableFilter.
//
// Optional `filterChips` (Default true): Chips je gefilterter Spalte oberhalb der Kopfzeile (Klick = Popover, x = Filter weg, «Alle entfernen»).
// Chip-Zeile (Views-Umbau): `filterColumns` (optional, `{ key, label, filter }[]` = ALLE filterbaren Spalten inkl. ausgeblendeter) → Chips
// erscheinen auch für aktive Filter ausgeblendeter Spalten (Klick öffnet das Popover am Chip) und die Zeile bekommt den Knopf «+ Filter»
// (Label `addFilter`): Menü mit allen filterbaren Spalten, Auswahl öffnet das Popover der Spalte am Knopf. Slot `#chips-end` = rechtsbündig in
// der Chip-Zeile (z.B. <UiListViewChanges :views>); Prop `chipsEnd` (boolean) sagt der Tabelle, dass der Slot Inhalt haben kann (Zeile rendert dann
// auch ohne Chips; ist der Slot leer, bleibt sie unsichtbar). Mobil (kein Spaltenkopf) bleibt die Zeile sichtbar, Chips scrollen horizontal und
// sind klickbar. Die Zeile ist `position: sticky; left: 0; width: 100%` → bei horizontal scrollender Tabelle immer volle sichtbare Breite.
// Basis-Filter einer Preset-Ansicht (`lockedFilters`) sind KEINE Chips (auch nicht von «Alle entfernen» berührt, nicht im «+ Filter»-Menü).
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type { UiListFilters, UiListTableColumn } from '../utils/uiListTypes'
import type { UiListTableFilterApi } from './useUiListTableFilter'
import { useUiFloatingLayer } from './useUiFloatingLayer'

export function useUiListTableFilterChips(o: {
  props: {
    columns: UiListTableColumn[]
    filterChips?: boolean
    filterColumns?: { key: string; label: string; filter: 'values' | 'number' | 'both' }[]
  }
  filters: Ref<UiListFilters>
  f: UiListTableFilterApi
  headCell: (k: string) => HTMLElement | null
}) {
  const { props, filters, f, headCell } = o
  const { colOf, openFilter, closeFilter, filterActive, isLocked, optionsOf, fmtNum } = f
  function openChip(k: string, e?: MouseEvent) {
    const c = colOf(k)
    if (!c) return
    const cell = props.columns.some((x) => x.key === k) ? headCell(k) : null
    // Sichtbare Spalte mit Kopf: Popover unter der Kopfzelle. Ausgeblendet / mobil (kein Kopf): am Chip verankert.
    const chip = (e?.currentTarget as HTMLElement | null)?.closest('.lt-chip') as HTMLElement | null
    if (cell && cell.getBoundingClientRect().width) openFilter(c, cell, cell.querySelector<HTMLElement>('.th-filter'))
    else if (chip) openFilter(c, chip, chip.querySelector<HTMLElement>('.lt-chip-main'))
  }

  // «+ Filter»: Menü aller filterbaren Spalten → Popover der gewählten Spalte am Knopf.
  const addOpen = ref(false)
  const addBtn = ref<HTMLElement | null>(null)
  const addEl = ref<HTMLElement | null>(null)
  const addPos = reactive({ left: 0, top: 0 })
  const addCols = computed(() => (props.filterColumns ?? []).filter((c) => c.filter && !isLocked(c.key)))
  function toggleAdd(e: MouseEvent) {
    if (addOpen.value) return closeAdd()
    const el = e.currentTarget as HTMLElement
    addBtn.value = el
    const r = el.getBoundingClientRect()
    addPos.left = Math.max(8, Math.min(r.left, window.innerWidth - 240 - 8))
    addPos.top = r.bottom + 4
    closeFilter()
    addOpen.value = true
    nextTick(() => addEl.value?.querySelector<HTMLElement>('[role="menuitem"]')?.focus())
  }
  function closeAdd(refocus = false) { addOpen.value = false; if (refocus) addBtn.value?.focus() }
  function pickAdd(c: { key: string }) {
    const col = colOf(c.key)
    const btn = addBtn.value
    closeAdd()
    if (col && btn) nextTick(() => openFilter(col, btn, btn))
  }
  // Esc im Menü: lokal (preventDefault, läuft weiter wie bisher) + «beansprucht», damit der Stapel am document nicht
  // den Dialog darunter schliesst; Rückfall bei Fokus ausserhalb + Klick daneben: Overlay-Stapel.
  const addLayer = useUiFloatingLayer({
    open: () => addOpen.value,
    onClose: () => closeAdd(true),
    outside: { inside: () => [addEl.value, addBtn.value], onOutside: () => closeAdd() },
  })
  function onAddKey(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); addLayer.claimEscape(e); closeAdd(true); return }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const items = Array.from(addEl.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    if (!items.length) return
    e.preventDefault()
    const i = items.indexOf(document.activeElement as HTMLElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]!.focus()
  }
  watch(addOpen, (o) => {
    if (!import.meta.client) return
    if (o) { window.addEventListener('scroll', onScrollAddAny, true); window.addEventListener('resize', onResizeAdd) }
    else { window.removeEventListener('scroll', onScrollAddAny, true); window.removeEventListener('resize', onResizeAdd) }
  })
  function onScrollAddAny(e: Event) { if (!addEl.value?.contains(e.target as Node)) closeAdd() }
  function onResizeAdd() { closeAdd() }
  onBeforeUnmount(() => { addOpen.value = false })

  // Chips der aktiven Filter.
  const chips = computed(() => {
    if (props.filterChips === false) return []
    const hidden = (props.filterColumns ?? []).filter((c) => !props.columns.some((x) => x.key === c.key)) as UiListTableColumn[]
    return [...props.columns, ...hidden].filter((c) => c.filter && filterActive(c.key) && !isLocked(c.key)).map((c) => {
      const f = filters.value[c.key]!
      const parts: string[] = []
      if (f.values?.length) {
        const opts = optionsOf(c.key)
        const lab = (v: string) => opts.find((o) => o.value === v)?.label ?? v
        parts.push(lab(f.values[0]!) + (f.values.length > 1 ? ` +${f.values.length - 1}` : ''))
      }
      const lo = f.min != null && !Number.isNaN(f.min) ? f.min : null
      const hi = f.max != null && !Number.isNaN(f.max) ? f.max : null
      if (lo != null && hi != null) parts.push(lo === hi ? fmtNum(lo) : `${fmtNum(lo)} – ${fmtNum(hi)}`)
      else if (lo != null) parts.push(`≥ ${fmtNum(lo)}`)
      else if (hi != null) parts.push(`≤ ${fmtNum(hi)}`)
      return { key: c.key, label: c.label, text: parts.join(', ') }
    })
  })
  function clearAllFilters() {
    closeFilter()
    const drop = new Set(chips.value.map((c) => c.key))
    filters.value = Object.fromEntries(Object.entries(filters.value).filter(([k]) => !drop.has(k)))
  }
  return { openChip, addOpen, addEl, addPos, addCols, toggleAdd, pickAdd, onAddKey, filterActive, chips, clearAllFilters }
}
