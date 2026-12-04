// Typen + Default-Texte der Listen-Bausteine (UiListTable / UiListToolbar /
// UiListColumnsModal / useUiListColumns). Import in Tools:
//   import type { UiListTableColumn } from './uiListTypes'
export type UiListTableDir = 'asc' | 'desc'

export type UiListEditKind = 'text' | 'textarea' | 'number' | 'select' | 'combobox' | 'date' | 'multiselect' | 'checkbox'
export type UiListEditValue = string | number | boolean | string[] | null

/** Gleiche Auswahl (Reihenfolge egal)? Für multiselect: unverändert = kein Request. */
export function uiListSameSelection(a?: readonly string[] | null, b?: readonly string[] | null): boolean {
  const x = new Set(a ?? []), y = new Set(b ?? [])
  return x.size === y.size && [...x].every((v) => y.has(v))
}

/** Inline-Bearbeitung einer Zelle (Rückgabe von `UiListTableColumn.edit(row)`); Semantik wie UiListEditCell. */
export interface UiListCellEdit {
  kind: UiListEditKind
  /** Rohwert (Enum-Wert, nicht das Label). multiselect: string[]; checkbox: boolean. */
  value?: UiListEditValue
  options?: { value: string; label: string; disabled?: boolean }[]
  /** Speichert; wirft es, bleibt der Editor offen + Toast. */
  save: (v: any) => Promise<void>
  /** Leerer Text wird nicht gespeichert. */
  required?: boolean
  /** Nur combobox: frei getippter Text wird als eigene Option angeboten. Klick darauf → create(text) statt save(). Auch mit `options: []` («umbenennen in …»; aktueller Text vorbefüllt). */
  create?: (text: string) => Promise<void>
  /** Beschriftung der Erstell-Option, Default «„{q}" übernehmen». */
  createLabel?: (text: string) => string
}

export interface UiListTableColumn {
  key: string
  label: string
  /** CSS-Grid-Spur, z.B. '180px' oder 'minmax(220px, 1fr)'. */
  width?: string
  /** Vom Nutzer gezogene Breite in px (überschreibt width). */
  w?: number
  sortable?: boolean
  firstDir?: UiListTableDir
  align?: 'right'
  mobile?: 'main' | 'meta'
  /** Spalte per Griff verschiebbar / per Rand breiter ziehbar (emit move/resize). */
  movable?: boolean
  resizable?: boolean
  /** Kurzer Hinweis am Spaltentitel (Desktop): kleines Info-Icon mit `title`-Tooltip. Zählt in die Kopf-Mindestbreite (`headMin`). Eigener Kopfinhalt: Slot `#head-<key>="{ column }"`. */
  hint?: string
  /** Links angeheftet (Excel «Fenster fixieren»): bleibt beim horizontalen Scrollen stehen, wird immer vor den übrigen Spalten gerendert. Nur Desktop-Grid. */
  pinned?: boolean
  /** Spaltenkopf zeigt «Anheften/Lösen»-Knopf (emit `pin`); setzt useUiListColumns. */
  pinnable?: boolean
  /** Excel-Filter im Spaltenkopf: 'values' = Werte-Checkboxen, 'number' = Min/Max, 'both' = beides. Default: keiner. */
  filter?: 'values' | 'number' | 'both'
  /** Zellen-Kopieren (UiListTable `cellCopy`): Default = Textinhalt der Zelle; Funktion = eigener Kopiertext; `false` = kein Kopieren-Knopf. */
  copy?: false | ((row: any) => string)
  /** Inline-Bearbeiten: liefert pro Zeile die Editor-Konfiguration (undefined/false = Zelle nicht bearbeitbar). Stift + Editor rendert UiListTable selbst. */
  edit?: (row: any) => UiListCellEdit | undefined | false
}

export interface UiListFilterOption { value: string; label: string; count?: number }
/** Filterzustand einer Spalte. values = gewählte Werte (ODER innerhalb der Spalte); min/max = Zahlenbereich (inklusiv). Leere/fehlende Felder = kein Filter. */
export interface UiListColumnFilter { values?: string[]; min?: number | null; max?: number | null }
export type UiListFilters = Record<string, UiListColumnFilter>

