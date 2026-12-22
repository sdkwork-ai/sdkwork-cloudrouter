-- sdkwork:migration
-- id: 0075_upstream_account_group_member_supported_models
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Roll back the per-membership supported_models declaration:
--   drop the array-shape check and the column. The group-level
--   supported_models declaration is unaffected.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_upstream_account_group_member
    DROP CONSTRAINT IF EXISTS ck_ai_upstream_account_group_member_supported_models;

ALTER TABLE ai_upstream_account_group_member
    DROP COLUMN IF EXISTS supported_models;

COMMIT;
