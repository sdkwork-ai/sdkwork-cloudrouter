# cloudrouter-backend-sdk (C#)

SDKWork Cloud Router backend API SDK csharp generated transport SDK

## Installation

```bash
dotnet add package Sdkwork.CloudRouter.Backend.Sdk
```

Or add to your `.csproj`:

```xml
<PackageReference Include="Sdkwork.CloudRouter.Backend.Sdk" Version="0.1.0" />
```

## Quick Start

```csharp
using Sdkwork.CloudRouter.Backend.Models;
using Sdkwork.CloudRouter.Backend;
using SDKwork.Common.Core;

var config = new SdkConfig("http://localhost:18081");
var client = new SdkworkBackendClient(config);
client.SetAuthToken("your-auth-token");
client.SetAccessToken("your-access-token");

var result = await client.Ai.AgentCategoriesListAsync();
Console.WriteLine(result);
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```csharp
var config = new SdkConfig("http://localhost:18081");
var client = new SdkworkBackendClient(config);

// Set custom headers
client.SetHeader("X-Custom-Header", "value");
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

```csharp
// List agent categories
var result = await client.Ai.AgentCategoriesListAsync();
Console.WriteLine(result);
```

### billing

```csharp
// List recharge records
var query = new Dictionary<string, object>
{
    ["page"] = 1,
    ["page_size"] = 2,
};
var result = await client.Billing.RechargeRecordsListAsync(query);
Console.WriteLine(result);
```

### datacenter

```csharp
// List overview
var result = await client.Datacenter.OverviewRetrieveAsync();
Console.WriteLine(result);
```

### mcp

```csharp
// List admin categories
var result = await client.Mcp.CategoriesListAsync();
Console.WriteLine(result);
```

### memory

```csharp
// List memory records
var result = await client.Memory.MemoriesListAsync();
Console.WriteLine(result);
```

### payments

```csharp
// Backend payments providers list
var query = new Dictionary<string, object>
{
    ["page"] = 1,
    ["page_size"] = 2,
    ["status"] = "active",
    ["provider_code"] = "wechat_pay",
};
var result = await client.Payments.ProvidersListAsync(query);
Console.WriteLine(result);
```

### pricing

```csharp
// List pricing default regions
var query = new Dictionary<string, object>
{
    ["q"] = "q",
    ["page"] = 2,
    ["page_size"] = 3,
};
var result = await client.Pricing.DefaultRegionsListAsync(query);
Console.WriteLine(result);
```

### recharges

```csharp
// Retrieve
var result = await client.Recharges.SettingsRetrieveAsync();
Console.WriteLine(result);
```

### storage

```csharp
// Backend storage default buckets list
var query = new Dictionary<string, object>
{
    ["cursor"] = "cursor",
    ["page_size"] = 2,
    ["status"] = "status",
    ["logical_scope"] = "logical-scope",
    ["scope_type"] = "scope-type",
    ["scope_id"] = "1",
    ["run_type"] = "run-type",
};
var result = await client.Storage.DefaultBucketsListAsync(query);
Console.WriteLine(result);
```

### system

```csharp
// List cloud router auth settings
var result = await client.System.AuthSettingsRetrieveAsync();
Console.WriteLine(result);
```

## Error Handling

```csharp
try
{
    await client.Ai.AgentCategoriesListAsync();
}
catch (HttpRequestException ex)
{
    Console.WriteLine($"Error: {ex.Message}");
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

> Configure NuGet registry credentials before release publish.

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
