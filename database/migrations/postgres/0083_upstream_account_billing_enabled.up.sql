-- sdkwork:migration
-- id: 0083_upstream_account_billing_enabled
-- engine: postgres
-- module: cloudrouter
-- purpose: Persist per-upstream-account billing participation. When false the
--   account still serves routing traffic, but invocations through it do not
--   deduct Token Bank balance, do not create customer charges, and record
--   zero-charge usage facts; existing accounts remain billing-enabled.
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

ALTER TABLE ai_upstream_account
    ADD COLUMN IF NOT EXISTS billing_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- Only non-billing accounts are indexed; the partial predicate keeps the index
-- small in a deployment whose accounts all participate in billing.
CREATE INDEX IF NOT EXISTS idx_ai_upstream_account_billing_disabled
    ON ai_upstream_account (tenant_id, organization_id)
    WHERE NOT billing_enabled AND deleted_at IS NULL;

COMMIT;
