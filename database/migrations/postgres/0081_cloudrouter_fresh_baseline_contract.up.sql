-- sdkwork:migration
-- id: 0081_cloudrouter_fresh_baseline_contract
-- engine: postgres
-- module: cloudrouter
-- purpose: Verify that the repaired fresh-install baseline includes the final
--   upstream supplier and account base-URL columns.
-- reversible: false
-- rollback: forward-fix (the columns are part of the current routing contract)
-- transactional: true
-- lock: lightweight
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'ai_upstream_supplier'
          AND column_name = 'default_base_url'
    ) OR NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'ai_upstream_account'
          AND column_name = 'default_base_url'
    ) THEN
        RAISE EXCEPTION 'cloudrouter schema is missing upstream default_base_url columns';
    END IF;
END
$$;

COMMIT;
