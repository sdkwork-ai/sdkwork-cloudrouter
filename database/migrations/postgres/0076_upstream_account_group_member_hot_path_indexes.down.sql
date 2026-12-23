-- sdkwork:migration
-- id: 0076_upstream_account_group_member_hot_path_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Roll back the active membership hot-path indexes.
-- reversible: true
-- rollback: down-migration
-- transactional: false
-- lock: share-update-exclusive (concurrent drop; does not block reads/writes)
-- lock_timeout: 5s
-- statement_timeout: 30min

SET lock_timeout = '5s';
SET statement_timeout = '30min';

DROP INDEX CONCURRENTLY IF EXISTS idx_ai_upstream_account_group_member_active_group;
DROP INDEX CONCURRENTLY IF EXISTS idx_ai_upstream_account_group_member_active_account;
