# cloudrouter-backend-sdk (Kotlin)

SDKWork Cloud Router backend API SDK kotlin generated transport SDK

## Installation

Add to your `build.gradle.kts`:

```kotlin
implementation("com.sdkwork.cloudrouter:cloudrouter-backend-sdk:0.1.0")
```

Or with Gradle Groovy:

```groovy
implementation 'com.sdkwork.cloudrouter:cloudrouter-backend-sdk:0.1.0'
```

## Quick Start

```kotlin
import com.sdkwork.cloudrouter.backend.SdkworkBackendClient
import com.sdkwork.cloudrouter.backend.*
import com.sdkwork.common.core.SdkConfig
import kotlinx.coroutines.runBlocking

fun main() = runBlocking {
    val config = SdkConfig(baseUrl = "http://localhost:18081")
    val client = SdkworkBackendClient(config)
    client.setAuthToken("your-auth-token")
client.setAccessToken("your-access-token")

    // Use the SDK
    val result = client.ai.agentCategoriesList()
    println(result)
}
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```kotlin
val config = SdkConfig(baseUrl = "http://localhost:18081")
val client = SdkworkBackendClient(config)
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

```kotlin
// List agent categories
val result = client.ai.agentCategoriesList()
println(result)
```

### billing

```kotlin
// List recharge records
val params = linkedMapOf<String, Any>(
    "page" to 1,
    "page_size" to 2
)
val result = client.billing.rechargeRecordsList(params)
println(result)
```

### datacenter

```kotlin
// List overview
val result = client.datacenter.overviewRetrieve()
println(result)
```

### mcp

```kotlin
// List admin categories
val result = client.mcp.categoriesList()
println(result)
```

### memory

```kotlin
// List memory records
val result = client.memory.memoriesList()
println(result)
```

### payments

```kotlin
// Backend payments providers list
val params = linkedMapOf<String, Any>(
    "page" to 1,
    "page_size" to 2,
    "status" to "active",
    "provider_code" to "wechat_pay"
)
val result = client.payments.providersList(params)
println(result)
```

### pricing

```kotlin
// List pricing default regions
val params = linkedMapOf<String, Any>(
    "q" to "q",
    "page" to 2,
    "page_size" to 3
)
val result = client.pricing.defaultRegionsList(params)
println(result)
```

### recharges

```kotlin
// Retrieve
val result = client.recharges.settingsRetrieve()
println(result)
```

### storage

```kotlin
// Backend storage default buckets list
val params = linkedMapOf<String, Any>(
    "cursor" to "cursor",
    "page_size" to 2,
    "status" to "status",
    "logical_scope" to "logical-scope",
    "scope_type" to "scope-type",
    "scope_id" to "1",
    "run_type" to "run-type"
)
val result = client.storage.defaultBucketsList(params)
println(result)
```

### system

```kotlin
// List cloud router auth settings
val result = client.system.authSettingsRetrieve()
println(result)
```

## Error Handling

```kotlin
import kotlinx.coroutines.runBlocking

fun main() = runBlocking {
    try {
        val result = client.ai.agentCategoriesList()
        println(result)
    } catch (e: Exception) {
        println("Error: ${e.message}")
    }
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

> Configure Gradle publishing credentials and optional `GRADLE_PUBLISH_TASK`.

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
