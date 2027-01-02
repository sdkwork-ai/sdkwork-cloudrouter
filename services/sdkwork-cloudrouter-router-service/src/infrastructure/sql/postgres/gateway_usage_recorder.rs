use std::collections::BTreeMap;

use sha2::{Digest, Sha256};
use sqlx::{PgConnection, PgPool};

use crate::domain::{BillingOwnerKind, DecimalValue, DomainError};
use crate::infrastructure::sql::postgres::admin_marketing_store::load_recharge_settings_model;
use crate::infrastructure::sql::runtime_id::next_cloud_runtime_id;
use crate::infrastructure::sql::store_error::redacted_store_error;
use crate::ports::{
    allocated_debit_points_for_command, AdminMarketingSubject, GatewayAccountingRecordContext,
    GatewayRequestTraceCommand, GatewayTraceAttribution, GatewayUsageAttribution,
    GatewayUsageAttributionStatus, GatewayUsageRecordCommand, GatewayUsageRecordFuture,
    GatewayUsageRecorder, RechargeSettingsModel,
};

/// usage 归因 owner_id：个人主体 = 实际成员 user_id；组织主体 = 团队 org id。
fn usage_owner_id(billing_owner: BillingOwnerKind, user_id: i64, organization_id: i64) -> i64 {
    match billing_owner {
        BillingOwnerKind::Personal => user_id,
        BillingOwnerKind::Organization => organization_id,
    }
}

const SETTLEMENT_PENDING: i64 = 0;

const UPSERT_TRACE: &str = r#"
INSERT INTO ai_metering_request_trace
    (id, uuid, tenant_id, organization_id, user_id, request_id, trace_id, status, attempt_no,
     api_key_id, api_key_name_snapshot, account_group_id, account_group_snapshot,
     owner_type, owner_id, account_id, account_name_snapshot, requested_model,
     requested_model_catalog_key, provider_model, provider_native_model,
     gateway_instance_id, gateway_instance_code_snapshot, gateway_region_code_snapshot,
     gateway_node_name_snapshot,
     region_code, endpoint, request_path, http_method, http_status, started_at, ended_at, streaming,
     prompt_tokens, cached_tokens, completion_tokens, total_tokens, latency_ms, ttft_ms,
     provider_error_code, error_type, error_message_masked, metadata, user_agent_hash,
     client_ip_masked, owner_name_snapshot,
     authorization_organization_id, billing_organization_id, application_id,
     enterprise_order_id, enterprise_order_no, seat_id, seat_name_snapshot,
     seat_assigned_at_epoch_millis, seat_allocation_method, seat_policy_id,
     user_name_snapshot, authorization_organization_name_snapshot,
     billing_organization_name_snapshot, usage_attribution_status,
     seat_attribution_status, attribution_reason_code,
     attribution_resolved_at_epoch_millis, commerce_order_id,
     commerce_subscription_id, commerce_payment_id, billing_wallet_id,
     usage_attribution_schema_version, usage_attribution_snapshot,
     membership_subscription_id, membership_seat_assignment_id, membership_seat_no,
     membership_subscription_status, organization_member_id)
VALUES
    ($1, $2, $3, $4, $5, $6, $7, 1, 1, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17,
     $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28,
     to_timestamp($29::double precision / 1000.0),
     to_timestamp($30::double precision / 1000.0),
     $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41::jsonb, $42, $43, $44,
     $45, $46, $47, $48, $49, $50, $51, $52, $53, $54, $55, $56, $57,
     $58, $59, $60, $61, $62, $63, $64, $65, $66, $67::jsonb,
     $68, $69, $70, $71, $72)
ON CONFLICT (tenant_id, organization_id, request_id, attempt_no) DO UPDATE SET
    trace_id = excluded.trace_id,
    api_key_id = excluded.api_key_id,
    api_key_name_snapshot = excluded.api_key_name_snapshot,
    account_group_id = excluded.account_group_id,
    account_group_snapshot = excluded.account_group_snapshot,
    owner_type = excluded.owner_type,
    owner_id = excluded.owner_id,
    account_id = excluded.account_id,
    account_name_snapshot = excluded.account_name_snapshot,
    requested_model = excluded.requested_model,
    requested_model_catalog_key = excluded.requested_model_catalog_key,
    provider_model = excluded.provider_model,
    provider_native_model = excluded.provider_native_model,
    gateway_instance_id = COALESCE(ai_metering_request_trace.gateway_instance_id, excluded.gateway_instance_id),
    gateway_instance_code_snapshot = COALESCE(ai_metering_request_trace.gateway_instance_code_snapshot, excluded.gateway_instance_code_snapshot),
    gateway_region_code_snapshot = COALESCE(ai_metering_request_trace.gateway_region_code_snapshot, excluded.gateway_region_code_snapshot),
    gateway_node_name_snapshot = COALESCE(ai_metering_request_trace.gateway_node_name_snapshot, excluded.gateway_node_name_snapshot),
    region_code = excluded.region_code,
    endpoint = excluded.endpoint,
    request_path = excluded.request_path,
    http_method = excluded.http_method,
    http_status = excluded.http_status,
    ended_at = excluded.ended_at,
    streaming = excluded.streaming,
    prompt_tokens = excluded.prompt_tokens,
    cached_tokens = excluded.cached_tokens,
    completion_tokens = excluded.completion_tokens,
    total_tokens = excluded.total_tokens,
    latency_ms = excluded.latency_ms,
    ttft_ms = excluded.ttft_ms,
    provider_error_code = excluded.provider_error_code,
    error_type = excluded.error_type,
    error_message_masked = excluded.error_message_masked,
    metadata = excluded.metadata,
    user_agent_hash = excluded.user_agent_hash,
    client_ip_masked = COALESCE(ai_metering_request_trace.client_ip_masked, excluded.client_ip_masked),
    owner_name_snapshot = excluded.owner_name_snapshot,
    -- Attribution is captured for the request that actually produced this
    -- trace. A retry of the same request carries the same verified identity, so
    -- projecting every attribution column is safe and keeps the stored user,
    -- organizations, seat and commerce lineage in step with the scalars.
    authorization_organization_id = excluded.authorization_organization_id,
    billing_organization_id = excluded.billing_organization_id,
    application_id = excluded.application_id,
    enterprise_order_id = excluded.enterprise_order_id,
    enterprise_order_no = excluded.enterprise_order_no,
    seat_id = excluded.seat_id,
    seat_name_snapshot = excluded.seat_name_snapshot,
    seat_assigned_at_epoch_millis = excluded.seat_assigned_at_epoch_millis,
    seat_allocation_method = excluded.seat_allocation_method,
    seat_policy_id = excluded.seat_policy_id,
    user_name_snapshot = excluded.user_name_snapshot,
    authorization_organization_name_snapshot = excluded.authorization_organization_name_snapshot,
    billing_organization_name_snapshot = excluded.billing_organization_name_snapshot,
    usage_attribution_status = excluded.usage_attribution_status,
    seat_attribution_status = excluded.seat_attribution_status,
    attribution_reason_code = excluded.attribution_reason_code,
    attribution_resolved_at_epoch_millis = excluded.attribution_resolved_at_epoch_millis,
    commerce_order_id = excluded.commerce_order_id,
    commerce_subscription_id = excluded.commerce_subscription_id,
    commerce_payment_id = excluded.commerce_payment_id,
    billing_wallet_id = excluded.billing_wallet_id,
    usage_attribution_schema_version = excluded.usage_attribution_schema_version,
    usage_attribution_snapshot = excluded.usage_attribution_snapshot,
    membership_subscription_id = excluded.membership_subscription_id,
    membership_seat_assignment_id = excluded.membership_seat_assignment_id,
    membership_seat_no = excluded.membership_seat_no,
    membership_subscription_status = excluded.membership_subscription_status,
    organization_member_id = excluded.organization_member_id
WHERE NOT EXISTS (
    SELECT 1
    FROM ai_metering_usage settled_usage
    WHERE settled_usage.tenant_id = ai_metering_request_trace.tenant_id
      AND settled_usage.organization_id = ai_metering_request_trace.organization_id
      AND settled_usage.request_id = ai_metering_request_trace.request_id
      AND settled_usage.settlement_status IS DISTINCT FROM 0
)
RETURNING id
"#;

const UPSERT_TRACE_DETAIL: &str = r#"
INSERT INTO ai_metering_request_trace_detail
    (request_trace_id, tenant_id, organization_id,
     usage_attribution_snapshot, metadata, created_at, updated_at)
VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (request_trace_id) DO UPDATE SET
    usage_attribution_snapshot = excluded.usage_attribution_snapshot,
    metadata = excluded.metadata,
    updated_at = CURRENT_TIMESTAMP
"#;

const UPSERT_USAGE_FACT: &str = r#"
INSERT INTO ai_metering_usage
    (id, uuid, tenant_id, organization_id, user_id, request_id, trace_id, payload_hash, status,
     api_key_id, api_key_name_snapshot, account_group_id, account_group_snapshot,
     owner_type, owner_id, catalog_key, requested_model_catalog_key, model, provider_native_model,
     region_code, account_id, modality, usage_type, billing_meter_code,
     billable_quantity, prompt_tokens, cached_tokens, completion_tokens, total_tokens,
     request_count, result_count, item_count, character_count, image_count,
     audio_seconds, video_seconds, base_input_unit_price,
     base_output_unit_price, cache_read_unit_price, rate_multiplier, reference_multiplier,
     official_reference_amount, upstream_cost_amount, customer_charge_amount,
     currency, pricing_plan_code, pricing_snapshot, occurred_at, settlement_status, idempotency_key,
     debit_points, owner_name_snapshot,
     authorization_organization_id, billing_organization_id, application_id,
     enterprise_order_id, enterprise_order_no, seat_id, seat_name_snapshot,
     seat_assigned_at_epoch_millis, seat_allocation_method, seat_policy_id,
     user_name_snapshot, authorization_organization_name_snapshot,
     billing_organization_name_snapshot, usage_attribution_status,
     seat_attribution_status, attribution_reason_code,
     attribution_resolved_at_epoch_millis, commerce_order_id,
     commerce_subscription_id, commerce_payment_id, billing_wallet_id,
     usage_attribution_schema_version, usage_attribution_snapshot,
     membership_subscription_id, membership_seat_assignment_id, membership_seat_no,
     membership_subscription_status, unit_size, organization_member_id)
VALUES
    ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9, $10, $11, $12, $13, $14, $15, $16, $17,
     $18, $19, $20, $21, $22, $23, $24::numeric, $25, $26, $27, $28, $29, $30, $31, $32,
     $33, $34::numeric, $35::numeric, $36::numeric, $37::numeric, $38::numeric,
     $39::numeric, $40::numeric, $41::numeric, $42::numeric, $43::numeric,
     $44, $45, $46::jsonb, to_timestamp($47::double precision / 1000.0), $48, $49, $50,
     $51, $52, $53, $54, $55, $56, $57, $58, $59, $60, $61, $62, $63,
     $64, $65, $66, $67, $68, $69, $70, $71, $72, $73, $74::jsonb,
     $75, $76, $77, $78, $79::numeric, $80)
