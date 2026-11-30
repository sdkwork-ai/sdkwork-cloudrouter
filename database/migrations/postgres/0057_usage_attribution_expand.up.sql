-- sdkwork:migration
-- id: 0057_usage_attribution_expand
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Expand usage facts and request traces with immutable user, authorization
--   organization, billing organization, enterprise seat and commerce attribution.
--   Existing rows remain explicitly legacy_unresolved; no historical organization
--   or seat identity is guessed. Constant defaults keep pre-upgrade writers valid
--   during a rolling deployment and are removed by 0059 after verification.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

ALTER TABLE ai_metering_usage
    ADD COLUMN authorization_organization_id BIGINT,
    ADD COLUMN billing_organization_id BIGINT,
    ADD COLUMN application_id VARCHAR(128),
    ADD COLUMN enterprise_order_id VARCHAR(64),
    ADD COLUMN enterprise_order_no VARCHAR(64),
    ADD COLUMN seat_id VARCHAR(64),
    ADD COLUMN seat_name_snapshot VARCHAR(128),
    ADD COLUMN seat_assigned_at_epoch_millis BIGINT,
    ADD COLUMN seat_allocation_method VARCHAR(32),
    ADD COLUMN seat_policy_id VARCHAR(64),
    ADD COLUMN user_name_snapshot VARCHAR(200),
    ADD COLUMN authorization_organization_name_snapshot VARCHAR(200),
    ADD COLUMN billing_organization_name_snapshot VARCHAR(200),
    ADD COLUMN usage_attribution_status VARCHAR(32) NOT NULL DEFAULT 'legacy_unresolved',
    ADD COLUMN seat_attribution_status VARCHAR(32) NOT NULL DEFAULT 'legacy_unresolved',
    ADD COLUMN attribution_reason_code VARCHAR(96),
    ADD COLUMN attribution_resolved_at_epoch_millis BIGINT,
    ADD COLUMN commerce_order_id VARCHAR(64),
    ADD COLUMN commerce_subscription_id VARCHAR(64),
    ADD COLUMN commerce_payment_id VARCHAR(64),
    ADD COLUMN billing_wallet_id VARCHAR(64),
    ADD COLUMN usage_attribution_schema_version VARCHAR(16) NOT NULL DEFAULT '1.0',
    ADD COLUMN usage_attribution_snapshot JSONB,
    ADD CONSTRAINT ck_ai_metering_usage_attribution CHECK (
        usage_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved')
        AND seat_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved')
        AND length(trim(usage_attribution_schema_version)) BETWEEN 1 AND 16
        AND (authorization_organization_id IS NULL OR authorization_organization_id >= 0)
        AND (billing_organization_id IS NULL OR billing_organization_id >= 0)
        AND (seat_assigned_at_epoch_millis IS NULL OR seat_assigned_at_epoch_millis >= 0)
        AND (attribution_resolved_at_epoch_millis IS NULL OR attribution_resolved_at_epoch_millis >= 0)
        AND (usage_attribution_status <> 'resolved' OR attribution_resolved_at_epoch_millis IS NOT NULL)
        AND (seat_attribution_status <> 'resolved' OR (
            application_id IS NOT NULL AND enterprise_order_id IS NOT NULL
            AND seat_id IS NOT NULL AND seat_assigned_at_epoch_millis IS NOT NULL
            AND seat_allocation_method IS NOT NULL
        ))
        AND (seat_attribution_status = 'resolved' OR seat_id IS NULL)
        AND (seat_allocation_method IS NULL OR seat_allocation_method IN (
            'manual', 'department_auto', 'department_login'
        ))
        AND (seat_allocation_method <> 'manual' OR seat_policy_id IS NULL)
        AND (seat_allocation_method NOT IN ('department_auto', 'department_login')
            OR seat_policy_id IS NOT NULL)
    );

ALTER TABLE ai_metering_request_trace
    ADD COLUMN authorization_organization_id BIGINT,
    ADD COLUMN billing_organization_id BIGINT,
    ADD COLUMN application_id VARCHAR(128),
    ADD COLUMN enterprise_order_id VARCHAR(64),
    ADD COLUMN enterprise_order_no VARCHAR(64),
    ADD COLUMN seat_id VARCHAR(64),
    ADD COLUMN seat_name_snapshot VARCHAR(128),
    ADD COLUMN seat_assigned_at_epoch_millis BIGINT,
    ADD COLUMN seat_allocation_method VARCHAR(32),
    ADD COLUMN seat_policy_id VARCHAR(64),
    ADD COLUMN user_name_snapshot VARCHAR(200),
    ADD COLUMN authorization_organization_name_snapshot VARCHAR(200),
    ADD COLUMN billing_organization_name_snapshot VARCHAR(200),
    ADD COLUMN usage_attribution_status VARCHAR(32) NOT NULL DEFAULT 'legacy_unresolved',
    ADD COLUMN seat_attribution_status VARCHAR(32) NOT NULL DEFAULT 'legacy_unresolved',
    ADD COLUMN attribution_reason_code VARCHAR(96),
    ADD COLUMN attribution_resolved_at_epoch_millis BIGINT,
    ADD COLUMN commerce_order_id VARCHAR(64),
    ADD COLUMN commerce_subscription_id VARCHAR(64),
    ADD COLUMN commerce_payment_id VARCHAR(64),
    ADD COLUMN billing_wallet_id VARCHAR(64),
    ADD COLUMN usage_attribution_schema_version VARCHAR(16) NOT NULL DEFAULT '1.0',
    ADD COLUMN usage_attribution_snapshot JSONB,
    ADD CONSTRAINT ck_ai_metering_request_trace_attribution CHECK (
        usage_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved')
        AND seat_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved')
        AND length(trim(usage_attribution_schema_version)) BETWEEN 1 AND 16
        AND (authorization_organization_id IS NULL OR authorization_organization_id >= 0)
        AND (billing_organization_id IS NULL OR billing_organization_id >= 0)
        AND (seat_assigned_at_epoch_millis IS NULL OR seat_assigned_at_epoch_millis >= 0)
        AND (attribution_resolved_at_epoch_millis IS NULL OR attribution_resolved_at_epoch_millis >= 0)
        AND (usage_attribution_status <> 'resolved' OR attribution_resolved_at_epoch_millis IS NOT NULL)
        AND (seat_attribution_status <> 'resolved' OR (
            application_id IS NOT NULL AND enterprise_order_id IS NOT NULL
            AND seat_id IS NOT NULL AND seat_assigned_at_epoch_millis IS NOT NULL
            AND seat_allocation_method IS NOT NULL
        ))
        AND (seat_attribution_status = 'resolved' OR seat_id IS NULL)
        AND (seat_allocation_method IS NULL OR seat_allocation_method IN (
            'manual', 'department_auto', 'department_login'
        ))
        AND (seat_allocation_method <> 'manual' OR seat_policy_id IS NULL)
        AND (seat_allocation_method NOT IN ('department_auto', 'department_login')
            OR seat_policy_id IS NOT NULL)
    );

COMMIT;
