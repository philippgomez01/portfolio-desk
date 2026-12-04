// ui-kit util — gesynct nach app/utils/uiDate.ts (NICHT im Tool editieren).
// de-CH Datums-/Zeit-Formatter. Einzige Quelle für Anzeige-Daten.
//
// Statt inline `.toLocaleString('de-CH', {...})` — Corsarios Konventions-Linter
// meldet rohe Aufrufe. Stammt aus corsario und ist von dort ins Kit
// gewandert, damit alle Tools dieselben Formate zeigen.
//
// Bewusst getrennt von `uiFormat.ts`: Datums-Funktionen kollidierten dort mit
// dem gleichnamigen Datums-Modul der Tools.

// «Format → Funktion»: Tabelle in docs/formatierer.md. Alle Funktionen hier akzeptieren optional `{ timeZone }` (IANA, z.B. 'Europe/Zurich');
// ohne Angabe gilt die Zeitzone des Geräts. Reine `YYYY-MM-DD`-Tage sind Kalendertage und werden nie verschoben.

export interface FmtDateOptions {
  /** IANA-Zeitzone für die Anzeige, z.B. `'Europe/Zurich'`. Ohne Angabe: Zeitzone des Geräts. */
  timeZone?: string
  /** Sprache der Anzeige: `de-CH` (Default) | `fr-CH` | `it-CH` | `en` (= en-GB); nur bei `fmtDate`, `fmtDateTime`, `fmtTime`. */
  locale?: 'de-CH' | 'fr-CH' | 'it-CH' | 'en' | (string & {})
}

/**
 * Locale-Tag für `Intl`: `en` → `en-GB`, `de|fr|it` → `-CH`, leer → `de-CH`.
 * @example uiIntlLocale('fr') // 'fr-CH'
 */
export function uiIntlLocale(locale?: string | null): string {
  if (!locale) return 'de-CH'
  const l = locale.toLowerCase()
  if (l === 'de' || l === 'fr' || l === 'it') return `${l}-CH`
  if (l === 'en' || l === 'en-gb') return 'en-GB'
  return locale
}
const tzOf = (o?: FmtDateOptions): { timeZone?: string } => (o?.timeZone ? { timeZone: o.timeZone } : {})
const isDayStr = (s: unknown): boolean => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

/**
 * Datum und Zeit kurz (de-CH, zweistelliges Jahr). Vierstelliges Jahr: `fmtDateTimeFull`.
 * @example fmtDateTime('2026-06-01T14:30:00') // '01.06.26, 14:30'
 */
export function fmtDateTime(s: string | Date, opt?: FmtDateOptions): string {
  return new Date(s).toLocaleString(uiIntlLocale(opt?.locale), { dateStyle: 'short', timeStyle: 'short', ...tzOf(opt) })
}

/**
 * Datum TT.MM.JJJJ (de-CH).
 * @example fmtDate('2026-06-01') // '01.06.2026'
 */
export function fmtDate(s: string | Date, opt?: FmtDateOptions): string {
  return new Date(s).toLocaleDateString(uiIntlLocale(opt?.locale), { day: '2-digit', month: '2-digit', year: 'numeric', ...tzOf(opt) })
}

/**
 * Uhrzeit hh:mm (de-CH).
 * @example fmtTime(new Date()) // '14:30'
 */
export function fmtTime(s: string | Date, opt?: FmtDateOptions): string {
  return new Date(s).toLocaleString(uiIntlLocale(opt?.locale), { hour: '2-digit', minute: '2-digit', ...tzOf(opt) })
}

/**
 * Datum ohne Jahr TT.MM. (de-CH).
 * @example fmtDateShort('2026-06-01') // '01.06.'
 */
export function fmtDateShort(s: string | Date, opt?: FmtDateOptions): string {
  return new Date(s).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', ...tzOf(opt) })
}

/**
 * Ausgeschriebener Monat mit Uhrzeit (Juni 2026 um 14:30), lesbar ohne dd.mm.yy zu entziffern.
 * Für Bestätigungs-Dialoge, Audit-Log-Einträge — überall, wo der Zeitpunkt
 * ohne Entziffern von dd.mm.yy lesbar sein muss.
 * @example fmtDateLong('2026-06-01T14:30:00') // '01. Juni 2026 um 14:30'
 */
export function fmtDateLong(s: string | Date, opt?: FmtDateOptions): string {
  return new Date(s).toLocaleString('de-CH', {
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', ...tzOf(opt),
  })
}

