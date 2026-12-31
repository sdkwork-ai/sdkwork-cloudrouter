-- sdkwork:migration
-- id: 0085_cloudrouter_baseline_reconcile
-- engine: postgres
-- module: cloudrouter
-- purpose: Reconcile upstream base-URL/protocol columns, admin read indexes, and hardened membership-seat attribution indexes skipped by the generated root baseline.
-- baseline-runtime-objects: true
-- reversible: false
-- rollback: forward-fix (reconciles schema objects skipped by baseline coverage; removing them would restore the drifted schema)
-- transactional: true
-- lock: table
-- lock_timeout: 5s
-- statement_timeout: 60s

BEGIN;

ALTER TABLE ai_upstream_supplier_endpoint
    ADD COLUMN IF NOT EXISTS vendor_codes JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE ai_upstream_supplier
    ADD COLUMN IF NOT EXISTS default_base_url VARCHAR(2048);

ALTER TABLE ai_upstream_account
    ADD COLUMN IF NOT EXISTS default_base_url VARCHAR(2048);

ALTER TABLE ai_upstream_account
    ADD COLUMN IF NOT EXISTS protocols JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_user_occurred
    ON ai_metering_usage (tenant_id, organization_id, user_id, occurred_at, id);

ALTER TABLE ai_upstream_account_group
    ADD COLUMN IF NOT EXISTS group_type VARCHAR(32) NOT NULL DEFAULT 'mixed';
ALTER TABLE ai_upstream_account_group
    ADD COLUMN IF NOT EXISTS modalities JSONB NOT NULL DEFAULT '[]'::jsonb;

-- The pre-modality constraint allowed exactly one default group per tenant and
-- organization, which made per-modality default pools unrepresentable.
DROP INDEX IF EXISTS uk_ai_upstream_account_group_default_per_tenant;
DROP INDEX IF EXISTS uk_ai_upstream_account_group_default_per_modality;

CREATE UNIQUE INDEX IF NOT EXISTS uk_ai_upstream_account_group_default_per_modality
    ON ai_upstream_account_group (tenant_id, organization_id, group_type)
    WHERE is_default AND deleted_at IS NULL;

--   as a keyset seek instead of a tenant-wide scan plus sort. The list orders by
--   `(started_at DESC, id DESC)` and scopes on either the authorization
--   organization (falling back to the owning organization) or, for
--   billing-visibility, `billing_organization_id`. Before this migration no index
--   terminated in `started_at, id` for the authorization-organization predicate,
--   and no index covered `billing_organization_id` at all, so PostgreSQL scanned
--   the tenant slice and sorted every qualifying row before applying LIMIT.
--   The two `user`/`token`/`model` free-text filters are case-insensitive
--   substring searches; they are served by trigram indexes when `pg_trgm` is
--   available. That part is optional and skipped when the extension cannot be
--   created, so the migration stays runnable on managed clusters where the
--   extension must be provisioned by the platform owner.
--   design assumes 1e8 rows per large tenant is possible, so every index is a
--   single sequential build per table rather than per tenant.
--   Schedule during a low-traffic window; each build is a single pass.
--   `pg_stat_all_indexes` for the new indexes after deploy.

-- Authorization-organization scope, ordered exactly as the API sorts.
-- `COALESCE(authorization_organization_id, organization_id)` cannot use a leading
-- indexed column, so the list query is rewritten to test both branches explicitly.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_authorization_started
    ON ai_metering_request_trace (tenant_id, authorization_organization_id, status, started_at DESC, id DESC);

-- Billing-organization visibility branch, which previously had no index at all.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_billing_started
    ON ai_metering_request_trace (tenant_id, billing_organization_id, status, started_at DESC, id DESC)
    WHERE billing_organization_id IS NOT NULL;

-- Owning-organization fallback branch for rows whose authorization organization
-- is still unresolved.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_org_status_started
    ON ai_metering_request_trace (tenant_id, organization_id, status, started_at DESC, id DESC);

-- `billable_usage` projects the request id as
-- `COALESCE(NULLIF(request_id, ''), invocation_id)`. The admin record list joins
-- the ledger on exactly that expression, and an expression predicate cannot use
-- a plain-column index, so the ledger is scanned in full for every page. These
-- expression indexes make the projection sargable.
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_effective_request
    ON cloudrouter_charge_line (tenant_id, organization_id, (COALESCE(NULLIF(request_id, ''), invocation_id)));

CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_effective_request
    ON ai_metering_usage (tenant_id, organization_id, (COALESCE(NULLIF(request_id, ''), CAST(id AS TEXT))));

-- `billable_usage` is now joined per request id instead of aggregating the whole
-- tenant. This index serves those point lookups on the charge-line ledger.
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_request
    ON cloudrouter_charge_line (tenant_id, organization_id, request_id);

-- Administrative seat/enterprise-order filtering on the same ordered keyset.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_order_status_started
    ON ai_metering_request_trace (tenant_id, enterprise_order_id, status, started_at DESC, id DESC)
    WHERE enterprise_order_id IS NOT NULL;

-- Optional full-text support for the user/token/model filters. Each branch of
-- those predicates is `lower(COALESCE(col, '')) LIKE '%needle%'`, which only a
-- trigram index can serve.
DO $$
BEGIN
    BEGIN
        CREATE EXTENSION IF NOT EXISTS pg_trgm;
    EXCEPTION WHEN insufficient_privilege OR feature_not_supported THEN
        RAISE NOTICE 'pg_trgm unavailable; record free-text filters stay unindexed until it is provisioned';
        RETURN;
    END;
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_owner_name
        ON ai_metering_request_trace USING gin (lower(COALESCE(owner_name_snapshot, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_api_key_name
        ON ai_metering_request_trace USING gin (lower(COALESCE(api_key_name_snapshot, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_account_group
        ON ai_metering_request_trace USING gin (lower(COALESCE(account_group_snapshot, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_requested_model
        ON ai_metering_request_trace USING gin (lower(COALESCE(requested_model, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_provider_model
        ON ai_metering_request_trace USING gin (lower(COALESCE(provider_model, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS gin_ai_metering_request_trace_request_id
        ON ai_metering_request_trace USING gin (lower(COALESCE(request_id, '')) gin_trgm_ops);
END
$$;

ANALYZE ai_metering_request_trace;
ANALYZE cloudrouter_charge_line;

--   fields from `ops_audit_log`.
--
--   The transaction-center provider-account projection issues three correlated
--   subqueries per account row, each filtering on
--   `(tenant_id, organization_id, action, target_uuid)` and taking the newest row
--   by `id DESC`:
--
--       SELECT audit.change_summary->>'accountRole'
--       FROM ops_audit_log audit
--       WHERE audit.tenant_id = ... AND audit.organization_id = ...
--         AND audit.action IN ('payments.provider_account.create',
--                              'payments.provider_account.update')
--         AND audit.target_uuid = <account id>
--       ORDER BY audit.id DESC LIMIT 1
--
--   `target_uuid` carried no usable index: the existing
--   `ux_ops_audit_log_idempotency (tenant_id, organization_id, action,
--   target_uuid, request_id)` cannot serve it because `action` is matched with
--   `IN (...)` and `request_id` follows `target_uuid`. Without a supporting
--   index each subquery walked the primary key backwards and discarded tens of
--   thousands of rows. Measured on 2 M audit rows: the 50-account projection
--   took 845 ms before this index and 1.3 ms after it.
--   expect 1e7+ rows on a long-lived install.
--   build. Audit inserts happen on every admin write, so build in a
--   low-traffic window.

CREATE INDEX IF NOT EXISTS idx_ops_audit_log_target_uuid_created
    ON ops_audit_log (tenant_id, organization_id, target_uuid, id DESC);

ANALYZE ops_audit_log;

--   /backend/v3/api/system/dashboard/admin/overview`) from index range scans
--   instead of tenant-wide ledger scans.
--
--   The overview composes one `billable_usage` union shared by five section
--   queries. Before this migration neither branch could terminate on the time
--   window: `cloudrouter_charge_line` only had a dashboard index whose leading
--   columns are `(tenant_id, organization_id, user_id, charge_status, ...)`, so
--   the 90-day `charged_at` predicate could not drive an index range and the
--   rating-decision / usage-measurement joins were paid for every historical
--   charge line; `ai_metering_usage` had a `(tenant_id, occurred_at)` index but
--   no `(tenant_id, organization_id, occurred_at)` form for the organization
--   scoped legacy branch. The request-trace lateral join that resolves the
--   owner name per charge line matched `(tenant_id, organization_id,
--   request_id)` through the unique attempt index, then filtered `status` and
--   sorted attempts.
--
--   These three indexes make each of those steps a bounded index read.
--   request volume; expect 1e8 rows per large tenant over the retention window.
--   build. Schedule during a low-traffic window; each build is a single pass.
--   `pg_stat_user_indexes.idx_scan` for the new indexes afterwards.

-- 90-day billable charge lines for one organization, in charged_at order.
CREATE INDEX IF NOT EXISTS idx_cloudrouter_charge_line_billable_charged
    ON cloudrouter_charge_line (tenant_id, organization_id, charge_status, charged_at, id)
    WHERE status = 1;

-- Legacy (pre-ledger) billable usage for one organization, in occurred_at order.
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_billable_org_occurred
    ON ai_metering_usage (tenant_id, organization_id, occurred_at, id)
    WHERE status = 1;

-- Per-request owner snapshot lookup: the dashboard resolves the owner name for
-- each charge line through `request_id`, filtered to successful traces and the
-- newest attempt.
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_request_status_started
    ON ai_metering_request_trace (tenant_id, organization_id, request_id, status, started_at DESC, id DESC);

ANALYZE cloudrouter_charge_line;
ANALYZE ai_metering_usage;
ANALYZE ai_metering_request_trace;

--   ordered index instead of a tenant slice plus sort.
--
--   `GET /backend/v3/api/billing/referrals/stats` orders
--   `ops_referral_stat_snapshot` by `(snapshot_at DESC, id DESC)` filtered on
--   `(tenant_id, organization_id, status)`; `GET
--   /backend/v3/api/billing/referral_strategies` does the same on
--   `ops_referral_strategy` by `(updated_at DESC, id DESC)`. Neither table had
--   an index whose trailing columns match that order, so PostgreSQL read the
--   tenant slice and sorted it before applying LIMIT/OFFSET. `COUNT(*) OVER()`
--   forces the whole filtered slice to be read regardless of the page, which
--   makes the sort the dominant cost as snapshots accumulate.
--   expect 1e5+ rows on a long-lived install.
--   build; both tables are low-write, so the build is short.

CREATE INDEX IF NOT EXISTS idx_ops_referral_stat_snapshot_list
    ON ops_referral_stat_snapshot (tenant_id, organization_id, status, snapshot_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_ops_referral_strategy_list
    ON ops_referral_strategy (tenant_id, organization_id, status, updated_at DESC, id DESC);

ANALYZE ops_referral_stat_snapshot;
ANALYZE ops_referral_strategy;

CREATE INDEX IF NOT EXISTS idx_ai_upstream_supplier_supported_vendors
    ON ai_upstream_supplier USING GIN (supported_vendor_codes);
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_admin_recent
    ON ai_metering_request_trace (tenant_id, organization_id, status, started_at DESC, id DESC)
    INCLUDE (request_id, user_id, owner_name_snapshot, api_key_name_snapshot,
             provider_model, requested_model, prompt_tokens, completion_tokens, http_status, error_type,
             provider_error_code, created_at)
    WHERE status = 1;
-- Membership-seat attribution index hardening final shapes (retiring old full indexes).
DROP INDEX IF EXISTS idx_ai_metering_usage_membership_seat;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_membership_seat
    ON ai_metering_usage (tenant_id, membership_seat_assignment_id, occurred_at, id)
    WHERE membership_seat_assignment_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_usage_attribution_seat;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_seat
    ON ai_metering_usage (tenant_id, seat_id, occurred_at, id)
    WHERE seat_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_usage_attribution_order;
CREATE INDEX IF NOT EXISTS idx_ai_metering_usage_attribution_order
    ON ai_metering_usage (tenant_id, enterprise_order_id, occurred_at, id)
    WHERE enterprise_order_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_membership_seat;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_membership_seat
    ON ai_metering_request_trace (tenant_id, membership_seat_assignment_id, started_at, id)
    WHERE membership_seat_assignment_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_attribution_seat;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_seat
    ON ai_metering_request_trace (tenant_id, seat_id, started_at, id)
    WHERE seat_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_attribution_order;
CREATE INDEX IF NOT EXISTS idx_ai_metering_request_trace_attribution_order
    ON ai_metering_request_trace (tenant_id, enterprise_order_id, started_at, id)
    WHERE enterprise_order_id IS NOT NULL;
DROP INDEX IF EXISTS idx_ai_chat_message_membership_seat;
CREATE INDEX IF NOT EXISTS idx_ai_chat_message_membership_seat
    ON ai_chat_message (tenant_id, organization_id, membership_seat_assignment_id, id)
    WHERE membership_seat_assignment_id IS NOT NULL;

COMMIT;
