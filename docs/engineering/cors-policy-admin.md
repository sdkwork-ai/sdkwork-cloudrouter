# Admin-managed CORS policy (layered)

Status: implemented. Authority: `../sdkwork-specs/CORS_SPEC.md` §2 (three-layer
authority), `WEB_FRAMEWORK_SPEC.md` §12 (secure defaults), `API_SPEC.md` §13
(int64 wire values) and §14–15 (envelope).

## Why

Before this change the only CORS authority in this repository was deployment
configuration (`SDKWORK_CORS_ALLOWED_ORIGINS`, `[edge].cors_allowed_origins`,
registered console-host and sub-domain rules). Adding one browser origin meant
editing a deployment profile and redeploying every process.

The platform now also honors a **console-managed policy document** stored in the
database, resolved and cached by the runtime, with a dedicated operations page
in the admin console.

## Layers and merge rules

| # | Layer | Carrier | Editable |
| --- | --- | --- | --- |
| 1 | Deployment floor | `SDKWORK_CORS_ALLOWED_ORIGINS`, packaged TOML, registered first-party client origins, console-host/sub-domain rules | No (configuration) |
| 2 | Policy defaults | `ops_config_snapshot` document, `defaults` | Yes |
| 3 | Environment override | The same document, `environments.<lifecycle>` | Yes |

The effective policy is computed by one function,
`cors_policy_runtime::resolve_effective_cors_policy`, used by both the admin API
and the runtime source:

- **Origins** — union of layer 1, layer 2 and layer 3 in that order, trimmed and
  de-duplicated. The deployment floor is never removed by a console save; a
  save can only extend it.
- **`allowAllOrigins`** — most specific explicit value wins (environment
  override, then defaults, then the deployment posture). A production-like
  environment (`production`, `staging`) always resolves to `false`, and the
  admin API rejects saving `true` there.
- **`allowCredentials`** — same precedence; `None` means "inherit the next
  layer".

Environment labels are the five lifecycle names (`development`, `test`,
`staging`, `demo`, `production`), resolved from
`SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT` →
`SDKWORK_CLOUDROUTER_ENVIRONMENT` → `SDKWORK_ENVIRONMENT`, falling back to
`production` (fail closed).

## Storage

One platform-scope row in `ops_config_snapshot` — no new table:

| column | value |
| --- | --- |
| `source_table` | `system_cors_settings` |
| `config_scope` | `70` |
| `config_type` | `85` |
| `config_payload` | `{ version, defaults, environments }` |
| `published_at` / `published_by` | save timestamp / operator |

Every save appends a new snapshot (history and rollback source) and writes an
`ops_audit_log` row (`action = update_system_cors_settings`, `target_type = 85`)
in the same transaction.

## API contract

`GET /backend/v3/api/system/cors/settings?environment=<lifecycle>`
returns the effective policy, the per-origin provenance
(`deployment` / `policyDefault` / `environment`), the three layers, the document
version, the cache window and the environment list.
`PATCH` replaces `defaults` and the selected environment override:

```json
{
  "environment": "production",
  "expectedVersion": "7",
  "defaults": {
    "allowAllOrigins": false,
    "allowCredentials": true,
    "allowedOrigins": ["https://**.sdkwork.com"]
  },
  "environmentOverride": {
    "allowCredentials": null,
    "allowedOrigins": ["https://console.example.com"]
  }
}
```

- `expectedVersion` is an optimistic-concurrency guard; a stale value is
  rejected with `409` (`domain_conflict_response`).
- `environment` is optional and must name the environment the process serves.
  The deployment floor (and therefore the effective policy) is resolved from the
  running process, so a request naming another environment is rejected — manage
  that environment from its own console.
- `clearEnvironmentOverride: true` removes the selected environment's override
  so it inherits the defaults again.
- Other environments' overrides are preserved by a save.
- Entries accept exact `http(s)` origins (no credentials, path, query or
  fragment) and host wildcards `https://*.example.com` /
  `https://**.example.com`; `*`, other schemes and bare wildcards are rejected.
