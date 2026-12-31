# cloudrouter-app-sdk

SDKWork Cloud Router app API SDK.

This directory is the SDK family workspace for one OpenAPI surface. Language SDKs live under this family root instead of directly under `sdks/`.

## Workspace Layout

- Authority contract: `openapi/cloudrouter-app-sdk.openapi.json`
- Derived sdkgen contract: `openapi/cloudrouter-app-sdk.sdkgen.json` (synchronized artifact, not a generation source)
- SDK generation input: `openapi/cloudrouter-app-sdk.openapi.json`
- Assembly snapshot: `sdk-manifest.json`
- TypeScript workspace: `cloudrouter-app-sdk-typescript`
- TypeScript generated output: `cloudrouter-app-sdk-typescript/generated/server-openapi`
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

The materialized TypeScript package is `@sdkwork/cloudrouter-app-sdk` and lives under `cloudrouter-app-sdk-typescript/generated/server-openapi`. The `cloudrouter-app-sdk-typescript` directory is the language workspace boundary.

TypeScript is the workspace dependency consumed by the portal. Other languages are generated under their own language workspace and use `generated/server-openapi` as the generator-owned transport boundary.

## SDK Dependency Contract

This SDK family is owner-only. Dependency-owned routes are consumed through declared
`sdkDependencies` and must not be regenerated into this transport SDK.

