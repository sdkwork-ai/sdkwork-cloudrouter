# PostgreSQL migrations

Versioned incremental migrations for post-baseline schema changes. These files
remain immutable after their checksums enter lifecycle history, including during
pre-release baseline consolidation.

Pre-release consolidation (2026-08-06) folded migrations `0002`–`0014` into the
baseline `0001_cloudrouter_baseline.sql`; their files were removed from this
directory. Their purpose is recorded under "Historical migrations" below so the
development lifecycle history stays readable.

## Current migrations

- `0015_upstream_account_resource.up.sql` adds per-account resource and
  resource-group bindings so each upstream account can scope which catalog
  resources it serves, independently of account groups.
- `0018_user_settings_console.up.sql` materializes the console user settings
  tables backing the app settings surface (`/app/v3/api/iam/users/settings`):
  per-user preferences and integration webhook endpoints.
- `0019_organization_id_not_null_legacy_tables.up.sql` enforces
  `organization_id NOT NULL DEFAULT` on tables created by earlier migrations
  that predate the standard column contract.
- `0020_upstream_account_group_default_flag.up.sql` adds the `is_default`
  flag to `ai_upstream_account_group` with a partial unique index enforcing at
  most one default group per tenant and organization, and promotes the seeded
  `standard-group` to the default group. The API transaction clears the previous
  default when a new one is set. The seeded group code is now `default-group`
  (see `DEFAULT_ACCOUNT_GROUP_CODE`); `0049` repairs existing installs whose
  default group still carries the old weighted default.
- `0021_add_runtime_event_artifact_tables.up.sql` creates `ai_runtime_invocation_event`
  and `ai_runtime_artifact` so the app runtime store contract (invocation
  events and artifacts) is backed by real tables, closing the schema drift
  where the store wrote tables that had no DDL or migration. The baseline
  (0001) carries the same definitions for clean installs.
- `0022_runtime_invocation_scope_sequence_guard.up.sql` closes the invocation
  ordinal race: the scope key columns (`conversation_id`, `chat_turn_id`,
  `agent_session_id`) become NOT NULL with an empty-string default so the
  scoped sequence unique index guards every row.
- `0023_ops_metric_snapshot_period_indexes.up.sql` adds period-range indexes
  to `ops_metric_snapshot` so the admin monitor performance query is served by
  an index; the baseline carries the same definitions for clean installs.
- `0024_add_upstream_supplier_protocols.up.sql` adds the `protocols` JSONB
  array to `ai_upstream_supplier` so a supplier can declare multiple LLM API
  protocols.
- `0025_upstream_account_group_model_lists.up.sql` adds model
  blacklist/whitelist JSONB arrays to `ai_upstream_account_group` so a group
  can declare per-vendor model access rules.
- `0026_add_upstream_supplier_model_lists.up.sql` adds model
  blacklist/whitelist JSONB arrays to `ai_upstream_supplier` with the same
  field names as the group lists.
- `0027_add_upstream_supplier_endpoint_vendors.up.sql` adds a `vendor_codes`
  JSONB array to `ai_upstream_supplier_endpoint` so a relay station (endpoint)
  can serve multiple official vendors at once.
- `0028_add_upstream_supplier_default_base_url.up.sql` adds a
  `default_base_url` column to `ai_upstream_supplier` so a supplier can declare
  a fallback Base URL used when an invocation resource (e.g. image, video,
  audio APIs) does not match any configured LLM API protocol endpoint. When
  absent, routing falls back to the protocol endpoint Base URL.
- `0029_api_key_group_binding_routing_strategy.up.sql` migrates legacy API key
  account group bindings from `routing_strategy` `auto` (follow group default)
  to the default business routing strategy.
