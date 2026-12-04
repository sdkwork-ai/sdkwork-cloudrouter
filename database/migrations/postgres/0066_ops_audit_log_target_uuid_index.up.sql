-- sdkwork:migration
-- id: 0066_ops_audit_log_target_uuid_index
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Serve the audit-history lookups that resolve payment-provider-account
--   fields from `ops_audit_log`.
--
--   The transaction-center provider-account projection issues three correlated
--   subqueries per account row, each filtering on
--   `(tenant_id, organization_id, action, target_uuid)` and taking the newest row
--   by `id DESC`:
--
--       SELECT audit.change_summary->>'accountRole'
--       FROM ops_audit_log audit
--       WHERE audit.tenant_id = ... AND audit.organization_id = ...
--         AND audit.action IN ('payments.provider_account.create',
--                              'payments.provider_account.update')
--         AND audit.target_uuid = <account id>
--       ORDER BY audit.id DESC LIMIT 1
--
--   `target_uuid` carried no usable index: the existing
--   `ux_ops_audit_log_idempotency (tenant_id, organization_id, action,
--   target_uuid, request_id)` cannot serve it because `action` is matched with
--   `IN (...)` and `request_id` follows `target_uuid`. Without a supporting
--   index each subquery walked the primary key backwards and discarded tens of
--   thousands of rows. Measured on 2 M audit rows: the 50-account projection
--   took 845 ms before this index and 1.3 ms after it.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: share
-- lock_timeout: 5s
-- statement_timeout: 0
-- expected_table_size: ops_audit_log grows with every administrative mutation;
--   expect 1e7+ rows on a long-lived install.
-- write_traffic_impact: SHARE blocks INSERT/UPDATE for the duration of the
--   build. Audit inserts happen on every admin write, so build in a
--   low-traffic window.
-- observability: watch `pg_stat_progress_create_index` during the build.
-- cancellation: a plain CREATE INDEX rolls back completely when cancelled.

CREATE INDEX IF NOT EXISTS idx_ops_audit_log_target_uuid_created
    ON ops_audit_log (tenant_id, organization_id, target_uuid, id DESC);

ANALYZE ops_audit_log;
