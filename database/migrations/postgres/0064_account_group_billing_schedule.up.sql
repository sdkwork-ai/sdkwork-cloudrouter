-- sdkwork:migration
-- id: 0064_account_group_billing_schedule
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Give the account-group peak/off-peak policy a constrained, queryable
--   shape. Until now the time zone, peak windows and holiday dates lived only in
--   `ai_upstream_account_group.metadata -> 'billingPolicy'`, a free-form JSON
--   blob: nothing stopped an invalid IANA zone or a malformed window from being
--   stored, no index could resolve "which groups are peak right now", and the
--   per-price time-window override had nowhere to live at all.
--   This step adds the grouped default policy to `ai_upstream_account_group` and
--   the optional per-row override to `cloudrouter_group_resource_price`, folds
--   the historical metadata into the new columns, and keeps writing the legacy
--   `metadata.billingPolicy` key so older readers keep working.
--   Time-of-day values are stored as `HH:mm:ss` strings and weekdays as ISO
--   values (1 = Monday .. 7 = Sunday): locale-free codes, so a stored policy
--   never has to be rewritten when the console locale changes.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_upstream_account_group
  ADD COLUMN IF NOT EXISTS billing_time_zone VARCHAR(64) NOT NULL DEFAULT '';
ALTER TABLE ai_upstream_account_group
  ADD COLUMN IF NOT EXISTS billing_peak_windows JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE ai_upstream_account_group
  ADD COLUMN IF NOT EXISTS billing_holiday_dates JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE cloudrouter_group_resource_price
  ADD COLUMN IF NOT EXISTS billing_time_zone VARCHAR(64) NOT NULL DEFAULT '';
ALTER TABLE cloudrouter_group_resource_price
  ADD COLUMN IF NOT EXISTS billing_peak_windows JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE cloudrouter_group_resource_price
  ADD COLUMN IF NOT EXISTS billing_holiday_dates JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Fold the historical `metadata.billingPolicy` object into the new columns.
-- Only rows that still carry the legacy key and have not been migrated yet are
-- touched, so re-running the step is a no-op. A malformed legacy value leaves
-- the defaults in place instead of failing the whole deployment.
UPDATE ai_upstream_account_group
SET billing_time_zone = COALESCE(NULLIF(BTRIM(legacy.time_zone), ''), ''),
    billing_peak_windows = legacy.peak_windows,
    billing_holiday_dates = legacy.holiday_dates
FROM (
  SELECT id,
         tenant_id,
         organization_id,
         src.policy ->> 'timeZone' AS time_zone,
         CASE
           WHEN JSONB_TYPEOF(src.policy -> 'peakWindows') = 'array' THEN src.policy -> 'peakWindows'
           ELSE '[]'::jsonb
         END AS peak_windows,
         CASE
           WHEN JSONB_TYPEOF(src.policy -> 'holidayDates') = 'array' THEN src.policy -> 'holidayDates'
           ELSE '[]'::jsonb
         END AS holiday_dates
  FROM (
    SELECT id,
           tenant_id,
           organization_id,
           metadata -> 'billingPolicy' AS policy
    FROM ai_upstream_account_group
    WHERE JSONB_TYPEOF(metadata -> 'billingPolicy') = 'object'
  ) AS src
) AS legacy
WHERE ai_upstream_account_group.id = legacy.id
  AND ai_upstream_account_group.tenant_id = legacy.tenant_id
  AND ai_upstream_account_group.organization_id = legacy.organization_id
  AND ai_upstream_account_group.billing_time_zone = '';

ALTER TABLE ai_upstream_account_group
  DROP CONSTRAINT IF EXISTS ck_ai_upstream_account_group_billing_time_zone;
ALTER TABLE ai_upstream_account_group
  ADD CONSTRAINT ck_ai_upstream_account_group_billing_time_zone CHECK (
    billing_time_zone = ''
    OR (
      billing_time_zone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$'
      AND CHAR_LENGTH(billing_time_zone) <= 64
    )
  );

ALTER TABLE ai_upstream_account_group
  DROP CONSTRAINT IF EXISTS ck_ai_upstream_account_group_billing_schedule_shape;
ALTER TABLE ai_upstream_account_group
  ADD CONSTRAINT ck_ai_upstream_account_group_billing_schedule_shape CHECK (
    JSONB_TYPEOF(billing_peak_windows) = 'array'
    AND JSONB_TYPEOF(billing_holiday_dates) = 'array'
  );

ALTER TABLE cloudrouter_group_resource_price
  DROP CONSTRAINT IF EXISTS ck_cloudrouter_group_resource_price_time_zone;
ALTER TABLE cloudrouter_group_resource_price
  ADD CONSTRAINT ck_cloudrouter_group_resource_price_time_zone CHECK (
    billing_time_zone = ''
    OR (
      billing_time_zone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$'
      AND CHAR_LENGTH(billing_time_zone) <= 64
    )
  );

ALTER TABLE cloudrouter_group_resource_price
  DROP CONSTRAINT IF EXISTS ck_cloudrouter_group_resource_price_schedule_shape;
ALTER TABLE cloudrouter_group_resource_price
  ADD CONSTRAINT ck_cloudrouter_group_resource_price_schedule_shape CHECK (
    JSONB_TYPEOF(billing_peak_windows) = 'array'
    AND JSONB_TYPEOF(billing_holiday_dates) = 'array'
  );

COMMIT;
