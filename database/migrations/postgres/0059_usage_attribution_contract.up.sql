-- sdkwork:migration
-- id: 0059_usage_attribution_contract
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Activate the usage attribution contract after 0057 expansion and 0058
--   verification. Remove legacy defaults so every new writer must state its
--   attribution explicitly, and require bounded object snapshots for all
--   non-legacy rows. Historical legacy_unresolved rows remain readable.
-- reversible: false
-- rollback: forward-fix
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

ALTER TABLE ai_metering_usage
    ALTER COLUMN usage_attribution_status DROP DEFAULT,
    ALTER COLUMN seat_attribution_status DROP DEFAULT,
    ALTER COLUMN usage_attribution_schema_version DROP DEFAULT,
    DROP CONSTRAINT ck_ai_metering_usage_attribution,
    ADD CONSTRAINT ck_ai_metering_usage_attribution CHECK (
        usage_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved')
        AND seat_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved')
        AND length(trim(usage_attribution_schema_version)) BETWEEN 1 AND 16
        AND (authorization_organization_id IS NULL OR authorization_organization_id >= 0)
        AND (billing_organization_id IS NULL OR billing_organization_id >= 0)
        AND (seat_assigned_at_epoch_millis IS NULL OR seat_assigned_at_epoch_millis >= 0)
        AND (attribution_resolved_at_epoch_millis IS NULL OR attribution_resolved_at_epoch_millis >= 0)
        AND (usage_attribution_status <> 'resolved' OR (
            attribution_resolved_at_epoch_millis IS NOT NULL
            AND authorization_organization_id IS NOT NULL
            AND billing_organization_id IS NOT NULL
        ))
        AND (usage_attribution_status = 'legacy_unresolved' OR usage_attribution_snapshot IS NOT NULL)
        AND (usage_attribution_snapshot IS NULL OR (
            jsonb_typeof(usage_attribution_snapshot) = 'object'
            AND usage_attribution_snapshot ?& ARRAY['schemaVersion', 'status', 'seatStatus']
            AND usage_attribution_snapshot->>'schemaVersion' IS NOT NULL
            AND usage_attribution_snapshot->>'status' IS NOT NULL
            AND usage_attribution_snapshot->>'seatStatus' IS NOT NULL
            AND usage_attribution_snapshot->>'schemaVersion' = usage_attribution_schema_version
            AND usage_attribution_snapshot->>'status' = usage_attribution_status
            AND usage_attribution_snapshot->>'seatStatus' = seat_attribution_status
        ))
        AND (seat_attribution_status <> 'resolved' OR usage_attribution_status = 'resolved')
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
    ALTER COLUMN usage_attribution_status DROP DEFAULT,
    ALTER COLUMN seat_attribution_status DROP DEFAULT,
    ALTER COLUMN usage_attribution_schema_version DROP DEFAULT,
    DROP CONSTRAINT ck_ai_metering_request_trace_attribution,
    ADD CONSTRAINT ck_ai_metering_request_trace_attribution CHECK (
        usage_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved')
        AND seat_attribution_status IN ('resolved', 'unresolved', 'not_applicable', 'legacy_unresolved')
        AND length(trim(usage_attribution_schema_version)) BETWEEN 1 AND 16
        AND (authorization_organization_id IS NULL OR authorization_organization_id >= 0)
        AND (billing_organization_id IS NULL OR billing_organization_id >= 0)
        AND (seat_assigned_at_epoch_millis IS NULL OR seat_assigned_at_epoch_millis >= 0)
        AND (attribution_resolved_at_epoch_millis IS NULL OR attribution_resolved_at_epoch_millis >= 0)
        AND (usage_attribution_status <> 'resolved' OR (
            attribution_resolved_at_epoch_millis IS NOT NULL
            AND authorization_organization_id IS NOT NULL
            AND billing_organization_id IS NOT NULL
        ))
        AND (usage_attribution_status = 'legacy_unresolved' OR usage_attribution_snapshot IS NOT NULL)
        AND (usage_attribution_snapshot IS NULL OR (
            jsonb_typeof(usage_attribution_snapshot) = 'object'
            AND usage_attribution_snapshot ?& ARRAY['schemaVersion', 'status', 'seatStatus']
            AND usage_attribution_snapshot->>'schemaVersion' IS NOT NULL
            AND usage_attribution_snapshot->>'status' IS NOT NULL
            AND usage_attribution_snapshot->>'seatStatus' IS NOT NULL
            AND usage_attribution_snapshot->>'schemaVersion' = usage_attribution_schema_version
            AND usage_attribution_snapshot->>'status' = usage_attribution_status
            AND usage_attribution_snapshot->>'seatStatus' = seat_attribution_status
        ))
        AND (seat_attribution_status <> 'resolved' OR usage_attribution_status = 'resolved')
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
