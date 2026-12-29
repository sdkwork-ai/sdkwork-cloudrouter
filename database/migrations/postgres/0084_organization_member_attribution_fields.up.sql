-- sdkwork:migration
-- id: 0084_organization_member_attribution_fields
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Persist the verified IAM organization member id on usage facts and
--   request traces so organization-login traffic can be attributed and
--   aggregated per organization member. Existing rows keep NULL; new writes
--   capture the verified member id from the login subject/membership seat
--   evidence. Partial indexes serve per-member usage and request-log queries.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: exclusive (nullable ADD COLUMN is metadata-only; the CHECK constraint
--   validation scans the affected tables once)
-- lock_timeout: 2s
-- statement_timeout: 30s
-- expected_table_size: ai_metering_usage and ai_metering_request_trace grow
--   with billable traffic.
-- write_traffic_impact: one short ACCESS EXCLUSIVE window per ALTER; nullable
--   columns do not rewrite existing tuples and the partial indexes store only
--   attributed rows.
-- observability: verify with `SELECT COUNT(*) FROM ai_metering_usage WHERE
--   organization_member_id IS NOT NULL AND length(trim(organization_member_id))
--   NOT BETWEEN 1 AND 64` (must be 0).

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_metering_usage
    ADD COLUMN IF NOT EXISTS organization_member_id VARCHAR(64);

ALTER TABLE ai_metering_request_trace
    ADD COLUMN IF NOT EXISTS organization_member_id VARCHAR(64);

ALTER TABLE ai_metering_usage
    DROP CONSTRAINT IF EXISTS ck_ai_metering_usage_organization_member,
    ADD CONSTRAINT ck_ai_metering_usage_organization_member CHECK (
        organization_member_id IS NULL
        OR length(trim(organization_member_id)) BETWEEN 1 AND 64
    );

ALTER TABLE ai_metering_request_trace
    DROP CONSTRAINT IF EXISTS ck_ai_metering_request_trace_organization_member,
    ADD CONSTRAINT ck_ai_metering_request_trace_organization_member CHECK (
        organization_member_id IS NULL
        OR length(trim(organization_member_id)) BETWEEN 1 AND 64
    );

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_organization_member
    ON ai_metering_usage (tenant_id, organization_member_id, occurred_at, id)
    WHERE organization_member_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_organization_member
    ON ai_metering_request_trace (tenant_id, organization_member_id, started_at, id)
    WHERE organization_member_id IS NOT NULL;

COMMIT;
