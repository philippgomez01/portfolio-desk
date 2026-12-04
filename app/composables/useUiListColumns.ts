// Spalten-Konfiguration für UiListTable-Listen (Tickets, Handwerker, Portfolio):
// ein-/ausblenden, anordnen (Pfeile im Spalten-Dialog oder Drag im Kopf) und
// Breite ziehen — pro Liste in localStorage ODER (Option `store`) in einem eigenen Speicher
// (Server/DB). Ansichten: `snapshot()` / `apply(cfg|null)` lesen und setzen den Zustand
// (gleiche Normalisierung wie beim Laden), siehe useUiListViews. Feste Spalten (z.B. «Ticket»)
// stehen nicht in den Defs, sondern baut die Seite selbst vor/hinter die Liste.
import type { UiListTableColumn, UiListColumnDef, UiListColumnCfg } from '../utils/uiListTypes'
import { uiListPinAnchor, uiListUnpinIndex } from '../utils/uiListTypes'

type ColCfg = UiListColumnCfg

const COL_MIN_W = 48

/** Darstellung der Liste (pro Nutzer, nicht Teil von Ansichten): Zeilendichte. */
export interface UiListPrefs { density: 'standard' | 'compact' }
export type UiListFit = 'auto' | 'head' | 'content' | 'tight'

