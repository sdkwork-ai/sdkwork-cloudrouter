# cloudrouter-backend-sdk

SDKWork Cloud Router backend API SDK.

This directory is the SDK family workspace for one OpenAPI surface. Language SDKs live under this family root instead of directly under `sdks/`.

## Workspace Layout

- Authority contract: `openapi/cloudrouter-backend-sdk.openapi.json`
- Derived sdkgen contract: `openapi/cloudrouter-backend-sdk.sdkgen.json` (synchronized artifact, not a generation source)
- SDK generation input: `openapi/cloudrouter-backend-sdk.openapi.json`
- Assembly snapshot: `sdk-manifest.json`
- TypeScript workspace: `cloudrouter-backend-sdk-typescript`
- TypeScript generated output: `cloudrouter-backend-sdk-typescript/generated/server-openapi`
- Other generated outputs: `<family>-<language>/generated/server-openapi`
- Family generator: `bin/generate-sdk.mjs`
- Family verifier: `bin/verify-sdk.mjs`

## Official Languages

- `typescript`
- `flutter`
- `rust`
- `java`
- `csharp`
- `swift`
- `kotlin`
- `go`
- `python`

## TypeScript

The materialized TypeScript package is `@sdkwork/cloudrouter-backend-sdk` and lives under `cloudrouter-backend-sdk-typescript/generated/server-openapi`. The `cloudrouter-backend-sdk-typescript` directory is the language workspace boundary.

TypeScript is the workspace dependency consumed by the portal. Other languages are generated under their own language workspace and use `generated/server-openapi` as the generator-owned transport boundary.

## SDK Dependency Contract

This SDK family is owner-only. Dependency-owned routes are consumed through declared
`sdkDependencies` and must not be regenerated into this transport SDK.

| Workspace | Role | Mode | API prefix | Generated transport policy |
| --- | --- | --- | --- | --- |
| `sdkwork-iam-backend-sdk` | `appbase-backend-management-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-models-backend-sdk` | `models-backend-catalog-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-membership-backend-sdk` | `membership-backend-management-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-payment-backend-sdk` | `payment-backend-management-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-promotion-backend-sdk` | `promotion-backend-management-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-partner-backend-sdk` | `partner-backend-management-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-community-backend-sdk` | `community-backend-management-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-log-backend-sdk` | `log-backend-management-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-drive-backend-sdk` | `drive-backend-management-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-messaging-backend-sdk` | `messaging-backend-management-capability` | `consumer-sdk` | `/backend/v3/api` | `generatedTransportImportPolicy: forbidden` |

Package names:

- `sdkwork-iam-backend-sdk`
- `typescript`: `@sdkwork/iam-backend-sdk`
- `flutter`: `sdkwork_iam_backend_sdk`
- `rust`: `sdkwork-iam-backend-sdk`
- `java`: `com.sdkwork:sdkwork-iam-backend-sdk`
- `csharp`: `SDKWork.Appbase.BackendSdk`
- `swift`: `sdkwork-iam-backend-sdk`
- `kotlin`: `com.sdkwork:sdkwork-iam-backend-sdk`
- `go`: `github.com/sdkwork/sdkwork-iam-backend-sdk`
- `python`: `sdkwork-iam-backend-sdk`
- `sdkwork-models-backend-sdk`
- `typescript`: `@sdkwork/models-backend-sdk`
- `rust`: `sdkwork-models-backend-sdk`
- `java`: `com.sdkwork:sdkwork-models-backend-sdk`
- `go`: `github.com/sdkwork/sdkwork-models-backend-sdk`
- `python`: `sdkwork-models-backend-sdk`
- `sdkwork-membership-backend-sdk`
- `typescript`: `@sdkwork/membership-backend-sdk`
- `sdkwork-payment-backend-sdk`
- `typescript`: `@sdkwork/payment-backend-sdk`
- `sdkwork-promotion-backend-sdk`
- `typescript`: `@sdkwork/promotion-backend-sdk`
- `sdkwork-partner-backend-sdk`
- `typescript`: `@sdkwork/partner-backend-sdk`
- `sdkwork-community-backend-sdk`
- `typescript`: `@sdkwork/community-backend-sdk`
- `sdkwork-log-backend-sdk`
- `typescript`: `@sdkwork/log-backend-sdk`
- `sdkwork-drive-backend-sdk`
- `typescript`: `@sdkwork/drive-backend-sdk`
- `sdkwork-messaging-backend-sdk`
- `typescript`: `@sdkwork/messaging-backend-sdk`

Regenerate this SDK family from the project root:

```bash
node ./sdks/cloudrouter-backend-sdk/bin/generate-sdk.mjs
```

Regenerate selected languages:

```bash
node ./sdks/cloudrouter-backend-sdk/bin/generate-sdk.mjs --language typescript --language flutter
```

Verify this SDK family from the project root:

```bash
node ./sdks/cloudrouter-backend-sdk/bin/verify-sdk.mjs
```

<!-- sdkwork:sdk-docs:start -->
<!-- sdkwork-docs:hash=005d8aa22eebfb19a0ed3a77bde5b9f450fd305610cc2793ee4a8c4342c3cb8a template=1 -->
## SDK Capability Reference (Generated)

> Generated from `sdk-manifest.json`, `specs/component.spec.json`, and the family OpenAPI contract by `sdkwork-specs/tools/sync-sdk-docs.mjs`. Do not edit this block by hand; run the sync command after regenerating the SDK.

### Contract