ON CONFLICT (tenant_id, organization_id, request_id, usage_type) DO UPDATE SET
    trace_id = excluded.trace_id,
    payload_hash = excluded.payload_hash,
    api_key_id = excluded.api_key_id,
    api_key_name_snapshot = excluded.api_key_name_snapshot,
    account_group_id = excluded.account_group_id,
    account_group_snapshot = excluded.account_group_snapshot,
    owner_type = excluded.owner_type,
    owner_id = excluded.owner_id,
    catalog_key = excluded.catalog_key,
    requested_model_catalog_key = excluded.requested_model_catalog_key,
    model = excluded.model,
    provider_native_model = excluded.provider_native_model,
    region_code = excluded.region_code,
    account_id = excluded.account_id,
    modality = excluded.modality,
    billing_meter_code = excluded.billing_meter_code,
    billable_quantity = excluded.billable_quantity,
    prompt_tokens = excluded.prompt_tokens,
    cached_tokens = excluded.cached_tokens,
    completion_tokens = excluded.completion_tokens,
    total_tokens = excluded.total_tokens,
    request_count = excluded.request_count,
    result_count = excluded.result_count,
    item_count = excluded.item_count,
    character_count = excluded.character_count,
    image_count = excluded.image_count,
    audio_seconds = excluded.audio_seconds,
    video_seconds = excluded.video_seconds,
    base_input_unit_price = excluded.base_input_unit_price,
    base_output_unit_price = excluded.base_output_unit_price,
    cache_read_unit_price = excluded.cache_read_unit_price,
    rate_multiplier = excluded.rate_multiplier,
    reference_multiplier = excluded.reference_multiplier,
    official_reference_amount = excluded.official_reference_amount,
    upstream_cost_amount = excluded.upstream_cost_amount,
    customer_charge_amount = excluded.customer_charge_amount,
    currency = excluded.currency,
    pricing_plan_code = excluded.pricing_plan_code,
    pricing_snapshot = excluded.pricing_snapshot,
    owner_name_snapshot = excluded.owner_name_snapshot,
    idempotency_key = excluded.idempotency_key,
    occurred_at = excluded.occurred_at,
    settlement_status = excluded.settlement_status,
    debit_points = excluded.debit_points,
    -- Attribution belongs to the request that produced this usage fact. The
    -- replay guard below already proves the payload hash (which covers
    -- attribution) is unchanged, so projecting the columns cannot rewrite a
    -- fact under a different identity; omitting them instead froze the first
    -- writer's seat and user name onto a second request's fact.
    authorization_organization_id = excluded.authorization_organization_id,
    billing_organization_id = excluded.billing_organization_id,
    application_id = excluded.application_id,
    enterprise_order_id = excluded.enterprise_order_id,
    enterprise_order_no = excluded.enterprise_order_no,
    seat_id = excluded.seat_id,
    seat_name_snapshot = excluded.seat_name_snapshot,
    seat_assigned_at_epoch_millis = excluded.seat_assigned_at_epoch_millis,
    seat_allocation_method = excluded.seat_allocation_method,
    seat_policy_id = excluded.seat_policy_id,
    user_name_snapshot = excluded.user_name_snapshot,
    authorization_organization_name_snapshot = excluded.authorization_organization_name_snapshot,
    billing_organization_name_snapshot = excluded.billing_organization_name_snapshot,
    usage_attribution_status = excluded.usage_attribution_status,
    seat_attribution_status = excluded.seat_attribution_status,
    attribution_reason_code = excluded.attribution_reason_code,
    attribution_resolved_at_epoch_millis = excluded.attribution_resolved_at_epoch_millis,
    commerce_order_id = excluded.commerce_order_id,
    commerce_subscription_id = excluded.commerce_subscription_id,
    commerce_payment_id = excluded.commerce_payment_id,
    billing_wallet_id = excluded.billing_wallet_id,
    usage_attribution_schema_version = excluded.usage_attribution_schema_version,
    usage_attribution_snapshot = excluded.usage_attribution_snapshot,
    membership_subscription_id = excluded.membership_subscription_id,
    membership_seat_assignment_id = excluded.membership_seat_assignment_id,
    membership_seat_no = excluded.membership_seat_no,
    membership_subscription_status = excluded.membership_subscription_status,
    unit_size = excluded.unit_size,
    organization_member_id = excluded.organization_member_id
WHERE ai_metering_usage.settlement_status = 0
  AND ai_metering_usage.idempotency_key IS NOT DISTINCT FROM excluded.idempotency_key
  AND ai_metering_usage.payload_hash = excluded.payload_hash
RETURNING id
"#;

const UPSERT_USAGE_DETAIL: &str = r#"
INSERT INTO ai_metering_usage_detail
    (usage_id, tenant_id, organization_id, pricing_snapshot,
     usage_attribution_snapshot, metadata, created_at, updated_at)
VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, '{}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (usage_id) DO UPDATE SET
    pricing_snapshot = excluded.pricing_snapshot,
    usage_attribution_snapshot = excluded.usage_attribution_snapshot,
    updated_at = CURRENT_TIMESTAMP
"#;

const UPSERT_USAGE_MEASUREMENT: &str = r#"
INSERT INTO cloudrouter_usage_measurement
    (id, uuid, tenant_id, organization_id, user_id, request_id, trace_id,
     idempotency_key, status, metadata, invocation_id, measurement_key,
     api_key_id, account_id, product_code, operation_code, meter_code,
     vendor_code, provider_code, region_code, catalog_key, quantity, unit_code,
     measurement_source, dimensions_json, occurred_at)
VALUES
    ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9::jsonb, $10, $11, $12, $13,
     $14, $15, $16, $17, $18, $19, $20, $21::numeric, $22, $23, $24::jsonb,
     to_timestamp($25::double precision / 1000.0))
ON CONFLICT (tenant_id, organization_id, invocation_id, measurement_key)
DO UPDATE SET measurement_key = cloudrouter_usage_measurement.measurement_key
WHERE cloudrouter_usage_measurement.idempotency_key IS NOT DISTINCT FROM excluded.idempotency_key
  AND cloudrouter_usage_measurement.user_id IS NOT DISTINCT FROM excluded.user_id
  AND cloudrouter_usage_measurement.request_id IS NOT DISTINCT FROM excluded.request_id
  AND cloudrouter_usage_measurement.trace_id IS NOT DISTINCT FROM excluded.trace_id
  AND cloudrouter_usage_measurement.api_key_id IS NOT DISTINCT FROM excluded.api_key_id
  AND cloudrouter_usage_measurement.account_id IS NOT DISTINCT FROM excluded.account_id
  AND cloudrouter_usage_measurement.product_code = excluded.product_code
  AND cloudrouter_usage_measurement.operation_code = excluded.operation_code
  AND cloudrouter_usage_measurement.meter_code = excluded.meter_code
  AND cloudrouter_usage_measurement.vendor_code = excluded.vendor_code
  AND cloudrouter_usage_measurement.provider_code IS NOT DISTINCT FROM excluded.provider_code
  AND cloudrouter_usage_measurement.region_code IS NOT DISTINCT FROM excluded.region_code
  AND cloudrouter_usage_measurement.catalog_key IS NOT DISTINCT FROM excluded.catalog_key
  AND cloudrouter_usage_measurement.quantity = excluded.quantity
  AND cloudrouter_usage_measurement.unit_code = excluded.unit_code
  AND cloudrouter_usage_measurement.measurement_source = excluded.measurement_source
  AND cloudrouter_usage_measurement.dimensions_json = excluded.dimensions_json
  AND cloudrouter_usage_measurement.occurred_at = excluded.occurred_at
RETURNING id
"#;

const UPSERT_RATING_DECISION: &str = r#"
INSERT INTO cloudrouter_rating_decision
    (id, uuid, tenant_id, organization_id, user_id, request_id, trace_id,
     idempotency_key, status, metadata, invocation_id, measurement_id,
     decision_status, billability, reason_code, strategy_code, calculation_mode,
     charge_timing, quantity_aggregation, price_book_tenant_id,
     price_book_organization_id, price_book_id, rate_id,
     account_rate_card_tenant_id, account_rate_card_organization_id,
     account_rate_card_id, pricing_plan_tenant_id, pricing_plan_organization_id,
     pricing_plan_id, pricing_rule_id,
     measured_quantity, rated_quantity, unit_size, reference_unit_price,
     cost_unit_price, unit_price, reference_amount, cost_amount, amount,
     currency_code, billing_components, pricing_snapshot, pricing_layer, decided_at,
     requested_model, provider_native_model, sale_multiplier)
VALUES
    ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9::jsonb, $10, $11, $12, $13,
     $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26,
     $27, $28, $29, $30::numeric, $31::numeric, $32::numeric, $33::numeric,
     $34::numeric, $35::numeric, $36::numeric, $37::numeric, $38::numeric, $39,
     $40::jsonb, $41::jsonb, NULLIF($43::text, '')::varchar(32), to_timestamp($42::double precision / 1000.0),
     $44, $45, $46::numeric)
ON CONFLICT (tenant_id, organization_id, measurement_id)
DO UPDATE SET measurement_id = cloudrouter_rating_decision.measurement_id
WHERE cloudrouter_rating_decision.idempotency_key IS NOT DISTINCT FROM excluded.idempotency_key
  AND cloudrouter_rating_decision.user_id IS NOT DISTINCT FROM excluded.user_id
  AND cloudrouter_rating_decision.request_id IS NOT DISTINCT FROM excluded.request_id
  AND cloudrouter_rating_decision.trace_id IS NOT DISTINCT FROM excluded.trace_id
  AND cloudrouter_rating_decision.invocation_id = excluded.invocation_id
  AND cloudrouter_rating_decision.decision_status = excluded.decision_status
  AND cloudrouter_rating_decision.billability = excluded.billability
  AND cloudrouter_rating_decision.reason_code = excluded.reason_code
  AND cloudrouter_rating_decision.strategy_code IS NOT DISTINCT FROM excluded.strategy_code
  AND cloudrouter_rating_decision.calculation_mode IS NOT DISTINCT FROM excluded.calculation_mode
  AND cloudrouter_rating_decision.charge_timing IS NOT DISTINCT FROM excluded.charge_timing
  AND cloudrouter_rating_decision.quantity_aggregation IS NOT DISTINCT FROM excluded.quantity_aggregation
  AND cloudrouter_rating_decision.price_book_tenant_id IS NOT DISTINCT FROM excluded.price_book_tenant_id
  AND cloudrouter_rating_decision.price_book_organization_id IS NOT DISTINCT FROM excluded.price_book_organization_id
  AND cloudrouter_rating_decision.price_book_id IS NOT DISTINCT FROM excluded.price_book_id
  AND cloudrouter_rating_decision.rate_id IS NOT DISTINCT FROM excluded.rate_id
  AND cloudrouter_rating_decision.account_rate_card_tenant_id IS NOT DISTINCT FROM excluded.account_rate_card_tenant_id
  AND cloudrouter_rating_decision.account_rate_card_organization_id IS NOT DISTINCT FROM excluded.account_rate_card_organization_id
  AND cloudrouter_rating_decision.account_rate_card_id IS NOT DISTINCT FROM excluded.account_rate_card_id
  AND cloudrouter_rating_decision.pricing_plan_tenant_id IS NOT DISTINCT FROM excluded.pricing_plan_tenant_id
  AND cloudrouter_rating_decision.pricing_plan_organization_id IS NOT DISTINCT FROM excluded.pricing_plan_organization_id
  AND cloudrouter_rating_decision.pricing_plan_id IS NOT DISTINCT FROM excluded.pricing_plan_id
  AND cloudrouter_rating_decision.pricing_rule_id IS NOT DISTINCT FROM excluded.pricing_rule_id
  AND cloudrouter_rating_decision.measured_quantity = excluded.measured_quantity
  AND cloudrouter_rating_decision.rated_quantity = excluded.rated_quantity
  AND cloudrouter_rating_decision.unit_size IS NOT DISTINCT FROM excluded.unit_size
  AND cloudrouter_rating_decision.reference_unit_price IS NOT DISTINCT FROM excluded.reference_unit_price
  AND cloudrouter_rating_decision.cost_unit_price IS NOT DISTINCT FROM excluded.cost_unit_price
  AND cloudrouter_rating_decision.unit_price IS NOT DISTINCT FROM excluded.unit_price
  AND cloudrouter_rating_decision.reference_amount IS NOT DISTINCT FROM excluded.reference_amount
  AND cloudrouter_rating_decision.cost_amount IS NOT DISTINCT FROM excluded.cost_amount
  AND cloudrouter_rating_decision.amount IS NOT DISTINCT FROM excluded.amount
  AND cloudrouter_rating_decision.currency_code IS NOT DISTINCT FROM excluded.currency_code
  AND cloudrouter_rating_decision.billing_components = excluded.billing_components
  AND cloudrouter_rating_decision.pricing_snapshot = excluded.pricing_snapshot
  AND cloudrouter_rating_decision.pricing_layer IS NOT DISTINCT FROM excluded.pricing_layer
  AND cloudrouter_rating_decision.requested_model IS NOT DISTINCT FROM excluded.requested_model
  AND cloudrouter_rating_decision.provider_native_model IS NOT DISTINCT FROM excluded.provider_native_model
  AND cloudrouter_rating_decision.sale_multiplier IS NOT DISTINCT FROM excluded.sale_multiplier