- `0041_ai_mcp_registry_and_gateway_membership.up.sql` forward-fixes the
  unversioned baseline drift that added the `ai_mcp_binding` /
  `ai_mcp_server` / `ai_mcp_server_revision` / `ai_mcp_tool` registry tables,
  `iam_gateway_membership`, and the `ai_metering_usage` settlement-claim and
  tenant-occurred indexes without any incremental migration. Databases
  installed from the earlier 0.5.0 baseline never received the new objects and
  the `postgres-runtime-schema` readiness probe failed closed; the migration
  provisions them idempotently so migrated and fresh-install schemas converge.
  (`iam_gateway_membership` was retired by `0087_retire_iam_gateway_membership`.)
- `0046_ai_metering_async_task.up.sql` creates
  `ai_metering_async_task`, the durable queue for async usage reconciliation
  (OpenAI/Anthropic batch, `background: true` Responses, thread runs). A worker
  polls the upstream, records the reported usage once, and settles through the
  normal billing path keyed by `(tenant_id, organization_id, task_kind,
  upstream_id)`. The baseline carries the same definition for clean installs.
- `0047_payment_runtime_shape_guard.up.sql` converges the federated
  `commerce_payment_intent` / `commerce_payment_attempt` /
  `commerce_refund_event` shape with the Cloud Router payment runtime
  projections (provider dispatch payload, merchant order reference, and the
  `requires_confirmation` / `requires_action` statuses). It is additive,
  idempotent, and a no-op when the owning `sdkwork-payment` baseline already
  carries the columns. The same statements are appended to the
  `payment-control-plane` module baseline for clean installs; remove the guard
  once the owning repository ships the shape itself.
- `0048_soft_delete_active_unique_indexes.up.sql` makes the
  `iam_user_preference` and `integration_webhook_endpoint` natural keys unique
  among active rows only. Both tables are soft-deleted, so the previous index
  prevented re-creating a deleted webhook `endpoint_code` or preference row.
  The registry now declares `soft_delete_policy: active_unique` and the compiler
  emits the same partial predicate for clean installs.
- `0049_retire_legacy_routing_control_plane.up.sql` completes the routing
  control-plane retirement: it corrects the seeded default group to the
  documented price-first strategy, drops the never-written
  `policy_id`/`profile_id`/`rule_id` decision-log columns, drops the duplicate
  `routing_strategy_code`/`routing_policy_id` group columns, and removes the
  `ai_routing_rule` / `ai_routing_profile` / `ai_routing_policy` /
  `ai_routing_strategy` tables. Runtime strategy selection is the closed
  `UpstreamAccountRoutingStrategy` enum on the group plus the optional
  per-API-key binding override; the retired tables had no reader.
- `0050_converge_routing_strategy_default_and_check.up.sql` converges
  `ai_upstream_account_group.routing_strategy` on existing installations with
  the contract the regenerated baseline already carries: the column default
  becomes `least_cost` and the CHECK enumerates the full closed strategy set.
  Databases installed before the baseline regeneration carry the old
  `weighted` default, so a row inserted without an explicit strategy stored
  `weighted` even though the selector documents price-first as the default.

- `0054_user_model_group_routing.up.sql` creates
  `ai_user_account_group_route`, the user-scoped model → account-group routing
  control plane behind the console "Default groups" page. A scope (`model`,
  `vendor`, or `modality`) is **one-to-many**: it lists several account groups
  ordered by `priority`, and the auth-token open-api channel tries the caller's
  model → vendor → modality rules in order before the account-level default
  group. The `x-sdkwork-account-group` request header can pin a reachable group
  for any model call. The table is soft-deleted with the standard column
  contract and a partial unique index over the scope plus group.

- `0056_data_center_tables.up.sql` forward-fixes the unversioned baseline drift
  that added the ten data-center administration tables (six unused
  design-stage tables were later retired by
  `0088_retire_unused_data_center_tables`; the implemented surface uses
  `dc_data_source`, `dc_table`, `dc_export_job`, and `dc_audit_log`):
  (`dc_workspace`,
  `dc_data_source`, `dc_data_source_credential`,
  `dc_data_source_test_log`, `dc_table`, `dc_table_column`, `dc_dataset`,
  `dc_dataset_field`, `dc_export_job`, `dc_audit_log`) and their indexes to the
  baseline without an incremental migration. Databases installed from an
  earlier baseline never received them, so the `postgres-runtime-schema`
  readiness probe failed closed; the migration provisions them idempotently so
  migrated and fresh-install schemas converge.

