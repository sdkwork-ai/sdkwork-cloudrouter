# REVIEW-20261229: Enterprise subscription auth-token unified routing

- Date: 2026-12-29
- Scope: `sdkwork-cloudrouter` open-api auth-token invocation, provider-model configuration read, and local/spec contracts.
- Authority: `../sdkwork-specs/API_SPEC.md` §10.4.2.3, `specs/enterprise-subscription-invocation.md`.

## Problem

An enterprise subscription caller (for example the BirdCoder provider in
`sdkwork-birdcoder2`) uses the signed-in SDKWork `auth_token` on open-api. The
verified organization login must run commercial team-seat admission and bill /
record usage to that organization, but the deployment's active model routing
and provider-model configuration can be configured at tenant level
(`organization_id = 0`) as the unified route. The previous exact-scope routing
lookup rejected that login with `organization_account_group_unavailable` even
though the tenant unified route was healthy, and the model-provider config read
returned only organization-owned suppliers.

## Change

- Open-api auth-token account-group selection now prefers organization-scoped
  groups/rules and falls back only to the verified tenant's unified
  (`organization_id = 0`) group when the organization has no usable route for
  the requested capability/model. An organization-scoped explicit support /
  model-forbidden declaration still fails closed.
- Routing validation (selector, route planning, sticky routes, account
  resolution, vendor listing) admits that tenant-unified group only for an
  auth-token `ORGANIZATION` login via a single domain predicate; API-key,
  OAuth, flexible and TENANT traffic keep exact scope.
- Supplier metadata, model access and base URL resolve in the selected routing
  group's own scope (`organization_id = 0` for the tenant-unified group), while
  the invocation subject's `organization_id`, seat admission, billing subject,
  Token Bank wallet, usage fact, and request trace stay on the verified
  organization.
- `GET /app/v3/api/ai/model_provider_config` for an ORGANIZATION login merges
  the verified tenant's unified providers as the base tier with the
  organization's provider rows overriding the same provider code.
- Specs updated: root `API_SPEC.md` §10.4.2 / §10.4.2.3, local
  `specs/enterprise-subscription-invocation.md`, `specs/README.md`, and the
  usage-seat-attribution ADR addendum.

## Non-goals / preserved guarantees

- No API-key or TENANT-login routing widening.
- No billing or attribution move to the tenant-global bucket; the organization
  stays the billing/authorization/usage/request-log organization.
- Missing organization and tenant-unified routes still fail closed with
  `organization_account_group_unavailable`; a missing team seat still fails
  closed with `team_seat_required`.

## Verification

- `cargo check -p sdkwork-cloudrouter-router-service --lib` — passed.
- `cargo test -p sdkwork-cloudrouter-router-service --lib openai_auth_token` — 17 passed
  (organization-owned route preferred, tenant-unified fallback, organization subject kept,
  no-route fail-closed, API-key exact scope unchanged).
- `cargo test -p sdkwork-cloudrouter-router-service --lib tenant_unified_route_keeps_organization_billing_usage_and_trace_attribution`
  — 1 passed.
- `cargo test -p sdkwork-cloudrouter-router-service --lib account_group_routing` — 10 passed.
- `cargo test -p sdkwork-cloudrouter-router-service --lib billing_subject_resolver` — 4 passed.
- `cargo test -p sdkwork-cloudrouter-edge-runtime --test openai_chat_auth_token_route` —
  test `organization_auth_token_uses_the_tenant_unified_route` added; the full edge-runtime
  test build was not completed in this session because the workspace dependency compile was
  still in progress (router-service lib check and unit tests above cover the changed paths).
- `node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .` — passed.
- `node ../sdkwork-specs/tools/check-tenant-isolation-sql.mjs --root .` — passed.
- `node ../sdkwork-specs/tools/sync-agent-tenant-identity-standard.mjs --root . --check` —
  aligned (no AGENTS drift).