RETURNING id, decision_status, pricing_layer, billability
"#;

const UPSERT_RATING_DECISION_DETAIL: &str = r#"
INSERT INTO cloudrouter_rating_decision_detail
    (decision_id, tenant_id, organization_id, pricing_snapshot, metadata,
     created_at, updated_at)
VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (decision_id) DO UPDATE SET
    pricing_snapshot = excluded.pricing_snapshot,
    metadata = excluded.metadata,
    updated_at = CURRENT_TIMESTAMP
"#;

const UPSERT_CHARGE_LINE: &str = r#"
INSERT INTO cloudrouter_charge_line
    (id, uuid, tenant_id, organization_id, user_id, request_id, trace_id,
     idempotency_key, status, metadata, invocation_id, rating_decision_id,
     account_id, charge_status, product_code, operation_code, meter_code,
     quantity, reference_amount, cost_amount, amount, currency_code, charged_at,
     debit_points)
VALUES
    ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9::jsonb, $10, $11, $12, $13,
     $14, $15, $16, $17::numeric, $18::numeric, $19::numeric, $20::numeric,
     $21, to_timestamp($22::double precision / 1000.0), $23)
ON CONFLICT (tenant_id, organization_id, rating_decision_id)
DO UPDATE SET charge_status = cloudrouter_charge_line.charge_status
WHERE cloudrouter_charge_line.idempotency_key IS NOT DISTINCT FROM excluded.idempotency_key
  AND cloudrouter_charge_line.user_id IS NOT DISTINCT FROM excluded.user_id
  AND cloudrouter_charge_line.request_id IS NOT DISTINCT FROM excluded.request_id
  AND cloudrouter_charge_line.trace_id IS NOT DISTINCT FROM excluded.trace_id
  AND cloudrouter_charge_line.invocation_id = excluded.invocation_id
  AND cloudrouter_charge_line.account_id IS NOT DISTINCT FROM excluded.account_id
  AND cloudrouter_charge_line.product_code = excluded.product_code
  AND cloudrouter_charge_line.operation_code = excluded.operation_code
  AND cloudrouter_charge_line.meter_code = excluded.meter_code
  AND cloudrouter_charge_line.quantity = excluded.quantity
  AND cloudrouter_charge_line.reference_amount = excluded.reference_amount
  AND cloudrouter_charge_line.cost_amount = excluded.cost_amount
  AND cloudrouter_charge_line.amount = excluded.amount
  AND cloudrouter_charge_line.currency_code = excluded.currency_code
  AND cloudrouter_charge_line.charged_at = excluded.charged_at
"#;

const LOAD_OFFICIAL_RATE_IDENTITY: &str = r#"
SELECT
    book.tenant_id AS price_book_tenant_id,
    book.organization_id AS price_book_organization_id,
    book.id AS price_book_id,
    rate.id AS rate_id,
    rate.unit_size::text AS unit_size,
    rate.unit_price::text AS unit_price,
    rate.currency_code
FROM pricing_price_book book
JOIN pricing_rate rate
  ON rate.tenant_id = book.tenant_id
 AND rate.organization_id = book.organization_id
 AND rate.price_book_id = book.id
WHERE book.tenant_id = $1
  AND book.organization_id = $2
  AND book.id = $3
  AND rate.id = $4
  AND book.price_book_code = $5
  AND book.lifecycle_state IN ('active', 'retired')
  AND book.status = 1
  AND book.deleted_at IS NULL
  AND rate.rate_hash = $6
  AND rate.product_code = $7
  AND rate.operation_code = $8
  AND rate.meter_code = $9
  AND rate.catalog_key = $10
  AND book.vendor_code = $11
  AND book.region_code = $14
  AND rate.vendor_code = $11
  -- Official-reference and customer-charge books store the vendor code in
  -- rate.provider_code (see official_pricing_sync and load_prices); only
  -- upstream-cost books key provider_code to the routing supplier. Match the
  -- PriceService resolution semantics instead of forcing supplier equality.
  AND (rate.provider_code IS NULL
       OR rate.provider_code = ''
       OR rate.provider_code = $11
       OR rate.provider_code = $12)
  AND (rate.account_id IS NULL OR rate.account_id = $13)
  AND rate.region_code = $14
  AND rate.billability = $15
  AND rate.charge_timing = $16
  AND rate.calculation_mode = $17
  AND rate.quantity_aggregation = $18
  AND rate.conditions = $19::jsonb
  AND rate.status = 1
  AND rate.deleted_at IS NULL
  AND book.effective_from <= to_timestamp($20::double precision / 1000.0)
  AND (book.effective_to IS NULL OR book.effective_to > to_timestamp($20::double precision / 1000.0))
  AND rate.effective_from <= to_timestamp($20::double precision / 1000.0)
  AND (rate.effective_to IS NULL OR rate.effective_to > to_timestamp($20::double precision / 1000.0))
"#;

const LOAD_PRICING_POLICY_IDENTITY: &str = r#"
SELECT
    rate_card.tenant_id AS account_rate_card_tenant_id,
    rate_card.organization_id AS account_rate_card_organization_id,
    rate_card.id AS account_rate_card_id,
    plan.tenant_id AS pricing_plan_tenant_id,
    plan.organization_id AS pricing_plan_organization_id,
    plan.id AS pricing_plan_id,
    rule.id AS pricing_rule_id,
    rule.formula_mode,
    rule.multiplier::text AS multiplier,
    rule.markup_amount::text AS markup_amount,
    rule.unit_price_override::text AS unit_price_override,
    plan.currency_code
FROM cloudrouter_account_rate_card rate_card
JOIN cloudrouter_pricing_plan plan
  ON plan.tenant_id = rate_card.pricing_plan_tenant_id
 AND plan.organization_id = rate_card.pricing_plan_organization_id
 AND plan.id = rate_card.pricing_plan_id
JOIN cloudrouter_pricing_rule rule
  ON rule.tenant_id = plan.tenant_id
 AND rule.organization_id = plan.organization_id
 AND rule.pricing_plan_id = plan.id
WHERE rate_card.tenant_id = $1
  AND rate_card.organization_id = $2
  AND rate_card.id = $3
  AND plan.tenant_id = $4
  AND plan.organization_id = $5
  AND plan.id = $6
  AND plan.plan_code = $7
  AND rule.tenant_id = $8
  AND rule.organization_id = $9
  AND rule.id = $10
  AND rate_card.status = 1
  AND rate_card.deleted_at IS NULL
  AND rate_card.effective_from <= to_timestamp($11::double precision / 1000.0)
  AND (rate_card.effective_to IS NULL OR rate_card.effective_to > to_timestamp($11::double precision / 1000.0))
  AND plan.status = 1
  AND plan.deleted_at IS NULL
  AND plan.effective_from <= to_timestamp($11::double precision / 1000.0)
  AND (plan.effective_to IS NULL OR plan.effective_to > to_timestamp($11::double precision / 1000.0))
  AND rule.status = 1
  AND rule.deleted_at IS NULL
  AND rule.effective_from <= to_timestamp($11::double precision / 1000.0)
  AND (rule.effective_to IS NULL OR rule.effective_to > to_timestamp($11::double precision / 1000.0))
"#;

#[derive(Debug, sqlx::FromRow)]
struct ActiveOfficialRateRow {
    price_book_tenant_id: i64,
    price_book_organization_id: i64,
    price_book_id: i64,
    rate_id: i64,
    unit_size: String,
    unit_price: String,
    currency_code: String,
}

#[derive(Debug, sqlx::FromRow)]
struct ActivePricingPlanRow {
    account_rate_card_tenant_id: i64,
    account_rate_card_organization_id: i64,
    account_rate_card_id: i64,
    pricing_plan_tenant_id: i64,
    pricing_plan_organization_id: i64,
    pricing_plan_id: i64,
    pricing_rule_id: i64,
    formula_mode: String,
    multiplier: String,
    markup_amount: String,
    unit_price_override: Option<String>,
    currency_code: String,
}

#[derive(Debug, sqlx::FromRow)]
struct PersistedRatingDecisionRow {
    id: i64,
    decision_status: String,
    /// Pricing layer reported by the decision
    /// (`plan_reference`, `plan_rule`, `group_resource`, `group_multiplier`).
    ///
    /// The column is nullable: a decision taken without a plan, rule or group
    /// resource source records no layer. Decoding it as `String` failed every
    /// such write with "unexpected null", so the rating decision was never
    /// persisted and the usage fact dead-lettered. No writer reads the value
    /// back, so it is retained here only to keep the `RETURNING` projection and
    /// this row struct in step for the column-name contract test.
    #[allow(dead_code)]
    pricing_layer: Option<String>,
    billability: String,
}

#[derive(Debug, Clone)]
pub struct PostgresGatewayUsageRecorder {
    pool: PgPool,
    attribution: GatewayTraceAttribution,
}

impl PostgresGatewayUsageRecorder {
    pub fn new(pool: PgPool) -> Self {
        Self {
            pool,
            attribution: GatewayTraceAttribution::default(),
        }
    }

    pub fn new_with_attribution(pool: PgPool, attribution: GatewayTraceAttribution) -> Self {
        Self { pool, attribution }
    }

    /// Loads the configured cash→Token-Bank exchange settings used to convert a
    /// usage fact's cash amount into recorded `debit_points`. Returns `None`
    /// only when the rule cannot be read at all, so the recorder never invents
    /// points at a rate the wallet did not use.
    async fn load_points_settings(&self) -> Option<RechargeSettingsModel> {
        match load_recharge_settings_model(
            &self.pool,
            AdminMarketingSubject {
                tenant_id: 0,
                organization_id: 0,
                operator_id: 0,
                operator_type: 0,
            },
        )
        .await
        {
            Ok(settings) => Some(settings),
            Err(error) => {
                tracing::warn!(
                    stage = "gateway_usage_recorder",
                    error = %error,
                    "recharge exchange settings unavailable; usage facts cannot be converted to Token Bank points"
                );
                None
            }
        }
    }
}

