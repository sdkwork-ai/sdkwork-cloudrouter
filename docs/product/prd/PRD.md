# SDKWork Cloud Router PRD

Status: active  
Owner: SDKWork maintainers  
Application: sdkwork-cloudrouter  
Updated: 2026-07-31
Specs: `REQUIREMENTS_SPEC.md`, `DOCUMENTATION_SPEC.md`

## 1. Background And Problem

AI applications must integrate suppliers with different protocols, Base URLs,
credentials, resource catalogs, quotas, reliability, and billing rules. Direct
integration spreads those differences across every application and makes
failover, tenant isolation, settlement, audit, and cost reconciliation hard to
operate consistently.

Cloud Router is a pre-launch, multi-tenant AI gateway. It provides a stable
OpenAI-compatible invocation surface, standardized upstream supplier control
plane, account-group routing, usage accounting, and generated management SDKs.
This document defines intended product behavior; it is not production-release
evidence.

## 2. Target Users

| Persona | Primary need |
| --- | --- |
| Application developer | One stable API and API key across supported AI resources |
| Platform operator | Supplier onboarding, account lifecycle, routing, failover, audit, and observability |
| Finance and procurement | Traceable supplier cost, customer charge, settlement, and reconciliation |
| Security engineer | Tenant isolation, write-only credentials, controlled egress, and auditable operations |
| SRE | Bounded traffic, health-aware routing, graceful degradation, and recoverable PostgreSQL operations |

## 3. Goals And Non-Goals

### Goals

- Present one consistent invocation surface while preserving provider-specific
  behavior behind adapters.
- Model upstream control-plane concepts unambiguously as supplier, account, and
  account group.
- Route deterministically from a captured, immutable candidate snapshot.
- Keep resource authorization, routing weight, procurement cost, and sale price
  as separate dimensions.
- Protect credentials from database, API, SDK, UI, logs, traces, and error-body
  disclosure.
- Use PostgreSQL as the only authoritative server database and support
  high-concurrency transaction semantics explicitly.
- Scale server replicas horizontally without runtime ID collisions. Every
  process uses a database-leased, fenced Snowflake node and stops issuing IDs
  or reporting ready when lease ownership cannot be proven.
- Generate app, backend, and open SDK families from reviewed API authorities.
- Compose Payment as a dependency-owned commercial capability instead of
  copying its provider-account, channel, intent, webhook, reconciliation, or
  credential lifecycle into Cloud Router. Cloud Router may add only
  product-owned inventory and presentation extensions through declared SDK
  boundaries.
- Produce usage, routing-decision, health, audit, and settlement facts required
  for commercial reconciliation.
- Bound every persisted pricing snapshot to 16 KiB, every durable accounting
  retry envelope to 32 KiB, and every settlement claim to 200 facts so finance
  recovery cannot create an unbounded in-process payload.
- Give operators a bounded, tenant-scoped analytics overview without losing
  integer or financial precision in API, SDK, or UI boundaries.
- Retain the ten-table Chat/runtime persistence contract with strict user
  isolation and concurrent-write correctness while the Chat HTTP surface is
  deferred.

### Non-Goals

- A server-side SQLite fallback or a PostgreSQL schema mirror in SQLite.
- Supplier-specific columns or conditionals in the core routing domain.
- A second provider-account or service-provider aggregate alongside the
  upstream domain.
- Shipping a Chat HTTP, contract, or SDK surface in this release; the orphaned
  `/app/v3/api/chat/*` projection was removed and requires a new decision to
  restore.
- Advertising OAuth support before authorization, refresh, revocation,
  encrypted persistence, audit, and failure recovery are implemented end to
  end.
- Claiming commercial production readiness from static checks or unit tests
  alone.

## 4. Scope

### Invocation Plane

- OpenAI-compatible inference entrypoints under `/v1`.
- Dual-channel bearer authentication: `sk-`/`sp-` prefixed gateway API keys or
  product login auth tokens. The credential only establishes identity
  (user/tenant/organization); API keys carry their bound account group, while
  auth-token sessions resolve the tenant's default account group **for the
  request modality** (llm/image/video/audio/music), falling back to the
  deployment-wide `mixed` default — enabling API-key-free product chat with
  per-modality account pools.
- Tenant and organization resolution, entitlement checks, request
  normalization, route planning, adapter dispatch, streaming, usage capture,
  and normalized error handling.
- Bounded request/response handling, timeout, retry, circuit-breaker, quota, and
  concurrency policies.

### Upstream Control Plane

- Official suppliers and relay suppliers.
- Multiple Base URLs and supplier-declared authentication methods.
- Supplier resource and resource-group allowlists.
- Upstream accounts with credentials, financial state, quota, and health.
- Account groups with members, routing strategy, fallback, resource allowlist,
  cost multiplier, and sale multiplier.
