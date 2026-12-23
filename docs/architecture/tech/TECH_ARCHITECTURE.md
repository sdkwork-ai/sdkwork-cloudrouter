# SDKWork Cloud Router Technical Architecture

Status: active  
Owner: SDKWork maintainers  
Application: sdkwork-cloudrouter  
Updated: 2026-09-27
Specs: `ARCHITECTURE_SPEC.md`, `ARCHITECTURE_DECISION_SPEC.md`, `API_SPEC.md`, `SDK_SPEC.md`, `DATABASE_SPEC.md`, `SECURITY_SPEC.md`, `DEPLOYMENT_SPEC.md`

## 1. Architecture Overview

Cloud Router separates HTTP surfaces, application use cases, routing policy,
provider transport, persistence, and generated SDKs. The core upstream domain
uses exactly three product aggregates: `UpstreamSupplier`, `UpstreamAccount`,
and `UpstreamAccountGroup`.

```mermaid
flowchart LR
    client["OpenAI-compatible clients"] --> ingress["Standalone or cloud ingress"]
    admin["PC admin via Backend SDK"] --> adminGateway["Admin gateway"]
    app["PC console via App SDK"] --> appRoutes["App API route crate"]
    adminGateway --> backendRoutes["Backend API route crate"]
    ingress --> edge["Cloud Router edge runtime"]
    appRoutes --> service["Router service ports and use cases"]
    backendRoutes --> service
    edge --> service
    service --> snapshot["Immutable routing snapshot"]
    service --> adapters["Provider adapter registry"]
    adapters --> suppliers["Official and relay suppliers"]
    service --> postgres["PostgreSQL authoritative server data"]
    service --> redis["Redis coordination and runtime state"]
```

The route planner sees domain values and ports, not Axum, SQLx, or provider SDK
types. Provider-specific behavior is selected by `adapter_code` and registered
behind adapter traits. New suppliers and adapters extend registries and
contracts without adding conditionals to the core selector.

## 2. Technology Choices

| Concern | Choice | Boundary |
| --- | --- | --- |
| Backend language | Rust | Domain, routing, adapters, gateways, workers |
| HTTP | Axum through SDKWork web-framework boundaries | Thin route composition and typed request context |
| Authoritative persistence | PostgreSQL through SQLx | All server systems of record and server tests |
| Client-local persistence | SQLite only in an explicitly declared client-local module | Never a router-service fallback or server schema mirror |
| Distributed coordination | Redis where the feature contract requires it | Circuit, idempotency, quota, sticky or cluster coordination |
| Frontend | React and Vite workspace packages | UI calls package-owned service boundaries |
| API contracts | Authored route/field contracts materialized to OpenAPI | Source of generated SDK families |
| SDKs | Cloud Router app/backend/open SDKs plus declared dependency SDKs such as `@sdkwork/payment-backend-sdk` | No raw business HTTP, manual auth headers, dependency API copies, or generated transport edits in consumers |
| Upstream transport | HTTPS provider adapters with bounded request/response behavior | Credentials are attached only after target validation |

PostgreSQL is the sole authoritative server engine in standalone, split-service,
container, and cloud deployments. Every server-runtime entry point calls
`require_postgres_server_database` and fails closed with
`Cloud Router server runtime requires PostgreSQL; SQLite is client-local only`
when the resolved engine is not PostgreSQL, so a `sqlite:` URL is rejected
before any pool is opened, migration is applied, or query is issued. SQLite is
allowed only for a separately owned client-local contract such as device-scoped
cache or offline state; none is implemented by the router-service SQL
infrastructure.

Server-side SQLite is fully removed from the authoritative data layer: the
workspace `sqlx`/`database-sqlx`/`database-id` definitions, `router-service`
features, the `models` and `appbase` assemblies, and `rusqlite` are gone from
server builds. SQLite-reachable components are optional, per-application
integrations that are **off by default**:

- The SQLite-backed Codex agent provider: `sdkwork-agent-server` and
  `sdkwork-agents-runtime-facade` expose a `codex-provider` feature.
- The federated `sdkwork-memory` module: its repository, native-SQL plugin,
  drive, and app-api assembly expose a `sqlite` feature that forwards to
  `sqlx/sqlite` + `sdkwork-database-sqlx/sqlite` (which owns the optional
  `libsqlite3-sys` dependency). Server assemblies that embed the Memory
  app-api plane never enable it — the embedded surface itself skips
  non-PostgreSQL engines (`memory_runtime.rs`), so a server/container build
  links no `codex-state`/`libsqlite3-sys` unless an application explicitly
  enables a feature. `sdkwork-api-memory-standalone-gateway` (the desktop /
  local surface) defaults `sqlite` on.

Neither integration owns tenant, billing, entitlement, audit, or other
system-of-record data (DATABASE_SPEC §7.2: `authoritative-server`
persistence is PostgreSQL only). Client-local SQLite (`sdkwork-agent-client`,
desktop crates, and the Memory standalone gateway) enables the features
explicitly for device-scoped state with its local thread history, logs,
goals, and memories.

## 3. System Boundaries And Modules

### API And Ingress

- `crates/sdkwork-routes-cloudrouter-app-api` composes authenticated product APIs.
- `crates/sdkwork-routes-cloudrouter-backend-api` composes management APIs.
- `services/sdkwork-cloudrouter-standalone-gateway` is the standalone listener.
- `services/sdkwork-cloudrouter-admin-gateway` is the management listener.
- `crates/sdkwork-cloudrouter-edge-runtime` assembles invocation/runtime behavior.
- `crates/sdkwork-api-cloudrouter-assembly` and
  `crates/sdkwork-api-cloudrouter-standalone-gateway` own standard API assembly
  and application ingress composition.

Route modules decode and validate HTTP input, resolve typed request context,
invoke ports/use cases, and map results to standard envelopes or RFC 9457
Problem Details. They do not own SQL or provider calls.

### Domain And Application

- `services/sdkwork-cloudrouter-router-service/src/domain` owns domain values and
  invariants.
- `application/upstream_route_selector.rs` owns candidate filtering and
  selection.
- `application/upstream_account_route_planner.rs` owns route-plan composition.
- `ports/upstream_account_route_catalog.rs` exposes immutable route candidates
  through `Arc<[UpstreamAccountRoute]>`.
- Invocation application modules coordinate entitlement, routing, dispatch,
  telemetry, and accounting ports.

The refreshable SQL catalog publishes `ArcSwap<SqlPricingCatalogSnapshot>`.
Each request borrows an immutable `Arc` snapshot; refresh performs a pointer
swap, and in-flight requests retain the old snapshot safely. The hot path does
not deep-clone every route or hold a lock across `.await`.

### Provider Adapters

- `sdkwork-cloudrouter-provider-adapter-contract` defines the adapter contract.
- `sdkwork-cloudrouter-provider-adapter-registry` resolves adapter implementations.
- `sdkwork-cloudrouter-provider-adapter-http` owns HTTP transport behavior.
- `crates/provider-adapters/*` and service adapters implement supplier-specific
  protocol translation.

The core domain depends on adapter ports. Adding an adapter does not create a
new supplier table, credential store, route DTO family, or frontend HTTP path.

