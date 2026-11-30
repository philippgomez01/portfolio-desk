/** One number format for narratives, shared by the template and the guard. */

export const fmtChf = (value: number): string => `CHF ${Math.round(value).toLocaleString('en-US')}`

export const fmtPct = (value: number): string => `${value.toFixed(2)}%`

const LABELS: Record<string, string> = {
  CASH: 'cash',
  EQUITY: 'equities',
  BOND: 'bonds',
  FUND: 'funds',
  REAL_ESTATE: 'real estate',
  PRIVATE_EQUITY: 'private equity',
}

export const assetClassLabel = (code: string): string => LABELS[code] ?? code.toLowerCase().replace(/_/g, ' ')
