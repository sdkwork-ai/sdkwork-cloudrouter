-- sdkwork:migration
-- id: 0062_upstream_account_mock
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Revert the upstream account mock profile column and its partial
--   index. Dropping the column also clears every per-account mock opt-in, which
--   is the intended rollback semantics: after rollback the deployment must call
--   real vendors again.
-- reversible: true
-- rollback: up-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP INDEX IF EXISTS idx_ai_upstream_account_mock_enabled;

ALTER TABLE ai_upstream_account
    DROP COLUMN IF EXISTS mock_enabled;

COMMIT;
