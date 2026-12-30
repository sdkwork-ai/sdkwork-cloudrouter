# Cloud Router Backend API Changelog

## Unreleased

- `system.records.get` (`GET /backend/v3/api/system/records`) items and their
  `attribution` now expose the verified IAM `organizationMemberId` (nullable, max
  64), and the list plus seat summary accept `organization_member_id` to filter
  request/usage statistics by organization member. Usage facts and request traces
  persist the new scalar `organization_member_id` index.
- Upstream account create/update/retrieve/list contracts now expose `billingMode`,
  `billingEnabled` (default `true`), and `organizationId`. `billingEnabled: false`
  keeps the account routable but waives Token Bank holds/debits and customer charges
  (`account_billing_disabled` waiver, zero-charge usage facts); it is independent of
  `billingMode` (`prepay`/`postpay`). Admin account creation requires a positive
  verified organization scope, accepts `organizationId` only as a matching
  assertion, and persists/exposes the account's `organization_id`.
- New `GET/PUT /backend/v3/api/ai/model_provider_settings`
  (`modelProviderSettings.retrieve` / `modelProviderSettings.update`) reads and saves
  the organization client model-provider download strategy
  (`downloadStrategy`: `organization_pool` default, or `per_upstream`). A tenant-level
  caller (`organization_id = 0`) is rejected with `40304`; the setting is persisted in
  `ai_model_provider_setting` and drives the `GET /app/v3/api/ai/model_provider_config`
  provider layout.
- Restored `GET /backend/v3/api/ai/upstream_accounts/{accountId}/credentials/{credentialId}/secret`
  (`upstreamAccounts.credentials.secrets.retrieve`) as an explicit, admin-only
  audited reveal for the account-edit form. List, detail, create, and reactivate
  responses still expose only masked credential metadata; a successful reveal
  writes `ops_audit_log` action `upstream_accounts.credentials.secret.reveal`
  without any secret material.
- `GET /backend/v3/api/ai/upstream_suppliers` accepts `supplier_type`
  (`official` or `relay`) and `vendor_code` filters, and the generated
  TypeScript SDK exposes them as `supplierType` and `vendorCode`.
- New `GET /backend/v3/api/system/records/summaries` (`records.seatSummaries.list`):
  summarizes up to 100 membership team seat assignment ids in one bounded list
  response (`items` + `pageInfo`, `x-sdkwork-max-items: 100`). The Postgres read
  model resolves every requested seat's own traces, user set, request window,
  unresolved denominator, token/point totals and per-currency costs in one SQL
  statement, preserving the requested id order. Console seat rosters now issue
  one batch request per visible page instead of one
  `system.records.summary.retrieve` request per seat row.
- `GET /backend/v3/api/ai/upstream_accounts` (`upstreamAccounts.list`), retrieve,
  create, and update responses now include `hasActiveCredential`, `testPassed`,
  and `lastTestedAt`. `hasActiveCredential` is computed in the same batched query
  as an `EXISTS` over active, unexpired credentials with a non-empty secret;
  `testPassed` and `lastTestedAt` project the account health state's latest
  verification result and timestamp so clients can tell truly usable accounts
  without issuing per-account credential or verification requests.
- The PostgreSQL runtime now runs a periodic upstream account test monitor
  (`SDKWORK_CLOUDROUTER_ACCOUNT_TEST_MONITOR_*`, enabled by default, 15-minute
  interval, bounded batch/timeout) that re-verifies stale active accounts and
  records `testPassed`/`lastTestedAt` through the existing account health state.
- `GET /backend/v3/api/ai/upstream_accounts` (`upstreamAccounts.list`), retrieve,
  create, and update responses now include the account's `memberships` array
  (`id`, `accountGroupId`, `priority`, `routingWeight`, `enabled`, `status`,
  `supportedModels`) alongside `groupIds`, loaded for the whole page in one
  batched query. Console clients assemble account rows and edit forms from the
  account read model instead of issuing one `upstreamAccountGroups.members.list`
  request per group.
- New `POST /backend/v3/api/ai/upstream_suppliers/initialize`
  (`upstreamSuppliers.initialize`) idempotently seeds every bundled official
  vendor supplier plus the SDKWork/BirdCoder/AntDigital and configured
  third-party relay suppliers into the caller's tenant + organization, together
  with each supplier's default `api_key` auth method. Operator fields are never
  overwritten; only empty `default_vendor_code` and `supported_vendor_codes`
  are backfilled from the canonical seed, catalog-owned `protocols` converge to
  the seed definition, a missing or retired default `api_key` auth method is
  restored to its canonical configuration without overwriting an active
  operator configuration, and soft-deleted suppliers are skipped. The response
  reports `total`, `created`, `updated`, and `skipped` counts.