| Workspace | Role | Mode | API prefix | Generated transport policy |
| --- | --- | --- | --- | --- |
| `sdkwork-iam-app-sdk` | `appbase-app-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-messaging-app-sdk` | `messaging-app-verification-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-account-app-sdk` | `account-app-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-membership-app-sdk` | `membership-app-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-catalog-app-sdk` | `catalog-app-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-order-app-sdk` | `order-app-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-payment-app-sdk` | `payment-app-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-promotion-app-sdk` | `promotion-app-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-models-app-sdk` | `models-app-catalog-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |
| `sdkwork-drive-app-sdk` | `drive-app-storage-capability` | `consumer-sdk` | `/app/v3/api` | `generatedTransportImportPolicy: forbidden` |

Package names:

- `sdkwork-iam-app-sdk`
- `typescript`: `@sdkwork/iam-app-sdk`
- `flutter`: `sdkwork_iam_app_sdk`
- `rust`: `sdkwork-iam-app-sdk`
- `java`: `com.sdkwork:sdkwork-iam-app-sdk`
- `csharp`: `SDKWork.Appbase.AppSdk`
- `swift`: `sdkwork-iam-app-sdk`
- `kotlin`: `com.sdkwork:sdkwork-iam-app-sdk`
- `go`: `github.com/sdkwork/sdkwork-iam-app-sdk`
- `python`: `sdkwork-iam-app-sdk`
- `sdkwork-messaging-app-sdk`
- `typescript`: `@sdkwork/messaging-app-sdk`
- `sdkwork-account-app-sdk`
- `typescript`: `@sdkwork/account-app-sdk`
- `sdkwork-membership-app-sdk`
- `typescript`: `@sdkwork/membership-app-sdk`
- `sdkwork-catalog-app-sdk`
- `typescript`: `@sdkwork/catalog-app-sdk`
- `sdkwork-order-app-sdk`
- `typescript`: `@sdkwork/order-app-sdk`
- `sdkwork-payment-app-sdk`
- `typescript`: `@sdkwork/payment-app-sdk`
- `sdkwork-promotion-app-sdk`
- `typescript`: `@sdkwork/promotion-app-sdk`
- `sdkwork-models-app-sdk`
- `typescript`: `@sdkwork/models-app-sdk`
- `sdkwork-drive-app-sdk`
- `typescript`: `@sdkwork/drive-app-sdk`

Regenerate this SDK family from the project root:

```bash
node ./sdks/cloudrouter-app-sdk/bin/generate-sdk.mjs
```

Regenerate selected languages:

```bash
node ./sdks/cloudrouter-app-sdk/bin/generate-sdk.mjs --language typescript --language flutter
```

Verify this SDK family from the project root:

```bash
node ./sdks/cloudrouter-app-sdk/bin/verify-sdk.mjs
```

<!-- sdkwork:sdk-docs:start -->
<!-- sdkwork-docs:hash=c8f7465cd89cd764576f5ab73d4faf374b21b6c085c2fbd4e3c2691a3c0ed2d4 template=1 -->
## SDK Capability Reference (Generated)

> Generated from `sdk-manifest.json`, `specs/component.spec.json`, and the family OpenAPI contract by `sdkwork-specs/tools/sync-sdk-docs.mjs`. Do not edit this block by hand; run the sync command after regenerating the SDK.

### Contract

| Fact | Value |
| --- | --- |
| Title | SDKWork Cloud Router app API SDK |
| SDK family | `cloudrouter-app-sdk` |
| SDK owner | `sdkwork-cloudrouter` |
| API authority | `sdkwork-cloudrouter.app` |
| Surface | `app-api` |
| API prefix | `/app/v3/api` |
| Protocol | `http-openapi` |
| Auth | anonymous, dual-token, dual-token-or-anonymous |
| Primary client | `SdkworkAppClient` |
| License | `AGPL-3.0-or-later` |

### Resource Operations

| Resource | Action | HTTP | Auth | Call path | Summary |
| --- | --- | --- | --- | --- | --- |
| `ai.dashboard.overview` | `retrieve` | `GET /app/v3/api/ai/dashboard/overview` | dual-token | `ai.dashboard.overview.retrieve` | List dashboard overview |
| `ai.gateway.traces` | `list` | `GET /app/v3/api/ai/gateway/traces` | dual-token | `ai.gateway.traces.list` | List traces |
| `ai.modelProviderConfig` | `retrieve` | `GET /app/v3/api/ai/model_provider_config` | dual-token | `ai.modelProviderConfig.retrieve` | List model provider config |
| `ai.pricing.rates` | `list` | `GET /app/v3/api/ai/pricing/rates` | dual-token-or-anonymous | `ai.pricing.rates.list` | List official pricing rates |
| `ai.routing.accountGroups` | `list` | `GET /app/v3/api/ai/routing/account_groups` | dual-token-or-anonymous | `ai.routing.accountGroups.list` | List routing account groups |
| `ai.routing.apiKeys` | `list` | `GET /app/v3/api/ai/routing/api_keys` | dual-token | `ai.routing.apiKeys.list` | List routing API keys |
| `ai.routing.modelGroupCatalog` | `retrieve` | `GET /app/v3/api/ai/routing/model_group_catalog` | dual-token | `ai.routing.modelGroupCatalog.retrieve` | List model group catalog |
| `ai.routing.modelGroupDefaults` | `retrieve` | `GET /app/v3/api/ai/routing/model_group_defaults` | dual-token | `ai.routing.modelGroupDefaults.retrieve` | List model group defaults |
| `ai.routing.modelGroupDefaults` | `update` | `PUT /app/v3/api/ai/routing/model_group_defaults` | dual-token | `ai.routing.modelGroupDefaults.update` | Set model group default |
| `ai.routing.modelGroups` | `retrieve` | `GET /app/v3/api/ai/routing/model_groups` | dual-token | `ai.routing.modelGroups.retrieve` | List model groups |
| `ai.routing.requestTraces` | `list` | `GET /app/v3/api/ai/routing/request_traces` | dual-token | `ai.routing.requestTraces.list` | List routing request traces |
| `ai.routing.usage` | `retrieve` | `GET /app/v3/api/ai/routing/usage` | dual-token | `ai.routing.usage.retrieve` | List routing usage |
| `ai.settlements.dashboard` | `retrieve` | `GET /app/v3/api/ai/settlements/dashboard` | dual-token | `ai.settlements.dashboard.retrieve` | List settlements dashboard |
| `ai.usage.logs` | `list` | `GET /app/v3/api/ai/usage/logs` | dual-token | `ai.usage.logs.list` | List logs |
| `iam.apiKeys` | `list` | `GET /app/v3/api/iam/api_keys` | dual-token | `iam.apiKeys.list` | List keys |
| `iam.apiKeys` | `create` | `POST /app/v3/api/iam/api_keys` | dual-token | `iam.apiKeys.create` | Create key |
| `iam.apiKeys` | `update` | `PATCH /app/v3/api/iam/api_keys/{apiKeyId}` | dual-token | `iam.apiKeys.update` | Update key |
| `iam.apiKeys` | `delete` | `DELETE /app/v3/api/iam/api_keys/{apiKeyId}` | dual-token | `iam.apiKeys.delete` | Delete key |
| `iam.apiKeys` | `reveal` | `POST /app/v3/api/iam/api_keys/{apiKeyId}/reveal` | dual-token | `iam.apiKeys.reveal` | Reveal key |
| `iam.auth.runtime` | `retrieve` | `GET /app/v3/api/iam/auth/runtime` | anonymous | `iam.auth.runtime.retrieve` | List cloud router auth runtime config |
| `iam.users.settings` | `retrieve` | `GET /app/v3/api/iam/users/settings` | dual-token | `iam.users.settings.retrieve` | List settings |
| `iam.users.settings` | `update` | `PUT /app/v3/api/iam/users/settings` | dual-token | `iam.users.settings.update` | Update settings |
| `notification.notifications` | `list` | `GET /app/v3/api/notification/notifications` | dual-token | `notification.notifications.list` | List notifications |
| `notification.notifications.acknowledge` | `create` | `POST /app/v3/api/notification/notifications/{notificationId}/acknowledge` | dual-token | `notification.notifications.acknowledge.create` | Acknowledge |
| `notification.notifications.popupSeen` | `create` | `POST /app/v3/api/notification/notifications/{notificationId}/popup_seen` | dual-token | `notification.notifications.popupSeen.create` | Mark popup seen |
| `runtime.invocations` | `list` | `GET /app/v3/api/runtime/invocations` | dual-token | `runtime.invocations.list` | List runtime invocations |
| `runtime.invocations` | `create` | `POST /app/v3/api/runtime/invocations` | dual-token | `runtime.invocations.create` | Create runtime invocation |
| `runtime.invocations` | `retrieve` | `GET /app/v3/api/runtime/invocations/{invocationId}` | dual-token | `runtime.invocations.retrieve` | Retrieve runtime invocation |
| `runtime.invocations.artifacts` | `list` | `GET /app/v3/api/runtime/invocations/{invocationId}/artifacts` | dual-token | `runtime.invocations.artifacts.list` | List runtime artifacts |
| `runtime.invocations.artifacts` | `create` | `POST /app/v3/api/runtime/invocations/{invocationId}/artifacts` | dual-token | `runtime.invocations.artifacts.create` | Create runtime artifact |
| `runtime.invocations.completions` | `create` | `POST /app/v3/api/runtime/invocations/{invocationId}/completions` | dual-token | `runtime.invocations.completions.create` | Complete runtime invocation |
| `runtime.invocations.events` | `list` | `GET /app/v3/api/runtime/invocations/{invocationId}/events` | dual-token | `runtime.invocations.events.list` | List runtime events |
| `runtime.invocations.events` | `create` | `POST /app/v3/api/runtime/invocations/{invocationId}/events` | dual-token | `runtime.invocations.events.create` | Create runtime event |
| `runtime.invocations.events.stream` | `retrieve` | `GET /app/v3/api/runtime/invocations/{invocationId}/events/stream` | dual-token | `runtime.invocations.events.stream.retrieve` | Stream runtime events |
| `system.app.runtime` | `retrieve` | `GET /app/v3/api/system/app/runtime` | anonymous | `system.app.runtime.retrieve` | List site branding |

### Language Packages

| Language | Package | Install | Workspace | Status |
| --- | --- | --- | --- | --- |
| TypeScript | `@sdkwork/cloudrouter-app-sdk` | `npm install @sdkwork/cloudrouter-app-sdk` | `cloudrouter-app-sdk-typescript` | materialized |
| Python | `sdkwork-cloudrouter-app-sdk` | `pip install sdkwork-cloudrouter-app-sdk` | `cloudrouter-app-sdk-python` | materialized |
| Go | `github.com/sdkwork/cloudrouter-app-sdk` | `go get github.com/sdkwork/cloudrouter-app-sdk` | `cloudrouter-app-sdk-go` | materialized |
| Java | `com.sdkwork.cloudrouter:cloudrouter-app-sdk` | `mvn dependency:get -Dartifact=com.sdkwork.cloudrouter:cloudrouter-app-sdk:LATEST` | `cloudrouter-app-sdk-java` | materialized |
| Kotlin | `com.sdkwork.cloudrouter:cloudrouter-app-sdk` | `implementation("com.sdkwork.cloudrouter:cloudrouter-app-sdk:LATEST")` | `cloudrouter-app-sdk-kotlin` | materialized |
| Rust | `cloudrouter-app-sdk` | `cargo add cloudrouter-app-sdk` | `cloudrouter-app-sdk-rust` | materialized |
| C# | `Sdkwork.CloudRouter.App.Sdk` | `dotnet add package Sdkwork.CloudRouter.App.Sdk` | `cloudrouter-app-sdk-csharp` | materialized |
| Swift | `CloudRouterAppSdk` | `# Add package dependency: CloudRouterAppSdk` | `cloudrouter-app-sdk-swift` | materialized |
| Flutter | `cloudrouter_app_sdk` | `flutter pub add cloudrouter_app_sdk` | `cloudrouter-app-sdk-flutter` | materialized |

