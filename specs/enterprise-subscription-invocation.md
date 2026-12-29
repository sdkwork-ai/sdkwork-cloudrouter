# Enterprise Subscription Invocation Contract

Authority: `../sdkwork-specs/API_SPEC.md` section 10.4.2.3 (narrow exception to 10.4.2).

This contract fixes the open-api invocation behavior for an enterprise subscription caller
whose credential is an SDKWork `auth_token` carrying an `ORGANIZATION` login scope.

## Scope

Applies to:

- open-api model and media invocations authenticated by the auth-token channel
  (`Authorization: Bearer <auth_token>`, optional matching `Access-Token`);
- the open-api model/vendor listing endpoints for the same auth-token session;
- `GET /app/v3/api/ai/model_provider_config` for the same organization session.

Does not apply to API-key, OAuth, `open-api-flexible`, `internal-gateway`, or TENANT-login
credentials.

## Routing and attribution split

| Concern | Owner scope | Rule |
| --- | --- | --- |
| Login / authorization subject | Verified `ORGANIZATION` | Never replaced by the tenant bucket |
| Seat admission | Organization | Membership team-seat gate runs before routing/billing; a missing seat fails closed |
| Billing / wallet / ledger | Organization (`billing_organization_id = organization_id`) | Organization Token Bank / policy only; tenant-unified route never moves billing to tenant-global |
| Usage fact and request trace | Organization | `organization_id`, `authorization_organization_id`, `billing_organization_id` are the verified organization; routed account-group id/code stays as the route snapshot |
| Account-group selection | Organization first, tenant unified fallback | Organization-scoped groups/rules are primary. Only when no organization route serves the request may the verified tenant's unified `organization_id = 0` group be used. |
| Provider-model configuration | Organization over tenant unified | Tenant-unified providers are the base tier; organization providers override the same provider code. Detection still requires an ORGANIZATION login. |

## Invariants

1. The verified auth-token login scope decides the behavior; no client field, header, or API
   key can opt an organization login into the tenant-unified route.
2. A capability/model explicitly forbidden by the organization's own support scope or access
   policy returns `model_forbidden`; it never falls through to the tenant-unified route.
3. The fallback accepts only the verified tenant's `organization_id = 0` group (or a
   platform-global tenant `tenant_id = 0` group). Another organization's or another tenant's
   group is never selected.
4. The selected tenant-unified group's supplier metadata, model access, and base URL resolve
   in the group's own `(tenant_id, organization_id = 0)` scope, while invocation subject and
   billing remain the organization.
5. Both tiers missing fails closed with `organization_account_group_unavailable`; no personal
   billing fallback and no arbitrary group selection.
6. Provider-model configuration responses never include credentials, account ids, or secrets.

## Verification

- `cargo test -p sdkwork-cloudrouter-router-service --lib openai_auth_token`
- `cargo test -p sdkwork-cloudrouter-router-service --lib account_group_routing`
- `cargo test -p sdkwork-cloudrouter-router-service --lib billing_subject_resolver`
- `cargo test -p sdkwork-cloudrouter-edge-runtime --test openai_chat_auth_token_route`
- `node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .`
- `node ../sdkwork-specs/tools/check-tenant-isolation-sql.mjs --root .`