/**
 * Kompakt mit 2-stelligem Jahr + Zeit: "01.06.26, 14:30".
 * Für Listen, in denen vertikaler Platz zählt (Invites, Magic-Links).
 * @example fmtDateTimeShort('2026-06-01T14:30:00') // '01.06.26, 14:30'
 */
export function fmtDateTimeShort(s: string | Date, opt?: FmtDateOptions): string {
  return new Date(s).toLocaleString('de-CH', {
    day: '2-digit', month: '2-digit', year: '2-digit',
    hour: '2-digit', minute: '2-digit', ...tzOf(opt),
  })
}

/**
 * Tages-Trenner für Chat-Listen, WhatsApp-Stil: "Wed, 2 Sep".
 * @example fmtDaySeparator('2026-06-01') // 'Mon 1 Jun'
 */
export function fmtDaySeparator(s: string | Date, opt?: FmtDateOptions): string {
  return new Date(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...tzOf(opt) })
}

/** Reine `YYYY-MM-DD`-Strings lokal parsen (nicht UTC); Date/andere Strings wie `new Date(s)`. */
function parseLocalDay(s: string | Date): Date {
  return isDayStr(s) ? new Date(`${s}T00:00:00`) : new Date(s)
}
// Kalendertag-Formatierung: `YYYY-MM-DD` lokal lesen UND lokal anzeigen (nie verschoben); Date/Zeitpunkt mit optionaler Zeitzone.
function dayFmt(s: string | Date, o: Intl.DateTimeFormatOptions, opt?: FmtDateOptions): string {
  return parseLocalDay(s).toLocaleDateString('de-CH', isDayStr(s) ? o : { ...o, ...tzOf(opt) })
}

/**
 * «5. Mai» (Tag + Monat kurz, ohne Jahr). `YYYY-MM-DD` wird lokal geparst.
 * @statt eigenem toLocaleDateString('de-CH', { day, month: 'short' })
 * @example fmtDayMonth('2026-05-05') // '5. Mai'
 */
export function fmtDayMonth(s: string | Date, opt?: FmtDateOptions): string {
  return dayFmt(s, { day: 'numeric', month: 'short' }, opt)
}

/**
 * «5. Mai 2026» (Monat kurz). `YYYY-MM-DD` wird lokal geparst.
 * @statt eigenem toLocaleDateString('de-CH', { day, month: 'short', year })
 * @example fmtDayMonthYear('2026-05-05') // '5. Mai 2026'
 */
export function fmtDayMonthYear(s: string | Date, opt?: FmtDateOptions): string {
  return dayFmt(s, { day: 'numeric', month: 'short', year: 'numeric' }, opt)
}

/**
 * Alias von `fmtDateFull` (eine Implementierung): «5. Mai 2026», Monat ausgeschrieben, ohne Uhrzeit. Ungültig → «–».
 * @statt eigenem toLocaleDateString('de-CH', { month: 'long' })
 * @example fmtDateLongDay('2026-05-05') // '5. Mai 2026'
 */
export function fmtDateLongDay(s: string | Date, opt?: FmtDateOptions): string {
  return fmtDateFull(s, opt)
}

/**
 * Mit `long = true` «Dienstag, 5. Mai» (ausgeschriebener Wochentag + Monat, ohne Jahr; reiner Kalendertag, z.B. «Freitag, 30. Oktober»);
 * sonst kurz «Di., 5. Mai» (Intl-Kürzel mit Punkt; ohne Punkt und mit langem Monat: `fmtDateWeekday`). `YYYY-MM-DD` wird lokal geparst.
 * @statt eigenem toLocaleDateString('de-CH', { weekday, day, month })
 * @example fmtWeekdayDayMonth('2026-10-30', true) // 'Freitag, 30. Oktober'
 */
export function fmtWeekdayDayMonth(s: string | Date, long = false, opt?: FmtDateOptions): string {
  return dayFmt(s, long
    ? { weekday: 'long', day: 'numeric', month: 'long' }
    : { weekday: 'short', day: 'numeric', month: 'short' }, opt)
}

/**
 * «Mai» — Monat kurz, für Achsenbeschriftungen. `YYYY-MM-DD` wird lokal geparst.
 * @statt eigenem toLocaleDateString('de-CH', { month: 'short' })
 * @example fmtMonthShort('2026-05-05') // 'Mai'
 */
export function fmtMonthShort(s: string | Date, opt?: FmtDateOptions): string {
  return dayFmt(s, { month: 'short' }, opt)
}

