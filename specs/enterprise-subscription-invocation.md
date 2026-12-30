# Enterprise Subscription Invocation Contract

Authority: `../sdkwork-specs/API_SPEC.md` section 10.4.2.3 (narrow exception to 10.4.2),
`../sdkwork-specs/API_KEY_SPEC.md` section 4, and
`../sdkwork-specs/BILLING_ACCOUNT_SPEC.md` sections 2-4 and 7.

This contract fixes the open-api invocation behavior for an enterprise subscription caller
whose credential is an SDKWork `auth_token` carrying an `ORGANIZATION` login scope and whose
commercial membership seat is admitted.

## Scope

Applies to:

- open-api model and media invocations authenticated by the auth-token channel
  (`Authorization: Bearer <auth_token>`, optional matching `Access-Token`);
- the open-api model/vendor listing endpoints for the same auth-token session;
- `GET /app/v3/api/ai/model_provider_config` for the same organization session.

Does not apply to `ok-` organization API keys (which use the organization's own configured
account groups/accounts), OAuth, `open-api-flexible`, `internal-gateway`, or TENANT-login
credentials.

## Routing and attribution split

| Concern | Owner scope | Rule |
| --- | --- | --- |
| Login / authorization subject | Verified `ORGANIZATION` | Never replaced by the tenant bucket |
| Seat admission | Organization | Membership team-seat gate runs before routing/billing; a missing seat fails closed (`403 team_seat_required`) |
| Account-group selection | Verified tenant unified (`organization_id = 0`) only | An auth-token `ORGANIZATION` login routes exclusively through the verified tenant's unified `organization_id = 0` pool. Organization-owned configured groups/accounts are reserved for `ok-` organization API keys and are never candidates, header overrides, or user-rule targets for this profile. |
| Billing / wallet / ledger | Organization (`billing_organization_id = organization_id`) | Organization Token Bank wallet and team seat-credit lots only; tenant-unified routing never moves billing to the tenant-global bucket or the personal wallet |
| Seat-credit coverage | Organization | Positive usable, unreserved, unexpired Token Bank Credits in the organization wallet (funded from team seat credits); charged debits reduce that organization wallet/lots |
| Usage fact and request trace | Organization + seat evidence | `organization_id`, `authorization_organization_id`, `billing_organization_id` are the verified organization; `membership_subscription_id`, `membership_seat_assignment_id`, `membership_seat_no`, and `organization_member_id` are captured from the admitted membership seat; routed tenant-unified account-group id/code stays as the route snapshot |
| Provider-model configuration | Organization over tenant unified | Tenant-unified providers are the base tier; organization providers are optional `ok-` entries that override the same provider code. Detection still requires an ORGANIZATION login. |

## Invariants

1. The verified auth-token login scope decides the behavior; no client field, header, or API
   key can opt an organization login into organization-owned accounts or personal billing.
2. Only `ok-` API keys may route through organization-owned configured account groups and
   accounts (`API_KEY_SPEC.md` §4). A non-`ok-` key with a positive organization scope fails
   scope validation closed.
3. A seat-based organization login selects only the verified tenant's unified
   `organization_id = 0` group (matching the verified tenant, or the platform-global tenant
   `tenant_id = 0`). Another organization's or another tenant's group is never selected.
4. A capability/model unsupported or forbidden by the tenant-unified routing group fails
   closed (`model_forbidden` / `organization_account_group_unavailable`); it never falls
   back to organization-owned accounts.
5. The selected tenant-unified group's supplier metadata, model access, and base URL resolve
   in the group's own `(tenant_id, organization_id = 0)` scope, while invocation subject,
   seat admission, billing, usage, and request trace stay on the organization.
6. Missing tenant-unified routing fails closed with `organization_account_group_unavailable`;
   no organization-owned-account fallback, personal billing fallback, or arbitrary group
   selection.
7. Provider-model configuration responses never include credentials, account ids, or secrets.

## Verification

- `cargo test -p sdkwork-cloudrouter-router-service --lib openai_auth_token`
- `cargo test -p sdkwork-cloudrouter-router-service --lib account_group_routing`
- `cargo test -p sdkwork-cloudrouter-router-service --lib billing_subject_resolver`
- `cargo test -p sdkwork-cloudrouter-router-service --lib team_service_credit`
- `cargo test -p sdkwork-cloudrouter-edge-runtime --test openai_chat_auth_token_route`
- `node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .`
- `node ../sdkwork-specs/tools/check-tenant-isolation-sql.mjs --root .`
