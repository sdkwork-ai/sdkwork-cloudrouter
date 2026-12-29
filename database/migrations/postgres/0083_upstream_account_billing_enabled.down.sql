-- sdkwork:migration
-- id: 0083_upstream_account_billing_enabled
-- engine: postgres
-- module: cloudrouter
-- purpose: Revert the upstream account billing participation column and its
--   partial index. Dropping the column restores billing participation for
--   every account, the intended rollback semantics.
-- reversible: true
-- rollback: up-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP INDEX IF EXISTS idx_ai_upstream_account_billing_disabled;

ALTER TABLE ai_upstream_account
    DROP COLUMN IF EXISTS billing_enabled;

COMMIT;
