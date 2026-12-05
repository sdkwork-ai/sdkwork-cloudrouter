-- sdkwork:migration
-- id: 0068_data_screen_referral_list_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Serve the two referral lists used by `/admin/data/screen` from an
--   ordered index instead of a tenant slice plus sort.
--
--   `GET /backend/v3/api/billing/referrals/stats` orders
--   `ops_referral_stat_snapshot` by `(snapshot_at DESC, id DESC)` filtered on
--   `(tenant_id, organization_id, status)`; `GET
--   /backend/v3/api/billing/referral_strategies` does the same on
--   `ops_referral_strategy` by `(updated_at DESC, id DESC)`. Neither table had
--   an index whose trailing columns match that order, so PostgreSQL read the
--   tenant slice and sorted it before applying LIMIT/OFFSET. `COUNT(*) OVER()`
--   forces the whole filtered slice to be read regardless of the page, which
--   makes the sort the dominant cost as snapshots accumulate.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: share (plain CREATE INDEX takes SHARE on the table for the build)
-- lock_timeout: 5s
-- statement_timeout: 0
-- expected_table_size: ops_referral_stat_snapshot grows daily per inviter;
--   expect 1e5+ rows on a long-lived install.
-- write_traffic_impact: SHARE blocks INSERT/UPDATE for the duration of each
--   build; both tables are low-write, so the build is short.
-- observability: watch `pg_stat_progress_create_index` during the build.
-- cancellation: a plain CREATE INDEX rolls back completely when cancelled.

CREATE INDEX IF NOT EXISTS idx_ops_referral_stat_snapshot_list
    ON ops_referral_stat_snapshot (tenant_id, organization_id, status, snapshot_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_ops_referral_strategy_list
    ON ops_referral_strategy (tenant_id, organization_id, status, updated_at DESC, id DESC);

ANALYZE ops_referral_stat_snapshot;
ANALYZE ops_referral_strategy;