export function uiListFilterActive(f?: UiListColumnFilter): boolean {
  return !!f && (!!f.values?.length || (f.min != null && !Number.isNaN(f.min)) || (f.max != null && !Number.isNaN(f.max)))
}
export function uiListFilterCount(filters?: UiListFilters): number {
  return Object.values(filters ?? {}).filter((f) => uiListFilterActive(f)).length
}

export interface UiListTableGroup { key: string; label: string; sub?: string; items: any[] }

/** Spalten-Definition für useUiListColumns (ohne die vom Composable gesetzten Felder). */
export type UiListColumnDef = Omit<UiListTableColumn, 'w' | 'movable' | 'resizable' | 'pinnable'>

/** Feld einer UiListQuickSheet-Zeile (Optionen/Edit-Semantik wie UiListEditCell). */
export interface UiListQuickField {
  key: string
  label: string
  text: string
  edit?: UiListEditKind
  value?: UiListEditValue
  options?: { value: string; label: string; disabled?: boolean }[]
  save?: (v: any) => Promise<void>
  copy?: string
  required?: boolean
  /** Nur combobox, siehe UiListCellEdit.create / createLabel. */
  create?: (text: string) => Promise<void>
  createLabel?: (text: string) => string
}

/** Spalten-Konfiguration einer Liste (Reihenfolge = Array-Reihenfolge, `w` = eigene Breite in px). */
/** `a` = Anker-Merker beim Anheften: Key der nicht-angehefteten Spalte, die danach folgte ('' = war die letzte); beim Lösen springt die Spalte davor zurück. */
export interface UiListColumnCfg { key: string; on: boolean; w?: number; p?: boolean; a?: string }

/** Zustand einer Liste, der in einer Ansicht gespeichert wird. `extra` = tool-eigene Zusatzwerte (z.B. Tab). */
export interface UiListViewState {
  columns?: UiListColumnCfg[]
  sort?: string
  dir?: UiListTableDir
  filters?: UiListFilters
  extra?: Record<string, unknown>
}
export interface UiListView { id: string; name: string; state: UiListViewState; shared?: boolean; canEdit?: boolean }
/** System-Reiter des Tools (unveränderlich). `overflow` = landet im «Mehr»-Menü (aktiv → trotzdem als Reiter). */
export interface UiListPreset { id: string; name: string; state: UiListViewState; count?: number; icon?: string; overflow?: boolean }
/** Entwürfe je Reiter: Schlüssel = Preset-ID, View-ID oder '' (eingebauter «Alle»-Reiter). */
export type UiListViewDrafts = Record<string, UiListViewState>
/** Persistenz-Adapter für useUiListViews (Server/DB/In-Memory — das Tool entscheidet). */
export interface UiListViewsAdapter {
  /** `activeId` ist eine View-ID ODER eine Preset-ID. `drafts` = nur geänderte Reiter. */
  list(): Promise<{ views: UiListView[]; activeId: string | null; current: UiListViewState | null; drafts?: UiListViewDrafts }>
  create(v: { name: string; state: UiListViewState; shared: boolean }): Promise<UiListView>
  update(id: string, patch: { name?: string; state?: UiListViewState; shared?: boolean }): Promise<UiListView>
  remove(id: string): Promise<void>
  /** Optional: neue Reihenfolge der gespeicherten Ansichten (IDs) per Ziehen. Ohne: nur lokal pro Browser gemerkt. */
  reorder?(ids: string[]): Promise<void> | void
  /** Arbeitszustand des Nutzers (aktiver Reiter + Entwürfe), debounced aufgerufen. `drafts` enthält NUR geänderte Reiter (auch den aktiven). */
  saveCurrent(s: { activeId: string | null; state: UiListViewState; drafts?: UiListViewDrafts }): Promise<void>
}