- `0055_ai_capability_collections.up.sql` creates the AI capability collection
  plane behind the admin AI-foundation surface (`/admin/collection`):
  `ai_collection_category` (typed taxonomy: `mixed` / `skill` / `mcp` / `agent`
  / `plugin`), `ai_collection` (a named, publishable capability set),
  `ai_collection_item` (ordered skill/MCP/agent/plugin references with a display
  snapshot), and `ai_collection_release` (immutable snapshots of the enabled
  items). Capability
  records stay owned by the sibling Skills/MCP/Agents/Plugins modules; an item
  stores the owning capability key plus a snapshot instead of a cross-schema
  foreign key. Kind, tag-array, config-object, and release-snapshot-array checks
  run in the database; the category-code check also admits the truncated
  `#deleted-<id>` tombstone so soft delete never violates it. The baseline
  carries the same definitions for clean installs.
  Reversible: the down migration drops only these four tables. Design:
  `docs/architecture/tech/TECH-2026-11-28-ai-capability-collections.md`.

- `0075_upstream_account_group_member_supported_models.up.sql` adds
  `supported_models` (JSONB array of `{vendorCode, models}`) to
  `ai_upstream_account_group_member`, reusing the account group
  `supported_models` shape. An empty array means the membership is not
  configured (the group list stays the fallback); a configured membership
  overrides the group declaration for that account in that group. The baseline
  carries the same column for clean installs.

- `0076_upstream_account_group_member_hot_path_indexes.up.sql` adds two partial
  indexes over active memberships: one ordered for the group → account routing
  read and one for the account → group reverse read used by account forms and
  list responses. The membership table stays the single many-to-many authority,
  so groups and accounts both remain independent and can be referenced by many
  rows on the other side. The baseline carries the same indexes for clean
  installs.

- `0077_membership_seat_attribution_fields.up.sql` adds first-class commercial
  membership team-seat attribution columns (`membership_subscription_id`,
  `membership_seat_assignment_id`, `membership_seat_no`,
  `membership_subscription_status`) to `ai_metering_usage`,
  `ai_metering_request_trace`, and `ai_chat_message`, with consistency checks
  and per-seat lookup indexes. Existing rows keep NULL membership fields; new
  admitted organization requests persist the verified seat evidence. The
  baseline carries the same columns, constraints, and indexes for clean installs.

- `0078_usage_request_large_field_details.up.sql` moves large per-record JSON
  payloads into 1:1 detail side tables so list/statistics queries scan narrow
  fact rows: `ai_metering_usage_detail` (pricing/attribution snapshots,
  metadata), `ai_metering_request_trace_detail` (attribution snapshot),
  `cloudrouter_rating_decision_detail` (pricing snapshot, metadata), and
  `ai_runtime_invocation_detail` (request/response/usage JSON, metadata). It
  also adds scalar columns used by list/statistics projections
  (`ai_metering_usage.unit_size`, `cloudrouter_rating_decision.requested_model`,
  `provider_native_model`, `sale_multiplier`), backfills them from existing
  JSONB snapshots, and dual-writes both the legacy main-table columns and the
  new detail rows during the expand phase. A later reviewed contract migration
  drops the legacy columns.

- `0079_membership_seat_attribution_index_hardening.up.sql` backfills the
  membership subscription/seat-assignment ids captured in pre-0077 attribution
  snapshots, converts the membership-seat and enterprise-seat/order indexes on
  `ai_metering_usage`, `ai_metering_request_trace`, and `ai_chat_message` to
  partial indexes over attributed rows only (removing seat-index write
  amplification for personal traffic), and strengthens the membership-seat
  checks against blank ids and orphan `membership_seat_no` /
  `membership_subscription_status` values. The baseline carries the same index
  and check definitions for clean installs.