impl GatewayUsageRecorder for PostgresGatewayUsageRecorder {
    fn record_gateway_trace<'a>(
        &'a self,
        command: GatewayRequestTraceCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            let context = GatewayAccountingRecordContext::from_trace(
                &command,
                self.attribution.clone(),
                current_epoch_millis(),
            )?;
            self.record_gateway_trace_with_context(command, context)
                .await
        })
    }

    fn record_gateway_usage<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            let context = GatewayAccountingRecordContext::from_usage(
                &command,
                self.attribution.clone(),
                current_epoch_millis(),
            )?;
            self.record_gateway_usage_with_context(command, context)
                .await
        })
    }

    fn record_gateway_usage_batch<'a>(
        &'a self,
        commands: Vec<GatewayUsageRecordCommand>,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            if commands.is_empty() {
                return Ok(());
            }
            let recorded_at = current_epoch_millis();
            let mut records = Vec::with_capacity(commands.len());
            for command in commands {
                command.validate()?;
                let context = GatewayAccountingRecordContext::from_usage(
                    &command,
                    self.attribution.clone(),
                    recorded_at,
                )?;
                context.validate()?;
                records.push((command, context));
            }

            // Resolve the configured cash→Token-Bank exchange rate before the
            // first fact is written: facts recorded outside the settlement
            // allocation path must convert their cash amount with the same rate
            // the wallet uses, not a hardcoded default. Loaded BEFORE `begin()`
            // so the transaction never holds one pooled connection while a
            // settings query occupies a second (doubled connection occupancy
            // per concurrent recording under pool pressure).
            let points_settings = self.load_points_settings().await;
            let mut transaction = self.pool.begin().await.map_err(|error| {
                store_error("failed to begin gateway usage batch transaction", error)
            })?;
            for (trace_command, context) in aggregate_batch_traces(&records)? {
                upsert_trace(&mut transaction, &trace_command, &context).await?;
            }
            for (command, context) in &records {
                // A frozen fact (settled or awaiting settlement retry) must not
                // rewrite its measurement/rating/charge projections from a
                // replay payload. The fact and its ledger lines commit in one
                // transaction, so a frozen fact implies the projections exist.
                if usage_fact_is_frozen(&mut transaction, command, context).await? {
                    continue;
                }
                let chargeable = upsert_billing_ledger(
                    &mut transaction,
                    command,
                    context,
                    points_settings.as_ref(),
                )
                .await?;
                if chargeable {
                    upsert_usage_fact(
                        &mut transaction,
                        command,
                        context,
                        points_settings.as_ref(),
                    )
                    .await?;
                }
            }
            transaction.commit().await.map_err(|error| {
                store_error("failed to commit gateway usage batch transaction", error)
            })?;
            Ok(())
        })
    }

    fn record_gateway_trace_with_context<'a>(
        &'a self,
        command: GatewayRequestTraceCommand,
        context: GatewayAccountingRecordContext,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            command.validate()?;
            context.validate()?;
            let mut connection = self.pool.acquire().await.map_err(|error| {
                store_error("failed to acquire gateway trace connection", error)
            })?;
            upsert_trace(&mut connection, &command, &context).await?;
            Ok(())
        })
    }

    fn record_gateway_usage_with_context<'a>(
        &'a self,
        command: GatewayUsageRecordCommand,
        context: GatewayAccountingRecordContext,
    ) -> GatewayUsageRecordFuture<'a> {
        Box::pin(async move {
            command.validate()?;
            context.validate()?;
            let trace_command = command.trace_command();
            // Loaded before `begin()` for the same single-connection reason
            // as the batch path above.
            let points_settings = self.load_points_settings().await;
            let mut transaction =
                self.pool.begin().await.map_err(|error| {
                    store_error("failed to begin gateway usage transaction", error)
                })?;
            upsert_trace(&mut transaction, &trace_command, &context).await?;
            if !usage_fact_is_frozen(&mut transaction, &command, &context).await? {
                let chargeable = upsert_billing_ledger(
                    &mut transaction,
                    &command,
                    &context,
                    points_settings.as_ref(),
                )
                .await?;
                if chargeable {
                    upsert_usage_fact(
                        &mut transaction,
                        &command,
                        &context,
                        points_settings.as_ref(),
                    )
                    .await?;
                }
            }
            transaction.commit().await.map_err(|error| {
                store_error("failed to commit gateway usage transaction", error)
            })?;
            Ok(())
        })
    }
}

fn aggregate_batch_traces(
    records: &[(GatewayUsageRecordCommand, GatewayAccountingRecordContext)],
) -> Result<Vec<(GatewayRequestTraceCommand, GatewayAccountingRecordContext)>, DomainError> {
    let mut traces = BTreeMap::<
        (i64, i64, String),
        (GatewayRequestTraceCommand, GatewayAccountingRecordContext),
    >::new();
    for (command, context) in records {
        let key = (
            command.tenant_id,
            command.organization_id,
            command.request_id.clone(),
        );
        let prompt_tokens = checked_trace_sum(
            "prompt_tokens",
            command.prompt_tokens,
            command.cached_tokens,
        )?;
        match traces.entry(key) {
            std::collections::btree_map::Entry::Vacant(entry) => {
                let mut trace = command.trace_command();
                trace.prompt_tokens = prompt_tokens;
                entry.insert((trace, context.clone()));
            }
            std::collections::btree_map::Entry::Occupied(mut entry) => {
                let trace = &mut entry.get_mut().0;
                trace.prompt_tokens =
                    checked_trace_sum("prompt_tokens", trace.prompt_tokens, prompt_tokens)?;
                trace.cached_tokens =
                    checked_trace_sum("cached_tokens", trace.cached_tokens, command.cached_tokens)?;
                trace.completion_tokens = checked_trace_sum(
                    "completion_tokens",
                    trace.completion_tokens,
                    command.completion_tokens,
                )?;
                trace.total_tokens =
                    checked_trace_sum("total_tokens", trace.total_tokens, command.total_tokens)?;
                trace.latency_ms = max_optional(trace.latency_ms, command.latency_ms);
                trace.ttft_ms = max_optional(trace.ttft_ms, command.ttft_ms);
                if trace.provider_error_code.is_none() {
                    trace.provider_error_code = command.provider_error_code.clone();
                }
                if trace.error_type.is_none() {
                    trace.error_type = command.error_type.clone();
                }
                if trace.error_message_masked.is_none() {
                    trace.error_message_masked = command.error_message_masked.clone();
                }
            }
        }
    }
    Ok(traces.into_values().collect())
}

fn checked_trace_sum(field: &str, left: i64, right: i64) -> Result<i64, DomainError> {
    left.checked_add(right).ok_or_else(|| {
        DomainError::new(format!(
            "gateway batch trace {field} exceeds supported integer range"
        ))
    })
}

fn max_optional(left: Option<i64>, right: Option<i64>) -> Option<i64> {
    match (left, right) {
        (Some(left), Some(right)) => Some(left.max(right)),
        (Some(value), None) | (None, Some(value)) => Some(value),
        (None, None) => None,
    }
}

async fn upsert_trace(
    connection: &mut PgConnection,
    command: &GatewayRequestTraceCommand,
    context: &GatewayAccountingRecordContext,
) -> Result<(), DomainError> {
    let metadata = trace_metadata_json(command);
    let attribution = &context.attribution;
    let usage_attribution = &command.usage_attribution;
    let attribution_snapshot = usage_attribution_snapshot(usage_attribution)?;
    let trace_id = next_cloud_runtime_id("ai_metering_request_trace")?;
    let persisted_trace_id = sqlx::query_scalar::<_, i64>(UPSERT_TRACE)
        .bind(trace_id)
        .bind(trace_uuid(command))
        .bind(command.tenant_id)
        .bind(command.organization_id)
        .bind(command.user_id)
        .bind(&command.request_id)
        .bind(command.trace_id.as_deref())
        .bind(command.api_key_id)
        .bind(&command.api_key_name_snapshot)
        .bind(command.account_group_id)
        .bind(&command.upstream_account_group_snapshot)
        .bind(command.billing_owner.usage_owner_type())
        .bind(usage_owner_id(
            command.billing_owner,
            command.user_id,
            command.organization_id,
        ))
        .bind(command.account_id)
        .bind(Option::<&str>::None)
        .bind(&command.requested_model)
        .bind(&command.requested_model_catalog_key)
        .bind(&command.provider_model)
        .bind(&command.provider_native_model)
        .bind(attribution.gateway_instance_id)
        .bind(attribution.gateway_instance_code_snapshot.as_deref())
        .bind(attribution.gateway_region_code_snapshot.as_deref())
        .bind(attribution.gateway_node_name_snapshot.as_deref())
        .bind(&command.region_code)
        .bind(&command.request_path)
        .bind(&command.request_path)
        .bind(&command.http_method)
        .bind(command.http_status.map(i64::from))
        .bind(context.started_at_epoch_millis)
        .bind(context.ended_at_epoch_millis)
        .bind(command.streaming)
        .bind(command.prompt_tokens)
        .bind(command.cached_tokens)
        .bind(command.completion_tokens)
        .bind(command.total_tokens)
        .bind(command.latency_ms)
        .bind(command.ttft_ms)
        .bind(command.provider_error_code.as_deref())
        .bind(command.error_type.as_deref())
        .bind(command.error_message_masked.as_deref())
        .bind(&metadata)
        .bind(context.user_agent_hash.as_deref())
        .bind(command.client_ip.as_deref())
        .bind(command.billing_owner_name.as_deref())
        .bind(usage_attribution_organization_id(
            usage_attribution,
            usage_attribution.authorization_organization_id,
        ))
        .bind(usage_attribution_organization_id(
            usage_attribution,
            usage_attribution.billing_organization_id,
        ))
        .bind(usage_attribution.application_id.as_deref())
        .bind(usage_attribution.enterprise_order_id.as_deref())
        .bind(usage_attribution.enterprise_order_no.as_deref())
        .bind(usage_attribution.seat_id.as_deref())
        .bind(usage_attribution.seat_name_snapshot.as_deref())
        .bind(usage_attribution.seat_assigned_at_epoch_millis)
        .bind(usage_attribution.seat_allocation_method.as_deref())
        .bind(usage_attribution.seat_policy_id.as_deref())
        .bind(usage_attribution.user_name_snapshot.as_deref())
        .bind(
            usage_attribution
                .authorization_organization_name_snapshot
                .as_deref(),
        )
        .bind(
            usage_attribution
                .billing_organization_name_snapshot
                .as_deref(),
        )
        .bind(usage_attribution.status.as_str())
        .bind(usage_attribution.seat_status.as_str())
        .bind(usage_attribution.reason_code.as_deref())
        .bind(usage_attribution.resolved_at_epoch_millis)
        .bind(usage_attribution.commerce_order_id.as_deref())
        .bind(usage_attribution.commerce_subscription_id.as_deref())
        .bind(usage_attribution.commerce_payment_id.as_deref())
        .bind(usage_attribution.billing_wallet_id.as_deref())
        .bind("1.0")
        .bind(&attribution_snapshot)
        .bind(usage_attribution.membership_subscription_id.as_deref())
        .bind(usage_attribution.membership_seat_assignment_id.as_deref())
        .bind(usage_attribution.membership_seat_no)
        .bind(usage_attribution.membership_subscription_status.as_deref())
        .bind(usage_attribution.organization_member_id.as_deref())
        .fetch_optional(&mut *connection)
        .await
        .map_err(|error| store_error("failed to upsert gateway request trace", error))?;
    if let Some(request_trace_id) = persisted_trace_id {
        sqlx::query(UPSERT_TRACE_DETAIL)
            .bind(request_trace_id)
            .bind(command.tenant_id)
            .bind(command.organization_id)
            .bind(&attribution_snapshot)
            .bind(&metadata)
            .execute(&mut *connection)
            .await
            .map_err(|error| store_error("failed to upsert gateway request trace detail", error))?;
    }
    Ok(())
}

/// Returns true when the stored usage fact has left the pending state.
///
/// `settlement_status = 0` is the only mutable state. Any other value means the
/// fact was already settled (or is owned by the settlement retry worker), so a
/// duplicate recording must leave the fact and its projections untouched.
async fn usage_fact_is_frozen(
    connection: &mut PgConnection,
    command: &GatewayUsageRecordCommand,
    context: &GatewayAccountingRecordContext,
) -> Result<bool, DomainError> {
    let stored = sqlx::query_as::<_, (i32, Option<String>)>(
        r#"
        SELECT settlement_status, payload_hash
        FROM ai_metering_usage
        WHERE tenant_id = $1
          AND organization_id = $2
          AND request_id = $3
          AND usage_type = $4
        LIMIT 1
        "#,
    )
    .bind(command.tenant_id)
    .bind(command.organization_id)
    .bind(&command.request_id)
    .bind(command.usage_type)
    .fetch_optional(&mut *connection)
    .await
    .map_err(|error| store_error("failed to load gateway usage fact settlement state", error))?;
    let Some((status, stored_hash)) = stored else {
        return Ok(false);
    };
    if i64::from(status) == SETTLEMENT_PENDING {
        return Ok(false);
    }
    let expected_hash = usage_payload_hash(command, context)?;
    if stored_hash.as_deref() != Some(expected_hash.as_str()) {
        return Err(idempotency_conflict(
            command,
            "settled usage fact payload changed during replay",
        ));
    }
    Ok(true)
}

