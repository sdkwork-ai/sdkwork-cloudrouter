-- sdkwork:migration
-- id: 0072_add_upstream_supplier_supported_vendor_codes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Add the supplier-level supported-vendor declaration
--   `supported_vendor_codes` (JSONB array of vendor codes) to
--   ai_upstream_supplier, mirroring ai_upstream_account_group.supported_vendors:
--   an official supplier declares exactly its own vendor (the row's
--   default_vendor_code), while a relay supplier declares every official
--   vendor it can serve (multi-select). This is the supplier-level capability
--   declaration; the per-endpoint vendor_codes column (migration 0027) stays
--   the finer-grained routing binding, and the service layer rejects an
--   official declaration that disagrees with default_vendor_code and
--   normalizes relay declarations (trimmed, lowercased, deduplicated,
--   bounded). An empty array means "not declared" for backwards
--   compatibility with rows created before this migration.
--   Backfill derives the declaration from existing facts: official rows from
--   default_vendor_code, relay rows from the union of their endpoints'
--   vendor_codes plus default_vendor_code when present.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight (ADD COLUMN with a constant default is metadata-only;
--   the GIN index build takes SHARE on a small table)
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE ai_upstream_supplier
    ADD COLUMN IF NOT EXISTS supported_vendor_codes JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE ai_upstream_supplier
    ADD CONSTRAINT ck_ai_upstream_supplier_supported_vendor_codes
    CHECK (jsonb_typeof(supported_vendor_codes) = 'array');

CREATE INDEX IF NOT EXISTS idx_ai_upstream_supplier_supported_vendors
    ON ai_upstream_supplier USING GIN (supported_vendor_codes);

-- Official suppliers serve exactly their own vendor.
UPDATE ai_upstream_supplier
   SET supported_vendor_codes = jsonb_build_array(default_vendor_code)
 WHERE supported_vendor_codes = '[]'::jsonb
   AND supplier_type = 'official'
   AND default_vendor_code IS NOT NULL
   AND default_vendor_code <> '';

-- Relay suppliers serve the union of their endpoints' vendors plus the
-- declared default vendor when one is set.
UPDATE ai_upstream_supplier AS supplier
   SET supported_vendor_codes = COALESCE(endpoint_vendors.codes, '[]'::jsonb)
                              || CASE
                                     WHEN supplier.default_vendor_code IS NOT NULL
                                      AND supplier.default_vendor_code <> ''
                                      AND NOT (COALESCE(endpoint_vendors.codes, '[]'::jsonb)
                                               @> jsonb_build_array(supplier.default_vendor_code))
                                     THEN jsonb_build_array(supplier.default_vendor_code)
                                     ELSE '[]'::jsonb
                                 END
  FROM (
        SELECT endpoint.supplier_id,
               endpoint.tenant_id,
               endpoint.organization_id,
               jsonb_agg(DISTINCT code) AS codes
          FROM ai_upstream_supplier_endpoint AS endpoint,
               LATERAL jsonb_array_elements_text(
                   CASE WHEN jsonb_typeof(endpoint.vendor_codes) = 'array'
                        THEN endpoint.vendor_codes
                        ELSE '[]'::jsonb
                   END) AS code
         WHERE code <> ''
         GROUP BY endpoint.supplier_id, endpoint.tenant_id, endpoint.organization_id
       ) AS endpoint_vendors
 WHERE supplier.id = endpoint_vendors.supplier_id
   AND supplier.tenant_id = endpoint_vendors.tenant_id
   AND supplier.organization_id = endpoint_vendors.organization_id
   AND supplier.supported_vendor_codes = '[]'::jsonb
   AND supplier.supplier_type = 'relay';

UPDATE ai_upstream_supplier
   SET supported_vendor_codes = jsonb_build_array(default_vendor_code)
 WHERE supported_vendor_codes = '[]'::jsonb
   AND supplier_type = 'relay'
   AND default_vendor_code IS NOT NULL
   AND default_vendor_code <> '';

COMMIT;
