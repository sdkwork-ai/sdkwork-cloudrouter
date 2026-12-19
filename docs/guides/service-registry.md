# Service Registry (服务注册中心)

Cloud Router ships a service-registry control plane on top of the SDKWork
discovery HTTP registry (`discovery_service_instance`, owned by
`sdkwork-discovery`). It supports single-instance and multi-instance /
distributed multi-process deployments: every gateway process registers its own
`instance_id` with a lease, renews it with a heartbeat, and consumers resolve
the live targets through `sdkwork_discovery_client`.

## Admin console

- Header module: **Service Registry** (`admin.header.serviceRegistry`)
- Route: `/admin/registry` (permission `cloudrouter.system.read`)
- Page: list registered instances (live or expired), register / re-register,
  renew, de-register, list live services, discovery preview (instances that
  dispatch would use right now).
- Monitoring: overview stats include a **Degraded** count; a **Service health**
  panel aggregates per-service online / degraded / offline instance counts
  (summarizeRegistryServices). Instance health maps lease liveness and
  serving state: live + serving → online, live + degraded → warning,
  not_serving or expired lease → offline.
- Actions: per-instance **Renew lease** (admin heartbeat), enable/disable, edit
  and de-register; editing an instance keeps its weight / priority. The
  discovery preview calls the real .../services/{serviceName}/discover API
  and shows the live targets dispatch would use (endpoint, priority, weight,
  status).

Backend API (`@sdkwork/cloudrouter-backend-sdk` → `system.serviceRegistry.*`):

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/backend/v3/api/system/service_registry/instances` | List every non-deleted instance (`service`, `q`, `page`, `page_size`) |
| POST | `/backend/v3/api/system/service_registry/instances` | Register / re-register an instance (returns lease) |
| PUT | `/backend/v3/api/system/service_registry/instances/{serviceName}/{instanceId}/renew` | Renew the lease (`leaseTtlSeconds`) |
| DELETE | `/backend/v3/api/system/service_registry/instances/{serviceName}/{instanceId}` | De-register (soft delete) |
| GET | `/backend/v3/api/system/service_registry/services` | Service names with a live HTTP instance |
| GET | `/backend/v3/api/system/service_registry/services/{serviceName}/discover` | Live discoverable targets |

The admin page reads and mutates the same rows the discovery resolver and the
runtime registration use.

A copy-ready deployment template is shipped at
[etc/examples/service-registry.env.example](../../etc/examples/service-registry.env.example).

## Runtime registration (gateway process)

`crates/sdkwork-cloudrouter-edge-runtime/src/discovery_registration.rs` registers
the process on startup, renews the lease every `ttl / 3`, re-registers when the
lease expired, and de-registers on graceful shutdown. Unconfigured deployments
skip registration and keep the authored topology (a registry outage never
blocks startup).

Environment:

| Variable | Meaning |
| --- | --- |
| `SDKWORK_DISCOVERY_DATABASE_URL` (or `SDKWORK_DATABASE_URL`) | Registry database. Required to register. |
| `SDKWORK_CLOUDROUTER_ADVERTISED_ENDPOINT` | Dialable external origin, e.g. `https://api-1.example.com`. Required; a listen bind like `0.0.0.0:18080` is not registered. |
| `SDKWORK_CLOUDROUTER_DISCOVERY_SERVICE_NAME` | Registry service name (default `cloudrouter`). |
| `SDKWORK_CLOUDROUTER_DISCOVERY_INSTANCE_ID` | Stable instance id (default: host:port of the advertised endpoint). |
| `SDKWORK_CLOUDROUTER_DISCOVERY_LEASE_TTL_SECONDS` | Lease TTL (default 30; clamped 6–600). |
| `SDKWORK_CLOUDROUTER_DISCOVERY_WEIGHT` / `_PRIORITY` | Load-balancing weight / priority (default 100). |
| `SDKWORK_REGION` / `SDKWORK_ZONE` | Region / zone metadata. |

## Discovery consumer tuning

The resolver (`sdkwork-discovery-client`) reads:

| Variable | Default | Meaning |
| --- | --- | --- |
| `SDKWORK_DISCOVERY_LOAD_BALANCER` | `priority` | `priority`, `round_robin`, `random`, `weighted_random` |
| `SDKWORK_DISCOVERY_FAILURE_THRESHOLD` | 3 | Consecutive failures before an instance is demoted |
| `SDKWORK_DISCOVERY_FAILURE_COOLDOWN_MS` | 30000 | Demotion cooldown before the instance is tried again |
| `SDKWORK_DISCOVERY_REFRESH_INTERVAL_MS` | — | Snapshot refresh interval |
| `SDKWORK_DISCOVERY_HEALTH_PATH` | unset | Optional active probe path (e.g. `/healthz`); unset keeps failure-driven detection |
| `SDKWORK_DISCOVERY_HEALTH_TIMEOUT_MS` | 2000 | Per-probe timeout |

Resolution precedence for a backend consumer is **explicit override → healthy
registry target → authored topology URL**. Transport failures are reported back
to the resolver (`report_current_registry_failure`), which demotes the instance
for the cooldown; a success resets the streak.

## Login state, dual tokens and tenant scope

