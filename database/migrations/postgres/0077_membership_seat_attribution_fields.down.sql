-- sdkwork:migration
-- id: 0077_membership_seat_attribution_fields
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Reverse the membership team-seat attribution columns, constraints,
--   and indexes from usage facts, request traces, and chat message records.
-- reversible: true
-- rollback: up-migration
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP INDEX IF EXISTS idx_ai_chat_message_membership_seat;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_membership_seat;
DROP INDEX IF EXISTS idx_ai_metering_usage_membership_seat;

ALTER TABLE ai_chat_message
    DROP CONSTRAINT IF EXISTS ck_ai_chat_message_membership_seat,
    DROP COLUMN IF EXISTS membership_subscription_status,
    DROP COLUMN IF EXISTS membership_seat_no,
    DROP COLUMN IF EXISTS membership_seat_assignment_id,
    DROP COLUMN IF EXISTS membership_subscription_id;

ALTER TABLE ai_metering_request_trace
    DROP CONSTRAINT IF EXISTS ck_ai_metering_request_trace_membership_seat,
    DROP COLUMN IF EXISTS membership_subscription_status,
    DROP COLUMN IF EXISTS membership_seat_no,
    DROP COLUMN IF EXISTS membership_seat_assignment_id,
    DROP COLUMN IF EXISTS membership_subscription_id;

ALTER TABLE ai_metering_usage
    DROP CONSTRAINT IF EXISTS ck_ai_metering_usage_membership_seat,
    DROP COLUMN IF EXISTS membership_subscription_status,
    DROP COLUMN IF EXISTS membership_seat_no,
    DROP COLUMN IF EXISTS membership_seat_assignment_id,
    DROP COLUMN IF EXISTS membership_subscription_id;

COMMIT;
