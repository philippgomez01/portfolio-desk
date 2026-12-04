// ui-kit util — gesynct nach app/utils/uiFormat.ts (NICHT im Tool editieren).
// Kleine Anzeige-Formatter, tool-übergreifend.
//
// Datums-Funktionen liegen bewusst in `uiDate.ts`: hier gemischt kollidierten
// sie mit dem gleichnamigen Datums-Modul der Tools, und Nuxt wählte beim
// Auto-Import willkürlich eine Implementierung.

export interface FmtBytesOptions {
  /** Text für genau 0 Bytes. Default `–`; `'0 B'` zeigt «0 B» (leere Datei). null/ungültig bleibt immer `–`. */
  zero?: string
  /** Nachkommastellen für KB und MB (Default: KB 0, MB 1). `1` → «3.4 KB». */
  decimals?: number
  /** `true` → «.0» bei vollen Werten weglassen («2 MB» statt «2.0 MB»). */
  trimZeros?: boolean
}

/**
 * Lesbare Byte-Grösse: `812 B` / `48 KB` / `3.2 MB`; `–` für null/0 (mit `{ zero: '0 B' }` → «0 B»). Dezimalpunkt (de-CH), kein Komma.
 * @statt eigenem formatBytes / formatFileSize / fmtFileSize
 * @example
 * fmtBytes(3_400_000) // '3.2 MB'
 * fmtBytes(0, { zero: '0 B' }) // '0 B'
 * fmtBytes(3_500, { decimals: 1 }) // '3.4 KB'
 * fmtBytes(2 * 1024 * 1024, { trimZeros: true }) // '2 MB'
 */
