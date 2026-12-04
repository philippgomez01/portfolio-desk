/**
 * Custody file format: one CSV per account and month-end, as a bank would
 * deliver it. The format follows the position fields of a custody statement
 * (identifier, currency, quantity, price, reported value), so a loader for a
 * real feed (for example the OpenWealth custody API) maps onto the same rows.
 *
 *   isin,instrument,currency,quantity,price,market_value
 *   ZZ0000000011,Helvetia Industrials AG,CHF,18000,86.4120,1555416.00
 *
 * Parsing is pure and strict: a row that is not clean is reported with its
 * line number and nothing is guessed. Matching rows to instruments happens in
 * the loader, against the database.
 */

export const CUSTODY_COLUMNS = ['isin', 'instrument', 'currency', 'quantity', 'price', 'market_value'] as const

export interface CustodyRow {
  line: number
  isin: string | null
  instrument: string
  currency: string
  quantity: number
  price: number
  marketValue: number
}

export interface RowError {
  /** 1-based line in the file; 0 for problems with the file as a whole. */
  line: number
  message: string
}

export const MAX_FILE_BYTES = 200_000
export const MAX_ROWS = 500

/** RFC 4180: comma separated, fields may be quoted, "" is a literal quote. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        quoted = false
      } else {
        field += ch
      }
    } else if (ch === '"' && field === '') {
      quoted = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

const DECIMAL = /^\d+(\.\d+)?$/
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/
const CURRENCY = /^[A-Z]{3}$/

export function parseCustodyFile(text: string): { rows: CustodyRow[]; errors: RowError[] } {
  const errors: RowError[] = []
  if (text.length > MAX_FILE_BYTES) return { rows: [], errors: [{ line: 0, message: 'File is larger than 200 KB.' }] }

  const table = parseCsv(text.replace(/^﻿/, ''))
  const header = (table[0] ?? []).map((h) => h.trim().toLowerCase())
  const missing = CUSTODY_COLUMNS.filter((c) => !header.includes(c))
  if (missing.length) {
    return { rows: [], errors: [{ line: 1, message: `Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}.` }] }
  }
  const col = Object.fromEntries(CUSTODY_COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<
    (typeof CUSTODY_COLUMNS)[number],
    number
  >

  const rows: CustodyRow[] = []
  table.slice(1).forEach((cells, index) => {
    const line = index + 2
    if (cells.every((c) => c.trim() === '')) return
    if (rows.length >= MAX_ROWS) {
      if (rows.length === MAX_ROWS) errors.push({ line, message: `More than ${MAX_ROWS} rows.` })
      return
    }
    const get = (name: (typeof CUSTODY_COLUMNS)[number]) => (cells[col[name]] ?? '').trim()
    const problems: string[] = []

    const isin = get('isin').toUpperCase()
    if (isin && !ISIN.test(isin)) problems.push(`ISIN "${isin}" is not valid`)
    const instrument = get('instrument')
    if (!instrument) problems.push('instrument name is empty')
    if (instrument.length > 200) problems.push('instrument name is longer than 200 characters')
    const currency = get('currency').toUpperCase()
    if (!CURRENCY.test(currency)) problems.push(`currency "${currency}" is not a three-letter code`)

    const number = (name: 'quantity' | 'price' | 'market_value') => {
      const raw = get(name)
      if (!DECIMAL.test(raw)) {
        problems.push(`${name.replace('_', ' ')} "${raw}" is not a plain non-negative number`)
        return 0
      }
      return Number(raw)
    }
    const quantity = number('quantity')
    const price = number('price')
    const marketValue = number('market_value')

    if (problems.length) {
      errors.push({ line, message: problems.join('; ') + '.' })
      return
    }
    rows.push({ line, isin: isin || null, instrument, currency, quantity, price, marketValue })
  })

  if (!rows.length && !errors.length) errors.push({ line: 0, message: 'The file contains no positions.' })
  return { rows, errors }
}

/** Quote a CSV field when it needs it. */
export const csvField = (value: string): string => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
