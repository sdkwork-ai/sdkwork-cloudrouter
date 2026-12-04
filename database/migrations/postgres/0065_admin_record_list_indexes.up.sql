-- sdkwork:migration
-- id: 0065_admin_record_list_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Serve the admin request-record list (`GET /backend/v3/api/system/records`)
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
-- reversible: true
-- rollback: down-migration
-- transactional: true
-- lock: share (plain CREATE INDEX takes SHARE on the table for the build)
-- lock_timeout: 5s
-- statement_timeout: 0
-- expected_table_size: ai_metering_request_trace grows with request volume;
--   design assumes 1e8 rows per large tenant is possible, so every index is a
--   single sequential build per table rather than per tenant.
-- write_traffic_impact: SHARE blocks INSERT/UPDATE for the duration of each build.
--   Schedule during a low-traffic window; each build is a single pass.
-- observability: check `pg_stat_progress_create_index` and
--   `pg_stat_all_indexes` for the new indexes after deploy.
-- cancellation: a plain CREATE INDEX is fully rolled back when cancelled.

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