- New `POST /backend/v3/api/ai/upstream_accounts/initialize_defaults`
  (`upstreamAccounts.initializeDefaults`) runs the console's one-click
  initialization for the caller's tenant + organization: it seeds the bundled
  official and SDKWork/BirdCoder/AntDigital relay suppliers, creates the
  official 1.0x modality groups and the per-brand relay 1.0x groups (LLM, video,
  image, music, voice, sound effects), then creates the missing
  `{vendor}-default` official accounts and `{supplier}-default` relay accounts
  bound to those groups. Surface-vendor aliases bind their catalog vendor's
  official groups (Gemini → Google, Kling → Kuaishou, Jimeng/Volcengine →
  ByteDance). Disabled suppliers and groups are not bound, disabled or
  non-1.0x groups do not suppress a fresh active 1.0x group, and soft-deleted
  group/account codes are avoided rather than recreated. The command is
  idempotent under retry and concurrent calls and reports supplier, group and
  account counts.
- New `POST /backend/v3/api/ai/upstream_account_groups/initialize_official`
  (`upstreamAccountGroups.initializeOfficial`) plans and creates the official
  1.0x account groups for every vendor and modality in the sdkwork-models
  catalog. The Rust backend reads the catalog and existing groups, skips
  equivalent active 1.0x groups, resolves code collisions (including disabled
  and soft-deleted group codes), and persists the plan in one transaction.
  `dryRun: true` returns the same plan without writing; the response reports the
  planned, skipped, and created groups. Clients no longer need to loop over
  vendors or call account-group creation per item.

## 0.16.0

- New `ai` admin surface for AI capability collections (tag `ai`, prefix
  `/backend/v3/api/ai/`), managing `ai_collection_category`, `ai_collection`,
  `ai_collection_item`, and `ai_collection_release`:
  - `GET/POST /backend/v3/api/ai/collection_categories` and
    `GET/PATCH/DELETE /backend/v3/api/ai/collection_categories/{categoryId}`
    (`collectionCategories.list/create/retrieve/update/delete`) plus
    `POST /backend/v3/api/ai/collection_categories/defaults`
    (`collectionCategories.defaults.create`): per-workspace categories bound to
    one collection kind. `defaults` idempotently materializes the five built-in
    categories (`general`/`skills`/`mcp`/`agents`/`plugins`); built-in rows are
    read-only. A category that still has collections filed under it returns
    HTTP 409 on delete.
  - `GET/POST /backend/v3/api/ai/collections` and
    `GET/PATCH/DELETE /backend/v3/api/ai/collections/{collectionId}`
    (`collections.list/create/retrieve/update/delete`): a collection is either a
    `mixed` free combination of skill / MCP / agent / plugin capabilities or a
    single-kind collection that accepts only its own capability type.
  - `PUT /backend/v3/api/ai/collections/{collectionId}/items`
    (`collections.items.replace`): replace the ordered capability item set
    (max 200, unique `(capabilityType, capabilityKey)`, JSON-object config up to
    16 KiB, enabled flag).
  - `PUT /backend/v3/api/ai/collections/{collectionId}/status`
    (`collections.status.update`): `published` writes an immutable snapshot of
    the enabled items (`release_no` monotonic per collection) and `archived`
    removes the active release while keeping history. Publishing requires an
    enabled collection with at least one enabled item.
  - `GET /backend/v3/api/ai/collections/{collectionId}/releases`
    (`collections.releases.list`): offset-paginated release history.
- Publish lifecycle: editing content (name, summary, description, icon, tags, or
  the item set) on a published/archived collection resets `publishStatus` to
  `draft` in the same write; filing, visibility, featured, sort, and record
  status changes do not. `q` search covers name, key, summary, description, and
  tags.
- Tags are trimmed, validated, and deduplicated in input order, so the API and
  the admin console store the same tag set. Deletes are soft deletes that
  truncate the original key/code to 100 characters and append a
  `#deleted-<id>` tombstone, keeping the value inside `VARCHAR(128)` and making
  the original key/code immediately reusable. Ids are int64 decimal strings,
  lists use `{items, pageInfo}` with `page_size` capped at 200, and errors use
  `ProblemDetail` (404 for missing collections/categories, 409 for duplicate
  key/code or an in-use category). The `@sdkwork/cloudrouter-backend-sdk`
  TypeScript package exposes `client.ai.collections` and
  `client.ai.collectionCategories`.

## 0.15.0

