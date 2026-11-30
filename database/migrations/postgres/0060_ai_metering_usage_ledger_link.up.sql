-- sdkwork:migration
-- id: 0060_ai_metering_usage_ledger_link
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Persist direct many-to-many links between settled usage facts and
--   account ledger entries, including aggregate adjustments and crash recovery.
-- reversible: false
-- rollback: forward-fix
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

CREATE TABLE IF NOT EXISTS ai_metering_usage_ledger_link (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    usage_id BIGINT NOT NULL,
    settlement_id BIGINT NOT NULL,
    request_id VARCHAR(128) NOT NULL,
    ledger_entry_id VARCHAR(64) NOT NULL,
    ledger_account_id VARCHAR(64) NOT NULL,
    transaction_no VARCHAR(128) NOT NULL,
    relation_type VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_ai_metering_usage_ledger_link_uuid UNIQUE (uuid),
    CONSTRAINT uk_ai_metering_usage_ledger_link_scope UNIQUE (tenant_id, organization_id, usage_id, ledger_entry_id, relation_type),
    CONSTRAINT ck_ai_metering_usage_ledger_link_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_ai_metering_usage_ledger_link_relation CHECK (relation_type IN ('charge', 'adjustment', 'recovery'))
);

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_ledger_link_entry ON ai_metering_usage_ledger_link (tenant_id, ledger_entry_id, usage_id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_ledger_link_usage ON ai_metering_usage_ledger_link (tenant_id, organization_id, usage_id, relation_type);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_ledger_link_request ON ai_metering_usage_ledger_link (tenant_id, organization_id, request_id, relation_type);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_ledger_link_settlement ON ai_metering_usage_ledger_link (tenant_id, organization_id, settlement_id, usage_id);

COMMIT;
