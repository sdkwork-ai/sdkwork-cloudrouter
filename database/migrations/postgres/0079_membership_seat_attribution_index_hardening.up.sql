-- sdkwork:migration
-- id: 0079_membership_seat_attribution_index_hardening
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Backfill membership team-seat scalar attribution from the already
--   persisted attribution snapshots for rows written before 0077, replace the
--   full membership-seat and enterprise-seat/order indexes with partial indexes
--   that only store attributed rows (removing write amplification and index
--   bloat for the mostly-NULL personal traffic while keeping ordered per-seat
--   list/statistics scans), and strengthen the membership-seat checks so orphan
--   seat_no or subscription-status values and blank ids cannot be stored.
-- reversible: true
-- rollback: down-migration (restores non-partial indexes and the previous check
--   expressions; scalar values backfilled from snapshots are kept)
-- transactional: false
-- CREATE/DROP INDEX CONCURRENTLY and NOT VALID check validation cannot run
-- inside one transaction.
-- lock: share-update-exclusive for concurrent index builds and check
--   validation; brief access-exclusive when swapping index/constraint names
-- lock_timeout: 5s
-- statement_timeout: 30min
-- expected_table_size: ai_metering_usage and ai_metering_request_trace grow
--   with billable traffic up to 1e8 rows per large tenant; ai_chat_message
--   grows with persisted conversations.
-- write_traffic_impact: CONCURRENTLY builds do not block normal reads/writes;
--   each partial index stores only rows with membership_seat_assignment_id,
--   so personal usage incurs no seat-index write amplification.
-- observability:
--   SELECT indexname, indexdef FROM pg_indexes
--   WHERE indexname LIKE 'idx_%_membership_seat' OR indexname LIKE 'idx_%_attribution_seat'
--      OR indexname LIKE 'idx_%_attribution_order';
--   every indexdef must contain a non-NULL WHERE predicate (membership_seat_assignment_id,
--   seat_id or enterprise_order_id).
--   SELECT COUNT(*) FROM ai_metering_usage
--   WHERE membership_seat_assignment_id IS NULL
--     AND (membership_seat_no IS NOT NULL OR membership_subscription_status IS NOT NULL);
--   must be 0 after validation; same for ai_metering_request_trace and ai_chat_message.
-- cancellation: an interrupted concurrent build may leave an INVALID index; drop that
--   named index and rerun this migration.

SET lock_timeout = '5s';
SET statement_timeout = '30min';

-- 1. Backfill the two membership ids captured before 0077 in attribution
--    snapshots. seat_no and subscription_status were not part of the older
--    snapshot and stay NULL until new traffic records them.
UPDATE ai_metering_usage
SET membership_subscription_id = COALESCE(
        membership_subscription_id,
        NULLIF(BTRIM(usage_attribution_snapshot->'attribution'->>'membership_subscription_id'), '')
    ),
    membership_seat_assignment_id = COALESCE(
        membership_seat_assignment_id,
        NULLIF(BTRIM(usage_attribution_snapshot->'attribution'->>'membership_seat_assignment_id'), '')
    )
WHERE membership_seat_assignment_id IS NULL
  AND usage_attribution_snapshot IS NOT NULL
  AND length(BTRIM(COALESCE(usage_attribution_snapshot->'attribution'->>'membership_subscription_id', ''))) BETWEEN 1 AND 64
  AND length(BTRIM(COALESCE(usage_attribution_snapshot->'attribution'->>'membership_seat_assignment_id', ''))) BETWEEN 1 AND 64;

UPDATE ai_metering_request_trace
SET membership_subscription_id = COALESCE(
        membership_subscription_id,
        NULLIF(BTRIM(usage_attribution_snapshot->'attribution'->>'membership_subscription_id'), '')
    ),
    membership_seat_assignment_id = COALESCE(
        membership_seat_assignment_id,
        NULLIF(BTRIM(usage_attribution_snapshot->'attribution'->>'membership_seat_assignment_id'), '')
    )