### Dependency SDKs

| Dependency workspace | Role | API authority | API prefix | Packages |
| --- | --- | --- | --- | --- |
| `sdkwork-iam-app-sdk` | appbase-app-capability | `-` | `/app/v3/api` | csharp: SDKWork.Appbase.AppSdk; flutter: sdkwork_iam_app_sdk; go: github.com/sdkwork/sdkwork-iam-app-sdk; java: com.sdkwork:sdkwork-iam-app-sdk; kotlin: com.... |
| `sdkwork-messaging-app-sdk` | messaging-app-verification-capability | `-` | `/app/v3/api` | typescript: @sdkwork/messaging-app-sdk |
| `sdkwork-account-app-sdk` | account-app-capability | `-` | `/app/v3/api` | typescript: @sdkwork/account-app-sdk |
| `sdkwork-membership-app-sdk` | membership-app-capability | `-` | `/app/v3/api` | typescript: @sdkwork/membership-app-sdk |
| `sdkwork-catalog-app-sdk` | catalog-app-capability | `-` | `/app/v3/api` | typescript: @sdkwork/catalog-app-sdk |
| `sdkwork-order-app-sdk` | order-app-capability | `-` | `/app/v3/api` | typescript: @sdkwork/order-app-sdk |
| `sdkwork-payment-app-sdk` | payment-app-capability | `-` | `/app/v3/api` | typescript: @sdkwork/payment-app-sdk |
| `sdkwork-promotion-app-sdk` | promotion-app-capability | `-` | `/app/v3/api` | typescript: @sdkwork/promotion-app-sdk |
| `sdkwork-models-app-sdk` | models-app-catalog-capability | `-` | `/app/v3/api` | typescript: @sdkwork/models-app-sdk |
| `sdkwork-drive-app-sdk` | drive-app-storage-capability | `-` | `/app/v3/api` | typescript: @sdkwork/drive-app-sdk |