| Fact | Value |
| --- | --- |
| Title | SDKWork Cloud Router backend API SDK |
| SDK family | `cloudrouter-backend-sdk` |
| SDK owner | `sdkwork-cloudrouter` |
| API authority | `sdkwork-cloudrouter.backend` |
| Surface | `backend-api` |
| API prefix | `/backend/v3/api` |
| Protocol | `http-openapi` |
| Auth | dual-token |
| Primary client | `SdkworkBackendClient` |
| License | `AGPL-3.0-or-later` |

### Resource Operations

| Resource | Action | HTTP | Auth | Call path | Summary |
| --- | --- | --- | --- | --- | --- |
| `ai.collectionCategories` | `list` | `GET /backend/v3/api/ai/collection_categories` | dual-token | `ai.collectionCategories.list` | List collection categories |
| `ai.collectionCategories` | `create` | `POST /backend/v3/api/ai/collection_categories` | dual-token | `ai.collectionCategories.create` | Create collection category |
| `ai.collectionCategories.defaults` | `create` | `POST /backend/v3/api/ai/collection_categories/defaults` | dual-token | `ai.collectionCategories.defaults.create` | Initialize collection categories |
| `ai.collectionCategories` | `update` | `PATCH /backend/v3/api/ai/collection_categories/{categoryId}` | dual-token | `ai.collectionCategories.update` | Update collection category |
| `ai.collectionCategories` | `delete` | `DELETE /backend/v3/api/ai/collection_categories/{categoryId}` | dual-token | `ai.collectionCategories.delete` | Delete collection category |
| `ai.collections` | `list` | `GET /backend/v3/api/ai/collections` | dual-token | `ai.collections.list` | List collections |
| `ai.collections` | `create` | `POST /backend/v3/api/ai/collections` | dual-token | `ai.collections.create` | Create collection |
| `ai.collections` | `retrieve` | `GET /backend/v3/api/ai/collections/{collectionId}` | dual-token | `ai.collections.retrieve` | Get collection |
| `ai.collections` | `update` | `PATCH /backend/v3/api/ai/collections/{collectionId}` | dual-token | `ai.collections.update` | Update collection |
| `ai.collections` | `delete` | `DELETE /backend/v3/api/ai/collections/{collectionId}` | dual-token | `ai.collections.delete` | Delete collection |
| `ai.collections.items` | `update` | `PUT /backend/v3/api/ai/collections/{collectionId}/items` | dual-token | `ai.collections.items.update` | Replace collection items |
| `ai.collections.releases` | `list` | `GET /backend/v3/api/ai/collections/{collectionId}/releases` | dual-token | `ai.collections.releases.list` | List collection releases |
| `ai.collections.status` | `update` | `PUT /backend/v3/api/ai/collections/{collectionId}/status` | dual-token | `ai.collections.status.update` | Update collection status |
| `ai.modelProviderSettings` | `retrieve` | `GET /backend/v3/api/ai/model_provider_settings` | dual-token | `ai.modelProviderSettings.retrieve` | List model provider settings |
| `ai.modelProviderSettings` | `update` | `PUT /backend/v3/api/ai/model_provider_settings` | dual-token | `ai.modelProviderSettings.update` | Update model provider settings |
| `ai.upstreamAccountGroupTags` | `list` | `GET /backend/v3/api/ai/upstream_account_group_tags` | dual-token | `ai.upstreamAccountGroupTags.list` | List upstream account group tags |
| `ai.upstreamAccountGroupTags` | `create` | `POST /backend/v3/api/ai/upstream_account_group_tags` | dual-token | `ai.upstreamAccountGroupTags.create` | Create upstream account group tag |
| `ai.upstreamAccountGroupTags` | `update` | `PATCH /backend/v3/api/ai/upstream_account_group_tags/{accountGroupTagId}` | dual-token | `ai.upstreamAccountGroupTags.update` | Update upstream account group tag |
| `ai.upstreamAccountGroupTags` | `delete` | `DELETE /backend/v3/api/ai/upstream_account_group_tags/{accountGroupTagId}` | dual-token | `ai.upstreamAccountGroupTags.delete` | Delete upstream account group tag |
| `ai.upstreamAccountGroups` | `list` | `GET /backend/v3/api/ai/upstream_account_groups` | dual-token | `ai.upstreamAccountGroups.list` | List upstream account groups |
| `ai.upstreamAccountGroups` | `create` | `POST /backend/v3/api/ai/upstream_account_groups` | dual-token | `ai.upstreamAccountGroups.create` | Create upstream account group |
| `ai.upstreamAccountGroups` | `initializationPreview` | `POST /backend/v3/api/ai/upstream_account_groups/initialization_preview` | dual-token | `ai.upstreamAccountGroups.initializationPreview` | Preview upstream account group initialization |
| `ai.upstreamAccountGroups` | `initializeOfficial` | `POST /backend/v3/api/ai/upstream_account_groups/initialize_official` | dual-token | `ai.upstreamAccountGroups.initializeOfficial` | Initialize official upstream account groups |
| `ai.upstreamAccountGroups` | `retrieve` | `GET /backend/v3/api/ai/upstream_account_groups/{accountGroupId}` | dual-token | `ai.upstreamAccountGroups.retrieve` | Get upstream account group |
| `ai.upstreamAccountGroups` | `update` | `PATCH /backend/v3/api/ai/upstream_account_groups/{accountGroupId}` | dual-token | `ai.upstreamAccountGroups.update` | Update upstream account group |
| `ai.upstreamAccountGroups` | `delete` | `DELETE /backend/v3/api/ai/upstream_account_groups/{accountGroupId}` | dual-token | `ai.upstreamAccountGroups.delete` | Delete upstream account group |
| `ai.upstreamAccountGroups.members` | `list` | `GET /backend/v3/api/ai/upstream_account_groups/{accountGroupId}/members` | dual-token | `ai.upstreamAccountGroups.members.list` | List upstream account group members |
| `ai.upstreamAccountGroups.members` | `update` | `PUT /backend/v3/api/ai/upstream_account_groups/{accountGroupId}/members` | dual-token | `ai.upstreamAccountGroups.members.update` | Update upstream account group members |
| `ai.upstreamAccountGroups.prices` | `list` | `GET /backend/v3/api/ai/upstream_account_groups/{accountGroupId}/prices` | dual-token | `ai.upstreamAccountGroups.prices.list` | List upstream account group prices |
| `ai.upstreamAccountGroups.prices` | `update` | `PUT /backend/v3/api/ai/upstream_account_groups/{accountGroupId}/prices` | dual-token | `ai.upstreamAccountGroups.prices.update` | Update upstream account group prices |
| `ai.upstreamAccountGroups.resources` | `list` | `GET /backend/v3/api/ai/upstream_account_groups/{accountGroupId}/resources` | dual-token | `ai.upstreamAccountGroups.resources.list` | List upstream account group resources |
| `ai.upstreamAccountGroups.resources` | `update` | `PUT /backend/v3/api/ai/upstream_account_groups/{accountGroupId}/resources` | dual-token | `ai.upstreamAccountGroups.resources.update` | Update upstream account group resources |
| `ai.upstreamAccountGroups` | `explain` | `POST /backend/v3/api/ai/upstream_account_groups/{accountGroupId}/route_explain` | dual-token | `ai.upstreamAccountGroups.explain` | Explain upstream account group route |
| `ai.upstreamAccounts` | `list` | `GET /backend/v3/api/ai/upstream_accounts` | dual-token | `ai.upstreamAccounts.list` | List upstream accounts |
| `ai.upstreamAccounts` | `create` | `POST /backend/v3/api/ai/upstream_accounts` | dual-token | `ai.upstreamAccounts.create` | Create upstream account |
| `ai.upstreamAccounts` | `discoverModels` | `POST /backend/v3/api/ai/upstream_accounts/discover_models` | dual-token | `ai.upstreamAccounts.discoverModels` | Discover upstream account models |
| `ai.upstreamAccounts` | `initializeDefaults` | `POST /backend/v3/api/ai/upstream_accounts/initialize_defaults` | dual-token | `ai.upstreamAccounts.initializeDefaults` | Initialize default upstream accounts |
| `ai.upstreamAccounts` | `retrieve` | `GET /backend/v3/api/ai/upstream_accounts/{accountId}` | dual-token | `ai.upstreamAccounts.retrieve` | Get upstream account |
| `ai.upstreamAccounts` | `update` | `PATCH /backend/v3/api/ai/upstream_accounts/{accountId}` | dual-token | `ai.upstreamAccounts.update` | Update upstream account |
| `ai.upstreamAccounts` | `delete` | `DELETE /backend/v3/api/ai/upstream_accounts/{accountId}` | dual-token | `ai.upstreamAccounts.delete` | Delete upstream account |
| `ai.upstreamAccounts.credentials` | `list` | `GET /backend/v3/api/ai/upstream_accounts/{accountId}/credentials` | dual-token | `ai.upstreamAccounts.credentials.list` | List upstream account credentials |
| `ai.upstreamAccounts.credentials` | `create` | `POST /backend/v3/api/ai/upstream_accounts/{accountId}/credentials` | dual-token | `ai.upstreamAccounts.credentials.create` | Create upstream account credential |
| `ai.upstreamAccounts.credentials` | `delete` | `DELETE /backend/v3/api/ai/upstream_accounts/{accountId}/credentials/{credentialId}` | dual-token | `ai.upstreamAccounts.credentials.delete` | Delete upstream account credential |
| `ai.upstreamAccounts.credentials` | `reactivate` | `POST /backend/v3/api/ai/upstream_accounts/{accountId}/credentials/{credentialId}/reactivate` | dual-token | `ai.upstreamAccounts.credentials.reactivate` | Reactivate upstream account credential |
| `ai.upstreamAccounts.credentials.secrets` | `retrieve` | `GET /backend/v3/api/ai/upstream_accounts/{accountId}/credentials/{credentialId}/secret` | dual-token | `ai.upstreamAccounts.credentials.secrets.retrieve` | Reveal upstream account credential secret |
| `ai.upstreamAccounts.resources` | `list` | `GET /backend/v3/api/ai/upstream_accounts/{accountId}/resources` | dual-token | `ai.upstreamAccounts.resources.list` | List upstream account resources |
| `ai.upstreamAccounts.resources` | `update` | `PUT /backend/v3/api/ai/upstream_accounts/{accountId}/resources` | dual-token | `ai.upstreamAccounts.resources.update` | Update upstream account resources |
| `ai.upstreamAccounts` | `verify` | `POST /backend/v3/api/ai/upstream_accounts/{accountId}/verify` | dual-token | `ai.upstreamAccounts.verify` | Verify upstream account |
| `ai.upstreamResourceCatalog` | `retrieve` | `GET /backend/v3/api/ai/upstream_resource_catalog` | dual-token | `ai.upstreamResourceCatalog.retrieve` | List upstream resource catalog |
| `ai.upstreamSuppliers` | `list` | `GET /backend/v3/api/ai/upstream_suppliers` | dual-token | `ai.upstreamSuppliers.list` | List upstream suppliers |
| `ai.upstreamSuppliers` | `create` | `POST /backend/v3/api/ai/upstream_suppliers` | dual-token | `ai.upstreamSuppliers.create` | Create upstream supplier |
| `ai.upstreamSuppliers` | `initialize` | `POST /backend/v3/api/ai/upstream_suppliers/initialize` | dual-token | `ai.upstreamSuppliers.initialize` | Initialize upstream suppliers |
| `ai.upstreamSuppliers` | `retrieve` | `GET /backend/v3/api/ai/upstream_suppliers/{supplierId}` | dual-token | `ai.upstreamSuppliers.retrieve` | Get upstream supplier |
| `ai.upstreamSuppliers` | `update` | `PATCH /backend/v3/api/ai/upstream_suppliers/{supplierId}` | dual-token | `ai.upstreamSuppliers.update` | Update upstream supplier |
| `ai.upstreamSuppliers` | `delete` | `DELETE /backend/v3/api/ai/upstream_suppliers/{supplierId}` | dual-token | `ai.upstreamSuppliers.delete` | Delete upstream supplier |
| `ai.upstreamSuppliers.authMethods` | `list` | `GET /backend/v3/api/ai/upstream_suppliers/{supplierId}/auth_methods` | dual-token | `ai.upstreamSuppliers.authMethods.list` | List upstream supplier auth methods |
| `ai.upstreamSuppliers.authMethods` | `update` | `PUT /backend/v3/api/ai/upstream_suppliers/{supplierId}/auth_methods` | dual-token | `ai.upstreamSuppliers.authMethods.update` | Update upstream supplier auth methods |
| `ai.upstreamSuppliers.endpoints` | `list` | `GET /backend/v3/api/ai/upstream_suppliers/{supplierId}/endpoints` | dual-token | `ai.upstreamSuppliers.endpoints.list` | List upstream supplier endpoints |
| `ai.upstreamSuppliers.endpoints` | `update` | `PUT /backend/v3/api/ai/upstream_suppliers/{supplierId}/endpoints` | dual-token | `ai.upstreamSuppliers.endpoints.update` | Update upstream supplier endpoints |
| `ai.upstreamSuppliers.recharge` | `retrieve` | `GET /backend/v3/api/ai/upstream_suppliers/{supplierId}/recharge` | dual-token | `ai.upstreamSuppliers.recharge.retrieve` | Get upstream supplier recharge |
| `ai.upstreamSuppliers.recharge.coupons` | `redeem` | `POST /backend/v3/api/ai/upstream_suppliers/{supplierId}/recharge/coupons/redeem` | dual-token | `ai.upstreamSuppliers.recharge.coupons.redeem` | Redeem upstream supplier recharge coupon |
| `ai.upstreamSuppliers.recharge.orders` | `create` | `POST /backend/v3/api/ai/upstream_suppliers/{supplierId}/recharge/orders` | dual-token | `ai.upstreamSuppliers.recharge.orders.create` | Create upstream supplier recharge order |
| `ai.upstreamSuppliers.recharge.orders` | `retrieve` | `GET /backend/v3/api/ai/upstream_suppliers/{supplierId}/recharge/orders/{orderId}` | dual-token | `ai.upstreamSuppliers.recharge.orders.retrieve` | Get upstream supplier recharge order |
| `ai.upstreamSuppliers.recharge.subscriptions.orders` | `create` | `POST /backend/v3/api/ai/upstream_suppliers/{supplierId}/recharge/subscriptions/orders` | dual-token | `ai.upstreamSuppliers.recharge.subscriptions.orders.create` | Create upstream supplier recharge subscription order |
| `ai.upstreamSuppliers.recharge.subscriptions.orders` | `retrieve` | `GET /backend/v3/api/ai/upstream_suppliers/{supplierId}/recharge/subscriptions/orders/{orderId}` | dual-token | `ai.upstreamSuppliers.recharge.subscriptions.orders.retrieve` | Get upstream supplier recharge subscription order |
| `ai.upstreamSuppliers.recharge.subscriptions.plans` | `retrieve` | `GET /backend/v3/api/ai/upstream_suppliers/{supplierId}/recharge/subscriptions/plans` | dual-token | `ai.upstreamSuppliers.recharge.subscriptions.plans.retrieve` | List upstream supplier recharge subscription plans |
| `ai.upstreamSuppliers.resources` | `list` | `GET /backend/v3/api/ai/upstream_suppliers/{supplierId}/resources` | dual-token | `ai.upstreamSuppliers.resources.list` | List upstream supplier resources |
| `ai.upstreamSuppliers.resources` | `update` | `PUT /backend/v3/api/ai/upstream_suppliers/{supplierId}/resources` | dual-token | `ai.upstreamSuppliers.resources.update` | Update upstream supplier resources |
| `billing.exchangeRules` | `list` | `GET /backend/v3/api/billing/exchange_rules` | dual-token | `billing.exchangeRules.list` | List |
| `billing.exchangeRules` | `update` | `PUT /backend/v3/api/billing/exchange_rules` | dual-token | `billing.exchangeRules.update` | Update |
| `billing.rechargeRecords` | `list` | `GET /backend/v3/api/billing/recharges/records` | dual-token | `billing.rechargeRecords.list` | List recharge records |
| `billing.rechargeRecords` | `retrieve` | `GET /backend/v3/api/billing/recharges/records/{orderNo}` | dual-token | `billing.rechargeRecords.retrieve` | List recharge record |
| `billing.referralStrategies` | `list` | `GET /backend/v3/api/billing/referral_strategies` | dual-token | `billing.referralStrategies.list` | List referral strategies |
| `billing.referralStrategies` | `create` | `POST /backend/v3/api/billing/referral_strategies` | dual-token | `billing.referralStrategies.create` | Create referral strategy |
| `billing.referralStrategies` | `retrieve` | `GET /backend/v3/api/billing/referral_strategies/{strategyId}` | dual-token | `billing.referralStrategies.retrieve` | Retrieve referral strategy |
| `billing.referralStrategies` | `update` | `PATCH /backend/v3/api/billing/referral_strategies/{strategyId}` | dual-token | `billing.referralStrategies.update` | Update referral strategy |
| `billing.referralStrategies` | `delete` | `DELETE /backend/v3/api/billing/referral_strategies/{strategyId}` | dual-token | `billing.referralStrategies.delete` | Delete referral strategy |
| `billing.referralRelations` | `list` | `GET /backend/v3/api/billing/referrals/relations` | dual-token | `billing.referralRelations.list` | List referral relations |
| `billing.referralStats` | `list` | `GET /backend/v3/api/billing/referrals/stats` | dual-token | `billing.referralStats.list` | List referral stats |
| `datacenter.dataCenterAudits` | `list` | `GET /backend/v3/api/datacenter/audits` | dual-token | `datacenter.dataCenterAudits.list` | List audits |
| `datacenter.dataSources` | `list` | `GET /backend/v3/api/datacenter/data_sources` | dual-token | `datacenter.dataSources.list` | List sources |
| `datacenter.dataCenterExports` | `list` | `GET /backend/v3/api/datacenter/exports` | dual-token | `datacenter.dataCenterExports.list` | List exports |
| `datacenter.overview` | `retrieve` | `GET /backend/v3/api/datacenter/overview` | dual-token | `datacenter.overview.retrieve` | List overview |
| `datacenter.dataCenterTables` | `list` | `GET /backend/v3/api/datacenter/tables` | dual-token | `datacenter.dataCenterTables.list` | List tables |
| `payments.providers` | `list` | `GET /backend/v3/api/payments/providers` | dual-token | `payments.providers.list` | Backend payments providers list |
| `payments.providers` | `update` | `PATCH /backend/v3/api/payments/providers/{providerId}` | dual-token | `payments.providers.update` | Backend payment providers update |
| `pricing.defaultRegions` | `list` | `GET /backend/v3/api/pricing/default_regions` | dual-token | `pricing.defaultRegions.list` | List pricing default regions |
| `pricing.defaultRegions` | `create` | `POST /backend/v3/api/pricing/default_regions` | dual-token | `pricing.defaultRegions.create` | Create pricing default region |
| `pricing.defaultRegions` | `update` | `PATCH /backend/v3/api/pricing/default_regions/{defaultRegionId}` | dual-token | `pricing.defaultRegions.update` | Update pricing default region |
| `pricing.defaultRegions` | `delete` | `DELETE /backend/v3/api/pricing/default_regions/{defaultRegionId}` | dual-token | `pricing.defaultRegions.delete` | Delete pricing default region |
| `pricing.officialProducts` | `list` | `GET /backend/v3/api/pricing/official_products` | dual-token | `pricing.officialProducts.list` | List admin official pricing products |
| `pricing.officialRates` | `list` | `GET /backend/v3/api/pricing/official_rates` | dual-token | `pricing.officialRates.list` | List admin official pricing rates |
| `pricing.officialRates` | `refresh` | `POST /backend/v3/api/pricing/official_refresh` | dual-token | `pricing.officialRates.refresh` | Refresh admin official pricing rates |
| `pricing.plans` | `list` | `GET /backend/v3/api/pricing/plans` | dual-token | `pricing.plans.list` | List pricing plans |
| `pricing.plans` | `create` | `POST /backend/v3/api/pricing/plans` | dual-token | `pricing.plans.create` | Create pricing plan |
| `pricing.plans` | `retrieve` | `GET /backend/v3/api/pricing/plans/{planId}` | dual-token | `pricing.plans.retrieve` | List pricing plan |
| `pricing.plans` | `update` | `PATCH /backend/v3/api/pricing/plans/{planId}` | dual-token | `pricing.plans.update` | Update pricing plan |
| `pricing.priceSettings` | `retrieve` | `GET /backend/v3/api/pricing/price_settings/resolve` | dual-token | `pricing.priceSettings.retrieve` | Resolve price setting |
| `pricing.priceSettings` | `upsert` | `POST /backend/v3/api/pricing/price_settings/upsert` | dual-token | `pricing.priceSettings.upsert` | Upsert price setting |
| `pricing.rateCards` | `list` | `GET /backend/v3/api/pricing/rate_cards` | dual-token | `pricing.rateCards.list` | List pricing rate cards |
| `pricing.rateCards` | `create` | `POST /backend/v3/api/pricing/rate_cards` | dual-token | `pricing.rateCards.create` | Create pricing rate card |
| `pricing.rateCards` | `update` | `PATCH /backend/v3/api/pricing/rate_cards/{rateCardId}` | dual-token | `pricing.rateCards.update` | Update pricing rate card |
| `pricing.rateCards` | `delete` | `DELETE /backend/v3/api/pricing/rate_cards/{rateCardId}` | dual-token | `pricing.rateCards.delete` | Delete pricing rate card |
| `pricing.rules` | `list` | `GET /backend/v3/api/pricing/rules` | dual-token | `pricing.rules.list` | List pricing rules |
| `pricing.rules` | `create` | `POST /backend/v3/api/pricing/rules` | dual-token | `pricing.rules.create` | Create pricing rule |
| `pricing.rules` | `update` | `PATCH /backend/v3/api/pricing/rules/{ruleId}` | dual-token | `pricing.rules.update` | Update pricing rule |
| `pricing.rules` | `delete` | `DELETE /backend/v3/api/pricing/rules/{ruleId}` | dual-token | `pricing.rules.delete` | Delete pricing rule |
| `recharges.packages` | `list` | `GET /backend/v3/api/recharges/packages` | dual-token | `recharges.packages.list` | List membership admin recharge packages |
| `recharges.packages` | `create` | `POST /backend/v3/api/recharges/packages` | dual-token | `recharges.packages.create` | Create |
| `recharges.packages` | `update` | `PATCH /backend/v3/api/recharges/packages/{packageId}` | dual-token | `recharges.packages.update` | Update membership admin recharge package |
| `recharges.packages` | `delete` | `DELETE /backend/v3/api/recharges/packages/{packageId}` | dual-token | `recharges.packages.delete` | Delete |
| `recharges.settings` | `retrieve` | `GET /backend/v3/api/recharges/settings` | dual-token | `recharges.settings.retrieve` | Retrieve |
| `recharges.settings` | `update` | `PUT /backend/v3/api/recharges/settings` | dual-token | `recharges.settings.update` | Update membership admin recharge settings |
| `storage.defaultBuckets` | `list` | `GET /backend/v3/api/storage/default_buckets` | dual-token | `storage.defaultBuckets.list` | Backend storage default buckets list |
| `storage.defaultBuckets` | `update` | `PATCH /backend/v3/api/storage/default_buckets/{logicalScope}` | dual-token | `storage.defaultBuckets.update` | Backend storage default bucket update |
| `storage.gcJobs` | `list` | `GET /backend/v3/api/storage/gc_jobs` | dual-token | `storage.gcJobs.list` | Backend storage garbage collection jobs list |
| `storage.gcJobs` | `create` | `POST /backend/v3/api/storage/gc_jobs` | dual-token | `storage.gcJobs.create` | Backend storage garbage collection job create |
| `storage.oss.quotas` | `list` | `GET /backend/v3/api/storage/quotas` | dual-token | `storage.oss.quotas.list` | Backend storage quotas list |
| `storage.oss.quotas` | `create` | `POST /backend/v3/api/storage/quotas` | dual-token | `storage.oss.quotas.create` | Backend storage quota create |
| `storage.oss.storageReconciliationRuns` | `list` | `GET /backend/v3/api/storage/reconciliation_runs` | dual-token | `storage.oss.storageReconciliationRuns.list` | Backend storage reconciliation runs list |
| `storage.oss.storageReconciliationRuns` | `create` | `POST /backend/v3/api/storage/reconciliation_runs` | dual-token | `storage.oss.storageReconciliationRuns.create` | Backend storage reconciliation run create |
| `storage.oss.usage` | `list` | `GET /backend/v3/api/storage/usage` | dual-token | `storage.oss.usage.list` | Backend storage usage list |
| `system.analytics.admin.overview` | `retrieve` | `GET /backend/v3/api/system/analytics/admin/overview` | dual-token | `system.analytics.admin.overview.retrieve` | List overview |
| `system.app.settings` | `retrieve` | `GET /backend/v3/api/system/app/settings` | dual-token | `system.app.settings.retrieve` | Retrieve app settings |
| `system.app.settings` | `update` | `PATCH /backend/v3/api/system/app/settings` | dual-token | `system.app.settings.update` | Update app settings |
| `system.auth.settings` | `retrieve` | `GET /backend/v3/api/system/auth/settings` | dual-token | `system.auth.settings.retrieve` | List cloud router auth settings |
| `system.auth.settings` | `update` | `PATCH /backend/v3/api/system/auth/settings` | dual-token | `system.auth.settings.update` | Update cloud router auth settings |
| `system.cache.instances` | `delete` | `DELETE /backend/v3/api/system/cache/instances/{instanceName}` | dual-token | `system.cache.instances.delete` | Delete instance |
| `system.cache.instances` | `refresh` | `POST /backend/v3/api/system/cache/instances/{instanceName}/refresh` | dual-token | `system.cache.instances.refresh` | Refresh instance |
| `system.cache.namespaces` | `delete` | `DELETE /backend/v3/api/system/cache/namespaces/{namespace}` | dual-token | `system.cache.namespaces.delete` | Delete namespace |
| `system.cache.namespaces.keys` | `list` | `GET /backend/v3/api/system/cache/namespaces/{namespace}/keys` | dual-token | `system.cache.namespaces.keys.list` | List keys |
| `system.cache.namespaces.keys` | `delete` | `DELETE /backend/v3/api/system/cache/namespaces/{namespace}/keys/{key}` | dual-token | `system.cache.namespaces.keys.delete` | Delete key |
| `system.cache.namespaces` | `refresh` | `POST /backend/v3/api/system/cache/namespaces/{namespace}/refresh` | dual-token | `system.cache.namespaces.refresh` | Refresh namespace |
| `system.cache.overview` | `retrieve` | `GET /backend/v3/api/system/cache/overview` | dual-token | `system.cache.overview.retrieve` | List overview |
| `system.cache` | `refresh` | `POST /backend/v3/api/system/cache/refresh` | dual-token | `system.cache.refresh` | Refresh all |
| `system.chains.policy` | `retrieve` | `GET /backend/v3/api/system/chains/policy` | dual-token | `system.chains.policy.retrieve` | List chain policy |
| `system.chains.policy` | `update` | `PATCH /backend/v3/api/system/chains/policy` | dual-token | `system.chains.policy.update` | Update chain policy |
| `system.chains.policy.apiKey` | `retrieve` | `GET /backend/v3/api/system/chains/policy/keys/{apiKeyId}` | dual-token | `system.chains.policy.apiKey.retrieve` | List API key chain policy |
| `system.dashboard.admin.overview` | `retrieve` | `GET /backend/v3/api/system/dashboard/admin/overview` | dual-token | `system.dashboard.admin.overview.retrieve` | List dashboard data |
| `system.firewalls.rules` | `list` | `GET /backend/v3/api/system/firewalls/rules` | dual-token | `system.firewalls.rules.list` | List firewalls |
| `system.firewalls.rules` | `create` | `POST /backend/v3/api/system/firewalls/rules` | dual-token | `system.firewalls.rules.create` | Create firewall |
| `system.firewalls.rules` | `delete` | `DELETE /backend/v3/api/system/firewalls/rules/{ruleId}` | dual-token | `system.firewalls.rules.delete` | Delete firewall |
| `system.installation.status` | `retrieve` | `GET /backend/v3/api/system/installation/status` | dual-token | `system.installation.status.retrieve` | List installation status |
| `system.monitor.alerts` | `list` | `GET /backend/v3/api/system/monitor/alerts` | dual-token | `system.monitor.alerts.list` | List alerts |
| `system.monitor.nodes` | `list` | `GET /backend/v3/api/system/monitor/nodes` | dual-token | `system.monitor.nodes.list` | List nodes |
| `system.monitor.performance` | `list` | `GET /backend/v3/api/system/monitor/performance` | dual-token | `system.monitor.performance.list` | List performance data |
| `system.rateLimits.apiKeys` | `list` | `GET /backend/v3/api/system/rate_limits/api_keys` | dual-token | `system.rateLimits.apiKeys.list` | List token limits |
| `system.rateLimits.apiKeys` | `create` | `POST /backend/v3/api/system/rate_limits/api_keys` | dual-token | `system.rateLimits.apiKeys.create` | Create token limit |
| `system.rateLimits.ip` | `list` | `GET /backend/v3/api/system/rate_limits/ip` | dual-token | `system.rateLimits.ip.list` | List IP limits |
| `system.rateLimits.ip` | `create` | `POST /backend/v3/api/system/rate_limits/ip` | dual-token | `system.rateLimits.ip.create` | Create IP limit |
| `system.rateLimits.models` | `list` | `GET /backend/v3/api/system/rate_limits/models` | dual-token | `system.rateLimits.models.list` | List model limits |
| `system.rateLimits.models` | `create` | `POST /backend/v3/api/system/rate_limits/models` | dual-token | `system.rateLimits.models.create` | Create model limit |
| `system.records` | `list` | `GET /backend/v3/api/system/records` | dual-token | `system.records.list` | List logs |
| `system.records.seatSummaries` | `list` | `GET /backend/v3/api/system/records/summaries` | dual-token | `system.records.seatSummaries.list` | List seat summaries |
| `system.records.summary` | `retrieve` | `GET /backend/v3/api/system/records/summary` | dual-token | `system.records.summary.retrieve` | List seat summary |
| `system.runtimeRegion.settings` | `retrieve` | `GET /backend/v3/api/system/runtime_region/settings` | dual-token | `system.runtimeRegion.settings.retrieve` | List settings |
| `system.runtimeRegion.settings` | `update` | `PATCH /backend/v3/api/system/runtime_region/settings` | dual-token | `system.runtimeRegion.settings.update` | Update settings |
| `system.serviceNodes` | `list` | `GET /backend/v3/api/system/service_nodes` | dual-token | `system.serviceNodes.list` | List nodes |
| `system.serviceNodes` | `create` | `POST /backend/v3/api/system/service_nodes` | dual-token | `system.serviceNodes.create` | Create node |
| `system.serviceNodes` | `update` | `PUT /backend/v3/api/system/service_nodes/{nodeId}` | dual-token | `system.serviceNodes.update` | Update node |
| `system.serviceNodes` | `delete` | `DELETE /backend/v3/api/system/service_nodes/{nodeId}` | dual-token | `system.serviceNodes.delete` | Delete node |
| `system.serviceNodes.status` | `update` | `PUT /backend/v3/api/system/service_nodes/{nodeId}/status` | dual-token | `system.serviceNodes.status.update` | Update node status |
| `system.serviceRegistry` | `list` | `GET /backend/v3/api/system/service_registry/instances` | dual-token | `system.serviceRegistry.list` | List instances |
| `system.serviceRegistry.instances` | `create` | `POST /backend/v3/api/system/service_registry/instances` | dual-token | `system.serviceRegistry.instances.create` | Register instance |
| `system.serviceRegistry.instances` | `delete` | `DELETE /backend/v3/api/system/service_registry/instances/{serviceName}/{instanceId}` | dual-token | `system.serviceRegistry.instances.delete` | Deregister instance |
| `system.serviceRegistry.instances.renew` | `update` | `PUT /backend/v3/api/system/service_registry/instances/{serviceName}/{instanceId}/renew` | dual-token | `system.serviceRegistry.instances.renew.update` | Renew instance |
| `system.serviceRegistry.services` | `retrieve` | `GET /backend/v3/api/system/service_registry/services` | dual-token | `system.serviceRegistry.services.retrieve` | List services |
| `system.serviceRegistry.discover` | `retrieve` | `GET /backend/v3/api/system/service_registry/services/{serviceName}/discover` | dual-token | `system.serviceRegistry.discover.retrieve` | Discover service |
| `system.site.settings` | `retrieve` | `GET /backend/v3/api/system/site/settings` | dual-token | `system.site.settings.retrieve` | List settings |
| `system.site.settings` | `update` | `PATCH /backend/v3/api/system/site/settings` | dual-token | `system.site.settings.update` | Update settings |