WHERE membership_seat_assignment_id IS NULL
  AND usage_attribution_snapshot IS NOT NULL
  AND length(BTRIM(COALESCE(usage_attribution_snapshot->'attribution'->>'membership_subscription_id', ''))) BETWEEN 1 AND 64
  AND length(BTRIM(COALESCE(usage_attribution_snapshot->'attribution'->>'membership_seat_assignment_id', ''))) BETWEEN 1 AND 64;

-- 2. Build partial replacements under temporary names first so there is no
--    window without a membership-seat lookup index while existing indexes are
--    dropped.
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_membership_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_usage_membership_seat_v2
    ON ai_metering_usage (tenant_id, membership_seat_assignment_id, occurred_at, id)
    WHERE membership_seat_assignment_id IS NOT NULL;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_membership_seat;
ALTER INDEX idx_ai_metering_usage_membership_seat_v2 RENAME TO idx_ai_metering_usage_membership_seat;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_attribution_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_usage_attribution_seat_v2
    ON ai_metering_usage (tenant_id, seat_id, occurred_at, id)
    WHERE seat_id IS NOT NULL;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_attribution_seat;
ALTER INDEX idx_ai_metering_usage_attribution_seat_v2 RENAME TO idx_ai_metering_usage_attribution_seat;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_attribution_order_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_usage_attribution_order_v2
    ON ai_metering_usage (tenant_id, enterprise_order_id, occurred_at, id)
    WHERE enterprise_order_id IS NOT NULL;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_attribution_order;
ALTER INDEX idx_ai_metering_usage_attribution_order_v2 RENAME TO idx_ai_metering_usage_attribution_order;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_membership_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_request_trace_membership_seat_v2
    ON ai_metering_request_trace (tenant_id, membership_seat_assignment_id, started_at, id)
    WHERE membership_seat_assignment_id IS NOT NULL;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_membership_seat;
ALTER INDEX idx_ai_metering_request_trace_membership_seat_v2 RENAME TO idx_ai_metering_request_trace_membership_seat;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_attribution_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_request_trace_attribution_seat_v2
    ON ai_metering_request_trace (tenant_id, seat_id, started_at, id)
    WHERE seat_id IS NOT NULL;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_attribution_seat;
ALTER INDEX idx_ai_metering_request_trace_attribution_seat_v2 RENAME TO idx_ai_metering_request_trace_attribution_seat;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_attribution_order_v2;
CREATE INDEX CONCURRENTLY idx_ai_metering_request_trace_attribution_order_v2
    ON ai_metering_request_trace (tenant_id, enterprise_order_id, started_at, id)
    WHERE enterprise_order_id IS NOT NULL;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_attribution_order;
ALTER INDEX idx_ai_metering_request_trace_attribution_order_v2 RENAME TO idx_ai_metering_request_trace_attribution_order;

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_chat_message_membership_seat_v2;
CREATE INDEX CONCURRENTLY idx_ai_chat_message_membership_seat_v2
    ON ai_chat_message (tenant_id, organization_id, membership_seat_assignment_id, id)
    WHERE membership_seat_assignment_id IS NOT NULL;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_chat_message_membership_seat;
ALTER INDEX idx_ai_chat_message_membership_seat_v2 RENAME TO idx_ai_chat_message_membership_seat;

