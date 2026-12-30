-- Generated from docs/schema-registry/sdkwork-cloudrouter.tables.yaml.
-- Registry version: 0.5.0.
-- Registry SHA-256: fc728f7a95045d601d4435633c8fd8f7633ca815f86f64bcf12031566531883f.
-- Dialect: postgres.
-- Materialize: python -B -m tools.schema_compiler --dialect postgres --materialize.
-- Do not edit by hand; update Schema Registry and regenerate.

CREATE TABLE IF NOT EXISTS cloudrouter_pricing_plan (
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
    plan_code VARCHAR(96) NOT NULL,
    plan_name VARCHAR(256) NOT NULL,
    base_price_side VARCHAR(32) NOT NULL,
    currency_code VARCHAR(10) NOT NULL,
    fallback_policy VARCHAR(32) NOT NULL,
    rounding_mode VARCHAR(32) NOT NULL,
    minimum_charge_amount NUMERIC(38, 12) NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_cloudrouter_pricing_plan_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_cloudrouter_pricing_plan_minimum CHECK (minimum_charge_amount >= 0),
    CONSTRAINT ck_cloudrouter_pricing_plan_interval CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT ck_cloudrouter_pricing_plan_base_side CHECK (base_price_side IN ('official_reference', 'upstream_cost', 'customer_charge', 'internal_transfer')),
    CONSTRAINT ck_cloudrouter_pricing_plan_fallback CHECK (fallback_policy = 'fail_closed'),
    CONSTRAINT ck_cloudrouter_pricing_plan_rounding CHECK (rounding_mode IN ('half_up', 'half_even', 'up', 'down')),
    CONSTRAINT ck_cloudrouter_pricing_plan_currency CHECK (currency_code ~ '^[A-Z]{3}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_plan_uuid ON cloudrouter_pricing_plan (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_plan_scope_id ON cloudrouter_pricing_plan (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_plan_code ON cloudrouter_pricing_plan (tenant_id, organization_id, plan_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_pricing_plan_scope_reference ON cloudrouter_pricing_plan (tenant_id, organization_id, id);

CREATE TABLE IF NOT EXISTS cloudrouter_account_rate_card (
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
    subject_type VARCHAR(32) NOT NULL,
    subject_id BIGINT,
    subject_code VARCHAR(160),
    pricing_plan_tenant_id BIGINT NOT NULL,
    pricing_plan_organization_id BIGINT NOT NULL,
    pricing_plan_id BIGINT NOT NULL,
    priority INTEGER NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_cloudrouter_account_rate_card_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_cloudrouter_account_rate_card_plan FOREIGN KEY (pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id) REFERENCES cloudrouter_pricing_plan (tenant_id, organization_id, id),
    CONSTRAINT ck_cloudrouter_account_rate_card_subject CHECK ((subject_id IS NOT NULL AND subject_code IS NULL) OR (subject_id IS NULL AND subject_code IS NOT NULL)),
    CONSTRAINT ck_cloudrouter_account_rate_card_subject_type CHECK (subject_type IN ('default', 'api_key', 'account_group', 'account', 'user', 'organization')),
    CONSTRAINT ck_cloudrouter_account_rate_card_interval CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_account_rate_card_uuid ON cloudrouter_account_rate_card (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_account_rate_card_scope_id ON cloudrouter_account_rate_card (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_account_rate_card_subject_id ON cloudrouter_account_rate_card (tenant_id, organization_id, subject_type, subject_id, pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id) WHERE subject_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_account_rate_card_subject_code ON cloudrouter_account_rate_card (tenant_id, organization_id, subject_type, subject_code, pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id) WHERE subject_code IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_account_rate_card_scope_reference ON cloudrouter_account_rate_card (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_account_rate_card_resolve ON cloudrouter_account_rate_card (tenant_id, organization_id, subject_type, subject_id, status, priority, effective_from, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_account_rate_card_code ON cloudrouter_account_rate_card (tenant_id, organization_id, subject_type, subject_code, status, priority, effective_from, id);

CREATE TABLE IF NOT EXISTS cloudrouter_catalog_generation (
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
    config_scope VARCHAR(64) NOT NULL,
    partition_key VARCHAR(256) NOT NULL DEFAULT '',
    generation BIGINT NOT NULL DEFAULT 0,
    changed_by VARCHAR(128),
    changed_reason VARCHAR(256),
    CONSTRAINT ck_cloudrouter_catalog_generation_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_cloudrouter_catalog_generation_scope CHECK (BTRIM(config_scope) <> ''),
    CONSTRAINT ck_cloudrouter_catalog_generation_non_negative CHECK (generation >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_catalog_generation ON cloudrouter_catalog_generation (config_scope, partition_key) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_catalog_generation_uuid ON cloudrouter_catalog_generation (uuid) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS cloudrouter_usage_measurement (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    idempotency_key VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    invocation_id VARCHAR(128) NOT NULL,
    measurement_key VARCHAR(160) NOT NULL,
    api_key_id BIGINT,
    account_id BIGINT,
    product_code VARCHAR(160) NOT NULL,
    operation_code VARCHAR(160) NOT NULL,
    meter_code VARCHAR(96) NOT NULL,
    vendor_code VARCHAR(64) NOT NULL,
    provider_code VARCHAR(64),
    region_code VARCHAR(64),
    catalog_key VARCHAR(256),
    quantity NUMERIC(38, 12) NOT NULL,
    unit_code VARCHAR(64) NOT NULL,
    measurement_source VARCHAR(32) NOT NULL,
    dimensions_json JSONB NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_cloudrouter_usage_measurement_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT ck_cloudrouter_usage_measurement_quantity CHECK (quantity >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_usage_measurement_scope_id ON cloudrouter_usage_measurement (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_usage_measurement_idempotency ON cloudrouter_usage_measurement (tenant_id, organization_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_usage_measurement_line ON cloudrouter_usage_measurement (tenant_id, organization_id, invocation_id, measurement_key);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_usage_measurement_rating ON cloudrouter_usage_measurement (tenant_id, organization_id, status, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_usage_measurement_subject ON cloudrouter_usage_measurement (tenant_id, organization_id, user_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_usage_measurement_retention ON cloudrouter_usage_measurement (retention_until, id);

CREATE TABLE IF NOT EXISTS cloudrouter_pricing_rule (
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
    pricing_plan_id BIGINT NOT NULL,
    rule_code VARCHAR(96) NOT NULL,
    product_code VARCHAR(160),
    operation_code VARCHAR(160),
    meter_code VARCHAR(96),
    provider_code VARCHAR(64),
    region_code VARCHAR(64),
    catalog_key VARCHAR(256),
    formula_mode VARCHAR(32) NOT NULL,
    multiplier NUMERIC(38, 12) NOT NULL,
    markup_amount NUMERIC(38, 12) NOT NULL,
    unit_price_override NUMERIC(38, 12),
    conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
    schedule JSONB,
    priority INTEGER NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_cloudrouter_pricing_rule_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_cloudrouter_pricing_rule_plan FOREIGN KEY (tenant_id, organization_id, pricing_plan_id) REFERENCES cloudrouter_pricing_plan (tenant_id, organization_id, id),
    CONSTRAINT ck_cloudrouter_pricing_rule_amounts CHECK (multiplier >= 0 AND markup_amount >= 0 AND (unit_price_override IS NULL OR unit_price_override >= 0)),
    CONSTRAINT ck_cloudrouter_pricing_rule_formula CHECK ((formula_mode = 'multiplier_markup' AND unit_price_override IS NULL) OR (formula_mode = 'unit_price_override' AND unit_price_override IS NOT NULL AND multiplier = 1 AND markup_amount = 0)),
    CONSTRAINT ck_cloudrouter_pricing_rule_conditions_json CHECK (jsonb_typeof(conditions) = 'array'),
    CONSTRAINT ck_cloudrouter_pricing_rule_schedule_json CHECK (schedule IS NULL OR jsonb_typeof(schedule) = 'object'),
    CONSTRAINT ck_cloudrouter_pricing_rule_interval CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_rule_uuid ON cloudrouter_pricing_rule (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_rule_scope_id ON cloudrouter_pricing_rule (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_rule_plan_id ON cloudrouter_pricing_rule (id, pricing_plan_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_pricing_rule_code ON cloudrouter_pricing_rule (tenant_id, organization_id, pricing_plan_id, rule_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_pricing_rule_plan_reference ON cloudrouter_pricing_rule (id, pricing_plan_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_pricing_rule_scope_plan_reference ON cloudrouter_pricing_rule (tenant_id, organization_id, id, pricing_plan_id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_pricing_rule_resolve ON cloudrouter_pricing_rule (tenant_id, organization_id, pricing_plan_id, product_code, operation_code, meter_code, provider_code, region_code, status, priority, id);

CREATE TABLE IF NOT EXISTS cloudrouter_rating_decision (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    idempotency_key VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    invocation_id VARCHAR(128) NOT NULL,
    measurement_id BIGINT NOT NULL,
    decision_status VARCHAR(32) NOT NULL,
    billability VARCHAR(32) NOT NULL,
    reason_code VARCHAR(96) NOT NULL,
    strategy_code VARCHAR(32),
    calculation_mode VARCHAR(32),
    charge_timing VARCHAR(32),
    quantity_aggregation VARCHAR(32),
    price_book_tenant_id BIGINT,
    price_book_organization_id BIGINT,
    price_book_id BIGINT,
    rate_id BIGINT,
    account_rate_card_tenant_id BIGINT,
    account_rate_card_organization_id BIGINT,
    account_rate_card_id BIGINT,
    pricing_plan_tenant_id BIGINT,
    pricing_plan_organization_id BIGINT,
    pricing_plan_id BIGINT,
    pricing_rule_id BIGINT,
    measured_quantity NUMERIC(38, 12) NOT NULL,
    rated_quantity NUMERIC(38, 12) NOT NULL,
    unit_size NUMERIC(38, 12),
    reference_unit_price NUMERIC(38, 12),
    cost_unit_price NUMERIC(38, 12),
    unit_price NUMERIC(38, 12),
    reference_amount NUMERIC(38, 12),
    cost_amount NUMERIC(38, 12),
    amount NUMERIC(38, 12),
    currency_code VARCHAR(10),
    billing_components JSONB NOT NULL,
    pricing_snapshot JSONB NOT NULL,
    requested_model VARCHAR(256),
    provider_native_model VARCHAR(256),
    sale_multiplier NUMERIC(38, 12),
    pricing_layer VARCHAR(32),
    decided_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_cloudrouter_rating_decision_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_cloudrouter_rating_decision_measurement FOREIGN KEY (tenant_id, organization_id, measurement_id) REFERENCES cloudrouter_usage_measurement (tenant_id, organization_id, id),
    CONSTRAINT fk_cloudrouter_rating_decision_book FOREIGN KEY (price_book_tenant_id, price_book_organization_id, price_book_id) REFERENCES pricing_price_book (tenant_id, organization_id, id),
    CONSTRAINT fk_cloudrouter_rating_decision_rate FOREIGN KEY (price_book_tenant_id, price_book_organization_id, rate_id, price_book_id) REFERENCES pricing_rate (tenant_id, organization_id, id, price_book_id),
    CONSTRAINT fk_cloudrouter_rating_decision_rate_card FOREIGN KEY (account_rate_card_tenant_id, account_rate_card_organization_id, account_rate_card_id) REFERENCES cloudrouter_account_rate_card (tenant_id, organization_id, id),
    CONSTRAINT fk_cloudrouter_rating_decision_plan FOREIGN KEY (pricing_plan_tenant_id, pricing_plan_organization_id, pricing_plan_id) REFERENCES cloudrouter_pricing_plan (tenant_id, organization_id, id),
    CONSTRAINT fk_cloudrouter_rating_decision_rule FOREIGN KEY (pricing_plan_tenant_id, pricing_plan_organization_id, pricing_rule_id, pricing_plan_id) REFERENCES cloudrouter_pricing_rule (tenant_id, organization_id, id, pricing_plan_id),
    CONSTRAINT ck_cloudrouter_rating_decision_quantity CHECK (measured_quantity >= 0 AND rated_quantity >= 0),
    CONSTRAINT ck_cloudrouter_rating_decision_status CHECK (decision_status IN ('rated', 'non_chargeable', 'unrated')),
    CONSTRAINT ck_cloudrouter_rating_decision_billability CHECK (billability IN ('chargeable', 'free', 'not_applicable', 'unknown')),
    CONSTRAINT ck_cloudrouter_rating_decision_strategy CHECK (strategy_code IS NULL OR strategy_code IN ('flat_fee', 'token_usage', 'api_call', 'image_quantity', 'duration', 'unit_quantity', 'graduated_tier', 'volume_tier', 'formula')),
    CONSTRAINT ck_cloudrouter_rating_decision_calculation_mode CHECK (calculation_mode IS NULL OR calculation_mode IN ('per_unit', 'flat', 'graduated', 'volume', 'formula')),
    CONSTRAINT ck_cloudrouter_rating_decision_rate_identity CHECK ((price_book_tenant_id IS NULL AND price_book_organization_id IS NULL AND price_book_id IS NULL AND rate_id IS NULL) OR (price_book_tenant_id IS NOT NULL AND price_book_organization_id IS NOT NULL AND price_book_id IS NOT NULL AND rate_id IS NOT NULL)),
    CONSTRAINT ck_cloudrouter_rating_decision_rate_card_identity CHECK ((account_rate_card_tenant_id IS NULL AND account_rate_card_organization_id IS NULL AND account_rate_card_id IS NULL) OR (account_rate_card_tenant_id IS NOT NULL AND account_rate_card_organization_id IS NOT NULL AND account_rate_card_id IS NOT NULL)),
    CONSTRAINT ck_cloudrouter_rating_decision_plan_identity CHECK ((pricing_plan_tenant_id IS NULL AND pricing_plan_organization_id IS NULL AND pricing_plan_id IS NULL AND pricing_rule_id IS NULL) OR (pricing_plan_tenant_id IS NOT NULL AND pricing_plan_organization_id IS NOT NULL AND pricing_plan_id IS NOT NULL AND pricing_rule_id IS NOT NULL)),
    CONSTRAINT ck_cloudrouter_rating_decision_layer CHECK (pricing_layer IS NULL OR pricing_layer IN ('plan_reference', 'plan_rule', 'group_resource', 'group_multiplier')),
    CONSTRAINT ck_cloudrouter_rating_decision_amount CHECK ((decision_status = 'rated' AND billability = 'chargeable' AND reference_unit_price IS NOT NULL AND reference_unit_price >= 0 AND (cost_unit_price IS NULL OR cost_unit_price >= 0) AND unit_price IS NOT NULL AND unit_price >= 0 AND reference_amount IS NOT NULL AND reference_amount >= 0 AND (cost_amount IS NULL OR cost_amount >= 0) AND amount IS NOT NULL AND amount >= 0 AND currency_code IS NOT NULL AND unit_size > 0 AND strategy_code IS NOT NULL AND calculation_mode IS NOT NULL AND price_book_id IS NOT NULL AND rate_id IS NOT NULL AND pricing_plan_id IS NOT NULL AND pricing_rule_id IS NOT NULL) OR (decision_status = 'non_chargeable' AND billability IN ('free', 'not_applicable') AND reference_amount IS NULL AND cost_amount IS NULL AND amount IS NULL AND currency_code IS NULL AND price_book_id IS NOT NULL AND rate_id IS NOT NULL) OR (decision_status = 'unrated' AND billability IN ('chargeable', 'unknown') AND reference_amount IS NULL AND cost_amount IS NULL AND amount IS NULL AND currency_code IS NULL)),
    CONSTRAINT ck_cloudrouter_rating_decision_currency CHECK (currency_code IS NULL OR currency_code ~ '^[A-Z]{3}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_rating_decision_scope_id ON cloudrouter_rating_decision (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_rating_decision_idempotency ON cloudrouter_rating_decision (tenant_id, organization_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_rating_decision_measurement ON cloudrouter_rating_decision (tenant_id, organization_id, measurement_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cloudrouter_rating_decision_scope_reference ON cloudrouter_rating_decision (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_rating_decision_invocation ON cloudrouter_rating_decision (tenant_id, organization_id, invocation_id, decision_status, decided_at, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_rating_decision_retention ON cloudrouter_rating_decision (retention_until, id);

CREATE TABLE IF NOT EXISTS cloudrouter_charge_line (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    idempotency_key VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    invocation_id VARCHAR(128) NOT NULL,
    rating_decision_id BIGINT NOT NULL,
    account_id BIGINT,
    charge_status VARCHAR(32) NOT NULL,
    product_code VARCHAR(160) NOT NULL,
    operation_code VARCHAR(160) NOT NULL,
    meter_code VARCHAR(96) NOT NULL,
    quantity NUMERIC(38, 12) NOT NULL,
    reference_amount NUMERIC(38, 12) NOT NULL,
    cost_amount NUMERIC(38, 12) NOT NULL,
    amount NUMERIC(38, 12) NOT NULL,
    currency_code VARCHAR(10) NOT NULL,
    charged_at TIMESTAMPTZ NOT NULL,
    settlement_id BIGINT,
    settled_at TIMESTAMPTZ,
    debit_points BIGINT,
    original_currency_amount NUMERIC(38, 12),
    original_currency_code VARCHAR(10),
    CONSTRAINT ck_cloudrouter_charge_line_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0),
    CONSTRAINT fk_cloudrouter_charge_line_decision FOREIGN KEY (tenant_id, organization_id, rating_decision_id) REFERENCES cloudrouter_rating_decision (tenant_id, organization_id, id),
    CONSTRAINT ck_cloudrouter_charge_line_amount CHECK (quantity > 0 AND reference_amount >= 0 AND cost_amount >= 0 AND amount > 0),
    CONSTRAINT ck_cloudrouter_charge_line_status CHECK (charge_status IN ('rated', 'pending', 'settled', 'reversed', 'failed')),
    CONSTRAINT ck_cloudrouter_charge_line_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_cloudrouter_charge_line_settlement CHECK ((settlement_id IS NULL AND settled_at IS NULL) OR (settlement_id IS NOT NULL AND settled_at IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_charge_line_scope_id ON cloudrouter_charge_line (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_charge_line_idempotency ON cloudrouter_charge_line (tenant_id, organization_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_charge_line_decision ON cloudrouter_charge_line (tenant_id, organization_id, rating_decision_id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_dashboard ON cloudrouter_charge_line (tenant_id, organization_id, user_id, charge_status, charged_at, invocation_id, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_settlement ON cloudrouter_charge_line (tenant_id, organization_id, charge_status, settled_at, id);
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_retention ON cloudrouter_charge_line (retention_until, id);

CREATE TABLE IF NOT EXISTS cloudrouter_group_resource_price (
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
    account_group_id BIGINT NOT NULL,
    account_group_code_snapshot VARCHAR(64) NOT NULL,
    resource_type VARCHAR(32) NOT NULL,
    catalog_key VARCHAR(256) NOT NULL,
    operation_code VARCHAR(160) NOT NULL,
    meter_code VARCHAR(96) NOT NULL,
    region_code VARCHAR(64) NOT NULL,
    provider_code VARCHAR(64) NOT NULL DEFAULT '',
    price_mode VARCHAR(24) NOT NULL,
    multiplier NUMERIC(38, 12) NOT NULL DEFAULT 1,
    markup_amount NUMERIC(38, 12) NOT NULL DEFAULT 0,
    unit_price_override NUMERIC(38, 12),
    currency_code VARCHAR(10) NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    billing_time_zone VARCHAR(64) NOT NULL DEFAULT '',
    billing_peak_windows JSONB NOT NULL DEFAULT '[]'::jsonb,
    billing_holiday_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
    CONSTRAINT ck_cloudrouter_group_resource_price_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_cloudrouter_group_resource_price_group FOREIGN KEY (tenant_id, organization_id, account_group_id) REFERENCES ai_upstream_account_group (tenant_id, organization_id, id),
    CONSTRAINT ck_cloudrouter_group_resource_price_resource_type CHECK (resource_type IN ('model', 'image', 'video', 'api', 'audio', 'other')),
    CONSTRAINT ck_cloudrouter_group_resource_price_mode CHECK (price_mode IN ('multiplier', 'markup', 'unit_price', 'free')),
    CONSTRAINT ck_cloudrouter_group_resource_price_payload CHECK ((price_mode = 'multiplier' AND multiplier > 0 AND markup_amount = 0 AND unit_price_override IS NULL) OR (price_mode = 'markup' AND multiplier = 1 AND markup_amount >= 0 AND unit_price_override IS NULL) OR (price_mode = 'unit_price' AND multiplier = 1 AND markup_amount = 0 AND unit_price_override > 0) OR (price_mode = 'free' AND multiplier = 1 AND markup_amount = 0 AND unit_price_override = 0)),
    CONSTRAINT ck_cloudrouter_group_resource_price_interval CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT ck_cloudrouter_group_resource_price_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_cloudrouter_group_resource_price_target CHECK (BTRIM(catalog_key) <> '' AND BTRIM(operation_code) <> '' AND BTRIM(meter_code) <> '' AND BTRIM(region_code) <> '' AND BTRIM(account_group_code_snapshot) <> ''),
    CONSTRAINT ck_cloudrouter_group_resource_price_time_zone CHECK (billing_time_zone = '' OR (billing_time_zone ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$' AND CHAR_LENGTH(billing_time_zone) <= 64)),
    CONSTRAINT ck_cloudrouter_group_resource_price_schedule_shape CHECK (JSONB_TYPEOF(billing_peak_windows) = 'array' AND JSONB_TYPEOF(billing_holiday_dates) = 'array')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_group_resource_price_uuid ON cloudrouter_group_resource_price (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_group_resource_price_scope_id ON cloudrouter_group_resource_price (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cloudrouter_group_resource_price_target ON cloudrouter_group_resource_price (tenant_id, organization_id, account_group_id, catalog_key, operation_code, meter_code, region_code, provider_code) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_cloudrouter_group_resource_price_resolve ON cloudrouter_group_resource_price (tenant_id, organization_id, account_group_id, resource_type, catalog_key, meter_code, status, effective_from, id);

CREATE TABLE IF NOT EXISTS cloudrouter_rating_decision_detail (
    decision_id BIGINT NOT NULL PRIMARY KEY,
    tenant_id BIGINT NOT NULL,
    organization_id BIGINT NOT NULL DEFAULT 0,
    pricing_snapshot JSONB NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_cloudrouter_rating_decision_detail_tenant_scope CHECK (tenant_id > 0 AND organization_id >= 0)
);

CREATE INDEX IF NOT EXISTS idx_cloudrouter_rating_decision_detail_scope ON cloudrouter_rating_decision_detail (tenant_id, organization_id, decision_id);


-- runtime objects from migrations/postgres/0009_cloudrouter_billing_runtime_objects_reconcile.up.sql
-- Restore the runtime function/trigger objects that the generated
-- cloudrouter-billing baseline omitted while baseline coverage recorded
-- migrations 0002/0004/0007/0008 as already applied.
CREATE OR REPLACE FUNCTION cloudrouter_validate_pricing_rule_payload()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    item JSONB;
    window_item JSONB;
    day_item JSONB;
    item_operator TEXT;
    item_code TEXT;
    seen_codes TEXT[] := ARRAY[]::TEXT[];
    start_time TIME;
    end_time TIME;
    end_day_offset INTEGER;
BEGIN
    IF jsonb_array_length(NEW.conditions) > 32 THEN
        RAISE EXCEPTION 'cloudrouter_pricing_rule.conditions supports at most 32 conditions';
    END IF;
    FOR item IN SELECT value FROM jsonb_array_elements(NEW.conditions)
    LOOP
        IF jsonb_typeof(item) <> 'object'
            OR (SELECT COUNT(*) FROM jsonb_object_keys(item)) <> 3
            OR jsonb_typeof(item->'dimensionCode') <> 'string'
            OR BTRIM(item->>'dimensionCode') = ''
            OR LENGTH(item->>'dimensionCode') > 96
            OR jsonb_typeof(item->'operatorCode') <> 'string'
            OR NOT (item ? 'value')
            OR jsonb_typeof(item->'value') = 'null'
        THEN
            RAISE EXCEPTION 'cloudrouter_pricing_rule.conditions contains an invalid condition object';
        END IF;
        item_operator := item->>'operatorCode';
        IF item_operator NOT IN ('exists', 'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'not_in') THEN
            RAISE EXCEPTION 'cloudrouter_pricing_rule.conditions contains unsupported operator %', item_operator;
        END IF;
        IF item_operator = 'exists' AND jsonb_typeof(item->'value') <> 'boolean' THEN
            RAISE EXCEPTION 'exists condition value must be boolean';
        ELSIF item_operator IN ('in', 'not_in') AND (
            jsonb_typeof(item->'value') <> 'array'
            OR jsonb_array_length(item->'value') = 0
            OR jsonb_array_length(item->'value') > 64
            OR EXISTS (
                SELECT 1 FROM jsonb_array_elements(item->'value') member
                WHERE jsonb_typeof(member) NOT IN ('string', 'number', 'boolean')
            )
        ) THEN
            RAISE EXCEPTION '% condition value must be a non-empty scalar array of at most 64 values', item_operator;
        ELSIF item_operator IN ('gt', 'gte', 'lt', 'lte')
            AND jsonb_typeof(item->'value') NOT IN ('string', 'number')
        THEN
            RAISE EXCEPTION '% condition value must be a numeric string or number', item_operator;
        ELSIF item_operator IN ('eq', 'neq')
            AND jsonb_typeof(item->'value') NOT IN ('string', 'number', 'boolean')
        THEN
            RAISE EXCEPTION '% condition value must be scalar', item_operator;
        END IF;
    END LOOP;

    IF NEW.schedule IS NULL THEN
        RETURN NEW;
    END IF;
    IF jsonb_typeof(NEW.schedule->'timeZone') <> 'string'
        OR BTRIM(NEW.schedule->>'timeZone') = ''
        OR LENGTH(NEW.schedule->>'timeZone') > 128
        OR (SELECT COUNT(*) FROM jsonb_object_keys(NEW.schedule)) <> 5
        OR jsonb_typeof(NEW.schedule->'weeklyWindows') <> 'array'
        OR jsonb_array_length(NEW.schedule->'weeklyWindows') = 0
        OR jsonb_array_length(NEW.schedule->'weeklyWindows') > 64
        OR jsonb_typeof(NEW.schedule->'includeDates') <> 'array'
        OR jsonb_typeof(NEW.schedule->'excludeDates') <> 'array'
        OR jsonb_typeof(NEW.schedule->'holidayDates') <> 'array'
        OR jsonb_array_length(NEW.schedule->'includeDates') > 366
        OR jsonb_array_length(NEW.schedule->'excludeDates') > 366
        OR jsonb_array_length(NEW.schedule->'holidayDates') > 366
    THEN
        RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule has an invalid timezone or array shape';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_timezone_names WHERE name = NEW.schedule->>'timeZone'
    ) THEN
        RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule contains an unknown IANA timezone %', NEW.schedule->>'timeZone';
    END IF;
    seen_codes := ARRAY[]::TEXT[];
    FOR window_item IN SELECT value FROM jsonb_array_elements(NEW.schedule->'weeklyWindows')
    LOOP
        IF jsonb_typeof(window_item) <> 'object'
            OR (SELECT COUNT(*) FROM jsonb_object_keys(window_item)) <> 6
            OR jsonb_typeof(window_item->'windowCode') <> 'string'
            OR BTRIM(window_item->>'windowCode') = ''
            OR LENGTH(window_item->>'windowCode') > 96
            OR jsonb_typeof(window_item->'daysOfWeek') <> 'array'
            OR jsonb_array_length(window_item->'daysOfWeek') = 0
            OR jsonb_typeof(window_item->'startTime') <> 'string'
            OR jsonb_typeof(window_item->'endTime') <> 'string'
            OR window_item->>'startTime' !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$'
            OR window_item->>'endTime' !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$'
            OR jsonb_typeof(window_item->'endDayOffset') <> 'number'
            OR window_item->>'endDayOffset' NOT IN ('0', '1')
            OR (window_item ? 'holidayOnly' AND jsonb_typeof(window_item->'holidayOnly') <> 'boolean')
        THEN
            RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule contains an invalid weekly window';
        END IF;
        item_code := window_item->>'windowCode';
        IF item_code = ANY(seen_codes) THEN
            RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule contains duplicate windowCode %', item_code;
        END IF;
        seen_codes := array_append(seen_codes, item_code);
        IF EXISTS (
            SELECT 1 FROM jsonb_array_elements(window_item->'daysOfWeek') day
            WHERE jsonb_typeof(day) <> 'number' OR day #>> '{}' !~ '^[1-7]$'
        ) OR (
            SELECT COUNT(*) FROM jsonb_array_elements(window_item->'daysOfWeek')
        ) <> (
            SELECT COUNT(DISTINCT value) FROM jsonb_array_elements(window_item->'daysOfWeek')
        ) THEN
            RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule daysOfWeek must contain unique ISO days 1..7';
        END IF;
        start_time := (window_item->>'startTime')::TIME;
        end_time := (window_item->>'endTime')::TIME;
        end_day_offset := (window_item->>'endDayOffset')::INTEGER;
        IF (end_day_offset = 0 AND start_time >= end_time)
            OR (end_day_offset = 1 AND start_time <= end_time)
        THEN
            RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule window bounds do not match endDayOffset';
        END IF;
        IF COALESCE((window_item->>'holidayOnly')::BOOLEAN, FALSE)
            AND (start_time <> '00:00:00' OR end_time <> '23:59:59' OR end_day_offset <> 0)
        THEN
            RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule holidayOnly window must cover the whole day';
        END IF;
    END LOOP;
    FOR day_item IN
        SELECT value FROM jsonb_array_elements(NEW.schedule->'includeDates')
        UNION ALL
        SELECT value FROM jsonb_array_elements(NEW.schedule->'excludeDates')
        UNION ALL
        SELECT value FROM jsonb_array_elements(NEW.schedule->'holidayDates')
    LOOP
        IF jsonb_typeof(day_item) <> 'string'
            OR (day_item #>> '{}') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        THEN
            RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule dates must use YYYY-MM-DD';
        END IF;
        PERFORM (day_item #>> '{}')::DATE;
    END LOOP;
    IF EXISTS (
        SELECT 1
        FROM (
            SELECT value, 'include' AS bucket FROM jsonb_array_elements_text(NEW.schedule->'includeDates')
            UNION ALL
            SELECT value, 'exclude' AS bucket FROM jsonb_array_elements_text(NEW.schedule->'excludeDates')
            UNION ALL
            SELECT value, 'holiday' AS bucket FROM jsonb_array_elements_text(NEW.schedule->'holidayDates')
        ) dates
        GROUP BY value HAVING COUNT(DISTINCT bucket) > 1
    ) THEN
        RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule includeDates, excludeDates and holidayDates must be pairwise disjoint';
    END IF;
    IF (
        SELECT COUNT(*) FROM jsonb_array_elements_text(NEW.schedule->'includeDates')
    ) <> (
        SELECT COUNT(DISTINCT value) FROM jsonb_array_elements_text(NEW.schedule->'includeDates')
    ) OR (
        SELECT COUNT(*) FROM jsonb_array_elements_text(NEW.schedule->'excludeDates')
    ) <> (
        SELECT COUNT(DISTINCT value) FROM jsonb_array_elements_text(NEW.schedule->'excludeDates')
    ) OR (
        SELECT COUNT(*) FROM jsonb_array_elements_text(NEW.schedule->'holidayDates')
    ) <> (
        SELECT COUNT(DISTINCT value) FROM jsonb_array_elements_text(NEW.schedule->'holidayDates')
    ) THEN
        RAISE EXCEPTION 'cloudrouter_pricing_rule.schedule dates must not contain duplicates';
    END IF;
    RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION cloudrouter_bump_catalog_generation(
    p_scope VARCHAR,
    p_partition VARCHAR,
    p_tenant_id BIGINT,
    p_organization_id BIGINT,
    p_changed_by VARCHAR,
    p_reason VARCHAR
)
RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
    next_generation BIGINT;
BEGIN
    INSERT INTO cloudrouter_catalog_generation (
        id, uuid, tenant_id, organization_id, data_scope, status,
        created_at, updated_at, version, metadata,
        config_scope, partition_key, generation, changed_by, changed_reason
    ) VALUES (
        (EXTRACT(EPOCH FROM clock_timestamp()) * 1000000)::BIGINT,
        md5(random()::text || clock_timestamp()::text),
        p_tenant_id, p_organization_id, 0, 1,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, '{}'::jsonb,
        p_scope, COALESCE(p_partition, ''), 1, p_changed_by, p_reason
    )
    ON CONFLICT (config_scope, partition_key) WHERE deleted_at IS NULL
    DO UPDATE SET
        generation = cloudrouter_catalog_generation.generation + 1,
        updated_at = CURRENT_TIMESTAMP,
        version = cloudrouter_catalog_generation.version + 1,
        changed_by = COALESCE(EXCLUDED.changed_by, cloudrouter_catalog_generation.changed_by),
        changed_reason = COALESCE(EXCLUDED.changed_reason, cloudrouter_catalog_generation.changed_reason)
    RETURNING generation INTO next_generation;

    RETURN next_generation;
END
$$;

CREATE OR REPLACE FUNCTION cloudrouter_trigger_catalog_generation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM cloudrouter_bump_catalog_generation(
        'pricing_catalog',
        '',
        COALESCE(NEW.tenant_id, OLD.tenant_id, 0),
        COALESCE(NEW.organization_id, OLD.organization_id, 0),
        TG_TABLE_NAME::VARCHAR,
        TG_OP::VARCHAR
    );
    RETURN COALESCE(NEW, OLD);
END
$$;

DROP TRIGGER IF EXISTS trg_cloudrouter_pricing_rule_validate_payload ON cloudrouter_pricing_rule;
CREATE TRIGGER trg_cloudrouter_pricing_rule_validate_payload
BEFORE INSERT OR UPDATE ON cloudrouter_pricing_rule
FOR EACH ROW EXECUTE FUNCTION cloudrouter_validate_pricing_rule_payload();

DROP TRIGGER IF EXISTS trg_pricing_price_book_generation ON pricing_price_book;
CREATE TRIGGER trg_pricing_price_book_generation
AFTER INSERT OR UPDATE OR DELETE ON pricing_price_book
FOR EACH ROW EXECUTE FUNCTION cloudrouter_trigger_catalog_generation();

DROP TRIGGER IF EXISTS trg_pricing_rate_generation ON pricing_rate;
CREATE TRIGGER trg_pricing_rate_generation
AFTER INSERT OR UPDATE OR DELETE ON pricing_rate
FOR EACH ROW EXECUTE FUNCTION cloudrouter_trigger_catalog_generation();

DROP TRIGGER IF EXISTS trg_pricing_default_region_generation ON pricing_default_region;
CREATE TRIGGER trg_pricing_default_region_generation
AFTER INSERT OR UPDATE OR DELETE ON pricing_default_region
FOR EACH ROW EXECUTE FUNCTION cloudrouter_trigger_catalog_generation();

DROP TRIGGER IF EXISTS trg_cloudrouter_pricing_plan_generation ON cloudrouter_pricing_plan;
CREATE TRIGGER trg_cloudrouter_pricing_plan_generation
AFTER INSERT OR UPDATE OR DELETE ON cloudrouter_pricing_plan
FOR EACH ROW EXECUTE FUNCTION cloudrouter_trigger_catalog_generation();

DROP TRIGGER IF EXISTS trg_cloudrouter_pricing_rule_generation ON cloudrouter_pricing_rule;
CREATE TRIGGER trg_cloudrouter_pricing_rule_generation
AFTER INSERT OR UPDATE OR DELETE ON cloudrouter_pricing_rule
FOR EACH ROW EXECUTE FUNCTION cloudrouter_trigger_catalog_generation();

DROP TRIGGER IF EXISTS trg_cloudrouter_account_rate_card_generation ON cloudrouter_account_rate_card;
CREATE TRIGGER trg_cloudrouter_account_rate_card_generation
AFTER INSERT OR UPDATE OR DELETE ON cloudrouter_account_rate_card
FOR EACH ROW EXECUTE FUNCTION cloudrouter_trigger_catalog_generation();

DROP TRIGGER IF EXISTS trg_cloudrouter_group_resource_price_generation ON cloudrouter_group_resource_price;
CREATE TRIGGER trg_cloudrouter_group_resource_price_generation
AFTER INSERT OR UPDATE OR DELETE ON cloudrouter_group_resource_price
FOR EACH ROW EXECUTE FUNCTION cloudrouter_trigger_catalog_generation();
INSERT INTO cloudrouter_catalog_generation (
    id, uuid, tenant_id, organization_id, data_scope, status,
    created_at, updated_at, version, metadata,
    config_scope, partition_key, generation, changed_by, changed_reason
) VALUES (
    1, md5('sdkwork-cloudrouter-catalog-generation-1'), 0, 0, 0, 1,
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0, '{}'::jsonb,
    'pricing_catalog', '', 0, 'migration', 'initial generation'
)
ON CONFLICT (config_scope, partition_key) WHERE deleted_at IS NULL DO NOTHING;
