-- sdkwork:migration
-- id: 0088_retire_unused_data_center_tables
-- engine: postgres
-- module: cloudrouter
-- purpose: Drop the six design-stage data-center tables that were materialized
--   by 0056 but never read or written by any runtime code. The implemented
--   data-center surface only uses dc_data_source, dc_table, dc_export_job and
--   dc_audit_log; keeping the remaining schema invited a second source of truth
--   and misleading registry/contract coverage.
-- reversible: false
-- rollback: forward-fix
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP TABLE IF EXISTS dc_dataset_field;
DROP TABLE IF EXISTS dc_dataset;
DROP TABLE IF EXISTS dc_table_column;
DROP TABLE IF EXISTS dc_data_source_test_log;
DROP TABLE IF EXISTS dc_data_source_credential;
DROP TABLE IF EXISTS dc_workspace;

COMMIT;
