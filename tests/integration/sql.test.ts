/**
 * Tests for the SQL itself: the views and the database-level rules.
 *
 * They run against a real Postgres (TEST_DATABASE_URL) because the logic under
 * test is SQL. Each run rebuilds the schema from the migration files, so the
 * migrations are exercised too. Without TEST_DATABASE_URL the suite is skipped.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadDotEnv } from '../../server/utils/env'

loadDotEnv()
const url = process.env.TEST_DATABASE_URL

describe.skipIf(!url)('SQL views and rules', () => {
  let db: pg.Client

  const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> =>
    (await db.query(sql, params)).rows as T[]

  beforeAll(async () => {
    const name = new URL(url!).pathname.slice(1)
    if (!name.endsWith('_test')) throw new Error(`Refusing to reset database "${name}": name must end in _test`)

    db = new pg.Client({ connectionString: url })
    await db.connect()
    await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')

    const dir = join(process.cwd(), 'prisma', 'migrations')
    const migrations = readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
    for (const migration of migrations) {
      await db.query(readFileSync(join(dir, migration, 'migration.sql'), 'utf8'))
    }

    // One client, one account, three month-ends.
    //
    //              cash CHF   equity USD (10 units)   USD/CHF   yen stock
    //   Jan 31     1,000      price 100 = 1,000 USD   0.80      5,000 JPY, no rate
    //   Feb 28     1,500      price 110 = 1,100 USD   0.90      (gone)
    //   Mar 31     1,500      price 110 = 1,100 USD   (none)
    //
    //   Deposit of CHF 500 on Feb 10.
    await db.query(`
      INSERT INTO client (id, code, name) VALUES ('c1', 'TST-001', 'Test Family');
      INSERT INTO custodian (id, name, country) VALUES ('b1', 'Test Bank', 'CH');
      INSERT INTO account (id, client_id, custodian_id, label) VALUES ('a1', 'c1', 'b1', 'Main');
      INSERT INTO instrument (id, isin, name, asset_class, currency) VALUES
        ('cash', NULL, 'Cash CHF', 'CASH', 'CHF'),
        ('eq',   NULL, 'US Stock', 'EQUITY', 'USD'),
        ('jp',   NULL, 'JP Stock', 'EQUITY', 'JPY');
      INSERT INTO fx_rate (currency, as_of, rate_to_chf) VALUES
        ('USD', '2026-01-31', 0.80),
        ('USD', '2026-02-28', 0.90);
      INSERT INTO "position" (id, account_id, instrument_id, as_of, quantity, price, market_value) VALUES
        ('p1', 'a1', 'cash', '2026-01-31', 1000, 1,   1000),
        ('p2', 'a1', 'eq',   '2026-01-31', 10,   100, 1000),
        ('p3', 'a1', 'jp',   '2026-01-31', 5,    1000, 5000),
        ('p4', 'a1', 'cash', '2026-02-28', 1500, 1,   1500),
        ('p5', 'a1', 'eq',   '2026-02-28', 10,   110, 1100),
        ('p6', 'a1', 'cash', '2026-03-31', 1500, 1,   1500),
        ('p7', 'a1', 'eq',   '2026-03-31', 10,   110, 1100);
      INSERT INTO cash_flow (id, account_id, value_date, currency, amount, kind) VALUES
        ('f1', 'a1', '2026-02-10', 'CHF', 500, 'DEPOSIT');
    `)
  })

  afterAll(async () => {
    await db?.end()
  })

  describe('valuation', () => {
    it('converts with the latest rate on or before the valuation date', async () => {
      const result = await rows(
        `SELECT as_of::text, market_value_chf::float8 AS chf FROM v_position_chf WHERE instrument_id = 'eq' ORDER BY as_of`,
      )
      expect(result).toEqual([
        { as_of: '2026-01-31', chf: 800 },
        { as_of: '2026-02-28', chf: 990 },
        { as_of: '2026-03-31', chf: 990 }, // no March rate: February's is carried forward
      ])
    })

    it('values CHF at par without needing a rate row', async () => {
      const [row] = await rows(`SELECT rate_to_chf::float8 AS rate FROM v_position_chf WHERE position_id = 'p1'`)
      expect(row!.rate).toBe(1)
    })

    it('leaves a position without any rate unvalued instead of counting it as zero', async () => {
      const [position] = await rows(`SELECT market_value_chf FROM v_position_chf WHERE position_id = 'p3'`)
      expect(position!.market_value_chf).toBeNull()
      const [nav] = await rows(
        `SELECT nav_chf::float8 AS nav, unvalued_count::int AS unvalued FROM v_client_nav WHERE as_of = '2026-01-31'`,
      )
      expect(nav).toEqual({ nav: 1800, unvalued: 1 })
    })
  })

  describe('performance', () => {
    it('computes the Modified Dietz return, so a deposit is not counted as a gain', async () => {
      const result = await rows(`
        SELECT as_of::text, nav_chf::float8 AS nav, net_flow_chf::float8 AS flow,
               period_return::float8 AS r, ytd_return::float8 AS ytd, cumulative_return::float8 AS cum
        FROM v_client_performance ORDER BY as_of`)

      // Feb: (2490 - 1800 - 500) / (1800 + 0.5 * 500) = 190 / 2050
      expect(result).toEqual([
        { as_of: '2026-01-31', nav: 1800, flow: 0, r: null, ytd: null, cum: null },
        { as_of: '2026-02-28', nav: 2490, flow: 500, r: 0.092683, ytd: 0.092683, cum: 0.092683 },
        { as_of: '2026-03-31', nav: 2490, flow: 0, r: 0, ytd: 0.092683, cum: 0.092683 },
      ])
    })
  })

  describe('allocation', () => {
    it('produces weights that sum to one in every dimension', async () => {
      const result = await rows<{ dimension: string; total: number }>(`
        SELECT dimension, ROUND(SUM(weight), 4)::float8 AS total
        FROM v_allocation WHERE as_of = '2026-02-28' GROUP BY dimension ORDER BY dimension`)
      expect(result).toEqual([
        { dimension: 'asset_class', total: 1 },
        { dimension: 'currency', total: 1 },
        { dimension: 'custodian', total: 1 },
      ])
    })

    it('splits by currency in CHF terms', async () => {
      const result = await rows(`
        SELECT bucket::text, value_chf::float8 AS chf FROM v_allocation
        WHERE as_of = '2026-02-28' AND dimension = 'currency' ORDER BY bucket`)
      expect(result).toEqual([
        { bucket: 'CHF', chf: 1500 },
        { bucket: 'USD', chf: 990 },
      ])
    })
  })

  describe('data-quality checks', () => {
    const found = (code: string) =>
      rows<{ as_of: string; instrument_id: string }>(
        `SELECT as_of::text, instrument_id FROM v_data_quality_issue WHERE check_code = $1 ORDER BY as_of`,
        [code],
      )

    it('flags a position with no FX rate', async () => {
      expect(await found('MISSING_FX_RATE')).toEqual([{ as_of: '2026-01-31', instrument_id: 'jp' }])
    })

    it('flags a valuation that uses an old FX rate', async () => {
      expect(await found('STALE_FX_RATE')).toEqual([{ as_of: '2026-03-31', instrument_id: 'eq' }])
    })

    it('flags a listed price that did not move', async () => {
      expect(await found('PRICE_UNCHANGED')).toEqual([{ as_of: '2026-03-31', instrument_id: 'eq' }])
    })

    it('flags a position that vanished between snapshots, on the date it went missing', async () => {
      expect(await found('POSITION_DISAPPEARED')).toEqual([{ as_of: '2026-02-28', instrument_id: 'jp' }])
    })

    it('flags a reported value that disagrees with quantity x price', async () => {
      await db.query(`UPDATE "position" SET market_value = 1050 WHERE id = 'p7'`)
      expect(await found('VALUE_MISMATCH')).toEqual([{ as_of: '2026-03-31', instrument_id: 'eq' }])
      await db.query(`UPDATE "position" SET market_value = 1100 WHERE id = 'p7'`)
    })
  })

  describe('database-level rules', () => {
    it('keeps the audit log append-only', async () => {
      await db.query(`INSERT INTO audit_log (action) VALUES ('test.entry')`)
      await expect(db.query(`UPDATE audit_log SET action = 'tampered'`)).rejects.toThrow(/append-only/)
      await expect(db.query(`DELETE FROM audit_log`)).rejects.toThrow(/append-only/)
      await expect(db.query(`TRUNCATE audit_log`)).rejects.toThrow(/append-only/)
      const [row] = await rows(`SELECT action FROM audit_log`)
      expect(row!.action).toBe('test.entry')
    })

    it('rejects a snapshot that is not on a month-end', async () => {
      await expect(
        db.query(`INSERT INTO "position" (id, account_id, instrument_id, as_of, quantity, price, market_value)
                  VALUES ('bad', 'a1', 'cash', '2026-04-15', 1, 1, 1)`),
      ).rejects.toThrow(/position_as_of_month_end/)
    })

    it('rejects a duplicate snapshot row', async () => {
      await expect(
        db.query(`INSERT INTO "position" (id, account_id, instrument_id, as_of, quantity, price, market_value)
                  VALUES ('dup', 'a1', 'cash', '2026-03-31', 1, 1, 1)`),
      ).rejects.toThrow(/unique/i)
    })

    it('rejects a non-positive FX rate and a rate for the reporting currency', async () => {
      await expect(db.query(`INSERT INTO fx_rate VALUES ('EUR', '2026-01-31', 0)`)).rejects.toThrow(/fx_rate_positive/)
      await expect(db.query(`INSERT INTO fx_rate VALUES ('CHF', '2026-01-31', 1)`)).rejects.toThrow(/fx_rate_not_chf/)
    })

    it('rejects a cash flow whose sign contradicts its kind', async () => {
      await expect(
        db.query(`INSERT INTO cash_flow (id, account_id, value_date, currency, amount, kind)
                  VALUES ('f2', 'a1', '2026-03-01', 'CHF', 100, 'WITHDRAWAL')`),
      ).rejects.toThrow(/cash_flow_sign/)
    })

    it('rejects a malformed client code', async () => {
      await expect(db.query(`INSERT INTO client (id, code, name) VALUES ('c2', 'family one', 'X')`)).rejects.toThrow(
        /client_code_format/,
      )
    })
  })
})
