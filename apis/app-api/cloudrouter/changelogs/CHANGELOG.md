# Cloud Router App API Changelog

## Unreleased

- `modelProviderConfig.retrieve` (`GET /app/v3/api/ai/model_provider_config`) accepts
  an optional `modality` query parameter (`text`/`llm`, `image`, `video`, `audio`,
  `music`). The response's provider model lists are filtered to models whose catalog
  capabilities serve the requested modality, and providers left without models are
  omitted; omitting the parameter keeps the previous all-modality response. The
  content-addressed `version` and `ETag` validator include the requested modality, so
  clients never reuse a cached all-modality or other-modality document.
- `usage.logs.list` (`GET /app/v3/api/ai/usage/logs`) items and their `attribution`
  now expose the verified IAM `organizationMemberId` (nullable, max 64) for
  organization-login traffic, and the query accepts `organization_member_id` to
  filter usage statistics by organization member. Usage facts and request traces
  persist the new scalar `organization_member_id` index.
- Add `modelProviderConfig.retrieve` (`GET /app/v3/api/ai/model_provider_config`) for
  `ORGANIZATION`-login clients; a `TENANT` login is rejected with `40304`. It projects
  the caller organization's enabled upstream suppliers into local model-provider routes
  (`provider`, `providerCode`, `displayName`, `supplierType`, `protocol`, `api`,
  `sortOrder`, `upstreamId`, `apiKey`, `models`) with a content-addressed `version`, `updatedAt`, and
  `ETag`/`If-None-Match` support. Providers without an active supplier account are
  omitted; upstream credentials and account ids are never exposed. Model ids come from
  the supplier allow-list, active group/membership declarations, or the published
  catalog for the supplier's vendors. Each provider carries its own organization-scoped
  `ok-<upstream_id>-<secret>` gateway key: per-upstream routes bind the supplier id,
  while the organization-pool download strategy publishes one provider whose id is the
  organization id, `upstreamId` is `"0"`, and the key routes through the organization's
  default account pool with no supplier binding. `ok-` keys always belong to an
  organization (`organization_id > 0`) and an authenticated organization member
  (`user_id > 0`), authorize only that organization's accounts and bound supplier, and
  bill the organization Token Bank wallet under the standard membership-seat and
  Credits/BYOK rules. The document validator (`ETag`) is isolated per member because
  each member receives their own server-issued key.

- The public app runtime configuration endpoint is now
  `GET /app/v3/api/system/app/runtime` (`app.runtime.retrieve`), replacing the
  site-scoped path and operation name. The response uses the
  `AppRuntimeSettingsResponse` / `AppRuntimeRetrieveResult` schema names. The
  document keeps its shape: application name, logo, icon, favicon,
  ICP/public-security filing information and SEO metadata.

## 0.7.0

- New user-level model routing surface:
  - `routing.modelGroupCatalog.retrieve`
    (`GET /app/v3/api/ai/routing/model_group_catalog`) returns the
    modality → vendor → model catalog with the account groups that can serve
    each model and the caller's effective ordered default groups.
  - `routing.modelGroups.retrieve` (`GET /app/v3/api/ai/routing/model_groups`)
    returns the groups that can serve one model.
  - `routing.modelGroupDefaults.retrieve`
    (`GET /app/v3/api/ai/routing/model_group_defaults`) lists the caller's
    stored rules.
  - `routing.modelGroupDefaults.update`
    (`PUT /app/v3/api/ai/routing/model_group_defaults`) replaces one scope's
    ordered group list (`scope`, `modality`, `vendorCode`, `model`,
    `accountGroups`); an empty list clears the rule. A scope is one-to-many:
    `accountGroups` is an ordered failover list, and `priority` is reported on
    the read surface.

## 0.6.0

- `routing.accountGroups.list` (`/app/v3/api/ai/routing/account_groups`) no
  longer gates signed-out visitors: the operation declares the
  `dual-token-or-anonymous` optional-credential profile so the portal model
  catalog can read group sale multipliers without a portal session. Signed-in
  callers keep their tenant-scoped projection (including per-key `authorized`
  flags); anonymous callers resolve the deployment default tenant
  (`SDKWORK_RTC_HYDRATE_TENANT_ID`, organization 0, no user) with
  `authorized = false` on every group.
- `pricing.rates.list` (`/app/v3/api/ai/pricing/rates`) no longer requires
  authentication: the official pricing catalog read is declared anonymous
  (`security: []`, `x-sdkwork-auth-mode: anonymous`) so portal pricing pages
  render without a portal session. Authenticated callers keep working
  unchanged; `x-sdkwork-required-surface` is dropped for the operation.
- `pricing.rates.list` (`/app/v3/api/ai/pricing/rates`) items gain optional
  model capability fields merged from the sdkwork-models catalog (`ai_model`
  by `catalogKey`): `capabilities`, `inputModalities`, `outputModalities`,
  `usageScopes` (string arrays), `contextTokens`, `maxInputTokens`,
  `maxOutputTokens` (int64 wire strings), and `supportsStreaming`,
  `supportsTools`, `supportsJsonSchema` (booleans). All fields are nullable
  and absent for rates without a matching model capability record.

## 0.5.0

- `routing.requestTraces.list` (`/app/v3/api/ai/routing/request_traces`)
  migrates from offset (`page`/`page_size`/`total`) to keyset cursor mode:
  the query accepts only `cursor` + `page_size` (`page` is rejected), the
  response `pageInfo.mode` is always `cursor` with `hasMore`/`nextCursor`, and
  no `totalItems` is emitted (`PAGINATION_SPEC.md` §6/§12). The store applies a
  scoped `(started_at, id)` backward tuple predicate with `LIMIT page_size + 1`.
  Cursor tokens are opaque base64url payloads; clients must echo
  `pageInfo.nextCursor`.

## 0.4.0

- `SiteRuntimeSettingsResponse` (`site.runtime.retrieve`) gains the optional
  `officialAccountQrCode` and `communityGroupQrCode` `MediaResource` fields so the
  portal footer can render admin-configured QR codes instead of hardcoded images.
  Both fields are nullable and absent until an operator configures them.

## 0.3.0

- App API contract materialized to `cloudrouter-app-api.openapi.json` with SDKWork request context extensions.
- Runtime readiness probes extended for configured Redis dependencies.

## 0.2.x

- Initial app-api domain grouping under `apis/app-api/cloudrouter/`.