### Language Packages

| Language | Package | Install | Workspace | Status |
| --- | --- | --- | --- | --- |
| TypeScript | `@sdkwork/cloudrouter-backend-sdk` | `npm install @sdkwork/cloudrouter-backend-sdk` | `cloudrouter-backend-sdk-typescript` | materialized |
| Python | `sdkwork-cloudrouter-backend-sdk` | `pip install sdkwork-cloudrouter-backend-sdk` | `cloudrouter-backend-sdk-python` | materialized |
| Go | `github.com/sdkwork/cloudrouter-backend-sdk` | `go get github.com/sdkwork/cloudrouter-backend-sdk` | `cloudrouter-backend-sdk-go` | materialized |
| Java | `com.sdkwork.cloudrouter:cloudrouter-backend-sdk` | `mvn dependency:get -Dartifact=com.sdkwork.cloudrouter:cloudrouter-backend-sdk:LATEST` | `cloudrouter-backend-sdk-java` | materialized |
| Kotlin | `com.sdkwork.cloudrouter:cloudrouter-backend-sdk` | `implementation("com.sdkwork.cloudrouter:cloudrouter-backend-sdk:LATEST")` | `cloudrouter-backend-sdk-kotlin` | materialized |
| Rust | `cloudrouter-backend-sdk` | `cargo add cloudrouter-backend-sdk` | `cloudrouter-backend-sdk-rust` | materialized |
| C# | `Sdkwork.CloudRouter.Backend.Sdk` | `dotnet add package Sdkwork.CloudRouter.Backend.Sdk` | `cloudrouter-backend-sdk-csharp` | materialized |
| Swift | `CloudRouterBackendSdk` | `# Add package dependency: CloudRouterBackendSdk` | `cloudrouter-backend-sdk-swift` | materialized |
| Flutter | `cloudrouter_backend_sdk` | `flutter pub add cloudrouter_backend_sdk` | `cloudrouter-backend-sdk-flutter` | materialized |