export function useUiListColumns(opts: {
  storageKey: string
  /** Eigener Speicher statt localStorage (get darf anfangs null liefern; später `apply()` aufrufen). */
  store?: { get(): UiListColumnCfg[] | null; set(v: UiListColumnCfg[]): void }
  defs: ComputedRef<UiListColumnDef[]> | Ref<UiListColumnDef[]>
  defaultVisible: string[]
  /** Spalte im aktuellen Kontext erlaubt (z.B. Mandant nur für Verwaltungen). */
  allowed?: (key: string) => boolean
  /** Standardmässig links angeheftete Spalten (Nutzer kann lösen; gespeichert wird nur die Abweichung). */
  defaultPinned?: string[]
  /**
   * Feste Spalten (z.B. «Liegenschaft», «Ticket»): stehen immer vorn, sind nicht ausblendbar/verschiebbar und nicht im
   * Spalten-Dialog, aber wie alle anderen in der Breite ziehbar (Breite pro Nutzer in `<storageKey>:fixed` bzw. `fixedStore`).
   * `filter`/`edit` der Def bleiben erhalten. Default angeheftet wie die Def (`pinned`).
   */
  fixed?: ComputedRef<UiListColumnDef[]> | Ref<UiListColumnDef[]> | UiListColumnDef[]
  /** Eigener Speicher für die Breiten der festen Spalten statt localStorage `<storageKey>:fixed`. */
  fixedStore?: { get(): Record<string, number> | null; set(v: Record<string, number>): void }
  /** Eigener Speicher für Darstellungs-Einstellungen (Dichte) statt localStorage `<storageKey>:prefs`. */
  prefsStore?: { get(): Partial<UiListPrefs> | null; set(v: UiListPrefs): void }
}) {
  const allowed = (k: string) => opts.allowed?.(k) ?? true
  const config = ref<ColCfg[]>([])
  const defaults = () => pinnedFirst(opts.defs.value.map((c) => ({ key: c.key, on: opts.defaultVisible.includes(c.key) })))
  /** Effektiver Pin: Nutzerwahl (`p`) vor Def-`pinned` vor `defaultPinned`. */
  const isPinned = (k: string) => {
    const p = config.value.find((c) => c.key === k)?.p
    return p ?? opts.defs.value.find((d) => d.key === k)?.pinned ?? opts.defaultPinned?.includes(k) ?? false
  }
  /** Angeheftete zuerst, sonst stabil — so zeigt auch der Spalten-Dialog die echte Reihenfolge. */
  function pinnedFirst(list: ColCfg[]): ColCfg[] {
    const pin = (c: ColCfg) => c.p ?? opts.defs.value.find((d) => d.key === c.key)?.pinned ?? opts.defaultPinned?.includes(c.key) ?? false
    return [...list.filter(pin), ...list.filter((c) => !pin(c))]
  }
  /** Normalisieren: unbekannte Keys raus, neue Spalten hinten ausgeblendet, Breiten >= COL_MIN_W; leer/null = Defaults. */
  function normalize(saved: unknown): ColCfg[] {
    const known = opts.defs.value.map((c) => c.key)
    const kept = Array.isArray(saved)
      ? (saved as ColCfg[]).filter((c) => known.includes(c?.key)).map((c) => ({ key: c.key, on: !!c.on, ...(typeof c.w === 'number' && c.w >= COL_MIN_W ? { w: Math.round(c.w) } : {}), ...(typeof c.p === 'boolean' ? { p: c.p } : {}), ...(typeof c.a === 'string' ? { a: c.a } : {}) }))
      : []
    // Neue Spalten (nach einem Update) hinten anhängen, ausgeblendet.
    return kept.length ? pinnedFirst([...kept, ...known.filter((k) => !kept.some((c) => c.key === k)).map((key) => ({ key, on: false }))]) : defaults()
  }
  function load() {
    let saved: unknown = []
    if (opts.store) { try { saved = opts.store.get() } catch { /* ignore */ } }
    else { try { saved = JSON.parse((import.meta.client && localStorage.getItem(opts.storageKey)) || '[]') } catch { /* ignore */ } }
    config.value = normalize(saved)
  }
  load()
  watch(config, (v) => {
    if (opts.store) { try { opts.store.set(JSON.parse(JSON.stringify(v))) } catch { /* ignore */ } return }
    try { localStorage.setItem(opts.storageKey, JSON.stringify(v)) } catch { /* ignore */ }
  }, { deep: true })
  // Darstellung (Dichte): pro Nutzer gespeichert, getrennt von den Spalten (Ansichten/Stores bleiben unverändert).
  const prefs = ref<UiListPrefs>({ density: 'standard' })
  {
    let saved: Partial<UiListPrefs> | null = null
    try { saved = opts.prefsStore ? opts.prefsStore.get() : JSON.parse((import.meta.client && localStorage.getItem(`${opts.storageKey}:prefs`)) || 'null') } catch { /* ignore */ }
    if (saved?.density === 'compact') prefs.value.density = 'compact'
  }
  watch(prefs, (v) => {
    const o = { density: v.density }
    if (opts.prefsStore) { try { opts.prefsStore.set(o) } catch { /* ignore */ } return }
    try { localStorage.setItem(`${opts.storageKey}:prefs`, JSON.stringify(o)) } catch { /* ignore */ }
  }, { deep: true })
  // Feste Spalten: nur die Breite ist Nutzerzustand (nicht Teil von Ansichten/`config`).
  const fixedDefs = computed<UiListColumnDef[]>(() => { const f = opts.fixed; return !f ? [] : Array.isArray(f) ? f : f.value })
  const isFixed = (k: string) => fixedDefs.value.some((d) => d.key === k)
  /** Labels der festen Spalten (UiListColumnsModal zeigt sie als «fest»). */
  const fixedLabels = computed(() => fixedDefs.value.map((d) => d.label))
  const fixedW = ref<Record<string, number>>({})
  {
    let saved: unknown = null
    try { saved = opts.fixedStore ? opts.fixedStore.get() : JSON.parse((import.meta.client && localStorage.getItem(`${opts.storageKey}:fixed`)) || 'null') } catch { /* ignore */ }
    if (saved && typeof saved === 'object') for (const [k, w] of Object.entries(saved as Record<string, unknown>)) if (typeof w === 'number' && w >= COL_MIN_W) fixedW.value[k] = Math.round(w)
  }
  watch(fixedW, (v) => {
    const o = { ...v }
    if (opts.fixedStore) { try { opts.fixedStore.set(o) } catch { /* ignore */ } return }
    try { if (Object.keys(o).length) localStorage.setItem(`${opts.storageKey}:fixed`, JSON.stringify(o)); else localStorage.removeItem(`${opts.storageKey}:fixed`) } catch { /* ignore */ }
  }, { deep: true })
  const density = computed(() => prefs.value.density)
  /** Für `<UiListTable :compact="cols.compact">`. */
  const compact = computed(() => prefs.value.density === 'compact')
  function setDensity(d: UiListPrefs['density']) { prefs.value.density = d }
  /** Anfrage an die Tabelle (`<UiListTable :fit-request="cols.fitRequest">`): Breiten aller Spalten einmalig neu setzen. */
  const fitRequest = ref<{ mode: 'head' | 'content' | 'tight'; id: number } | null>(null)
  let fitSeq = 0
  /** Breiten-Preset: auto = Standardbreiten (gespeicherte Breiten verwerfen); head/content/tight messen in der Tabelle (tight schaltet auf kompakt). */
  function fit(mode: UiListFit) {
    if (mode === 'auto') { for (const c of config.value) delete c.w; fixedW.value = {}; return }
    if (mode === 'tight') prefs.value.density = 'compact'
    fitRequest.value = { mode, id: ++fitSeq }
  }

  /** Tiefe Kopie der aktuellen Konfiguration (für Ansichten). */
  function snapshot(): ColCfg[] { return config.value.map((c) => ({ ...c })) }
  /** Konfiguration setzen (normalisiert); null = Defaults. */
  function apply(cfg: ColCfg[] | null) { config.value = cfg ? normalize(cfg.map((c) => ({ ...c }))) : defaults() }

  const shown = computed(() => config.value.filter((c) => allowed(c.key)))
  // Zustand für die Tabelle unsichtbar am `visible`-Array (`__ui`): UiListTable liest Dichte + Breiten-Anfrage selbst, Tools brauchen keine Props.
  const ui = reactive({ compact, fitRequest, setWidth: (key: string, w: number) => resize({ key, w }) })
  const visible = computed<UiListTableColumn[]>(() => {
    const fixed: UiListTableColumn[] = fixedDefs.value.map((d) => ({ ...d, w: fixedW.value[d.key], resizable: true }))
    const list = fixed.concat(shown.value.filter((c) => c.on).flatMap((c) => {
      const d = opts.defs.value.find((x) => x.key === c.key)
      return d ? [{ ...d, w: c.w, movable: true, resizable: true, pinnable: true, pinned: isPinned(c.key) }] : []
    }))
    Object.defineProperty(list, '__ui', { value: ui, enumerable: false })
    return list
  })
  const isOn = (k: string) => visible.value.some((c) => c.key === k)
  const label = (k: string) => opts.defs.value.find((d) => d.key === k)?.label ?? k

  /** Pfeile im Spalten-Dialog: innerhalb der sichtbaren (erlaubten) Liste tauschen. */
  function step(k: string, delta: -1 | 1) {
    const i = shown.value.findIndex((c) => c.key === k)
    const other = shown.value[i + delta]
    if (!other) return
    const all = [...config.value]
    const a = all.findIndex((c) => c.key === k), b = all.findIndex((c) => c.key === other.key)
    ;[all[a], all[b]] = [all[b]!, all[a]!]
    config.value = pinnedFirst(all)
  }
  /** Drag & Drop im Tabellenkopf (UiListTable @move). */
  function move({ from, to, after }: { from: string; to: string; after: boolean }) {
    const all = config.value.filter((c) => c.key !== from)
    const moved = config.value.find((c) => c.key === from)
    const i = all.findIndex((c) => c.key === to)
    if (!moved || i < 0) return
    all.splice(after ? i + 1 : i, 0, moved)
    config.value = pinnedFirst(all)
  }
  /** Breite gezogen (UiListTable @resize); Doppelklick auf den Rand = Kopfbreite (Table). */
  function resize({ key, w }: { key: string; w: number }) {
    if (isFixed(key)) { fixedW.value[key] = Math.max(COL_MIN_W, Math.round(w)); return }
    const c = config.value.find((x) => x.key === key); if (c) c.w = w
  }
  function resetWidth(k: string) {
    if (isFixed(k)) { delete fixedW.value[k]; return }
    const c = config.value.find((x) => x.key === k); if (c) delete c.w
  }
  /**
   * Spalte links anheften/lösen (UiListTable @pin). Angeheftete stehen immer vorn; neu angeheftet = ans Ende der angehefteten.
   * Beim Anheften merkt sich `a` die Nachfolger-Spalte (Anker); Lösen setzt die Spalte vor den Anker zurück, ohne Anker
   * (Default-angeheftet) an die Def-Reihenfolge — nur zuletzt ans Ende.
   */
  function pin(key: string, pinned: boolean) {
    const c = config.value.find((x) => x.key === key)
    if (!c || isPinned(key) === pinned) return
    const rest = config.value.filter((x) => x.key !== key)
    if (pinned) {
      c.a = uiListPinAnchor(config.value.map((x) => x.key), key, isPinned)
      c.p = true
      config.value = pinnedFirst(rest.concat(c))
      return
    }
    const anchor = c.a
    delete c.a
    c.p = false
    const i = uiListUnpinIndex(rest.map((x) => x.key), key, anchor, isPinned, opts.defs.value.map((d) => d.key))
    rest.splice(i, 0, c)
    config.value = pinnedFirst(rest)
  }
  function reset() { config.value = defaults(); fixedW.value = {} }
  /** Alle erlaubten (`shown`) Spalten ein-/ausblenden. */
  function setAll(on: boolean) { for (const c of config.value) if (allowed(c.key)) c.on = on }
  /** Konfiguration == Standard (Reihenfolge, on-Status, keine eigenen Breiten). */
  const isDefault = computed(() => {
    const d = defaults()
    return !Object.keys(fixedW.value).length && d.length === config.value.length && d.every((x, i) => x.key === config.value[i]?.key && x.on === config.value[i]?.on && config.value[i]?.w === undefined && config.value[i]?.p === undefined)
  })

  return reactive({ density, compact, setDensity, fit, fitRequest, config, shown, visible, isOn, isPinned, label, isFixed, fixedLabels, step, move, pin, resize, resetWidth, reset, setAll, isDefault, snapshot, apply })
}
export type UiListColumns = ReturnType<typeof useUiListColumns>
