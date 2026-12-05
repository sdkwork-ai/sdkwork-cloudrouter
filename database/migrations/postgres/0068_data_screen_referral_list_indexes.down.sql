-- sdkwork:migration
-- id: 0068_data_screen_referral_list_indexes
-- engine: postgres
-- module: sdkwork-cloudrouter
-- purpose: Drop the data-screen referral list indexes added by the up migration.
-- reversible: true
-- rollback: not-applicable (this is the rollback)
-- transactional: true
-- lock: share
-- lock_timeout: 5s
-- statement_timeout: 0

DROP INDEX IF EXISTS idx_ops_referral_stat_snapshot_list;
DROP INDEX IF EXISTS idx_ops_referral_strategy_list;