### Composed Payment Administration

The `sdkwork-payment` repository owns the Payment backend OpenAPI authority,
the generated/composed `@sdkwork/payment-backend-sdk`, the
`@sdkwork/payment-pc-admin-provider` package, provider-account credentials,
methods, channels, route rules, payment runtime records, webhook events, and
reconciliation. Cloud Router consumes those public boundaries; it does not copy
Payment DTOs, generated transport, controllers, credential forms, or auth
headers.

The Cloud Router admin-payments package owns host composition and one
product-specific extension: provider inventory exposed through
`@sdkwork/cloudrouter-backend-sdk`. The current UI route for Payment channels is
`/admin/payments/channels`. `/admin/channel` is retired and is neither a route
nor an ownership authority.

### Persistence

`services/sdkwork-cloudrouter-router-service/src/infrastructure/sql/postgres`
contains remaining PostgreSQL adapters while capability-owned stores migrate to
`sdkwork-cloudrouter-<capability>-repository-sqlx` crates. The migration inventory
is `specs/database-store-migration.manifest.json`.

The database authority chain is:

1. `database/contract/schema.yaml` and module contracts.
2. `database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql`.
3. `generated/schema/postgres/schema.sql` and table registry artifacts.
4. PostgreSQL repository, transaction, migration, and drift verification.

There is no server SQLite baseline, generated server SQLite schema, or
router-service SQLite adapter directory.

### Chat Persistence

Cloud Router retains the PostgreSQL system of record for the ten Chat/runtime
tables. The authored fragment `docs/schema-registry/tables/ai-chat-runtime.yaml`
declares six transcript/context tables plus `ai_runtime_invocation`,
`ai_runtime_invocation_event`, `ai_runtime_artifact`, and
`ai_runtime_usage_link`. All ten are PostgreSQL-only server authorities and
bind numeric `tenant_id`, `organization_id`, and `user_id` scope.

The `/app/v3/api/chat/*` HTTP projection, its persistence port, and its
PostgreSQL adapter were removed by
[ADR-20261021](../decisions/ADR-20261021-remove-orphaned-chat-http-surface.md)
because the first-party Chat UI/service was deleted and the routes were never
authored into the frontend field contract, OpenAPI, or App SDK. The tables are
retained but have no writer, so a future Chat surface must add a new ADR, author
the operations, regenerate the App SDK, restore the store, and add dispatch
tests before any Chat capability is advertised. Agent state and memory state
remain outside the current ten-table implementation.

Routing request trace lists (`/app/v3/api/ai/routing/request_traces` and
`/app/v3/api/ai/gateway/traces`) use the same keyset discipline: opaque
base64url cursors carry `(started_at, id)`, the store applies the scoped
backward tuple predicate on the tenant/organization/user scan, pages are capped
at 200 with `LIMIT page_size + 1`, `pageInfo.mode` is always `cursor`, and no
`OFFSET` or `COUNT(*) OVER()` window appears in the trace list path
(`PAGINATION_SPEC.md` §6/§12 pre-launch zero-debt). The generated App SDK
exposes `cursor`/`pageSize` params and `pageInfo.nextCursor` for continuation.
Production-like `EXPLAIN (ANALYZE, BUFFERS)` evidence remains a release gate for
the target PostgreSQL data distribution.

Readiness checks the materialized table inventory, lifecycle installation
state, critical Chat columns and scoped indexes, database connectivity, and the
runtime ID lease. A failed contract parse, missing schema fact, database error,
or unhealthy ID lease reports not ready.

`ai_runtime_usage_link` links Chat records to runtime and usage facts but is not
the billing ledger. The reusable `pricing_*` module owns price books and rates;
the Cloud Router `cloudrouter_usage_measurement`,
`cloudrouter_rating_decision`, and `cloudrouter_charge_line` chain owns rated
charge facts. Runtime pricing enters through the reusable
`sdkwork-models-catalog-service::PriceService`: callers describe the event as a
`ResourceDefinition`, then consume `PriceResolution` and strategy-produced
`BillingStructure`. Invocation, route selection, legacy OpenAI usage, and Edge
provider-adapter accounting do not calculate amounts or unit conversion
locally. `cloudrouter_account_rate_card` is the sole runtime subject-to-plan
binding authority; account-group pricing columns are compatibility projections.
The admin pricing management surface (`/admin/pricing/*`: pricing plans, rate
cards, and pricing rules) operates these entities through the
`@sdkwork/cloudrouter-backend-sdk` `pricing` family with full audit logging,
so operators configure the billing engine without touching runtime code.
The physical pricing model is intentionally compact. The reusable official
price authority has exactly three tables: `pricing_import_run` (staging,
validation, activation, and lineage), `pricing_price_book` (immutable scoped
source/vendor/region/currency/price-side versions), and `pricing_rate` (the
complete product/operation/meter/resource rate aggregate). Product, operation,
meter, resource binding, conditions, tiers, formulas, and schedules are bounded
fields or closed JSON structures in `pricing_rate`; they are not auxiliary
pricing tables. Cloud Router policy and billing facts have exactly six tables:
`cloudrouter_pricing_plan`, `cloudrouter_account_rate_card`,
`cloudrouter_pricing_rule`, `cloudrouter_usage_measurement`,
`cloudrouter_rating_decision`, and `cloudrouter_charge_line`. Only the first
three are Admin configuration; the latter three are service-owned facts.

Rates support standard and weekly time-window variants. A schedule declares an
IANA time zone, ISO weekdays, wall-clock start/end times, same-day or
cross-midnight `endDayOffset`, and bounded include/exclude dates. Resolution
uses `occurred_at` against every effective interval, gives a matching time
window precedence over the standard fallback, and fails closed on equally
ranked overlapping candidates. Unknown, free, not-applicable, missing, or
ambiguous rates never produce a charge line.

`ai_metering_usage` remains a `legacy-compat` settlement input only during the
bounded shadow-write window defined by `MIG-2026-0002`, whose hard runtime cutoff
is 2026-10-31 23:59:59Z. Invocation events and runtime artifacts are persisted in the
scoped `ai_runtime_invocation_event` and `ai_runtime_artifact` tables with
transactional ordinal allocation and a scoped unique sequence index. Agent
state and memory state remain outside the current ten-table implementation.
Data ownership and future transfer requirements are recorded in
[ADR-20260730](../decisions/ADR-20260730-own-chat-runtime-postgres-authority.md);
the HTTP surface removal is recorded in
[ADR-20261021](../decisions/ADR-20261021-remove-orphaned-chat-http-surface.md).

Runtime invocations that miss their terminal event (a stream producer killed at
the hard shutdown deadline) are closed by the startup/periodic invocation
reaper: it selects `pending`/`running`/`streaming` rows older than the threshold
with no terminal event, appends one `runtime.failed` event with the next scoped
`event_no`, and marks the invocation failed with `error_code =
runtime_invocation_abandoned`. The sweep uses `FOR UPDATE SKIP LOCKED`, binds
each row's own tenant/organization/user triple, and is idempotent on replay. It
runs only when the runtime schema readiness probe passes.

### MCP Runtime Persistence

