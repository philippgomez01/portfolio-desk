// Natürliche x-Position (offsetLeft) angehefteter Kopfzellen, unabhängig vom Sticky-Zustand:
// eine «stuck» sticky-Zelle liefert offsetLeft inkl. scrollLeft-Versatz → für die Messung kurz auf static,
// alle in einem Durchgang (synchron, kein Paint dazwischen), danach zurücksetzen.
export interface UiPinMeasurable { offsetLeft: number; style: { position: string } }
export function uiListMeasureNaturalLefts(els: UiPinMeasurable[]): number[] {
  const prev = els.map((el) => el.style.position)
  els.forEach((el) => { el.style.position = 'static' })
  const out = els.map((el) => Math.round(el.offsetLeft))
  els.forEach((el, i) => { el.style.position = prev[i]! })
  return out
}