- Route explanation with eligibility and rejection reasons but no secrets.

The detailed product contract is
[PRD-upstream-supplier.md](PRD-upstream-supplier.md). The architecture decision
is
[ADR-20260728](../../architecture/decisions/ADR-20260728-standardize-upstream-supplier-routing.md).

### First-Party Chat (Deferred Surface)

- The six `/app/v3/api/chat/*` routes, their PostgreSQL adapter, and their
  tests were removed because the first-party Chat UI/service was deleted and
  the routes were never authored into the API contract, OpenAPI, or App SDK.
- Retain the ten-table Chat/runtime PostgreSQL authority
  (`ai_chat_*` and `ai_runtime_*`) with tenant, organization, and user
  predicates; the tables stay empty until a Chat surface is approved.
- Re-introducing Chat requires a new ADR that authors the operations into the
  frontend field contract, regenerates the app OpenAPI and App SDK, restores
  the HTTP store, and adds dispatch tests.

The persistence decision is recorded in
[ADR-20260730](../../architecture/decisions/ADR-20260730-own-chat-runtime-postgres-authority.md);
the HTTP removal is recorded in
[ADR-20261021](../../architecture/decisions/ADR-20261021-remove-orphaned-chat-http-surface.md).
Neither includes conversation rename/archive/delete, agent, or long-term-memory
persistence.

### Product Surfaces

- Backend management API and `@sdkwork/cloudrouter-backend-sdk` for operators.
- App API and `@sdkwork/cloudrouter-app-sdk` for authenticated product clients.
- Open API and `@sdkwork/cloudrouter-open-sdk` for public gateway consumers.
- PC console and admin application using generated SDK boundaries.
- Usage, finance, notification, settings, monitoring, and audit capabilities
  required to operate the gateway.

Payment administration is a composed dependency capability. Provider-account
creation and updates, credential testing and rotation, sub-merchant commands,
methods, channels, routing rules, intents, attempts, webhook events, and
reconciliation remain owned by the Payment product. Cloud Router contributes
only its product-specific provider inventory extension and host navigation.
Credential inputs are write-only, and every mutation requires its exact
effective Payment permission; access to the enclosing admin route is not write
authorization.

### Operational Analytics

The admin analytics overview is a PostgreSQL-backed read model exposed by
`GET /backend/v3/api/system/analytics/admin/overview` and generated as
`system.analytics.admin.overview.retrieve(...)` in
`@sdkwork/cloudrouter-backend-sdk`. It reports summary totals, UTC trends, user
and model rankings, model/modality distributions, and deterministic insights
from tenant-scoped `ai_metering_usage` and `ai_metering_request_trace` facts.

- `time_range` accepts only `hourly`, `daily`, `weekly`, `monthly`, or `yearly`.
  The default is `daily`; every request has a bounded UTC start and end time.
- Explicit `start_time` and `end_time` are supplied together as ISO 8601 UTC
  timestamps. Reversed, partial, non-UTC, malformed, or oversized windows are
  rejected with `400` rather than widened silently.
- `ranking_size` defaults to `10` and is constrained to `3..=50`. The trend is
  limited to the latest 30 buckets. Per-user model distributions are computed
  only for users present in the bounded rankings.
- JSON int64 and fixed-point decimal values are strings. The generated SDK and
  UI preserve those strings; chart-only numeric projections are bounded to the
  JavaScript safe-integer range and never become financial authorities.
- All aggregates in one response use one PostgreSQL `REPEATABLE READ`
  transaction so summaries, rankings, and distributions describe the same
  database snapshot. The transaction is not `READ ONLY`: the adapter
  materializes the scoped usage union into session temporary tables first
  (PostgreSQL rejects `CREATE TEMP TABLE AS` in a `READ ONLY` transaction);
  only those session-local temp tables are written.

## 5. User Scenarios

1. An operator creates an official or relay supplier, configures its Base URLs,
   authentication methods, and allowed resources.
2. The operator creates one or more supplier accounts, writes credentials, and
   verifies that list/detail APIs expose only masked metadata.
3. The operator creates an account group, assigns accounts, sets routing and
   financial multipliers independently, and publishes resource eligibility.
4. A client invokes a supported API. Cloud Router authenticates the request,
   resolves entitlements, selects an eligible group/account/endpoint, dispatches
   through an adapter, and records a redacted decision and usage fact.
5. When an endpoint or account is unhealthy, routing applies the declared
   strategy and fallback policy without crossing tenant or resource boundaries.
6. Finance reconciles supplier costs, customer charges, account balances, and
   settlement ledger entries from immutable usage facts.
7. An authenticated product user creates a conversation, submits turns from
   multiple sessions or replicas, and receives a stable ordered transcript
   that cannot cross tenant, organization, or user boundaries.
