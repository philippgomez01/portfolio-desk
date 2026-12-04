// Reiter-Ansichten («Views ARE tabs») für UiListTable-Listen: benannte Kombinationen aus Spalten, Breiten,
// Reihenfolge, Sortierung und Filtern. Generisch, ohne Fetch-Logik — das Tool reicht einen Adapter
// (Server/DB/In-Memory) rein, die Liste liefert `capture` (Zustand lesen) und `apply` (Zustand setzen).
// Anzeige: <UiListToolbar :views="views"> (Ansichten-Reiter im UiTabs-Stil) + <UiListViewChanges :views="views"> im `#chips-end` der Tabelle;
// <UiListTable :locked-filters="views.lockedFilters" :locked-name="views.activeName"> (Basis-Filter eines Presets sind keine Chips, Trichter gesperrt).
//
//   const views = useUiListViews({
//     adapter,
//     presets: () => [{ id: 'open', name: 'Offen', state: { filters: { status: { values: ['open'] } } }, count: n }],  // optional
//     countOf: (state) => countFor(state),                                                                              // optional (Zähler gespeicherter Reiter)
//     capture: () => ({ columns: cols.snapshot(), sort: sort.value, dir: dir.value, filters: filters.value }),
//     apply: (s) => { cols.apply(s?.columns ?? null); sort.value = s?.sort ?? ''; dir.value = s?.dir ?? 'asc'; filters.value = s?.filters ?? {} },
//   })
//
// Modell
// - Reiter = Presets (System, unveränderlich) + gespeicherte Ansichten der Org. Ohne `presets` gibt es den eingebauten
//   Reiter «Alle» (id '' / `activeId === null`, nicht löschbar); mit `presets` ist der erste Preset der Start-Reiter (activeId null/unbekannt).
// - Nichts muss «gespeichert» werden: der Arbeitszustand bleibt pro Nutzer UND Reiter als Entwurf (`drafts`, Schlüssel = Preset-ID, View-ID
//   oder '' für «Alle»). `select(id)` wendet den Entwurf des Reiters an, sonst dessen Basis. `dirty` = Zustand ≠ Basis des aktiven Reiters.
// - Private eigene Ansichten (`!shared && canEdit !== false`) werden nie dirty: Änderungen gehen debounced per `adapter.update(id, { state })`
//   direkt in die Ansicht (kein Punkt, kein «Für alle übernehmen»).
// - Explizit nur: `saveAsTab(name, shared)` (neuer Reiter aus dem Ist-Zustand, Entwurf des Original-Reiters wird verworfen, neuer Reiter aktiv),
//   `shareChanges()` (geteilte Ansicht überschreiben, nur `shared && canEdit !== false`), `revert()` (Entwurf verwerfen).
// - Persistenz des Arbeitszustands: `adapter.saveCurrent({ activeId, state, drafts })` debounced (drafts = NUR geänderte Reiter, der aktive eingeschlossen).
//   `activeId` kann auch eine Preset-ID sein. Fehler werden still geschluckt.
//
// Rückgabe: views, presets, tabs[{ id, name, count, kind: 'preset'|'view', shared, canEdit, dirty, overflow, icon }], activeId, active (View|null),
//   activeTab, activeKind ('preset'|'view'|'all'), activeName, drafts, dirty, ready, canShare, canRename (= Ansicht editierbar),
//   canSave (= aktive gespeicherte, editierbare Ansicht), lockedFilters (Spalten-Keys der aktiven Preset-Basis-Filter, sonst []),
//   select, revert (= resetToView, «Verwerfen»), saveChanges (NEU: «Speichern» = aktive Ansicht mit dem Ist-Zustand überschreiben, wenn canSave),
//   shareChanges (veraltet → saveChanges), save (Alt), saveAsTab, saveAs (Alt, Default shared), rename, setShared, remove.
import { computed, onBeforeUnmount, reactive, ref, toValue, watch, nextTick } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import type { UiListView, UiListViewState, UiListViewsAdapter, UiListPreset, UiListViewDrafts } from '../utils/uiListTypes'
import { uiListViewKey, uiListFilterActive } from '../utils/uiListTypes'

export interface UiListTab {
  id: string
  name: string
  count?: number
  kind: 'preset' | 'view'
  shared: boolean
  canEdit: boolean
  dirty: boolean
  overflow: boolean
  icon?: string
}