Cloud Router does **not** own an MCP runtime registry. The MCP surface — server
registry, configuration revisions, discovered tool schemas and execution policy,
and owner-scoped bindings — is owned by the sibling `sdkwork-mcp` repository,
which declares `ai_mcp_server`, `ai_mcp_tool` and its related tables in its own
baseline and serves the MCP API through its own assembly.

Cloud Router previously carried a duplicate local MCP runtime store over
`ai_mcp_server` / `ai_mcp_tool` / `ai_mcp_server_revision` / `ai_mcp_binding`.
That store was retired because `ai_mcp_server` and `ai_mcp_tool` collide on name
with the tables `sdkwork-mcp` owns: on a shared database where `sdkwork-mcp` had
already created them, Cloud Router's `CREATE TABLE IF NOT EXISTS` migrations
silently no-opped while still recording themselves as applied, leaving the live
shape owned by another repository. This mirrors the prompt surface, which is
owned by `sdkwork-prompts` for the same reason. Cloud Router keeps no local
store for either surface.

The `c_category` MCP *catalog* taxonomy (categoryType 40, seeded from
`data/categories/mcp/categories.json`) is a product-marketplace category seed
unrelated to the retired runtime registry and remains in Cloud Router.

## 4. Upstream Supplier Data Model

The canonical aggregate tables are:

| Table | Responsibility |
| --- | --- |
| `ai_upstream_supplier` | Supplier identity, type, adapter, protocol, and lifecycle |
| `ai_upstream_supplier_endpoint` | Supplier Base URLs, priority, weight, region, and timeout |
| `ai_upstream_supplier_auth_method` | Supported non-secret authentication method configuration |
| `ai_resource_binding` | Unified resource binding for supplier / account-group / account scopes |
| `ai_model_access_policy` | Unified model access rules (scope supplier/account_group + effect allow/deny) |
| `ai_upstream_account` | One billable account at one supplier |
| `ai_upstream_account_credential` | Versioned encrypted credential authority |
| `ai_upstream_account_group` | Routing, fallback, cost, sale, and capacity policy |
| `ai_upstream_account_group_member` | Account membership, priority, weight, and cost override |

Operational state is separated from configuration:

| Table | Responsibility |
| --- | --- |
| `ai_upstream_account_health_state` | Current account health and error/latency state |
| `ai_upstream_supplier_endpoint_health_state` | Current endpoint health and error/latency state |
| `ai_upstream_account_group_metric_snapshot` | Rebuildable group-level operational metrics |

`ai_resource` and `ai_resource_group` remain catalog authorities. A supplier
declares what it can serve; a group declares what it may route; an account
declares which resources it serves (optional); API-key/tenant entitlements
declare what the caller may use. Effective resources are the intersection of
those sets: `group ∩ supplier`, further intersected with the account scope when
the account has explicit bindings (accounts without bindings stay unrestricted).

The retired upstream aggregates are not valid production authorities:
`ai_provider`, `ai_site*`, `ai_channel*`, `ai_upstream_pool`,
`integration_provider_account`, and `integration_service_provider*`.

## 5. Invocation And Routing Lifecycle

1. Authenticate the request through the dual-channel bearer credential
   (`sk-`/`sp-` prefixed gateway API key, or product login auth token resolved
   through IAM). Auth-token authentication yields identity only; after the
   invocation is classified, the session resolves a default account group
   **for the request modality** (llm/image/video/audio/music) and falls back to
   a `mixed` default **inside the login's resolved scope**. A `TENANT` login
   resolves `organization_id = 0` and reads only tenant-level
   (`organization_id = 0`) groups; an `ORGANIZATION` login resolves its own
   positive id and may read only groups whose `organization_id` equals that id.
   The seeded organization-0 `default-group` is therefore a tenant-level pool,
   never a shared fallback for organization logins. API keys use their own
   default/bound groups, filtered by the same exact organization predicate;
   a key bound to a tenant-level or foreign-organization group cannot route for
   an organization login. If the scope has no usable group the gateway fails
   closed with `organization_account_group_unavailable` (organization scope)
   or `account_group_unavailable` (tenant scope) instead of borrowing another
   scope's pool.
   Auth-token identity resolution is short-TTL cached in Redis (default 10s,
   `SDKWORK_CLOUDROUTER_AUTH_TOKEN_CACHE_TTL_SECONDS`, `0` disables) keyed by a
   credential hash so repeat sessions skip the per-request IAM database
   round-trip; only successful resolutions are cached, Redis errors fail open
   to database resolution, and group/pricing resolution always re-runs against
   the in-memory catalog snapshot. Surfaces without Redis (desktop
   development) resolve per request.
2. Normalize the API operation, model/resource, capability, region, streaming,
   and idempotency/sticky identity.
3. Resolve ordered account groups from routing policy and API-key entitlement.
4. Load one immutable route snapshot and intersect supplier, group, and caller
   resources.
5. Reject candidates by tenant scope, lifecycle, effective interval, protocol,
   auth compatibility, credential status, quota, health, and circuit state.
6. Apply the account-group strategy to eligible members. Routing weight affects
   traffic distribution only; financial multipliers do not. Weighted and
   round-robin offsets come from per-process counters (seeded per replica so
   cold-start traffic does not pile onto the same first accounts in lockstep);
   they are deliberately not Redis-coordinated — the fleet aggregate converges
   statistically, while circuit state, idempotency, quota, and in-flight
   leases are the Redis-coordinated concerns. Fingerprint collisions degrade
   to shared fallback shards, which couples unrelated groups' offsets without
   affecting distribution correctness.
7. Rank compatible endpoints by preferred endpoint, priority, region, health,
   and weight, then resolve one active credential version.
8. Validate the egress target, reserve bounded capacity, and dispatch through
   the selected adapter. Retry only when policy and request idempotency allow it.
9. Record redacted routing decision, usage, health feedback, procurement cost,
   customer charge, audit, and settlement facts.

The detailed account-pool routing pipeline (policy scopes, rule matching,
in-group ordering, circuit breaker, model mapping) is documented in
[TECH-2026-05-10-group-account-pool-routing](TECH-2026-05-10-group-account-pool-routing.md).

No routing resource (account group, upstream account, credential, membership,
or quota) falls back across tenant/organization boundaries. `organization_id =
0` is the tenant-global bucket shared by every user of the verified tenant; an
organization login includes it only through an explicitly declared, allowlisted
fallback (`API_SPEC.md` §10.4.2: payment, storage, SMS, email, model pricing,
base data). Model-pricing reads in this service use that declared fallback for
tenant-global/platform pricing plans; group and account selection never does.
The organizations of the routing snapshot's group membership, account, and
group rows must be equal
(`member.organization_id = account.organization_id = group.organization_id`),
so an organization login's selected group can only contain that organization's
accounts. No credential may be used for another account, auth method, or
endpoint target. Candidate snapshots, errors, logs, and traces exclude raw
credential material.