export function fmtBytes(bytes: number | null | undefined, opt: FmtBytesOptions = {}): string {
  if (bytes === 0 && opt.zero != null) return opt.zero
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return '–'
  const num = (v: number, d: number) => { const t = v.toFixed(d); return opt.trimZeros && d > 0 ? t.replace(/\.0+$/, '') : t }
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${num(bytes / 1024, opt.decimals ?? 0)} KB`
  return `${num(bytes / (1024 * 1024), opt.decimals ?? 1)} MB`
}

/**
 * Bis zu zwei Grossbuchstaben-Initialen ("Philipp Gomez" → "PG").
 * @example initials('Philipp Gomez') // 'PG'
 */
export function initials(name: string | null | undefined): string {
  return (name || '').split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()
}

/**
 * de-CH gruppierte Ganzzahl (12'400). Die eine Stelle für
 * `toLocaleString('de-CH')` auf Zählern/Volumen; `–` für null.
 * @example fmtInt(12400) // "12'400"
 */
export function fmtInt(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '–'
  return Math.round(n).toLocaleString('de-CH')
}

// ── Beträge, Zahlen, Prozent, Dauer (de-CH, Hochkomma «1’234.50») ───────────────────────────────────────────────
// Eine Stelle für alles, was Tools bisher als formatPrice / fmtChf / formatNumber / toLocaleString('de-CH') selbst bauten.
// Ungültig (null/undefined/NaN/∞/leerer String) → `–`.

const NUM = (v: number | string | null | undefined): number | null => {
  if (v == null || (typeof v === 'string' && v.trim() === '')) return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

// Tausendertrenner immer typografisch «’» (ältere ICU/Node liefern «'», neuere «’») — gleiche Ausgabe in jeder Umgebung.
const nf = (o: Intl.NumberFormatOptions, locale?: string | null) => {
  const l = (locale || 'de-CH').toLowerCase()
  const f = new Intl.NumberFormat(l === 'de' || l === 'fr' || l === 'it' ? `${l}-CH` : l === 'en' ? 'en-GB' : locale || 'de-CH', o)
  return { format: (v: number) => f.format(v).replace(/'/g, '’') }
}

export interface FmtMoneyOptions {
  /** `false` → nur die Zahl «1’234.50», ohne Währung (Spaltenköpfe nennen die Währung). Default `true`. */
  currency?: boolean
  /** `true` → «CHF 1’234» statt «CHF 1’234.00», sobald die Rappen 0 sind (ungerade Beträge behalten beide Stellen). */
  dropZeroCents?: boolean
  /** `true` → immer Vorzeichen («CHF +5.00»); 0 bleibt ohne Vorzeichen. */
  sign?: boolean
  /** `true` → kompakt «CHF 1.2 Mio.» / «CHF 12 Tsd.» (bis 1 Nachkommastelle). */
  compact?: boolean
  /** Feste Nachkommastellen statt 2 (z.B. 0 für ganze Franken, 4 für Krypto-Preise). */
  decimals?: number
  /** Sprache der Darstellung: `de-CH` (Default) | `fr-CH` | `it-CH` | `en`. */
  locale?: 'de-CH' | 'fr-CH' | 'it-CH' | 'en' | (string & {})
}

/**
 * Betrag de-CH mit Währung: «CHF 1’234.50». Zwei Nachkommastellen; `null`/NaN → `–`. Akzeptiert auch Zahl-Strings (Shopify).
 * Negativ «CHF -1’234.50» (mit Lücke; Intl liefert «CHF-1’234.50»). Unbekannter Währungscode → «1’234.50 XYZ».
 * @statt eigenem formatPrice / fmtChf / formatCurrency / formatMoney / toLocaleString('de-CH', { style: 'currency' })
 * @example
 * fmtMoney(1234.5) // «CHF 1’234.50»
 * fmtMoney(1234.5, 'EUR', { currency: false }) // «1’234.50»
 * fmtMoney(1200000, 'CHF', { compact: true }) // «CHF 1.2 Mio.»
 */
export function fmtMoney(n: number | string | null | undefined, currency = 'CHF', opt: FmtMoneyOptions = {}): string {
  const v = NUM(n)
  if (v == null) return '–'
  const sign = opt.sign ? 'exceptZero' : 'auto'
  let digits: Intl.NumberFormatOptions
  if (opt.compact) digits = { notation: 'compact', maximumFractionDigits: opt.decimals ?? 1, minimumFractionDigits: 0 }
  else {
    const d = opt.decimals ?? 2
    const whole = opt.dropZeroCents && opt.decimals == null && Math.round(v * 100) % 100 === 0
    digits = { minimumFractionDigits: whole ? 0 : d, maximumFractionDigits: whole ? 0 : d }
  }
  if (opt.currency === false) return nf({ ...digits, signDisplay: sign }, opt.locale).format(v)
  try {
    // de-CH setzt das Vorzeichen ohne Lücke hinter die Währung («CHF-5.00») → Lücke wie bei positiven Beträgen.
    return nf({ ...digits, style: 'currency', currency: currency || 'CHF', signDisplay: sign }, opt.locale).format(v).replace(/^(\D+?)([+-])/, '$1\u00a0$2')
  } catch {
    return `${nf({ ...digits, signDisplay: sign }, opt.locale).format(v)} ${currency}`.trim()
  }
}

/**
 * Zahl de-CH gruppiert mit höchstens `maxFractionDigits` Nachkommastellen (Default 1): «1’250.5» / «3.5»; `–` für null/NaN.
 * Feste Stellen: `{ min, max }` (z.B. `{ min: 2, max: 2 }` → «1’234.50»).
 * @statt eigenem formatNumber / Intl.NumberFormat / toLocaleString('de-CH', { maximumFractionDigits })
 * @example
 * fmtNumber(1250.5) // «1’250.5»
 * fmtNumber(1234.5, { min: 2, max: 2 }) // «1’234.50»
 * fmtNumber(0.12345678, 8) // «0.12345678»
 */
export function fmtNumber(n: number | string | null | undefined, maxFractionDigits: number | { min?: number; max?: number } = 1, opt: { sign?: boolean; locale?: string } = {}): string {
  const v = NUM(n)
  if (v == null) return '–'
  const min = typeof maxFractionDigits === 'number' ? 0 : maxFractionDigits.min ?? 0
  const max = typeof maxFractionDigits === 'number' ? maxFractionDigits : maxFractionDigits.max ?? Math.max(min, 3)
  return nf({ minimumFractionDigits: min, maximumFractionDigits: Math.max(max, min), signDisplay: opt.sign ? 'exceptZero' : 'auto' }, opt.locale).format(v)
}

/**
 * Prozent: Eingabe ist standardmässig die PROZENTZAHL (`12.5` → «12.5%»); mit `{ ratio: true }` ein ANTEIL (`0.125` → «12.5%»).
 * @statt eigenem formatPercent / (x * 100).toFixed(1) + '%' / Intl.NumberFormat percent
 * @example
 * fmtPercent(12.5) // «12.5%»
 * fmtPercent(0.125, 1, { ratio: true }) // «12.5%»
 * fmtPercent(3, 0, { sign: true }) // «+3%»
 */
export function fmtPercent(n: number | string | null | undefined, decimals = 1, opt: { ratio?: boolean; sign?: boolean } = {}): string {
  const v = NUM(n)
  if (v == null) return '–'
  return nf({ style: 'percent', minimumFractionDigits: decimals, maximumFractionDigits: decimals, signDisplay: opt.sign ? 'exceptZero' : 'auto' }).format(opt.ratio ? v : v / 100)
}

export interface FmtDurationOptions {
  /** `long` (Default): «1 h 05 min», «3 min 20 s», «2 d 3 h». `clock`: «1:05:20» bzw. «3:20». */
  style?: 'long' | 'clock'
  /** `true` → Sekunden weglassen ab 1 Minute («3 min»); unter 1 min bleibt «45 s». Nur bei `long`. */
  noSeconds?: boolean
}

/**
 * Dauer aus SEKUNDEN (Millisekunden: `fmtDurationMs`): «1 h 05 min», «3 min 20 s», «45 s», ab 24 h «2 d 3 h»; `style: 'clock'` → «1:05:20».
 * Negativ → 0. `null`/NaN → `–`. Für Zeiterfassung (Summen als `h:mm`) siehe `fmtHM`/`fmtClock`.
 * @statt eigenem fmtDuration / formatDuration / formatMinutes mit Math.floor(sec / 60)
 * @example
 * fmtDuration(3920) // «1 h 05 min»
 * fmtDuration(200) // «3 min 20 s»
 * fmtDuration(3920, { style: 'clock' }) // «1:05:20»
 * fmtDuration(200, { style: 'clock' }) // «3:20» (unter 1 h ohne Stunden-Stelle)
 */
export function fmtDuration(seconds: number | null | undefined, opt: FmtDurationOptions = {}): string {
  const v = NUM(seconds)
  if (v == null) return '–'
  const s = Math.max(0, Math.round(v))
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  const p2 = (x: number) => String(x).padStart(2, '0')
  if (opt.style === 'clock') {
    const th = Math.floor(s / 3600)
    return th > 0 ? `${th}:${p2(m)}:${p2(sec)}` : `${m}:${p2(sec)}`
  }
  if (d > 0) return h ? `${d} d ${h} h` : `${d} d`
  if (h > 0) return m ? `${h} h ${p2(m)} min` : `${h} h`
  if (m > 0) return sec && !opt.noSeconds ? `${m} min ${p2(sec)} s` : `${m} min`
  return `${sec} s`
}

/**
 * Dauer aus MILLISEKUNDEN, sonst wie `fmtDuration`.
 * @statt eigenem fmtDuration(ms) / formatDuration(ms)
 * @example
 * fmtDurationMs(200000) // «3 min 20 s»
 */
export function fmtDurationMs(ms: number | null | undefined, opt: FmtDurationOptions = {}): string {
  const v = NUM(ms)
  return v == null ? '–' : fmtDuration(v / 1000, opt)
}