- A caller-bound dispatch (e.g. generations → CloudRouter) carries the user's
  dual tokens: `Authorization: Bearer <auth_token>` and
  `Access-Token: <access_token>`. They replace any declared service API key for
  that call (`CallerCredentials::apply` / `with_caller`).
- Consumers never project tenant / organization identity headers
  (`x-sdkwork-tenant-id`, `x-tenant-id`, `x-user-id`, `x-platform` are not
  sent). Scope is server-resolved from the verified token pair: `TENANT` →
  organization `0`; `ORGANIZATION` → the claim's organization.
- Regression coverage: `sdkwork-generations-provider-adapter` test
  `caller_dual_tokens_reach_the_vendor_and_no_tenant_projection_header_is_forged`
  (dual tokens cross the hop, no API key, no forged scope headers);
  `sdkwork-utils-rust` `caller_identity` tests (dual-token wire contract,
  redaction, fingerprints); generations service lifecycle tests (same-tenant
  per-user list scoping, cross-tenant get/cancel/retry rejected).

## Verification

```bash
# discovery client (control-plane list + config env tests)
cargo test -p sdkwork-discovery-client --lib
# generations provider adapter (vendor contract + dual-token hop)
cargo test -p sdkwork-generations-provider-adapter --test vendor_http_contract
# CloudRouter backend + runtime (single job when the machine is busy)
cargo check -p sdkwork-cloudrouter-router-service --lib
cargo check -p sdkwork-routes-cloudrouter-backend-api --lib
cargo test -p sdkwork-cloudrouter-edge-runtime --lib discovery_registration
# contract consistency
python -B tools/cloudrouter_openapi_generator.py --root . --check
# admin wiring
node --test apps/sdkwork-cloudrouter-pc/admin-service-registry-wiring.test.mjs
```

## High availability and performance

- **Snapshot cache:** `HttpRegistryResolver` serves every dispatch from an
  in-memory snapshot refreshed in the background (default interval 5s). A
  refresh failure keeps the previous snapshot, so a registry database outage
  does not stop routing. Coverage: `resolver_reads_the_cached_snapshot_without_database_io`.
- **Failure demotion:** transport failures are reported back; a target is
  skipped after `SDKWORK_DISCOVERY_FAILURE_THRESHOLD` consecutive failures for
  `SDKWORK_DISCOVERY_FAILURE_COOLDOWN_MS`, and a success resets the streak. When
  every target is demoted, resolution returns `None` and the caller falls back
  to its authored topology instead of erroring. Coverage:
  `repeated_failures_demote_a_target_until_the_cooldown_ends`,
  `a_success_resets_the_failure_streak`,
  `when_every_target_is_demoted_resolution_falls_back_to_the_authored_topology`.
- **Optional active health probe:** `SDKWORK_DISCOVERY_HEALTH_PATH` probes targets
  during refresh and demotes failures (`probe_reports_2xx_healthy_and_5xx_unhealthy`).
- **Lease heartbeat + re-registration:** the gateway renews at TTL/3; an expired
  lease triggers a fresh register (new lease) on the next tick.
- **Graceful shutdown:** the HTTP server drains in-flight requests (bounded
  60s grace window) before `DiscoveryRegistration::shutdown` stops the heartbeat
  and de-registers the instance, so rolling restarts do not leave dead targets.
- **Startup resilience:** registration is optional; a missing database URL /
  advertised endpoint or a failing registry only logs and never blocks startup.
- **Expired-row sweep:** the gateway soft-deletes expired rows in bounded
  batches (`SDKWORK_CLOUDROUTER_DISCOVERY_REAP_INTERVAL_SECONDS`, default 60s,
  `0` disables) so embedded deployments without a discovery control plane do
  not accumulate stale rows. The authoritative reaper remains `sdkwork-discovery`.
- **Horizontal scale:** every gateway process registers its own `instance_id`
  and each admin API replica reads the shared registry database; the admin
  control plane is stateless, so it scales with the gateway replicas.
## Audit log

Every registry mutation from the admin console (register, renew, de-register)
writes one `ops_audit_log` row with the operator's tenant / organization /
operator identity, `action` (`service_registry.instance.register|renew|deregister`),
`target_type = service_registry_instance`, `target_id = {service}/{instance}`
and a JSON change summary. Audit writes are best-effort: a failure is logged
and does not turn a completed mutation into an error response.

## List performance

`GET /backend/v3/api/system/service_registry/instances` performs the service
filter, free-text search (`q`, case-insensitive over service / instance /
endpoint / region / zone) and `LIMIT`/`OFFSET` pagination in PostgreSQL
(`HttpRegistry::list_instances_page`), returning the total matching count
alongside the page. The admin console never loads the whole partition into
memory for one page.
## Per-instance metrics (resolver, in-process)

`HttpRegistryResolver::target_metrics()` returns `Vec<TargetMetrics>` with, per
`service + instance_id`: `endpoint`, `successes`, `failures`, `demotions`
(threshold crossings), `consecutive_failures`, `down_until_ms`,
`last_success_ms`, `last_failure_ms`. Counters live outside the snapshot
cache, so a background refresh never resets them. Every consumer process that
installs the registry resolver can read them for monitoring or expose them
through its own metrics endpoint.