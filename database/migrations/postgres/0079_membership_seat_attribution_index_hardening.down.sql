-- sdkwork:migration
-- id: 0079_membership_seat_attribution_index_hardening
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Restore the full membership-seat indexes and the previous
--   membership-seat checks. Scalar ids backfilled from attribution snapshots
--   stay in place because they are valid data.
-- reversible: true
-- rollback: up-migration
-- transactional: false
-- CREATE/DROP INDEX CONCURRENTLY cannot run inside a transaction.
-- lock: share-update-exclusive for concurrent index builds; brief
--   access-exclusive when swapping index/constraint names
-- lock_timeout: 5s
-- statement_timeout: 30min

SET lock_timeout = '5s';
SET statement_timeout = '30min';

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_membership_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_usage_membership_seat_v2
    ON ai_metering_usage (tenant_id, membership_seat_assignment_id, occurred_at, id);
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_membership_seat;
ALTER INDEX idx_ai_metering_usage_membership_seat_v2 RENAME TO idx_ai_metering_usage_membership_seat;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_attribution_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_usage_attribution_seat_v2
    ON ai_metering_usage (tenant_id, seat_id, occurred_at, id);
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_attribution_seat;
ALTER INDEX idx_ai_metering_usage_attribution_seat_v2 RENAME TO idx_ai_metering_usage_attribution_seat;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_attribution_order_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_usage_attribution_order_v2
    ON ai_metering_usage (tenant_id, enterprise_order_id, occurred_at, id);
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_attribution_order;
ALTER INDEX idx_ai_metering_usage_attribution_order_v2 RENAME TO idx_ai_metering_usage_attribution_order;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_membership_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_request_trace_membership_seat_v2
    ON ai_metering_request_trace (tenant_id, membership_seat_assignment_id, started_at, id);
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_membership_seat;
ALTER INDEX idx_ai_metering_request_trace_membership_seat_v2 RENAME TO idx_ai_metering_request_trace_membership_seat;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_attribution_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_request_trace_attribution_seat_v2
    ON ai_metering_request_trace (tenant_id, seat_id, started_at, id);
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_attribution_seat;
ALTER INDEX idx_ai_metering_request_trace_attribution_seat_v2 RENAME TO idx_ai_metering_request_trace_attribution_seat;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_attribution_order_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_request_trace_attribution_order_v2
    ON ai_metering_request_trace (tenant_id, enterprise_order_id, started_at, id);
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_attribution_order;
ALTER INDEX idx_ai_metering_request_trace_attribution_order_v2 RENAME TO idx_ai_metering_request_trace_attribution_order;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_chat_message_membership_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_chat_message_membership_seat_v2
    ON ai_chat_message (tenant_id, organization_id, membership_seat_assignment_id, id);
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_chat_message_membership_seat;
ALTER INDEX idx_ai_chat_message_membership_seat_v2 RENAME TO idx_ai_chat_message_membership_seat;

ALTER TABLE ai_metering_usage DROP CONSTRAINT IF EXISTS ck_ai_metering_usage_membership_seat_v2;
ALTER TABLE ai_metering_usage ADD CONSTRAINT ck_ai_metering_usage_membership_seat_v2 CHECK (
    (membership_seat_no IS NULL OR membership_seat_no > 0)
    AND (membership_subscription_status IS NULL OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32)
    AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL)
) NOT VALID;
ALTER TABLE ai_metering_usage VALIDATE CONSTRAINT ck_ai_metering_usage_membership_seat_v2;
ALTER TABLE ai_metering_usage DROP CONSTRAINT IF EXISTS ck_ai_metering_usage_membership_seat;
ALTER TABLE ai_metering_usage RENAME CONSTRAINT ck_ai_metering_usage_membership_seat_v2 TO ck_ai_metering_usage_membership_seat;

ALTER TABLE ai_metering_request_trace DROP CONSTRAINT IF EXISTS ck_ai_metering_request_trace_membership_seat_v2;
ALTER TABLE ai_metering_request_trace ADD CONSTRAINT ck_ai_metering_request_trace_membership_seat_v2 CHECK (
    (membership_seat_no IS NULL OR membership_seat_no > 0)
    AND (membership_subscription_status IS NULL OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32)
    AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL)
) NOT VALID;
ALTER TABLE ai_metering_request_trace VALIDATE CONSTRAINT ck_ai_metering_request_trace_membership_seat_v2;
ALTER TABLE ai_metering_request_trace DROP CONSTRAINT IF EXISTS ck_ai_metering_request_trace_membership_seat;
ALTER TABLE ai_metering_request_trace RENAME CONSTRAINT ck_ai_metering_request_trace_membership_seat_v2 TO ck_ai_metering_request_trace_membership_seat;

ALTER TABLE ai_chat_message DROP CONSTRAINT IF EXISTS ck_ai_chat_message_membership_seat_v2;
ALTER TABLE ai_chat_message ADD CONSTRAINT ck_ai_chat_message_membership_seat_v2 CHECK (
    (membership_seat_no IS NULL OR membership_seat_no > 0)
    AND (membership_subscription_status IS NULL OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32)
    AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL)
) NOT VALID;
ALTER TABLE ai_chat_message VALIDATE CONSTRAINT ck_ai_chat_message_membership_seat_v2;
ALTER TABLE ai_chat_message DROP CONSTRAINT IF EXISTS ck_ai_chat_message_membership_seat;
ALTER TABLE ai_chat_message RENAME CONSTRAINT ck_ai_chat_message_membership_seat_v2 TO ck_ai_chat_message_membership_seat;

ANALYZE ai_metering_usage;
ANALYZE ai_metering_request_trace;
ANALYZE ai_chat_message;
