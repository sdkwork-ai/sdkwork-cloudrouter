-- sdkwork:migration
-- id: 0076_upstream_account_group_member_hot_path_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Add partial indexes for active account-group memberships. The
--   membership table is already the many-to-many authority; routing and admin
--   reads filter it by active group, account and effective state, so covering
--   only live rows avoids walking soft-deleted membership history.
-- reversible: true
-- rollback: down-migration
-- transactional: false
-- lock: share-update-exclusive (concurrent build; does not block reads/writes)
-- lock_timeout: 5s
-- statement_timeout: 30min
--
-- Run each statement outside a transaction (CREATE INDEX CONCURRENTLY is
-- rejected inside one). An interrupted build may leave an invalid index; drop
-- that exact index and rerun instead of relying on IF NOT EXISTS to skip it.

SET lock_timeout = '5s';
SET statement_timeout = '30min';

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ai_upstream_account_group_member_active_group
    ON ai_upstream_account_group_member (
        tenant_id, organization_id, account_group_id,
        priority, routing_weight DESC, id
    )
    WHERE deleted_at IS NULL AND status = 1 AND enabled;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_ai_upstream_account_group_member_active_account
    ON ai_upstream_account_group_member (
        tenant_id, organization_id, account_id, account_group_id
    )
    WHERE deleted_at IS NULL;
