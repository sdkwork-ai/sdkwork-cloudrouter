-- sdkwork:migration
-- id: 0082_model_provider_setting
-- engine: postgres
-- module: cloudrouter
-- purpose: Revert the organization model-provider download strategy table.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP TABLE IF EXISTS ai_model_provider_setting;

COMMIT;