- `0084_organization_member_attribution_fields.up.sql` adds the nullable
  `organization_member_id` scalar, bounded check, and partial per-member indexes
  to `ai_metering_usage` and `ai_metering_request_trace` so organization-login
  traffic can be attributed and aggregated by verified IAM organization member.
  Existing rows stay NULL; the baseline carries the same schema for clean installs.

- `0086_model_provider_group_name.up.sql` creates
  `ai_model_provider_group_name`, storing one customizable base display name and
  localized locale-to-name map per organization and provider key (with the
  reserved `organization_pool` key for the organization-level client group).
  This decouples client model-group naming from upstream supplier and routing
  account-group names; the baseline carries the same table and indexes.
- `0087_retire_iam_gateway_membership.up.sql` retires and drops the legacy
  `iam_gateway_membership` projection table. It was never populated in
  production and has no runtime reader: Cloud Router billing-subject resolution
  and team-seat admission now read the authoritative IAM
  `iam_organization_membership` directly and project raw organization ids with
  `organization_scope_id`. The baseline no longer materializes the table.
- `0088_retire_unused_data_center_tables.up.sql` drops the six design-stage
  data-center tables that were provisioned by `0056_data_center_tables` but
  never referenced by runtime code: `dc_workspace`,
  `dc_data_source_credential`, `dc_data_source_test_log`, `dc_table_column`,
  `dc_dataset`, and `dc_dataset_field`. The implemented admin data-center
  surface keeps using `dc_data_source`, `dc_table`, `dc_export_job`, and
  `dc_audit_log`; the baseline no longer materializes the retired tables.

- `0089_retire_unwritten_ops_and_snapshot_tables.up.sql` drops the never-written
  legacy projection/telemetry tables whose readers now query authoritative
  facts: `ai_upstream_account_group_metric_snapshot` (API-key used quota is
  computed live from charge lines and legacy usage fallback),
  `ops_referral_stat_snapshot` (referral stats aggregate live from referral
  relations, IAM users, and invite codes), and `ops_metric_snapshot`,
  `ops_gateway_heartbeat`, `ops_alert_event` (admin monitor reads live request
  traces and `ops_gateway_instance` health). All five tables had zero
  production rows and no producer in the workspace; the baseline no longer
  materializes them.

## Historical migrations

Folded into the baseline (`0001_cloudrouter_baseline.sql`) during pre-release
consolidation; the files no longer exist in this directory.

- `0002_ai_request_trace_gateway_attribution.up.sql` is the historical migration
  recorded in existing development lifecycle history.
- `0003_standardize_upstream_supplier_routing.up.sql` migrates the legacy
  provider/site/channel model to supplier/account aggregates. It is an
  irreversible, forward-fix migration that required human review before
  execution because its verified contract phase drops retired legacy tables.
- `0004_add_chat_runtime_schema.up.sql` creates the user-scoped chat transcript,
  context snapshot, runtime invocation, and usage-link authority. It accepts
  either an empty pre-launch schema or the complete folded-baseline shape and
  fails closed when only part of the eight-table contract exists.
- `0005_reconcile_upstream_supplier_routing.up.sql` repairs a partially applied
  `0003` without changing lifecycle history. It backfills canonical supplier and
  account references, retires remaining provider/channel columns and empty
  prototype tables, and fails closed on conflicts, orphan references, or legacy
  fields that still contain data.
- `0006_align_chat_runtime_optional_cost.up.sql` keeps `0004` immutable while
  aligning chat turn and runtime usage costs with the optional decimal contract.
  It performs metadata-only nullability/default changes and replaces the two
  non-negative checks with null-aware constraints.
