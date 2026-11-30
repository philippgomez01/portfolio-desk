-- Hand-written migration: integrity rules, the append-only audit log and the
-- analytics views. Prisma manages the tables; everything analytical lives here
-- in plain SQL so that the numbers have exactly one definition.

-- ---------------------------------------------------------------------------
-- 1. Integrity rules the ORM cannot express
-- ---------------------------------------------------------------------------

ALTER TABLE client
  ADD CONSTRAINT client_code_format CHECK (code ~ '^[A-Z]{3}-[0-9]{3}$');

ALTER TABLE instrument
  ADD CONSTRAINT instrument_currency_upper CHECK (currency = upper(currency));

ALTER TABLE fx_rate
  ADD CONSTRAINT fx_rate_positive CHECK (rate_to_chf > 0),
  -- CHF is the reporting currency; its rate is 1 by definition, never a row.
  ADD CONSTRAINT fx_rate_not_chf CHECK (currency <> 'CHF');

ALTER TABLE "position"
  ADD CONSTRAINT position_quantity_nonneg CHECK (quantity >= 0),
  ADD CONSTRAINT position_price_nonneg CHECK (price >= 0),
  -- Snapshots are month-end only. Performance below relies on that.
  ADD CONSTRAINT position_as_of_month_end CHECK (
    as_of = (date_trunc('month', as_of::timestamp) + interval '1 month - 1 day')::date
  );

ALTER TABLE cash_flow
  ADD CONSTRAINT cash_flow_sign CHECK (
    (kind = 'DEPOSIT' AND amount > 0) OR (kind = 'WITHDRAWAL' AND amount < 0)
  );

-- ---------------------------------------------------------------------------
-- 2. Append-only audit log
-- ---------------------------------------------------------------------------
-- Enforced in the database, so that an application bug or a compromised
-- application credential cannot rewrite history.

CREATE FUNCTION audit_log_reject_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only (% rejected)', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_reject_change();

CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_reject_change();

-- ---------------------------------------------------------------------------
-- 3. Valuation in reporting currency
-- ---------------------------------------------------------------------------
-- Each position is converted with the latest FX rate on or before its
-- valuation date. A missing rate yields NULL (never a silent zero), and the
-- rate date is exposed so that stale rates can be detected.

CREATE VIEW v_position_chf AS
SELECT
  p.id            AS position_id,
  a.client_id,
  p.account_id,
  a.custodian_id,
  p.instrument_id,
  i.asset_class,
  i.currency,
  p.as_of,
  p.quantity,
  p.price,
  p.market_value  AS market_value_local,
  CASE WHEN i.currency = 'CHF' THEN 1 ELSE fx.rate_to_chf END AS rate_to_chf,
  CASE WHEN i.currency = 'CHF' THEN p.as_of ELSE fx.as_of END AS fx_as_of,
  ROUND(
    p.market_value * CASE WHEN i.currency = 'CHF' THEN 1 ELSE fx.rate_to_chf END,
    2
  )               AS market_value_chf
FROM "position" p
JOIN account a    ON a.id = p.account_id
JOIN instrument i ON i.id = p.instrument_id
LEFT JOIN LATERAL (
  SELECT r.rate_to_chf, r.as_of
  FROM fx_rate r
  WHERE r.currency = i.currency
    AND r.as_of <= p.as_of
  ORDER BY r.as_of DESC
  LIMIT 1
) fx ON true;

-- External cash flows in CHF, bucketed to the month-end they belong to.
CREATE VIEW v_cash_flow_chf AS
SELECT
  a.client_id,
  f.account_id,
  f.value_date,
  (date_trunc('month', f.value_date::timestamp) + interval '1 month - 1 day')::date AS period_end,
  f.currency,
  f.amount AS amount_local,
  ROUND(
    f.amount * CASE WHEN f.currency = 'CHF' THEN 1 ELSE fx.rate_to_chf END,
    2
  )        AS amount_chf
