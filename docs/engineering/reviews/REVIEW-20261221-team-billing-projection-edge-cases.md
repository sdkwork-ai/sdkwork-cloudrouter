# REVIEW-20261221: Team billing projection edge cases (nullable columns, zero organization)

> 历史记录（2026-12-30 更新）：本文描述的 `iam_gateway_membership` 投影读取已废弃，
> 该表由 migration `0087_retire_iam_gateway_membership` 删除；当前实现直接读取权威
> IAM `iam_organization_membership`，见 `REVIEW-20261230-iam-membership-billing-subject-authority.md`。

- Status: implemented and verified by live PostgreSQL e2e.
- Scope: `sdkwork-cloudrouter-router-service` billing-subject projection read
  (`billing_subject_resolver.rs`) and the seat live e2e test file. No schema,
  API contract or migration change.

## 1. Nullable projection columns could silently downgrade team to personal

`PostgresBillingSubjectResolver::active_memberships` read the gateway
membership projection as `(i64, String, i32)`:

```sql
SELECT organization_id, organization_name_snapshot, is_primary
FROM iam_gateway_membership
WHERE tenant_id = $1 AND user_id = $2 AND status = 1 AND deleted_at IS NULL
```

Both `organization_name_snapshot VARCHAR(200)` and `is_primary INTEGER` are
nullable in the committed schema (`0001_cloudrouter_baseline.sql`,
`0041_ai_mcp_registry_and_gateway_membership.up.sql`). A NULL in either column
fails sqlx decoding, which this function maps to
`BillingSubjectError::Transient`.

For an unbound API key (`context.organization_id == 0`) the API layer turns
`Transient` into a personal-billing fallback
(`openai_runtime.rs::resolve_billing_subject_or_personal`). That fallback was
meant for an unavailable projection, but a single NULL column made it permanent
for that member: a user who is actually a member of an organization was billed
personally and never reached the team seat / team Credits gate.

Fix: normalize the nullable facts in the read:

```sql
SELECT organization_id,
       COALESCE(organization_name_snapshot, ''),
       COALESCE(is_primary, 0)
```

The resolver's `non_empty(...)` name handling and `is_primary != 0` logic
already accept the normalized values. No behavior changes for rows with
non-NULL values.

## 2. organization_id = 0 projection rows resolved as team(0)

The same read did not filter the tenant sentinel. A membership row with
`organization_id = 0` (allowed by the table constraint
`organization_id >= 0`) would make an unbound key resolve to `team(0)`:
`seat admission` rejects `organization_id <= 0` with
`SubscriptionScopeMismatch`, so personal traffic became
`403 team_seat_required` even though the user has no commercial organization
membership.

Fix: `AND organization_id > 0` in the read. A zero scope is the tenant sentinel
and is never a real organization (`organization_scope_id` returns a positive
mapping for every non-empty subject).

## Tests (live PostgreSQL)

Added to `services/sdkwork-cloudrouter-seat-e2e-tests/tests/seat_cross_service_live_e2e.rs`:

| Test | Scenario | Expected |
| --- | --- | --- |
| `zero_organization_membership_row_keeps_unbound_key_personal` | `iam_gateway_membership` has one active row with `organization_id = 0` for the user; unbound API-key context | resolver returns `BillingOwnerKind::Personal` with organization_id 0, not `team(0)` / `team_seat_required` |
| `nullable_membership_projection_columns_do_not_downgrade_team_to_personal` | one active organization row with `organization_name_snapshot = NULL` and `is_primary = NULL`; unbound context | resolver still takes the team path and returns `TeamSeatRequired` (no personal downgrade) instead of `Transient` → personal |

Both tests use `billing_subject_resolver_for_pool` (the real production
composition: base resolver → LOGIN trigger decorator → seat admission decorator)
against a fresh disposable schema.

## Verification

| Command | Result |
| --- | --- |
| `cargo check -p sdkwork-cloudrouter-router-service` | passed |
| `cargo test -p sdkwork-cloudrouter-seat-e2e-tests --test seat_cross_service_live_e2e -- --nocapture --test-threads=1` | **4 passed / 0 failed** (24.68s) — existing numeric chain, raw-org admission, plus the two new edge-case tests |
| `cargo test -p sdkwork-cloudrouter-router-service --lib team_` | 50 passed (run on the same tree before these two files changed; the resolver read has no unit-test impact) |

Note: the four live tests create four full module-baseline schemas. Running
them in parallel exhausts the local PostgreSQL lock table
(`53200 out of shared memory ... max_locks_per_transaction`), so the suite must
be run with `--test-threads=1` on this database configuration. This is a test
infrastructure limit, not a product failure.
