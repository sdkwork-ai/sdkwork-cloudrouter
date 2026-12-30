# REVIEW-20261230: Retire never-written legacy read models and telemetry projections

- Status: implemented; schema/API materialization and focused verification recorded below.
- Scope: `sdkwork-cloudrouter` schema registry, generated schema/baseline, migration
  `0089_retire_unwritten_ops_and_snapshot_tables`, live read paths for API-key usage,
  referral statistics, and admin monitor, plus the Cloud Router dependency contract in
  `sdkwork-models`.

## 1. Debt class found

After the IAM membership cleanup, a producer audit over every generated Cloud Router table
found a second class of historical debt: **read paths whose only source was a projection
table that no code in the workspace ever wrote**. Each table had zero rows in production,
no producer in the workspace, and its reader therefore always returned empty or default
values. Keeping the tables and queries made the API contract claim an authority that did
not exist.

| Retired table | Reader before | Why it was dead | Replacement authority |
| --- | --- | --- | --- |
| `ai_upstream_account_group_metric_snapshot` | App API-key list/reveal used it for `quota` fallback and `usedQuota` | No writer; always empty; `usedQuota` was always `0.000000` | Live billable usage per API key from `cloudrouter_charge_line` + `cloudrouter_rating_decision` + `cloudrouter_usage_measurement`, with legacy `ai_metering_usage` fallback when no canonical rating decision exists |
| `ops_referral_stat_snapshot` | Admin marketing `/billing/referrals/stats` | No writer; always empty | Live aggregation from `ops_referral_relation`, `iam_user` display fields, and `ops_referral_invite_code`; no fictional revenue/bonus ledger exists, so those columns report zero rather than reading a phantom snapshot |
| `ops_metric_snapshot` | Admin monitor `/system/monitor/performance` | No writer; parent comment already documented the missing producer | Live hourly request count, error count, and average latency from `ai_metering_request_trace` (last 24 hours) |
| `ops_gateway_heartbeat` | Admin monitor `/system/monitor/nodes` | No writer; CPU/memory/uptime were always zero | `ops_gateway_instance` is the service-node authority; CPU/memory/uptime fields were removed from the API model and UI instead of showing fabricated zeros |
| `ops_alert_event` | Admin monitor `/system/monitor/alerts` | No writer; alert list was always empty | Derived active alerts from `ops_gateway_instance` rows with unhealthy `health_status` (offline/warning); no event-log table is claimed |

`ai_chat_*` and `ai_runtime_usage_link` remain intentionally inert per
`ADR-20260730-own-chat-runtime-postgres-authority.md`; `ops_job_execution` and
`ai_model_rank_snapshot` are written by `sdkwork-models`; `ai_model_mapping_rule*` is
written by `sdkwork-models`; storage governance projection tables are seeded/written by
their owning governance paths. The five tables above were the complete set of Cloud
Router-owned reader-only tables with no producer and no intentional ADR retention.

## 2. Runtime changes

- `sdkwork-cloudrouter-router-service`:
  - Added `GatewayApiKeyManagementReadStore::load_api_key_used_quotas` (default empty
    for in-memory/test stores; PostgreSQL loads live billable usage per API key scoped by
    tenant/organization/user and formats totals to six decimals).
  - Removed `UpstreamAccountGroupMetricSnapshot` from the pricing catalog/snapshot/domain
    paths and from `sdkwork-models` `PricingCatalog` contract; API-key `quota` now comes
    only from `ai_quota_policy` and `usedQuota` from live usage.
  - Rewrote admin referral stats query to aggregate `ops_referral_relation` live with
    `iam_user` display fallback and `ops_referral_invite_code` link, scoped by tenant and
    organization.
- `sdkwork-cloudrouter-admin-monitor-repository-sqlx`:
  - Monitor nodes read `ops_gateway_instance` only; response model is
    `{id,name,region,status,ip,updatedAt}` (fields serialized camelCase).
  - Monitor alerts derive from unhealthy `ops_gateway_instance` rows.
  - Monitor performance aggregates `ai_metering_request_trace` hourly for the last 24
    hours with `{time,requestCount,errorCount,avgLatencyMs}`.
