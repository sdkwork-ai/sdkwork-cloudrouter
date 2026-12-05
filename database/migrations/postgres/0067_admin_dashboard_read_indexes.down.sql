-- sdkwork:migration
-- id: 0067_admin_dashboard_read_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Drop the admin dashboard read indexes added by the up migration.
-- reversible: true
-- rollback: not-applicable (this is the rollback)
-- transactional: true
-- lock: share
-- lock_timeout: 5s
-- statement_timeout: 0

DROP INDEX IF EXISTS idx_cloudrouter_charge_line_billable_charged;
DROP INDEX IF EXISTS idx_ai_metering_usage_billable_org_occurred;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_request_status_started;