/** Stabile JSON-Form für den Vergleich: Keys sortiert, leere Filter/undefined weggelassen. */
export function uiListViewKey(s: UiListViewState | null | undefined): string {
  const norm = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(norm)
    if (v && typeof v === 'object') {
      const o: Record<string, unknown> = {}
      for (const k of Object.keys(v as object).sort()) {
        const x = norm((v as Record<string, unknown>)[k])
        if (x === undefined || x === null) continue
        if (typeof x === 'object' && !Array.isArray(x) && !Object.keys(x as object).length) continue
        o[k] = x
      }
      return o
    }
    return v
  }
  const st = { ...(s ?? {}) } as UiListViewState
  if (st.filters) {
    const f: UiListFilters = {}
    for (const [k, c] of Object.entries(st.filters)) if (uiListFilterActive(c)) f[k] = c
    st.filters = f
  }
  return JSON.stringify(norm(st))
}

/** Alle UI-Texte der Listen-Bausteine; per Prop `labels` (Partial) überschreibbar. */
export interface UiListLabels {
  columns: string
  filters: string
  dragCol: string
  resizeCol: string
  moveUp: string
  moveDown: string
  pinCol?: string
  unpinCol?: string
  dragRow?: string
  reset: string
  done: string
  filterCol: string
  sortAsc: string
  sortDesc: string
  selectAll: string
  filterSearch: string
  min: string
  max: string
  clearFilter: string
  noValues: string
  only?: string
  selectedOf?: string
  isZero?: string
  gtZero?: string
  range?: string
  clearAll?: string
  /** Bulk-Auswahl (UiListTable `selectable`). `{n}` wird ersetzt. */
  selectRow?: string
  selectAllRows?: string
  selectedCount?: string
  selectAllMatching?: string
  clearSelection?: string
  selectMode?: string
  /** UiListEditCell / UiListQuickSheet */
  copy?: string
  copied?: string
  edit?: string
  open?: string
  /** Spalten-Dialog: Zähler; Platzhalter {n} und {total}. */
  columnsVisibleOf?: string
  showAll?: string
  hideAll?: string
  /** Hinweis an festen Spalten im Spalten-Dialog. */
  fixedCol?: string
  /** Ansichten (UiListToolbar `views`). `{name}` wird ersetzt. */
  view?: string
  viewDefault?: string
  viewSave?: string
  viewSaveAs?: string
  viewDiscard?: string
  viewName?: string
  viewShared?: string
  viewRename?: string
  viewDelete?: string
  viewDeleteConfirm?: string
  viewUnsaved?: string
  viewCancel?: string
  /** Ansichten (Views = Tabs). `viewRevert` ist veraltet (die Änderungs-Leiste nutzt `viewDiscard`/`viewSave`/`viewNewTab`). */
  viewAll?: string
  viewNewTab?: string
  viewShareChanges?: string
  viewRevert?: string
  viewChanged?: string
  viewMore?: string
  addFilter?: string
  display?: string
  viewTabMenu?: string
  /** Beschrifteter Knopf «+ Ansicht» hinter den Ansichten-Reitern. */
  viewAdd?: string
  /** Kurz-Label der Änderungs-Leiste («Geändert ·»). */
  viewChangedShort?: string
  /** Hinweis am gesperrten Spalten-Trichter einer Preset-Ansicht; `{name}` = Name der Ansicht. */
  viewLockedFilter?: string
  /** Gruppen-Label des Darstellungs-Umschalters (`modes`). */
  modeLabel?: string
  /** Spalten-Dialog: Dichte + Breiten-Presets. */
  density?: string
  densityStandard?: string
  densityCompact?: string
  widths?: string
  fitAuto?: string
  fitHead?: string
  fitContent?: string
  fitTight?: string
  fitHint?: string
  /** Spaltenmenü (Knopf ▾ im Spaltenkopf). */
  colMenu?: string
  sortClear?: string
  filterMenu?: string
  filterRemove?: string
  pinnedCol?: string
  moveLeft?: string
  moveRight?: string
}