FROM cash_flow f
JOIN account a ON a.id = f.account_id
LEFT JOIN LATERAL (
  SELECT r.rate_to_chf
  FROM fx_rate r
  WHERE r.currency = f.currency
    AND r.as_of <= f.value_date
  ORDER BY r.as_of DESC
  LIMIT 1
) fx ON true;

-- ---------------------------------------------------------------------------
-- 4. Net asset value and performance
-- ---------------------------------------------------------------------------

CREATE VIEW v_client_nav AS
SELECT
  client_id,
  as_of,
  SUM(market_value_chf)                               AS nav_chf,
  COUNT(*)                                            AS position_count,
  -- Positions that could not be valued. NAV is understated when this is > 0.
  COUNT(*) FILTER (WHERE market_value_chf IS NULL)    AS unvalued_count
FROM v_position_chf
GROUP BY client_id, as_of;

-- Monthly return by the Modified Dietz method with mid-period flow weighting:
--
--   r = (NAV_end - NAV_start - F) / (NAV_start + 0.5 * F)
--
-- where F is the net external flow of the month. Period returns are then
-- chain-linked geometrically, written as exp(sum(ln(1 + r))) so that it can be
-- expressed as a window aggregate.
CREATE VIEW v_client_performance AS
WITH flows AS (
  SELECT client_id, period_end, SUM(amount_chf) AS net_flow_chf
  FROM v_cash_flow_chf
  GROUP BY client_id, period_end
),
series AS (
  SELECT
    n.client_id,
    n.as_of,
    n.nav_chf,
    n.unvalued_count,
    COALESCE(f.net_flow_chf, 0) AS net_flow_chf,
    LAG(n.nav_chf) OVER (PARTITION BY n.client_id ORDER BY n.as_of) AS prev_nav_chf
  FROM v_client_nav n
  LEFT JOIN flows f ON f.client_id = n.client_id AND f.period_end = n.as_of
),
returns AS (
  SELECT
    s.*,
    CASE
      WHEN s.prev_nav_chf IS NULL THEN NULL
      WHEN s.prev_nav_chf + 0.5 * s.net_flow_chf <= 0 THEN NULL
      ELSE (s.nav_chf - s.prev_nav_chf - s.net_flow_chf)
           / (s.prev_nav_chf + 0.5 * s.net_flow_chf)
    END AS period_return
  FROM series s
)
SELECT
  r.client_id,
  r.as_of,
  r.nav_chf,
  r.prev_nav_chf,
  r.net_flow_chf,
  r.unvalued_count,
  ROUND(r.period_return, 6) AS period_return,
  ROUND(
    EXP(SUM(CASE WHEN r.period_return > -1 THEN LN(1 + r.period_return) END)
        OVER (PARTITION BY r.client_id, date_trunc('year', r.as_of::timestamp)
              ORDER BY r.as_of)) - 1,
    6
  ) AS ytd_return,
  ROUND(
    EXP(SUM(CASE WHEN r.period_return > -1 THEN LN(1 + r.period_return) END)
        OVER (PARTITION BY r.client_id ORDER BY r.as_of)) - 1,
    6
  ) AS cumulative_return
FROM returns r;

-- ---------------------------------------------------------------------------
-- 5. Allocation
-- ---------------------------------------------------------------------------
-- One pass over the positions produces all three breakdowns via GROUPING SETS.
-- Weights are relative to the valued part of the portfolio.

CREATE VIEW v_allocation AS
WITH grouped AS (
  SELECT
    p.client_id,
    p.as_of,
    CASE
      WHEN GROUPING(p.asset_class) = 0 THEN 'asset_class'
      WHEN GROUPING(p.currency)    = 0 THEN 'currency'
      ELSE 'custodian'
    END                                                  AS dimension,
    COALESCE(p.asset_class::text, p.currency::text, c.name) AS bucket,
    SUM(p.market_value_chf)                              AS value_chf
  FROM v_position_chf p
  JOIN custodian c ON c.id = p.custodian_id
  WHERE p.market_value_chf IS NOT NULL
  GROUP BY p.client_id, p.as_of,
           GROUPING SETS ((p.asset_class), (p.currency), (c.name))
)
SELECT
  g.client_id,
  g.as_of,
  g.dimension,
  g.bucket,
  g.value_chf,
  ROUND(
    g.value_chf / NULLIF(SUM(g.value_chf) OVER (PARTITION BY g.client_id, g.as_of, g.dimension), 0),
    6
  ) AS weight
