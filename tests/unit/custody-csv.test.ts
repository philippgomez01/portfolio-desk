import { describe, expect, it } from 'vitest'
import { csvField, parseCsv, parseCustodyFile } from '../../server/utils/custody/csv'

const HEADER = 'isin,instrument,currency,quantity,price,market_value'

describe('CSV parsing', () => {
  it('handles quoted fields, escaped quotes and CRLF line ends', () => {
    expect(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3')).toEqual([
      ['a', 'b, c', 'say "hi"'],
      ['1', '2', '3'],
    ])
  })

  it('quotes a field only when it has to', () => {
    expect(csvField('Plain name')).toBe('Plain name')
    expect(csvField('Fund "A", class I')).toBe('"Fund ""A"", class I"')
  })
})

describe('custody file', () => {
  it('reads clean rows, with or without an ISIN', () => {
    const { rows, errors } = parseCustodyFile(
      `${HEADER}\nZZ0000000011,Helvetia Industrials AG,CHF,18000,86.4120,1555416.00\n,Cash USD,usd,300000,1,300000\n`,
    )
    expect(errors).toEqual([])
    expect(rows).toEqual([
      { line: 2, isin: 'ZZ0000000011', instrument: 'Helvetia Industrials AG', currency: 'CHF', quantity: 18000, price: 86.412, marketValue: 1555416 },
      { line: 3, isin: null, instrument: 'Cash USD', currency: 'USD', quantity: 300000, price: 1, marketValue: 300000 },
    ])
  })

  it('accepts the columns in any order', () => {
    const { rows } = parseCustodyFile('market_value,price,quantity,currency,instrument,isin\n10,1,10,CHF,Cash CHF,\n')
    expect(rows[0]).toMatchObject({ instrument: 'Cash CHF', quantity: 10, marketValue: 10 })
  })

  it('names missing columns instead of guessing', () => {
    expect(parseCustodyFile('isin,instrument,currency\n').errors).toEqual([
      { line: 1, message: 'Missing columns: quantity, price, market_value.' },
    ])
  })

  it('reports every problem of a row with its line number and keeps the good rows', () => {
    const { rows, errors } = parseCustodyFile(
      `${HEADER}\nZZ0000000011,Helvetia Industrials AG,CHF,18000,86.4120,1555416\nBAD,,CHFX,1'000,-3,abc\n`,
    )
    expect(rows).toHaveLength(1)
    expect(errors).toHaveLength(1)
    expect(errors[0]!.line).toBe(3)
    expect(errors[0]!.message).toContain('ISIN "BAD" is not valid')
    expect(errors[0]!.message).toContain('instrument name is empty')
    expect(errors[0]!.message).toContain('currency "CHFX"')
    expect(errors[0]!.message).toContain(`quantity "1'000"`)
    expect(errors[0]!.message).toContain('price "-3"')
  })

  it('treats a file with only a header as empty', () => {
    expect(parseCustodyFile(`${HEADER}\n\n`).errors).toEqual([{ line: 0, message: 'The file contains no positions.' }])
  })

  it('refuses files above the size limit before parsing them', () => {
    const big = `${HEADER}\n` + 'x'.repeat(200_001)
    expect(parseCustodyFile(big)).toEqual({ rows: [], errors: [{ line: 0, message: 'File is larger than 200 KB.' }] })
  })
})
