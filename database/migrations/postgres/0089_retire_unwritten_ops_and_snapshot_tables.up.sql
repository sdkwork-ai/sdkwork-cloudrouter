-- sdkwork:migration
-- id: 0089_retire_unwritten_ops_and_snapshot_tables
-- engine: postgres
-- module: cloudrouter
-- purpose: Retire five never-written legacy projection/telemetry tables whose
--   readers have moved to authoritative facts:
--     * ai_upstream_account_group_metric_snapshot - API-key usage is read
--       live from cloudrouter_charge_line/ai_metering_usage;
--     * ops_referral_stat_snapshot - referral statistics are aggregated live
--       from ops_referral_relation / iam_user / ops_referral_invite_code;
--     * ops_metric_snapshot / ops_gateway_heartbeat / ops_alert_event - the
--       admin monitor surface reads live request traces and ops_gateway_instance
--       health instead of empty legacy snapshots.
--   None of these tables had a producer in the workspace, and production held
--   zero rows in every one of them. Removing them eliminates stale read-model
--   schema that could never be populated or trusted.
-- reversible: false
-- rollback: forward-fix
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP TABLE IF EXISTS ai_upstream_account_group_metric_snapshot;
DROP TABLE IF EXISTS ops_referral_stat_snapshot;
DROP TABLE IF EXISTS ops_metric_snapshot;
DROP TABLE IF EXISTS ops_gateway_heartbeat;
DROP TABLE IF EXISTS ops_alert_event;

COMMIT;
