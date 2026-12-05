-- sdkwork:migration
-- id: 0067_admin_dashboard_read_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Serve the admin dashboard overview (`GET
--   /backend/v3/api/system/dashboard/admin/overview`) from index range scans
--   instead of tenant-wide ledger scans.
--
--   The overview composes one `billable_usage` union shared by five section
--   queries. Before this migration neither branch could terminate on the time
--   window: `cloudrouter_charge_line` only had a dashboard index whose leading
--   columns are `(tenant_id, organization_id, user_id, charge_status, ...)`, so
--   the 90-day `charged_at` predicate could not drive an index range and the
--   rating-decision / usage-measurement joins were paid for every historical
--   charge line; `ai_metering_usage` had a `(tenant_id, occurred_at)` index but
--   no `(tenant_id, organization_id, occurred_at)` form for the organization
--   scoped legacy branch. The request-trace lateral join that resolves the
--   owner name per charge line matched `(tenant_id, organization_id,
--   request_id)` through the unique attempt index, then filtered `status` and
--   sorted attempts.
--
--   These three indexes make each of those steps a bounded index read.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: share (plain CREATE INDEX takes SHARE on the table for the build)
-- lock_timeout: 5s
-- statement_timeout: 0
-- expected_table_size: cloudrouter_charge_line and ai_metering_usage grow with
--   request volume; expect 1e8 rows per large tenant over the retention window.
-- write_traffic_impact: SHARE blocks INSERT/UPDATE for the duration of each
--   build. Schedule during a low-traffic window; each build is a single pass.
-- observability: watch `pg_stat_progress_create_index` during the build and
--   `pg_stat_user_indexes.idx_scan` for the new indexes afterwards.
-- cancellation: a plain CREATE INDEX rolls back completely when cancelled.

-- 90-day billable charge lines for one organization, in charged_at order.
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_billable_charged
    ON cloudrouter_charge_line (tenant_id, organization_id, charge_status, charged_at, id)
    WHERE status = 1;

-- Legacy (pre-ledger) billable usage for one organization, in occurred_at order.
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_billable_org_occurred
    ON ai_metering_usage (tenant_id, organization_id, occurred_at, id)
    WHERE status = 1;

-- Per-request owner snapshot lookup: the dashboard resolves the owner name for
-- each charge line through `request_id`, filtered to successful traces and the
-- newest attempt.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_request_status_started
    ON ai_metering_request_trace (tenant_id, organization_id, request_id, status, started_at DESC, id DESC);

ANALYZE cloudrouter_charge_line;
ANALYZE ai_metering_usage;
ANALYZE ai_metering_request_trace;
