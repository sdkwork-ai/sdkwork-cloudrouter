# REVIEW-20261231: Seat-based organization login tenant-unified routing and ok- key isolation

- Date: 2026-12-31
- Scope: `sdkwork-cloudrouter` open-api auth-token organization login routing,
  model/vendor group listing, and local contracts.
- Authority: `../sdkwork-specs/API_SPEC.md` §10.4.2.3, `../sdkwork-specs/API_KEY_SPEC.md` §4,
  `../sdkwork-specs/BILLING_ACCOUNT_SPEC.md` §2/§7, `specs/enterprise-subscription-invocation.md`.

## Problem

Production organization-login traffic (`loginScope=ORGANIZATION`) failed with
`upstream route is not available ... account group 'default-group' has no accounts bound`
because the auth-token selector preferred the organization-owned default group. That group
existed (so no tenant-unified fallback was attempted) but its 37 member accounts had no
active credentials, while the tenant-unified `organization_id = 0` default group held the
only five active credential accounts. TENANT logins worked because they resolved directly
to the tenant-unified group.

## Change

- Auth-token ORGANIZATION login routing now uses the verified tenant's unified
  (`organization_id = 0`) account group exclusively. Organization-owned account groups are
  never routing candidates, header overrides, or user-rule targets for this profile.
- Routing-scope predicate `upstream_account_group_in_routing_scope` with
  `allow_tenant_unified` now admits only tenant-unified groups (positive organization scope
  is reserved for `ok-` organization API keys).
- Model-group and vendor listing for the organization-login profile select tenant-unified
  groups only and compute the default/effective selection in tenant scope.
- Organization-owned account groups/accounts remain available to `ok-` organization API
  keys only; seat-based auth-token organization logins never route through them. API-key
  scope validation rejects a non-`ok-` key record claiming a positive organization scope.
- Failure messages explain the tenant-unified pool and the `ok-`-only organization-account
  rule.
- Usage/request-trace completeness: auth-token organization sessions now inherit the
  resolved organization name snapshot on existing session attribution; invocation-pipeline
  trace/usage commands carry `billing_owner_name` from that snapshot; async task billing
  context persists the optional organization name snapshot. `ok-` external accounts stay
  non-billing (`billing_enabled = false`) with zero customer charge and zero Token Bank
  debit, while still recording full organization/seat/member/API-key/route attribution.
- Billing and usage attribution are unchanged and remain organization-bound: the verified
  organization is the authorization and billing organization, usage/traces carry membership
  subscription/seat evidence, and Token Bank debits hit the organization wallet and its
  team seat-credit lots.

## Preserved guarantees

- No TENANT-login routing widening; TENANT logins stay on `organization_id = 0` groups.
- `ok-<supplier_id>-<secret>` keys still use the organization's own account pool and supplier
  filter; `ok-0-` uses the organization default pool.
- Missing seats still fail closed with `403 team_seat_required`; missing tenant-unified
  routing fails closed with `503 organization_account_group_unavailable`.
- Billing/usage/request-log attribution stays on the verified organization; no personal or
  tenant-global wallet fallback.

## Verification

- `cargo test -p sdkwork-cloudrouter-router-service --lib openai_auth_token` — 21 passed
- `cargo test -p sdkwork-cloudrouter-router-service --lib openai_usage` — 18 passed
- `cargo test -p sdkwork-cloudrouter-router-service --lib invocation::subject` — 4 passed
- `cargo test -p sdkwork-cloudrouter-router-service --lib account_group_routing` — 10 passed
- `cargo test -p sdkwork-cloudrouter-router-service --lib billing_subject_resolver` — 4 passed
- `cargo test -p sdkwork-cloudrouter-router-service --lib team_service_credit` — 27 passed
- `cargo test -p sdkwork-cloudrouter-router-service --lib upstream_account_group_selection` — 15 passed
- Full `--lib` regression: 1161 passed, 1 pre-existing unrelated failure
  (`infrastructure::sql::model_catalog_import::tests::decision_models_use_only_native_endpoints_with_the_declared_protocol`,
  unmodified file).
- `node ../sdkwork-specs/tools/check-tenant-isolation-sql.mjs --root .` — passed
- Edge-runtime integration test was not compiled in this environment (Windows AWS-LC/link
  constraint documented in prior reports).