### Dependency SDKs

| Dependency workspace | Role | API authority | API prefix | Packages |
| --- | --- | --- | --- | --- |
| `sdkwork-iam-backend-sdk` | appbase-backend-management-capability | `-` | `/backend/v3/api` | csharp: SDKWork.Appbase.BackendSdk; flutter: sdkwork_iam_backend_sdk; go: github.com/sdkwork/sdkwork-iam-backend-sdk; java: com.sdkwork:sdkwork-iam-backend-s... |
| `sdkwork-models-backend-sdk` | models-backend-catalog-capability | `-` | `/backend/v3/api` | go: github.com/sdkwork/sdkwork-models-backend-sdk; java: com.sdkwork:sdkwork-models-backend-sdk; python: sdkwork-models-backend-sdk; rust: sdkwork-models-bac... |
| `sdkwork-membership-backend-sdk` | membership-backend-management-capability | `-` | `/backend/v3/api` | typescript: @sdkwork/membership-backend-sdk |
| `sdkwork-payment-backend-sdk` | payment-backend-management-capability | `-` | `/backend/v3/api` | typescript: @sdkwork/payment-backend-sdk |
| `sdkwork-promotion-backend-sdk` | promotion-backend-management-capability | `-` | `/backend/v3/api` | typescript: @sdkwork/promotion-backend-sdk |
| `sdkwork-partner-backend-sdk` | partner-backend-management-capability | `-` | `/backend/v3/api` | typescript: @sdkwork/partner-backend-sdk |
| `sdkwork-community-backend-sdk` | community-backend-management-capability | `-` | `/backend/v3/api` | typescript: @sdkwork/community-backend-sdk |
| `sdkwork-log-backend-sdk` | log-backend-management-capability | `-` | `/backend/v3/api` | typescript: @sdkwork/log-backend-sdk |
| `sdkwork-drive-backend-sdk` | drive-backend-management-capability | `-` | `/backend/v3/api` | typescript: @sdkwork/drive-backend-sdk |
| `sdkwork-messaging-backend-sdk` | messaging-backend-management-capability | `-` | `/backend/v3/api` | typescript: @sdkwork/messaging-backend-sdk |

