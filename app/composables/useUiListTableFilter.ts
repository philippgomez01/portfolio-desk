// Teil von UiListTable (components/ui/list/Table.vue): Zustand und Logik des Excel-Filter-Popovers (Markup `.lt-pop` in Table.vue) —
// welche Spalte offen ist, Position (an body teleportiert, position: fixed), Werte-Auswahl, Zahlen-Entwurf (debounced), Presets, Tastatur,
// Schliessen bei Klick daneben/Scroll/Resize, Schreiben von v-model:filters.
//
// Excel-Filter im Spaltenkopf: Spalte mit `filter: 'values' | 'number' | 'both'` bekommt einen Trichter, der ein Popover öffnet
// (Sortier-Umschalter, Werte-Zeilen mit Suche ab >6 Optionen, «Nur», Von/Bis + Presets «= 0»/«> 0»).
// v-model:filters (UiListFilters = Record<key, { values?, min?, max? }>),
// Prop `filterOptions(key) → [{ value, label, count? }]` für 'values'/'both'. Gefiltert wird vom AUFRUFER (wie beim Sortieren);
// keine Werte gewählt = kein Filter. Helfer `uiListFilterActive`/`uiListFilterCount` in utils/uiListTypes.
// Optional `filterRange(key) → { min, max } | null` (Datenbereich: Platzhalter + Hinweis «Bereich: 0 – 42»; Presets nur wenn 0 drin liegt).
// Tastatur im Popover: ↑/↓ durch Optionen (auch aus der Suche), Leertaste schaltet um, Enter/Cmd+Enter schliesst, Esc schliesst + Fokus zurück
// auf den Trichter; Enter in der Suche bei genau 1 Treffer = «nur diesen».
// Preset-Ansichten (useUiListViews): Props `lockedFilters` (= `views.lockedFilters`) + `lockedName` (= `views.activeName`) → deren Basis-Filter sind
// gesperrt; der Trichter der Spalte zeigt ein Schloss mit Hinweis (Label `viewLockedFilter`).
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { UiListColumnFilter, UiListFilterOption, UiListFilters, UiListLabels, UiListTableColumn } from '../utils/uiListTypes'
import { uiListFilterActive, uiListSelection, uiListSelectionCommit } from '../utils/uiListTypes'
import { fmtInt } from '../utils/uiFormat'
import { useUiFloatingLayer } from './useUiFloatingLayer'