async fn upsert_usage_fact(
    connection: &mut PgConnection,
    command: &GatewayUsageRecordCommand,
    context: &GatewayAccountingRecordContext,
    points_settings: Option<&RechargeSettingsModel>,
) -> Result<(), DomainError> {
    let payload_hash = usage_payload_hash(command, context)?;
    let usage_attribution = &command.usage_attribution;
    let attribution_snapshot = usage_attribution_snapshot(usage_attribution)?;
    let usage_id = sqlx::query_scalar::<_, i64>(UPSERT_USAGE_FACT)
        .bind(next_cloud_runtime_id("ai_metering_usage")?)
        .bind(usage_uuid(command))
        .bind(command.tenant_id)
        .bind(command.organization_id)
        .bind(command.user_id)
        .bind(&command.request_id)
        .bind(command.trace_id.as_deref())
        .bind(&payload_hash)
        .bind(command.api_key_id)
        .bind(&command.api_key_name_snapshot)
        .bind(command.account_group_id)
        .bind(&command.upstream_account_group_snapshot)
        .bind(command.billing_owner.usage_owner_type())
        .bind(usage_owner_id(
            command.billing_owner,
            command.user_id,
            command.organization_id,
        ))
        .bind(&command.catalog_key)
        .bind(&command.requested_model_catalog_key)
        .bind(&command.requested_model)
        .bind(&command.provider_native_model)
        .bind(&command.region_code)
        .bind(command.account_id)
        .bind(command.modality)
        .bind(command.usage_type)
        .bind(&command.billing_meter_code)
        .bind(&command.billable_quantity)
        .bind(command.prompt_tokens)
        .bind(command.cached_tokens)
        .bind(command.completion_tokens)
        .bind(command.total_tokens)
        .bind(command.request_count)
        .bind(command.result_count)
        .bind(command.item_count)
        .bind(command.character_count)
        .bind(command.image_count)
        .bind(command.audio_seconds.as_deref())
        .bind(command.video_seconds.as_deref())
        .bind(&command.base_input_unit_price)
        .bind(&command.base_output_unit_price)
        .bind(&command.cache_read_unit_price)
        .bind(&command.rate_multiplier)
        .bind(&command.reference_multiplier)
        .bind(&command.official_reference_amount)
        .bind(&command.upstream_cost_amount)
        .bind(&command.customer_charge_amount)
        .bind(&command.currency)
        .bind(&command.pricing_plan_code)
        .bind(&command.pricing_snapshot)
        .bind(context.ended_at_epoch_millis)
        .bind(SETTLEMENT_PENDING)
        .bind(usage_idempotency_key(command))
        .bind(command_debit_points(command, points_settings))
        .bind(command.billing_owner_name.as_deref())
        .bind(usage_attribution_organization_id(
            usage_attribution,
            usage_attribution.authorization_organization_id,
        ))
        .bind(usage_attribution_organization_id(
            usage_attribution,
            usage_attribution.billing_organization_id,
        ))
        .bind(usage_attribution.application_id.as_deref())
        .bind(usage_attribution.enterprise_order_id.as_deref())
        .bind(usage_attribution.enterprise_order_no.as_deref())
        .bind(usage_attribution.seat_id.as_deref())
        .bind(usage_attribution.seat_name_snapshot.as_deref())
        .bind(usage_attribution.seat_assigned_at_epoch_millis)
        .bind(usage_attribution.seat_allocation_method.as_deref())
        .bind(usage_attribution.seat_policy_id.as_deref())
        .bind(usage_attribution.user_name_snapshot.as_deref())
        .bind(
            usage_attribution
                .authorization_organization_name_snapshot
                .as_deref(),
        )
        .bind(
            usage_attribution
                .billing_organization_name_snapshot
                .as_deref(),
        )
        .bind(usage_attribution.status.as_str())
        .bind(usage_attribution.seat_status.as_str())
        .bind(usage_attribution.reason_code.as_deref())
        .bind(usage_attribution.resolved_at_epoch_millis)
        .bind(usage_attribution.commerce_order_id.as_deref())
        .bind(usage_attribution.commerce_subscription_id.as_deref())
        .bind(usage_attribution.commerce_payment_id.as_deref())
        .bind(usage_attribution.billing_wallet_id.as_deref())
        .bind("1.0")
        .bind(&attribution_snapshot)
        .bind(usage_attribution.membership_subscription_id.as_deref())
        .bind(usage_attribution.membership_seat_assignment_id.as_deref())
        .bind(usage_attribution.membership_seat_no)
        .bind(usage_attribution.membership_subscription_status.as_deref())
        .bind(&command.unit_size)
        .bind(usage_attribution.organization_member_id.as_deref())
        .fetch_optional(&mut *connection)
        .await
        .map_err(|error| store_error("failed to upsert gateway usage fact", error))?
        .ok_or_else(|| idempotency_conflict(command, "usage fact payload changed during replay"))?;
    sqlx::query(UPSERT_USAGE_DETAIL)
        .bind(usage_id)
        .bind(command.tenant_id)
        .bind(command.organization_id)
        .bind(&command.pricing_snapshot)
        .bind(&attribution_snapshot)
        .execute(&mut *connection)
        .await
        .map_err(|error| store_error("failed to upsert gateway usage detail", error))?;
    Ok(())
}

