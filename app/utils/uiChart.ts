// Geteilte Rechnung der Linien-Charts (UiSparkline, UiLineChart): Wert → Punkt in der SVG-Fläche.

export interface UiChartBox {
  width: number
  height: number
  /** Unterer/oberer Rand der Y-Skala; ist die Spanne 0, zählt sie als 1. */
  min: number
  max: number
  /** x eines einzelnen Punkts (Default 0 = links). */
  singleX?: number
}

/** Punkt `i` von `count` mit Wert `v`: x gleichmässig über die Breite, y von unten (min) nach oben (max). */
export function uiChartPoint(v: number, i: number, count: number, box: UiChartBox): { x: number; y: number } {
  const x = count > 1 ? (i / (count - 1)) * box.width : box.singleX ?? 0
  const y = box.height - ((v - box.min) / ((box.max - box.min) || 1)) * box.height
  return { x, y }
}
