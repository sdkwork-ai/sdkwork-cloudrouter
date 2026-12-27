-- sdkwork:migration
-- id: 0001_owner_inclusive_keys
-- engine: postgres
-- module: cloudrouter-payment-control-plane
-- purpose: Make payment-control-plane supporting indexes and idempotency/business
--   keys owner-inclusive with organization_id (PAYMENT_SCOPE_SPEC.md section 7,
--   DATABASE_SPEC.md section 16.5).
-- reversible: false
-- rollback: forward-fix (reverting would re-introduce cross-owner index and
--   idempotency collisions)
-- transactional: true
-- lock: explicit
-- lock_timeout: 5s
-- statement_timeout: 60s

BEGIN;

DROP INDEX IF EXISTS idx_commerce_payment_route_decision_intent;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_route_decision_intent
    ON commerce_payment_route_decision (tenant_id, organization_id, payment_intent_id);

DROP INDEX IF EXISTS idx_commerce_payment_operation_attempt_no;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_operation_attempt_no
    ON commerce_payment_operation_attempt (tenant_id, organization_id, operation_no);

DROP INDEX IF EXISTS idx_commerce_payment_operation_attempt_resource;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_operation_attempt_resource
    ON commerce_payment_operation_attempt (tenant_id, organization_id, sdkwork_resource_type, sdkwork_resource_id);

DROP INDEX IF EXISTS ux_commerce_payment_operation_attempt_idempotency;
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_operation_attempt_idempotency
    ON commerce_payment_operation_attempt (tenant_id, organization_id, idempotency_key);

DROP INDEX IF EXISTS idx_commerce_refund_attempt_refund;
CREATE INDEX IF NOT EXISTS idx_commerce_refund_attempt_refund
    ON commerce_refund_attempt (tenant_id, organization_id, refund_id);

DROP INDEX IF EXISTS ux_commerce_refund_attempt_no;
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_refund_attempt_no
    ON commerce_refund_attempt (tenant_id, organization_id, refund_attempt_no);

DROP INDEX IF EXISTS ux_commerce_refund_attempt_out_refund_no;
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_refund_attempt_out_refund_no
    ON commerce_refund_attempt (tenant_id, organization_id, out_refund_no)
    WHERE out_refund_no <> '';

DROP INDEX IF EXISTS idx_commerce_refund_item_refund;
CREATE INDEX IF NOT EXISTS idx_commerce_refund_item_refund
    ON commerce_refund_item (tenant_id, organization_id, refund_id);

DROP INDEX IF EXISTS ux_commerce_refund_item_refund_order_item;
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_refund_item_refund_order_item
    ON commerce_refund_item (tenant_id, organization_id, refund_id, order_item_id);

DO $$
BEGIN
    IF to_regclass('commerce_payment_reconciliation_run') IS NOT NULL THEN
        DROP INDEX IF EXISTS ux_commerce_payment_reconciliation_run_no;
        CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_reconciliation_run_no
            ON commerce_payment_reconciliation_run (tenant_id, organization_id, run_no)
            WHERE deleted_at IS NULL;

        DROP INDEX IF EXISTS ux_commerce_payment_reconciliation_run_idempotency;
        CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_reconciliation_run_idempotency
            ON commerce_payment_reconciliation_run (tenant_id, organization_id, idempotency_key)
            WHERE deleted_at IS NULL;

        DROP INDEX IF EXISTS idx_commerce_payment_reconciliation_run_claim;
        CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_run_claim
            ON commerce_payment_reconciliation_run (tenant_id, organization_id, status, created_at)
            WHERE deleted_at IS NULL;

        DROP INDEX IF EXISTS idx_commerce_payment_reconciliation_run_period;
        CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_run_period
            ON commerce_payment_reconciliation_run (tenant_id, organization_id, provider_code, period_start, period_end);
    END IF;
END
$$;

COMMIT;
