// Teil von UiListTable (components/ui/list/Table.vue): Zustand der Bulk-Auswahl — welche Zeilen gewählt sind, Kopf-/Gruppen-Checkbox
// (tri-state), Shift-Bereich, Texte der Bulk-Leiste. Reine Zustandslogik; Long-Press und Zeilen-Klick liegen in useUiListTableRows.
//
// Bulk-Auswahl (opt-in, ohne `selectable` unverändert): Prop `selectable`, v-model:selected (Row-Keys, wie rowId/rowKey),
// v-model:select-mode (expliziter Modus für Mobil; selected.length > 0 gilt automatisch als Modus), Prop `totalCount` (Treffer gesamt,
// nur für «Alle X auswählen» → emit `select-all-matching`). Slot `#bulk="{ keys, rows, clear }"` = Aktionen der Bulk-Leiste.
// Checkbox-Spalte links (sticky), Desktop: Checkbox bei Hover/Fokus, mit Auswahl alle sichtbar; Kopf- und Gruppen-Checkbox tri-state;
// Shift-Klick = Bereich (Anzeigereihenfolge über Gruppen); Esc (Fokus in Tabelle/Leiste) leert. Im Modus toggelt ein Klick auf die Zeile
// statt zu navigieren (Cmd/Ctrl-Klick öffnet weiter). Bulk-Leiste ersetzt den Kopf (gleiche Höhe). Auswahl-Keys, die nicht (mehr) in
// rows/groups stehen, bleiben erhalten (Server-Paging); `rows` im Slot enthält nur die auffindbaren.
// Labels: selectRow, selectAllRows, selectedCount ({n}), selectAllMatching ({n}), clearSelection, selectMode. Logik: utils/uiListSelect.ts.
import { computed } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { UiListLabels, UiListTableGroup } from '../utils/uiListTypes'
import { uiListApplyRange, uiListCheckState, uiListSetKeys } from '../utils/uiListSelect'
import type { UiListKey } from '../utils/uiListSelect'

export function useUiListTableSelect(o: {
  props: { selectable: boolean; totalCount?: number; rowLabel?: (row: any) => string }
  selected: Ref<UiListKey[]>
  selectMode: Ref<boolean>
  allGroups: ComputedRef<UiListTableGroup[]>
  rowId: (row: any, i: number) => UiListKey
  L: ComputedRef<UiListLabels>
}) {
  const { props, selected, selectMode, allGroups, rowId, L } = o
  const selSetKeys = computed(() => new Set(selected.value))
  const selActive = computed(() => props.selectable && (selected.value.length > 0 || selectMode.value))
  const displayKeys = computed<UiListKey[]>(() => allGroups.value.flatMap((g) => g.items.map((r, i) => rowId(r, i))))
  const rowByKey = computed(() => {
    const m = new Map<UiListKey, any>()
    for (const g of allGroups.value) g.items.forEach((r, i) => m.set(rowId(r, i), r))
    return m
  })
  const bulkRows = computed(() => selected.value.map((k) => rowByKey.value.get(k)).filter((r) => r !== undefined))
  const headState = computed(() => uiListCheckState(displayKeys.value, selSetKeys.value))
  const groupKeys = (g: UiListTableGroup) => g.items.map((r, i) => rowId(r, i))
  const groupState = (g: UiListTableGroup) => uiListCheckState(groupKeys(g), selSetKeys.value)
  const canSelectMatching = computed(() => props.totalCount != null && props.totalCount > selected.value.length && displayKeys.value.length > 0 && headState.value === 'all')
  const fmtL = (t: string | undefined, n: number) => (t ?? '').replace('{n}', String(n))
  const selCountText = computed(() => fmtL(L.value.selectedCount, selected.value.length))
  const selMatchText = computed(() => fmtL(L.value.selectAllMatching, props.totalCount ?? 0))
  const selLabel = (row: any) => [L.value.selectRow, props.rowLabel?.(row)].filter(Boolean).join(': ')
  let anchorKey: UiListKey | null = null
  let shiftHeld = false
  function noteShift(e: Event) { if ((e as MouseEvent | KeyboardEvent).shiftKey) shiftHeld = true }
  function clearSel() { selected.value = []; selectMode.value = false; anchorKey = null }
  function setHead() { selected.value = uiListSetKeys(selected.value, displayKeys.value, headState.value !== 'all') }
  function setGroup(g: UiListTableGroup) { selected.value = uiListSetKeys(selected.value, groupKeys(g), groupState(g) !== 'all') }
  function toggleKey(k: UiListKey, range = false) {
    const on = !selSetKeys.value.has(k)
    selected.value = range && anchorKey != null
      ? uiListApplyRange(displayKeys.value, selected.value, anchorKey, k, on)
      : uiListSetKeys(selected.value, [k], on)
    anchorKey = k
  }
  function onBoxToggle(k: UiListKey) { const r = shiftHeld; shiftHeld = false; toggleKey(k, r) }
  return {
    selSetKeys, selActive, displayKeys, bulkRows, headState, groupState, canSelectMatching, selCountText, selMatchText, selLabel,
    noteShift, clearSel, setHead, setGroup, toggleKey, onBoxToggle,
  }
}