export interface TimeAgoOptions {
  /** `long` (Default): «vor 3 Min», «vor 2 Std», «vor 5 Tg». `short`: «vor 3 min», «vor 2 h», «vor 5 T» (kompakte Listen/Logs). */
  style?: 'long' | 'short'
  /** Ab so vielen Tagen zeigt `timeAgo` das Datum (`fmtDate`) statt «vor N Tg». Default 30; `Infinity` = immer «vor N …». */
  maxDays?: number
  /** Text für unter einer Minute. Default «gerade eben». */
  justNow?: string
  /** Text für fehlenden/ungültigen Wert. Default «–». */
  empty?: string
  /** Bezugszeit in ms (Tests, Server-Zeit). Default `Date.now()`. */
  now?: number
}

/**
 * Relative Zeit ("vor 3 Min", "vor 2 Std", "vor 5 Tg"); Zukunft → fmtDate. `{ style: 'short' }` → «vor 3 min» / «vor 2 h» / «vor 5 T».
 * @statt eigenem timeAgo / fmtAgo / relativeTime
 * @example
 * timeAgo(Date.now() - 3 * 60_000) // 'vor 3 Min'
 * timeAgo(Date.now() - 3 * 60_000, { style: 'short' }) // 'vor 3 min'
 * timeAgo(null, { empty: 'nie' }) // 'nie'
 */
export function timeAgo(d: Date | string | number | null | undefined, opt: TimeAgoOptions = {}): string {
  const empty = opt.empty ?? '–'
  if (d == null) return empty
  const date = d instanceof Date ? d : new Date(d)
  if (Number.isNaN(date.getTime())) return empty
  const sec = Math.round(((opt.now ?? Date.now()) - date.getTime()) / 1000)
  if (sec < 0) return fmtDate(date)
  if (sec < 60) return opt.justNow ?? 'gerade eben'
  const short = opt.style === 'short'
  const min = Math.floor(sec / 60)
  if (min < 60) return `vor ${min} ${short ? 'min' : 'Min'}`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `vor ${hr} ${short ? 'h' : 'Std'}`
  const day = Math.floor(hr / 24)
  if (day < (opt.maxDays ?? 30)) return `vor ${day} ${short ? 'T' : 'Tg'}`
  return fmtDate(date)
}

/**
 * Datum + Zeit MIT SEKUNDEN, vierstelliges Jahr: «29.09.2026, 14:32:05» — Logs, Zeitleisten, Audit-Ansichten. Ungültig/leer → «–».
 * @statt eigenem toLocaleString('de-CH') / fmtTs / fmtLocal mit Sekunden
 * @example fmtDateTimeSeconds('2026-06-01T14:30:05') // '01.06.2026, 14:30:05'
 */
export function fmtDateTimeSeconds(s: string | Date | number | null | undefined, opt?: FmtDateOptions): string {
  const d = toDate(s)
  return d ? d.toLocaleString('de-CH', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', ...tzOf(opt),
  }) : '–'
}

/**
 * Alias von `fmtDateTimeSeconds` (eine Implementierung), für title-Tooltips: «29.09.2026, 14:32:05».
 * @example fmtDateTimeExact('2026-06-01T14:30:05') // '01.06.2026, 14:30:05'
 */
export function fmtDateTimeExact(s: string | Date, opt?: FmtDateOptions): string {
  return fmtDateTimeSeconds(s, opt)
}

/**
 * Datum + Zeit mit VIERSTELLIGEM Jahr, ohne Sekunden: «30.11.2026, 14:30». Ungültig/leer → «–». (Zweistellig: `fmtDateTimeShort`.)
 * @statt eigenem toLocaleString('de-CH', { year: 'numeric', … }) / fmtFull
 * @example fmtDateTimeFull('2026-11-30T14:30:00') // '30.11.2026, 14:30'
 */
export function fmtDateTimeFull(s: string | Date | number | null | undefined, opt?: FmtDateOptions): string {
  const d = toDate(s)
  return d ? d.toLocaleString('de-CH', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', ...tzOf(opt),
  }) : '–'
}

/**
 * Uhrzeit MIT SEKUNDEN: «14:30:05». Ungültig/leer → «–». (Ohne Sekunden: `fmtTime`.)
 * @statt eigenem toLocaleTimeString('de-CH') mit Sekunden
 * @example fmtTimeSeconds('2026-06-01T14:30:05') // '14:30:05'
 */
export function fmtTimeSeconds(s: string | Date | number | null | undefined, opt?: FmtDateOptions): string {
  const d = toDate(s)
  return d ? d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit', second: '2-digit', ...tzOf(opt) }) : '–'
}

