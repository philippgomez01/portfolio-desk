// Spaltenmenü der Listen-Tabelle (UiListTable, Knopf ▾ im Spaltenkopf) und Helfer für Zeilenklick / Zellen-Pille.
// Reine Logik, Test: tests/ui-list-col-menu.test.mjs

export type UiListColMenuId = 'sort-asc' | 'sort-desc' | 'sort-clear' | 'filter' | 'filter-clear' | 'pin' | 'unpin' | 'move-left' | 'move-right'

export interface UiListColMenuCol {
  key: string
  sortable?: boolean
  filter?: unknown
  pinnable?: boolean
  pinned?: boolean
  movable?: boolean
}

export interface UiListColMenuState {
  /** Aktuelle Sortierspalte + Richtung. */
  sort: string
  dir: 'asc' | 'desc'
  /** Filter der Spalte aktiv (nicht gesperrt). */
  filtered: boolean
  /** Filter durch eine Preset-Ansicht gesperrt. */
  locked: boolean
  /** Alle Spalten in Anzeigereihenfolge (angeheftete zuerst) — für «Nach links/rechts». */
  cols: UiListColMenuCol[]
}

export interface UiListColMenuEntry {
  id: UiListColMenuId
  /** Gruppe (für Trennlinien): sort | filter | pin | move */
  group: 'sort' | 'filter' | 'pin' | 'move'
  on?: boolean
  disabled?: boolean
}

/** Nachbarn zum Verschieben: nur verschiebbare Spalten der eigenen Gruppe (angeheftet bzw. lose), wie beim Ziehen. */
export function uiListMoveNeighbors(cols: UiListColMenuCol[], key: string): { prev?: string; next?: string } {
  const c = cols.find((x) => x.key === key)
  if (!c?.movable) return {}
  const group = cols.filter((x) => x.movable && !!x.pinned === !!c.pinned)
  const i = group.findIndex((x) => x.key === key)
  return { prev: group[i - 1]?.key, next: group[i + 1]?.key }
}

/** Einträge des Spaltenmenüs — nur, was die Spalte kann. Leere Liste = kein Menü-Knopf. */
export function uiListColMenu(c: UiListColMenuCol, s: UiListColMenuState): UiListColMenuEntry[] {
  const out: UiListColMenuEntry[] = []
  if (c.sortable) {
    const cur = s.sort === c.key
    out.push({ id: 'sort-asc', group: 'sort', on: cur && s.dir === 'asc' })
    out.push({ id: 'sort-desc', group: 'sort', on: cur && s.dir === 'desc' })
    if (cur) out.push({ id: 'sort-clear', group: 'sort' })
  }
  if (c.filter) {
    out.push({ id: 'filter', group: 'filter', on: s.filtered && !s.locked, disabled: s.locked })
    if (s.filtered && !s.locked) out.push({ id: 'filter-clear', group: 'filter' })
  }
  if (c.pinnable) out.push({ id: c.pinned ? 'unpin' : 'pin', group: 'pin' })
  if (c.movable) {
    const n = uiListMoveNeighbors(s.cols, c.key)
    if (n.prev || n.next) {
      out.push({ id: 'move-left', group: 'move', disabled: !n.prev })
      out.push({ id: 'move-right', group: 'move', disabled: !n.next })
    }
  }
  return out
}

/**
 * Einträge der Kopf-Pille (Maus: erscheint bei Hover ÜBER dem Spaltenkopf, wie die Kopieren/Stift-Pille der Zellen) — ein Klick, kein Menü.
 * Wie das Spaltenmenü, aber ohne «Sortierung entfernen» / «Filter entfernen»: ein aktiver Sortierpfeil hebt die Sortierung beim erneuten
 * Klick auf, den Filter entfernt man im Filter-Popover bzw. am Chip.
 */
export function uiListColPill(c: UiListColMenuCol, s: UiListColMenuState): UiListColMenuEntry[] {
  return uiListColMenu(c, s).filter((e) => e.id !== 'sort-clear' && e.id !== 'filter-clear')
}

/** Spalte hat überhaupt Menü-Fähigkeiten (Knopf ▾ im Kopf). */
export function uiListHasColMenu(c: UiListColMenuCol): boolean {
  return !!(c.sortable || c.filter || c.pinnable || c.movable)
}

/**
 * Klick in eine bearbeitbare Zelle startet den Editor NUR in Zeilen ohne Ziel (kein `rowTo`, kein `row-click`-Listener, kein Auswahl-Modus) —
 * sonst öffnet der Klick die Zeile, Bearbeiten geht über den Stift der Hover-Pille.
 */
export function uiListClickEditsCell(r: { link: boolean; rowClick: boolean; selecting: boolean }): boolean {
  return !r.link && !r.rowClick && !r.selecting
}

/**
 * Koordiniert die schwebenden Zellen-Pillen (Kopieren/Stift): höchstens EINE sichtbar, Einblenden erst nach `delay` ms Verweilen
 * (Überfahren der Liste blitzt nicht), die neue ersetzt die alte ohne Lücke; Hover auf eine Pille verwirft wartende Einblendungen.
 */
export interface UiListFloatOwner { show(): void; hide(): void }
export function uiListCreateFloatCoordinator(delay = 150, timers: { set: (fn: () => void, ms: number) => unknown; clear: (t: unknown) => void } = {
  set: (fn, ms) => setTimeout(fn, ms), clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
}) {
  let current: UiListFloatOwner | null = null
  let pending: { owner: UiListFloatOwner; t: unknown } | null = null
  const cancel = (owner?: UiListFloatOwner) => {
    if (pending && (!owner || pending.owner === owner)) { timers.clear(pending.t); pending = null }
  }
  return {
    /** Einblenden anfragen (nach `delay`; `now` = sofort, z.B. Tastaturfokus). */
    request(owner: UiListFloatOwner, now = false) {
      cancel()
      const go = () => { pending = null; if (current && current !== owner) current.hide(); current = owner; owner.show() }
      if (now || delay <= 0) go()
      else pending = { owner, t: timers.set(go, delay) }
    },
    /** Wartende Einblendung verwerfen (alle bzw. nur die dieses Besitzers). */
    cancel,
    /** Besitzer hat seine Pille geschlossen. */
    released(owner: UiListFloatOwner) { cancel(owner); if (current === owner) current = null },
    get current() { return current },
  }
}
export const uiListCellFloat = uiListCreateFloatCoordinator()