Accounting payload capacity is enforced at each ownership boundary. Usage
commands reject a `pricing_snapshot` larger than 16 KiB before JSON parsing;
durable retry adapters reject an encoded envelope larger than 32 KiB before
decoding and retain only bounded byte-count/SHA-256 evidence for oversized
poison records. PostgreSQL settlement claims at most 200 rows and projects `{}`
instead of transferring an oversized historical snapshot, then marks that fact
`INVALID_PRICING_SNAPSHOT` in the same transaction. These deterministic limits
bound one settlement claim's pricing-snapshot text to 3.2 MiB before ordinary
row and allocator overhead. Queue-wide memory, storage, retention, and overload
budgets remain deployment/SRE gates and are not inferred from per-record limits.
The desktop-only in-memory adapter additionally rejects a 1025th queued entry;
all non-desktop deployments require Redis at startup and never fall back to an
in-memory or SQLite accounting queue.

Payment intent and refund facts are runtime-written through the payment
runtime store and materialized by the Cloud Router-owned
`payment-control-plane` database module (fresh installs receive the control
plane shape directly; shared payment tables self-heal against federated
baselines owned by `sdkwork-payment`). Refund creation is
atomically idempotent (`ON CONFLICT` on the
`(tenant_id, order_id, idempotency_key) WHERE deleted_at IS NULL` arbiter
backed by `ux_commerce_refund_idempotency` in the federated payment baseline)
and carries a cumulative refund-cap reservation in the same
transaction: the guard row-locks the intent, re-reads the active refund sum,
and rolls back the full refund write when `sum(active refunds) + this refund`
would exceed the intent amount — failed/canceled refunds release their
reservation by leaving the active-status sum. Payment intents are durably
inserted before the provider call and transition to `requires_action` or
`failed` through a recorded provider-dispatch outcome, so a provider error can
never leave an intent silently pending or a live provider order without a
local fact.

## 6. API, SDK, And Data Ownership

Management resources use plural REST paths beneath `/backend/v3/api/ai`,
including `/upstream_suppliers`, `/upstream_accounts`, and
`/upstream_account_groups`. HTTP query names use snake_case, including `page`
and `page_size`; generated TypeScript parameters use camelCase such as
`pageSize`. List payloads use bounded store-level pagination and standard page
metadata.

The contract chain is:

```text
docs/schema-registry/frontend-field-contracts.yaml
  -> generated/api/api-contract-manifest.json
  -> generated/openapi/cloudrouter-*-openapi.json
  -> generated @sdkwork/cloudrouter-*-sdk packages
  -> PC package service boundaries
```

Generated SDK output is never hand-edited. Management UI calls
`@sdkwork/cloudrouter-backend-sdk`; product UI calls
`@sdkwork/cloudrouter-app-sdk`; public gateway consumers use
`@sdkwork/cloudrouter-open-sdk`. Missing methods or incorrect DTOs are fixed at
the contract or implementation authority and regenerated.

Payment is an explicit dependency exception to the Cloud-only list above:
Payment-owned management operations use `@sdkwork/payment-backend-sdk` through
the injected `@sdkwork/payment-service` boundary. The provider-account UI and
controller come from `@sdkwork/payment-pc-admin-provider`. Only the
Cloud-specific provider inventory list uses the Cloud backend SDK. This
owner/dependency split is declared in both component specs and SDK manifests.

### Frontend Pagination Sessions

Interactive Payment tables request one bounded server page at a time. TypeScript
uses generated SDK fields `page` and `pageSize`; generated transport serializes
the HTTP query as `page` and `page_size`, and the UI renders server `pageInfo`.
No list-all helper or client-side array slicing implements pagination.

Payment controller lists use `createSdkWorkPagedListSession`. A monotonically
increasing request version prevents an older list response from replacing a
newer query result. Concurrent `loadMore` calls share one in-flight promise, so
one continuation page is fetched and appended once. Reset and explicit item
replacement invalidate outstanding responses. These are client consistency
semantics only; they do not replace store-level SQL/keyset pagination,
authorization, cancellation, or backend capacity limits required by
`PAGINATION_SPEC.md`.

### Admin Analytics Read Model

`GET /backend/v3/api/system/analytics/admin/overview` is owned by the backend
surface and consumed through
`system.analytics.admin.overview.retrieve(...)`. The route validates a strict
UTC window before entering the repository. Defaults and explicit maximums are
bounded by bucket type: hourly defaults to 24 hours and permits 30 hours;
daily defaults to 30 days and permits 31 days; weekly defaults to 84 days and
permits 210 days; monthly defaults to 366 days and permits 731 days; yearly
defaults to and permits 3653 days.

The PostgreSQL adapter runs every aggregate for one response inside a
`REPEATABLE READ` transaction over one materialised snapshot. The adapter first
materialises the request's tenant/organization-scoped `billable_usage` union
into a session temporary table (and the failed-trace request set alongside it),
then every aggregate reads that table instead of re-running the charge/legacy
union and its per-line request-trace lookup. The transaction cannot be declared
`READ ONLY` because PostgreSQL rejects `CREATE TEMP TABLE ... AS` there; only
session temporary tables are written. Trend SQL orders buckets descending to
select the latest 30 and then returns them ascending. Bucket formatting is UTC.
Ranking limits are validated as `3..=50` and applied in SQL using numeric
aggregate sort keys. The union of the three bounded user rankings contains at
most 150 user identifiers; per-user model distribution SQL uses that set with
`ANY($5::text[])` and retains five rows plus an `Others` aggregate per user.
These bounds prevent a tenant-wide distribution result from being accumulated
in process memory.

Repository arithmetic uses the fixed-scale `DecimalValue` contract and checked
integer operations. Counts and monetary/token decimals serialize as JSON
strings; percentage display values use integer half-up rounding. PostgreSQL
decode failures, negative aggregates, inconsistent failed-request counts, and
overflow fail the request instead of substituting zero. The PC service layer
rejects numeric JSON for these string fields and retains exact values until a
bounded chart projection is required.

## 7. Security, Privacy, And Observability

### Credentials

- Currently implemented upstream auth policies are `api_key`,
  `bearer_token`, and `custom`.
- OAuth is an extension point, not a declared working capability.
- Credential create/rotate inputs are write-only. List and detail responses
  expose masked metadata only. The admin account-edit surface may call the
  explicit audited reveal endpoint
  `GET /backend/v3/api/ai/upstream_accounts/{accountId}/credentials/{credentialId}/secret`
  to decrypt the current secret on demand; the response is never cached in a
  list and the audit row records only the reveal fact.
- Stored credential material uses AES-256-GCM with authenticated context,
  HKDF-derived keys, key identifiers, fingerprinting, and keyring-based
  rotation.
- Secret values are excluded from audit records, route explanations, provider
  errors, traces, and generated read DTOs.
- Payment provider-account and certificate inputs are also write-only. Cloud
  Router never rehydrates them into browser state; the Payment service encrypts
  replacements before PostgreSQL persistence. Read DTOs expose only presence,
  storage mode, masked metadata, and lifecycle state.

### Payment RBAC

The admin shell permission `cloudrouter.admin.access` controls visibility of the
`/admin/payments/**` host route. It does not grant Payment mutations. The
Payment IAM manifest and backend OpenAPI operation metadata own exact action
permissions, and the Cloud host passes the same effective permission scope into
the provider UI capability map:

