// Teil von UiListTable (components/ui/list/Table.vue): Maus-Hover über Zellen — Hover-Zelle in Link-Zeilen (`.is-hover` + synthetisches
// `pointerenter` für UiListEditCell) und Volltext-Tooltip bei abgeschnittenem Zelltext.
//
// Link-Zeilen (rowTo): `.lt-hit` fängt :hover/pointerenter ab → die Tabelle wertet pointermove delegiert aus (Zelle per Rect), setzt `.is-hover`
// auf die Zelle und schickt ihr ein `pointerenter` (EditCell liest dabei den Kopiertext). Knöpfe liegen per z-index über `.lt-hit`.
// Zellen schneiden Inhalt an der Zellgrenze ab (`.lt-cell { overflow-x: clip }`; einzeiliger Text in UiListEditCell/`.lt-text` mit …, Volltext als Tooltip).

export function useUiListTableHover() {
  // Hover-Zelle in Link-Zeilen: der absolut positionierte `.lt-hit` liegt über den (durchlässigen) Zellen → weder `:hover` noch `pointerenter`
  // erreichen die Zelle. Darum delegiert: Zelle per Rect unter dem Mauszeiger bestimmen, `is-hover` setzen und der Zelle ein `pointerenter`
  // schicken (UiListEditCell liest daran den Kopiertext). Nur Maus; Touch hat die Knöpfe nicht.
  let hoverCell: HTMLElement | null = null
  function setHoverCell(el: HTMLElement | null) {
    if (el === hoverCell) return
    hoverCell?.classList.remove('is-hover')
    hoverCell?.dispatchEvent(new Event('pointerleave'))
    hoverCell = el
    if (el) { el.classList.add('is-hover'); el.dispatchEvent(new Event('pointerenter')) }
  }
  // Volltext als Tooltip, wenn der Zelltext abgeschnitten ist (Ellipse). In Link-Zeilen liegt `.lt-hit` über der Zelle → dort setzen, sonst an der Zelle.
  let titled: HTMLElement | null = null
  function setTrunc(target: HTMLElement | null, cell: HTMLElement | null) {
    let text = ''
    if (cell && target && (!target.title || target === titled)) {
      const cut = Array.from(cell.querySelectorAll<HTMLElement>('.iec-view, .lt-text')).some((n) => n.scrollWidth > n.clientWidth + 1)
      if (cut) text = (cell.innerText ?? cell.textContent ?? '').replace(/\s+/g, ' ').trim()
    }
    if (titled && titled !== target) { titled.removeAttribute('title'); titled = null }
    if (!target) return
    if (text) { target.title = text; titled = target } else if (titled === target) { target.removeAttribute('title'); titled = null }
  }
  function onHoverMove(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return
    const row = (e.target as HTMLElement | null)?.closest?.('.lt-row') as HTMLElement | null
    if (!row) { setHoverCell(null); setTrunc(null, null); return }
    const link = row.classList.contains('is-link')
    let hit: HTMLElement | null = null
    if (link) {
      for (const c of Array.from(row.querySelectorAll<HTMLElement>(':scope > .lt-cell'))) {
        const r = c.getBoundingClientRect()
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { hit = c; break }
      }
      setHoverCell(hit)
    } else {
      setHoverCell(null)
      hit = ((e.target as HTMLElement).closest('.lt-cell') as HTMLElement | null)
    }
    setTrunc(link ? row.querySelector<HTMLElement>(':scope > .lt-hit') : hit, hit)
  }
  return { setHoverCell, setTrunc, onHoverMove }
}
