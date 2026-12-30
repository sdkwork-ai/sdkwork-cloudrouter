# ADR-20261130-usage-seat-attribution

Status: accepted
Requirement: REQ-2026-0001
Owner: cloudrouter-platform
Date: 2026-11-30
Specs: `DATABASE_SPEC.md`, `DATABASE_FRAMEWORK_SPEC.md`, `MIGRATION_SPEC.md`, `API_SPEC.md`, `SECURITY_SPEC.md`, `PRIVACY_SPEC.md`

## Context

`ai_metering_usage` and `ai_metering_request_trace` currently persist one
`organization_id`. Runtime code uses it as the billing-organization scope, while
routing authorization uses `InvocationSubject.organization_id`. Team billing
can therefore make the two organizations different, and request logs can become
invisible to the organization that authorized the request.

IAM enterprise seat, application, and enterprise authorization order primary
keys are opaque TEXT values. Cloud Router subject IDs are BIGINT. Casting one
into the other would create false relationships. IAM application authorization
orders are entitlements, not Order/Payment commerce orders.

## Decision

Cloud Router remains the system of record for usage facts and request traces.
IAM remains the system of record for active enterprise seats and application
authorization orders. Order and Payment remain the authorities for commerce
orders, subscriptions, payments, wallets, and financial ledgers.

The existing `organization_id` and its idempotency/unique keys remain unchanged
during the expand phase. New rows additionally persist:

- Cloud Router numeric `authorization_organization_id` and
  `billing_organization_id`;
- opaque IAM `application_id`, `enterprise_order_id`, `enterprise_order_no`,
  `seat_id`, seat assignment time, allocation method, policy, and seat name;
- user and organization display snapshots;
- attribution and seat-attribution status, reason, schema version, resolution
  time, and a bounded JSON snapshot;
- nullable commerce order, subscription, payment, and wallet references on
  usage facts, populated only by verified owning-module identities.

Historical rows are backfilled as `legacy_unresolved`; their authorization
organization and seat are not guessed. New API-key traffic can resolve
user/organization attribution while marking seat attribution `not_applicable`.
Application-session traffic without a verified active-seat result marks seat
attribution `unresolved` and never invents a seat.

Seat/application identity must come from a verified token or trusted deployment
binding and an IAM-owned published resolver contract. Client-supplied seat or
application headers are never authoritative. Cross-module references are not
foreign keys because the owning repositories and ID domains differ.

Attribution is captured at request completion and is immutable on replay.
Versioned content fingerprints reject same-key payload drift, including
attribution, quantity, pricing, and amount changes.

Every attribution column is projected by the `ON CONFLICT ... DO UPDATE` branch
of both usage-fact and request-trace writes. The replay guard compares a
fingerprint that covers the attribution, so projecting the columns cannot
rewrite a fact under a different identity; omitting them instead froze the
first writer's seat, user name and organization onto the fact and left the
stored attribution disagreeing with the stored scalars.

The short-TTL auth-token identity cache stores the resolved session attribution
alongside the identity. An entry without one (written before the field existed)
falls back to an authoritative database resolution instead of being served as
a resolved seat.

## Alternatives

### Replace `organization_id` with authorization organization

Rejected for the expand phase because it is part of live unique/idempotency keys
and existing billing, pricing, measurement, rating, charge, and settlement
queries. Changing it would split historical request identity.

### Cast IAM TEXT IDs to BIGINT

Rejected because opaque IDs are not numeric identities and casts can collide,
fail, or silently fabricate lineage.

### Add direct foreign keys to IAM/Order/Payment tables

Rejected because it couples independently deployed databases and leaks table
ownership. Verified opaque references plus reconciliation are the boundary.

### Store only a JSON attribution blob

Rejected because tenant/user/seat/order reporting, isolation, retention, and
reconciliation require indexed scalar columns. JSON is a bounded audit snapshot,
not the only query surface.

## Consequences

- Authorization-organization reporting can be corrected without rewriting the
  billing idempotency key.
- Historical data remains honest about missing seat lineage.
- New columns and indexes increase storage and write cost.
- A trusted IAM resolver contract and generated SDK integration are required
  before application-session seat attribution can be marked resolved.
- Commerce references remain nullable until Order/Payment ownership and identity
  mapping are verified.

## Verification