| Action | Required permission |
| --- | --- |
| Create provider account | `commerce.payments.provider_accounts.create` |
| Update provider account | `commerce.payments.provider_accounts.update` |
| Test provider credentials | `commerce.payments.provider_accounts.test` |
| Rotate provider credentials | `commerce.payments.provider_accounts.credentials.rotate` |
| Create sub-merchant | `commerce.payments.sub_merchants.create` |
| Update sub-merchant | `commerce.payments.sub_merchants.update` |
| Delete sub-merchant | `commerce.payments.sub_merchants.delete` |

Frontend capability checks remove or disable unavailable actions, but the
Payment backend remains the authorization boundary. Production approval of the
effective role assignments and denial behavior requires security review and
negative authorization evidence.

### Egress And Runtime Safety

- Provider transport is HTTPS-only for production upstream dispatch.
- Targets are validated before credentials are attached; DNS/IP policy rejects
  forbidden local/private destinations according to the security boundary.
- The direct transport validates every DNS answer at connect time
  (`OutboundDnsResolver`). When an operator egress proxy is configured, the
  tunnelled CONNECT target is resolved by the proxy, so the dispatcher also
  pre-resolves and validates the target locally before CONNECT; the proxy must
  still enforce its own egress ACL because a tunnel re-resolves the name.
- Request and response bodies, retry batches, query pages, and worker batches
  require explicit bounds. Streaming paths must apply backpressure and terminal
  cleanup rather than buffering complete responses.
- Live outbound payment provider dispatch ships for Stripe and PayPal; Alipay
  and WeChat Pay adapters are fail-closed extension points that reject live
  assembly until their signers/clients are injected (see
  `application/payment_provider_runtime_assembler.rs`). Every provider
  dispatch runs through one shared bounded HTTP client: 10-second connect
  budget, 60-second total request deadline, and a hard 4 MiB response-body
  ceiling (`application/payment_provider_http.rs`).
- Database pools, timeouts, and transaction isolation are explicit. Financial
  and idempotent writes use PostgreSQL transaction and locking semantics.

### Runtime Identifiers

- Server and container processes bootstrap one shared `SnowflakeIdGenerator`
  through `sdkwork-database-id` after the PostgreSQL lifecycle is ready and
  before seed or runtime writes.
- `sdkwork_node_registry` allocates node IDs with expiring heartbeats, random
  ownership tokens, monotonic lease versions, and database-time comparisons.
  Active leases are never reclaimed from matching human-readable identity.
- Lease ownership loss or expiry fences the generator. Runtime writes fail
  closed, readiness reports unavailable, and a bounded-backoff worker obtains
  and atomically installs a new process lease.
- Prometheus exports `cloudrouter_runtime_id_generator_ready` and
  `cloudrouter_runtime_id_failures_total{operation,reason}`. Failure labels are
  fixed operational codes for bootstrap, recovery, state, lease, clock,
  sequence, contention, and capacity conditions; raw error text and process
  identity never enter metric labels.
- Kubernetes injects Pod name and UID for diagnostics. Static
  `SDKWORK_CLOUDROUTER_SNOWFLAKE_NODE_ID` values are rejected outside single-process
  desktop development and are never a cluster identity authority.
- The runtime allocation path is DML-only on hardened deployments: the
  allocator probes `to_regclass` before any DDL, so a least-privilege runtime
  role never needs schema `CREATE`. The `sdkwork_node_registry` table is
  provisioned by the release lifecycle through migration `0039` (and is
  declared in the schema registry under `ops-runtime`), which resolves the
  least-privilege conflict previously blocking production approval.

### Observability

Structured logs and traces use request/trace identity and bounded labels.
Routing decisions record candidate counts and rejection reasons without
credentials or unbounded provider payloads. Health writers update the dedicated
account and endpoint health-state tables. Usage, audit, and ledger facts are
durable authorities; dashboards and metric snapshots are rebuildable read
models.

Every served process uses the shared `sdkwork-web-framework`
`HttpMetricsRegistry`. App/backend framework requests record route templates,
operation IDs, surface, method, numeric status, and handler latency; open and
internal routes that do not enter the framework pipeline are recorded by the
Cloud HTTP router layer. The registry has an exact 4096 request-series ceiling,
64 fixed contention shards, a 2048-byte label-key bound, and an independent
128-stage ceiling. Request and pipeline durations use the documented
`0.005` through `30` second Prometheus histogram buckets. Saturation increments
`sdkwork_http_metric_series_dropped_total` without growing memory or rejecting
business traffic.

Invocation metrics normalize configurable supplier codes into a fixed provider
family dictionary (`openai`, `anthropic`, `google`, selected cloud/provider
families, `local`, `other`, and `unknown`); custom tenant supplier names never
become Prometheus labels. Usage settlement exports fixed-outcome run, item,
duration, and error metrics. Circuit breakers export only fixed backend,
state-transition, rejection-reason, coordination-operation, and fallback-mode
labels. Redis coordination errors are observable (fixed-label metrics plus the
degradation gauge). Distributed circuit semantics are deliberately split:
an *unrecognized state value* returned by the coordination store rejects the
permit (fail closed on data corruption), while a *transient store outage*
(`CoordinationUnavailable`) falls back to the per-node circuit map — an
account unseen there starts `Closed`, outcomes are recorded locally, and the
fallback is exported via the fixed coordination-operation/fallback-mode
labels so the degradation is alertable rather than silent. A statically
invalid coordination configuration with `fail_open=false` (the default)
rejects all candidates: a configuration typo must not silently unprotect
every upstream. The
`cloudrouter_rate_limit_redis_degraded` gauge is alerted on
(`CloudRouterRateLimitRedisDegraded`) and its fallback divisor is pinned to
the deployment replica count via
`SDKWORK_CLOUDROUTER_PROVIDER_RATE_LIMIT_ESTIMATED_INSTANCE_COUNT` in the
shipped manifests. Redis deployed from the checked-in manifests runs
`maxmemory-policy noeviction` because it holds quota counters, idempotency
keys, circuit state, and accounting retry facts that must never be evicted.

`GET /metrics` combines the canonical framework exposition with native
readiness, tenant-isolation, runtime-ID, and invocation metrics registered in
the process. There is no independent metrics listener or in-process SLO sample
collector. Availability, throughput, and latency percentiles are derived in
PromQL from `sdkwork_http_requests_labeled_total` and
`sdkwork_http_request_duration_seconds_bucket`. Kubernetes pods declare scrape
annotations for their actual listener ports; the checked-in dashboard and
alerts use only runtime-exposed or Kubernetes/cAdvisor metrics and bounded
deployment labels. Operational response is documented in
[the observability alert runbook](../../runbooks/observability-alert-response.md).

The checked-in 1-second p95 and 2-second p99 control-plane alerts are incident
guardrails, not accepted customer SLA values. Final latency, throughput, and
memory ceilings remain blocked on the reproducible release-candidate load and
soak evidence required by the PRD.

## 8. Deployment And Runtime Topology

| Profile | Server database | Coordination | Shape |
| --- | --- | --- | --- |
| `standalone` development | PostgreSQL | Redis required when app-runtime streaming or durable accounting retries are enabled | Unified local process or standard standalone gateway |
| `standalone` production | PostgreSQL | External Redis where enabled features require it; app-runtime streaming fails closed without it | Unified or split application services |
| `cloud` | Managed/operated PostgreSQL | Managed/operated Redis | Split services behind dedicated ingress |
| Explicit client-local feature | Separate SQLite client-local contract | No server authority | Device/profile scoped only |

