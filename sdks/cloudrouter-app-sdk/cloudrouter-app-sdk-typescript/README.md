# cloudrouter-app-sdk

SDKWork Cloud Router app API SDK

## Installation

```bash
npm install @sdkwork/cloudrouter-app-sdk
# or
yarn add @sdkwork/cloudrouter-app-sdk
# or
pnpm add @sdkwork/cloudrouter-app-sdk
```

## Quick Start

```typescript
import { SdkworkAppClient } from '@sdkwork/cloudrouter-app-sdk';

const client = new SdkworkAppClient({
  baseUrl: 'http://localhost:18082',
  timeout: 30000,
});

// Authentication
client.setAuthToken('your-auth-token');
client.setAccessToken('your-access-token');

// Use the SDK
const result = await client.ai.routing.modelGroupDefaults.retrieve();
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```typescript
import { SdkworkAppClient } from '@sdkwork/cloudrouter-app-sdk';

const client = new SdkworkAppClient({
  baseUrl: 'http://localhost:18082',
  timeout: 30000, // Request timeout in ms
  headers: {      // Custom headers
    'X-Custom-Header': 'value',
  },
});
```

## API Modules

- `client.ai` - ai API
- `client.iam` - iam API
- `client.notification` - notification API
- `client.runtime` - runtime API
- `client.system` - system API

## Usage Examples

### ai

```typescript
// List model group defaults
const result = await client.ai.routing.modelGroupDefaults.retrieve();
```

### iam

```typescript
// List settings
const result = await client.iam.users.settings.retrieve();
```

### notification

```typescript
// List notifications
const params = {
  app_id: 'app_id',
  include_archived: false,
  cursor: 'cursor',
  page_size: 4,
};
const result = await client.notification.list(params);
```

### runtime

```typescript
// List runtime invocations
const params = {
  cursor: 'cursor',
  page_size: 2,
  conversation_id: 'conversation_id',
  chat_turn_id: 'chat_turn_id',
  agent_session_id: 'agent_session_id',
  runtime: 'runtime',
  status: 'pending',
};
const result = await client.runtime.invocations.list(params);
```

### system

```typescript
// List site branding
const params = {
  tenant_code: 'tenant_code',
  organization_code: 'organization_code',
  app_id: 'app_id',
};
const result = await client.system.app.runtime.retrieve(params);
```

## Error Handling

```typescript
import { SdkworkAppClient, NetworkError, TimeoutError, AuthenticationError } from '@sdkwork/cloudrouter-app-sdk';

try {
  const result = await client.ai.routing.modelGroupDefaults.retrieve();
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
<!-- sdkwork-docs:hash=c8f7465cd89cd764576f5ab73d4faf374b21b6c085c2fbd4e3c2691a3c0ed2d4 template=1 -->
## cloudrouter-app-sdk — TypeScript

> Generated by `sdkwork-specs/tools/sync-sdk-docs.mjs` from `sdk-manifest.json` and the generated language package. Do not edit by hand.

### Package

| Fact | Value |
| --- | --- |
| SDK family | `cloudrouter-app-sdk` |
| Language | TypeScript (`typescript`) |
| Consumer package | `@sdkwork/cloudrouter-app-sdk` |
| Transport package | `cloudrouter-app-sdk-generated-typescript` |
| Workspace | `cloudrouter-app-sdk-typescript` |
| Generated output | `cloudrouter-app-sdk-typescript/generated/server-openapi` |
| Materialization | materialized |
| API authority | `sdkwork-cloudrouter.app` |
| API prefix | `/app/v3/api` |
| Auth modes | anonymous, dual-token, dual-token-or-anonymous |

### Install

```bash
npm install @sdkwork/cloudrouter-app-sdk
```

### Quick Start

Excerpt from the generated package README (`cloudrouter-app-sdk-typescript/generated/server-openapi/README.md`):

```typescript
import { SdkworkAppClient } from '@sdkwork/cloudrouter-app-sdk';

const client = new SdkworkAppClient({
  baseUrl: 'http://localhost:18082',
  timeout: 30000,
});

// Authentication
client.setAuthToken('your-auth-token');
client.setAccessToken('your-access-token');

// Use the SDK
const result = await client.ai.routing.modelGroupDefaults.retrieve();
```

### Authentication

Declared auth modes: anonymous, dual-token, dual-token-or-anonymous.

- Credentials are bound once at bootstrap through the generated token manager hook or credential provider; never pass raw auth headers per call.
- Tenant/organization context is derived by the server from verified tokens; do not send tenant selector parameters.
- Errors follow the SDKWork `ProblemDetail` shape (`code`, `traceId`, optional `i18nKey`/`locale`).

### Agent And Machine Entrypoints

- Family agent guide: [AGENTS.md](../AGENTS.md)
- Capability index: [sdk-capabilities.json](../sdk-capabilities.json)
- Integration skill: [cloudrouter-app-sdk-integration/SKILL.md](../skills/cloudrouter-app-sdk-integration/SKILL.md)
- Generated package README: `cloudrouter-app-sdk-typescript/generated/server-openapi/README.md`

### License

`AGPL-3.0-or-later` — see repository [LICENSE](../../../LICENSE).
<!-- sdkwork:sdk-docs:end -->