- `0007_reconcile_canonical_contract_constraints.up.sql` reconciles legacy
  nullability, validated constraints, and soft-delete-aware unique indexes with
  the materialized Cloud Router contract. It fails closed on null, scope, range,
  relationship, or uniqueness violations instead of rewriting business data.
- `0009_account_group_vendor_modalities.up.sql` adds optional model vendor
  binding (`vendor_code`, NULL = not vendor-bound) and the supported modality
  set (`modalities` JSONB array of text/audio/image/video/music) to
  `ai_upstream_account_group`, with a vendor lookup index. It is a
  column-addition-only migration with no row backfill.
- `0014_ops_referral_invite.up.sql` adds the invite-code registration capability
  tables: `ops_referral_invite_code` (per-user referral code),
  `ops_referral_relation` (inviter/invitee binding on invite-code registration),
  and `ops_referral_strategy` (marketing-center referral reward strategy
  configuration). Reward granting is a follow-up phase; relations carry a
  `reward_status` marker only.
- `0044_product_catalog_relation_tables.up.sql` created four Cloud Router-owned
  product-catalog *relation* tables (`commerce_product_spu_category`,
  `commerce_product_category_attribute`, `commerce_product_sku_attribute`,
  `commerce_product_media`) for the Cloud Router admin product-catalog surface.
  It is **retired, not folded**: the surface it served was retired in favour of
  `sdkwork-merchandise`'s backend catalog surface
  (`/backend/v3/api/catalog/*`), which is the system of record for the whole
  `commerce_*` catalog family. Three of the four names (`*_category_attribute`,
  `*_sku_attribute`, `*_media`) were also declared by `sdkwork-merchandise`'s
  baseline with an incompatible column family (TEXT ids here, BIGINT/UUID with
  foreign keys and soft-delete there); because both sides used
  `CREATE TABLE IF NOT EXISTS`, whichever ran first won and the other silently
  no-opped — the same class of defect that `0042` had to clean up for `ai_mcp_*`.
  The retirement landed before any release tag contained this migration, so the
  file was removed under pre-release consolidation instead of shipping a DROP.
  `sdkwork-merchandise` re-provisions its own shapes through its own baseline.
- `0045_price_list_customer_segment.up.sql` projected a `customer_segment`
  column onto `commerce_price_list`, which is owned by `sdkwork-merchandise`.
  It is removed for the same reason: it was a cross-module guard that assumed an
  older sibling baseline and therefore only worked when the sibling had already
  bootstrapped. Cloud Router's own module lifecycle runs before the federated
  commerce modules, so on a clean database the guard ran first and failed on a
  table that did not exist yet. `sdkwork-merchandise`'s baseline carries
  `customer_segment` itself, which is the one authoritative definition.

## Naming

Add SQL files using `{version}_{name}.up.sql` and optional `{version}_{name}.down.sql`.

Example:

```
0005_usage_settlement_index.up.sql
0005_usage_settlement_index.down.sql
```

## Rules

- The baseline in `database/ddl/baseline/postgres/0001_cloudrouter_baseline.sql` represents the initial installed schema.
- Development migrations run only in the shared `sdkwork_ai_dev` database and
  `sdkwork_ai_dev` schema. They must not create, drop, alter, or switch databases
  or schemas.
- Do not replay the baseline over a non-empty shared schema or replace an applied
  migration with a folded-baseline revision. Repair drift through a reviewed
  forward migration while preserving lifecycle history.
- After GA, **do not** change production schema only by regenerating the baseline; add an incremental migration and update the schema registry contract.
- Run `pnpm db:plan` and `pnpm db:drift:check` before merge.
- Production schema upgrades use controlled jobs (`deployments/kubernetes/cloud-router-migration-job.yaml`) with `SDKWORK_CLOUDROUTER_STARTUP_INSTALL_MODE=skip` and `SDKWORK_DATABASE_AUTO_MIGRATE=false`; the startup install switch only governs the idempotent product data bootstrap (catalog projection, routing seed, default pricing plan), never schema migration.
