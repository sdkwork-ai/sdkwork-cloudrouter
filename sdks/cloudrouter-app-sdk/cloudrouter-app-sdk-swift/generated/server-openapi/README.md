# cloudrouter-app-sdk (Swift)

SDKWork Cloud Router app API SDK swift generated transport SDK

## Installation

Add to `Package.swift`:

```swift
dependencies: [
    .package(url: "https://github.com/sdkwork/CloudRouterAppSdk", from: "0.1.0")
]
```

## Quick Start

```swift
import AppSDK
import SDKworkCommon

let config = SdkConfig(baseUrl: "http://localhost:18082")
let client = SdkworkAppClient(config: config)
client.setAuthToken("your-auth-token")
client.setAccessToken("your-access-token")

// Use the SDK
let result = try await client.ai.routingModelGroupDefaultsRetrieve()
print(result)
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```swift
let config = SdkConfig(baseUrl: "http://localhost:18082")
let client = SdkworkAppClient(config: config)

// Set custom headers
client.setHeader("X-Custom-Header", value: "value")
```

## API Modules

- `client.ai` - ai API
- `client.iam` - iam API
- `client.notification` - notification API
- `client.runtime` - runtime API
- `client.system` - system API

## Usage Examples

### ai

```swift
// List model group defaults
let result = try await client.ai.routingModelGroupDefaultsRetrieve()
print(result)
```

### iam

```swift
// List settings
let result = try await client.iam.usersSettingsRetrieve()
print(result)
```

### notification

```swift
// List notifications
let params: [String: Any] = [
    "app_id": "1",
    "include_archived": false,
    "cursor": "cursor",
    "page_size": 4
]
let result = try await client.notification.notificationsList(params: params)
print(result)
```

### runtime

```swift
// List runtime invocations
let params: [String: Any] = [
    "cursor": "cursor",
    "page_size": 2,
    "conversation_id": "1",
    "chat_turn_id": "1",
    "agent_session_id": "1",
    "runtime": "runtime",
    "status": "pending"
]
let result = try await client.runtime.invocationsList(params: params)
print(result)
```

### system

```swift
// List site branding
let params: [String: Any] = [
    "tenant_code": "ok",
    "organization_code": "ok",
    "app_id": "1"
]
let result = try await client.system.appRuntimeRetrieve(params: params)
print(result)
```

## Error Handling

```swift
do {
    try await client.ai.routingModelGroupDefaultsRetrieve()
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
