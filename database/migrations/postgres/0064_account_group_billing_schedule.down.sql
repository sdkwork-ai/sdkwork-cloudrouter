-- sdkwork:migration
-- id: 0064_account_group_billing_schedule
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Revert the grouped billing schedule columns. The legacy
--   `metadata.billingPolicy` key was never removed, so older readers keep their
--   behavior; the down step only restores the pre-0064 table shapes.
-- reversible: true
-- rollback: none
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE cloudrouter_group_resource_price
  DROP CONSTRAINT IF EXISTS ck_cloudrouter_group_resource_price_schedule_shape;
ALTER TABLE cloudrouter_group_resource_price
  DROP CONSTRAINT IF EXISTS ck_cloudrouter_group_resource_price_time_zone;
ALTER TABLE cloudrouter_group_resource_price
  DROP COLUMN IF EXISTS billing_holiday_dates;
ALTER TABLE cloudrouter_group_resource_price
  DROP COLUMN IF EXISTS billing_peak_windows;
ALTER TABLE cloudrouter_group_resource_price
  DROP COLUMN IF EXISTS billing_time_zone;

ALTER TABLE ai_upstream_account_group
  DROP CONSTRAINT IF EXISTS ck_ai_upstream_account_group_billing_schedule_shape;
ALTER TABLE ai_upstream_account_group
  DROP CONSTRAINT IF EXISTS ck_ai_upstream_account_group_billing_time_zone;
ALTER TABLE ai_upstream_account_group
  DROP COLUMN IF EXISTS billing_holiday_dates;
ALTER TABLE ai_upstream_account_group
  DROP COLUMN IF EXISTS billing_peak_windows;
ALTER TABLE ai_upstream_account_group
  DROP COLUMN IF EXISTS billing_time_zone;

COMMIT;