export function useUiListViews(opts: {
  adapter: UiListViewsAdapter
  capture: () => UiListViewState
  apply: (s: UiListViewState | null) => void
  /** System-Reiter des Tools. Gesetzt → kein eingebauter «Alle»-Reiter. */
  presets?: MaybeRefOrGetter<UiListPreset[] | undefined>
  /** Zähler für Reiter (gespeicherte Ansichten, Presets ohne `count`). */
  countOf?: (state: UiListViewState) => number | undefined
  /** Name des eingebauten Reiters ohne Presets (Default «Alle»). */
  allLabel?: string
  debounceMs?: number
}) {
  const views = ref<UiListView[]>([])
  const activeId = ref<string | null>(null)
  const drafts = ref<UiListViewDrafts>({})
  const ready = ref(false)
  /** Schlüssel des Zustands direkt nach dem Anwenden der Basis des aktiven Reiters (robust gegen Normalisierung). */
  const baseKey = ref(uiListViewKey(null))
  let switching = false

  const presets = computed<UiListPreset[]>(() => toValue(opts.presets) ?? [])
  const presetOf = (id: string | null) => (id != null ? presets.value.find((p) => p.id === id) ?? null : null)
  const viewOf = (id: string | null) => (id != null ? views.value.find((v) => v.id === id) ?? null : null)
  const keyOf = (id: string | null) => id ?? ''
  const exists = (id: string | null) => !!presetOf(id) || !!viewOf(id)
  /** Gültige aktive ID: bekannte ID, sonst erster Preset, sonst null (= «Alle»). */
  const resolveId = (id: string | null): string | null => (id != null && exists(id) ? id : presets.value[0]?.id ?? null)

  const activeKey = computed(() => keyOf(activeId.value))
  const active = computed(() => viewOf(activeId.value))
  const activePreset = computed(() => presetOf(activeId.value))
  const activeKind = computed<'preset' | 'view' | 'all'>(() => (activePreset.value ? 'preset' : active.value ? 'view' : 'all'))
  const isAuto = (v: UiListView | null) => !!v && !v.shared && v.canEdit !== false
  const autoView = computed(() => isAuto(active.value))
  const baseOf = (id: string | null): UiListViewState | null => presetOf(id)?.state ?? viewOf(id)?.state ?? null
  const nowKey = computed(() => uiListViewKey(opts.capture()))
  const dirty = computed(() => ready.value && !autoView.value && nowKey.value !== baseKey.value)
  const canShare = computed(() => !!active.value && !!active.value.shared && active.value.canEdit !== false)
  const canEditActive = computed(() => !!active.value && active.value.canEdit !== false)
  /** «Speichern» in der Änderungs-Leiste: aktive gespeicherte, editierbare Ansicht (nie ein Preset / «Alle»). */
  const canSave = canEditActive
  /** Basis-Filter der aktiven PRESET-Ansicht (Spalten-Keys): gehören zur Ansicht, sind keine Chips und nicht verfeinerbar. */
  const lockedFilters = computed<string[]>(() => {
    const f = activePreset.value?.state?.filters
    return f ? Object.keys(f).filter((k) => uiListFilterActive(f[k])) : []
  })
  const allName = opts.allLabel ?? 'Alle'
  const activeName = computed(() => activePreset.value?.name ?? active.value?.name ?? allName)

  // Reihenfolge der gespeicherten Ansichten (Ziehen im Reiter): IDs; lokal je Browser gemerkt, zusätzlich `adapter.reorder?(ids)` fürs Tool-Backend.
  const ORDER_KEY = 'ui:list-views-order'
  const order = ref<string[]>([])
  if (typeof localStorage !== 'undefined') { try { const o = JSON.parse(localStorage.getItem(ORDER_KEY) || '[]'); if (Array.isArray(o)) order.value = o.filter((x) => typeof x === 'string') } catch { /* leer */ } }
  const orderedViews = computed(() => {
    const idx = (id: string) => { const i = order.value.indexOf(id); return i < 0 ? Infinity : i }
    return views.value.map((v, i) => ({ v, i })).sort((a, b) => (idx(a.v.id) - idx(b.v.id)) || (a.i - b.i)).map((x) => x.v)
  })
  /** Ansicht `id` vor die Ansicht `beforeId` setzen (null = ans Ende). */
  function move(id: string, beforeId: string | null) {
    const ids = orderedViews.value.map((v) => v.id).filter((x) => x !== id)
    if (!orderedViews.value.some((v) => v.id === id)) return
    const at = beforeId ? ids.indexOf(beforeId) : -1
    ids.splice(at < 0 ? ids.length : at, 0, id)
    order.value = ids
    try { localStorage.setItem(ORDER_KEY, JSON.stringify(ids)) } catch { /* privat/voll */ }
    Promise.resolve(opts.adapter.reorder?.(ids)).catch(() => {})
  }

  const tabs = computed<UiListTab[]>(() => {
    const cnt = (state: UiListViewState | undefined, own?: number) => own ?? (state ? opts.countOf?.(state) : undefined)
    const dr = drafts.value
    const out: UiListTab[] = []
    if (!presets.value.length) {
      out.push({ id: '', name: allName, kind: 'view', shared: false, canEdit: false, overflow: false,
        dirty: activeKey.value === '' ? dirty.value : '' in dr })
    }
    for (const p of presets.value) {
      out.push({ id: p.id, name: p.name, kind: 'preset', shared: true, canEdit: false, overflow: !!p.overflow, icon: p.icon,
        dirty: activeKey.value === p.id ? dirty.value : p.id in dr, count: cnt(dr[p.id] ?? p.state, p.count) })
    }
    for (const v of orderedViews.value) {
      out.push({ id: v.id, name: v.name, kind: 'view', shared: !!v.shared, canEdit: v.canEdit !== false, overflow: false,
        dirty: activeId.value === v.id ? dirty.value : !isAuto(v) && v.id in dr, count: cnt(dr[v.id] ?? v.state) })
    }
    return out
  })

  async function applyState(s: UiListViewState | null) {
    opts.apply(s ? JSON.parse(JSON.stringify(s)) : null)
    await nextTick()
  }
  async function rebase() { await nextTick(); baseKey.value = uiListViewKey(opts.capture()) }
  /** Entwurf des aktiven Reiters aus dem Ist-Zustand ableiten (nur geänderte Reiter stehen in `drafts`). */
  function syncDraft() {
    if (!ready.value || switching) return
    const k = activeKey.value
    if (dirty.value) drafts.value = { ...drafts.value, [k]: JSON.parse(JSON.stringify(opts.capture())) }
    else if (k in drafts.value) { const { [k]: _, ...rest } = drafts.value; drafts.value = rest }
  }
  /** Basis des aktiven Reiters anwenden (+ optional Entwurf darüber). */
  async function enter(id: string | null, withDraft: boolean, extra?: UiListViewState | null) {
    switching = true
    try {
      activeId.value = id
      await applyState(baseOf(id))
      await rebase()
      const d = withDraft ? (extra ?? (isAuto(viewOf(id)) ? null : drafts.value[keyOf(id)])) : null
      if (d) await applyState(d)
    } finally { switching = false }
    syncDraft()
  }

  async function init() {
    try {
      const r = await opts.adapter.list()
      views.value = r.views
      const id = resolveId(r.activeId)
      const dr: UiListViewDrafts = {}
      for (const [k, s] of Object.entries(r.drafts ?? {})) if (s && (k === '' ? !presets.value.length : exists(k)) && !isAuto(viewOf(k))) dr[k] = s
      drafts.value = dr
      await enter(id, true, dr[keyOf(id)] ? null : (r.activeId === id ? r.current : null))
    } catch { /* still */ }
    ready.value = true
    syncDraft()
  }

  async function flushAuto() {
    if (!autoTimer) return
    clearTimeout(autoTimer)
    await runAuto()
  }
  async function select(id: string | null) {
    await flushAuto()
    syncDraft()
    const next = resolveId(id === '' ? null : id)
    await enter(next, true)
  }
  /** Änderungen verwerfen: Entwurf des aktiven Reiters löschen, zurück auf dessen Basis. */
  async function revert() {
    const k = activeKey.value
    if (k in drafts.value) { const { [k]: _, ...rest } = drafts.value; drafts.value = rest }
    await enter(activeId.value, false)
  }
  const resetToView = revert

  function dropDraft(k: string) { if (k in drafts.value) { const { [k]: _, ...rest } = drafts.value; drafts.value = rest } }

  /** Aktive (gespeicherte) Ansicht mit dem aktuellen Zustand überschreiben. */
  async function save() {
    const v = active.value
    if (!v || v.canEdit === false) return
    try {
      const u = await opts.adapter.update(v.id, { state: opts.capture() })
      views.value = views.value.map((x) => (x.id === v.id ? u : x))
      dropDraft(v.id)
      baseKey.value = nowKey.value
    } catch { /* still */ }
  }
  /** «Speichern» (Änderungs-Leiste): aktive gespeicherte, editierbare Ansicht überschreiben (privat wie geteilt). */
  async function saveChanges() { if (canSave.value) await save() }
  /** Alt («Für alle übernehmen»): nur geteilte, editierbare Ansichten — neu: `saveChanges()`. */
  async function shareChanges() { if (canShare.value) await save() }

  /** Neuer Reiter aus dem aktuellen Zustand; Entwurf des Original-Reiters wird verworfen, der neue Reiter ist aktiv. */
  async function saveAsTab(name: string, shared = false) {
    const n = name.trim()
    if (!n) return null
    try {
      const from = activeKey.value
      const c = await opts.adapter.create({ name: n, state: opts.capture(), shared })
      switching = true
      views.value = [...views.value, c]
      dropDraft(from)
      activeId.value = c.id
      baseKey.value = nowKey.value
      switching = false
      syncDraft()
      return c
    } catch { switching = false; return null }
  }
  /** Alt-Name; Standard hier «geteilt». */
  const saveAs = (name: string, shared = true) => saveAsTab(name, shared)

  async function patch(id: string, p: { name?: string; shared?: boolean }) {
    try {
      const u = await opts.adapter.update(id, p)
      views.value = views.value.map((x) => (x.id === id ? u : x))
      if (id === activeId.value) { await nextTick(); if (isAuto(u)) dropDraft(id); else syncDraft() }
    } catch { /* still */ }
  }
  const rename = (id: string, name: string) => (name.trim() ? patch(id, { name: name.trim() }) : Promise.resolve())
  const setShared = (id: string, shared: boolean) => patch(id, { shared })
  async function remove(id: string) {
    try {
      await opts.adapter.remove(id)
      const wasActive = activeId.value === id
      views.value = views.value.filter((x) => x.id !== id)
      dropDraft(id)
      if (wasActive) await enter(resolveId(null), true)
    } catch { /* still */ }
  }

  // Auto-Speichern privater eigener Ansichten (debounced) — Zustand wird erst beim Auslösen gelesen.
  let autoTimer: ReturnType<typeof setTimeout> | undefined
  async function runAuto() {
    autoTimer = undefined
    const v = active.value
    if (!ready.value || switching || !isAuto(v) || nowKey.value === baseKey.value) return
    const state = opts.capture()
    try {
      const u = await opts.adapter.update(v!.id, { state })
      views.value = views.value.map((x) => (x.id === v!.id ? { ...u, state: u.state ?? state } : x))
      baseKey.value = uiListViewKey(state)
    } catch { /* still */ }
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  watch([nowKey, activeId], () => {
    if (!ready.value || switching) return
    syncDraft()
    if (autoView.value && nowKey.value !== baseKey.value) {
      clearTimeout(autoTimer)
      autoTimer = setTimeout(() => { runAuto() }, opts.debounceMs ?? 800)
    }
  })
  watch([nowKey, activeId, drafts], () => {
    if (!ready.value) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      Promise.resolve(opts.adapter.saveCurrent({ activeId: activeId.value, state: opts.capture(), drafts: { ...drafts.value } })).catch(() => {})
    }, opts.debounceMs ?? 800)
  })
  onBeforeUnmount(() => { clearTimeout(timer); clearTimeout(autoTimer) })

  init()

  return reactive({
    views, presets, tabs, drafts, activeId, active, activeKind, activeName, dirty, ready, canShare, canEditActive, canSave, lockedFilters,
    select, move, revert, resetToView, saveChanges, shareChanges, save, saveAsTab, saveAs, rename, setShared, remove,
  })
}
export type UiListViews = ReturnType<typeof useUiListViews>
