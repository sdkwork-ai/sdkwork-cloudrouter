-- sdkwork:migration
-- id: 0066_ops_audit_log_target_uuid_index
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Drop the audit-history lookup index added by the up migration.
-- reversible: true
-- rollback: not-applicable (this is the rollback)
-- transactional: true
-- lock: share
-- lock_timeout: 5s
-- statement_timeout: 0

DROP INDEX IF EXISTS idx_ops_audit_log_target_uuid_created;
