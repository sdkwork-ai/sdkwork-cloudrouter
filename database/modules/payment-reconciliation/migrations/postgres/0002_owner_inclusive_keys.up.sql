-- sdkwork:migration
-- id: 0002_owner_inclusive_keys
-- engine: postgres
-- module: cloudrouter-payment-reconciliation
-- purpose: Make payment-reconciliation statement, statement-item, and
--   reconciliation indexes and idempotency/business keys owner-inclusive with
--   organization_id (PAYMENT_SCOPE_SPEC.md section 7, DATABASE_SPEC.md
--   section 16.5).
-- reversible: false
-- rollback: forward-fix (reverting would re-introduce cross-owner index and
--   idempotency collisions)
-- transactional: true
-- lock: explicit
-- lock_timeout: 5s
-- statement_timeout: 60s

BEGIN;

DROP INDEX IF EXISTS ux_commerce_payment_statement_idempotency;
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_statement_idempotency
    ON commerce_payment_statement (tenant_id, organization_id, idempotency_key)
    WHERE deleted_at IS NULL;

DROP INDEX IF EXISTS ux_commerce_payment_statement_no;
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_statement_no
    ON commerce_payment_statement (tenant_id, organization_id, statement_no)
    WHERE deleted_at IS NULL;

DROP INDEX IF EXISTS idx_commerce_payment_statement_run_match;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_run_match
    ON commerce_payment_statement (tenant_id, organization_id, supplier_code, period_start, period_end)
    WHERE deleted_at IS NULL;

DROP INDEX IF EXISTS ux_commerce_payment_statement_item_row;
CREATE UNIQUE INDEX IF NOT EXISTS ux_commerce_payment_statement_item_row
    ON commerce_payment_statement_item (tenant_id, organization_id, statement_id, row_no)
    WHERE deleted_at IS NULL;

DROP INDEX IF EXISTS idx_commerce_payment_statement_item_statement;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_item_statement
    ON commerce_payment_statement_item (tenant_id, organization_id, statement_id, transaction_type)
    WHERE deleted_at IS NULL;

DROP INDEX IF EXISTS idx_commerce_payment_statement_item_trade_no;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_item_trade_no
    ON commerce_payment_statement_item (tenant_id, organization_id, sdkwork_out_trade_no)
    WHERE deleted_at IS NULL AND sdkwork_out_trade_no IS NOT NULL;

DROP INDEX IF EXISTS idx_commerce_payment_statement_item_refund_no;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_statement_item_refund_no
    ON commerce_payment_statement_item (tenant_id, organization_id, sdkwork_out_refund_no)
    WHERE deleted_at IS NULL AND sdkwork_out_refund_no IS NOT NULL;

DROP INDEX IF EXISTS idx_commerce_payment_reconciliation_item_run;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_item_run
    ON commerce_payment_reconciliation_item (tenant_id, organization_id, reconciliation_run_id, resolution_status)
    WHERE deleted_at IS NULL;

DROP INDEX IF EXISTS idx_commerce_payment_reconciliation_item_statement;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_item_statement
    ON commerce_payment_reconciliation_item (tenant_id, organization_id, statement_id, statement_item_id)
    WHERE deleted_at IS NULL;

DROP INDEX IF EXISTS idx_commerce_payment_reconciliation_item_unresolved;
CREATE INDEX IF NOT EXISTS idx_commerce_payment_reconciliation_item_unresolved
    ON commerce_payment_reconciliation_item (tenant_id, organization_id, resolution_status, created_at)
    WHERE deleted_at IS NULL AND resolution_status = 'unresolved';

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
    END IF;
END
$$;

COMMIT;