Readiness verifies database connectivity, required schema, and the runtime ID
lease before serving traffic. Production and commercial claims additionally require clean-install,
upgrade, backup/restore, failover, multi-replica, load, soak, memory, and fault
injection evidence from the release candidate.

## 9. Architecture Decision Index

- [ADR-20261121: WeChat channel dual mode](../decisions/ADR-20261121-wechat-channel-dual-mode.md)
- [ADR-20260815: Composable pricing and billing](../decisions/ADR-20260815-composable-pricing-and-billing.md)
- [ADR-20260728: Standardize upstream supplier routing](../decisions/ADR-20260728-standardize-upstream-supplier-routing.md)
- [ADR-20260730: Own Chat runtime PostgreSQL authority](../decisions/ADR-20260730-own-chat-runtime-postgres-authority.md) (superseded for the HTTP projection)
- [ADR-20261021: Remove orphaned Chat HTTP surface](../decisions/ADR-20261021-remove-orphaned-chat-http-surface.md)
- [ADR-20260720: Dedicated cloud ingress](../decisions/ADR-20260720-dedicated-cloud-ingress.md)
- [ADR-20260710: Commercial gateway safety boundaries](../decisions/ADR-20260710-commercial-gateway-safety-boundaries.md)

Older documents that describe provider/site/channel or dual server database
models are superseded and must not be used as current architecture authority.

## 10. Canon Shard Index

Technical architecture shards live beside this entry as `TECH-<kebab-topic>.md`.
Each remains the detail authority for its topic; this index is the discoverability contract.

