// Gemeinsamer Kern der Datums-Picker (UiInputDatePicker, UiInputDateRangePicker): Texte, Monats-Raster-Helfer,
// Tastatur im Tagesraster, Popover-Position am Anker. Dazu das Wertformat von UiInputDatePicker (lesen, bauen,
// Direkteingabe). Reine Funktionen ohne Vue. Aufbau: docs/hintergrund/eingabefelder.md «Aufbau der Datums-Picker».
// Test: tests/ui-datepicker-zerlegt-helfer.vitest.ts
import { dateToIso } from './uiDateRange'

export const UI_DATE_WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
export const UI_DATE_MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']
export const UI_DATE_MONTHS_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

const pad = (n: number) => String(n).padStart(2, '0')
/** Zweistellig mit führender Null (Stunde, Minute, Tag, Monat). */
export const uiDatePad = pad

/** Heute, 00:00 Uhr Ortszeit. */
export function uiDateStartOfToday(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

/** Wochentag mit Montag = 0 … Sonntag = 6. */
export const uiDateMondayIndex = (d: Date) => (d.getDay() + 6) % 7

/** Vorlesetext einer Tageszelle, z. B. «Donnerstag, 29. Februar 2024». */
export const uiDateDayLabel = (d: Date) => d.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** Monate weiterzählen, auf das Monatsende geklemmt (31.01. + 1 → 29./28.02., nicht 02.03.). */
function addMonthsClamped(d: Date, n: number) {
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
}

/**
 * Tastatur im Tagesraster: verschiebt `d` (wird verändert) — Pfeile ±1/±7 Tage, Pos1/Ende = Wochenanfang/-ende,
 * Bild ↑/↓ = Monat. `false` = Taste gehört nicht zum Raster (nichts verändert, nicht verhindern).
 */
export function uiDateGridMove(d: Date, key: string): boolean {
  const dow = uiDateMondayIndex(d)
  switch (key) {
    case 'ArrowLeft': d.setDate(d.getDate() - 1); break
    case 'ArrowRight': d.setDate(d.getDate() + 1); break
    case 'ArrowUp': d.setDate(d.getDate() - 7); break
    case 'ArrowDown': d.setDate(d.getDate() + 7); break
    case 'Home': d.setDate(d.getDate() - dow); break
    case 'End': d.setDate(d.getDate() + (6 - dow)); break
    case 'PageUp': addMonthsClamped(d, -1); break
    case 'PageDown': addMonthsClamped(d, 1); break
    default: return false
  }
  return true
}

/**
 * Lage des Popovers am Anker (`position: fixed`): unter dem Feld, oben, wenn unten kein Platz ist und oben mehr;
 * links bündig, aber nie über den Fensterrand (8px Rand).
 */
export function uiDatePopoverStyle(
  rect: { top: number; bottom: number; left: number },
  popH: number,
  popW: number,
  view: { width: number; height: number },
): Record<string, string> {
  const spaceBelow = view.height - rect.bottom - 8
  const above = spaceBelow < popH && rect.top > spaceBelow
  const left = Math.max(8, Math.min(rect.left, view.width - popW - 8))
  return {
    left: `${left}px`,
    ...(above
      ? { bottom: `${view.height - rect.top + 6}px`, top: 'auto' }
      : { top: `${rect.bottom + 6}px`, bottom: 'auto' }),
  }
}

// ── Wertformat von UiInputDatePicker ──────────────────────────────────────────

export type UiDatePickerPrecision = 'day' | 'month' | 'datetime' | 'time'
export interface UiDatePickerParsed { date: Date | null; h: number; m: number }

/** Uhrzeit, wenn der Wert keine hat. */
export const UI_DATE_DEFAULT_TIME = { h: 9, m: 0 }

/** Wert lesen: day `YYYY-MM-DD` · month `YYYY-MM-01` · datetime `YYYY-MM-DDTHH:mm` · time `HH:mm`. */
export function uiDatePickerParse(v: string | null | undefined, timeOnly: boolean): UiDatePickerParsed | null {
  if (!v) return null
  if (timeOnly) {
    const t = /^(\d{1,2}):(\d{2})/.exec(v)
    return t ? { date: null, h: Math.min(23, +t[1]!), m: Math.min(59, +t[2]!) } : null
  }
  const d = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(v)
  if (!d) return null
  const t = /[T ](\d{2}):(\d{2})/.exec(v)
  return { date: new Date(+d[1]!, +d[2]! - 1, d[3] ? +d[3] : 1), h: t ? +t[1]! : UI_DATE_DEFAULT_TIME.h, m: t ? +t[2]! : UI_DATE_DEFAULT_TIME.m }
}

/** Wert bauen; ohne Datum gilt `today`. */
export function uiDatePickerBuild(precision: UiDatePickerPrecision, date: Date | null, h: number, m: number, today: Date): string {
  if (precision === 'time') return `${pad(h)}:${pad(m)}`
  const d = date ?? today
  if (precision === 'month') return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`
  if (precision === 'datetime') return `${dateToIso(d)}T${pad(h)}:${pad(m)}`
  return dateToIso(d)
}

/** Direkteingabe: 6.10. · 06.10.26 · 6.10.2026 14:30 · 2026-10-06 (ohne Jahr gilt `fallbackYear`). */
export function uiDatePickerParseTyped(s: string, fallbackYear: number): { date: Date; h?: number; m?: number } | null {
  const str = s.trim()
  if (!str) return null
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str)
  let y: number, mo: number, d: number
  let rest = ''
  if (iso) { y = +iso[1]!; mo = +iso[2]!; d = +iso[3]! }
  else {
    const m = /^(\d{1,2})\.\s?(\d{1,2})\.?(?:\s?(\d{2,4}))?(.*)$/.exec(str)
    if (!m) return null
    d = +m[1]!; mo = +m[2]!
    y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : fallbackYear
    rest = m[4] ?? ''
  }
  const date = new Date(y, mo - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null
  const t = /(\d{1,2}):(\d{2})/.exec(rest)
  return { date, h: t ? Math.min(23, +t[1]!) : undefined, m: t ? Math.min(59, +t[2]!) : undefined }
}

// ── Monate von UiInputDateRangePicker ─────────────────────────────────────────

/** Tageszelle im Zeitraum-Picker; Leerzellen vor dem 1. haben `date: null`. */
export interface UiDateRangeCell { key: string; day: number; date: Date | null; label: string; isToday: boolean; disabled: boolean; weekend: boolean }
export interface UiDateRangeMonth { key: string; year: number; label: string; cells: UiDateRangeCell[] }

/** Ein Monat für den Zeitraum-Picker: Leerzellen bis Montag, dann alle Tage (`outOfRange(iso)` sperrt). */
export function uiDateRangeMonth(y: number, m: number, todayIso: string, outOfRange: (iso: string) => boolean): UiDateRangeMonth {
  const first = new Date(y, m, 1)
  const lead = uiDateMondayIndex(first)
  const count = new Date(y, m + 1, 0).getDate()
  const cells: UiDateRangeCell[] = []
  for (let i = 0; i < lead; i++) cells.push({ key: `b${i}`, day: 0, date: null, label: '', isToday: false, disabled: true, weekend: false })
  for (let d = 1; d <= count; d++) {
    const date = new Date(y, m, d)
    const key = dateToIso(date)
    cells.push({
      key, day: d, date,
      label: uiDateDayLabel(date),
      isToday: key === todayIso,
      disabled: outOfRange(key),
      weekend: uiDateMondayIndex(date) >= 5,
    })
  }
  return { key: `${y}-${m}`, year: y, label: `${UI_DATE_MONTHS_LONG[m]} ${y}`, cells }
}