8. An operator requests a bounded analytics window and compares exact usage,
   cost, error, user, and model aggregates from one consistent database
   snapshot without loading an unbounded tenant result set into memory.
9. A Payment administrator with the exact effective permission creates or
   updates a provider account, tests or rotates its write-only credentials, or
   maintains a sub-merchant. A user with route access but without that action
   permission sees no enabled mutation path, and the backend remains the final
   authorization authority.

## 6. Success Metrics

These are launch targets and require production-like evidence.

| Metric | Target |
| --- | --- |
| Cross-tenant authorization paths with negative tests | 100% |
| Raw upstream credential occurrences in read APIs, SDK DTOs, logs, and traces | 0 |
| Server persistence engines | PostgreSQL only |
| List/search operations using bounded store-level pagination | 100% |
| Retired upstream aggregates in production code and current contracts | 0 |
| API operations traceable to authority OpenAPI and generated SDK | 100% |
| Payment mutations with matching IAM, OpenAPI, SDK, and UI capability permission codes | 100% |
| Usage and settlement writes covered by transaction/idempotency evidence | 100% |
| Usage pricing snapshots over 16 KiB or retry envelopes over 32 KiB admitted | 0 |
| Admin analytics responses with bounded UTC windows, rankings, and exact string numerics | 100% |
| Server write replicas using healthy database-leased runtime IDs in readiness | 100% |
| Chat persistence schema validated against the contract baseline | 100% |
| Chat HTTP/API/SDK operations shipped in this release | 0 (deferred) |
| Release artifacts with checksum, signature, and SBOM | 100% |

Latency, throughput, recovery time, failover time, and memory ceilings must be
set and accepted from reproducible production-like load, soak, fault-injection,
backup/restore, and multi-replica tests. They are not inferred from design.

## 7. Phases

| Phase | Exit condition | Status |
| --- | --- | --- |
| Domain convergence | Supplier/account/account-group model, PostgreSQL schema, APIs, SDKs, UI, tests, and docs agree | In progress |
| Payment composition convergence | Payment owner SDK, Cloud extension boundary, write-only credentials, exact action RBAC, server pagination, and docs agree | In progress |
| Chat surface removal | Orphaned `/app/v3/api/chat/*` projection removed; ten-table persistence contract retained and validated | Done (surface deferred) |
| Production hardening | Security, streaming, financial, load, recovery, observability, and HA gates pass | Planned |
| Commercial beta | Clean release candidate, signed artifacts, runbooks, support controls, and reviewed evidence | Planned |
| General availability | Accepted SLO/SLA, operational history, recovery drills, and supply-chain evidence | Planned |

No phase may be promoted from documentation claims alone. The application
manifest remains `preLaunch: true` until the release gate is accepted.

## 8. Linked Requirements

- [Upstream supplier PRD](PRD-upstream-supplier.md)
- [Commercial production readiness](../requirements/REQ-2026-0001-commercial-production-readiness.md)
- [Technical architecture](../../architecture/tech/TECH_ARCHITECTURE.md)
- [Upstream supplier architecture decision](../../architecture/decisions/ADR-20260728-standardize-upstream-supplier-routing.md)
- [Chat PostgreSQL ownership decision](../../architecture/decisions/ADR-20260730-own-chat-runtime-postgres-authority.md)
- [Chat HTTP surface removal](../../architecture/decisions/ADR-20261021-remove-orphaned-chat-http-surface.md)
- [Production-readiness revalidation](../../engineering/reviews/REVIEW-20260714-production-readiness-revalidation.md)
- [Security policy](../../../SECURITY.md)
- [Commercial pricing](../../commercial/PRICING.md)
- [Edition tier matrix](../../legal/TIER_MATRIX.md)

## 9. Open Questions

- Which provider-specific OAuth flows should be implemented first after the
  common authorization, refresh, revocation, encryption, audit, and recovery
  contract is approved?
- Which routing strategies require distributed coordination instead of a
  read-only candidate snapshot plus health state?
- What measured throughput, p95/p99 latency overhead, stream concurrency, and
  process RSS ceilings are required for the first commercial beta topology?

## 10. Canon Shard Index

Product shards live beside this entry as `PRD-<kebab-topic>.md`. Each shard is
the detail authority for its topic and is linked here by basename.

| Shard | Title | Role |
| --- | --- | --- |
| [PRD-upstream-supplier.md](PRD-upstream-supplier.md) | Upstream Supplier Management | Active shard: upstream supplier, account, and account-group product contract |
| [PRD-00-design.md](PRD-00-design.md) | PRD-00-design | Retained migration stub for the retired numbered design root |
| [PRD-01-prd-sdkwork-cloudrouter.md](PRD-01-prd-sdkwork-cloudrouter.md) | Superseded Cloud Router Detailed PRD | Superseded stable path retained for existing links |
