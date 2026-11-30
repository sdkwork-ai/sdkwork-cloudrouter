# cloudrouter-backend-sdk (Rust)

SDKWork Cloud Router backend API SDK rust generated transport SDK

## Installation

```bash
cargo add cloudrouter-backend-sdk
```

## Quick Start

```rust
use cloudrouter_backend_sdk::{SdkworkBackendClient, SdkworkConfig};


#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = SdkworkBackendClient::new(SdkworkConfig::new("http://localhost:18081"))?;
    client.set_auth_token("your-auth-token");
client.set_access_token("your-access-token");

    let result = client.ai().agent_categories_list().await?;
    println!("{result:?}");
    Ok(())
}
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```rust
let client = SdkworkBackendClient::new(SdkworkConfig::new("http://localhost:18081"))?;
client.set_header("X-Custom-Header", "value");
```

## API Modules

- `client.ai()` - ai API
- `client.billing()` - billing API
- `client.datacenter()` - datacenter API
- `client.mcp()` - mcp API
- `client.memory()` - memory API
- `client.payments()` - payments API
- `client.pricing()` - pricing API
- `client.recharges()` - recharges API
- `client.storage()` - storage API
- `client.system()` - system API

## Usage Examples

### ai

```rust
// List agent categories
let result = client.ai().agent_categories_list().await?;
println!("{result:?}");
```

### billing

```rust
use std::collections::HashMap;
// List recharge records
let mut query = HashMap::new();
query.insert("page".to_string(), serde_json::json!(1));
query.insert("page_size".to_string(), serde_json::json!(2));
let result = client.billing().recharge_records_list(Some(&query)).await?;
println!("{result:?}");
```

### datacenter

```rust
// List overview
let result = client.datacenter().overview_retrieve().await?;
println!("{result:?}");
```

### mcp

```rust
// List admin categories
let result = client.mcp().categories_list().await?;
println!("{result:?}");
```

### memory

```rust
// List memory records
let result = client.memory().memories_list().await?;
println!("{result:?}");
```

### payments

```rust
use std::collections::HashMap;
// Backend payments providers list
let mut query = HashMap::new();
query.insert("page".to_string(), serde_json::json!(1));
query.insert("page_size".to_string(), serde_json::json!(2));
query.insert("status".to_string(), serde_json::json!("active"));
query.insert("provider_code".to_string(), serde_json::json!("wechat_pay"));
let result = client.payments().providers_list(Some(&query)).await?;
println!("{result:?}");
```

### pricing

```rust
use std::collections::HashMap;
// List pricing default regions
let mut query = HashMap::new();
query.insert("q".to_string(), serde_json::json!("q"));
query.insert("page".to_string(), serde_json::json!(2));
query.insert("page_size".to_string(), serde_json::json!(3));
let result = client.pricing().default_regions_list(Some(&query)).await?;
println!("{result:?}");
```

### recharges

```rust
// Retrieve
let result = client.recharges().settings_retrieve().await?;
println!("{result:?}");
```

### storage

```rust
use std::collections::HashMap;
// Backend storage default buckets list
let mut query = HashMap::new();
query.insert("cursor".to_string(), serde_json::json!("cursor"));
query.insert("page_size".to_string(), serde_json::json!(2));
query.insert("status".to_string(), serde_json::json!("status"));
query.insert("logical_scope".to_string(), serde_json::json!("logical-scope"));
query.insert("scope_type".to_string(), serde_json::json!("scope-type"));
query.insert("scope_id".to_string(), serde_json::json!("1"));
query.insert("run_type".to_string(), serde_json::json!("run-type"));
let result = client.storage().default_buckets_list(Some(&query)).await?;
println!("{result:?}");
```

### system

```rust
// List cloud router auth settings
let result = client.system().auth_settings_retrieve().await?;
println!("{result:?}");
```

## Error Handling

```rust
use cloudrouter_backend_sdk::{SdkworkBackendClient, SdkworkConfig};


let client = SdkworkBackendClient::new(SdkworkConfig::new("http://localhost:18081"))?;

let outcome: Result<(), _> = async {
    client.ai().agent_categories_list().await?;
    Ok(())
}.await;

match outcome {
    Ok(()) => println!("request completed"),
    Err(error) => eprintln!("request failed: {error}"),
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

> Set cargo registry credentials before `cargo publish` and use `--dry-run` first.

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
