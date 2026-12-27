-- sdkwork:migration
-- id: 0077_membership_seat_attribution_fields
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Persist commercial membership team-seat attribution as first-class
--   scalar fields on usage facts, request traces, and chat message records.
--   Existing rows keep NULL membership fields and remain readable; new writes
--   carry the verified membership subscription id, seat assignment id, seat
--   number, and effective subscription status. Indexes serve per-seat usage
--   lookup and admin request-record filtering.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: exclusive (nullable ADD COLUMN is metadata-only; the CHECK constraint
--   validation scans the affected tables once)
-- lock_timeout: 2s
-- statement_timeout: 30s
-- expected_table_size: ai_metering_usage and ai_metering_request_trace grow
--   with billable traffic; chat message rows grow with persisted conversations.
-- write_traffic_impact: one short ACCESS EXCLUSIVE window per ALTER; nullable
--   columns do not rewrite existing tuples.
-- observability: verify with `SELECT COUNT(*) FROM ai_metering_usage WHERE
--   membership_seat_no IS NOT NULL AND membership_seat_no <= 0` (must be 0).

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_metering_usage
    ADD COLUMN IF NOT EXISTS membership_subscription_id VARCHAR(64),
    ADD COLUMN IF NOT EXISTS membership_seat_assignment_id VARCHAR(64),
    ADD COLUMN IF NOT EXISTS membership_seat_no BIGINT,
    ADD COLUMN IF NOT EXISTS membership_subscription_status VARCHAR(32);

ALTER TABLE ai_metering_request_trace
    ADD COLUMN IF NOT EXISTS membership_subscription_id VARCHAR(64),
    ADD COLUMN IF NOT EXISTS membership_seat_assignment_id VARCHAR(64),
    ADD COLUMN IF NOT EXISTS membership_seat_no BIGINT,
    ADD COLUMN IF NOT EXISTS membership_subscription_status VARCHAR(32);

ALTER TABLE ai_chat_message
    ADD COLUMN IF NOT EXISTS membership_subscription_id VARCHAR(64),
    ADD COLUMN IF NOT EXISTS membership_seat_assignment_id VARCHAR(64),
    ADD COLUMN IF NOT EXISTS membership_seat_no BIGINT,
    ADD COLUMN IF NOT EXISTS membership_subscription_status VARCHAR(32);

ALTER TABLE ai_metering_usage
    DROP CONSTRAINT IF EXISTS ai_metering_usage_ck_ai_metering_usage_membership_seat,
    DROP CONSTRAINT IF EXISTS ck_ai_metering_usage_membership_seat,
    ADD CONSTRAINT ck_ai_metering_usage_membership_seat CHECK (
        (membership_seat_no IS NULL OR membership_seat_no > 0)
        AND (membership_subscription_status IS NULL
            OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32)
        AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL)
    );

ALTER TABLE ai_metering_request_trace
    DROP CONSTRAINT IF EXISTS ai_metering_request_trace_ck_ai_metering_request_trace_membership_seat,
    DROP CONSTRAINT IF EXISTS ck_ai_metering_request_trace_membership_seat,
    ADD CONSTRAINT ck_ai_metering_request_trace_membership_seat CHECK (
        (membership_seat_no IS NULL OR membership_seat_no > 0)
        AND (membership_subscription_status IS NULL
            OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32)
        AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL)
    );

ALTER TABLE ai_chat_message
    DROP CONSTRAINT IF EXISTS ai_chat_message_ck_ai_chat_message_membership_seat,
    DROP CONSTRAINT IF EXISTS ck_ai_chat_message_membership_seat,
    ADD CONSTRAINT ck_ai_chat_message_membership_seat CHECK (
        (membership_seat_no IS NULL OR membership_seat_no > 0)
        AND (membership_subscription_status IS NULL
            OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32)
        AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL)
    );

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_membership_seat
    ON ai_metering_usage (tenant_id, membership_seat_assignment_id, occurred_at, id);

CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_membership_seat
    ON ai_metering_request_trace (tenant_id, membership_seat_assignment_id, started_at, id);

CREATE INDEX IF NOT EXISTS idx_ai_chat_message_membership_seat
    ON ai_chat_message (tenant_id, organization_id, membership_seat_assignment_id, id);

COMMIT;
