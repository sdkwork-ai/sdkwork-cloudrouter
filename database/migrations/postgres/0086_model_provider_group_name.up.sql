-- sdkwork:migration
-- id: 0086_model_provider_group_name
-- engine: postgres
-- module: cloudrouter
-- purpose: Store customizable, localized client model-group display names per
--   organization and provider key, decoupling client model-group naming from
--   upstream supplier and routing account-group names.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

CREATE TABLE IF NOT EXISTS ai_model_provider_group_name (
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
    provider_key VARCHAR(64) NOT NULL,
    display_name VARCHAR(128) NOT NULL,
    display_name_i18n JSONB NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT ck_ai_model_provider_group_name_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_ai_model_provider_group_name_key CHECK (provider_key ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
    CONSTRAINT ck_ai_model_provider_group_name_display CHECK (char_length(trim(display_name)) BETWEEN 1 AND 128)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_model_provider_group_name_scope
    ON ai_model_provider_group_name (tenant_id, organization_id, provider_key)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_ai_model_provider_group_name_scope
    ON ai_model_provider_group_name (tenant_id, organization_id, status, provider_key)
    WHERE deleted_at IS NULL;

COMMIT;
