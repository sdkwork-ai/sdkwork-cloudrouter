-- sdkwork:migration
-- id: 0069_ai_collection_catalog_media
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Give the AI capability collection ("合集") catalog first-class
--   cover and screenshot media so the admin console can present a collection
--   card the same way the app store presents an app listing.
--
--     * `cover_ref`       -- one catalog cover reference (sdkwork-drive URI or
--       absolute http(s) URL), shown on the collection card and the admin list.
--     * `screenshot_refs` -- ordered preview images (App Store style), capped
--       by the write contract at 8 entries. JSONB keeps the order and the
--       reference shape without a second table for a bounded list.
--
--   Both columns are additive with defaults, so existing rows keep an empty
--   cover and no screenshots; no backfill is required. The array shape is
--   pinned so a malformed JSON value cannot bypass the handler validation.
--   The constraint is dropped before it is re-added so replaying the
--   migration against a baseline-built database is a no-op instead of a
--   duplicate-constraint failure.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: exclusive (ADD COLUMN with a constant default is a metadata-only change
--   on PostgreSQL 11+; the constraint validation is a single table scan)
-- lock_timeout: 2s
-- statement_timeout: 30s
-- expected_table_size: ai_collection stores one row per curated collection;
--   expect thousands per large tenant, not millions.
-- write_traffic_impact: one short ACCESS EXCLUSIVE window per ALTER; the
--   CHECK constraint scan is a single pass.
-- observability: verify with `SELECT COUNT(*) FROM ai_collection WHERE
--   jsonb_typeof(screenshot_refs) <> 'array'` (must be 0) after the migration.

BEGIN;

ALTER TABLE ai_collection
    ADD COLUMN IF NOT EXISTS cover_ref VARCHAR(512) NOT NULL DEFAULT '';

ALTER TABLE ai_collection
    ADD COLUMN IF NOT EXISTS screenshot_refs JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE ai_collection
    DROP CONSTRAINT IF EXISTS ck_ai_collection_screenshot_refs_array;

ALTER TABLE ai_collection
    ADD CONSTRAINT ck_ai_collection_screenshot_refs_array CHECK (
        jsonb_typeof(screenshot_refs) = 'array'
    );

COMMIT;