### Agent And Machine Entrypoints

- [AGENTS.md](AGENTS.md) — agent integration guide
- [sdk-capabilities.json](sdk-capabilities.json) — machine-readable capability index
- [cloudrouter-app-sdk-integration/SKILL.md](skills/cloudrouter-app-sdk-integration/SKILL.md) — integration skill (declared in [skills/README.md](skills/README.md))
- Generated language READMEs: `cloudrouter-app-sdk-typescript/generated/server-openapi/README.md`, `cloudrouter-app-sdk-python/generated/server-openapi/README.md`, `cloudrouter-app-sdk-go/generated/server-openapi/README.md`, `cloudrouter-app-sdk-java/generated/server-openapi/README.md`, `cloudrouter-app-sdk-kotlin/generated/server-openapi/README.md`, `cloudrouter-app-sdk-rust/generated/server-openapi/README.md`, `cloudrouter-app-sdk-csharp/generated/server-openapi/README.md`, `cloudrouter-app-sdk-swift/generated/server-openapi/README.md`, `cloudrouter-app-sdk-flutter/generated/server-openapi/README.md`

### Regenerate And Verify

Run from the repository root:

```bash
node sdks/cloudrouter-app-sdk/bin/generate-sdk.mjs
node ../sdkwork-specs/tools/sync-sdk-docs.mjs --repo .
node ../sdkwork-specs/tools/check-sdk-docs-standard.mjs --repo .
```

### License

`AGPL-3.0-or-later` — see repository [LICENSE](../../LICENSE).
<!-- sdkwork:sdk-docs:end -->