| Shard | Title |
| --- | --- |
| [TECH-02-architecturedesign.md](TECH-02-architecturedesign.md) | sdkwork-cloudrouter 技术架构设计 |
| [TECH-03-tech-stack.md](TECH-03-tech-stack.md) | sdkwork-cloudrouter 技术选型 |
| [TECH-04-modulesplanning.md](TECH-04-modulesplanning.md) | sdkwork-cloudrouter 模块规划 |
| [TECH-05-design.md](TECH-05-design.md) | Cloud Router Database Design |
| [TECH-06-api-gateway-standarddesign.md](TECH-06-api-gateway-standarddesign.md) | TECH-06-api-gateway-standarddesign |
| [TECH-07-performancedesign.md](TECH-07-performancedesign.md) | TECH-07-performancedesign |
| [TECH-08-securitydesign.md](TECH-08-securitydesign.md) | TECH-08-securitydesign |
| [TECH-09-deploymentarchitecturedesign.md](TECH-09-deploymentarchitecturedesign.md) | sdkwork-cloudrouter 部署架构设计 |
| [TECH-10-api-architecture.md](TECH-10-api-architecture.md) | TECH-10-api-architecture |
| [TECH-11-design.md](TECH-11-design.md) | Cloud Router Data Contracts |
| [TECH-12-featuresmodules.md](TECH-12-featuresmodules.md) | Superseded Frontend And Database Mapping |
| [TECH-13-schemaregistry-design.md](TECH-13-schemaregistry-design.md) | Superseded Schema Registry Design |
| [TECH-15-new-api-sub2api-cloudrouter-design.md](TECH-15-new-api-sub2api-cloudrouter-design.md) | Cloud Router Sub2API Pricing and Billing Design |
| [TECH-16-design.md](TECH-16-design.md) | Superseded Frontend Contract Review |
| [TECH-20-schema-guardian-quality-gate.md](TECH-20-schema-guardian-quality-gate.md) | TECH-20-schema-guardian-quality-gate |
| [TECH-2026-05-06-model-catalog-pricing-standard-design.md](TECH-2026-05-06-model-catalog-pricing-standard-design.md) | TECH-2026-05-06-model-catalog-pricing-standard-design |
| [TECH-2026-05-06-model-catalog-pricing-standard.md](TECH-2026-05-06-model-catalog-pricing-standard.md) | TECH-2026-05-06-model-catalog-pricing-standard |
| [TECH-2026-05-07-sdkwork-models-install-flow.md](TECH-2026-05-07-sdkwork-models-install-flow.md) | sdkwork-models Install Flow Implementation Plan |
| [TECH-2026-05-09-sdkwork-app-system.md](TECH-2026-05-09-sdkwork-app-system.md) | SDKWork App System Implementation Plan |
| [TECH-2026-05-10-group-account-pool-routing.md](TECH-2026-05-10-group-account-pool-routing.md) | Group Account Pool Routing Architecture |
| [TECH-2026-05-12-forum-default-tutorial-seed.md](TECH-2026-05-12-forum-default-tutorial-seed.md) | Forum Default Tutorial Seed Implementation Plan |
| [TECH-2026-05-13-generation-cloud-router-capture-billing.md](TECH-2026-05-13-generation-cloud-router-capture-billing.md) | TECH-2026-05-13-generation-cloud-router-capture-billing |
| [TECH-2026-05-13-generation-standard-appbase-plan.md](TECH-2026-05-13-generation-standard-appbase-plan.md) | TECH-2026-05-13-generation-standard-appbase-plan |
| [TECH-2026-05-14-saas-verification-code-delivery.md](TECH-2026-05-14-saas-verification-code-delivery.md) | SaaS Verification Code Delivery Implementation Plan |
| [TECH-2026-05-15-v0-1-0.md](TECH-2026-05-15-v0-1-0.md) | TECH-2026-05-15-v0-1-0 |
| [TECH-2026-05-16-v0-2-0.md](TECH-2026-05-16-v0-2-0.md) | SdkWork Cloud Router v0.2.0 |
| [TECH-2026-05-17-agent-platform-design.md](TECH-2026-05-17-agent-platform-design.md) | TECH-2026-05-17-agent-platform-design |
| [TECH-2026-05-17-agent-platform.md](TECH-2026-05-17-agent-platform.md) | Agent Platform Implementation Plan |
| [TECH-2026-05-17-v0-3-0.md](TECH-2026-05-17-v0-3-0.md) | TECH-2026-05-17-v0-3-0 |
| [TECH-2026-05-18-chat-conversation-agent-memory-design.md](TECH-2026-05-18-chat-conversation-agent-memory-design.md) | First-Party Chat Persistence Design |
| [TECH-2026-05-18-chat-conversation-agent-memory.md](TECH-2026-05-18-chat-conversation-agent-memory.md) | Chat Persistence Implementation Status |
| [TECH-2026-05-20-appbase-commerce-account-wallet-ledger.md](TECH-2026-05-20-appbase-commerce-account-wallet-ledger.md) | Appbase Commerce Account / Wallet / Ledger (Archive) |
| [TECH-2026-05-20-appbase-commerce-platform-design.md](TECH-2026-05-20-appbase-commerce-platform-design.md) | Appbase Commerce Platform Design |
| [TECH-2026-05-21-appbase-commerce-standard-design.md](TECH-2026-05-21-appbase-commerce-standard-design.md) | Appbase Commerce Standard Design (Archive) |
| [TECH-2026-05-21-appbase-commerce-standard-phase1.md](TECH-2026-05-21-appbase-commerce-standard-phase1.md) | Appbase Commerce Standard Phase 1 (Archive) |
| [TECH-2026-05-22-admin-product-center-design.md](TECH-2026-05-22-admin-product-center-design.md) | Admin Product Center Design (Archive) |
| [TECH-2026-05-22-admin-product-center.md](TECH-2026-05-22-admin-product-center.md) | Admin Product Center Implementation Plan (Archive) |
| [TECH-2026-05-22-provider-adapter-invocation-design.md](TECH-2026-05-22-provider-adapter-invocation-design.md) | TECH-2026-05-22-provider-adapter-invocation-design |
| [TECH-2026-05-22-provider-adapter-invocation.md](TECH-2026-05-22-provider-adapter-invocation.md) | TECH-2026-05-22-provider-adapter-invocation |
| [TECH-2026-05-23-admin-membership-center-completeness-design.md](TECH-2026-05-23-admin-membership-center-completeness-design.md) | TECH-2026-05-23-admin-membership-center-completeness-design |
| [TECH-2026-05-23-admin-membership-center-completeness.md](TECH-2026-05-23-admin-membership-center-completeness.md) | TECH-2026-05-23-admin-membership-center-completeness |
| [TECH-2026-05-23-appbase-promotion-membership-entitlement-core.md](TECH-2026-05-23-appbase-promotion-membership-entitlement-core.md) | TECH-2026-05-23-appbase-promotion-membership-entitlement-core |
| [TECH-2026-05-23-appbase-promotion-membership-entitlement-design.md](TECH-2026-05-23-appbase-promotion-membership-entitlement-design.md) | TECH-2026-05-23-appbase-promotion-membership-entitlement-design |
| [TECH-2026-05-23-payment-center-default-initialization-design.md](TECH-2026-05-23-payment-center-default-initialization-design.md) | TECH-2026-05-23-payment-center-default-initialization-design |
| [TECH-2026-05-23-payment-center-default-initialization.md](TECH-2026-05-23-payment-center-default-initialization.md) | Payment Center Default Initialization Implementation Plan |
| [TECH-2026-05-23-recharge-package-ratio-design.md](TECH-2026-05-23-recharge-package-ratio-design.md) | TECH-2026-05-23-recharge-package-ratio-design |
| [TECH-2026-05-23-sdkwork-file-platform-design.md](TECH-2026-05-23-sdkwork-file-platform-design.md) | TECH-2026-05-23-sdkwork-file-platform-design |
| [TECH-2026-05-23-sdkwork-file-platform-foundation.md](TECH-2026-05-23-sdkwork-file-platform-foundation.md) | TECH-2026-05-23-sdkwork-file-platform-foundation |
| [TECH-2026-05-23-test-efficiency-optimization.md](TECH-2026-05-23-test-efficiency-optimization.md) | Test Efficiency Optimization Implementation Plan |
| [TECH-2026-05-25-channel-group-channel-association.md](TECH-2026-05-25-channel-group-channel-association.md) | Channel Group Channel Association Implementation Plan |
| [TECH-2026-05-26-admin-marketing-promotion-standard-design.md](TECH-2026-05-26-admin-marketing-promotion-standard-design.md) | TECH-2026-05-26-admin-marketing-promotion-standard-design |
| [TECH-2026-05-26-admin-prompts-mcp-vertical.md](TECH-2026-05-26-admin-prompts-mcp-vertical.md) | Admin Prompts And MCP Vertical Implementation Plan |
| [TECH-2026-05-29-ai-routing-sticky-cache.md](TECH-2026-05-29-ai-routing-sticky-cache.md) | AI Routing Sticky Cache Implementation Plan |
| [TECH-2026-05-29-all-in-one-runtime.md](TECH-2026-05-29-all-in-one-runtime.md) | All-In-One Runtime Implementation Plan |
| [TECH-2026-05-29-api-reference-aggregate-groups.md](TECH-2026-05-29-api-reference-aggregate-groups.md) | API Reference Aggregate Groups Implementation Plan |
| [TECH-2026-05-29-rust-test-performance-report.md](TECH-2026-05-29-rust-test-performance-report.md) | Rust Test Performance Report |
| [TECH-2026-05-30-recharge-multi-currency-standardization.md](TECH-2026-05-30-recharge-multi-currency-standardization.md) | Recharge Multi-Currency Standardization Implementation Plan |
| [TECH-2026-06-01-admin-category-initialization-standard.md](TECH-2026-06-01-admin-category-initialization-standard.md) | Admin Category Initialization Standard Implementation Plan (Archive) |
| [TECH-2026-06-02-admin-model-mapping-design.md](TECH-2026-06-02-admin-model-mapping-design.md) | Admin Model Mapping Design |
| [TECH-2026-06-02-admin-model-mapping.md](TECH-2026-06-02-admin-model-mapping.md) | TECH-2026-06-02-admin-model-mapping |
| [TECH-2026-06-05-api-router-invocation-pipeline-redesign.md](TECH-2026-06-05-api-router-invocation-pipeline-redesign.md) | API Router Invocation Pipeline Redesign |
| [TECH-2026-06-05-api-router-invocation-pipeline-rewrite.md](TECH-2026-06-05-api-router-invocation-pipeline-rewrite.md) | API Router Invocation Pipeline Rewrite Implementation Plan |
| [TECH-2026-06-09-api-relay-provider-platform-design.md](TECH-2026-06-09-api-relay-provider-platform-design.md) | TECH-2026-06-09-api-relay-provider-platform-design |
| [TECH-2026-06-09-appbase-oauth-system-design.md](TECH-2026-06-09-appbase-oauth-system-design.md) | TECH-2026-06-09-appbase-oauth-system-design |
| [TECH-2026-06-09-appbase-oauth-system.md](TECH-2026-06-09-appbase-oauth-system.md) | TECH-2026-06-09-appbase-oauth-system |
| [TECH-2026-06-10-admin-product-center-commercial-design.md](TECH-2026-06-10-admin-product-center-commercial-design.md) | TECH-2026-06-10-admin-product-center-commercial-design |
| [TECH-2026-06-10-admin-product-center-commercial.md](TECH-2026-06-10-admin-product-center-commercial.md) | TECH-2026-06-10-admin-product-center-commercial |
| [TECH-2026-06-13-single-port-dev-topology-design.md](TECH-2026-06-13-single-port-dev-topology-design.md) | TECH-2026-06-13-single-port-dev-topology-design |
| [TECH-2026-06-13-single-port-dev-topology.md](TECH-2026-06-13-single-port-dev-topology.md) | TECH-2026-06-13-single-port-dev-topology |
| [TECH-2026-06-20-router-minimal-domain-migration-design.md](TECH-2026-06-20-router-minimal-domain-migration-design.md) | Superseded Minimal-Domain Migration Proposal |
| [TECH-2026-06-21-generation-field-mapping-ai-to-generation.md](TECH-2026-06-21-generation-field-mapping-ai-to-generation.md) | Generation Field Mapping: `ai_generation_*` → `generation_*` |
| [TECH-2026-06-21-kernel-field-mapping-ai-to-agent.md](TECH-2026-06-21-kernel-field-mapping-ai-to-agent.md) | Superseded Kernel Chat Mapping Proposal |
| [TECH-2026-06-21-memory-field-mapping-ai-to-mem.md](TECH-2026-06-21-memory-field-mapping-ai-to-mem.md) | TECH-2026-06-21-memory-field-mapping-ai-to-mem |
| [TECH-2026-09-05-ai-routing-account-authorization.md](TECH-2026-09-05-ai-routing-account-authorization.md) | CloudRouter AI 路由与账号授权逻辑全景 |
| [TECH-2026-11-15-model-catalog-sync-api.md](TECH-2026-11-15-model-catalog-sync-api.md) | Model Catalog Sync API And Local Copy-On-Write Standard |
| [TECH-21-schema-compiler-postgres-ddl.md](TECH-21-schema-compiler-postgres-ddl.md) | TECH-21-schema-compiler-postgres-ddl |
| [TECH-22-domain-type-generator.md](TECH-22-domain-type-generator.md) | TECH-22-domain-type-generator |
| [TECH-23-schema-manifest.md](TECH-23-schema-manifest.md) | TECH-23-schema-manifest |
| [TECH-24-openapi-schema-components.md](TECH-24-openapi-schema-components.md) | TECH-24-openapi-schema-components |
| [TECH-25-frontend-contract-guardian.md](TECH-25-frontend-contract-guardian.md) | TECH-25-frontend-contract-guardian |
| [TECH-27-rust-runtime-and-sdk-integration-standard.md](TECH-27-rust-runtime-and-sdk-integration-standard.md) | Cloud Router Rust Runtime And SDK Integration |
| [TECH-28-architecture-standard-guardian.md](TECH-28-architecture-standard-guardian.md) | sdkwork-cloudrouter Architecture Standard Guardian |
| [TECH-29-rust-backend-module-standard.md](TECH-29-rust-backend-module-standard.md) | Cloud Router Rust Backend Module Standard |
| [TECH-30-flyway-schema-contract-audit.md](TECH-30-flyway-schema-contract-audit.md) | TECH-30-flyway-schema-contract-audit |
| [TECH-30-platform-data-model-v4.md](TECH-30-platform-data-model-v4.md) | TECH-30-platform-data-model-v4 |
| [TECH-31-cloudrouter-openapi-generator.md](TECH-31-cloudrouter-openapi-generator.md) | TECH-31-cloudrouter-openapi-generator |
| [TECH-31-product-composition-model.md](TECH-31-product-composition-model.md) | TECH-31-product-composition-model |
| [TECH-32-sdkwork-models-standard.md](TECH-32-sdkwork-models-standard.md) | TECH-32-sdkwork-models-standard |
| [TECH-33-sdkwork-models-install-flow.md](TECH-33-sdkwork-models-install-flow.md) | sdkwork-models Install Flow |
| [TECH-34-login-qrcode-system.md](TECH-34-login-qrcode-system.md) | TECH-34-login-qrcode-system |
| [TECH-35-high-volume-ledger-evolution.md](TECH-35-high-volume-ledger-evolution.md) | High-Volume Ledger And Trace Evolution |
| [TECH-app-factory-blockers.md](TECH-app-factory-blockers.md) | App factory blockers |
| [TECH-app-factory-readiness.md](TECH-app-factory-readiness.md) | App factory readiness |
| [TECH-changelog.md](TECH-changelog.md) | Changelog |
| [TECH-deployment-modes-2.md](TECH-deployment-modes-2.md) | TECH-deployment-modes-2 |
| [TECH-deployment-modes.md](TECH-deployment-modes.md) | TECH-deployment-modes |
| [TECH-initialization-2.md](TECH-initialization-2.md) | password = "change-me" |
| [TECH-initialization.md](TECH-initialization.md) | password = "change-me" |
| [TECH-postgresql-database-configuration.md](TECH-postgresql-database-configuration.md) | TECH-postgresql-database-configuration |
| [TECH-postgresql-development.md](TECH-postgresql-development.md) | TECH-postgresql-development |
| [TECH-postgresql-production.md](TECH-postgresql-production.md) | TECH-postgresql-production |
| [TECH-provider-adapter-architecture.md](TECH-provider-adapter-architecture.md) | TECH-provider-adapter-architecture |
| [TECH-release-install-2.md](TECH-release-install-2.md) | password = "change-me" |
| [TECH-release-install.md](TECH-release-install.md) | password = "change-me" |
| [TECH-source-install-2.md](TECH-source-install-2.md) | TECH-source-install-2 |
| [TECH-source-install.md](TECH-source-install.md) | TECH-source-install |
| [TECH-standard-alignment-audit.md](TECH-standard-alignment-audit.md) | Historical Standard Alignment Audit |
| [TECH-table-catalog.md](TECH-table-catalog.md) | Superseded Table Catalog |
| [TECH-topology-standard.md](TECH-topology-standard.md) | TECH-topology-standard |
| [TECH-usage-2.md](TECH-usage-2.md) | Superseded Chinese Usage Copy |
| [TECH-usage.md](TECH-usage.md) | Superseded English Usage Copy |
| [TECH-verification-code-delivery.md](TECH-verification-code-delivery.md) | TECH-verification-code-delivery |
| [TECH-version.md](TECH-version.md) | TECH-version |