export const UI_LIST_LABELS: UiListLabels = {
  columns: 'Spalten',
  filters: 'Filter',
  columnsVisibleOf: '{n} von {total} sichtbar',
  showAll: 'Alle einblenden',
  hideAll: 'Alle ausblenden',
  fixedCol: 'fest',
  dragCol: 'Spalte ziehen',
  resizeCol: 'Breite ziehen (Doppelklick = Kopfbreite, Shift + Doppelklick = Inhalt)',
  moveUp: 'Nach oben',
  moveDown: 'Nach unten',
  pinCol: 'Spalte anheften',
  unpinCol: 'Spalte lösen',
  dragRow: 'Zum Verschieben ziehen',
  reset: 'Zurücksetzen',
  done: 'Fertig',
  filterCol: 'Spalte filtern',
  sortAsc: 'Aufsteigend sortieren',
  sortDesc: 'Absteigend sortieren',
  selectAll: 'Alle auswählen',
  filterSearch: 'Werte suchen …',
  min: 'Von',
  max: 'Bis',
  clearFilter: 'Zurücksetzen',
  noValues: 'Keine Werte',
  only: 'Nur',
  selectedOf: '{n} von {total}',
  isZero: '= 0',
  gtZero: '> 0',
  range: 'Bereich',
  clearAll: 'Alle entfernen',
  selectRow: 'Zeile auswählen',
  selectAllRows: 'Alle auswählen',
  selectedCount: '{n} ausgewählt',
  selectAllMatching: 'Alle {n} auswählen',
  clearSelection: 'Auswahl aufheben',
  selectMode: 'Auswählen',
  view: 'Ansicht',
  viewDefault: 'Standard',
  viewSave: 'Speichern',
  viewSaveAs: 'Als neue Ansicht speichern…',
  viewDiscard: 'Verwerfen',
  viewName: 'Name',
  viewShared: 'Für das ganze Team sichtbar',
  viewRename: 'Umbenennen',
  viewDelete: 'Löschen',
  viewDeleteConfirm: 'Ansicht «{name}» löschen?',
  viewUnsaved: 'Ungespeicherte Änderungen',
  viewCancel: 'Abbrechen',
  viewAll: 'Alle',
  viewNewTab: 'Als neue Ansicht…',
  viewShareChanges: 'Für alle übernehmen',
  viewRevert: 'Zurück zu «{name}»',
  viewChanged: 'Geändert',
  viewMore: 'Mehr',
  addFilter: 'Filter',
  display: 'Darstellung',
  viewTabMenu: 'Ansicht-Optionen',
  viewAdd: 'Ansicht',
  viewChangedShort: 'Geändert',
  viewLockedFilter: 'Durch die Ansicht «{name}» festgelegt – für eigene Filter zu «Alle» wechseln',
  modeLabel: 'Darstellung',
  density: 'Zeilendichte',
  densityStandard: 'Standard',
  densityCompact: 'Kompakt',
  widths: 'Spaltenbreiten',
  fitAuto: 'Standard',
  fitHead: 'Kopf',
  fitContent: 'Inhalt',
  fitTight: 'Eng',
  fitHint: 'Standard = ursprüngliche Breiten · Kopf = so breit wie der Titel · Inhalt = breitester Wert · Eng = so schmal wie möglich (kurze Werte bleiben ganz lesbar). Zeilendichte «Kompakt» reiht die Spalten dicht aneinander: jede Spalte nur so breit wie ihr breitester Wert, die Tabelle füllt nicht mehr die ganze Breite (manuell gezogene Breiten bleiben). Doppelklick auf den Spaltenrand = Kopfbreite, Shift + Doppelklick = Inhalt.',
  copy: 'Kopieren',
  copied: 'Kopiert',
  edit: 'Bearbeiten',
  open: 'Öffnen',
  colMenu: 'Spaltenoptionen',
  sortClear: 'Sortierung entfernen',
  filterMenu: 'Filtern …',
  filterRemove: 'Filter entfernen',
  pinnedCol: 'Angeheftet',
  moveLeft: 'Nach links verschieben',
  moveRight: 'Nach rechts verschieben',
}