FROM grouped g;

-- ---------------------------------------------------------------------------
-- 6. Data-quality checks
-- ---------------------------------------------------------------------------
-- Every check is a SELECT with the same shape, so adding a check means adding
-- one UNION ALL branch. Nothing is "fixed" automatically: the desk decides.

CREATE VIEW v_data_quality_issue AS
WITH snapshots AS (
  SELECT
    client_id,
    as_of,
    LEAD(as_of) OVER (PARTITION BY client_id ORDER BY as_of) AS next_as_of
  FROM (SELECT DISTINCT client_id, as_of FROM v_position_chf) d
),
priced AS (
  SELECT
    p.*,
    LAG(p.price) OVER (PARTITION BY p.account_id, p.instrument_id ORDER BY p.as_of) AS prev_price
  FROM v_position_chf p
)
-- No FX rate at all: the position is missing from NAV.
SELECT
  p.client_id, p.as_of, 'MISSING_FX_RATE' AS check_code, 'ERROR' AS severity,
  p.account_id, p.instrument_id,
  format('No %s/CHF rate on or before %s; position is excluded from NAV.', p.currency, p.as_of) AS detail
FROM priced p
WHERE p.rate_to_chf IS NULL

UNION ALL
-- Rate exists but is older than the valuation date by more than five days.
SELECT
  p.client_id, p.as_of, 'STALE_FX_RATE', 'WARNING',
  p.account_id, p.instrument_id,
  format('%s/CHF rate dated %s used for valuation date %s.', p.currency, p.fx_as_of, p.as_of)
FROM priced p
WHERE p.fx_as_of < p.as_of - 5

UNION ALL
-- Custodian-reported value disagrees with quantity x price by more than 0.5%.
SELECT
  p.client_id, p.as_of, 'VALUE_MISMATCH', 'ERROR',
  p.account_id, p.instrument_id,
  format('Reported value %s differs from quantity x price %s.',
         p.market_value_local, ROUND(p.quantity * p.price, 2))
FROM priced p
WHERE p.market_value_local <> 0
  AND ABS(p.quantity * p.price - p.market_value_local) > 0.005 * ABS(p.market_value_local)

UNION ALL
-- Listed instrument whose price did not move since the previous snapshot.
SELECT
  p.client_id, p.as_of, 'PRICE_UNCHANGED', 'INFO',
  p.account_id, p.instrument_id,
  format('Price %s identical to previous snapshot; check the price feed.', p.price)
FROM priced p
WHERE p.asset_class IN ('EQUITY', 'BOND', 'FUND')
  AND p.prev_price IS NOT NULL
  AND p.prev_price = p.price

UNION ALL
-- Held at one snapshot, absent at the next: sold, or a custody feed gap?
SELECT
  p.client_id, s.next_as_of, 'POSITION_DISAPPEARED', 'WARNING',
  p.account_id, p.instrument_id,
  format('Held on %s but absent on %s; confirm the sale or re-request the custody file.',
         p.as_of, s.next_as_of)
FROM priced p
JOIN snapshots s ON s.client_id = p.client_id AND s.as_of = p.as_of
WHERE s.next_as_of IS NOT NULL
  AND p.quantity > 0
  AND NOT EXISTS (
    SELECT 1
    FROM "position" q
    WHERE q.account_id = p.account_id
      AND q.instrument_id = p.instrument_id
      AND q.as_of = s.next_as_of
  );
