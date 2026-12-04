// Teil von UiListTable (components/ui/list/Table.vue): Zellen — CSS-Klassen je Spalte (rechtsbündig, mobil Haupt-/Meta-/ausgeblendet),
// Anzeigewert, Bindung des nativen Kopier-/Bearbeiten-Wrappers (UiListEditCell) und das Schnell-Sheet (Long-Press auf Touch).
//
// Zellen NATIV kopier-/bearbeitbar (kein Wickeln in UiListEditCell nötig): jede Zelle (Default `valueOf` UND `#cell-<key>`-Slot) bekommt
// Hover-Kopierknopf. Kopiertext: `column.copy(row)` (Funktion) sonst Textinhalt (innerText) der Zelle zum Hover-/Klickzeitpunkt, getrimmt;
// leer oder nur «–»/«—» = kein Knopf. `column.copy: false` = Spalte aus, Table-Prop `cellCopy` (Default true) = global aus.
// Bearbeiten: `column.edit(row) → UiListCellEdit | undefined | false` ({ kind: 'text'|'textarea'|'number'|'select'|'combobox'|'date'|'multiselect'|'checkbox',
// value, options?, save(v) async, required?, create?(text) async, createLabel?(text) }) → Stift + Editor um die Zelle (Semantik wie UiListEditCell: Enter/Blur speichert, Esc bricht ab,
// Fehler → Toast, Editor bleibt offen). `multiselect`: value string[] + options → Combobox multi, speichert bei Klick daneben/Enter nur bei
// geänderter Auswahl (Esc bricht ab, `required` = mind. 1 Wert, save(string[])). `checkbox`: value boolean → Stift schaltet direkt um, save(boolean), kein Editor.
// Doppel-Wrap: nutzt ein Slot selbst <UiListEditCell>, meldet sich diese per provide/inject beim nativen Wrapper → der lässt seine Knöpfe weg
// (EditCell-API unverändert). Touch: ohne eigenen `@row-longpress`-Listener (und ohne `selectable`) öffnet Long-Press automatisch ein
// UiListQuickSheet (Felder = sichtbare Spalten: label, Kopiertext, `edit(row)`; «Öffnen» = rowTo; Titel = rowLabel). Prop `quickSheet` (Default true)
// schaltet ab. Mit `selectable` behält Long-Press den Auswahl-Modus; das Sheet öffnet dann per `tableRef.openQuickSheet(row)` (defineExpose).
// Mobil gibt es keine Spalten: die `mobile: 'main'`-Spalte volle Breite, `mobile: 'meta'`-Spalten in einer Zeile darunter, der Rest entfällt.
import { computed, ref } from 'vue'
import type { ComputedRef, Slots } from 'vue'
import type { UiListLabels, UiListQuickField, UiListTableColumn } from '../utils/uiListTypes'
import { uiListIsBlankText } from '../utils/uiListTypes'

export function useUiListTableCells(o: {
  props: { cellCopy?: boolean; labels?: Partial<UiListLabels> }
  slots: Slots
  cols: ComputedRef<UiListTableColumn[]>
  mainKey: ComputedRef<string | undefined>
}) {
  const { props, slots, cols, mainKey } = o
  function cellClass(c: UiListTableColumn) {
    return [`lt-c-${c.key}`, {
      'lt-right': c.align === 'right',
      'lt-main': c.key === mainKey.value,
      'lt-meta': c.mobile === 'meta',
      'lt-mhide': c.key !== mainKey.value && c.mobile !== 'meta',
    }]
  }
  function valueOf(row: any, key: string) {
    const v = row?.[key]
    return v == null || v === '' ? '–' : v
  }

  // Native Zellen-Aktionen (Kopieren + Bearbeiten).
  const cellNative = (c: UiListTableColumn) => props.cellCopy && (c.copy !== false || !!c.edit)
  function cellBind(c: UiListTableColumn, row: any) {
    const e = c.edit?.(row) || undefined
    const copyFn = typeof c.copy === 'function' ? c.copy : undefined
    return {
      text: slots[`cell-${c.key}`] ? '' : String(valueOf(row, c.key)),
      passthrough: true,
      noCopy: c.copy === false,
      copyFn: copyFn ? () => copyFn(row) : undefined,
      edit: e?.kind, value: e?.value, options: e?.options, save: e?.save, required: e?.required, create: e?.create, createLabel: e?.createLabel,
      labels: props.labels,
    }
  }

  // Schnell-Sheet (Long-Press auf Touch).
  const qsOpen = ref(false)
  const qsRow = ref<any>(null)
  const qsDom = ref<Record<string, string>>({})
  function openQuickSheet(row: any, rowEl?: HTMLElement | null) {
    const dom: Record<string, string> = {}
    rowEl?.querySelectorAll<HTMLElement>('.lt-cell[data-col]').forEach((el) => { dom[el.dataset.col!] = (el.textContent ?? '').trim() })
    qsDom.value = dom
    qsRow.value = row
    qsOpen.value = true
  }
  const qsFields = computed<UiListQuickField[]>(() => {
    const row = qsRow.value
    if (row == null) return []
    return cols.value.map((c) => {
      const e = c.edit?.(row) || undefined
      const fn = typeof c.copy === 'function' ? c.copy : undefined
      const raw = fn ? fn(row) : slots[`cell-${c.key}`] ? (qsDom.value[c.key] ?? '') : String(valueOf(row, c.key))
      const text = uiListIsBlankText(raw) ? '' : raw.trim()
      return { key: c.key, label: c.label, text, copy: c.copy === false ? '' : text, edit: e?.kind, value: e?.value, options: e?.options, save: e?.save, required: e?.required, create: e?.create, createLabel: e?.createLabel }
    })
  })
  return { cellClass, valueOf, cellNative, cellBind, qsOpen, qsRow, openQuickSheet, qsFields }
}
