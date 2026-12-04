-- sdkwork:migration
-- id: 0065_admin_record_list_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Drop the admin request-record list indexes added by the up migration.
--   The gin_* indexes depend on pg_trgm and are dropped only when the extension
--   is present, so this down migration stays runnable on clusters where the up
--   migration skipped the optional trigram block.
-- reversible: true
-- rollback: not-applicable (this is the rollback)
-- transactional: true
-- lock: share
-- lock_timeout: 5s
-- statement_timeout: 0

DROP INDEX IF EXISTS idx_ai_metering_request_trace_authorization_started;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_billing_started;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_org_status_started;
DROP INDEX IF EXISTS idx_ai_metering_request_trace_order_status_started;
DROP INDEX IF EXISTS idx_cloudrouter_charge_line_request;
DROP INDEX IF EXISTS idx_cloudrouter_charge_line_effective_request;
DROP INDEX IF EXISTS idx_ai_metering_usage_effective_request;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
        DROP INDEX IF EXISTS gin_ai_metering_request_trace_owner_name;
        DROP INDEX IF EXISTS gin_ai_metering_request_trace_api_key_name;
        DROP INDEX IF EXISTS gin_ai_metering_request_trace_account_group;
        DROP INDEX IF EXISTS gin_ai_metering_request_trace_requested_model;
        DROP INDEX IF EXISTS gin_ai_metering_request_trace_provider_model;
        DROP INDEX IF EXISTS gin_ai_metering_request_trace_request_id;
    END IF;
END
$$;
