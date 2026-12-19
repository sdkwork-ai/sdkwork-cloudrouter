-- sdkwork:migration
-- id: 0073_admin_dashboard_billable_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Explicitly remove only the indexes added by this migration; usage rows are untouched.
-- reversible: not-applicable (this is the rollback asset)
-- transactional: false
-- lock: share-update-exclusive (concurrent drop; does not block reads/writes)
-- lock_timeout: 5s
-- statement_timeout: 30min
SET lock_timeout = '5s';
SET statement_timeout = '30min';
DROP INDEX CONCURRENTLY IF EXISTS idx_cloudrouter_charge_line_admin_rollup;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_usage_admin_rollup;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_metering_request_trace_admin_recent;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_routing_decision_log_admin_detail;
