-- sdkwork:migration
-- id: 0070_acct_ledger_entry_list_index
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Serve the admin finance ledger list keyset
--   (`admin_finance_store.rs` `LIST_ADMIN_TRANSACTIONS`) from an ordered
--   index instead of filtering and sorting the organization's ledger slice
--   on every page. The query scopes on `(tenant_id, organization_id)` and
--   orders by `(COALESCE(created_at, '-infinity') DESC, id DESC)` with a
--   keyset seek, so the physical index terminates in exactly that order
--   (`created_at DESC NULLS LAST` mirrors the COALESCE-to-`-infinity`
--   sentinel: NULL timestamps sort last, matching the seek tuple).
--   The base table is owned by the account capability baseline; this index
--   is additive only (no shape change) and named for its consumer surface.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: share (plain CREATE INDEX takes SHARE on the table for the build)
-- lock_timeout: 5s
-- statement_timeout: 0
-- expected_table_size: acct_ledger_entry grows with every settlement and
--   recharge; expect 1e8 rows on a long-lived install, so the build is a
--   single sequential pass.
-- write_traffic_impact: SHARE blocks INSERT/UPDATE for the duration of the
--   build. Schedule during a low-traffic window.
-- observability: check `pg_stat_progress_create_index` during the build and
--   `pg_stat_all_indexes` afterwards.
-- cancellation: a plain CREATE INDEX rolls back completely when cancelled.

CREATE INDEX IF NOT EXISTS idx_acct_ledger_entry_finance_list
    ON acct_ledger_entry (tenant_id, organization_id, created_at DESC NULLS LAST, id DESC);

ANALYZE acct_ledger_entry;
