# cloudrouter-backend-sdk (Go)

SDKWork Cloud Router backend API SDK go generated transport SDK

## Installation

```bash
go get github.com/sdkwork/cloudrouter-backend-sdk
```

## Quick Start

```go
package main

import (
    "fmt"
    "github.com/sdkwork/cloudrouter-backend-sdk"
    sdkhttp "github.com/sdkwork/cloudrouter-backend-sdk/http"

)

func main() {
    cfg := sdkhttp.NewDefaultConfig("http://localhost:18081")
    client := github.com/sdkwork/cloudrouter-backend-sdk.NewSdkworkBackendClientWithConfig(cfg)
    client.SetAuthToken("your-auth-token")
client.SetAccessToken("your-access-token")

    // Use the SDK
    result, err := client.Ai.AgentCategoriesList()
    if err != nil {
        panic(err)
    }
    fmt.Println(result)
}
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```go
cfg := sdkhttp.NewDefaultConfig("http://localhost:18081")
client := github.com/sdkwork/cloudrouter-backend-sdk.NewSdkworkBackendClientWithConfig(cfg)

// Set custom headers
client.SetHeader("X-Custom-Header", "value")
```

## API Modules

- `client.Ai` - ai API
- `client.Billing` - billing API
- `client.Datacenter` - datacenter API
- `client.Mcp` - mcp API
- `client.Memory` - memory API
- `client.Payments` - payments API
- `client.Pricing` - pricing API
- `client.Recharges` - recharges API
- `client.Storage` - storage API
- `client.System` - system API

## Usage Examples

### ai

```go
// List agent categories
result, err := client.Ai.AgentCategoriesList()
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### billing

```go
// List recharge records
params := map[string]interface{}{
    "page": 1,
    "page_size": 2,
}
result, err := client.Billing.RechargeRecordsList(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### datacenter

```go
// List overview
result, err := client.Datacenter.OverviewRetrieve()
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### mcp

```go
// List admin categories
result, err := client.Mcp.CategoriesList()
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### memory

```go
// List memory records
result, err := client.Memory.MemoriesList()
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### payments

```go
// Backend payments providers list
params := map[string]interface{}{
    "page": 1,
    "page_size": 2,
    "status": "active",
    "provider_code": "wechat_pay",
}
result, err := client.Payments.ProvidersList(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### pricing

```go
// List pricing default regions
params := map[string]interface{}{
    "q": "q",
    "page": 2,
    "page_size": 3,
}
result, err := client.Pricing.DefaultRegionsList(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### recharges

```go
// Retrieve
result, err := client.Recharges.SettingsRetrieve()
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### storage

```go
// Backend storage default buckets list
params := map[string]interface{}{
    "cursor": "cursor",
    "page_size": 2,
    "status": "status",
    "logical_scope": "logical_scope",
    "scope_type": "scope_type",
    "scope_id": "scope_id",
    "run_type": "run_type",
}
result, err := client.Storage.DefaultBucketsList(params)
if err != nil {
    panic(err)
}
fmt.Println(result)
```

### system

```go
// List cloud router auth settings
result, err := client.System.AuthSettingsRetrieve()
if err != nil {
    panic(err)
}
fmt.Println(result)
```

## Error Handling

```go
_, err := client.Ai.AgentCategoriesList()
if err != nil {
    // Handle error
    fmt.Println("Error:", err)
    return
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

> Set `GO_RELEASE_TAG` (or `SDKWORK_RELEASE_TAG`) and push tag if needed.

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
