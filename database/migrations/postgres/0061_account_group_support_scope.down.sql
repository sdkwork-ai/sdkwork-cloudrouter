-- sdkwork:migration
-- id: 0061_account_group_support_scope
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Roll back the account-group support scope introduced by 0061.
--   The baseline DDL (0001_cloudrouter_baseline.sql) also declares these
--   columns, so this step only removes what 0061 itself added on databases
--   created before that declaration. Rolling back on a fresh install is a
--   no-op for the columns; dropping the index is always safe because it is
--   recreated by the up-migration and is not part of the baseline contract.
-- reversible: false
-- rollback: none
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s
-- destructive: true
-- note: Dropping supported_vendors/supported_models discards every group's
--   configured scope. The whitelist in ai_upstream_account_group_model_access
--   is the authority for routing, so losing these JSONB mirrors narrows
--   nothing, but the operator must re-save groups that relied on the mirrors
--   for display. Take a backup before running this file.

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

DROP INDEX IF EXISTS idx_ai_upstream_account_group_supported_vendors;

ALTER TABLE ai_upstream_account_group
  DROP COLUMN IF EXISTS supported_models;
ALTER TABLE ai_upstream_account_group
  DROP COLUMN IF EXISTS supported_vendors;

COMMIT;