- New `pricing` admin surface for the billing/rating engine (tag `pricing`, prefix
  `/backend/v3/api/pricing/`):
  - `GET/POST /backend/v3/api/pricing/plans` and `GET/PATCH /backend/v3/api/pricing/plans/{planId}`
    (`plans.list/create/retrieve/update`): manage pricing plans against
    `cloudrouter_pricing_plan` — plan code/name, base price side, currency, rounding
    mode, minimum charge amount, effective window, and status. `fallbackPolicy` is
    fixed to `fail_closed` server-side.
  - `GET/POST /backend/v3/api/pricing/rate_cards` and
    `PATCH/DELETE /backend/v3/api/pricing/rate_cards/{rateCardId}`
    (`rateCards.list/create/update/delete`): bind a pricing plan to a subject
    (`default`/`api_key`/`account_group`/`account`/`user`/`organization`, exactly one
    of `subjectId`/`subjectCode`) with priority and effective window against
    `cloudrouter_account_rate_card`.
  - `GET/POST /backend/v3/api/pricing/rules` and
    `PATCH/DELETE /backend/v3/api/pricing/rules/{ruleId}`
    (`rules.list/create/update/delete`): configure plan-level pricing rules against
    `cloudrouter_pricing_rule` — `multiplier_markup` (multiplier + markup amount) or
    `unit_price_override`, optional product/operation/meter/provider/region/catalog
    scoping, priority and effective window.
- All mutations are dual-token admin operations with tenant/org SQL isolation, offset
  pagination (`page`/`page_size`, max 200), decimal-string money fields (at most 6
  fractional digits), int64-string ids, and `ops_audit_log` write-audit entries.
  Rate cards and rules are soft-deleted (`deleted_at`); plans have no delete
  operation — deactivate via status. Referencing a missing pricing plan returns
  HTTP 404; duplicate `plan_code`/`rule_code`/subject bindings return HTTP 409.
- The `pricing` tag/domain is added to the contract manifest tooling; the
  `@sdkwork/cloudrouter-backend-sdk` TypeScript package exposes
  `client.pricing.plans|rateCards|rules` operations.

## 0.14.0

- `AdminRechargeSettings.basePointsPerCny`, `RechargeSettingsUpdateRequest.basePointsPerCny`,
  and the `currencyToCnyRates` value pattern tighten from `{1,8}` to `{1,6}` fractional
  digits, matching the backend `normalize_decimal_string` validation and the i128
  fixed-point compute path (scale 6). `AdminRechargePackage.priceAmount` and
  `RechargePackageMutationRequest.priceAmount` tighten from `{1,8}` to `{1,2}`,
  matching the cents-based money storage. The frontend field contracts,
  `generated/openapi` snapshots, and the `@sdkwork/cloudrouter-backend-sdk` TypeScript
  package are regenerated from the same authority; no client payloads change shape
  (values remain decimal strings).
- Recharge settings now reject non-positive values: `basePointsPerCny` and every
  `currencyToCnyRates` rate must be greater than zero (HTTP 400), aligning with the
  withdrawal exchange rate's `1..1_000_000` range validation.
- The recharge settings payload is promoted out of the `commerce_exchange_rule.remark`
  JSON blob into structured storage: a `base_currency_code` column plus the
  `commerce_exchange_currency_rate` child table (`rule_id`, `currency_code`, `rate`),
  both SQL-enforced (3-letter uppercase code, positive decimal with at most 6
  fractional digits). The `0011` and `0012` order database migrations add the
  constraints, migrate existing JSON payloads, and clear the legacy blob from
  `remark`; `remark` is now a plain free-text note.

## 0.13.0

- `AdminSiteSettingsResponse` and `AdminSiteSettingsUpdateRequest` gain the optional
  `officialAccountQrCode` and `communityGroupQrCode` `MediaResource` fields: operators
  configure the homepage footer QR codes through `site.settings.update` (URL-based
  `external_url` media, same validation as `logo`/`icon`/`favicon`), and the portal
  footer renders a QR card only when the field is configured. Values persist in the
  `ops_config_snapshot` JSONB payload; no schema migration is required.

## 0.12.0

- `AdminRechargePackage` gains the `discount` integer (1-100): the discount rate percentage, where `100` means no discount and `90` means the customer pays 90 percent of the price. The value is stored per package and exposed in the catalog; it does not affect the granted-points computation (`grantAmount`/`points` still derive from `priceAmount`).
- `RechargePackageMutationRequest` gains the required `discount` integer (1-100) so create and update flows configure the discount rate. The `0010` database migration adds the `discount` column with a `100` default and a 1-100 CHECK constraint on `commerce_recharge_package`.

- `PATCH /backend/v3/api/payments/providers/{providerId}` (`providers.update`) is now part of the contract and the generated SDK: the backend handler existed but the operation was never materialized into the OpenAPI authority, so admin UIs could not call it through `@sdkwork/cloudrouter-backend-sdk`. `sortOrder` is transported as a string per the OpenAPI int64-safe convention.

## 0.11.0