async fn upsert_billing_ledger(
    connection: &mut PgConnection,
    command: &GatewayUsageRecordCommand,
    context: &GatewayAccountingRecordContext,
    points_settings: Option<&RechargeSettingsModel>,
) -> Result<bool, DomainError> {
    let measurement_key = format!("{}:{}", command.billing_meter_code, command.usage_type);
    let product_code = ledger_product_code(command);
    let operation_code = ledger_operation_code(command);
    let unit_code = ledger_unit_code(&command.billing_meter_code);
    let dimensions = ledger_dimensions_json(command);
    let measurement_id = sqlx::query_scalar::<_, i64>(UPSERT_USAGE_MEASUREMENT)
        .bind(next_cloud_runtime_id("cloudrouter_usage_measurement")?)
        .bind(stable_uuid_for_usage(
            "meas",
            "billing-measurement-uuid:v1",
            command,
        ))
        .bind(command.tenant_id)
        .bind(command.organization_id)
        .bind(command.user_id)
        .bind(&command.request_id)
        .bind(command.trace_id.as_deref())
        .bind(ledger_idempotency_key("measurement", command))
        .bind(r#"{"source":"gateway_usage"}"#)
        .bind(&command.request_id)
        .bind(&measurement_key)
        .bind(command.api_key_id)
        .bind(command.account_id)
        .bind(&product_code)
        .bind(&operation_code)
        .bind(&command.billing_meter_code)
        .bind(bounded_code(catalog_vendor_code(&command.catalog_key), 64))
        .bind(bounded_code(&command.supplier_code, 64))
        .bind(bounded_code(&command.region_code, 64))
        .bind(&command.catalog_key)
        .bind(&command.billable_quantity)
        .bind(unit_code)
        .bind("provider_response")
        .bind(&dimensions)
        .bind(context.ended_at_epoch_millis)
        .fetch_optional(&mut *connection)
        .await
        .map_err(|error| store_error("failed to upsert cloudrouter usage measurement", error))?
        .ok_or_else(|| {
            idempotency_conflict(command, "usage measurement payload changed during replay")
        })?;

    let resolved_official_rate = load_official_rate_identity(connection, command, context).await?;
    let resolved_pricing_plan = load_pricing_policy_identity(connection, command, context).await?;
    validate_resolved_identities(
        command,
        resolved_official_rate.as_ref(),
        resolved_pricing_plan.as_ref(),
    )?;

    let rated = command.decision_status == "rated" && command.billability == "chargeable";
    let non_chargeable = command.decision_status == "non_chargeable"
        && matches!(command.billability.as_str(), "free" | "not_applicable");
    let charge_amount = DecimalValue::parse(&command.customer_charge_amount)?;
    let creates_charge_line = rated && charge_amount > DecimalValue::ZERO;
    let reference = command.official_rate.as_ref();
    let reference_unit_price = rated
        .then(|| reference.map(|rate| rate.rated_reference_unit_price.as_str()))
        .flatten();
    let cost_unit_price = rated
        .then(|| reference.and_then(|rate| rate.rated_procurement_unit_price.as_deref()))
        .flatten();
    // Persist the customer base unit price BEFORE the sale multiplier so the
    // read projection (base_*_unit_price) keeps the legacy ai_metering_usage
    // semantics: amount = unit_price x rate_multiplier x rated_quantity / unit_size.
    let unit_price = rated
        .then(|| reference.map(|rate| rate.plan_unit_price.as_str()))
        .flatten();
    let reference_amount = rated.then_some(command.official_reference_amount.as_str());
    let cost_amount = rated.then_some(command.upstream_cost_amount.as_str());
    let amount = rated.then_some(command.customer_charge_amount.as_str());
    let currency = rated.then_some(command.currency.as_str());
    let rating_metadata = serde_json::json!({
        "engine": "price-service",
        "priceBookCode": command
            .official_rate
            .as_ref()
            .map(|rate| rate.price_book_code.as_str()),
        "rateHash": command
            .official_rate
            .as_ref()
            .map(|rate| rate.rate_hash.as_str()),
        "pricingPlanCode": command.pricing_plan_code.as_str(),
        "decisionStatus": command.decision_status.as_str(),
        "reasonCode": command.reason_code.as_str(),
    })
    .to_string();
    let sale_multiplier = pricing_snapshot_sale_multiplier(&command.pricing_snapshot);
    let rating_decision = sqlx::query_as::<_, PersistedRatingDecisionRow>(UPSERT_RATING_DECISION)
        .bind(next_cloud_runtime_id("cloudrouter_rating_decision")?)
        .bind(stable_uuid_for_usage(
            "rate",
            "billing-rating-uuid:v1",
            command,
        ))
        .bind(command.tenant_id)
        .bind(command.organization_id)
        .bind(command.user_id)
        .bind(&command.request_id)
        .bind(command.trace_id.as_deref())
        .bind(ledger_idempotency_key("rating", command))
        .bind(&rating_metadata)
        .bind(&command.request_id)
        .bind(measurement_id)
        .bind(&command.decision_status)
        .bind(&command.billability)
        .bind(&command.reason_code)
        .bind(command.strategy_code.as_deref())
        .bind(reference.map(|rate| rate.calculation_mode.as_str()))
        .bind(reference.map(|rate| rate.charge_timing.as_str()))
        .bind(reference.map(|rate| rate.quantity_aggregation.as_str()))
        .bind(
            resolved_official_rate
                .as_ref()
                .map(|rate| rate.price_book_tenant_id),
        )
        .bind(
            resolved_official_rate
                .as_ref()
                .map(|rate| rate.price_book_organization_id),
        )
        .bind(
            resolved_official_rate
                .as_ref()
                .map(|rate| rate.price_book_id),
        )
        .bind(resolved_official_rate.as_ref().map(|rate| rate.rate_id))
        .bind(
            resolved_pricing_plan
                .as_ref()
                .map(|plan| plan.account_rate_card_tenant_id),
        )
        .bind(
            resolved_pricing_plan
                .as_ref()
                .map(|plan| plan.account_rate_card_organization_id),
        )
        .bind(
            resolved_pricing_plan
                .as_ref()
                .map(|plan| plan.account_rate_card_id),
        )
        .bind(
            resolved_pricing_plan
                .as_ref()
                .map(|plan| plan.pricing_plan_tenant_id),
        )
        .bind(
            resolved_pricing_plan
                .as_ref()
                .map(|plan| plan.pricing_plan_organization_id),
        )
        .bind(
            resolved_pricing_plan
                .as_ref()
                .map(|plan| plan.pricing_plan_id),
        )
        .bind(
            resolved_pricing_plan
                .as_ref()
                .map(|plan| plan.pricing_rule_id),
        )
        .bind(&command.billable_quantity)
        .bind(&command.rated_quantity)
        .bind(&command.unit_size)
        .bind(reference_unit_price)
        .bind(cost_unit_price)
        .bind(unit_price)
        .bind(reference_amount)
        .bind(cost_amount)
        .bind(amount)
        .bind(currency)
        .bind(&command.billing_components)
        .bind(&command.pricing_snapshot)
        // `UPSERT_RATING_DECISION` deliberately swaps the last two
        // placeholders: `decided_at` is `$42` (so the millisecond timestamp
        // reads uniformly with the other upserts) and `pricing_layer` is
        // `$43`. Binding them in column order left `$43` unbound, so every
        // rating decision write died with SQLSTATE 08P01 ("bind message
        // supplies 42 parameters, but prepared statement requires 43") and
        // the accounting retry path dead-lettered the usage record.
        .bind(context.ended_at_epoch_millis)
        .bind(&command.pricing_layer)
        .bind(&command.requested_model)
        .bind(&command.provider_native_model)
        .bind(sale_multiplier.as_deref())
        .fetch_optional(&mut *connection)
        .await
        .map_err(|error| store_error("failed to upsert cloudrouter rating decision", error))?
        .ok_or_else(|| {
            idempotency_conflict(command, "rating decision payload changed during replay")
        })?;
    sqlx::query(UPSERT_RATING_DECISION_DETAIL)
        .bind(rating_decision.id)
        .bind(command.tenant_id)
        .bind(command.organization_id)
        .bind(&command.pricing_snapshot)
        .bind(&rating_metadata)
        .execute(&mut *connection)
        .await
        .map_err(|error| {
            store_error("failed to upsert cloudrouter rating decision detail", error)
        })?;

    if !rated && !non_chargeable {
        // Unrated facts have no authoritative price and stay audit-only in the
        // rating decision; they are not a usable billing fact.
        return Ok(false);
    }
    if !rated
        || rating_decision.decision_status != "rated"
        || rating_decision.billability != "chargeable"
    {
        // A non-chargeable pricing decision (free / not_applicable rate) still
        // records a zero-charge usage fact for audit and reconciliation; only
        // the charge line is withheld.
        return Ok(true);
    }
    if !creates_charge_line {
        // A rated chargeable fact with a zero customer amount (zero-price
        // route, waived result-gate/business failure, or BYOK/admission-free
        // waiver) still produces a usage fact for audit and reconciliation.
        // Only the positive-amount charge line is withheld.
        return Ok(true);
    }
    let charge_metadata = serde_json::json!({
        "source": "price-service",
        "priceBookId": resolved_official_rate.as_ref().map(|rate| rate.price_book_id),
        "rateId": resolved_official_rate.as_ref().map(|rate| rate.rate_id),
        "pricingPlanCode": command.pricing_plan_code.as_str(),
        "modality": command.modality,
    })
    .to_string();
    let charge_result = sqlx::query(UPSERT_CHARGE_LINE)
        .bind(next_cloud_runtime_id("cloudrouter_charge_line")?)
        .bind(stable_uuid_for_usage(
            "chrg",
            "billing-charge-uuid:v1",
            command,
        ))
        .bind(command.tenant_id)
        .bind(command.organization_id)
        .bind(command.user_id)
        .bind(&command.request_id)
        .bind(command.trace_id.as_deref())
        .bind(ledger_idempotency_key("charge", command))
        .bind(&charge_metadata)
        .bind(&command.request_id)
        .bind(rating_decision.id)
        .bind(command.account_id)
        .bind("rated")
        .bind(&product_code)
        .bind(&operation_code)
        .bind(&command.billing_meter_code)
        .bind(&command.rated_quantity)
        .bind(&command.official_reference_amount)
        .bind(&command.upstream_cost_amount)
        .bind(&command.customer_charge_amount)
        .bind(&command.currency)
        .bind(context.ended_at_epoch_millis)
        .bind(command_debit_points(command, points_settings))
        .execute(&mut *connection)
        .await
        .map_err(|error| store_error("failed to upsert cloudrouter charge line", error))?;
    if charge_result.rows_affected() != 1 {
        return Err(idempotency_conflict(
            command,
            "charge line payload changed during replay",
        ));
    }
    Ok(true)
}

async fn load_official_rate_identity(
    connection: &mut PgConnection,
    command: &GatewayUsageRecordCommand,
    context: &GatewayAccountingRecordContext,
) -> Result<Option<ActiveOfficialRateRow>, DomainError> {
    let Some(reference) = command.official_rate.as_ref() else {
        return Ok(None);
    };
    let identity = reference.record_identity.as_ref().ok_or_else(|| {
        pricing_identity_error(command, "official rate record identity is missing")
    })?;
    let conditions = serde_json::to_string(
        &reference
            .conditions
            .iter()
            .map(|condition| {
                serde_json::json!({
                    "dimensionCode": condition.dimension_code,
                    "operatorCode": condition.operator_code,
                    "value": condition.value,
                })
            })
            .collect::<Vec<_>>(),
    )
    .map_err(|error| {
        DomainError::new(format!(
            "failed to serialize official pricing conditions: {error}"
        ))
    })?;
    sqlx::query_as::<_, ActiveOfficialRateRow>(LOAD_OFFICIAL_RATE_IDENTITY)
        .bind(identity.price_book_tenant_id)
        .bind(identity.price_book_organization_id)
        .bind(identity.price_book_id)
        .bind(identity.rate_id)
        .bind(&reference.price_book_code)
        .bind(&reference.rate_hash)
        .bind(&reference.product_code)
        .bind(&reference.operation_code)
        .bind(&command.billing_meter_code)
        .bind(&command.catalog_key)
        .bind(catalog_vendor_code(&command.catalog_key))
        .bind(&command.supplier_code)
        .bind(command.account_id)
        .bind(&command.region_code)
        .bind(&reference.billability)
        .bind(&reference.charge_timing)
        .bind(&reference.calculation_mode)
        .bind(&reference.quantity_aggregation)
        .bind(&conditions)
        .bind(context.ended_at_epoch_millis)
        .fetch_optional(&mut *connection)
        .await
        .map_err(|error| store_error("failed to resolve active official pricing rate", error))
}

async fn load_pricing_policy_identity(
    connection: &mut PgConnection,
    command: &GatewayUsageRecordCommand,
    context: &GatewayAccountingRecordContext,
) -> Result<Option<ActivePricingPlanRow>, DomainError> {
    if command.pricing_plan_code.trim().is_empty() {
        return Ok(None);
    }
    let identity = command
        .official_rate
        .as_ref()
        .and_then(|reference| reference.record_identity.as_ref())
        .ok_or_else(|| {
            pricing_identity_error(command, "pricing policy record identity is missing")
        })?;
    sqlx::query_as::<_, ActivePricingPlanRow>(LOAD_PRICING_POLICY_IDENTITY)
        .bind(identity.account_rate_card_tenant_id)
        .bind(identity.account_rate_card_organization_id)
        .bind(identity.account_rate_card_id)
        .bind(identity.pricing_plan_tenant_id)
        .bind(identity.pricing_plan_organization_id)
        .bind(identity.pricing_plan_id)
        .bind(&command.pricing_plan_code)
        .bind(identity.pricing_rule_tenant_id)
        .bind(identity.pricing_rule_organization_id)
        .bind(identity.pricing_rule_id)
        .bind(context.ended_at_epoch_millis)
        .fetch_optional(&mut *connection)
        .await
        .map_err(|error| store_error("failed to resolve active pricing plan", error))
}

fn validate_resolved_identities(
    command: &GatewayUsageRecordCommand,
    resolved_official_rate: Option<&ActiveOfficialRateRow>,
    pricing_plan: Option<&ActivePricingPlanRow>,
) -> Result<(), DomainError> {
    match (command.official_rate.as_ref(), resolved_official_rate) {
        (None, None) => {}
        (Some(_), None) => {
            return Err(pricing_identity_error(
                command,
                "official rate identity was not found at the original occurrence time",
            ));
        }
        (None, Some(_)) => {
            return Err(pricing_identity_error(
                command,
                "recorder resolved an official rate without a command identity",
            ));
        }
        (Some(reference), Some(resolved)) => {
            let official_unit_size = DecimalValue::parse(&reference.unit_size)?;
            let resolved_unit_size = DecimalValue::parse(&resolved.unit_size)?;
            let official_unit_price = DecimalValue::parse(&reference.unit_price)?;
            let resolved_unit_price = DecimalValue::parse(&resolved.unit_price)?;
            if official_unit_size != resolved_unit_size
                || official_unit_price != resolved_unit_price
                || !resolved
                    .currency_code
                    .eq_ignore_ascii_case(&command.currency)
            {
                return Err(pricing_identity_error(
                    command,
                    "official rate snapshot does not match the persisted rate identity",
                ));
            }
        }
    }

    if command.pricing_plan_code.trim().is_empty() {
        if pricing_plan.is_some() {
            return Err(pricing_identity_error(
                command,
                "recorder resolved a pricing plan without a command plan code",
            ));
        }
        return Ok(());
    }
    let pricing_plan = pricing_plan.ok_or_else(|| {
        pricing_identity_error(
            command,
            "pricing plan identity was not found at the original occurrence time",
        )
    })?;
    if !pricing_plan
        .currency_code
        .eq_ignore_ascii_case(&command.currency)
    {
        // Regional price books can price the same resource in a currency other
        // than the plan's declared billing currency (e.g. a tenant default
        // region `cn` pricing CNY under a USD plan). The decision currency
        // follows the priced rate; the plan currency only governs plan-scoped
        // amounts. Rejecting the whole usage fact here would silently zero the
        // billing pipeline, so degrade the currency-dependent plan checks
        // instead and only fail closed when a plan amount could actually be
        // misinterpreted (non-zero markup in another currency).
        let markup_amount = DecimalValue::parse(&pricing_plan.markup_amount)?;
        let currency_dependent_amount = !markup_amount.is_zero();
        if currency_dependent_amount {
            return Err(pricing_identity_error(
                command,
                "pricing plan currency does not match the PriceService decision",
            ));
        }
        tracing::warn!(
            request_id = %command.request_id,
            meter = %command.billing_meter_code,
            plan_currency = %pricing_plan.currency_code,
            decision_currency = %command.currency,
            "pricing plan currency differs from the priced region currency; plan-scoped amounts are skipped for this usage fact"
        );
    }
    let reference = command.official_rate.as_ref().ok_or_else(|| {
        pricing_identity_error(
            command,
            "pricing plan validation requires an official rate identity",
        )
    })?;
    let official_unit_price = DecimalValue::parse(&reference.unit_price)?;
    let plan_unit_price = DecimalValue::parse(&reference.plan_unit_price)?;
    let rule_unit_price = match pricing_plan.formula_mode.as_str() {
        "unit_price_override" => {
            DecimalValue::parse(pricing_plan.unit_price_override.as_deref().ok_or_else(|| {
                pricing_identity_error(command, "unit price override rule has no override value")
            })?)?
        }
        "multiplier_markup" => official_unit_price
            .checked_multiply(DecimalValue::parse(&pricing_plan.multiplier)?)?
            .checked_add(DecimalValue::parse(&pricing_plan.markup_amount)?)?,
        _ => {
            return Err(pricing_identity_error(
                command,
                "pricing rule formula mode is unsupported",
            ));
        }
    };
    if plan_unit_price != rule_unit_price {
        return Err(pricing_identity_error(
            command,
            "pricing rule snapshot does not match the PriceService decision",
        ));
    }
    Ok(())
}

fn pricing_identity_error(command: &GatewayUsageRecordCommand, message: &str) -> DomainError {
    DomainError::new(format!(
        "pricing identity validation failed for request {} meter {}: {message}",
        command.request_id, command.billing_meter_code
    ))
}

fn idempotency_conflict(command: &GatewayUsageRecordCommand, message: &str) -> DomainError {
    DomainError::new(format!(
        "gateway usage idempotency conflict for request {} meter {} usage type {}: {message}",
        command.request_id, command.billing_meter_code, command.usage_type
    ))
}

fn catalog_vendor_code(catalog_key: &str) -> &str {
    catalog_key
        .split_once('/')
        .map(|(vendor_code, _)| vendor_code)
        .unwrap_or(catalog_key)
        .trim()
}

fn ledger_product_code(command: &GatewayUsageRecordCommand) -> String {
    command
        .official_rate
        .as_ref()
        .map(|rate| bounded_code(&rate.product_code, 160))
        .or_else(|| {
            pricing_snapshot_text(command, "/pricing/productCode")
                .map(|value| bounded_code(&value, 160))
        })
        .unwrap_or_else(|| bounded_code(&command.catalog_key, 160))
}

fn ledger_operation_code(command: &GatewayUsageRecordCommand) -> String {
    command
        .official_rate
        .as_ref()
        .map(|rate| bounded_code(&rate.operation_code, 160))
        .or_else(|| pricing_snapshot_text(command, "/pricing/operationCode"))
        .or_else(|| pricing_snapshot_text(command, "/invocation/apiCode"))
        .map(|value| bounded_code(&value, 160))
        .unwrap_or_else(|| bounded_code(&command.request_path, 160))
}

fn pricing_snapshot_text(command: &GatewayUsageRecordCommand, pointer: &str) -> Option<String> {
    serde_json::from_str::<serde_json::Value>(&command.pricing_snapshot)
        .ok()?
        .pointer(pointer)?
        .as_str()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
}

fn bounded_code(value: &str, max_characters: usize) -> String {
    if value.chars().count() <= max_characters {
        return value.to_owned();
    }
    let digest = hex::encode(Sha256::digest(value.as_bytes()));
    format!("hash:{}", &digest[..max_characters.saturating_sub(5)])
}

fn ledger_unit_code(meter_code: &str) -> &'static str {
    match meter_code {
        "llm_input_token"
        | "llm_output_token"
        | "llm_reasoning_token"
        | "llm_cache_write_token"
        | "llm_cache_read_token"
        | "llm_cache_storage_token_hour"
        | "embedding_input_token"
        | "image_input_token"
        | "image_output_token"
        | "audio_input_token"
        | "audio_output_token"
        | "video_input_token"
        | "video_output_token" => "token",
        "api_request"
        | "tool_call"
        | "web_search_call"
        | "file_search_call"
        | "code_interpreter_session"
        | "container_session" => "request",
        "image_result" | "embedding_image" => "image",
        "video_result" | "api_result" | "sfx_result" => "result",
        "api_item" | "rerank_search" | "rerank_document" | "document_page" => "item",
        "tts_input_character" | "speech_character" => "character",
        "audio_input_second"
        | "audio_output_second"
        | "music_output_second"
        | "video_input_second"
        | "video_output_second" => "second",
        "audio_input_minute" | "audio_output_minute" | "stt_audio_minute" => "minute",
        "image_pixel" => "pixel",
        "image_megapixel" => "megapixel",
        "storage_gb_day" => "gb_day",
        "bandwidth_gb" => "gb",
        _ => "unit",
    }
}

