-- Hand-written migration: rules and analytics for custody imports, risk
-- against a benchmark, stress scenarios and the four-eyes report review.
-- Same principle as before: every figure is defined here, once, in SQL.

-- ---------------------------------------------------------------------------
-- 1. Integrity rules
-- ---------------------------------------------------------------------------

ALTER TABLE benchmark
  ADD CONSTRAINT benchmark_code_format CHECK (code ~ '^[A-Z0-9_]{2,16}$');

ALTER TABLE benchmark_level
  ADD CONSTRAINT benchmark_level_positive CHECK (level > 0),
  ADD CONSTRAINT benchmark_level_month_end CHECK (
    as_of = (date_trunc('month', as_of::timestamp) + interval '1 month - 1 day')::date
  );

ALTER TABLE import_batch
  ADD CONSTRAINT import_batch_month_end CHECK (
    as_of = (date_trunc('month', as_of::timestamp) + interval '1 month - 1 day')::date
  ),
  ADD CONSTRAINT import_batch_sha256 CHECK (file_sha256 ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT import_batch_counts CHECK (row_count >= 0 AND replaced_count >= 0);

ALTER TABLE scenario_shock
  -- A price or rate can fall by less than 100% and is capped at doubling.
  ADD CONSTRAINT scenario_shock_range CHECK (shock > -1 AND shock <= 1),
  ADD CONSTRAINT scenario_shock_key_upper CHECK (key = upper(key));

-- ---------------------------------------------------------------------------
-- 2. Four-eyes review of reports
-- ---------------------------------------------------------------------------
-- The rules live in the database so that no code path (and no bug in one)
-- can approve a report its author wrote, approve a report that failed the
-- number check, or change a report after the decision.

ALTER TABLE report
  ADD CONSTRAINT report_review_consistent CHECK (
    (status = 'DRAFT') = (reviewed_by_id IS NULL AND reviewed_at IS NULL)
  ),
  ADD CONSTRAINT report_four_eyes CHECK (reviewed_by_id IS NULL OR reviewed_by_id <> created_by_id),
  ADD CONSTRAINT report_approve_verified CHECK (status <> 'APPROVED' OR guard_passed),
  ADD CONSTRAINT report_reject_reason CHECK (
    status <> 'REJECTED' OR length(btrim(coalesce(review_note, ''))) > 0
  );

CREATE FUNCTION report_enforce_review() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'DRAFT' THEN
      RAISE EXCEPTION 'a reviewed report cannot be deleted'
        USING ERRCODE = 'insufficient_privilege';
    END IF;
    RETURN OLD;
  END IF;

  -- The content is fixed at creation. A new wording is a new report.
  IF (NEW.client_id, NEW.period, NEW.facts, NEW.narrative, NEW.generator,
      NEW.guard_passed, NEW.guard_notes, NEW.created_by_id, NEW.created_at)
     IS DISTINCT FROM
     (OLD.client_id, OLD.period, OLD.facts, OLD.narrative, OLD.generator,
      OLD.guard_passed, OLD.guard_notes, OLD.created_by_id, OLD.created_at) THEN
    RAISE EXCEPTION 'report content cannot be changed'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- A decision is final.
  IF OLD.status <> 'DRAFT' THEN
    RAISE EXCEPTION 'report % is already %', OLD.id, OLD.status
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER report_review_rules
  BEFORE UPDATE OR DELETE ON report
  FOR EACH ROW EXECUTE FUNCTION report_enforce_review();

-- ---------------------------------------------------------------------------
-- 3. Snapshot completeness
-- ---------------------------------------------------------------------------
-- A month-end is complete when every account of the client has a custody
-- file for it. Until then NAV and returns for that date are understated.

CREATE VIEW v_snapshot_completeness AS
SELECT
  d.client_id,
  d.as_of,
  (SELECT COUNT(*) FROM account a WHERE a.client_id = d.client_id)        AS accounts_total,
  COUNT(DISTINCT p.account_id)                                              AS accounts_reported
FROM (SELECT DISTINCT a.client_id, p.as_of
      FROM "position" p JOIN account a ON a.id = p.account_id) d
JOIN account a    ON a.client_id = d.client_id
LEFT JOIN "position" p ON p.account_id = a.id AND p.as_of = d.as_of
GROUP BY d.client_id, d.as_of;

-- ---------------------------------------------------------------------------
-- 4. Risk against a benchmark
-- ---------------------------------------------------------------------------

CREATE VIEW v_benchmark_return AS
SELECT
  benchmark_id,
  as_of,
  level,
  level / LAG(level) OVER (PARTITION BY benchmark_id ORDER BY as_of) - 1 AS period_return
FROM benchmark_level;

-- Month by month: portfolio and benchmark return, both chain-linked from the
-- first month of the portfolio's history, and the drawdown from the running
-- peak of the portfolio's wealth index.
CREATE VIEW v_client_risk_series AS
WITH base AS (
  SELECT
    p.client_id,
    p.as_of,
    p.period_return,
    -- Aligned to the portfolio: no benchmark return before the first portfolio return.
    CASE WHEN p.period_return IS NULL THEN NULL ELSE b.period_return END AS benchmark_return
  FROM v_client_performance p
  JOIN client c ON c.id = p.client_id
  LEFT JOIN v_benchmark_return b ON b.benchmark_id = c.benchmark_id AND b.as_of = p.as_of
),
wealth AS (
  SELECT
    base.*,
    EXP(SUM(LN(1 + CASE WHEN period_return > -1 THEN period_return ELSE 0 END)) OVER w)       AS wealth,
    EXP(SUM(LN(1 + CASE WHEN benchmark_return > -1 THEN benchmark_return ELSE 0 END)) OVER w) AS benchmark_wealth
  FROM base
  WINDOW w AS (PARTITION BY client_id ORDER BY as_of)
)
SELECT
  client_id,
  as_of,
  ROUND(period_return, 6)                                       AS period_return,
  ROUND(benchmark_return, 6)                                    AS benchmark_return,
  ROUND(period_return - benchmark_return, 6)                    AS active_return,
  ROUND(wealth - 1, 6)                                          AS cumulative_return,
  ROUND(benchmark_wealth - 1, 6)                                AS benchmark_cumulative_return,
  ROUND(wealth / MAX(wealth) OVER (PARTITION BY client_id ORDER BY as_of) - 1, 6) AS drawdown
FROM wealth;

-- One row per client over its whole monthly history. Volatility and tracking
-- error are annualised from monthly figures (x sqrt(12)); beta and
-- correlation use the regression aggregates built into PostgreSQL.
CREATE VIEW v_client_risk AS
SELECT
  s.client_id,
  MAX(s.as_of)                                                         AS as_of,
  COUNT(s.period_return)                                               AS months,
  ROUND((EXP(SUM(LN(1 + s.period_return)) FILTER (WHERE s.period_return > -1)) - 1)::numeric, 6)
                                                                       AS total_return,
  ROUND((EXP(SUM(LN(1 + s.benchmark_return)) FILTER (WHERE s.benchmark_return > -1)) - 1)::numeric, 6)
                                                                       AS benchmark_total_return,
  ROUND((STDDEV_SAMP(s.period_return) * SQRT(12))::numeric, 6)         AS volatility,
  ROUND((STDDEV_SAMP(s.benchmark_return) * SQRT(12))::numeric, 6)      AS benchmark_volatility,
  ROUND((STDDEV_SAMP(s.active_return) * SQRT(12))::numeric, 6)         AS tracking_error,
  ROUND((AVG(s.active_return) * 12
         / NULLIF(STDDEV_SAMP(s.active_return) * SQRT(12), 0))::numeric, 4) AS information_ratio,
  ROUND(REGR_SLOPE(s.period_return, s.benchmark_return)::numeric, 4)   AS beta,
  ROUND(CORR(s.period_return, s.benchmark_return)::numeric, 4)         AS correlation,
  MIN(s.drawdown)                                                      AS max_drawdown,
  MIN(s.period_return)                                                 AS worst_month,
  MAX(s.period_return)                                                 AS best_month
FROM v_client_risk_series s
GROUP BY s.client_id;

-- Contribution to return by asset class. Each class's gain, net of the
-- external flows it received, over the same Modified Dietz denominator as the
-- portfolio return. The contributions of a month therefore add up exactly to
-- the portfolio's monthly return. External flows land in cash.
CREATE VIEW v_return_contribution AS
WITH cls AS (
  SELECT client_id, as_of, asset_class, SUM(market_value_chf) AS value_chf
  FROM v_position_chf
  WHERE market_value_chf IS NOT NULL
  GROUP BY client_id, as_of, asset_class
),
cls_flow AS (
  SELECT client_id, period_end AS as_of, 'CASH'::asset_class AS asset_class, SUM(amount_chf) AS flow_chf
  FROM v_cash_flow_chf
  GROUP BY client_id, period_end
),
periods AS (
  SELECT
    client_id,
    as_of,
    prev_nav_chf,
    net_flow_chf,
    LAG(as_of) OVER (PARTITION BY client_id ORDER BY as_of) AS prev_as_of
  FROM v_client_performance
),
keys AS (
  SELECT DISTINCT p.client_id, p.as_of, p.prev_as_of, p.prev_nav_chf, p.net_flow_chf, c.asset_class
  FROM periods p
  JOIN cls c ON c.client_id = p.client_id AND c.as_of IN (p.as_of, p.prev_as_of)
  WHERE p.prev_as_of IS NOT NULL
)
SELECT
  k.client_id,
  k.as_of,
  k.asset_class,
  COALESCE(e.value_chf, 0) AS value_chf,
  COALESCE(s.value_chf, 0) AS prev_value_chf,
  COALESCE(f.flow_chf, 0)  AS flow_chf,
  ROUND(
    (COALESCE(e.value_chf, 0) - COALESCE(s.value_chf, 0) - COALESCE(f.flow_chf, 0))
    / NULLIF(k.prev_nav_chf + 0.5 * k.net_flow_chf, 0),
    6
  ) AS contribution
FROM keys k
LEFT JOIN cls e
  ON e.client_id = k.client_id AND e.as_of = k.as_of AND e.asset_class = k.asset_class
LEFT JOIN cls s
  ON s.client_id = k.client_id AND s.as_of = k.prev_as_of AND s.asset_class = k.asset_class
LEFT JOIN cls_flow f
  ON f.client_id = k.client_id AND f.as_of = k.as_of AND f.asset_class = k.asset_class;

-- ---------------------------------------------------------------------------
-- 5. Stress scenarios
-- ---------------------------------------------------------------------------
-- Revalues every valued position of one client and date under a set of
-- shocks, given as JSON: [{"kind": "ASSET_CLASS", "key": "EQUITY", "shock": -0.25}, ...].
--
--   stressed = value_chf x (1 + asset class shock) x (1 + currency shock)
--
-- The currency shock is the move of the position's currency against CHF, so
-- it never applies to CHF positions. Unvalued positions stay out, as in NAV.
CREATE FUNCTION stress_positions(p_client_id text, p_as_of date, p_shocks jsonb)
RETURNS TABLE (
  position_id        text,
  asset_class        text,
  currency           text,
  value_chf          numeric,
  class_shock        numeric,
  fx_shock           numeric,
  stressed_value_chf numeric,
  impact_chf         numeric
)
LANGUAGE sql STABLE AS $$
  WITH shocks AS (
    SELECT x.kind, x.key, x.shock
    FROM jsonb_to_recordset(p_shocks) AS x(kind text, key text, shock numeric)
  ),
  applied AS (
    SELECT
      p.position_id,
      p.asset_class::text AS asset_class,
      p.currency::text    AS currency,
      p.market_value_chf  AS value_chf,
      COALESCE(ac.shock, 0) AS class_shock,
      CASE WHEN p.currency = 'CHF' THEN 0 ELSE COALESCE(fx.shock, 0) END AS fx_shock
    FROM v_position_chf p
    LEFT JOIN shocks ac ON ac.kind = 'ASSET_CLASS' AND ac.key = p.asset_class::text
    LEFT JOIN shocks fx ON fx.kind = 'CURRENCY' AND fx.key = p.currency::text
    WHERE p.client_id = p_client_id
      AND p.as_of = p_as_of
      AND p.market_value_chf IS NOT NULL
  )
  SELECT
    position_id,
    asset_class,
    currency,
    value_chf,
    class_shock,
    fx_shock,
    ROUND(value_chf * (1 + class_shock) * (1 + fx_shock), 2)             AS stressed_value_chf,
    ROUND(value_chf * (1 + class_shock) * (1 + fx_shock), 2) - value_chf AS impact_chf
  FROM applied
$$;
