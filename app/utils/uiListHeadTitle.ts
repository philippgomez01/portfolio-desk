// Spaltenkopf der Listen-Tabelle: Tooltip bei abgeschnittenem Titel + Breitenberechnung des Kopfs.
export interface UiHeadLabelEl {
  scrollWidth: number; clientWidth: number; scrollHeight: number; clientHeight: number
  setAttribute(n: string, v: string): void; removeAttribute(n: string): void
}
/** Läuft der Titel über (einzeilig: Breite, kompakt mit line-clamp: Höhe)? */
export function uiListHeadClipped(el: Pick<UiHeadLabelEl, 'scrollWidth' | 'clientWidth' | 'scrollHeight' | 'clientHeight'>): boolean {
  return el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
}
/** Setzt `title` = Spaltentitel nur, wenn der Titel abgeschnitten ist; sonst entfernt es `title`. Liefert true bei gesetztem Tooltip. */
export function uiListHeadTitleSync(labEl: UiHeadLabelEl | null | undefined, label: string | null | undefined): boolean {
  if (!labEl) return false
  if (label && uiListHeadClipped(labEl)) { labEl.setAttribute('title', label); return true }
  labEl.removeAttribute('title')
  return false
}
/**
 * Spurbreite, die der Kopf einer Spalte braucht: Summe der Kinder + Lücken zwischen ihnen + horizontales Zell-Padding
 * (`.th-cell` hat `padding-inline`, die Spur in gridCols enthält es) + kleine Rundungsreserve.
 */
export function uiListHeadTrackW(childWidths: number[], gap: number, padX: number, slack = 2): number {
  const ws = childWidths.filter((w) => w > 0)
  return ws.reduce((a, b) => a + b, 0) + Math.max(0, ws.length - 1) * gap + Math.max(0, padX) + slack
}
