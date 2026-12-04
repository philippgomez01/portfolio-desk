// Reine Helfer von UiInput: lesbarer Wert der Ruhezeile (settle), Kopier-Text, Link-Ziel und die URL-Ergänzung
// der Textfelder. Genutzt von InputSettleRow und InputTextField; Test: tests/ui-input-zerlegt-helfer.vitest.ts.
import { fmtDate, fmtDateTime } from './uiDate'
import { uiInputComboLabelOf, uiInputComboLabels } from './uiInputCombo'
import type { SelectOption } from '../components/ui/input/Input.vue'

/** Was die Ruhezeile über das Feld wissen muss (Teilmenge der UiInput-Props). */
export interface UiInputSettleSource {
  type: string
  modelValue?: string | number | string[] | null
  options?: SelectOption[]
  multi?: boolean
  prefix?: string
  suffix?: string
  settleEmptyText?: string
  linkable?: boolean
}

const settleNumberFmt = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 20 })
const PROTOCOL_RE = /^[a-z][a-z0-9+.-]*:\/\//i

/** Hat das Feld einen Wert? (null/undefined/'' und leere Listen = nein) */
export function uiInputHasValue(v: unknown): boolean {
  if (v === null || v === undefined) return false
  if (Array.isArray(v)) return v.length > 0
  return String(v).length > 0
}

/** Kern-Anzeige der Ruhezeile: Label(s) der Combobox, Datum/Monat lesbar, Zahl de-CH, Passwort maskiert, leer = «—» bzw. `settleEmptyText`. */
export function uiInputSettleCore(s: UiInputSettleSource): string {
  if (s.type === 'combobox') {
    const labels = uiInputComboLabels(s.options ?? [])
    if (s.multi) {
      const arr = Array.isArray(s.modelValue) ? s.modelValue : []
      return arr.length ? arr.map((v) => uiInputComboLabelOf(labels, String(v))).join(', ') : '—'
    }
    const v = s.modelValue
    const single = v === null || v === undefined || Array.isArray(v) ? '' : uiInputComboLabelOf(labels, String(v))
    return single || '—'
  }
  if (s.type === 'color') return (s.modelValue as string) || '#000000'
  const v = s.modelValue
  if (v === null || v === undefined || v === '') return s.settleEmptyText || '—'
  // Passwörter werden nie im Klartext angezeigt (Kopieren liefert den echten Wert).
  if (s.type === 'password') return '••••••••'
  // Datumsfelder tragen ISO im Model — gelesen wird ein Datum aber als Datum.
  if (s.type === 'date') return fmtDate(String(v))
  if (s.type === 'datetime-local') return fmtDateTime(String(v))
  if (s.type === 'month') {
    const [y, m] = String(v).split('-')
    return y && m ? `${m}.${y}` : String(v)
  }
  if (s.type === 'number') {
    const n = Number(v)
    return String(v).trim() !== '' && Number.isFinite(n) ? settleNumberFmt.format(n) : String(v)
  }
  return String(v)
}

/** Angezeigter Text der Ruhezeile: Kern-Wert mit `prefix`/`suffix` (nicht bei Combobox/Farbe/Passwort und nicht im Leerzustand). */
export function uiInputSettleDisplay(core: string, s: UiInputSettleSource): string {
  if (core === '—' || core === s.settleEmptyText) return core
  if (s.type === 'combobox' || s.type === 'color' || s.type === 'password') return core
  const pre = s.prefix ? `${s.prefix} ` : ''
  const suf = s.suffix ? ` ${s.suffix}` : ''
  return `${pre}${core}${suf}`
}

/** Text fürs Kopieren aus der Ruhezeile: Passwort/Zahl roh, sonst der lesbare Kern-Wert. */
export function uiInputSettleCopyText(core: string, s: UiInputSettleSource): string {
  return s.type === 'password' || s.type === 'number' ? String(s.modelValue ?? '') : core
}

/** Ziel des «Öffnen»-Icons (`linkable`): Wert als URL (`https://` ergänzt) bzw. `url` der gewählten Combobox-Option; sonst null. */
export function uiInputSettleLink(s: UiInputSettleSource): string | null {
  if (!s.linkable || !uiInputHasValue(s.modelValue) || s.type === 'password') return null
  if (s.type === 'combobox') {
    if (s.multi) return null // ambiguous target for a multi-select
    const v = s.modelValue
    if (v == null || Array.isArray(v)) return null
    return (s.options ?? []).find((o) => String(o.value) === String(v))?.url ?? null
  }
  const raw = String(s.modelValue ?? '').trim()
  if (!raw) return null
  return PROTOCOL_RE.test(raw) ? raw : `https://${raw}`
}

/**
 * URL-Feld (`type="url"`): nackte Domain («example.ch») bekommt `https://`, alles mit Schema oder ohne Host-Form bleibt.
 * Läuft beim Verlassen/Enter — die native URL-Prüfung würde nackte Domains sonst hart blockieren.
 */
export function uiInputNormalizeUrl(raw: string): string {
  const v = raw.trim()
  if (!v) return v
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return v
  if (/^[^\s/]+\.[^\s]{2,}/.test(v)) return `https://${v}`
  return v
}
