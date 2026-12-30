-- Generated from docs/schema-registry/sdkwork-cloudrouter.tables.yaml.
-- Registry version: 0.5.0.
-- Registry SHA-256: f39b96797d0c612dfaa5df7cbf559234ec9851113bf51353fa9b06675bf33f64.
-- Dialect: postgres.
-- Materialize: python -B -m tools.schema_compiler --dialect postgres --materialize.
-- Do not edit by hand; update Schema Registry and regenerate.

CREATE TABLE IF NOT EXISTS pricing_default_region (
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
    vendor_code VARCHAR(64) NOT NULL,
    provider_code VARCHAR(64) NOT NULL DEFAULT '',
    product_code VARCHAR(160) NOT NULL,
    resource_code VARCHAR(256) NOT NULL DEFAULT '',
    catalog_key VARCHAR(256) NOT NULL,
    resource_key VARCHAR(64) NOT NULL DEFAULT '',
    default_region_code VARCHAR(64) NOT NULL,
    currency_code VARCHAR(3) NOT NULL,
    description VARCHAR(1024),
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    CONSTRAINT ck_pricing_default_region_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_pricing_default_region_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_pricing_default_region_region_not_blank CHECK (BTRIM(default_region_code) <> ''),
    CONSTRAINT ck_pricing_default_region_interval CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT ck_pricing_default_region_resource_key_blank CHECK (BTRIM(resource_key) <> '')
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_default_region_uuid ON pricing_default_region (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_default_region_scope_id ON pricing_default_region (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_default_region_resource_key ON pricing_default_region (tenant_id, organization_id, resource_key) WHERE deleted_at IS NULL AND BTRIM(resource_key) <> '';
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_default_region_scope_reference ON pricing_default_region (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_pricing_default_region_catalog_key ON pricing_default_region (tenant_id, organization_id, vendor_code, catalog_key, default_region_code, id);
CREATE INDEX IF NOT EXISTS idx_pricing_default_region_resource_key ON pricing_default_region (tenant_id, organization_id, resource_key, default_region_code, id);

CREATE TABLE IF NOT EXISTS pricing_import_run (
    id BIGINT NOT NULL PRIMARY KEY,
    uuid VARCHAR(64) NOT NULL,
    tenant_id BIGINT NOT NULL DEFAULT 0,
    organization_id BIGINT NOT NULL DEFAULT 0,
    user_id BIGINT,
    request_id VARCHAR(128),
    trace_id VARCHAR(128),
    payload_hash VARCHAR(128),
    status INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retention_until TIMESTAMPTZ,
    legal_hold BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_system VARCHAR(64) NOT NULL,
    source_catalog_version VARCHAR(128) NOT NULL,
    source_hash VARCHAR(128) NOT NULL,
    import_state VARCHAR(32) NOT NULL,
    row_count BIGINT NOT NULL,
    accepted_count BIGINT NOT NULL,
    rejected_count BIGINT NOT NULL,
    staged_at TIMESTAMPTZ NOT NULL,
    activated_at TIMESTAMPTZ,
    failure_summary VARCHAR(1024),
    CONSTRAINT ck_pricing_import_run_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT ck_pricing_import_run_counts CHECK (row_count >= 0 AND accepted_count >= 0 AND rejected_count >= 0 AND accepted_count + rejected_count <= row_count),
    CONSTRAINT ck_pricing_import_run_state CHECK (import_state IN ('staging', 'validated', 'activated', 'rejected', 'failed'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_import_run_uuid ON pricing_import_run (uuid);
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_import_run_scope_id ON pricing_import_run (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_import_run_source ON pricing_import_run (tenant_id, organization_id, source_system, source_catalog_version, source_hash);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_import_run_scope_reference ON pricing_import_run (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_pricing_import_run_latest ON pricing_import_run (tenant_id, organization_id, source_system, import_state, staged_at, id);
CREATE INDEX IF NOT EXISTS idx_pricing_import_run_retention ON pricing_import_run (retention_until, id);

CREATE TABLE IF NOT EXISTS pricing_price_book (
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
    import_run_id BIGINT,
    namespace_code VARCHAR(64) NOT NULL,
    price_book_code VARCHAR(160) NOT NULL,
    price_book_version VARCHAR(128) NOT NULL,
    price_side VARCHAR(32) NOT NULL,
    source_system VARCHAR(64) NOT NULL,
    vendor_code VARCHAR(64) NOT NULL,
    region_code VARCHAR(64) NOT NULL,
    source_catalog_version VARCHAR(128) NOT NULL,
    source_hash VARCHAR(128) NOT NULL,
    lifecycle_state VARCHAR(32) NOT NULL,
    currency_code VARCHAR(3) NOT NULL,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    activated_at TIMESTAMPTZ,
    CONSTRAINT ck_pricing_price_book_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_pricing_price_book_import FOREIGN KEY (tenant_id, organization_id, import_run_id) REFERENCES pricing_import_run (tenant_id, organization_id, id),
    CONSTRAINT ck_pricing_price_book_state CHECK (lifecycle_state IN ('draft', 'staged', 'active', 'retired', 'rejected')),
    CONSTRAINT ck_pricing_price_book_side CHECK (price_side IN ('official_reference', 'upstream_cost', 'customer_charge', 'internal_transfer')),
    CONSTRAINT ck_pricing_price_book_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_pricing_price_book_interval CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_uuid ON pricing_price_book (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_scope_id ON pricing_price_book (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_version ON pricing_price_book (tenant_id, organization_id, namespace_code, price_book_code, vendor_code, region_code, price_book_version) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_source ON pricing_price_book (tenant_id, organization_id, source_system, vendor_code, region_code, source_catalog_version, price_book_code, source_hash) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_price_book_active ON pricing_price_book (tenant_id, organization_id, namespace_code, price_book_code, vendor_code, region_code) WHERE lifecycle_state = 'active' AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_price_book_scope_reference ON pricing_price_book (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_price_book_rate_dimensions ON pricing_price_book (tenant_id, organization_id, id, vendor_code, region_code, currency_code);
CREATE INDEX IF NOT EXISTS idx_pricing_price_book_active ON pricing_price_book (tenant_id, organization_id, namespace_code, lifecycle_state, effective_from, id);

CREATE TABLE IF NOT EXISTS pricing_rate (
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
    price_book_id BIGINT NOT NULL,
    rate_code VARCHAR(192) NOT NULL,
    rate_hash VARCHAR(128) NOT NULL,
    product_code VARCHAR(160) NOT NULL,
    product_kind VARCHAR(64) NOT NULL,
    product_display_name VARCHAR(256) NOT NULL,
    operation_code VARCHAR(160) NOT NULL,
    operation_kind VARCHAR(64) NOT NULL,
    operation_display_name VARCHAR(256) NOT NULL,
    meter_code VARCHAR(96) NOT NULL,
    meter_display_name VARCHAR(256) NOT NULL,
    quantity_kind VARCHAR(64) NOT NULL,
    unit_code VARCHAR(64) NOT NULL,
    vendor_code VARCHAR(64) NOT NULL,
    provider_code VARCHAR(64) NOT NULL,
    account_id BIGINT,
    region_code VARCHAR(64) NOT NULL,
    resource_type VARCHAR(64) NOT NULL,
    resource_code VARCHAR(256) NOT NULL,
    catalog_key VARCHAR(256),
    api_format VARCHAR(64),
    endpoint_code VARCHAR(160),
    billability VARCHAR(32) NOT NULL,
    charge_timing VARCHAR(32) NOT NULL,
    calculation_mode VARCHAR(32) NOT NULL,
    price_item_type VARCHAR(16) NOT NULL DEFAULT 'usage',
    metering_mode VARCHAR(16) NOT NULL DEFAULT 'per_quantity',
    quantity_source VARCHAR(24) NOT NULL DEFAULT 'provider_usage',
    rounding_mode VARCHAR(16) NOT NULL DEFAULT 'half_up',
    included_quantity NUMERIC(38, 12) NOT NULL DEFAULT 0,
    quantity_aggregation VARCHAR(32) NOT NULL,
    unit_size NUMERIC(38, 12) NOT NULL,
    unit_price NUMERIC(38, 12) NOT NULL,
    minimum_quantity NUMERIC(38, 12) NOT NULL,
    quantity_step NUMERIC(38, 12),
    currency_code VARCHAR(3) NOT NULL,
    conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
    tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
    formula JSONB,
    priority INTEGER NOT NULL,
    rate_variant VARCHAR(32) NOT NULL DEFAULT 'standard',
    schedule JSONB,
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    source_url VARCHAR(2048) NOT NULL,
    source_observed_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_pricing_rate_tenant_scope CHECK (tenant_id >= 0 AND organization_id >= 0 AND (tenant_id > 0 OR organization_id = 0)),
    CONSTRAINT fk_pricing_rate_book FOREIGN KEY (tenant_id, organization_id, price_book_id) REFERENCES pricing_price_book (tenant_id, organization_id, id),
    CONSTRAINT fk_pricing_rate_book_dimensions FOREIGN KEY (tenant_id, organization_id, price_book_id, vendor_code, region_code, currency_code) REFERENCES pricing_price_book (tenant_id, organization_id, id, vendor_code, region_code, currency_code),
    CONSTRAINT ck_pricing_rate_quantities CHECK (unit_size > 0 AND unit_price >= 0 AND minimum_quantity >= 0 AND (quantity_step IS NULL OR quantity_step > 0)),
    CONSTRAINT ck_pricing_rate_interval CHECK (effective_to IS NULL OR effective_to > effective_from),
    CONSTRAINT ck_pricing_rate_billability CHECK (billability IN ('chargeable', 'free', 'not_applicable', 'unknown')),
    CONSTRAINT ck_pricing_rate_charge_timing CHECK (charge_timing IN ('request_accepted', 'successful_result', 'usage_reported')),
    CONSTRAINT ck_pricing_rate_calculation_mode CHECK (calculation_mode IN ('per_unit', 'flat', 'graduated', 'volume', 'formula')),
    CONSTRAINT ck_pricing_rate_quantity_aggregation CHECK (quantity_aggregation IN ('sum', 'maximum', 'minimum', 'last', 'distinct_invocation')),
    CONSTRAINT ck_pricing_rate_flat_unit_size CHECK (calculation_mode <> 'flat' OR unit_size = 1),
    CONSTRAINT ck_pricing_rate_chargeable_price CHECK (billability <> 'chargeable' OR unit_price > 0),
    CONSTRAINT ck_pricing_rate_non_chargeable_price CHECK (billability NOT IN ('free', 'not_applicable') OR unit_price = 0),
    CONSTRAINT ck_pricing_rate_currency CHECK (currency_code ~ '^[A-Z]{3}$'),
    CONSTRAINT ck_pricing_rate_conditions_json CHECK (jsonb_typeof(conditions) = 'array'),
    CONSTRAINT ck_pricing_rate_tiers_json CHECK (jsonb_typeof(tiers) = 'array'),
    CONSTRAINT ck_pricing_rate_formula_json CHECK (formula IS NULL OR jsonb_typeof(formula) = 'object'),
    CONSTRAINT ck_pricing_rate_variant CHECK (rate_variant IN ('standard', 'time_window', 'batch')),
    CONSTRAINT ck_pricing_rate_schedule_json CHECK (schedule IS NULL OR jsonb_typeof(schedule) = 'object'),
    CONSTRAINT ck_pricing_rate_schedule_variant CHECK (((rate_variant IN ('standard', 'batch')) AND schedule IS NULL) OR (rate_variant = 'time_window' AND schedule IS NOT NULL)),
    CONSTRAINT ck_pricing_rate_calculation_payload CHECK ((calculation_mode IN ('graduated', 'volume')) = (jsonb_array_length(tiers) > 0) AND (calculation_mode = 'formula') = (formula IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_rate_uuid ON pricing_rate (uuid) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_rate_scope_id ON pricing_rate (tenant_id, organization_id, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_rate_book_code ON pricing_rate (tenant_id, organization_id, price_book_id, rate_code) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pricing_rate_book_hash ON pricing_rate (tenant_id, organization_id, price_book_id, rate_hash) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_rate_scope_reference ON pricing_rate (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pricing_rate_scope_book_reference ON pricing_rate (tenant_id, organization_id, id, price_book_id);
CREATE INDEX IF NOT EXISTS idx_pricing_rate_resolve ON pricing_rate (tenant_id, organization_id, catalog_key, product_code, operation_code, meter_code, provider_code, region_code, billability, status, priority, effective_from, id);
CREATE INDEX IF NOT EXISTS idx_pricing_rate_charge_model ON pricing_rate (tenant_id, organization_id, price_item_type, quantity_source, status, id);


-- runtime objects from migrations/postgres/0016_pricing_runtime_objects_reconcile.up.sql
-- Restore the runtime function/trigger/view objects that the generated
-- pricing baseline omitted while baseline coverage recorded migrations
-- 0002/0007/0008/0009/0012/0013/0014 as already applied.
CREATE OR REPLACE FUNCTION pricing_json_decimal(value JSONB, field_name TEXT)
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    decoded TEXT;
BEGIN
    IF value IS NULL OR jsonb_typeof(value) NOT IN ('number', 'string') THEN
        RAISE EXCEPTION '% must be a decimal number or decimal string', field_name;
    END IF;
    decoded := value #>> '{}';
    IF decoded IS NULL OR BTRIM(decoded) = '' THEN
        RAISE EXCEPTION '% must not be empty', field_name;
    END IF;
    IF LOWER(BTRIM(decoded)) IN ('nan', 'infinity', '+infinity', '-infinity', 'inf', '+inf', '-inf') THEN
        RAISE EXCEPTION '% must be a finite decimal value', field_name;
    END IF;
    RETURN decoded::NUMERIC;
EXCEPTION
    WHEN invalid_text_representation OR numeric_value_out_of_range THEN
        RAISE EXCEPTION '% must be a finite decimal value', field_name;
END
$$;

CREATE OR REPLACE FUNCTION pricing_validate_rate_payload()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    item JSONB;
    window_item JSONB;
    day_item JSONB;
    item_count INTEGER;
    item_index INTEGER := 0;
    item_code TEXT;
    item_operator TEXT;
    seen_codes TEXT[] := ARRAY[]::TEXT[];
    lower_bound NUMERIC;
    upper_bound NUMERIC;
    previous_upper NUMERIC;
    unit_size_value NUMERIC;
    unit_price_value NUMERIC;
    flat_amount_value NUMERIC;
    minimum_units NUMERIC;
    maximum_units NUMERIC;
    coefficient NUMERIC;
    start_time TIME;
    end_time TIME;
    end_day_offset INTEGER;
BEGIN
    IF jsonb_array_length(NEW.conditions) > 32 THEN
        RAISE EXCEPTION 'pricing_rate.conditions supports at most 32 conditions';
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
            RAISE EXCEPTION 'pricing_rate.conditions contains an invalid condition object';
        END IF;
        item_operator := item->>'operatorCode';
        IF item_operator NOT IN ('exists', 'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'not_in') THEN
            RAISE EXCEPTION 'pricing_rate.conditions contains unsupported operator %', item_operator;
        END IF;
        IF item_operator = 'exists' AND jsonb_typeof(item->'value') <> 'boolean' THEN
            RAISE EXCEPTION 'exists condition value must be boolean';
        ELSIF item_operator IN ('gt', 'gte', 'lt', 'lte') THEN
            PERFORM pricing_json_decimal(item->'value', 'condition.value');
        ELSIF item_operator IN ('in', 'not_in')
            AND (jsonb_typeof(item->'value') <> 'array' OR jsonb_array_length(item->'value') = 0)
        THEN
            RAISE EXCEPTION '% condition value must be a non-empty array', item_operator;
        ELSIF item_operator IN ('in', 'not_in')
            AND (
                jsonb_array_length(item->'value') > 64
                OR EXISTS (
                    SELECT 1 FROM jsonb_array_elements(item->'value') member
                    WHERE jsonb_typeof(member) NOT IN ('string', 'number', 'boolean')
                )
            )
        THEN
            RAISE EXCEPTION '% condition value must contain at most 64 scalar values', item_operator;
        ELSIF item_operator IN ('eq', 'neq')
            AND jsonb_typeof(item->'value') NOT IN ('string', 'number', 'boolean')
        THEN
            RAISE EXCEPTION '% condition value must be scalar', item_operator;
        END IF;
    END LOOP;

    item_count := jsonb_array_length(NEW.tiers);
    IF item_count > 128 THEN
        RAISE EXCEPTION 'pricing_rate.tiers supports at most 128 tiers';
    END IF;
    item_index := 0;
    previous_upper := NULL;
    seen_codes := ARRAY[]::TEXT[];
    FOR item IN SELECT value FROM jsonb_array_elements(NEW.tiers)
    LOOP
        IF jsonb_typeof(item) <> 'object'
            OR jsonb_typeof(item->'tierCode') <> 'string'
            OR BTRIM(item->>'tierCode') = ''
            OR LENGTH(item->>'tierCode') > 96
        THEN
            RAISE EXCEPTION 'pricing_rate.tiers contains an invalid tier object';
        END IF;
        item_code := item->>'tierCode';
        IF item_code = ANY(seen_codes) THEN
            RAISE EXCEPTION 'pricing_rate.tiers contains duplicate tierCode %', item_code;
        END IF;
        seen_codes := array_append(seen_codes, item_code);
        lower_bound := pricing_json_decimal(item->'lowerBound', 'tier.lowerBound');
        unit_size_value := pricing_json_decimal(item->'unitSize', 'tier.unitSize');
        unit_price_value := pricing_json_decimal(item->'unitPrice', 'tier.unitPrice');
        flat_amount_value := pricing_json_decimal(item->'flatAmount', 'tier.flatAmount');
        upper_bound := CASE
            WHEN NOT (item ? 'upperBound') OR jsonb_typeof(item->'upperBound') = 'null' THEN NULL
            ELSE pricing_json_decimal(item->'upperBound', 'tier.upperBound')
        END;
        IF lower_bound < 0 OR unit_size_value <= 0
            OR unit_price_value < 0 OR flat_amount_value < 0
        THEN
            RAISE EXCEPTION 'pricing_rate.tiers contains invalid numeric bounds or prices';
        END IF;
        IF item_index = 0 AND lower_bound <> 0 THEN
            RAISE EXCEPTION 'pricing_rate.tiers must start at zero';
        ELSIF item_index > 0 AND lower_bound IS DISTINCT FROM previous_upper THEN
            RAISE EXCEPTION 'pricing_rate.tiers must be contiguous';
        END IF;
        IF upper_bound IS NOT NULL AND upper_bound <= lower_bound THEN
            RAISE EXCEPTION 'pricing_rate tier upperBound must exceed lowerBound';
        END IF;
        IF upper_bound IS NULL AND item_index <> item_count - 1 THEN
            RAISE EXCEPTION 'only the final pricing_rate tier may be unbounded';
        END IF;
        IF item_index = item_count - 1 AND upper_bound IS NOT NULL THEN
            RAISE EXCEPTION 'the final pricing_rate tier must be unbounded';
        END IF;
        previous_upper := upper_bound;
        item_index := item_index + 1;
    END LOOP;

    IF NEW.formula IS NOT NULL THEN
        IF jsonb_typeof(NEW.formula->'formulaCode') <> 'string'
            OR BTRIM(NEW.formula->>'formulaCode') = ''
            OR jsonb_typeof(NEW.formula->'formulaVersion') <> 'string'
            OR BTRIM(NEW.formula->>'formulaVersion') = ''
            OR jsonb_typeof(NEW.formula->'terms') <> 'array'
            OR jsonb_array_length(NEW.formula->'terms') > 32
        THEN
            RAISE EXCEPTION 'pricing_rate.formula has an invalid identity or terms array';
        END IF;
        IF pricing_json_decimal(NEW.formula->'constantUnits', 'formula.constantUnits') < 0
            OR pricing_json_decimal(NEW.formula->'quantityCoefficient', 'formula.quantityCoefficient') < 0
        THEN
            RAISE EXCEPTION 'pricing_rate.formula coefficients must be non-negative';
        END IF;
        minimum_units := CASE
            WHEN NOT (NEW.formula ? 'minimumUnits') OR jsonb_typeof(NEW.formula->'minimumUnits') = 'null' THEN NULL
            ELSE pricing_json_decimal(NEW.formula->'minimumUnits', 'formula.minimumUnits')
        END;
        maximum_units := CASE
            WHEN NOT (NEW.formula ? 'maximumUnits') OR jsonb_typeof(NEW.formula->'maximumUnits') = 'null' THEN NULL
            ELSE pricing_json_decimal(NEW.formula->'maximumUnits', 'formula.maximumUnits')
        END;
        IF minimum_units < 0 OR maximum_units < 0
            OR (minimum_units IS NOT NULL AND maximum_units IS NOT NULL AND minimum_units > maximum_units)
        THEN
            RAISE EXCEPTION 'pricing_rate.formula has invalid minimum/maximum units';
        END IF;
        seen_codes := ARRAY[]::TEXT[];
        FOR item IN SELECT value FROM jsonb_array_elements(NEW.formula->'terms')
        LOOP
            IF jsonb_typeof(item) <> 'object'
                OR jsonb_typeof(item->'termCode') <> 'string'
                OR BTRIM(item->>'termCode') = ''
                OR jsonb_typeof(item->'dimensionCode') <> 'string'
                OR BTRIM(item->>'dimensionCode') = ''
            THEN
                RAISE EXCEPTION 'pricing_rate.formula contains an invalid term';
            END IF;
            item_code := item->>'termCode';
            IF item_code = ANY(seen_codes) THEN
                RAISE EXCEPTION 'pricing_rate.formula contains duplicate termCode %', item_code;
            END IF;
            seen_codes := array_append(seen_codes, item_code);
            coefficient := pricing_json_decimal(item->'coefficient', 'formula.term.coefficient');
            IF coefficient < 0 THEN
                RAISE EXCEPTION 'pricing_rate.formula term coefficients must be non-negative';
            END IF;
        END LOOP;
    END IF;

    IF NEW.schedule IS NOT NULL THEN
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
            RAISE EXCEPTION 'pricing_rate.schedule has an invalid timezone or array shape';
        END IF;
        IF NEW.schedule->>'timeZone' <> 'UTC'
            AND NEW.schedule->>'timeZone' !~ '^[A-Za-z_]+/[A-Za-z0-9_+.-]+(?:/[A-Za-z0-9_+.-]+)?$'
        THEN
            RAISE EXCEPTION 'pricing_rate.schedule timeZone must be an IANA timezone name';
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM pg_timezone_names
            WHERE name = NEW.schedule->>'timeZone'
        ) THEN
            RAISE EXCEPTION 'pricing_rate.schedule contains an unknown IANA timezone %', NEW.schedule->>'timeZone';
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
                OR (window_item ? 'holidayOnly' AND jsonb_typeof(window_item->'holidayOnly') <> 'boolean')
            THEN
                RAISE EXCEPTION 'pricing_rate.schedule contains an invalid weekly window';
            END IF;
            item_code := window_item->>'windowCode';
            IF item_code = ANY(seen_codes) THEN
                RAISE EXCEPTION 'pricing_rate.schedule contains duplicate windowCode %', item_code;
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
                RAISE EXCEPTION 'pricing_rate.schedule daysOfWeek must contain unique ISO days 1..7';
            END IF;
            start_time := (window_item->>'startTime')::TIME;
            end_time := (window_item->>'endTime')::TIME;
            IF window_item->>'endDayOffset' NOT IN ('0', '1') THEN
                RAISE EXCEPTION 'pricing_rate.schedule endDayOffset must be zero or one';
            END IF;
            end_day_offset := (window_item->>'endDayOffset')::INTEGER;
            IF end_day_offset NOT IN (0, 1)
                OR (end_day_offset = 0 AND start_time >= end_time)
                OR (end_day_offset = 1 AND start_time <= end_time)
            THEN
                RAISE EXCEPTION 'pricing_rate.schedule window bounds do not match endDayOffset';
            END IF;
            IF COALESCE((window_item->>'holidayOnly')::BOOLEAN, FALSE)
                AND (start_time <> '00:00:00' OR end_time <> '23:59:59' OR end_day_offset <> 0)
            THEN
                RAISE EXCEPTION 'pricing_rate.schedule holidayOnly window must cover the whole day';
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
                RAISE EXCEPTION 'pricing_rate.schedule dates must use YYYY-MM-DD';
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
            RAISE EXCEPTION 'pricing_rate.schedule includeDates, excludeDates and holidayDates must be pairwise disjoint';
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
            RAISE EXCEPTION 'pricing_rate.schedule dates must not contain duplicates';
        END IF;
    END IF;
    RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION pricing_guard_active_price_book()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' AND OLD.lifecycle_state = 'active' THEN
        RAISE EXCEPTION 'active pricing_price_book rows cannot be deleted';
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.lifecycle_state = 'active' THEN
        IF NEW.lifecycle_state NOT IN ('active', 'retired') THEN
            RAISE EXCEPTION 'active pricing_price_book may only remain active or become retired';
        END IF;
        IF ROW(
            NEW.uuid, NEW.tenant_id, NEW.organization_id, NEW.import_run_id,
            NEW.namespace_code, NEW.price_book_code, NEW.price_book_version,
            NEW.price_side, NEW.source_system, NEW.vendor_code, NEW.region_code,
            NEW.source_catalog_version, NEW.source_hash, NEW.currency_code,
            NEW.effective_from, NEW.effective_to, NEW.activated_at,
            NEW.status, NEW.deleted_at, NEW.metadata
        ) IS DISTINCT FROM ROW(
            OLD.uuid, OLD.tenant_id, OLD.organization_id, OLD.import_run_id,
            OLD.namespace_code, OLD.price_book_code, OLD.price_book_version,
            OLD.price_side, OLD.source_system, OLD.vendor_code, OLD.region_code,
            OLD.source_catalog_version, OLD.source_hash, OLD.currency_code,
            OLD.effective_from, OLD.effective_to, OLD.activated_at,
            OLD.status, OLD.deleted_at, OLD.metadata
        ) THEN
            RAISE EXCEPTION 'active pricing_price_book business fields are immutable';
        END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION pricing_guard_active_rate()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    old_book_is_active BOOLEAN := FALSE;
    new_book_is_active BOOLEAN := FALSE;
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        SELECT EXISTS (
            SELECT 1 FROM pricing_price_book book
            WHERE book.tenant_id = OLD.tenant_id
              AND book.organization_id = OLD.organization_id
              AND book.id = OLD.price_book_id
              AND book.lifecycle_state = 'active'
        ) INTO old_book_is_active;
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        SELECT EXISTS (
            SELECT 1 FROM pricing_price_book book
            WHERE book.tenant_id = NEW.tenant_id
              AND book.organization_id = NEW.organization_id
              AND book.id = NEW.price_book_id
              AND book.lifecycle_state = 'active'
        ) INTO new_book_is_active;
    END IF;
    IF old_book_is_active OR new_book_is_active THEN
        RAISE EXCEPTION 'pricing_rate rows in an active price book are immutable';
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION pricing_resource_key(
    vendor_code TEXT,
    provider_code TEXT,
    catalog_key TEXT,
    product_code TEXT,
    resource_code TEXT
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
    SELECT md5(concat_ws(chr(31),
        lower(BTRIM(vendor_code)),
        lower(BTRIM(provider_code)),
        lower(BTRIM(COALESCE(catalog_key, ''))),
        lower(BTRIM(product_code)),
        lower(BTRIM(resource_code))))
$$;

CREATE OR REPLACE FUNCTION pricing_sync_calculation_mode()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    projected TEXT;
BEGIN
    projected := CASE
        WHEN NEW.metering_mode = 'per_quantity' THEN 'per_unit'
        ELSE NEW.metering_mode
    END;

    IF NEW.metering_mode IS DISTINCT FROM OLD.metering_mode
        OR TG_OP = 'INSERT'
    THEN
        NEW.calculation_mode := projected;
    ELSIF NEW.calculation_mode IS DISTINCT FROM projected THEN
        RAISE EXCEPTION
            'pricing_rate.calculation_mode (%) must project metering_mode (%)',
            NEW.calculation_mode, NEW.metering_mode;
    END IF;
    RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION pricing_guard_tier_semantics()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    tier_value TEXT;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.conditions IS NOT DISTINCT FROM OLD.conditions THEN
            RETURN NEW;
        END IF;
        IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
            RETURN NEW;
        END IF;
    END IF;

    IF NEW.conditions IS NULL OR jsonb_typeof(NEW.conditions) <> 'array' THEN
        RETURN NEW;
    END IF;

    -- A `tier_code` condition must be a mutually exclusive selector (a
    -- resolution, a quality level, a batch marker). A bare window token is a
    -- time-of-day declaration and belongs in `rate_variant` plus `schedule`.
    SELECT item.value #>> '{}' INTO tier_value
    FROM jsonb_array_elements(NEW.conditions) AS item
    WHERE item.value->>'dimensionCode' IN ('tier_code', 'tier', 'service_tier')
      AND item.value->>'operatorCode' = 'eq'
      AND jsonb_typeof(item.value->'value') = 'string'
      AND lower(btrim(item.value #>> '{}')) IN (
          'peak', 'off_peak', 'offpeak', 'off-peak', 'valley', 'trough',
          'holiday', 'weekend', 'night'
      )
    LIMIT 1;

    IF tier_value IS NOT NULL THEN
        RAISE EXCEPTION
            'pricing_rate tier condition % names a time window; time-of-day pricing must use rate_variant = time_window with a schedule',
            tier_value
            USING ERRCODE = 'check_violation';
    END IF;

    SELECT item.value #>> '{}' INTO tier_value
    FROM jsonb_array_elements(NEW.conditions) AS item
    WHERE item.value->>'dimensionCode' IN ('tier_code', 'tier', 'service_tier')
      AND item.value->>'operatorCode' = 'eq'
      AND jsonb_typeof(item.value->'value') = 'string'
      AND (item.value->'value') #>> '{}' ~* '(first_|additional_|subsequent_|initial_|beyond_)'
    LIMIT 1;

    IF tier_value IS NOT NULL THEN
        RAISE EXCEPTION
            'pricing_rate tier condition % encodes a graduated scale position; store the scale in tiers with calculation_mode = graduated',
            tier_value
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
END
$$;

CREATE OR REPLACE VIEW pricing_resource_region_coverage AS
SELECT
    pricing_resource_key(r.vendor_code, r.provider_code, COALESCE(r.catalog_key, ''),
        r.product_code, r.resource_code) AS resource_key,
    r.tenant_id,
    r.organization_id,
    r.vendor_code,
    r.provider_code,
    r.catalog_key,
    r.product_code,
    r.resource_code,
    r.resource_type,
    r.region_code,
    MIN(r.currency_code) AS currency_code,
    COUNT(*) AS rate_count,
    COUNT(DISTINCT r.currency_code) AS currency_count,
    MIN(book.price_book_code) AS price_book_code,
    MIN(book.price_book_version) AS price_book_version
FROM pricing_rate r
JOIN pricing_price_book book
  ON book.tenant_id = r.tenant_id
 AND book.organization_id = r.organization_id
 AND book.id = r.price_book_id
 AND book.status = 1
 AND book.deleted_at IS NULL
 AND book.lifecycle_state = 'active'
WHERE r.deleted_at IS NULL
  AND r.status = 1
  AND r.effective_from <= CURRENT_TIMESTAMP
  AND (r.effective_to IS NULL OR r.effective_to > CURRENT_TIMESTAMP)
GROUP BY
    r.tenant_id, r.organization_id, r.vendor_code, r.provider_code,
    COALESCE(r.catalog_key, ''), r.product_code, r.resource_code,
    r.resource_type, r.region_code, r.catalog_key;

DROP TRIGGER IF EXISTS trg_pricing_rate_validate_payload ON pricing_rate;
CREATE TRIGGER trg_pricing_rate_validate_payload
BEFORE INSERT OR UPDATE ON pricing_rate
FOR EACH ROW EXECUTE FUNCTION pricing_validate_rate_payload();

DROP TRIGGER IF EXISTS trg_pricing_price_book_active_guard ON pricing_price_book;
CREATE TRIGGER trg_pricing_price_book_active_guard
BEFORE UPDATE OR DELETE ON pricing_price_book
FOR EACH ROW EXECUTE FUNCTION pricing_guard_active_price_book();

DROP TRIGGER IF EXISTS trg_pricing_rate_active_book_guard ON pricing_rate;
CREATE TRIGGER trg_pricing_rate_active_book_guard
BEFORE INSERT OR UPDATE OR DELETE ON pricing_rate
FOR EACH ROW EXECUTE FUNCTION pricing_guard_active_rate();

DROP TRIGGER IF EXISTS trg_pricing_rate_sync_calculation_mode ON pricing_rate;
CREATE TRIGGER trg_pricing_rate_sync_calculation_mode
BEFORE INSERT OR UPDATE ON pricing_rate
FOR EACH ROW EXECUTE FUNCTION pricing_sync_calculation_mode();

DROP TRIGGER IF EXISTS trg_pricing_rate_tier_semantics ON pricing_rate;
CREATE TRIGGER trg_pricing_rate_tier_semantics
BEFORE INSERT OR UPDATE ON pricing_rate
FOR EACH ROW EXECUTE FUNCTION pricing_guard_tier_semantics();
DROP INDEX IF EXISTS idx_pricing_default_region_resource_key;
CREATE INDEX IF NOT EXISTS idx_pricing_default_region_resource_lookup
    ON pricing_default_region (tenant_id, organization_id, resource_key)
    INCLUDE (default_region_code, currency_code, status)
    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_pricing_rate_resource_key
    ON pricing_rate (pricing_resource_key(vendor_code, provider_code, COALESCE(catalog_key, ''), product_code, resource_code));
CREATE INDEX IF NOT EXISTS idx_pricing_rate_resource_region
    ON pricing_rate (
        pricing_resource_key(vendor_code, provider_code, COALESCE(catalog_key, ''), product_code, resource_code),
        region_code,
        currency_code
    );
UPDATE pricing_default_region
SET resource_code = COALESCE(NULLIF(split_part(BTRIM(catalog_key), '/', 2), ''), resource_code),
    resource_key = pricing_resource_key(vendor_code, provider_code, catalog_key, product_code, resource_code)
WHERE deleted_at IS NULL
  AND BTRIM(resource_key) = '';
