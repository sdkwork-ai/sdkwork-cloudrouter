-- sdkwork:migration
-- id: 0070_acct_ledger_entry_list_index
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Drop the finance ledger list index added by the up migration.
-- reversible: true
-- rollback: not-applicable (this is the rollback)
-- transactional: true
-- lock: share
-- lock_timeout: 5s
-- statement_timeout: 0

DROP INDEX IF EXISTS idx_acct_ledger_entry_finance_list;
