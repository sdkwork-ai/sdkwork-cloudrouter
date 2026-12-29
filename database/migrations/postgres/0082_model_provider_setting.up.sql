-- sdkwork:migration
-- id: 0082_model_provider_setting
-- engine: postgres
-- module: cloudrouter
-- purpose: Store the organization client model-provider download strategy
--   (organization-pool single provider or per-upstream providers).
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

CREATE TABLE IF NOT EXISTS ai_model_provider_setting (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    data_scope INTEGER NOT NULL DEFAULT 0,
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMPTZ,
    deleted_by BIGINT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    download_strategy VARCHAR(32) NOT NULL DEFAULT 'organization_pool',
    CONSTRAINT ck_ai_model_provider_setting_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_model_provider_setting_strategy CHECK (download_strategy IN ('organization_pool', 'per_upstream'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_provider_setting_scope
    ON ai_model_provider_setting (tenant_id, organization_id)
    WHERE deleted_at IS NULL;

COMMIT;
