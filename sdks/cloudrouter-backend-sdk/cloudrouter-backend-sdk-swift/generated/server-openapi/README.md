# cloudrouter-backend-sdk (Swift)

SDKWork Cloud Router backend API SDK swift generated transport SDK

## Installation

Add to `Package.swift`:

```swift
dependencies: [
    .package(url: "https://github.com/sdkwork/CloudRouterBackendSdk", from: "0.1.0")
]
```

## Quick Start

```swift
import BackendSDK
import SDKworkCommon

let config = SdkConfig(baseUrl: "http://localhost:18081")
let client = SdkworkBackendClient(config: config)
client.setAuthToken("your-auth-token")
client.setAccessToken("your-access-token")

// Use the SDK
let result = try await client.ai.agentCategoriesList()
print(result)
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```swift
let config = SdkConfig(baseUrl: "http://localhost:18081")
let client = SdkworkBackendClient(config: config)

// Set custom headers
client.setHeader("X-Custom-Header", value: "value")
```

## API Modules

- `client.ai` - ai API
- `client.billing` - billing API
- `client.datacenter` - datacenter API
- `client.mcp` - mcp API
- `client.memory` - memory API
- `client.payments` - payments API
- `client.pricing` - pricing API
- `client.recharges` - recharges API
- `client.storage` - storage API
- `client.system` - system API

## Usage Examples

### ai

```swift
// List agent categories
let result = try await client.ai.agentCategoriesList()
print(result)
```

### billing

```swift
// List recharge records
let params: [String: Any] = [
    "page": 1,
    "page_size": 2
]
let result = try await client.billing.rechargeRecordsList(params: params)
print(result)
```

### datacenter

```swift
// List overview
let result = try await client.datacenter.overviewRetrieve()
print(result)
```

### mcp

```swift
// List admin categories
let result = try await client.mcp.categoriesList()
print(result)
```

### memory

```swift
// List memory records
let result = try await client.memory.memoriesList()
print(result)
```

### payments

```swift
// Backend payments providers list
let params: [String: Any] = [
    "page": 1,
    "page_size": 2,
    "status": "active",
    "provider_code": "wechat_pay"
]
let result = try await client.payments.providersList(params: params)
print(result)
```

### pricing

```swift
// List pricing default regions
let params: [String: Any] = [
    "q": "q",
    "page": 2,
    "page_size": 3
]
let result = try await client.pricing.defaultRegionsList(params: params)
print(result)
```

### recharges

```swift
// Retrieve
let result = try await client.recharges.settingsRetrieve()
print(result)
```

### storage

```swift
// Backend storage default buckets list
let params: [String: Any] = [
    "cursor": "cursor",
    "page_size": 2,
    "status": "status",
    "logical_scope": "logical-scope",
    "scope_type": "scope-type",
    "scope_id": "1",
    "run_type": "run-type"
]
let result = try await client.storage.defaultBucketsList(params: params)
print(result)
```

### system

```swift
// List cloud router auth settings
let result = try await client.system.authSettingsRetrieve()
print(result)
```

## Error Handling

```swift
do {
    try await client.ai.agentCategoriesList()
} catch {
    print("Error: \(error)")
}
```

## Publishing

This SDK includes cross-platform publish scripts in `bin/`:
- `bin/publish-core.mjs`
- `bin/publish.sh`
- `bin/publish.ps1`

### Check

```bash
./bin/publish.sh --action check
```

### Publish

```bash
./bin/publish.sh --action publish --channel release
```

```powershell
.\bin\publish.ps1 --action publish --channel test --dry-run
```

> Set `SWIFT_RELEASE_TAG` (or `SDKWORK_RELEASE_TAG`) for tag-based release.

## License

MIT

## Regeneration Contract

- HTTP/OpenAPI generator-owned files are tracked in `.sdkwork/sdkwork-generator-manifest.json`.
- HTTP/OpenAPI generation also writes `.sdkwork/sdkwork-generator-changes.json` so automation can inspect created, updated, deleted, unchanged, scaffolded, and backed-up files plus the classified impact areas, verification plan, and execution decision for the latest generation.
- HTTP/OpenAPI apply mode also writes `.sdkwork/sdkwork-generator-report.json` with the full execution report, including `schemaVersion`, `generator`, stable artifact paths, and the execution handoff commands that match CLI `--json` output.
- CLI JSON output also includes an execution handoff with concrete next commands, including reviewed apply commands for dry-run flows.
- Put HTTP/OpenAPI hand-written wrappers, adapters, and orchestration in `custom/`.
- Files scaffolded under `custom/` are created once and preserved across HTTP/OpenAPI regenerations.
- If an HTTP/OpenAPI generated-owned file was modified locally, its previous content is copied to `.sdkwork/manual-backups/` before overwrite or removal.
- RPC SDK source workspaces use convention-first evidence by default: RPC SDK family naming, language workspace naming, `rpc/*.manifest.json`, proto source references, generated client source, and native package manifests.
- Use `sdkgen inspect --protocol rpc` to verify RPC convention evidence. Request persisted generator evidence only with `--emit-control-plane` for release, CI, audit, or migration workflows; evidence paths are derived by generator convention.
