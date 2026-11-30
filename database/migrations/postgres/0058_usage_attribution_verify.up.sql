-- sdkwork:migration
-- id: 0058_usage_attribution_verify
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Verify attribution invariants after the expanded writer is deployed,
--   then build the attribution lookup indexes. Historical rows are valid only
--   under their explicit legacy_unresolved state. CONCURRENTLY is deliberately
--   not used: the SDKWork migration runner executes every migration inside a
--   transaction and PostgreSQL rejects CREATE INDEX CONCURRENTLY there. The
--   usage/trace tables are small at upgrade time, so the index build is brief.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: share-update-exclusive
-- lock_timeout: 2s
-- statement_timeout: 0

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM ai_metering_usage
        WHERE usage_attribution_status <> 'legacy_unresolved'
          AND (
            usage_attribution_snapshot IS NULL
            OR NOT (usage_attribution_snapshot ?& ARRAY['schemaVersion', 'status', 'seatStatus'])
            OR usage_attribution_snapshot->>'schemaVersion' IS DISTINCT FROM usage_attribution_schema_version
            OR usage_attribution_snapshot->>'status' IS DISTINCT FROM usage_attribution_status
            OR usage_attribution_snapshot->>'seatStatus' IS DISTINCT FROM seat_attribution_status
          )
    ) OR EXISTS (
        SELECT 1 FROM ai_metering_request_trace
        WHERE usage_attribution_status <> 'legacy_unresolved'
          AND (
            usage_attribution_snapshot IS NULL
            OR NOT (usage_attribution_snapshot ?& ARRAY['schemaVersion', 'status', 'seatStatus'])
            OR usage_attribution_snapshot->>'schemaVersion' IS DISTINCT FROM usage_attribution_schema_version
            OR usage_attribution_snapshot->>'status' IS DISTINCT FROM usage_attribution_status
            OR usage_attribution_snapshot->>'seatStatus' IS DISTINCT FROM seat_attribution_status
          )
    ) THEN
        RAISE EXCEPTION 'usage attribution activation requires snapshots for all non-legacy rows';
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_user
    ON ai_metering_usage (tenant_id, authorization_organization_id, user_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_seat
    ON ai_metering_usage (tenant_id, seat_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_order
    ON ai_metering_usage (tenant_id, enterprise_order_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_commerce_order
    ON ai_metering_usage (tenant_id, commerce_order_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_commerce_subscription
    ON ai_metering_usage (tenant_id, commerce_subscription_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_payment
    ON ai_metering_usage (tenant_id, commerce_payment_id, occurred_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_wallet
    ON ai_metering_usage (tenant_id, billing_wallet_id, occurred_at, id);

CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_user
    ON ai_metering_request_trace (tenant_id, authorization_organization_id, user_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_seat
    ON ai_metering_request_trace (tenant_id, seat_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_order
    ON ai_metering_request_trace (tenant_id, enterprise_order_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_commerce_order
    ON ai_metering_request_trace (tenant_id, commerce_order_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_subscription
    ON ai_metering_request_trace (tenant_id, commerce_subscription_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_payment
    ON ai_metering_request_trace (tenant_id, commerce_payment_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_wallet
    ON ai_metering_request_trace (tenant_id, billing_wallet_id, started_at, id);