/** Werte-Auswahl im Spalten-Filter: aktuelle Auswahl. Keine `values` = alles; `none` = Leer-Entwurf (0 gewählt, Filter bleibt entfernt). */
export function uiListSelection(all: string[], values: string[] | undefined, none: boolean): Set<string> {
  if (none) return new Set()
  return new Set(values?.length ? values : all)
}
/** Auswahl → Filter. `values` undefined = kein Filter (alles ODER leer); `none` = Leer-Entwurf. Leere `values` landen nie im Filter. */
export function uiListSelectionCommit(all: string[], set: Set<string>): { values: string[] | undefined; none: boolean } {
  const next = all.filter((v) => set.has(v))
  if (next.length === 0) return { values: undefined, none: true }
  if (next.length === all.length) return { values: undefined, none: false }
  return { values: next, none: false }
}

/** Spur (grid-template-columns) mit Kopf-Mindestbreite `hm` (px) — liefert immer gültiges CSS. */
export function uiListTrack(width: string | undefined, hm: number): string {
  const w = (width ?? 'minmax(0, 1fr)').trim()
  if (!hm) return w
  const px = /^(\d+(?:\.\d+)?)px$/.exec(w)
  if (px) return `${Math.max(Number(px[1]), hm)}px`
  const mm = /^minmax\(\s*([^,()]+?)\s*,(.+)\)$/.exec(w)
  if (mm) {
    const min = mm[1]!
    const max = mm[2]!.trim()
    // Unitless 0 → Mindestbreite direkt; Länge/Prozent → max(); Keywords (auto, min-content …) nicht in max() packen.
    if (/^0(px)?$/.test(min)) return `minmax(${hm}px, ${max})`
    if (/^\d*\.?\d+(px|rem|em|vw|vh|ch|%)$/.test(min)) return `minmax(max(${hm}px, ${min}), ${max})`
    return `minmax(${hm}px, ${max})`
  }
  // fr-Werte/Keywords einpacken; andere Funktionen (minmax/fit-content/repeat/calc …) unverändert lassen.
  if (/^\d*\.?\d+fr$/.test(w) || /^(auto|min-content|max-content)$/.test(w)) return `minmax(${hm}px, ${w === 'auto' ? '1fr' : w})`
  if (/^\d*\.?\d+(rem|em|%|vw|ch)$/.test(w)) return `max(${hm}px, ${w})`
  return w
}

/** Angeheftete Spalten zuerst (stabil: Reihenfolge innerhalb der Gruppen bleibt). */
export function uiListPinnedFirst<T extends { pinned?: boolean }>(cols: T[]): T[] {
  return [...cols.filter((c) => c.pinned), ...cols.filter((c) => !c.pinned)]
}

/** Anker beim Anheften: die erste nicht-angeheftete Spalte nach `key` in `order` ('' = keine, war die letzte). */
export function uiListPinAnchor(order: string[], key: string, isPinned: (k: string) => boolean): string {
  const i = order.indexOf(key)
  return order.slice(i + 1).find((k) => !isPinned(k)) ?? ''
}

/**
 * Einfügeposition beim Lösen. `rest` = Reihenfolge ohne `key`. Anker (falls vorhanden, nicht angeheftet) → davor;
 * `anchor === ''` → ans Ende; sonst (kein Anker, z.B. Default-angeheftet) Def-Reihenfolge: vor die erste nicht-angeheftete
 * Spalte, die in `defOrder` nach `key` kommt, sonst ans Ende.
 */
export function uiListUnpinIndex(rest: string[], key: string, anchor: string | undefined, isPinned: (k: string) => boolean, defOrder: string[]): number {
  if (anchor === '') return rest.length
  if (anchor !== undefined) {
    const i = rest.indexOf(anchor)
    if (i >= 0 && !isPinned(anchor)) return i
  }
  const d = defOrder.indexOf(key)
  const i = rest.findIndex((k) => !isPinned(k) && defOrder.indexOf(k) > d)
  return i >= 0 ? i : rest.length
}

/** Kopiertext ohne Inhalt: leer oder nur «–»/«—»/«-» (Platzhalter) → kein Kopieren-Knopf. */
export function uiListIsBlankText(s: string | null | undefined): boolean {
  const t = (s ?? '').trim()
  return !t || /^[–—-]+$/.test(t)
}
