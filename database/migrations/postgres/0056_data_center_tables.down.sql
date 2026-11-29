-- sdkwork:migration
-- id: 0056_data_center_tables
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Reverses `0056_data_center_tables`. Only the ten data-center tables
--   created by this migration are removed; no sibling table is touched, and
--   every object is dropped in reverse dependency order so dataset/field,
--   table/column, and data-source/credential references never block the drop.
-- reversible: true
-- rollback: forward-fix
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP TABLE IF EXISTS dc_audit_log;
DROP TABLE IF EXISTS dc_export_job;
DROP TABLE IF EXISTS dc_dataset_field;
DROP TABLE IF EXISTS dc_dataset;
DROP TABLE IF EXISTS dc_table_column;
DROP TABLE IF EXISTS dc_table;
DROP TABLE IF EXISTS dc_data_source_test_log;
DROP TABLE IF EXISTS dc_data_source_credential;
DROP TABLE IF EXISTS dc_data_source;
DROP TABLE IF EXISTS dc_workspace;

COMMIT;
