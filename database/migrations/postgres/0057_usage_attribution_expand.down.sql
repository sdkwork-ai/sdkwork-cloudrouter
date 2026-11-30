-- sdkwork:migration
-- id: 0057_usage_attribution_expand
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Reverse 0057 before the attribution contract is activated. This path
--   is not a production rollback remedy; production defects are fixed forward.
-- reversible: true
-- rollback: forward-fix
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

ALTER TABLE ai_metering_usage
    DROP CONSTRAINT ck_ai_metering_usage_attribution,
    DROP COLUMN usage_attribution_snapshot,
    DROP COLUMN usage_attribution_schema_version,
    DROP COLUMN billing_wallet_id,
    DROP COLUMN commerce_payment_id,
    DROP COLUMN commerce_subscription_id,
    DROP COLUMN commerce_order_id,
    DROP COLUMN attribution_resolved_at_epoch_millis,
    DROP COLUMN attribution_reason_code,
    DROP COLUMN seat_attribution_status,
    DROP COLUMN usage_attribution_status,
    DROP COLUMN billing_organization_name_snapshot,
    DROP COLUMN authorization_organization_name_snapshot,
    DROP COLUMN user_name_snapshot,
    DROP COLUMN seat_policy_id,
    DROP COLUMN seat_allocation_method,
    DROP COLUMN seat_assigned_at_epoch_millis,
    DROP COLUMN seat_name_snapshot,
    DROP COLUMN seat_id,
    DROP COLUMN enterprise_order_no,
    DROP COLUMN enterprise_order_id,
    DROP COLUMN application_id,
    DROP COLUMN billing_organization_id,
    DROP COLUMN authorization_organization_id;

ALTER TABLE ai_metering_request_trace
    DROP CONSTRAINT ck_ai_metering_request_trace_attribution,
    DROP COLUMN usage_attribution_snapshot,
    DROP COLUMN usage_attribution_schema_version,
    DROP COLUMN billing_wallet_id,
    DROP COLUMN commerce_payment_id,
    DROP COLUMN commerce_subscription_id,
    DROP COLUMN commerce_order_id,
    DROP COLUMN attribution_resolved_at_epoch_millis,
    DROP COLUMN attribution_reason_code,
    DROP COLUMN seat_attribution_status,
    DROP COLUMN usage_attribution_status,
    DROP COLUMN billing_organization_name_snapshot,
    DROP COLUMN authorization_organization_name_snapshot,
    DROP COLUMN user_name_snapshot,
    DROP COLUMN seat_policy_id,
    DROP COLUMN seat_allocation_method,
    DROP COLUMN seat_assigned_at_epoch_millis,
    DROP COLUMN seat_name_snapshot,
    DROP COLUMN seat_id,
    DROP COLUMN enterprise_order_no,
    DROP COLUMN enterprise_order_id,
    DROP COLUMN application_id,
    DROP COLUMN billing_organization_id,
    DROP COLUMN authorization_organization_id;

COMMIT;
