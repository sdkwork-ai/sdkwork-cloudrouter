-- sdkwork:migration
-- id: 0072_add_upstream_supplier_supported_vendor_codes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Roll back the supplier-level supported_vendor_codes declaration:
--   drop the GIN index, the array-shape check, and the column. The
--   per-endpoint vendor_codes column (migration 0027) and
--   default_vendor_code are unaffected.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

DROP INDEX IF EXISTS idx_ai_upstream_supplier_supported_vendors;

ALTER TABLE ai_upstream_supplier
    DROP CONSTRAINT IF EXISTS ck_ai_upstream_supplier_supported_vendor_codes;

ALTER TABLE ai_upstream_supplier
    DROP COLUMN IF EXISTS supported_vendor_codes;

COMMIT;
