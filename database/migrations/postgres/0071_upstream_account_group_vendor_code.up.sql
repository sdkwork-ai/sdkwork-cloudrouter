-- sdkwork:migration
-- id: 0071_upstream_account_group_vendor_code
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Restore `ai_upstream_account_group.vendor_code`, dropped when the
--   2026-12-02 baseline fold (b4057b9e1) regenerated
--   0001_cloudrouter_baseline.sql from the migration chain: the pre-fold
--   baseline declared the column plus idx_ai_upstream_account_group_vendor,
--   but no migration ever added it (it was baseline-only), so the fold lost
--   it silently. Databases provisioned from the folded baseline therefore
--   lack the column while `app_routing_read_store` selects it
--   (`/app/v3/api/ai/routing/account_groups` fails outright) and the seed
--   coverage gate derives vendor membership from it. Older databases keep
--   the column from the pre-fold baseline and are unaffected.
--   The backfill derives the single-vendor pin from `supported_vendors`
--   for rows the bundled seed created; multi-vendor and admin-created
--   groups keep NULL (the admin surface no longer writes this column, and
--   `supported_vendors` remains the declaration authority).
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight (nullable ADD COLUMN is metadata-only; the index build
--   takes SHARE on a small table)
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_upstream_account_group
  ADD COLUMN IF NOT EXISTS vendor_code VARCHAR(64);

CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_group_vendor
  ON ai_upstream_account_group (tenant_id, organization_id, vendor_code, status, id);

UPDATE ai_upstream_account_group
   SET vendor_code = supported_vendors->>0
 WHERE vendor_code IS NULL
   AND jsonb_typeof(supported_vendors) = 'array'
   AND jsonb_array_length(supported_vendors) = 1;

COMMIT;
