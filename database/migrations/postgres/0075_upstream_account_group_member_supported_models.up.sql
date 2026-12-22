-- sdkwork:migration
-- id: 0075_upstream_account_group_member_supported_models
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Add an optional per-membership supported model list
--   (`supported_models`, JSONB array of {vendorCode, models}) to
--   ai_upstream_account_group_member. It reuses the account group
--   `supported_models` shape: an entry with an empty models array supports
--   every model of that vendor, and an empty array (the default) means the
--   membership does not narrow its account. When configured it overrides the
--   group-level supported model list for that account in that group; when
--   absent the group declaration stays the fallback.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight (ADD COLUMN with a constant default is metadata-only)
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_upstream_account_group_member
    ADD COLUMN IF NOT EXISTS supported_models JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE ai_upstream_account_group_member
    ADD CONSTRAINT ck_ai_upstream_account_group_member_supported_models
    CHECK (jsonb_typeof(supported_models) = 'array');

COMMIT;
