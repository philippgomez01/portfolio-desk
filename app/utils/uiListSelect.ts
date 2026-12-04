// Reine Auswahl-Logik der Listen-Tabelle (Bulk-Modus von UiListTable). Test: tests/ui-list-select.test.mjs
export type UiListKey = string | number
export type UiListCheckState = 'all' | 'some' | 'none'

/** Tri-State einer Key-Menge gegenüber der Auswahl. Leere Menge = 'none'. */
export function uiListCheckState(keys: UiListKey[], selected: Iterable<UiListKey>): UiListCheckState {
  const set = selected instanceof Set ? selected : new Set(selected)
  let n = 0
  for (const k of keys) if (set.has(k)) n++
  return n === 0 ? 'none' : n === keys.length ? 'all' : 'some'
}

/** Keys an/aus; übrige Auswahl (auch nicht geladene Keys) bleibt erhalten, Reihenfolge stabil. */
export function uiListSetKeys(selected: UiListKey[], keys: UiListKey[], on: boolean): UiListKey[] {
  const drop = new Set(keys)
  if (!on) return selected.filter((k) => !drop.has(k))
  const have = new Set(selected)
  return [...selected, ...keys.filter((k) => !have.has(k))]
}

/** Keys von `anchor` bis `target` (inklusiv, in Anzeigereihenfolge). Ohne gültigen Anker nur `target`. */
export function uiListRangeKeys(order: UiListKey[], anchor: UiListKey | null | undefined, target: UiListKey): UiListKey[] {
  const b = order.indexOf(target)
  const a = anchor == null ? -1 : order.indexOf(anchor)
  if (b < 0) return []
  if (a < 0) return [target]
  return order.slice(Math.min(a, b), Math.max(a, b) + 1)
}

/** Shift-Klick: Bereich Anker→Ziel auf `on` setzen. */
export function uiListApplyRange(order: UiListKey[], selected: UiListKey[], anchor: UiListKey | null | undefined, target: UiListKey, on: boolean): UiListKey[] {
  return uiListSetKeys(selected, uiListRangeKeys(order, anchor, target), on)
}
