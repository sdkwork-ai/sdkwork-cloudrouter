-- sdkwork:migration
-- id: 0061_account_group_support_scope
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Bring existing deployments onto the account-group support scope
--   declared by the baseline DDL (commit 499a98aa7). Fresh installs already
--   carry these columns in 0001_cloudrouter_baseline.sql; this additive step
--   only repairs databases created before that declaration.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_upstream_account_group
  ADD COLUMN IF NOT EXISTS supported_vendors JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE ai_upstream_account_group
  ADD COLUMN IF NOT EXISTS supported_models JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_supported_vendors
  ON ai_upstream_account_group (supported_vendors);

COMMIT;
