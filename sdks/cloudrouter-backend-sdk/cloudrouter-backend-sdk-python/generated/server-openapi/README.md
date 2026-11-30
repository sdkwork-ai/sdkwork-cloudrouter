# cloudrouter-backend-sdk (Python)

SDKWork Cloud Router backend API SDK python generated transport SDK

## Installation

```bash
pip install sdkwork-cloudrouter-backend-sdk
```

## Quick Start

```python
from sdkwork_cloudrouter_backend_sdk import SdkworkBackendClient, SdkConfig

config = SdkConfig(
    base_url="http://localhost:18081",
)

client = SdkworkBackendClient(config)
client.set_auth_token("your-auth-token")
client.set_access_token("your-access-token")

# Use the SDK
result = client.ai.agent_categories.list()
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```python
from sdkwork_cloudrouter_backend_sdk import SdkworkBackendClient, SdkConfig

config = SdkConfig(
    base_url="http://localhost:18081",
)

client = SdkworkBackendClient(config)
client.set_header('X-Custom-Header', 'value')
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

```python
# List agent categories
result = client.ai.agent_categories.list()
print(result)
```

### billing

```python
# List recharge records
params = {
    'page': 1,
    'page_size': 2,
}
result = client.billing.recharge_records.list(params)
print(result)
```

### datacenter

```python
# List overview
result = client.datacenter.overview.retrieve()
print(result)
```

### mcp

```python
# List admin categories
result = client.mcp.categories.list()
print(result)
```

### memory

```python
# List memory records
result = client.memory.list_memories()
print(result)
```

### payments

```python
# Backend payments providers list
params = {
    'page': 1,
    'page_size': 2,
    'status': 'active',
    'provider_code': 'wechat_pay',
}
result = client.payments.providers.list(params)
print(result)
```

### pricing

```python
# List pricing default regions
params = {
    'q': 'q',
    'page': 2,
    'page_size': 3,
}
result = client.pricing.default_regions.list(params)
print(result)
```

### recharges

```python
# Retrieve
result = client.recharges.settings.retrieve()
print(result)
```

### storage

```python
# Backend storage default buckets list
params = {
    'cursor': 'cursor',
    'page_size': 2,
    'status': 'status',
    'logical_scope': 'logical_scope',
    'scope_type': 'scope_type',
    'scope_id': 'scope_id',
    'run_type': 'run_type',
}
result = client.storage.default_buckets.list(params)
print(result)
```

### system

```python
# List cloud router auth settings
result = client.system.auth.settings.retrieve()
print(result)
```

## Error Handling

```python
try:
    client.ai.agent_categories.list()
except Exception as error:
    print(f"Error: {error}")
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

> Configure Python package registry credentials before release publish.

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
