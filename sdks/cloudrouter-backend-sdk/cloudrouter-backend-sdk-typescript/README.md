# cloudrouter-backend-sdk

SDKWork Cloud Router backend API SDK

## Installation

```bash
npm install @sdkwork/cloudrouter-backend-sdk
# or
yarn add @sdkwork/cloudrouter-backend-sdk
# or
pnpm add @sdkwork/cloudrouter-backend-sdk
```

## Quick Start

```typescript
import { SdkworkBackendClient } from '@sdkwork/cloudrouter-backend-sdk';

const client = new SdkworkBackendClient({
  baseUrl: 'http://localhost:18081',
  timeout: 30000,
});

// Authentication
client.setAuthToken('your-auth-token');
client.setAccessToken('your-access-token');

// Use the SDK
const result = await client.ai.modelProviderSettings.retrieve();
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```typescript
import { SdkworkBackendClient } from '@sdkwork/cloudrouter-backend-sdk';

const client = new SdkworkBackendClient({
  baseUrl: 'http://localhost:18081',
  timeout: 30000, // Request timeout in ms
  headers: {      // Custom headers
    'X-Custom-Header': 'value',
  },
});
```

## API Modules

- `client.ai` - ai API
- `client.billing` - billing API
- `client.datacenter` - datacenter API
- `client.payments` - payments API
- `client.pricing` - pricing API
- `client.recharges` - recharges API
- `client.storage` - storage API
- `client.system` - system API

## Usage Examples

### ai

```typescript
// List model provider settings
const result = await client.ai.modelProviderSettings.retrieve();
```

### billing

```typescript
// List recharge records
const params = {
  page: 1,
  page_size: 2,
};
const result = await client.billing.rechargeRecords.list(params);
```

### datacenter

```typescript
// List overview
const result = await client.datacenter.overview.retrieve();
```

### payments

```typescript
// Backend payments providers list
const params = {
  page: 1,
  page_size: 2,
  status: 'active',
  provider_code: 'wechat_pay',
};
const result = await client.payments.providers.list(params);
```

### pricing

```typescript
// List pricing default regions
const params = {
  q: 'q',
  page: 2,
  page_size: 3,
};
const result = await client.pricing.defaultRegions.list(params);
```

### recharges

```typescript
// Retrieve
const result = await client.recharges.settings.retrieve();
```

### storage

```typescript
// Backend storage default buckets list
const params = {
  cursor: 'cursor',
  page_size: 2,
  status: 'status',
  logical_scope: 'logical_scope',
  scope_type: 'scope_type',
  scope_id: 'scope_id',
  run_type: 'run_type',
};
const result = await client.storage.defaultBuckets.list(params);
```

### system

```typescript
// List cloud router auth settings
const result = await client.system.auth.settings.retrieve();
```

## Error Handling

```typescript
import { SdkworkBackendClient, NetworkError, TimeoutError, AuthenticationError } from '@sdkwork/cloudrouter-backend-sdk';

try {
  const result = await client.ai.modelProviderSettings.retrieve();
} catch (error) {
  if (error instanceof AuthenticationError) {
    console.error('Authentication failed:', error.message);
  } else if (error instanceof TimeoutError) {
    console.error('Request timed out:', error.message);
  } else if (error instanceof NetworkError) {
    console.error('Network error:', error.message);
  } else {
    throw error;
  }
}
```

## Publishing

This SDK includes cross-platform publish scripts in `bin/`:
- `bin/publish-core.mjs`
- `bin/publish.sh`
- `bin/publish.ps1`

TypeScript check and publish commands materialize workspace dependency versions in a temporary tarball with pnpm. They reject local-only dependency protocols before npm publication and do not rewrite the source `package.json`.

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

> Configure npm registry credentials before release publish.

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

<!-- sdkwork:sdk-docs:start -->
<!-- sdkwork-docs:hash=005d8aa22eebfb19a0ed3a77bde5b9f450fd305610cc2793ee4a8c4342c3cb8a template=1 -->
## cloudrouter-backend-sdk — TypeScript

> Generated by `sdkwork-specs/tools/sync-sdk-docs.mjs` from `sdk-manifest.json` and the generated language package. Do not edit by hand.

### Package

| Fact | Value |
| --- | --- |
| SDK family | `cloudrouter-backend-sdk` |
| Language | TypeScript (`typescript`) |
| Consumer package | `@sdkwork/cloudrouter-backend-sdk` |
| Transport package | `cloudrouter-backend-sdk-generated-typescript` |
| Workspace | `cloudrouter-backend-sdk-typescript` |
| Generated output | `cloudrouter-backend-sdk-typescript/generated/server-openapi` |
| Materialization | materialized |
| API authority | `sdkwork-cloudrouter.backend` |
| API prefix | `/backend/v3/api` |
| Auth modes | dual-token |

### Install

```bash
npm install @sdkwork/cloudrouter-backend-sdk
```

### Quick Start

Excerpt from the generated package README (`cloudrouter-backend-sdk-typescript/generated/server-openapi/README.md`):

```typescript
import { SdkworkBackendClient } from '@sdkwork/cloudrouter-backend-sdk';

const client = new SdkworkBackendClient({
  baseUrl: 'http://localhost:18081',
  timeout: 30000,
});

// Authentication
client.setAuthToken('your-auth-token');
client.setAccessToken('your-access-token');

// Use the SDK
const result = await client.ai.modelProviderSettings.retrieve();
```

### Authentication

Declared auth modes: dual-token.

- Credentials are bound once at bootstrap through the generated token manager hook or credential provider; never pass raw auth headers per call.
- Tenant/organization context is derived by the server from verified tokens; do not send tenant selector parameters.
- Errors follow the SDKWork `ProblemDetail` shape (`code`, `traceId`, optional `i18nKey`/`locale`).

### Agent And Machine Entrypoints

- Family agent guide: [AGENTS.md](../AGENTS.md)
- Capability index: [sdk-capabilities.json](../sdk-capabilities.json)
- Integration skill: [cloudrouter-backend-sdk-integration/SKILL.md](../skills/cloudrouter-backend-sdk-integration/SKILL.md)
- Generated package README: `cloudrouter-backend-sdk-typescript/generated/server-openapi/README.md`

### License

`AGPL-3.0-or-later` — see repository [LICENSE](../../../LICENSE).
<!-- sdkwork:sdk-docs:end -->
