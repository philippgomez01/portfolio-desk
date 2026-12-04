const LOCALE = 'en-CH'

const ASSET_CLASS: Record<string, string> = {
  CASH: 'Cash',
  EQUITY: 'Equities',
  BOND: 'Bonds',
  FUND: 'Funds',
  REAL_ESTATE: 'Real estate',
  PRIVATE_EQUITY: 'Private equity',
}

export function useFormat() {
  const chf = (value: number | null | undefined) =>
    value === null || value === undefined ? '–' : `CHF ${Math.round(value).toLocaleString(LOCALE)}`

  /** Compact money for axis labels: CHF 17.9m */
  const chfShort = (value: number) =>
    Math.abs(value) >= 1e6 ? `CHF ${(value / 1e6).toFixed(1)}m` : `CHF ${Math.round(value / 1e3)}k`

  const num = (value: number | null | undefined, digits = 2) =>
    value === null || value === undefined
      ? '–'
      : value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits })

  /** Fraction to signed percent: 0.0139 -> +1.39% */
  const pct = (fraction: number | null | undefined, signed = true) => {
    if (fraction === null || fraction === undefined) return '–'
    const value = (fraction * 100).toFixed(2)
    return `${signed && fraction > 0 ? '+' : ''}${value}%`
  }

  const assetClass = (code: string) => ASSET_CLASS[code] ?? code

  const dateTime = (iso: string) =>
    new Date(iso).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' })

  const severityTone = (severity: string): 'error' | 'warning' | 'neutral' =>
    severity === 'ERROR' ? 'error' : severity === 'WARNING' ? 'warning' : 'neutral'

  const checkLabel = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ')

  return { chf, chfShort, num, pct, assetClass, dateTime, severityTone, checkLabel }
}
