// Gemeinsame Validierung/Normalisierung für Formular-Gruppen (Kontakt, Adresse, Bank).
// Reine Funktionen, kein Vue. Test: tests/ui-form-groups.test.mjs

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * E-Mail-Adresse gültig? Bewusst streng: `name@domain.tld` mit Domain-Endung ab 2 Zeichen («a@b.c» und «a@localhost» sind ungültig), keine Leerzeichen; umgebende Leerzeichen werden ignoriert. `null` → false.
 * @statt eigenem E-Mail-Regex
 * @example isEmail('anna@firma.ch') // true  ·  isEmail('anna@firma') // false
 */
export function isEmail(v: string | null | undefined): boolean {
  return EMAIL_RE.test((v ?? '').trim())
}

/** Telefonnummer vereinheitlichen: «0041»→«+41», nur Ziffern und führendes «+». Leer bleibt leer. */
export function normalizePhone(v: string | null | undefined): string {
  let s = (v ?? '').trim()
  if (!s) return ''
  s = s.replace(/[^\d+]/g, '')
  if (s.startsWith('00')) s = '+' + s.slice(2)
  s = s.replace(/(?!^)\+/g, '')
  return s
}

/** Plausible Telefonnummer (7–15 Ziffern, wie E.164). */
export function isPhone(v: string | null | undefined): boolean {
  const d = normalizePhone(v).replace(/\D/g, '')
  return d.length >= 7 && d.length <= 15
}

/** Domain oder URL (mit/ohne Protokoll). */
export function isUrlOrDomain(v: string | null | undefined): boolean {
  const s = (v ?? '').trim()
  if (!s || /\s/.test(s)) return false
  return /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([/?#].*)?$/i.test(s)
}

export function ibanClean(v: string | null | undefined): string {
  return (v ?? '').replace(/[\s.-]/g, '').toUpperCase()
}

/** IBAN in 4er-Gruppen («CH93 0076 2011 6238 5295 7»). */
export function formatIban(v: string | null | undefined): string {
  return ibanClean(v).replace(/(.{4})/g, '$1 ').trim()
}

/** IBAN-Prüfsumme (ISO 13616, mod 97). Land/Länge werden nur grob geprüft (15–34 Zeichen). */
export function isIban(v: string | null | undefined): boolean {
  const s = ibanClean(v)
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s)) return false
  const moved = s.slice(4) + s.slice(0, 4)
  let rem = 0
  for (const ch of moved) {
    const n = ch >= 'A' && ch <= 'Z' ? String(ch.charCodeAt(0) - 55) : ch
    for (const d of n) rem = (rem * 10 + Number(d)) % 97
  }
  return rem === 1
}

/** Schweizer/Liechtensteiner IBAN (21 Zeichen) mit gültiger Prüfsumme. */
export function isSwissIban(v: string | null | undefined): boolean {
  const s = ibanClean(v)
  return /^(CH|LI)/.test(s) && s.length === 21 && isIban(s)
}

/** Schweizer UID «CHE-123.456.789» (Prüfziffer mod 11). Akzeptiert auch «CHE123456789» und Zusatz MWST/TVA/IVA. */
export function isSwissUid(v: string | null | undefined): boolean {
  const s = (v ?? '').toUpperCase().replace(/(MWST|TVA|IVA)$/, '').replace(/[^A-Z0-9]/g, '')
  const m = /^CHE(\d{9})$/.exec(s)
  if (!m) return false
  const d = m[1]!.split('').map(Number)
  const w = [5, 4, 3, 2, 7, 6, 5, 4]
  const sum = w.reduce((a, x, i) => a + x * d[i]!, 0)
  let check = 11 - (sum % 11)
  if (check === 11) check = 0
  if (check === 10) return false
  return check === d[8]
}

export function formatSwissUid(v: string | null | undefined): string {
  const s = (v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  const m = /^CHE(\d{3})(\d{3})(\d{3})/.exec(s)
  return m ? `CHE-${m[1]}.${m[2]}.${m[3]}` : (v ?? '').trim()
}

/** PLZ-Plausibilität: CH/LI 4 Ziffern, DE/FR/IT/ES 5, AT 4; unbekanntes Land: 3–10 Zeichen. */
export function isZip(zip: string | null | undefined, country = 'CH'): boolean {
  const z = (zip ?? '').trim()
  if (!z) return false
  const len: Record<string, number> = { CH: 4, LI: 4, AT: 4, DE: 5, FR: 5, IT: 5, ES: 5 }
  const n = len[country.toUpperCase()]
  return n ? new RegExp(`^\\d{${n}}$`).test(z) : /^[A-Za-z0-9 -]{3,10}$/.test(z)
}
