# REVIEW-20261221: Seat admission / team billing regression and scope fix

> 历史记录（2026-12-30 更新）：文中成员活跃检查已改为直接读取 IAM
> `iam_organization_membership`；`iam_gateway_membership` 由 migration
> `0087_retire_iam_gateway_membership` 删除，见 `REVIEW-20261230-iam-membership-billing-subject-authority.md`。

- Status: implemented and verified; Cloud Router live cross-service e2e passed.
- Scope: Cloud Router seat admission and LOGIN seat-trigger adapters, plus a
  read-only membership helper (see `sdkwork-membership` review
  `REVIEW-20261221-team-organization-scope-bridge.md`).

## Regression findings

### Fixed: string-plane organization scope mismatch

Membership team rows (`membership_seat_assignment.organization_id`,
`membership_subscription.subject_id`/`organization_id`) carry the raw IAM
organization subject (`iamorg-<uuid>`). The gateway billing subject from
`iam_gateway_membership` / the API-key context carries only the canonical numeric
`organization_scope_id`. Two Cloud Router adapters compared those planes directly:

1. `infrastructure/sql/postgres/team_seat_admission.rs` filtered
   `sa.organization_id = CAST($2 AS TEXT)` and `ms.subject_id/organization_id =
   CAST($2 AS TEXT)` with the numeric scope. A valid active seat for a
   string-plane organization could never satisfy the predicate, so organization
   traffic was denied `team_seat_required`.
2. `infrastructure/sql/postgres/team_seat_login.rs` passed the numeric scope as
   `organization_id` into membership's `SystemTeamSeatLoginCommand`. Membership's
   team reads key on the raw subject, so the LOGIN trigger could not find the
   team subscription and never allocated a DEPT_LOGIN seat for those orgs.

Fix:

- Seat admission now loads active seat candidates filtered by
  tenant/user/state (`idx_membership_seat_assignment_user`), projects each raw or
  numeric membership organization id through
  `sdkwork_utils_rust::organization_scope_id` in Rust, and requires the seat and
  the organization-bound subscription to project to the requested scope. The
  subscription must still be bound/effective (active/grace window) and the IAM
  member active (`MEMBER_ACTIVE_SQL`). SQL no longer equates the two planes.
- The LOGIN trigger adapter resolves the raw organization subject first through
  membership's new read-only
  `resolve_team_organization_subject_by_scope(pool, tenant_id, numeric_scope)`
  and passes that raw subject to membership's trusted trigger.

Security properties preserved: tenant/user/active-state filters stay in SQL;
member activity, organization binding, subscription lifecycle/grace and the
seat's own organization projection are all still required; ids come exclusively
from the verified billing subject/API-key context (no request header/body field).

### Verified end-to-end behavior (no change needed)

- Organization traffic: seat admission is checked before the team Credits/BYOK
  gate, before route planning, pricing, holds/precharge and dispatch
  (`invocation_router.rs` pipeline order).
- `team_service_credit`: only explicit server-owned `ChargeMode::Byok` is exempt;
  postpaid, credit-line, free trial and plan allowance still require positive
  usable unreserved Token Bank Credits. Client body fields cannot spoof a BYOK
  waiver.
- Personal traffic: `TeamSeatLoginTriggerBillingSubjectResolver` and
  `TeamSeatAdmissionBillingSubjectResolver` skip the login trigger/seat check for
  non-organization billing subjects; `personal_*` tests confirm the team credit
  gate is never consulted.
- Fail-closed behavior: missing team store/policy read failure gives typed 503
  (`team_credits_unavailable` / `team_seat_unavailable`); explicitly
  organization-bound API-key traffic does not fall back to personal billing.
- Async completion revalidates the current membership seat and Credits/BYOK
  against the persisted server-authored billing context; revoked seat or
  exhausted Credits after creation fails closed without debit. A persisted BYOK
  waiver survives a later policy change on retry. Spoofed task metadata cannot
  waive or bypass completion gates.
- Personal async tasks keep personal billing and never read team gates.
- Seat-attributed usage records membership subscription/seat ids; team billing
  holds/debits the organization Token Bank wallet; BYOK settles a zero debit.

## Verification

| Command | Result |
| --- | --- |
| `cargo test -p sdkwork-cloudrouter-router-service --lib team_` | 50 passed |
| `cargo test -p sdkwork-cloudrouter-router-service --lib team_seat_admission` | 14 passed (includes new `membership_organization_scope_matches_raw_iam_subject_and_numeric_scope`) |
| `cargo test -p sdkwork-cloudrouter-router-service --test async_usage_team_billing` | 10 passed |
| `cargo test -p sdkwork-cloudrouter-router-service --test billing_token_bank_flow --test invocation_billing_policy --test invocation_billing_contract --test gateway_billing_contract` | 5 + 13 + 5 + 16 passed |
| `SDKWORK_DATABASE_TEST_POSTGRES_URL=... cargo test -p sdkwork-cloudrouter-seat-e2e-tests --test seat_cross_service_live_e2e -- --nocapture` | 2 passed (27.28s, both tests run together) |
| `cargo check -p sdkwork-cloudrouter-router-service` | passed |

The live cross-service e2e covers the full chain: IAM/org/member → team package
→ order → membership fulfillment (term, credit cycle/posting) → seat expansion →
Token Bank lots → LOGIN department seat allocation → seat admission → real gateway
pipeline precharge/usage/debit → refund/top-up/cap → exhausted Credits denied
before dispatch.

The added `string_plane_organization_seat_admission_is_admitted` live test seeds
a raw `iamorg-930003-seat-e2e` membership subscription/seat, projects the member
through `iam_gateway_membership` under the numeric
`organization_scope_id("iamorg-930003-seat-e2e")`, and asserts:

- `resolve_team_organization_subject_by_scope` maps the numeric scope back to
  the raw IAM subject;
- `PostgresTeamSeatAdmissionResolver` admits the seat and returns the real
  `sub-raw-seat` / `seat-raw-1` evidence;
- the same member being active in another numeric organization scope does not
  reuse the raw-organization seat (`SeatNotAssigned`).

The e2e `TestSchema` leftover-schema cleanup is now scoped to its own test
label prefix, so the numeric-scope chain test and the raw-organization test can
run in parallel without dropping each other's disposable schema.