- `version` is a decimal string on the wire (`API_SPEC.md` §13.6).

Both operations are declared in
`docs/schema-registry/frontend-field-contracts.yaml`, so the generated
`@sdkwork/cloudrouter-backend-sdk` exposes
`system.cors.settings.retrieve()` / `.update()`; the console does not hand-build
the URL.

## Runtime application

- `cors_policy_runtime::CloudRouterCorsPolicySource` implements the framework's
  `DynamicCorsPolicySource` (EP-16) over a lazily connected PostgreSQL pool.
- The web framework's Cors stage resolves it **before authentication**, so it is
  attached to the app-api and backend-api framework layers and to the standalone
  gateway's builder. `dynamic_cors_policy` is enabled explicitly in non
  production postures, where `production_defaults()` has not turned it on.
- The packaged edge server keeps one live policy snapshot (`Arc<RwLock<CorsPolicy>>`)
  and refreshes it on the same window, so its preflight/response-header layer
  never disagrees with the framework layer behind it.
- Cache: 15 s per process (`CORS_POLICY_CACHE_TTL_SECS`). A save invalidates the
  cache of the process that served it; every other process converges within the
  window. A load failure is negative-cached for one window and keeps the last
  good policy (or the deployment floor) — CORS never fails open.
- `SDKWORK_CLOUDROUTER_CORS_POLICY_DYNAMIC=false` disables the database overlay
  process-wide, leaving the deployment floor authoritative.

## Admin console

Operations (`运维管理`) → **CORS** → `/admin/cors`.

- Effective policy with per-origin layer badges (live preview computed with the
  same merge rules), the running environment, document version, last-applied
  timestamp and the cache window.
- Read-only deployment floor.
- Platform defaults editor (origins, credentials, allow-all).
- Environment override editor with tri-state inheritance (`inherit` / on / off),
  per-environment origin additions, and "remove override".
- Save is version-guarded, validates origins inline, and reports the cache
  window the fleet needs to converge.

The route requires `cloudrouter.admin.access` both in the route table and in the
sidebar permission hints.

## Deployment compatibility

A deployment whose platform edge still runs the gateway's flat CORS document
answers `{ data: { item: { allowAllOrigins, allowedOrigins, allowCredentials,
version } } }`. The console detects that shape and switches to **flat mode**: it
edits exactly the single allowlist that edge enforces, hides the unavailable
layer sections, and shows a notice. Once the edge is rebuilt with this
repository's module, the same path is served by the layered API (the composed
module registers first) and the page switches back to the layered view without
a code change.

Related authorization fix in the platform gateway
(`sdkwork-api-cloud-gateway/src/cors_admin.rs`): the route used to compare the
caller's tenant with `cors.dynamic.tenantId` (shipped as `"0"`), so a legitimate
platform administrator signing in under the platform tenant received `40301`.
It now accepts the configured storage scope or an active `admin`/`owner`
membership — the same administrator definition as the Cloud Router admin
boundary.

## Verification

```bash
cargo test -p sdkwork-cloudrouter-http --lib cors_policy_runtime
cargo test -p sdkwork-cloudrouter-router-service --lib admin_cors_settings
node --import tsx --import ./scripts/css-stub-loader.mjs \
  --test apps/sdkwork-cloudrouter-pc/admin-sidebar-runtime.test.ts
node ../sdkwork-specs/tools/check-cors-standard.mjs --root .
node ../sdkwork-specs/tools/check-api-operation-patterns.mjs --workspace .
node ../sdkwork-specs/tools/check-api-response-envelope.mjs --workspace .
```

Regeneration after a contract change:

```bash
python -B -m tools.api_contract_manifest
python -B -m tools.cloudrouter_openapi_generator
node tools/sync-cloudrouter-api-standard-extensions.mjs --apply
node tools/generate-cloudrouter-http-route-manifest-rs.mjs --apply
node sdks/cloudrouter-backend-sdk/bin/generate-sdk.mjs --language typescript
```