// Datum als Objekt; reine «YYYY-MM-DD»-Strings lokal lesen (nicht als UTC), sonst rutscht der Tag in westlichen Zeitzonen.
function toDate(s: string | Date | number | null | undefined): Date | null {
  if (s == null || s === '') return null
  const m = typeof s === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) : null
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(s)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Langes Datum OHNE Uhrzeit: «30. Mai 2026». Ungültig → `–`. (Mit Uhrzeit: `fmtDateLong`.)
 * @statt eigenem formatDate mit toLocaleDateString('de-CH', { month: 'long' })
 * @example
 * fmtDateFull('2026-05-30') // «30. Mai 2026»
 */
export function fmtDateFull(s: string | Date | number | null | undefined, opt?: FmtDateOptions): string {
  const d = toDate(s)
  return d ? d.toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric', ...(isDayStr(s) ? {} : tzOf(opt)) }) : '–'
}

/**
 * Wochentag kurz + Tag + Monat, ohne Jahr: «Sa, 30. Mai».
 * @statt eigenem formatDate mit weekday: 'short'
 * @example
 * fmtDateWeekday('2026-05-30') // «Sa, 30. Mai»
 */
export function fmtDateWeekday(s: string | Date | number | null | undefined, opt?: FmtDateOptions): string {
  const d = toDate(s)
  if (!d) return '–'
  const tz = isDayStr(s) ? {} : tzOf(opt)
  const wd = d.toLocaleDateString('de-CH', { weekday: 'short', ...tz }).replace(/\.$/, '')
  return `${wd}, ${d.toLocaleDateString('de-CH', { day: 'numeric', month: 'long', ...tz })}`
}

/**
 * Monat + Jahr: «Mai 2026».
 * @statt eigenem formatMonth / toLocaleDateString('de-CH', { month: 'long', year: 'numeric' })
 * @example
 * fmtMonthYear('2026-05-30') // «Mai 2026»
 */
export function fmtMonthYear(s: string | Date | number | null | undefined, opt?: FmtDateOptions): string {
  const d = toDate(s)
  return d ? d.toLocaleDateString('de-CH', { month: 'long', year: 'numeric', ...(isDayStr(s) ? {} : tzOf(opt)) }) : '–'
}

/**
 * Alle Datums-/Zeit-Formatierer mit FESTER Zeitzone (statt Gerätezeit) — dünne Fabrik über die `timeZone`-Option.
 * Für Tools mit Standort-Zeit (Hofladen, Agent-Logs): einmal anlegen, überall nutzen.
 * @statt eigenem Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich' })
 * @example
 * const zh = uiDateIn('Europe/Zurich')
 * zh.fmtDateTime('2026-06-01T12:30:00Z') // '01.06.26, 14:30'
 * zh.fmtDateTimeFull('2026-11-30T13:30:00Z') // '30.11.2026, 14:30'
 */
export function uiDateIn(timeZone: string) {
  const o: FmtDateOptions = { timeZone }
  type In = string | Date | number | null | undefined
  return {
    timeZone,
    fmtDateTime: (s: string | Date) => fmtDateTime(s, o),
    fmtDateTimeShort: (s: string | Date) => fmtDateTimeShort(s, o),
    fmtDateTimeFull: (s: In) => fmtDateTimeFull(s, o),
    fmtDateTimeSeconds: (s: In) => fmtDateTimeSeconds(s, o),
    fmtDate: (s: string | Date) => fmtDate(s, o),
    fmtDateShort: (s: string | Date) => fmtDateShort(s, o),
    fmtDateLong: (s: string | Date) => fmtDateLong(s, o),
    fmtDateFull: (s: In) => fmtDateFull(s, o),
    fmtDateWeekday: (s: In) => fmtDateWeekday(s, o),
    fmtMonthYear: (s: In) => fmtMonthYear(s, o),
    fmtDayMonth: (s: string | Date) => fmtDayMonth(s, o),
    fmtDayMonthYear: (s: string | Date) => fmtDayMonthYear(s, o),
    fmtWeekdayDayMonth: (s: string | Date, long = false) => fmtWeekdayDayMonth(s, long, o),
    fmtMonthShort: (s: string | Date) => fmtMonthShort(s, o),
    fmtTime: (s: string | Date) => fmtTime(s, o),
    fmtTimeSeconds: (s: In) => fmtTimeSeconds(s, o),
  }
}
