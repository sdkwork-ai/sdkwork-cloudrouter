-- sdkwork:migration
-- id: 0058_usage_attribution_verify
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Remove only the attribution indexes created by 0058. CONCURRENTLY is
--   not used for the same reason as the up migration: the runner executes
--   migrations transactionally and PostgreSQL rejects it there.
--   Production rollback is not authorized as a defect remedy.
-- reversible: true
-- rollback: forward-fix
-- transactional: true
-- lock: share-update-exclusive
-- lock_timeout: 2s
-- statement_timeout: 0

DROP INDEX IF EXISTS idx_ai_metering_usage_attribution_user;
DROP INDEX IF EXISTS idx_ai_metering_usage_attribution_seat;
DROP INDEX IF EXISTS idx_ai_metering_usage_attribution_order;
DROP INDEX IF EXISTS idx_ai_metering_usage_commerce_order;
DROP INDEX IF EXISTS idx_ai_metering_usage_commerce_subscription;
DROP INDEX IF EXISTS idx_ai_metering_usage_payment;
DROP INDEX IF EXISTS idx_ai_metering_usage_wallet;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_attribution_user;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_attribution_seat;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_attribution_order;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_commerce_order;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_subscription;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_payment;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_wallet;
