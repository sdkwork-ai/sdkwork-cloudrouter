-- sdkwork:migration
-- id: 0086_model_provider_group_name
-- engine: postgres
-- module: cloudrouter
-- purpose: Revert the client model-group display-name table.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP TABLE IF EXISTS ai_model_provider_group_name;

COMMIT;
