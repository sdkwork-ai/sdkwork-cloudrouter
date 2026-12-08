# Admin-managed CORS policy (layer 3)

Status: implemented. Authority: `../sdkwork-specs/CORS_SPEC.md` §2 (layered
authority), `WEB_FRAMEWORK_SPEC.md` §12 (secure defaults), `API_SPEC.md` §13
(int64 wire values) and §14–15 (envelope).

## Why

Before this change the only CORS authority was deployment configuration
(`SDKWORK_CORS_ALLOWED_ORIGINS`, `[edge].cors_allowed_origins`, registered
console-host and sub-domain rules). Adding one browser origin meant editing a
deployment profile and redeploying every process.

Operators can now extend the browser origin set from the admin console
(`/admin/cors`). The stored policy is enforced by **every** host that serves the
deployment — the platform gateway, the Cloud Router edge server, and the Cloud
Router app/backend APIs — and a save applies on the next request.

## Layers and merge rules

| # | Layer | Carrier | Editable |
| --- | --- | --- | --- |
| 1 | Deployment floor | `SDKWORK_CORS_*` profile keys, packaged TOML, registered first-party client origins, console-host/sub-domain rules | No (configuration) |
| 2 | Stored runtime policy | `stg_cors_policy` (one row per deployment scope + lifecycle environment) | Yes |

The effective policy is computed by one function per host, with identical rules,
and is what the web framework's Cors stage and every response-header writer
apply:

- **Origins** — union of the deployment floor and the stored origins, trimmed
  and de-duplicated, floor first. A save can only extend the floor, never remove
  it.
- **`allowAllOrigins`** — the stored value; a production-like environment
  (`production`, `staging`) always resolves to `false`, and the admin API
  rejects saving `true` there.
- **`allowCredentials`** — the stored value; when no row exists the floor's value
  stands.
- **`allowedMethods`, `allowedHeaders`, `exposeHeaders`** — union of the floor
  and the stored lists (de-duplicated; header names case-insensitively). A
  stored entry extends the gate; it never removes a floor entry. A production-like
  environment rejects `*` in either header list.
- **`maxAgeSeconds`** — the stored value when present, otherwise the floor's;
  used as `Access-Control-Max-Age`.
- **`allowPrivateNetwork`** — enabled when either layer enables it (Private
  Network Access preflight).
- A load failure keeps the last good policy (or the deployment floor) — CORS
  never fails open.

The stored row is keyed by the canonical lifecycle environment
(`development` / `test` / `staging` / `demo` / `production`). Readers also accept
the legacy framework pipeline labels (`dev` / `test` / `prod`) so a row written
by the former gateway-owned admin API stays effective.

## Storage

`stg_cors_policy`, owned by `sdkwork-settings`
(`crates/sdkwork-settings-service-host/src/cors_policy.rs`):

| column | value |
| --- | --- |
| `tenant_id` | deployment scope (`SDKWORK_CORS_POLICY_TENANT_ID`, default `0`) |
| `environment` | canonical lifecycle label |
| `allow_all_origins` / `allow_credentials` | operator flags |
| `allowed_origins` | JSON array of exact origins and host wildcards |
| `allowed_methods` / `allowed_headers` | JSON arrays merged onto the floor |
| `expose_headers` | JSON array written as `Access-Control-Expose-Headers` |
| `max_age_seconds` | `Access-Control-Max-Age` (0–86400, `NULL` = floor default) |
| `allow_private_network` | Private Network Access preflight |
| `version` | monotonic change signal |
| `updated_at` / `updated_by` | save timestamp / operator |

Every save is a single upsert that bumps `version` and publishes
`pg_notify('sdkwork_cors_policy_changed', version)`; PostgreSQL delivers the
notification after the commit, so a listener can never read the old row in
response to it.

Provisioning: the consolidated settings baseline already contains
`stg_cors_policy`, and `0003_cors_policy_repair` is an idempotent forward repair
for a database that was baselined before the table was folded in (the baseline
strategy records shipped migrations as applied, so such a database would
otherwise never execute `0001`/`0002`). Upgrades must run `db:migrate`.

> `CORS_SPEC.md` §2 still names `framework_cors_policy` as the layer-3 carrier.
> The administration surface and its store moved into `sdkwork-settings`
> (2026-12-04); that table remains the framework's own control-plane store and is
> not the one the console edits.

## API contract

`GET /backend/v3/api/settings/system/cors/settings?environment=<lifecycle>`
returns the stored policy (`allowAllOrigins`, `allowedOrigins`,
`allowMethods`, `allowedHeaders`, `exposeHeaders`, `maxAgeSeconds`,
`allowPrivateNetwork`, `allowCredentials`, `version`, `updatedAt`).
`PATCH` replaces it:

```json
{
  "allowAllOrigins": false,
  "allowedOrigins": ["https://**.sdkwork.com", "https://console.example.com"],
  "allowedMethods": ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  "allowedHeaders": ["x-partner-trace"],
  "exposeHeaders": ["etag", "x-request-id"],
  "maxAgeSeconds": 7200,
  "allowPrivateNetwork": false,
  "allowCredentials": true
}
```

- `environment` is optional; when omitted the server resolves its own
  `SDKWORK_ENVIRONMENT` projection, then falls back to `production`.
- `allowAllOrigins: true` with a non-empty `allowedOrigins` is rejected (a
  wildcard makes the list unreachable), and so is a wildcard in a production-like
  environment.
- `allowedMethods` must be a subset of `GET, HEAD, POST, PUT, PATCH, DELETE,
  OPTIONS` (upper-cased and de-duplicated). `allowedHeaders` / `exposeHeaders`
  must be RFC 9110 header names; `*` is accepted only in non-production
  environments.
- `maxAgeSeconds` is `0..=86400`; `null` keeps the edge default.
- `expectedVersion` is the optimistic-concurrency guard: the console sends the
  row version it loaded, and a save whose base version is stale answers `409`
  without writing or notifying. Tooling that omits it keeps last-write-wins.
- Entries accept exact `http(s)` origins (no credentials, path, query or
  fragment) and host wildcards `https://*.example.com` /
  `https://**.example.com`; `*`, other schemes and bare wildcards are rejected.
- `version` is a decimal string on the wire (`API_SPEC.md` §13.6).

Both operations are declared in
`docs/schema-registry/frontend-field-contracts.yaml`; the console reaches them
through `@sdkwork/settings-backend-sdk`, never by hand-building the URL.

## Config-file floor

The deployment profile expresses the same complete policy shape and is merged
exactly like the stored row (additive, never removing framework defaults):

| environment key | meaning |
| --- | --- |
| `SDKWORK_CORS_ALLOWED_ORIGINS` | exact origins and host wildcards (existing) |
| `SDKWORK_CORS_ALLOWED_METHODS` | extra methods, comma separated |
| `SDKWORK_CORS_ALLOWED_HEADERS` | extra request headers, comma separated |
| `SDKWORK_CORS_EXPOSE_HEADERS` | extra exposed response headers, comma separated |
| `SDKWORK_CORS_MAX_AGE` | `Access-Control-Max-Age`, clamped to `0..=86400` |
| `SDKWORK_CORS_ALLOW_CREDENTIALS` | `true`/`false` |
| `SDKWORK_CORS_ALLOW_PRIVATE_NETWORK` | `true`/`false` (PNA preflight) |

The production profile drops a `*` request-header wildcard from configuration
instead of widening the gate, and the framework's credential/protocol header
allowlist is always preserved.

## Runtime enforcement

One reader per host, each attached to the framework layer:

- **Cloud Router** — `sdkwork-cloudrouter-http::cors_policy_runtime`
  (`CloudRouterCorsPolicySource`, `DynamicCorsPolicySource` EP-16) is attached by
  the app-api, the backend-api, the standalone gateway and the packaged edge
  server. It caches the row per lifecycle environment for
  `CORS_POLICY_CACHE_TTL_SECS` and `LISTEN`s on
  `sdkwork_cors_policy_changed`.
- **Platform gateway** — `cors_dynamic::GatewayCorsPolicy` reads the same row
  (scope + environment aliases), keeps a hot-swappable snapshot for its edge
  layer and `LISTEN`s on the same channel; the periodic scan remains the
  convergence fallback.
- **Settings** — the settings application owns the write path and serves the
  console API.

Immediacy: a save commits the row, emits the notification, and each process
invalidates its cache. The next request — including a preflight — resolves the
new policy. The TTL window only bounds convergence when `LISTEN` is unavailable.

`SDKWORK_CLOUDROUTER_CORS_POLICY_DYNAMIC=false` disables the database layer in
Cloud Router processes, leaving the deployment floor authoritative.

## Cluster / multi-instance consistency

### Framework-wide capability

Every process that mounts the framework gets the capability without
module-specific code:

- `sdkwork-web-bootstrap::service_router` (mounted by every SDKWork HTTP
  process) and `WebFrameworkBuilder::build` call
  `install_process_cors_policy_source()` once.
- When `SDKWORK_DATABASE_*` resolves to PostgreSQL, that installs one cached
  `SqlxCorsPolicySource` over `stg_cors_policy` **and** its
  `LISTEN sdkwork_cors_policy_changed` listener; with no database it installs
  nothing and the static floor stays authoritative.
