// Zeitraum-Wahl (UiInputDateRangePicker): Typen, Schnellwahlen, Formatierung. Test: tests/ui-date-range.test.mjs

export type UiDateRange = { from: string; to: string; preset?: string | null }
export type UiDateRangePreset = { key: string; label: string }

export const DEFAULT_PRESETS: UiDateRangePreset[] = [
  { key: 'today', label: 'Heute' },
  { key: 'yesterday', label: 'Gestern' },
  { key: 'today_yesterday', label: 'Heute und gestern' },
  { key: 'last_7d', label: 'Letzte 7 Tage' },
  { key: 'last_14d', label: 'Letzte 14 Tage' },
  { key: 'last_28d', label: 'Letzte 28 Tage' },
  { key: 'last_30d', label: 'Letzte 30 Tage' },
  { key: 'this_week', label: 'Diese Woche' },
  { key: 'last_week', label: 'Letzte Woche' },
  { key: 'this_month', label: 'Dieser Monat' },
  { key: 'last_month', label: 'Letzter Monat' },
  { key: 'maximum', label: 'Maximum' },
]

const pad = (n: number) => String(n).padStart(2, '0')

export function dateToIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function isoToDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  if (!m) return null
  const d = new Date(+m[1]!, +m[2]! - 1, +m[3]!)
  return d.getMonth() === +m[2]! - 1 ? d : null
}

/**
 * Bereich einer Schnellwahl (lokale Zeit, Woche ab Montag). «Letzte N Tage» = heute-N … gestern.
 * `maximum`: from = `minDate`, sonst 2020-01-01; to = heute. Unbekannter Schlüssel → heute.
 */
export function resolveDatePreset(key: string, today: Date = new Date(), minDate?: string): { from: string; to: string } {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const add = (n: number) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + n)
  const dow = (t.getDay() + 6) % 7 // Montag = 0
  const r = (a: Date, b: Date) => ({ from: dateToIso(a), to: dateToIso(b) })
  const lastN = (n: number) => r(add(-n), add(-1))
  switch (key) {
    case 'yesterday': return r(add(-1), add(-1))
    case 'today_yesterday': return r(add(-1), t)
    case 'last_7d': return lastN(7)
    case 'last_14d': return lastN(14)
    case 'last_28d': return lastN(28)
    case 'last_30d': return lastN(30)
    case 'this_week': return r(add(-dow), t)
    case 'last_week': return r(add(-dow - 7), add(-dow - 1))
    case 'this_month': return r(new Date(t.getFullYear(), t.getMonth(), 1), t)
    case 'last_month': return r(new Date(t.getFullYear(), t.getMonth() - 1, 1), new Date(t.getFullYear(), t.getMonth(), 0))
    case 'maximum': return { from: minDate || '2020-01-01', to: dateToIso(t) }
    default: return r(t, t)
  }
}

/** `2026-09-22` → `22.09.2026` */
export function formatIsoDe(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  return m ? `${m[3]}.${m[2]}.${m[1]}` : ''
}

/** Trigger-Text: «Letzte 30 Tage: 22.09.2026 bis 21.10.2026»; ohne Preset nur die Daten. */
export function formatDateRange(r: UiDateRange, presets: UiDateRangePreset[] = DEFAULT_PRESETS): string {
  if (!r?.from || !r?.to) return ''
  const span = r.from === r.to ? formatIsoDe(r.from) : `${formatIsoDe(r.from)} bis ${formatIsoDe(r.to)}`
  const label = r.preset ? presets.find(p => p.key === r.preset)?.label : ''
  return label ? `${label}: ${span}` : span
}