- Schema registry materializer check and PostgreSQL migration tests.
- SQL contract tests for every placeholder and immutable attribution column.
- Unit tests for attribution validation and payload fingerprint drift.
- Real PostgreSQL tests for replay, concurrent same-key writes, tenant and
  organization isolation, legacy backfill, and unresolved-seat behavior.
- IAM resolver contract tests proving client headers cannot select a seat.
- Human review of this ADR, migration, public contract, and security boundary
  before activation.

## Addendum 2026-12-18: Commercial membership team-seat admission

`sdkwork-membership` is the sole authority for commercial WorkBuddy team seats
(`membership_subscription` + `membership_seat_assignment`). IAM application
enterprise seats (`iam_application_enterprise_order/seat`) remain a separate
application-authorization product and continue to be attribution evidence only;
they are not the commercial seat source.

Cloud Router gates only an organization billing subject resolved by the
billing-subject resolver; personal/consumer traffic is never gated for lacking
a membership team seat. For organization traffic the read-only admission port
requires an active seat assignment scoped to the resolved tenant, organization,
and member, belonging to an organization-bound subscription for that same
organization and tenant, in an effective lifecycle state (active, or grace
within the service's grace deadline), with the member active in the existing
IAM membership projection. The query mirrors membership's own team-subscription
effectiveness predicate and never writes a seat ledger.

Missing or failed membership admission fails closed for organization traffic
with `team_seat_required` (403, denied entitlement) or `team_seat_unavailable`
(503, resolver or store unavailable). An explicitly organization-bound request
also fails closed when the billing-subject projection is unavailable instead of
falling back to personal billing. The gate runs before routing, billing
preflight, holds, or usage recording, so rejected requests produce no billable
usage or ledger entry. Existing resource/route availability checks still run
for admitted traffic.

Admitted usage keeps the existing immutable attribution contract: the verified
membership subscription id is stored in `commerce_subscription_id`, and the
membership subscription/seat-assignment ids are captured in the existing
attribution snapshot. Addendum 2026-12-27 promotes the membership team-seat
evidence to first-class scalar fields (`membership_subscription_id`,
`membership_seat_assignment_id`, `membership_seat_no`,
`membership_subscription_status`) on `ai_metering_usage`,
`ai_metering_request_trace`, and `ai_chat_message`, and exposes them in the
usage attribution/request-record DTOs and usage/record queries. IAM
enterprise-seat fields keep their original meaning; historical rows remain
unchanged with NULL membership fields.

## Addendum 2026-12-18: Account-billing BYOK exemption for team Credits

The team Credits gate accepts one additional explicit server-owned non-charging
classification besides the existing `BillingMode::Free` route classification:
the account-owned billing policy (`acct_billing_policy`) resolved for the
request's server-derived billing subject whose `charge_mode` is `byok`
(`ChargeMode::Byok`). The account service owns the policy row, its scope and
the meaning "the caller brings its own upstream key; inference is not charged
here". CloudRouter reads the resolved policy through
`GatewayBillingStore::billing_policy`; the billing subject supplies tenant,
user, organization and API key, and the account resolver applies its
specificity order (API key, user, organization, tenant, platform).
`GatewayBillingContext` carries the verified API key id so an operator can
scope BYOK to one key rather than an entire organization. No request body
field, header, missing estimate or zero estimate creates the classification.

The seat-before-credits order is unchanged. Only after membership admission may
`ChargeMode::Byok` skip the usable Token Bank Credits availability query. It
marks the invocation with the existing no-charge waiver reason
`account_billing_policy_byok`, so pricing settlement records zero Token Bank
debit points and billing settlement does not call precharge/hold/debit and
marks pending usage facts settled (synchronous and asynchronous settlement).
Relay-path usage facts get a zero customer charge for the same subject
classification so the asynchronous usage worker cannot debit them. Every other
account charge mode (prepaid balance, credit line, postpaid invoice, plan
allowance, free trial) still requires usable unreserved Credits and cannot
bypass the gate. Personal traffic never enters this gate.

The BYOK classification is subject-scoped, not model-scoped: `acct_billing_policy`
has no model dimension. To exempt only custom-model usage an operator must scope
the BYOK policy to the dedicated API key (or user) that serves that usage. If
product requirements later need mixed official and custom-model traffic on the
same subject, a separate explicit model-level classification contract is
required; neither a client field nor an estimate may stand in for it.

## Addendum 2026-12-30: Organization member attribution

Organization-login traffic carries the verified IAM organization membership id
(`organization_member_id`, opaque TEXT, nullable for legacy/unattributed rows)
alongside the existing attribution on `ai_metering_usage` and
`ai_metering_request_trace`. The id comes from the verified login session
membership resolver for auth-token logins and from the verified membership seat
assignment snapshot for API-key/team traffic; it is never accepted from a request
header or body. The scalar is exposed on `UsageAttributionView`, app usage logs,
and backend request records, queryable by `organization_member_id`, and indexed
per `(tenant_id, organization_member_id, time)` for per-member statistics.
Async usage tasks persist it in their server-authored billing context. Historical
rows remain NULL rather than being guessed.

## Addendum 2026-12-31: Seat-based organization login routes exclusively through the tenant-unified pool

Superseding the 2026-12-29 organization-first fallback ordering: an open-api
request authenticated by an SDKWork `auth_token` with an `ORGANIZATION` login
scope and an admitted commercial membership team seat routes exclusively through
the verified tenant's unified (`organization_id = 0`) model configuration and
account group. Organization-owned account groups/accounts are reserved for `ok-`
organization API keys; they are never routing candidates, header overrides, or
user-rule targets for the auth-token organization-login profile. This is the
narrow exception declared in `API_SPEC.md` §10.4.2.3,
`API_KEY_SPEC.md` §4, and `specs/enterprise-subscription-invocation.md`.

The organization identity is not replaced: the verified organization remains
the authorization, seat-admission, billing, seat-credit, usage, and request-log
subject. A billable tenant-unified route whose upstream account participates in
Token Bank billing (`organization_id = 0`, `billing_enabled = true`) debits the
organization's Token Bank wallet and its team seat-credit lots; usage facts and
request traces record the organization (including its name snapshot) plus
membership subscription/seat evidence (`membership_subscription_id`,
`membership_seat_assignment_id`, `membership_seat_no`,
`membership_subscription_status`, `organization_member_id`) while recording the
routed tenant-unified account group as the route snapshot.

The two organization credential channels are intentionally distinct:

| Channel | Credential | Account pool | Token Bank / customer charge | Usage & request-trace record |
| --- | --- | --- | --- | --- |
| BirdCoder model provider / member login | Verified IAM `auth_token` (`api_key_id = 0`, `loginScope=ORGANIZATION`) | Verified tenant unified `organization_id = 0` | Charged to the organization Token Bank wallet and team seat-credit lots when the tenant account is billing-enabled | Organization ids + name, membership seat evidence, tenant account group/account snapshot |
| Organization-configured provider accounts | `ok-` API key (`ok-<supplier_id>-...` / `ok-0-...`, `api_key_id > 0`) | Organization-owned positive-scope account group/accounts | External organization-owned accounts are non-billing (`billing_enabled = false`): no hold/debit, no customer charge, no charge line | Complete organization usage and request trace: organization ids + name, membership seat evidence, API key identity, organization account group/account/supplier snapshot, `debit_points = 0`, `customer_charge_amount = 0` |

A non-`ok-` key claiming a positive organization scope fails scope validation
closed; `sk-`/`sp-` keys stay tenant-level. Both organization channels require an
active commercial membership team seat; a non-billing `ok-` route skips only the
usable-Credits gate, never the seat gate or usage/request-log recording.

## Addendum 2026-12-29: Enterprise subscription tenant-unified routing

An open-api request authenticated by an SDKWork `auth_token` with an
`ORGANIZATION` login scope may route through the verified tenant's unified
(`organization_id = 0`) model configuration / account group when the
organization has no usable organization-scoped route for the requested
capability or model. This is the narrow exception declared in
`API_SPEC.md` §10.4.2.3 and `specs/enterprise-subscription-invocation.md`.
(The 2026-12-31 addendum above supersedes the organization-first tier ordering;
the attribution and billing guarantees in this addendum remain in force.)

The routing fallback changes only the upstream account group used for dispatch.
The verified organization remains the authorization, seat admission, billing,
usage, and request-log subject: seat admission and team Credits/BYOK gates run
for the organization exactly as before, the organization Token Bank wallet is
debited, and `ai_metering_usage` / `ai_metering_request_trace` keep
`organization_id = authorization_organization_id = billing_organization_id =`
the verified organization while recording the routed tenant-unified account
group id/code as the route snapshot. API-key, OAuth, flexible-bearer,
internal-gateway, and `TENANT`-login traffic keep exact scope and never receive
this fallback.

The model-provider configuration app-api read (`/app/v3/api/ai/model_provider_config`)
follows the same profile for an ORGANIZATION login: the verified tenant's
unified providers are the base tier and organization-owned providers override
the same provider code.

Verification: `team_service_credit::tests` (17 passed) covers the server BYOK
classification with zero Credits and a valid seat, ordinary billable denial,
postpaid/credit-line denial, client spoof fields, missing-seat denial, personal
traffic, policy resolution failure, and no hold/debit settlement (including
async); `api::openai_runtime::tests` (4 passed) covers the same contract on the
OpenAI relay gate.

## Addendum 2026-12-30: Per-account billing participation and organization scope

Upstream accounts now carry an explicit, editable billing-participation flag
`ai_upstream_account.billing_enabled BOOLEAN NOT NULL DEFAULT TRUE` (migration
`0083_upstream_account_billing_enabled`, exported as `billingEnabled` on the
backend account DTO and editable in `sdkwork-enterprise-admin`). Effective
Token Bank billing requires both conditions: `organization_id = 0` and
`billing_enabled = true`. Only the tenant-global default pool
(`organization_id = 0`) debits Token Bank; organization-scoped accounts
(`organization_id > 0`) remain fully routable and their usage facts feed
organization-internal statistics only, with zero customer charge and zero
debit points. When a billing-enabled tenant-global account serves a request it
uses the existing prepay/postpay funding flow and may deduct the billing
subject's Token Bank balance; when billing is disabled or the account is
organization-scoped, the gateway creates no precharge/hold, no Token Bank
debit, no customer charge, and no charge line.

`billing_enabled` is separate from and orthogonal to `billing_mode`:
`billing_mode = prepay|postpay` decides when a participating account is
charged (hold before dispatch or settle after completion), while
`billing_enabled` decides whether a tenant-global account is billed at all.
Setting an account to postpay does not exempt it from Token Bank deductions,
and disabling billing does not change its prepay/postpay funding mode.

Every upstream account created through the admin API is organization-scoped:
the verified admin subject organization must be positive, an explicit
`organizationId` body field is accepted only as a matching assertion (never as
a cross-organization selector), the persisted `organization_id` is the
verified organization, and the account read model exposes `organizationId`
and immutable update validation. Organization-scoped accounts always resolve
to `billingEnabled = false`; an explicit `billingEnabled = true` write is
rejected so organization accounts cannot accidentally deduct Token Bank. A
`TENANT`-scope admin subject without an organization cannot create an account
through the backend API; default tenant-global bootstrap accounts retain
`organization_id = 0` and the database default `billing_enabled = true`
through the dedicated initialization path.

Runtime propagation and billing behavior:

- The routing catalog snapshot loads `organization_id` and `billing_enabled`
  with the route rows and exposes
  `UpstreamAccountRouteCatalog::account_billing_enabled(account_id)`, which is
  true only for `organization_id = 0` accounts whose flag is true (defaults to
  true for in-memory/legacy catalogs without the flag). Every planned candidate
  carries that effective flag; account resolution and dispatch failover
  reconcile the `account_billing_disabled` waiver with the candidate that
  actually serves the request, so a failover from a billing account to a
  non-billing account releases any hold, and a failover to a billing account
  restores billing.
- `BillingTransactionInterceptor`, `BillingSettlementInterceptor`, and
  `PricingSettlementInterceptor` all observe the waiver: no precharge/hold,
  no ledger entry, zero customer charge and zero `debit_points` on the usage
  facts. The usage rows remain durable zero-charge evidence, not silent drops.
- For organization traffic the membership seat is still required before the
  Credits gate. When every planned route candidate is non-billing, the usable
  Token Bank Credits gate is skipped because no balance can be consumed; a
  mixed plan race with at least one billing-enabled candidate keeps the
  Credits gate so a failover cannot spend unbilled credits.
- Asynchronous completion re-reads the account flag in
  `ReplayAsyncUsageSettler`: an organization task whose account is non-billing
  persists the `account_billing_disabled` waiver in its completion decision
  (alongside the existing BYOK waiver) and settles with zero debit; personal
  tasks use the same waiver without an organization decision row.
- The OpenAI relay path carries `billing_enabled` on each resolved upstream
  route. Relay handlers resolve the billing subject and seat before route
  selection, validate the Credits/BYOK gate after route selection when any
  route can still charge, and emit usage facts with `billing_waived = true`
  (zero customer charge and zero debit points) when the actual route account
  has `billing_enabled = false` or the subject has a BYOK exemption.