-- 3. Install the strengthened checks under temporary names, validate them
--    against existing rows without holding an access-exclusive lock, then swap
--    the names. The temporary checks already enforce new writes while the
--    validation scan runs.
ALTER TABLE ai_metering_usage DROP CONSTRAINT IF EXISTS ck_ai_metering_usage_membership_seat_v2;
ALTER TABLE ai_metering_usage ADD CONSTRAINT ck_ai_metering_usage_membership_seat_v2 CHECK (
    (membership_seat_no IS NULL OR membership_seat_no > 0)
    AND (membership_subscription_id IS NULL OR length(trim(membership_subscription_id)) BETWEEN 1 AND 64)
    AND (membership_seat_assignment_id IS NULL OR length(trim(membership_seat_assignment_id)) BETWEEN 1 AND 64)
    AND (membership_subscription_status IS NULL OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32)
    AND (membership_seat_no IS NULL OR membership_seat_assignment_id IS NOT NULL)
    AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL)
    AND (membership_subscription_status IS NULL OR membership_subscription_id IS NOT NULL)
) NOT VALID;
ALTER TABLE ai_metering_usage VALIDATE CONSTRAINT ck_ai_metering_usage_membership_seat_v2;
ALTER TABLE ai_metering_usage DROP CONSTRAINT IF EXISTS ck_ai_metering_usage_membership_seat;
ALTER TABLE ai_metering_usage RENAME CONSTRAINT ck_ai_metering_usage_membership_seat_v2 TO ck_ai_metering_usage_membership_seat;

ALTER TABLE ai_metering_request_trace DROP CONSTRAINT IF EXISTS ck_ai_metering_request_trace_membership_seat_v2;
ALTER TABLE ai_metering_request_trace ADD CONSTRAINT ck_ai_metering_request_trace_membership_seat_v2 CHECK (
    (membership_seat_no IS NULL OR membership_seat_no > 0)
    AND (membership_subscription_id IS NULL OR length(trim(membership_subscription_id)) BETWEEN 1 AND 64)
    AND (membership_seat_assignment_id IS NULL OR length(trim(membership_seat_assignment_id)) BETWEEN 1 AND 64)
    AND (membership_subscription_status IS NULL OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32)
    AND (membership_seat_no IS NULL OR membership_seat_assignment_id IS NOT NULL)
    AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL)
    AND (membership_subscription_status IS NULL OR membership_subscription_id IS NOT NULL)
) NOT VALID;
ALTER TABLE ai_metering_request_trace VALIDATE CONSTRAINT ck_ai_metering_request_trace_membership_seat_v2;
ALTER TABLE ai_metering_request_trace DROP CONSTRAINT IF EXISTS ck_ai_metering_request_trace_membership_seat;
ALTER TABLE ai_metering_request_trace RENAME CONSTRAINT ck_ai_metering_request_trace_membership_seat_v2 TO ck_ai_metering_request_trace_membership_seat;

ALTER TABLE ai_chat_message DROP CONSTRAINT IF EXISTS ck_ai_chat_message_membership_seat_v2;
ALTER TABLE ai_chat_message ADD CONSTRAINT ck_ai_chat_message_membership_seat_v2 CHECK (
    (membership_seat_no IS NULL OR membership_seat_no > 0)
    AND (membership_subscription_id IS NULL OR length(trim(membership_subscription_id)) BETWEEN 1 AND 64)
    AND (membership_seat_assignment_id IS NULL OR length(trim(membership_seat_assignment_id)) BETWEEN 1 AND 64)
    AND (membership_subscription_status IS NULL OR length(trim(membership_subscription_status)) BETWEEN 1 AND 32)
    AND (membership_seat_no IS NULL OR membership_seat_assignment_id IS NOT NULL)
    AND (membership_seat_assignment_id IS NULL OR membership_subscription_id IS NOT NULL)
    AND (membership_subscription_status IS NULL OR membership_subscription_id IS NOT NULL)
) NOT VALID;
ALTER TABLE ai_chat_message VALIDATE CONSTRAINT ck_ai_chat_message_membership_seat_v2;
ALTER TABLE ai_chat_message DROP CONSTRAINT IF EXISTS ck_ai_chat_message_membership_seat;
ALTER TABLE ai_chat_message RENAME CONSTRAINT ck_ai_chat_message_membership_seat_v2 TO ck_ai_chat_message_membership_seat;

ANALYZE ai_metering_usage;
ANALYZE ai_metering_request_trace;
ANALYZE ai_chat_message;
