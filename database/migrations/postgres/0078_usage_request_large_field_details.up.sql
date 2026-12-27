-- sdkwork:migration
-- id: 0078_usage_request_large_field_details
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Move large per-record JSON payloads (usage pricing/attribution
--   snapshots, request-trace attribution snapshots, rating-decision pricing
--   snapshots, runtime invocation request/response/usage payloads) into 1:1
--   detail side tables so list and aggregate queries scan narrow fact rows.
--   Add denormalized scalar columns used by usage/statistics projections so
--   those readers no longer parse JSONB snapshots.
--   Expand phase only: create side tables, add scalar columns, backfill from
--   existing rows, and keep the legacy main-table columns for dual-write
--   compatibility until a later reviewed contract migration drops them.
-- reversible: true
-- rollback: down-migration (drops side tables and added scalar columns; legacy
--   main-table columns kept by the expand phase retain their data)
-- transactional: true
-- lock: exclusive (ADD COLUMN without defaults is metadata-only; code writes
--   both the legacy column and the side row during the compatibility window)
-- lock_timeout: 5s
-- statement_timeout: 300s
-- expected_table_size: ai_metering_usage, ai_metering_request_trace,
--   cloudrouter_rating_decision, and ai_runtime_invocation grow with billable
--   and interactive traffic; the backfills copy one side row per source row.
-- write_traffic_impact: the backfill reads existing rows once; new writes add
--   one detail-row upsert per source row in the same transaction.
-- observability: verify one detail row exists per source row after backfill:
--   SELECT COUNT(*) FROM ai_metering_usage u LEFT JOIN
--   ai_metering_usage_detail d ON d.usage_id = u.id WHERE d.usage_id IS NULL

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '300s';

ALTER TABLE ai_metering_usage
    ADD COLUMN IF NOT EXISTS unit_size NUMERIC(38, 12);

UPDATE ai_metering_usage
SET unit_size = COALESCE(
    CASE
        WHEN (pricing_snapshot #>> '{pricing,unitSize}') ~ '^[0-9]+(\.[0-9]+)?$'
            THEN (pricing_snapshot #>> '{pricing,unitSize}')::numeric
        ELSE NULL
    END,
    CASE
        WHEN (pricing_snapshot #>> '{unitPrice,unitSize}') ~ '^[0-9]+(\.[0-9]+)?$'
            THEN (pricing_snapshot #>> '{unitPrice,unitSize}')::numeric
        ELSE NULL
    END
)
WHERE unit_size IS NULL
  AND pricing_snapshot IS NOT NULL;

ALTER TABLE cloudrouter_rating_decision
    ADD COLUMN IF NOT EXISTS requested_model VARCHAR(256),
    ADD COLUMN IF NOT EXISTS provider_native_model VARCHAR(256),
    ADD COLUMN IF NOT EXISTS sale_multiplier NUMERIC(38, 12);

UPDATE cloudrouter_rating_decision
SET requested_model = COALESCE(
        NULLIF(requested_model, ''),
        NULLIF(pricing_snapshot #>> '{resource,requestedModel}', ''),
        NULLIF(pricing_snapshot #>> '{model,model}', '')
    ),
    provider_native_model = COALESCE(
        NULLIF(provider_native_model, ''),
        NULLIF(pricing_snapshot #>> '{resource,providerNativeModel}', ''),
        NULLIF(pricing_snapshot #>> '{model,providerNativeModel}', '')
    ),
    sale_multiplier = COALESCE(
        sale_multiplier,
        CASE
            WHEN (pricing_snapshot #>> '{pricing,saleMultiplier}') ~ '^-?[0-9]+(\.[0-9]+)?$'
                THEN (pricing_snapshot #>> '{pricing,saleMultiplier}')::numeric
            WHEN (pricing_snapshot #>> '{multipliers,sale}') ~ '^-?[0-9]+(\.[0-9]+)?$'
                THEN (pricing_snapshot #>> '{multipliers,sale}')::numeric
            ELSE NULL
        END
    );

CREATE TABLE IF NOT EXISTS ai_metering_usage_detail (
    usage_id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    pricing_snapshot JSONB,
    usage_attribution_snapshot JSONB,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ai_metering_usage_detail_tenant_scope
        CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_detail_scope
    ON ai_metering_usage_detail (tenant_id, organization_id, usage_id);

INSERT INTO ai_metering_usage_detail
    (usage_id, tenant_id, organization_id, pricing_snapshot,
     usage_attribution_snapshot, metadata, created_at, updated_at)
SELECT
    id,
    tenant_id,
    organization_id,
    pricing_snapshot,
    usage_attribution_snapshot,
    metadata,
    created_at,
    created_at
FROM ai_metering_usage
ON CONFLICT (usage_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS ai_metering_request_trace_detail (
    request_trace_id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    usage_attribution_snapshot JSONB,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ai_metering_request_trace_detail_tenant_scope
        CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_detail_scope
    ON ai_metering_request_trace_detail (tenant_id, organization_id, request_trace_id);

INSERT INTO ai_metering_request_trace_detail
    (request_trace_id, tenant_id, organization_id,
     usage_attribution_snapshot, metadata, created_at, updated_at)
SELECT
    id,
    tenant_id,
    organization_id,
    usage_attribution_snapshot,
    metadata,
    created_at,
    created_at
FROM ai_metering_request_trace
ON CONFLICT (request_trace_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS cloudrouter_rating_decision_detail (
    decision_id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    pricing_snapshot JSONB NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_cloudrouter_rating_decision_detail_tenant_scope
        CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE INDEX IF NOT EXISTS idx_cloudrouter_rating_decision_detail_scope
    ON cloudrouter_rating_decision_detail (tenant_id, organization_id, decision_id);

INSERT INTO cloudrouter_rating_decision_detail
    (decision_id, tenant_id, organization_id, pricing_snapshot,
     metadata, created_at, updated_at)
SELECT
    id,
    tenant_id,
    organization_id,
    pricing_snapshot,
    metadata,
    created_at,
    created_at
FROM cloudrouter_rating_decision
ON CONFLICT (decision_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS ai_runtime_invocation_detail (
    invocation_id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT NOT NULL,
    request_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    response_json JSONB,
    usage_json JSONB,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_ai_runtime_invocation_detail_scope
        CHECK (tenant_id > 0 AND organization_id >= 0 AND user_id > 0)
);

CREATE INDEX IF NOT EXISTS idx_ai_runtime_invocation_detail_scope
    ON ai_runtime_invocation_detail (tenant_id, organization_id, user_id, invocation_id);

INSERT INTO ai_runtime_invocation_detail
    (invocation_id, tenant_id, organization_id, user_id, request_json,
     response_json, usage_json, metadata, created_at, updated_at)
SELECT
    id,
    tenant_id,
    organization_id,
    user_id,
    request_json,
    response_json,
    usage_json,
    metadata,
    created_at,
    updated_at
FROM ai_runtime_invocation
ON CONFLICT (invocation_id) DO NOTHING;

COMMIT;