### Agent And Machine Entrypoints

- [AGENTS.md](AGENTS.md) — agent integration guide
- [sdk-capabilities.json](sdk-capabilities.json) — machine-readable capability index
- [cloudrouter-backend-sdk-integration/SKILL.md](skills/cloudrouter-backend-sdk-integration/SKILL.md) — integration skill (declared in [skills/README.md](skills/README.md))
- Generated language READMEs: `cloudrouter-backend-sdk-typescript/generated/server-openapi/README.md`, `cloudrouter-backend-sdk-python/generated/server-openapi/README.md`, `cloudrouter-backend-sdk-go/generated/server-openapi/README.md`, `cloudrouter-backend-sdk-java/generated/server-openapi/README.md`, `cloudrouter-backend-sdk-kotlin/generated/server-openapi/README.md`, `cloudrouter-backend-sdk-rust/generated/server-openapi/README.md`, `cloudrouter-backend-sdk-csharp/generated/server-openapi/README.md`, `cloudrouter-backend-sdk-swift/generated/server-openapi/README.md`, `cloudrouter-backend-sdk-flutter/generated/server-openapi/README.md`

### Regenerate And Verify

Run from the repository root:

```bash
node sdks/cloudrouter-backend-sdk/bin/generate-sdk.mjs
node ../sdkwork-specs/tools/sync-sdk-docs.mjs --repo .
node ../sdkwork-specs/tools/check-sdk-docs-standard.mjs --repo .
```

### License

`AGPL-3.0-or-later` — see repository [LICENSE](../../LICENSE).
<!-- sdkwork:sdk-docs:end -->