fn ledger_dimensions_json(command: &GatewayUsageRecordCommand) -> String {
    serde_json::json!({
        "modality": command.modality,
        "usageType": command.usage_type,
        "requestCount": command.request_count,
        "resultCount": command.result_count,
        "itemCount": command.item_count,
        "characterCount": command.character_count,
        "imageCount": command.image_count,
        "audioSeconds": command.audio_seconds.as_deref(),
        "videoSeconds": command.video_seconds.as_deref(),
        "promptTokens": command.prompt_tokens,
        "completionTokens": command.completion_tokens,
        "cachedTokens": command.cached_tokens,
        "totalTokens": command.total_tokens,
    })
    .to_string()
}

fn stable_uuid_for_usage(
    prefix: &str,
    namespace: &str,
    command: &GatewayUsageRecordCommand,
) -> String {
    stable_uuid(
        prefix,
        namespace,
        command.tenant_id,
        command.organization_id,
        &command.request_id,
        Some(command.usage_type),
    )
}

fn ledger_idempotency_key(kind: &str, command: &GatewayUsageRecordCommand) -> String {
    format!(
        "{kind}:v1:{}",
        stable_identity_digest(
            "billing-ledger-idempotency:v1",
            command.tenant_id,
            command.organization_id,
            &command.request_id,
            Some(command.usage_type),
        )
    )
}

fn trace_uuid(command: &GatewayRequestTraceCommand) -> String {
    stable_uuid(
        "trace",
        "trace-uuid:v1",
        command.tenant_id,
        command.organization_id,
        &command.request_id,
        None,
    )
}

fn usage_uuid(command: &GatewayUsageRecordCommand) -> String {
    stable_uuid(
        "usage",
        "usage-uuid:v1",
        command.tenant_id,
        command.organization_id,
        &command.request_id,
        Some(command.usage_type),
    )
}

fn usage_idempotency_key(command: &GatewayUsageRecordCommand) -> String {
    format!(
        "usage:v1:{}",
        stable_identity_digest(
            "usage-idempotency:v1",
            command.tenant_id,
            command.organization_id,
            &command.request_id,
            Some(command.usage_type),
        )
    )
}

fn usage_attribution_snapshot(
    attribution: &GatewayUsageAttribution,
) -> Result<serde_json::Value, DomainError> {
    let snapshot = serde_json::to_value(attribution).map_err(|error| {
        DomainError::new(format!(
            "failed to snapshot gateway usage attribution: {error}"
        ))
    })?;
    Ok(serde_json::json!({
        "schemaVersion": "1.0",
        "status": attribution.status.as_str(),
        "seatStatus": attribution.seat_status.as_str(),
        "attribution": snapshot,
    }))
}

fn usage_attribution_organization_id(
    attribution: &GatewayUsageAttribution,
    organization_id: i64,
) -> Option<i64> {
    (!matches!(
        attribution.status,
        GatewayUsageAttributionStatus::LegacyUnresolved
    ))
    .then_some(organization_id)
}

/// Fields of the accounting context that describe the persisted payload.
///
/// Deliberately not the whole [`GatewayAccountingRecordContext`]: its
/// `ended_at_epoch_millis` is the *record clock* — `record_gateway_usage`
/// builds the context with `current_epoch_millis()`, and nothing in
/// [`GatewayUsageRecordCommand`] carries an end time — so it is a fresh value on
/// every call, including a verbatim retry of the same request. Hashing it made
/// every retry differ from its first write, and once a fact was settled each
/// verbatim replay was rejected as "payload changed during replay" even though
/// the payload was identical.
///
/// It is also not part of the frozen identity: the usage-fact upsert projects
/// `excluded.ended_at`-equivalent trace columns and the request trace re-projects
/// `ended_at = excluded.ended_at` on conflict, so the recorded end time is
/// allowed to advance on a retry. A value the write is free to change can never
/// be a replay identity.
///
/// The persisted trace attribution — which gateway instance and node handled the
/// request — is what remains, and it is genuinely part of the payload: a replay
/// carrying a different gateway identity is a different write.
#[derive(serde::Serialize)]
struct UsagePayloadContext<'a> {
    attribution: &'a GatewayTraceAttribution,
}

fn usage_payload_hash(
    command: &GatewayUsageRecordCommand,
    context: &GatewayAccountingRecordContext,
) -> Result<String, DomainError> {
    // The raw user agent is converted to `context.user_agent_hash` before the
    // fact is persisted and is never stored in the usage columns. The durable
    // retry envelope also scrubs it before serialization. If it entered the
    // fingerprint, a primary write that committed just after its timeout (the
    // reason the envelope exists) carried the raw value while every replay
    // carried `None`, so the already-settled fact rejected each replay as an
    // idempotency conflict until the record was dead-lettered. Normalize both
    // paths to the scrubbed command before hashing.
    let mut normalized = command.clone();
    normalized.user_agent = None;
    Ok(usage_payload_hash_of(
        &normalized,
        UsagePayloadContext {
            attribution: &context.attribution,
        },
    ))
}

fn usage_payload_hash_of<C: serde::Serialize>(
    command: &GatewayUsageRecordCommand,
    persisted: C,
) -> String {
    let payload = serde_json::to_vec(&(command, persisted)).unwrap_or_default();
    format!(
        "usage-payload:v1:{}",
        hex::encode(Sha256::digest(payload))
    )
}

fn trace_metadata_json(command: &GatewayRequestTraceCommand) -> String {
    // User-Agent is sensitive telemetry. Keep only the separately hashed value
    // in user_agent_hash. Supplier code is non-secret routing attribution.
    serde_json::json!({ "supplierCode": command.supplier_code }).to_string()
}

/// Denormalized sale multiplier read by statistics projections instead of
/// parsing the rating decision pricing snapshot JSONB on every aggregate row.
fn pricing_snapshot_sale_multiplier(snapshot: &str) -> Option<String> {
    let value: serde_json::Value = serde_json::from_str(snapshot).ok()?;
    let raw = value
        .pointer("/pricing/saleMultiplier")
        .or_else(|| value.pointer("/multipliers/sale"))?;
    match raw {
        serde_json::Value::String(text) => {
            let trimmed = text.trim();
            (!trimmed.is_empty()).then(|| trimmed.to_owned())
        }
        serde_json::Value::Number(number) => Some(number.to_string()),
        _ => None,
    }
}

fn current_epoch_millis() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .try_into()
        .unwrap_or(i64::MAX)
}

fn stable_uuid(
    prefix: &str,
    namespace: &str,
    tenant_id: i64,
    organization_id: i64,
    request_id: &str,
    discriminator: Option<i64>,
) -> String {
    let digest = stable_identity_digest(
        namespace,
        tenant_id,
        organization_id,
        request_id,
        discriminator,
    );
    format!("{prefix}-{}", &digest[..58])
}

fn stable_identity_digest(
    namespace: &str,
    tenant_id: i64,
    organization_id: i64,
    request_id: &str,
    discriminator: Option<i64>,
) -> String {
    let tenant_id = tenant_id.to_string();
    let organization_id = organization_id.to_string();
    let discriminator = discriminator.map(|value| value.to_string());
    let mut hasher = Sha256::new();
    for value in [
        namespace.as_bytes(),
        tenant_id.as_bytes(),
        organization_id.as_bytes(),
        request_id.as_bytes(),
    ] {
        update_identity_component(&mut hasher, value);
    }
    if let Some(discriminator) = discriminator.as_deref() {
        update_identity_component(&mut hasher, discriminator.as_bytes());
    }
    hex::encode(hasher.finalize())
}

fn update_identity_component(hasher: &mut Sha256, value: &[u8]) {
    hasher.update((value.len() as u64).to_be_bytes());
    hasher.update(value);
}

fn store_error(context: &str, error: sqlx::Error) -> DomainError {
    redacted_store_error(context, error)
}