- `PATCH /backend/v3/api/storage/providers/{providerId}` (`oss.providers.update`)
  now accepts optional provider profile fields alongside the mandatory
  `status`/`reason`: `name`, `endpointUrl`, `region`, `credentialRef`,
  `pathStyleEnabled`, `supportsMultipart`, `supportsLifecycle`, and
  `supportsObjectLock`. Absent fields keep their current values; a mandatory
  `reason` is recorded in `ops_audit_log` (`storage.provider.update`) so every
  mutation keeps an audit trail. Existing clients that only send
  `status`/`reason` remain compatible.
- Added `DELETE /backend/v3/api/storage/providers/{providerId}`
  (`oss.providers.delete`): removes an unreferenced storage provider after
  checking `object_bucket`; deleting a provider that is still referenced by
  buckets fails with a `409` conflict that names the bucket count. Successful
  deletes are recorded in `ops_audit_log` (`storage.provider.delete`).

## 0.10.0

- Added `PATCH /backend/v3/api/payments/providers/{providerId}`
  (`payments.providers.update`): operators can edit a payment provider's
  display name, localized display names (`displayNameI18n`), sort order, and
  status (`active | inactive | disabled`). A mandatory `reason` is recorded in
  `ops_audit_log` (`payments.provider.update`) so every mutation keeps an
  audit trail; updates are scoped to the operator's tenant and organization
  (including `organization_id = '0'` platform rows, matching the list query).
  The admin payment center exposes Edit plus Enable/Disable row actions gated
  by the new `commerce.payments.providers.update` permission.

## 0.9.0

- Removed `GET /backend/v3/api/ai/upstream_accounts/{accountId}/credentials/{credentialId}/secret`
  (`upstreamAccounts.credentials.secret.retrieve`): upstream credential material is write-only
  per the PRD and is never rehydrated through read APIs. Credential rotation still accepts a new
  secret through `upstreamAccounts.credentials.create`; the credential list exposes masked
  metadata only.
- `PageInfo.totalItems` is now declared with `format: int64` and `x-sdkwork-int64-string: true`
  (API_SPEC §16.6) so generated SDKs keep the value as an exact string.
- `ProblemDetail.instance` is now a required member (API_SPEC §15.2) alongside
  `type`, `title`, `status`, `code`, and `traceId`.
- Nested collection endpoints (`upstreamAccountGroups.members.list`, `upstreamAccountGroups.resources.list`,
  `upstreamAccounts.resources.list`, `upstreamSuppliers.authMethods.list`, `upstreamSuppliers.endpoints.list`,
  `upstreamSuppliers.resources.list`) declare `x-sdkwork-max-items: 200`: they are bounded-by-design
  collections (PAGINATION_SPEC §11) whose store queries fail closed above the documented ceiling.

## 0.7.0

- `UpstreamAccountGroup` gains the read-only `isDefault` boolean flag: exactly one group per tenant and organization scope is the default group.
- `UpdateUpstreamAccountGroupRequest` gains the optional `isDefault` boolean: setting `true` promotes the group to the single default and clears the previous default in the same transaction; setting `false` is rejected because exactly one default must exist. Deleting the default group is rejected with a conflict.
- The seeded `standard-group` is now named `账号默认分组` in both `zh-CN` and `en-US` and is seeded as the default group; the `0020` database migration adds the `is_default` column with a partial unique index per tenant and organization scope.

## 0.6.0

- `CreateUpstreamAccountGroupRequest.groupCode` is now optional; the backend auto-generates a unique code (`group-<16-hex>`) when omitted, so admin UIs no longer require manual entry.

## 0.5.0

- `UpstreamAccountGroup.groupType` is now a content-category enum: `mixed | llm | image | video | audio | music | other`. The legacy `shared | dedicated` values are removed; the create default is `mixed`, and legacy rows are normalized to `mixed` by the `0016` database migration, which also adds a CHECK constraint at the database level.

## 0.4.0

- `CreateUpstreamAccountRequest.accountCode` is now optional; the backend auto-generates a unique code (`account-<16-hex>`) when omitted, so admin UIs no longer require manual entry.
- `CreateUpstreamAccountRequest` gains an optional write-only `apiKey` field: when provided, the initial credential is created atomically with the account in the same transaction and under the same idempotency key.
- New account-level resource binding endpoints: `GET/PUT /backend/v3/api/ai/upstream_accounts/{accountId}/resources` to configure per-account linked resources or resource groups (PUT full-replace with If-Match version control).
- New `ai_upstream_account_resource` table: per-account resource/resource-group bindings (grant_type allow/deny, priority, effective windows, soft delete). Runtime routing applies the intersection of group, supplier, and account scopes; accounts without bindings keep their previous behavior.

## 0.3.0

- Backend API contract materialized to `cloudrouter-backend-api.openapi.json` with SDKWork request context extensions.
- Admin and management surfaces aligned to generated `@sdkwork/cloudrouter-backend-sdk`.

## 0.2.x

- Initial backend-api domain grouping under `apis/backend-api/cloudrouter/`.