- CloudRouter PC admin monitor (`monitorService.ts`, `index.tsx`, i18n): normalized the
  live fields and updated cards/charts/table columns; no dead CPU/memory/uptime display.
- Corrected stale monitor paths/operation ids (`/backend/v3/api/system/monitor/*`,
  `monitor.*`) and stale legacy table names (`ai_usage`, `ai_request_trace`) in the
  frontend contract to canonical `ai_metering_usage` / `ai_metering_request_trace`.

## 3. Database and contract changes

- Migration `database/migrations/postgres/0089_retire_unwritten_ops_and_snapshot_tables.up.sql`
  drops all five tables (`reversible: false`, forward-fix).
- Removed the five tables from `docs/schema-registry/tables/ops-runtime.yaml` and
  `docs/schema-registry/tables/ai-routing.yaml`, and from the assembly table lists,
  operations module manifest/contract/baseline, root baseline, generated PostgreSQL
  schema, schema manifest/effective registry, table catalog, and
  `specs/database-store-migration.manifest.json` table inventory.
- Removed the CloudRouter metric-snapshot trait method/type from
  `sdkwork-models-catalog-service` and `sdkwork-models-service-host` (zero remaining
  domain references).
- Removed the stale projection index/analyze block from
  `0085_cloudrouter_baseline_reconcile.up.sql` so a fresh baseline does not recreate an
  index for a table dropped by `0089`.
- Aligned active architecture, product, commercial, runbook, module README, frontend
  contract, static-source snapshot, and audit-fact documentation with canonical
  `ai_metering_usage` / `ai_metering_request_trace` names and the retired monitor paths;
  also taught `refresh-standard-alignment-audit.mjs` to exclude sibling-module tables
  from the cloud-router-owned baseline count instead of reporting false drift.

## 4. Verification

| Command | Result |
| --- | --- |
| `python3 -B -m tools.schema_compiler --root . --dialect postgres --materialize` | passed (current schema and baseline regenerated) |
| `python3 -B -m tools.schema_manifest --root . --check` | passed |
| `python3 -B -m tools.database_contract_materializer --root . --check` | passed |
| `python3 -B -m tools.api_contract_manifest --root . --check` | passed |
| `python3 -B -m tools.cloudrouter_openapi_generator --root . --check` | passed |
| `python3 -B -m tools.openapi_component_generator --root . --check` | passed |
| `node scripts/materialize-apis-contracts.mjs --check` | passed |
| `node tools/sync-cloudrouter-api-standard-extensions.mjs --check` | passed |
| `python3 -B -m tools.cloudrouter_sdk_guardian` | passed |
| `python3 -B -m tools.frontend_static_source_manifest --root . --check` | passed |
| `node scripts/refresh-standard-alignment-audit.mjs --check` | passed (P0 facts current) |
| `node tests/contract/database-governance.contract.test.mjs` | passed |
| `python3 -B -m unittest tests.test_database_lifecycle_indexes tests.test_model_catalog_standard_contract.ModelCatalogStandardContractTest.test_generated_openapi_and_manifest_do_not_expose_legacy_model_catalog_components tests.test_usage_logs_runtime_standard.UsageLogsRuntimeStandardTest.test_console_usage_operation_is_backed_by_real_app_usage_logs_api tests.test_console_gateway_backend_runtime_standard.ConsoleGatewayBackendRuntimeStandardTest.test_gateway_postgres_query_is_scoped_bounded_and_keyset_paginated tests.test_schema_manifest` | 27 passed |
| `cargo test -p sdkwork-cloudrouter-router-service --lib -- organization_membership team_seat_admission billing_subject_resolver app_api_keys admin_marketing referral` | 49 passed |
| `cargo test -p sdkwork-cloudrouter-admin-monitor-repository-sqlx` | 1 passed |
| `cargo test -p sdkwork-models-catalog-service --lib` | 143 passed |
| `cargo test -p sdkwork-cloudrouter-router-service --test admin_monitor_api --test sql_pricing_catalog_contract` | 2 + 20 passed |
| live e2e (`seat_cross_service_live_e2e`) | blocked by pre-existing fixture drift unrelated to this change: membership `0004` replay narrows the baseline's `board` audience constraint, and the IAM seed/tenant-unified routing fixtures no longer match current sibling contracts. Focused unit and integration coverage above passes. |