/// Resolves the Token Bank points actually persisted for a usage fact / charge
/// line. Commands that flowed through the settlement allocation path already
/// carry the cumulative-ceiling `debit_points` value and take precedence.
///
/// Everything else is converted from the recorded cash amount with the
/// **configured** exchange settings. The previous fallback used a hardcoded
/// 10-points-per-major-unit conversion, which understated every fact priced in
/// a currency other than the base one: a request whose charge survived as a
/// positive 0.002 CNY amount converted to 0 micro-points, so `/admin/record`
/// showed a cash cost with a blank points cell even though the wallet had
/// debited the configured amount.
fn command_debit_points(
    command: &GatewayUsageRecordCommand,
    points_settings: Option<&RechargeSettingsModel>,
) -> Option<i64> {
    if let Some(points) = command.debit_points {
        return Some(points);
    }
    match points_settings {
        Some(settings) => allocated_debit_points_for_command(command, settings),
        // No settings at all: keep zero for non-chargeable facts, and leave a
        // positively charged fact without a displayable value rather than
        // inventing one at an unknown rate.
        None if command.decision_status != "rated"
            || command.billability != "chargeable" =>
        {
            Some(0)
        }
        None => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::ports::parse_recharge_settings_model;

    impl Default for GatewayUsageRecordCommand {
        fn default() -> Self {
            Self {
                request_id: "req-default".to_owned(),
                trace_id: None,
                tenant_id: 1,
                organization_id: 1,
                user_id: 1,
                billing_owner: BillingOwnerKind::Personal,
                billing_owner_name: None,
                api_key_id: 1,
                api_key_name_snapshot: String::new(),
                account_group_id: 1,
                upstream_account_group_snapshot: String::new(),
                catalog_key: String::new(),
                requested_model: String::new(),
                requested_model_catalog_key: String::new(),
                supplier_code: String::new(),
                account_id: 1,
                provider_model: String::new(),
                provider_native_model: String::new(),
                region_code: String::new(),
                request_path: String::new(),
                http_method: "POST".to_owned(),
                user_agent: None,
                client_ip: None,
                http_status: 200,
                streaming: false,
                modality: 0,
                usage_type: 0,
                billing_meter_code: String::new(),
                unit_size: String::new(),
                billable_quantity: String::new(),
                rated_quantity: String::new(),
                prompt_tokens: 0,
                completion_tokens: 0,
                cached_tokens: 0,
                total_tokens: 0,
                request_count: 0,
                result_count: 0,
                item_count: 0,
                character_count: 0,
                image_count: 0,
                audio_seconds: None,
                video_seconds: None,
                latency_ms: None,
                ttft_ms: None,
                provider_error_code: None,
                error_type: None,
                error_message_masked: None,
                decision_status: "rated".to_owned(),
                billability: "chargeable".to_owned(),
                reason_code: String::new(),
                strategy_code: None,
                base_input_unit_price: "0".to_owned(),
                base_output_unit_price: "0".to_owned(),
                cache_read_unit_price: "0".to_owned(),
                rate_multiplier: "1".to_owned(),
                reference_multiplier: "1".to_owned(),
                official_reference_amount: "0".to_owned(),
                customer_charge_amount: "0".to_owned(),
                upstream_cost_amount: "0".to_owned(),
                currency: "CNY".to_owned(),
                debit_points: None,
                pricing_plan_code: String::new(),
                billing_components: String::new(),
                pricing_snapshot: String::new(),
                pricing_layer: String::new(),
                official_rate: None,
                usage_attribution: Default::default(),
            }
        }
    }

    #[test]
    fn command_debit_points_prefers_the_settlement_allocated_value() {
        let command = GatewayUsageRecordCommand {
            debit_points: Some(42),
            ..GatewayUsageRecordCommand::default()
        };
        let settings = parse_recharge_settings_model(None, None, None).expect("settings");
        assert_eq!(command_debit_points(&command, Some(&settings)), Some(42));
    }

    #[test]
    fn command_debit_points_falls_back_to_per_fact_ceiling_for_rated_chargeable() {
        let command = GatewayUsageRecordCommand {
            customer_charge_amount: "0.15".to_owned(),
            ..GatewayUsageRecordCommand::default()
        };
        let settings = parse_recharge_settings_model(None, None, None).expect("settings");
        assert_eq!(
            command_debit_points(&command, Some(&settings)),
            Some(1_500_000)
        );
    }

    #[test]
    fn command_debit_points_falls_back_to_zero_for_non_chargeable_facts() {
        let command = GatewayUsageRecordCommand {
            decision_status: "denied".to_owned(),
            billability: "not_chargeable".to_owned(),
            customer_charge_amount: "0.15".to_owned(),
            ..GatewayUsageRecordCommand::default()
        };
        let settings = parse_recharge_settings_model(None, None, None).expect("settings");
        assert_eq!(command_debit_points(&command, Some(&settings)), Some(0));
    }

    #[test]
    fn command_debit_points_returns_none_when_the_amount_cannot_be_converted() {
        let command = GatewayUsageRecordCommand {
            customer_charge_amount: "not-a-number".to_owned(),
            ..GatewayUsageRecordCommand::default()
        };
        let settings = parse_recharge_settings_model(None, None, None).expect("settings");
        assert_eq!(command_debit_points(&command, Some(&settings)), None);
    }

    /// The regression behind the blank `/admin/record` points cell: the
    /// fallback used a hardcoded conversion, so a fact carrying a real cash
    /// amount produced 0 points. Every positive chargeable amount must convert
    /// to at least one micro-point at the configured rate.
    #[test]
    fn command_debit_points_converts_a_positive_charge_with_the_configured_rate() {
        let settings = parse_recharge_settings_model(None, None, None).expect("settings");
        for (currency, amount) in [
            ("CNY", "0.000396"),
            ("CNY", "0.002481"),
            ("CNY", "0.003942"),
            ("USD", "0.000030"),
        ] {
            let command = GatewayUsageRecordCommand {
                customer_charge_amount: amount.to_owned(),
                currency: currency.to_owned(),
                ..GatewayUsageRecordCommand::default()
            };
            let points = command_debit_points(&command, Some(&settings))
                .unwrap_or_else(|| panic!("{currency} {amount} must convert to points"));
            assert!(
                points >= 1,
                "{currency} {amount} produced {points} micro-points; a positive charge must not record zero"
            );
        }
    }

    #[test]
    fn usage_payload_hash_is_stable_and_covers_financial_attribution() {
        let command = GatewayUsageRecordCommand::default();
        // A baseline context; the record clock below is exercised separately
        // because it must not enter the fingerprint.
        let context = GatewayAccountingRecordContext {
            attribution: GatewayTraceAttribution::default(),
            started_at_epoch_millis: 1_000,
            ended_at_epoch_millis: 2_000,
            user_agent_hash: None,
        };
        let original = usage_payload_hash(&command, &context).expect("hash must succeed");
        assert_eq!(original, usage_payload_hash(&command, &context).unwrap());
        assert!(original.starts_with("usage-payload:v1:"));
        assert_eq!(81, original.len());

        for changed in [
            GatewayUsageRecordCommand {
                user_id: 2,
                ..command.clone()
            },
            GatewayUsageRecordCommand {
                usage_attribution: GatewayUsageAttribution::resolved(2, 3, 1_000),
                ..command.clone()
            },
            GatewayUsageRecordCommand {
                billable_quantity: "1".to_owned(),
                ..command.clone()
            },
            GatewayUsageRecordCommand {
                customer_charge_amount: "1".to_owned(),
                ..command.clone()
            },
            GatewayUsageRecordCommand {
                currency: "USD".to_owned(),
                ..command.clone()
            },
        ] {
            assert_ne!(original, usage_payload_hash(&changed, &context).unwrap());
        }
        // The persisted attribution is part of the fingerprint: a replay from a
        // different gateway instance is a different payload.
        let changed_context = GatewayAccountingRecordContext {
            attribution: GatewayTraceAttribution {
                gateway_instance_id: Some(9),
                ..context.attribution.clone()
            },
            ..context.clone()
        };
        assert_ne!(
            original,
            usage_payload_hash(&command, &changed_context).unwrap()
        );
        // ... but the record clock is not a payload field. Nothing in the
        // command carries an end time; `record_gateway_usage` stamps
        // `current_epoch_millis()` on every call, and the trace re-projects
        // `ended_at` on conflict, so a retry of an unchanged request legitimately
        // records a later end time. Hashing it rejected every verbatim replay of
        // a settled fact as "payload changed during replay".
        let later_clock = GatewayAccountingRecordContext {
            ended_at_epoch_millis: 2_001,
            ..context.clone()
        };
        assert_eq!(
            original,
            usage_payload_hash(&command, &later_clock).unwrap()
        );
        // ... but the user-agent hash is telemetry only and never persisted on
        // the usage fact, so it must not enter the fingerprint.
        let changed_user_agent = GatewayAccountingRecordContext {
            user_agent_hash: Some("a".repeat(64)),
            ..context.clone()
        };
        assert_eq!(
            usage_payload_hash(&command, &context).unwrap(),
            usage_payload_hash(&command, &changed_user_agent).unwrap()
        );
        // The raw user agent on the command is likewise scrubbed before a
        // retry envelope is persisted; it must not enter the replay identity
        // or a committed-timeout primary write conflicts with its own replay.
        let raw_user_agent = GatewayUsageRecordCommand {
            user_agent: Some("Mozilla/5.0 raw-client".to_owned()),
            ..command.clone()
        };
        assert_eq!(
            original,
            usage_payload_hash(&raw_user_agent, &context).unwrap()
        );
        // The durable retry envelope scrubs `user_agent` before serialization
        // (`GatewayAccountingRetryEnvelope::from_usage_with_context`), which is
        // why a frozen-fact replay carries `None`; the normalized hash above
        // must therefore equal the scrubbed replay identity.
        let mut scrubbed_replay = raw_user_agent;
        scrubbed_replay.user_agent = None;
        assert_eq!(
            original,
            usage_payload_hash(&scrubbed_replay, &context).unwrap()
        );
    }

    #[test]
    fn usage_attribution_snapshot_matches_scalar_contract_fields() {
        let mut attribution = GatewayUsageAttribution::unresolved(10, 20, "active_seat_ambiguous");
        attribution.organization_member_id = Some("org-member-10".to_owned());
        let snapshot = usage_attribution_snapshot(&attribution).expect("snapshot must serialize");
        assert_eq!(snapshot["schemaVersion"], "1.0");
        assert_eq!(snapshot["status"], "unresolved");
        assert_eq!(snapshot["seatStatus"], "unresolved");
        assert_eq!(
            snapshot["attribution"]["reason_code"],
            "active_seat_ambiguous"
        );
        assert_eq!(snapshot["attribution"]["authorization_organization_id"], 10);
        assert_eq!(snapshot["attribution"]["billing_organization_id"], 20);
        assert_eq!(
            snapshot["attribution"]["organization_member_id"],
            "org-member-10"
        );
    }

    /// Every accounting upsert must bind exactly the placeholders its SQL
    /// declares.
    ///
    /// sqlx resolves `$N` placeholders at prepare time, so a statement whose
    /// body grew a column without a matching `.bind(..)` compiles cleanly and
    /// only fails on the wire with SQLSTATE 08P01 ("bind message supplies N
    /// parameters, but prepared statement requires N+1"). Production hit
    /// exactly that: `UPSERT_RATING_DECISION` gained a `pricing_layer`
    /// placeholder while the binder still produced 42 of the 43 parameters, so
    /// every rating decision write failed, the accounting retry dead-lettered
    /// the usage fact, and readiness latched at 503. This guard pins the
    /// parameter/bind symmetry for the whole module.
    #[test]
    fn every_accounting_upsert_binds_exactly_its_declared_placeholders() {
        const SOURCE: &str = include_str!("gateway_usage_recorder.rs");
        let statements = [
            ("UPSERT_TRACE", UPSERT_TRACE),
            ("UPSERT_USAGE_FACT", UPSERT_USAGE_FACT),
            ("UPSERT_USAGE_MEASUREMENT", UPSERT_USAGE_MEASUREMENT),
            ("UPSERT_RATING_DECISION", UPSERT_RATING_DECISION),
            ("UPSERT_CHARGE_LINE", UPSERT_CHARGE_LINE),
        ];
        for (constant, sql) in statements {
            let placeholders = sql
                .split('$')
                .skip(1)
                .filter_map(|fragment| {
                    let digits: String =
                        fragment.chars().take_while(char::is_ascii_digit).collect();
                    if digits.is_empty() {
                        None
                    } else {
                        digits.parse::<usize>().ok()
                    }
                })
                .max()
                .unwrap_or(0);
            assert!(
                placeholders > 0,
                "{constant} must declare at least one positional placeholder"
            );

            let marker = format!("({constant})");
            let start = SOURCE
                .find(&marker)
                .unwrap_or_else(|| panic!("{constant} is not used by a query builder"));
            let tail = &SOURCE[start..];
            let end = [
                ".execute(",
                ".fetch_optional(",
                ".fetch_one(",
                ".fetch_all(",
            ]
            .iter()
            .filter_map(|terminator| tail.find(terminator))
            .min()
            .unwrap_or_else(|| panic!("{constant} builder has no terminating call"));
            let binds = tail[..end].matches(".bind(").count();
            assert_eq!(
                placeholders, binds,
                "{constant} declares ${placeholders} placeholders but the builder binds {binds} parameters"
            );
        }
    }

    /// `PersistedRatingDecisionRow` decodes by column name, so a `RETURNING`
    /// projection that omits one of its fields fails every rating-decision
    /// write at runtime with `ColumnNotFound`, dead-letters the usage fact and
    /// latches readiness at 503. The placeholder guard above cannot see this,
    /// so pin the projection itself.
    #[test]
    fn rating_decision_returning_projects_every_persisted_column() {
        let returning = UPSERT_RATING_DECISION
            .split("RETURNING")
            .nth(1)
            .expect("UPSERT_RATING_DECISION must project the persisted row");
        for column in ["id", "decision_status", "pricing_layer", "billability"] {
            assert!(
                returning
                    .split(|c: char| !(c.is_ascii_alphanumeric() || c == '_'))
                    .any(|token| token == column),
                "UPSERT_RATING_DECISION RETURNING must project `{column}`"
            );
        }
    }
}
