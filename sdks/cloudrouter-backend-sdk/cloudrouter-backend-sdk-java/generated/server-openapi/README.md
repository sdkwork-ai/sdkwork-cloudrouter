# cloudrouter-backend-sdk (Java)

SDKWork Cloud Router backend API SDK java generated transport SDK

## Installation

Add to your `pom.xml`:

```xml
<dependency>
    <groupId>com.sdkwork.cloudrouter</groupId>
    <artifactId>cloudrouter-backend-sdk</artifactId>
    <version>0.1.0</version>
</dependency>
```

Or with Gradle:

```groovy
implementation 'com.sdkwork.cloudrouter:cloudrouter-backend-sdk:0.1.0'
```

## Quick Start

```java
import com.sdkwork.cloudrouter.backend.SdkworkBackendClient;
import com.sdkwork.common.core.Types;
import com.sdkwork.cloudrouter.backend.model.*;

public class Main {
    public static void main(String[] args) throws Exception {
        Types.SdkConfig config = new Types.SdkConfig("http://localhost:18081");
        SdkworkBackendClient client = new SdkworkBackendClient(config);
        client.setAuthToken("your-auth-token");
client.setAccessToken("your-access-token");

        // Use the SDK
        AgentCategoriesListResult result = client.getAi().agentCategoriesList();
        System.out.println(result);
    }
}
```

## Authentication

```text
Authorization: Bearer <authToken>
Access-Token: <accessToken>
```


## Configuration (Non-Auth)

```java
Types.SdkConfig config = new Types.SdkConfig("http://localhost:18081");
SdkworkBackendClient client = new SdkworkBackendClient(config);

// Set custom headers
client.getHttpClient().setHeader("X-Custom-Header", "value");
```

## API Modules

- `client.getAi()` - ai API
- `client.getBilling()` - billing API
- `client.getDatacenter()` - datacenter API
- `client.getMcp()` - mcp API
- `client.getMemory()` - memory API
- `client.getPayments()` - payments API
- `client.getPricing()` - pricing API
- `client.getRecharges()` - recharges API
- `client.getStorage()` - storage API
- `client.getSystem()` - system API

## Usage Examples

### ai

```java
// List agent categories
AgentCategoriesListResult result = client.getAi().agentCategoriesList();
System.out.println(result);
```

### billing

```java
// List recharge records
Map<String, Object> params = new LinkedHashMap<>();
params.put("page", 1);
params.put("page_size", 2);
RechargeRecordsListResult result = client.getBilling().rechargeRecordsList(params);
System.out.println(result);
```

### datacenter

```java
// List overview
OverviewRetrieveResult result = client.getDatacenter().overviewRetrieve();
System.out.println(result);
```

### mcp

```java
// List admin categories
CategoriesListResult result = client.getMcp().categoriesList();
System.out.println(result);
```

### memory

```java
// List memory records
MemoriesListResult result = client.getMemory().memoriesList();
System.out.println(result);
```

### payments

```java
// Backend payments providers list
Map<String, Object> params = new LinkedHashMap<>();
params.put("page", 1);
params.put("page_size", 2);
params.put("status", "active");
params.put("provider_code", "wechat_pay");
ProvidersListResult result = client.getPayments().providersList(params);
System.out.println(result);
```

### pricing

```java
// List pricing default regions
Map<String, Object> params = new LinkedHashMap<>();
params.put("q", "q");
params.put("page", 2);
params.put("page_size", 3);
DefaultRegionsListResult result = client.getPricing().defaultRegionsList(params);
System.out.println(result);
```

### recharges

```java
// Retrieve
SettingsRetrieveResult result = client.getRecharges().settingsRetrieve();
System.out.println(result);
```

### storage

```java
// Backend storage default buckets list
Map<String, Object> params = new LinkedHashMap<>();
params.put("cursor", "cursor");
params.put("page_size", 2);
params.put("status", "status");
params.put("logical_scope", "logical-scope");
params.put("scope_type", "scope-type");
params.put("scope_id", "1");
params.put("run_type", "run-type");
DefaultBucketsListResult result = client.getStorage().defaultBucketsList(params);
System.out.println(result);
```

### system

```java
// List cloud router auth settings
AuthSettingsRetrieveResult result = client.getSystem().authSettingsRetrieve();
System.out.println(result);
```

## Error Handling

```java
try {
    AgentCategoriesListResult result = client.getAi().agentCategoriesList();
    System.out.println(result);
} catch (Exception e) {
    System.err.println("Error: " + e.getMessage());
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

> Use Maven `settings.xml` credentials and optional `MAVEN_PUBLISH_PROFILE`.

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
