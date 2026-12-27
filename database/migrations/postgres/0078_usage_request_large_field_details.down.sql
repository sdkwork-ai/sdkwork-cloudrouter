-- sdkwork:migration
-- id: 0078_usage_request_large_field_details
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Reverse the detail side tables and scalar columns added by the
--   expand phase. Legacy large columns on the source tables are left untouched
--   and still hold the dual-written values.
-- reversible: true
-- rollback: up-migration
-- transactional: true
-- lock: exclusive
-- lock_timeout: 5s
-- statement_timeout: 60s

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DROP TABLE IF EXISTS ai_runtime_invocation_detail;
DROP TABLE IF EXISTS cloudrouter_rating_decision_detail;
DROP TABLE IF EXISTS ai_metering_request_trace_detail;
DROP TABLE IF EXISTS ai_metering_usage_detail;

ALTER TABLE cloudrouter_rating_decision
    DROP COLUMN IF EXISTS sale_multiplier,
    DROP COLUMN IF EXISTS provider_native_model,
    DROP COLUMN IF EXISTS requested_model;

ALTER TABLE ai_metering_usage
    DROP COLUMN IF EXISTS unit_size;

COMMIT;
