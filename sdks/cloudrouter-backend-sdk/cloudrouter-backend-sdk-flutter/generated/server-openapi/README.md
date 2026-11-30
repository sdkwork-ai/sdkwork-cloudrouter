# cloudrouter-backend-sdk (Flutter)

SDKWork Cloud Router backend API SDK flutter generated transport SDK

## Installation

Add to `pubspec.yaml`:

```yaml
dependencies:
  cloudrouter_backend_sdk: ^0.1.0
```

## Quick Start

```dart
import 'package:cloudrouter_backend_sdk/cloudrouter_backend_sdk.dart';

final client = SdkworkBackendClient.withBaseUrl(baseUrl: 'http://localhost:18081');
client.setAuthToken('your-auth-token');
client.setAccessToken('your-access-token');

// Use the SDK
final result = await client.ai.agentCategoriesList();
print(result);
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```dart
final client = SdkworkBackendClient.withBaseUrl(baseUrl: 'http://localhost:18081');

// Set custom headers
client.setHeader('X-Custom-Header', 'value');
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
```dart
// List agent categories
final result = await client.ai.agentCategoriesList();
print(result);
```

### billing
```dart
// List recharge records
final params = <String, dynamic>{
  'page': 1,
  'page_size': 2,
};
final result = await client.billing.rechargeRecordsList(params);
print(result);
```

### datacenter
```dart
// List overview
final result = await client.datacenter.overviewRetrieve();
print(result);
```

### mcp
```dart
// List admin categories
final result = await client.mcp.categoriesList();
print(result);
```

### memory
```dart
// List memory records
final result = await client.memory.memoriesList();
print(result);
```

### payments
```dart
// Backend payments providers list
final params = <String, dynamic>{
  'page': 1,
  'page_size': 2,
  'status': 'active',
  'provider_code': 'wechat_pay',
};
final result = await client.payments.providersList(params);
print(result);
```

### pricing
```dart
// List pricing default regions
final params = <String, dynamic>{
  'q': 'q',
  'page': 2,
  'page_size': 3,
};
final result = await client.pricing.defaultRegionsList(params);
print(result);
```

### recharges
```dart
// Retrieve
final result = await client.recharges.settingsRetrieve();
print(result);
```

### storage
```dart
// Backend storage default buckets list
final params = <String, dynamic>{
  'cursor': 'cursor',
  'page_size': 2,
  'status': 'status',
  'logical_scope': 'logical-scope',
  'scope_type': 'scope-type',
  'scope_id': '1',
  'run_type': 'run-type',
};
final result = await client.storage.defaultBucketsList(params);
print(result);
```

### system
```dart
// List cloud router auth settings
final result = await client.system.authSettingsRetrieve();
print(result);
```

## Error Handling

```dart
try {
  final result = await client.ai.agentCategoriesList();
  print(result);
} catch (e) {
  print('Error: $e');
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

> Ensure `dart pub publish --dry-run` passes before release publish.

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