- The framework Cors stage merges the resolved overlay onto each layer's own
  static policy (`merge_cors_policies`), so a dependency router that was
  assembled with its own `SecurityPolicy` — the embedded-module case — admits
  exactly the deployment floor plus the operator additions, and keeps rejecting
  everything else. A host-provided source always wins over the automatic one.
- A missing table or a database outage yields `None` (static floor), never a
  failed request and never an open policy.

### Propagation

Every instance is a reader of the same row and runs its own
`LISTEN sdkwork_cors_policy_changed` connection:

```
admin save ──► settings: upsert stg_cors_policy (version+1)
                        + pg_notify('sdkwork_cors_policy_changed', version)  [same transaction]
                    │  commit (PostgreSQL delivers NOTIFY to every listening session)
                    ▼
   instance A (listener) ─► invalidate cache ─► next request re-reads the row
   instance B (listener) ─► invalidate cache ─► next request re-reads the row
   instance N (listener) ─► …
```

Guarantees and bounds:

- **Broadcast, not polling.** `pg_notify` reaches every listening session of
  every process connected to the same PostgreSQL primary; no service discovery
  or shared Redis channel is involved.
- **Reconnect resynchronization.** A notification committed while an instance
  was starting or reconnecting is not replayed, so each listener invalidates
  once right after `LISTEN` succeeds and after every reconnect.
- **Bounded fallback.** If `LISTEN` is unavailable the periodic path still
  converges: Cloud Router 15 s (`CORS_POLICY_CACHE_TTL_SECS`), platform gateway
  `cors.dynamic.refreshIntervalSeconds` (default 10 s, minimum 2 s).
- **One origin set per process.** The host registers its source process-wide
  (`sdkwork_web_core::set_process_cors_policy_source`), so dependency routers
  embedded in the same process — each built with its own static
  `SecurityPolicy` — resolve the same overlay instead of denying an origin the
  outer gateway accepted (`WEB_FRAMEWORK_SPEC.md` §12).
- **Never fails open.** A load or listener failure keeps the last good policy,
  or the deployment floor when nothing was ever read.

Deployment requirements:

- The listener and the reader must reach the **primary** (the writer's
  database). A read replica would serve a pre-save row after the notification.
- If a pooler fronts PostgreSQL, the `LISTEN` connection must use session
  pooling (or a direct connection). Transaction pooling reassigns the backend
  connection between transactions and silently breaks notifications; the TTL
  fallback then bounds staleness.
- Concurrent admin saves are guarded by `expectedVersion`: two operators editing
  from different instances cannot silently overwrite each other (the stale save
  answers `409` and publishes no notification).

Manual two-instance verification (real PostgreSQL, no deployment needed):

```bash
export SDKWORK_CORS_SMOKE_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/db
CORS_PROBE_MODE=seed cargo run -q -p sdkwork-cloudrouter-http --example cors_policy_cluster_probe
CORS_PROBE_MODE=watch CORS_PROBE_LABEL=instance-a cargo run -q -p sdkwork-cloudrouter-http --example cors_policy_cluster_probe &
CORS_PROBE_MODE=watch CORS_PROBE_LABEL=instance-b cargo run -q -p sdkwork-cloudrouter-http --example cors_policy_cluster_probe &
sleep 1
CORS_PROBE_MODE=update cargo run -q -p sdkwork-cloudrouter-http --example cors_policy_cluster_probe
```

Both watchers print `applied` within a fraction of a second. The probe only
touches a `cors_smoke` schema.

## Admin console

Operations (`运维管理`) → **CORS** → `/admin/cors`.

- One stored policy editor: allowed origins (one per line), credentials, and
  allow-all (disabled in production-like environments).
- Shows the running environment, the row version, the last-applied timestamp and
  the current origin count.
- Save validates origins inline and reports that the change applies on the next
  request.

The route requires `cloudrouter.admin.access` in the route table; the settings
API additionally requires `iam:system:admin`, which is the platform
administrator definition.

## Verification

```bash
cargo test -p sdkwork-cloudrouter-http --lib cors_policy_runtime
cargo test -p sdkwork-settings-service-host --lib cors_policy
cargo test -p sdkwork-api-cloud-gateway --lib cors_dynamic
node ../sdkwork-specs/tools/check-cors-standard.mjs --root .
node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .
node ../sdkwork-specs/tools/check-api-response-envelope.mjs --workspace .
```

Regeneration after a contract change (settings application):

```bash
python -B tools/cloudrouter_openapi_generator.py   # this repository's Cloud Router contract
node sdks/cloudrouter-backend-sdk/bin/generate-sdk.mjs --language typescript
```
