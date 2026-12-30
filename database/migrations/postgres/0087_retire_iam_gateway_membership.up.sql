-- sdkwork:migration
-- id: 0087_retire_iam_gateway_membership
-- engine: postgres
-- module: cloudrouter
-- purpose: Retire the never-maintained `iam_gateway_membership` projection
--   table. The IAM module's `iam_organization_membership` is the sole source
--   of truth for active organization membership; Cloud Router reads it
--   directly through the canonical `organization_scope_id` projection.
--   The legacy gateway table has no producer and no runtime reader after the
--   billing-subject and team-seat admission unification.
-- reversible: false
-- rollback: forward-fix
-- transactional: true
-- lock: exclusive
-- lock_timeout: 2s
-- statement_timeout: 30s

BEGIN;

DROP TABLE IF EXISTS iam_gateway_membership;

COMMIT;