| [TECH-2026-11-14-payment-records-query-capability.md](TECH-2026-11-14-payment-records-query-capability.md) | Payment Records Query Capability |
| [TECH-2026-11-18-admin-enterprise-center.md](TECH-2026-11-18-admin-enterprise-center.md) | Admin Enterprise Center (sdkwork-company composition) |
| [TECH-2026-11-18-admin-product-center-reinstatement.md](TECH-2026-11-18-admin-product-center-reinstatement.md) | Admin Product Center Reinstatement |
| [TECH-2026-11-21-wechat-channel-dual-mode-design.md](TECH-2026-11-21-wechat-channel-dual-mode-design.md) | WeChat channel dual mode design |
| [TECH-2026-11-28-ai-capability-collections.md](TECH-2026-11-28-ai-capability-collections.md) | AI capability collections (合集) admin plane |

## 11. Verification

The narrowest changed-surface checks run first. Cross-boundary changes also
run:

```text
cargo fmt --all -- --check
cargo check -p sdkwork-routes-cloudrouter-app-api
cargo check -p sdkwork-routes-cloudrouter-backend-api
cargo check -p sdkwork-cloudrouter-edge-runtime
python -B -m tools.rust_backend_architecture_guardian
python -B -m tools.schema_quality_gate
python -B -m tools.cloudrouter_sdk_guardian
python -B -m tools.sdkwork_standard_alignment_guardian --strict
node ../sdkwork-specs/tools/check-component-port-bindings.mjs --root .
node ../sdkwork-specs/tools/check-permission-composition.mjs --root .
node ../sdkwork-specs/tools/check-pagination.mjs --workspace .
```

Passing static checks is necessary but not sufficient for launch. The active
commercial-readiness requirement owns production evidence and approval.

## 8. Architecture Decision Index

- [TECH-17-model-request-alias-compatibility.md](TECH-17-model-request-alias-compatibility.md)