export function useUiListTableFilter(o: {
  props: {
    columns: UiListTableColumn[]
    filterColumns?: { key: string; label: string; filter: 'values' | 'number' | 'both' }[]
    filterOptions?: (key: string) => UiListFilterOption[]
    filterRange?: (key: string) => { min: number; max: number } | null
    lockedFilters?: string[]
    lockedName?: string
  }
  filters: Ref<UiListFilters>
  L: ComputedRef<UiListLabels>
}) {
  const { props, filters, L } = o
  const POP_W = 280
  const SEARCH_MIN = 6
  const fKey = ref<string | null>(null)
  const fPos = reactive({ left: 0, top: null as number | null, bottom: null as number | null, maxH: 480, up: false })
  const fSearch = ref('')
  const fTrigger = ref<HTMLElement | null>(null)
  const popEl = ref<HTMLElement | null>(null)
  const colOf = (k: string | null): UiListTableColumn | undefined =>
    props.columns.find((c) => c.key === k) ?? (props.filterColumns?.find((c) => c.key === k) as UiListTableColumn | undefined)
  const fCol = computed(() => colOf(fKey.value))
  const popStyle = computed(() => ({
    left: `${fPos.left}px`, width: `${POP_W}px`, maxHeight: `${fPos.maxH}px`,
    ...(fPos.top != null ? { top: `${fPos.top}px` } : { bottom: `${fPos.bottom}px` }),
  }))
  const filterActive = (k: string) => uiListFilterActive(filters.value[k])
  const lockedSet = computed(() => new Set(props.lockedFilters ?? []))
  const isLocked = (k: string) => lockedSet.value.has(k)
  const lockedText = computed(() => (L.value.viewLockedFilter ?? '').replace('{name}', props.lockedName ?? ''))
  const hasValues = (c: UiListTableColumn) => c.filter === 'values' || c.filter === 'both'
  const hasNumber = (c: UiListTableColumn) => c.filter === 'number' || c.filter === 'both'
  const optionsOf = (k: string): UiListFilterOption[] => props.filterOptions?.(k) ?? []
  const rangeOf = (k: string) => props.filterRange?.(k) ?? null
  const fmtNum = (n: number) => (Number.isInteger(n) ? fmtInt(n) : String(n))

  // Zahlen-Entwurf (debounced übernommen).
  const numMin = ref('')
  const numMax = ref('')
  let numTimer: ReturnType<typeof setTimeout> | null = null
  const parseNum = (v: string): number | null => { const n = v.trim() === '' ? null : Number(v); return n == null || Number.isNaN(n) ? null : n }
  function syncDraft(k: string) {
    const f = filters.value[k]
    numMin.value = f?.min != null ? String(f.min) : ''
    numMax.value = f?.max != null ? String(f.max) : ''
  }
  function commitNum(k: string) {
    numTimer = null
    setFilter(k, { min: parseNum(numMin.value), max: parseNum(numMax.value) })
  }
  function flushNum() {
    if (!numTimer) return
    clearTimeout(numTimer)
    if (fKey.value) commitNum(fKey.value)
  }
  function onNumInput(f: 'min' | 'max', v: unknown) {
    (f === 'min' ? numMin : numMax).value = v == null ? '' : String(v)
    if (numTimer) clearTimeout(numTimer)
    const k = fKey.value
    if (k) numTimer = setTimeout(() => commitNum(k), 250)
  }
  // Externe Änderungen (Zurücksetzen, Chip-x) in den Entwurf spiegeln, ohne Tippen zu überschreiben.
  watch(() => (fKey.value ? filters.value[fKey.value] : undefined), (f) => {
    if (numTimer) return
    if (parseNum(numMin.value) !== (f?.min ?? null)) numMin.value = f?.min != null ? String(f.min) : ''
    if (parseNum(numMax.value) !== (f?.max ?? null)) numMax.value = f?.max != null ? String(f.max) : ''
  })
  const presetOk = computed(() => {
    const k = fKey.value
    const r = k ? rangeOf(k) : null
    return !r || (r.min <= 0 && r.max >= 0)
  })
  const presetOn = (kind: 'zero' | 'gt') => {
    const f = fKey.value ? filters.value[fKey.value] : undefined
    return kind === 'zero' ? f?.min === 0 && f?.max === 0 : f?.min === 1 && f?.max == null
  }
  function applyPreset(kind: 'zero' | 'gt') {
    const k = fKey.value
    if (!k) return
    if (numTimer) { clearTimeout(numTimer); numTimer = null }
    const patch = presetOn(kind) ? { min: null, max: null } : kind === 'zero' ? { min: 0, max: 0 } : { min: 1, max: null }
    setFilter(k, patch)
    syncDraft(k)
  }

  function openFilter(c: UiListTableColumn, cell: HTMLElement | null, trigger: HTMLElement | null) {
    if (fKey.value === c.key) return closeFilter()
    if (!cell) return
    const r = cell.getBoundingClientRect()
    if (!r.width) return // Kopf ausgeblendet (mobil)
    flushNum()
    const n = optionsOf(c.key).length
    const est = 100 + (hasValues(c) ? (n > SEARCH_MIN ? 48 : 0) + 44 + Math.min(280, n * 32 + 8) : 0) + (hasNumber(c) ? 130 : 0)
    const below = window.innerHeight - r.bottom - 12, above = r.top - 12
    const up = est > below && above > below
    const left = c.align === 'right' ? r.right - POP_W : r.left
    fPos.left = Math.max(8, Math.min(left, window.innerWidth - POP_W - 8))
    fPos.up = up
    fPos.top = up ? null : r.bottom + 4
    fPos.bottom = up ? window.innerHeight - r.top + 4 : null
    fPos.maxH = Math.max(180, up ? above : below)
    fSearch.value = ''
    syncDraft(c.key)
    fTrigger.value = trigger
    fKey.value = c.key
    nextTick(() => {
      const inp = popEl.value?.querySelector<HTMLElement>('.lt-pop-search input')
      ;(inp ?? popEl.value)?.focus()
    })
  }
  function onFunnel(c: UiListTableColumn, e: MouseEvent) {
    if (isLocked(c.key)) return
    const btn = e.currentTarget as HTMLElement
    openFilter(c, btn.closest('.th-cell') as HTMLElement | null, btn)
  }
  function closeFilter(refocus = false) {
    flushNum()
    const t = fTrigger.value
    fKey.value = null
    noneDraft.value = false
    if (refocus && t) nextTick(() => { if (t.isConnected) t.focus() })
  }
  function setFilter(k: string, patch: Partial<UiListColumnFilter>) {
    const f = { ...filters.value[k], ...patch }
    const next = { ...filters.value }
    if (uiListFilterActive(f)) next[k] = f
    else delete next[k]
    filters.value = next
  }
  function clearCol(k: string) {
    noneDraft.value = false
    if (fKey.value === k) { if (numTimer) { clearTimeout(numTimer); numTimer = null } }
    setFilter(k, { values: undefined, min: null, max: null })
    if (fKey.value === k) syncDraft(k)
  }

  // Werte-Auswahl. Keine `values` = kein Filter = alles angehakt.
  // `noneDraft`: popover-lokaler Leer-Entwurf (0 gewählt) — Filter bleibt entfernt, `values: []` wird nie geschrieben.
  const noneDraft = ref(false)
  watch(() => (fKey.value ? filters.value[fKey.value]?.values : undefined), (v) => { if (v?.length) noneDraft.value = false })
  const shownOptions = computed(() => {
    const k = fKey.value
    if (!k) return []
    const q = fSearch.value.trim().toLowerCase()
    const all = optionsOf(k)
    return q ? all.filter((o) => o.label.toLowerCase().includes(q)) : all
  })
  const selSet = computed(() => {
    const k = fKey.value
    return k ? uiListSelection(optionsOf(k).map((o) => o.value), filters.value[k]?.values, noneDraft.value) : new Set<string>()
  })
  const totalCount = computed(() => (fKey.value ? optionsOf(fKey.value).length : 0))
  const selectedCount = computed(() => (fKey.value ? optionsOf(fKey.value).filter((o) => selSet.value.has(o.value)).length : 0))
  const selectedOfText = computed(() => (L.value.selectedOf ?? '').replace('{n}', String(selectedCount.value)).replace('{total}', String(totalCount.value)))
  const allState = computed<'all' | 'some' | 'none'>(() => {
    const n = shownOptions.value.filter((o) => selSet.value.has(o.value)).length
    return n === 0 ? 'none' : n === shownOptions.value.length ? 'all' : 'some'
  })
  function commit(k: string, set: Set<string>) {
    const r = uiListSelectionCommit(optionsOf(k).map((o) => o.value), set)
    noneDraft.value = r.none
    setFilter(k, { values: r.values })
  }
  function toggleValue(v: string) {
    const k = fKey.value
    if (!k) return
    const set = new Set(selSet.value)
    if (set.has(v)) set.delete(v); else set.add(v)
    commit(k, set)
  }
  function onlyValue(v: string) { if (fKey.value) commit(fKey.value, new Set([v])) }
  function toggleAll() {
    const k = fKey.value
    if (!k) return
    const set = new Set(selSet.value)
    if (allState.value === 'all') for (const o of shownOptions.value) set.delete(o.value)
    else for (const o of shownOptions.value) set.add(o.value)
    commit(k, set)
  }

  // Tastatur im Popover (Esc: Overlay-Stapel, s. unten).
  function onPopKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement
    const onOpt = t.classList?.contains('lt-pop-opt')
    const inSearch = !!t.closest?.('.lt-pop-search')
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const els = Array.from(popEl.value?.querySelectorAll<HTMLElement>('.lt-pop-opt') ?? [])
      if (!els.length) return
      e.preventDefault()
      const i = onOpt ? els.indexOf(t) : -1
      if (e.key === 'ArrowDown') els[Math.min(i + 1, els.length - 1)]?.focus()
      else if (i > 0) els[i - 1]?.focus()
      else popEl.value?.querySelector<HTMLElement>('.lt-pop-search input')?.focus()
    } else if (e.key === ' ' && onOpt) {
      e.preventDefault()
      toggleValue(t.dataset.value!)
    } else if (e.key === 'Enter') {
      if ((e.metaKey || e.ctrlKey)) { e.preventDefault(); return closeFilter(true) }
      if (inSearch && shownOptions.value.length === 1) { e.preventDefault(); return onlyValue(shownOptions.value[0]!.value) }
      if (t.tagName === 'BUTTON') return
      e.preventDefault()
      closeFilter(true)
    }
  }
  // Esc + Klick daneben: Overlay-Stapel (`useUiFloatingLayer`) — Esc trifft das zuletzt Geöffnete (im Dialog erst das
  // Popover, dann den Dialog), am document wie früher der eigene Listener (Bubble-Phase, preventDefault).
  useUiFloatingLayer({
    open: () => !!fKey.value,
    onClose: () => closeFilter(true),
    onEscape: (e) => { e.preventDefault(); closeFilter(true) },
    outside: {
      inside: () => [popEl.value],
      ignore: (t) => !!(t as HTMLElement).closest?.('.th-filter, .lt-chip, .lt-addf'),
      onOutside: () => closeFilter(),
    },
  })
  function onScrollAny(e: Event) { if (!popEl.value?.contains(e.target as Node)) closeFilter() }
  function onResizeWin() { closeFilter() }
  watch(fKey, (k) => {
    noneDraft.value = false
    if (!import.meta.client) return
    if (k) {
      window.addEventListener('scroll', onScrollAny, true)
      window.addEventListener('resize', onResizeWin)
    } else {
      window.removeEventListener('scroll', onScrollAny, true)
      window.removeEventListener('resize', onResizeWin)
    }
  })
  onBeforeUnmount(() => { fKey.value = null })
  return {
    L, SEARCH_MIN, fKey, fPos, fSearch, popEl, colOf, fCol, popStyle, filterActive, isLocked, lockedText, hasValues, hasNumber, optionsOf,
    rangeOf, fmtNum, numMin, numMax, onNumInput, presetOk, presetOn, applyPreset, openFilter, onFunnel, closeFilter, clearCol,
    shownOptions, selSet, totalCount, selectedOfText, allState, toggleValue, onlyValue, toggleAll, onPopKey,
  }
}

/** Rückgabe von useUiListTableFilter — reicht den Filter an Chips, Spaltenmenü und Kopf-Pille weiter. */
export type UiListTableFilterApi = ReturnType<typeof useUiListTableFilter>
