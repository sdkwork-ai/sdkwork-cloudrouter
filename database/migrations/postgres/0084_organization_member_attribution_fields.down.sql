-- sdkwork:migration
-- id: 0084_organization_member_attribution_fields
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Reverse the organization member attribution columns, constraints,
--   and indexes from usage facts and request traces.
-- reversible: true
-- rollback: up-migration
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP INDEX IF EXISTS idx_ai_metering_request_trace_organization_member;
DROP INDEX IF EXISTS idx_ai_metering_usage_organization_member;

ALTER TABLE ai_metering_request_trace
    DROP CONSTRAINT IF EXISTS ck_ai_metering_request_trace_organization_member,
    DROP COLUMN IF EXISTS organization_member_id;

ALTER TABLE ai_metering_usage
    DROP CONSTRAINT IF EXISTS ck_ai_metering_usage_organization_member,
    DROP COLUMN IF EXISTS organization_member_id;

COMMIT;
