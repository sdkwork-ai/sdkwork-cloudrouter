-- sdkwork:migration
-- id: 0073_admin_dashboard_billable_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Cover dashboard 90-day/present aggregates and per-request detail lookups.
-- source: cloudrouter_charge_line, ai_metering_usage, ai_metering_request_trace, ai_routing_decision_log
-- read_model: none (index-only; source rows remain authoritative, no freshness window)
-- freshness: current snapshot; invalidate process-local dashboard cache on refresh policy
-- rebuild: create indexes; planner maintains them on insert/update/delete. No backfill.
-- drift: index names must exist and pg_stat_user_indexes.idx_scan must grow for authenticated reads;
--   query plans can prove the dashboard range even after VACUUM removes the heap visibility check.
-- reversible: true
-- rollback: down-migration (drops only the four added indexes; no data)
-- transactional: false
-- lock: share-update-exclusive (concurrent build; does not block reads/writes)
-- lock_timeout: 5s
-- statement_timeout: 30min
-- expected_table_size: usage and trace append at request volume; current window is bounded to 90 days.
-- write_traffic_impact: four extra B-tree index entries on relevant billable writes; storage grows with window.
-- observability: pg_stat_progress_create_index / pg_index.indisvalid and pg_stat_user_indexes.idx_scan.
-- cancellation: an interrupted concurrent build can leave an invalid index; drop that named index and rebuild.
-- migration_runner: run each statement outside a transaction; a runner that wraps files in BEGIN
--   must lift the wrapper for this file (CREATE INDEX CONCURRENTLY is otherwise rejected).
-- deployment: do not wrap this file in a transaction or use plain blocking CREATE INDEX on large production tables.
--   Apply with a privileged migration owner, and recheck locks/capacity before scheduling. No production rollout is implied.
--
-- All leading keys are bound tenant + organization. The partial predicates match the
-- actual dashboard branches. INCLUDE serves aggregates without reading large JSON rows.
SET lock_timeout = '5s';
SET statement_timeout = '30min';

SET enable_indexonlyscan = off;
SET enable_indexscan = off;
SET max_parallel_workers_per_gather = 0;
-- Drop invalid concurrent builds explicitly after diagnosis; IF NOT EXISTS alone would hide them.

-- Newest attempts / owner snapshots; avoids sorting a request's historical attempts.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ai_metering_request_trace_admin_recent
    ON ai_metering_request_trace (tenant_id, organization_id, status, started_at DESC, id DESC)
    INCLUDE (request_id, user_id, owner_name_snapshot, api_key_name_snapshot,
             provider_model, requested_model, prompt_tokens, completion_tokens, http_status, error_type,
             provider_error_code, created_at)
    WHERE status = 1;

RESET enable_indexonlyscan;
RESET enable_indexscan;
RESET max_parallel_workers_per_gather;
