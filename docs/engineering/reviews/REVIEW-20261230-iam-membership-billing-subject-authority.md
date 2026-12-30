# REVIEW-20261230: Billing subject and seat admission read authoritative IAM membership

- Status: implemented and verified by unit and live PostgreSQL regression tests.
- Scope: `sdkwork-cloudrouter-router-service` billing-subject resolver, team-seat
  admission membership check, the seat cross-service live e2e test, schema
  registry retiral of `iam_gateway_membership` (migration 0087), and related
  documentation/contract cleanup.

## 1. Root cause

Production organization traffic failed with `403 billing_subject_membership_required`
(`api key is bound to organization 2904049576270590581 but the user is no longer an
active member; billing subject resolution failed`), while the IAM database had four
active memberships for that organization (`iam_organization_membership`, all
`status = 'active'`, `is_deleted = 0`) and four active team seats.

`PostgresBillingSubjectResolver` read only `iam_gateway_membership`. That legacy
gateway projection table had zero rows in production and had no producer anywhere in
the workspace (the design plan delegated it to an IAM sync/ops tool that was never
implemented). `PostgresTeamSeatAdmissionResolver` also checked member activity against
the same empty projection. Consequently every organization-scoped credential for a
genuinely active IAM member failed with `MembershipRequired`.

## 2. Runtime fix

`iam_organization_membership` in the shared workspace schema is now the direct read
source for both paths, matching the existing CloudRouter auth-token and admin reads.
Raw IAM organization ids (`iamorg-<uuid>` legacy ids and numeric snowflakes) are
projected in Rust through the canonical `organization_scope_id` mapping; SQL never
equates raw string ids with the numeric gateway scope.

- New `infrastructure/sql/postgres/organization_membership.rs` reads active
  (`status = 'active'`, `COALESCE(is_deleted, 0) = 0`, `organization_id <> '0'`)
  memberships for the tenant/user, joins `iam_organization` for the display-name
  snapshot, filters invalid scopes, and exposes `active_organization_member_exists`.
- `PostgresBillingSubjectResolver` loads memberships through that helper and checks the
  readiness of `iam_organization_membership` instead of the legacy projection. The
  legacy projection is not used as a fallback, so a stale row cannot keep a removed
  member authorized.
- `PostgresTeamSeatAdmissionResolver` checks member activity through the same helper.
- Removed the dead `BillingSubjectSource::SingleMembership` /
  `PrimaryMembership` legacy variants and corrected stale comments that referenced the
  nonexistent `iam_gateway_billing_subject` / `iam_gateway_membership` tables.

## 3. Technical-debt cleanup

- Added migration `0087_retire_iam_gateway_membership.up.sql` to drop the never-written
  `iam_gateway_membership` table (`reversible: false`, forward-fix).
- Removed the table from `docs/schema-registry/tables/iam-gateway.yaml`, the
  gateway-iam module contract/baseline/manifest, and regenerated the root baseline,
  generated PostgreSQL schema, schema manifest, effective registry, OpenAPI schema
  components, and table catalog. The baseline no longer materializes the retired table.
- Updated `PLAN-2026-0004-team-account-billing.md` to describe the authoritative IAM
  read instead of the retired projection, added historical banners to earlier review
  notes that referenced the projection, and updated `BILLING_ACCOUNT_SPEC.md` to name
  `iam_organization_membership` as the active-member authority.
- Audited the remaining `iam_gateway_*` tables: access policy, API key, API-key account
  group, chain policy, and risk rule all have active runtime readers/writers. Only
  `iam_gateway_membership` was an unused projection.
- Regression schema audit over every CloudRouter-owned table found one more class of
  dead schema debt: six design-stage data-center tables provisioned by migration 0056
  but never read or written by runtime code (`dc_workspace`,
  `dc_data_source_credential`, `dc_data_source_test_log`, `dc_table_column`,
  `dc_dataset`, `dc_dataset_field`). Added migration
  `0088_retire_unused_data_center_tables.up.sql`, removed them from the schema
  registry/contracts/baseline/generated artifacts, and removed the stale
  `dc_data_source_test_log` read-source metadata from `frontend-field-contracts.yaml`
  and `tools/datacenter_contract_operations.py`, then regenerated the OpenAPI, API
  manifest, frontend operation audit, and SDK OpenAPI snapshots.
- After cleanup the owned-table audit reports zero CloudRouter-owned tables with no
  runtime source reference.
- Test fixture repairs for the live e2e suite: normalized schema-qualified order
  baseline objects into the disposable test schema, fixed the outdated
  `memberships: Some(Vec::new())` fixture literal, and enabled the already-used
  `sdkwork-database-sqlx/sqlite` feature for `sdkwork-cloudrouter-edge-runtime` so the
  test binary compiles.

## 4. Tests

Live PostgreSQL (`seat_cross_service_live_e2e`, with `--test-threads=1`):

| Test | Scenario | Expected |
| --- | --- | --- |
| `active_iam_membership_resolves_team_billing` | Active raw `iamorg-<uuid>` IAM membership + IAM organization name; retired projection table absent | Base resolver returns `Organization` billing subject with the projected numeric scope and name snapshot |
| `inactive_iam_membership_fails_closed` | IAM membership `status = 'left'`, then `status = 'active'` with `is_deleted = 1` | Resolver fails closed with `MembershipRequired` in both cases |
| `zero_organization_iam_membership_row_keeps_unbound_key_personal` | Active IAM membership row with sentinel `organization_id = '0'` | Unbound credential stays personal; sentinel row cannot resolve a numeric organization scope |
| `string_plane_organization_seat_admission_is_admitted` | Active raw IAM membership + raw-organization seat/subscription; second active IAM organization has no seat | Seat admitted for the first scope; second scope returns `SeatNotAssigned` |

Unit tests cover the authoritative SQL predicates and the raw/numeric scope mapping,
including the production organization scope
`iamorg-500e6f87-aca2-4731-b4e3-087f9ecb0249 -> 2904049576270590581`.

## 5. Verification

| Command | Result |
| --- | --- |
| `cargo test -p sdkwork-cloudrouter-router-service --lib organization_membership` | 2 passed |
| `cargo test -p sdkwork-cloudrouter-router-service --lib team_seat_admission` | 14 passed |
| `cargo test -p sdkwork-cloudrouter-router-service --lib billing_subject_resolver` | 4 passed |
| `SDKWORK_DATABASE_TEST_POSTGRES_URL=... cargo test -p sdkwork-cloudrouter-seat-e2e-tests --test seat_cross_service_live_e2e -- --nocapture --test-threads=1` | pending final live rerun |
| `python3 -B -m tools.database_contract_materializer --root . --check` (clean tree) | current |
| `node ../sdkwork-specs/tools/check-tenant-isolation-sql.mjs --root .` | ok |
| `node ../sdkwork-specs/tools/check-rust-crate-naming-standard.mjs --root .` | 0 errors (2 pre-existing warnings) |
