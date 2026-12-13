-- sdkwork:migration
-- id: 0071_upstream_account_group_vendor_code
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Roll back the vendor_code restoration from 0071. Only safe on a
--   database whose app build no longer selects the column; the current
--   builds reference it (account-group list projection, seed upserts), so
--   rolling back reintroduces the fresh-install failure 0071 repaired.
-- reversible: false
-- rollback: none
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s
-- destructive: true
-- note: Dropping vendor_code discards the single-vendor pin the seed wrote;
--   `supported_vendors` still carries the declaration, so re-applying 0071
--   backfills it. Take a backup before running this file.

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

DROP INDEX IF EXISTS idx_ai_upstream_account_group_vendor;

ALTER TABLE ai_upstream_account_group
  DROP COLUMN IF EXISTS vendor_code;

COMMIT;
