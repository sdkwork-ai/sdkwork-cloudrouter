-- sdkwork:migration
-- id: 0069_ai_collection_catalog_media
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Revert the ai_collection catalog cover and screenshot columns.
-- reversible: true
-- rollback: up-migration
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

ALTER TABLE ai_collection
    DROP CONSTRAINT IF EXISTS ck_ai_collection_screenshot_refs_array;

ALTER TABLE ai_collection
    DROP COLUMN IF EXISTS screenshot_refs;

ALTER TABLE ai_collection
    DROP COLUMN IF EXISTS cover_ref;

COMMIT;
