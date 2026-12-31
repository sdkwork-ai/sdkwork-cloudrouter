import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { getLoadErrorMessage } from "./packages/sdkwork-cloudroutes-pc-commons/src/load-error.ts";
import { formatUserAgentDeviceLabel } from "./packages/sdkwork-cloudroutes-pc-commons/src/user-agent.ts";
import { createClientOperationToken, createIdempotencyParams } from "./packages/sdkwork-cloudroutes-pc-commons/src/idempotency.ts";
import {
  ensureSdkworkApiSuccess,
  readApiItems,
  readRequiredApiItems,
  readApiRecord,
  readRequiredNumber,
  readRequiredNonNegativeNumber,
  readRequiredString,
  readRequiredApiItem,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/api-result.ts";
import {
  clearStoredAppSessionToken,
  getStoredAppSessionAccessToken,
  getStoredAppSessionAuthToken,
  loadStoredAppSessionToken,
  storeAppSessionFromResult,
  } from "./packages/sdkwork-cloudroutes-pc-commons/src/app-session-token.ts";
import {
  buildPortalAuthLoginRedirect,
  hasStoredPortalSession,
  isPortalAuthRoute,
  isPortalSignOutPath,
  PORTAL_AUTH_BASE_PATH,
  PORTAL_AUTH_SIGN_OUT_PATH,
  resolvePortalLoginRequiredAction,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/portal-auth.ts";
import {
  ANONYMOUS_PORTAL_ACCOUNT,
  fetchPortalAccountProfile,
  loadPortalAccountProfile,
  readPortalAccountProfileFromClaims,
  resolvePortalAccountInitials,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/portal-account.ts";
import { PORTAL_EXTERNAL_TAILWIND_SOURCES } from "./src/portal-external-tailwind-sources.ts";
import { LEGAL_DOCUMENTS, resolveLegalLocale } from "@sdkwork/documents-pc-legal/documents";
import { LEGAL_DOCUMENT_IDS, LEGAL_DOCUMENT_PATHS } from "@sdkwork/documents-pc-legal/paths";
import { resources as cloudRouterI18nResources } from "@sdkwork/cloudrouter-pc-i18n";
import { normalizeGeneratedSdkBaseUrl, resolveCanonicalDependencySurfaceBaseUrl, resolveSharedDependencySurfaceBaseUrl } from "./packages/sdkwork-cloudroutes-pc-commons/src/sdk-base-url.ts";
import { formatRechargeCurrencyAmount } from "./packages/sdkwork-cloudroutes-pc-commons/src/recharge-math.ts";
import {
  createCloudRouterAiSdkClient,
  createCloudRouterBackendSdkClient,
  createSdkworkAgentAppSdkClient,
  getCloudRouterAiSdkClient,
  getCloudRouterGlobalTokenManager,
  prepareCloudRouterCredentialEntryTokens,
  resetCloudRouterSdkClients,
  resolveRequiredAppbaseAppBaseUrl,
  resolveRequiredMessagingAppBaseUrl,
  SDK_SYSTEM_CONFIG,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts";
import {
  readMediaResource,
  readMediaResourceUrl,
  toExternalUrlMediaResource,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/media-resource.ts";
import {
  optionalBoundedPositiveInteger,
  optionalInteger,
  optionalPositiveInteger,
  optionalText,
  pruneUndefinedQueryParams,
  requiredSafePathSegment,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/sdk-request-boundary.ts";
import { createAppSession, revokeAppSession } from "./packages/sdkwork-cloudroutes-pc-commons/src/sessionService.ts";
import { verifyCurrentPortalAdminAccess } from "./packages/sdkwork-cloudroutes-pc-commons/src/portal-session.ts";
import {
  hasPortalAdminSurfaceAccess,
  readPortalPermissionScope,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/portal-permission-scope.ts";
import { API_BASE_URL } from "./packages/sdkwork-cloudroutes-pc-commons/src/utils/env.ts";
import { syntaxHighlightJson } from "./packages/sdkwork-cloudroutes-pc-commons/src/utils/index.ts";
import {
  createReferenceSidebarGroupElementId,
  createReferenceSidebarGroupKey,
  isReferenceSidebarGroupCollapsed,
  toggleReferenceSidebarGroup,
} from "./packages/sdkwork-cloudroutes-pc-commons/src/reference-sidebar-groups.ts";
import { readAdminResourceCollectionMeta } from "./packages/sdkwork-cloudroutes-pc-commons/src/components/AdminResourceCenter.tsx";
import { resolveReferenceSchemaDocumentOrigins } from "./packages/sdkwork-cloudroutes-pc-commons/src/documents-reference-runtime-adapter.ts";
import { generateCodeSnippets } from "./packages/sdkwork-cloudrouter-pc-core/src/index.ts";

const originalCryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
const originalFetch = globalThis.fetch;
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window");

function readPortalSource(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

function withCrypto<T>(cryptoValue: Crypto | undefined, fn: () => T): T {
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    enumerable: true,
    value: cryptoValue,
  });

  try {
    return fn();
  } finally {
    if (originalCryptoDescriptor) {
      Object.defineProperty(globalThis, "crypto", originalCryptoDescriptor);
    } else {
      delete (globalThis as { crypto?: Crypto }).crypto;
    }
  }
}

test("createClientOperationToken uses @sdkwork/utils uuid", () => {
  const token = withCrypto(
    {
      randomUUID: () => "11111111-2222-4333-8444-555555555555",
      getRandomValues: (array: Uint8Array) => array,
    } as unknown as Crypto,
    () => createClientOperationToken(" api-key "),
  );

  assert.equal(token, "api-key-11111111-2222-4333-8444-555555555555");
});

test("formatUserAgentDeviceLabel returns compact device and client information", () => {
  assert.equal(
    formatUserAgentDeviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36"),
    "Windows / Chrome",
  );
  assert.equal(
    formatUserAgentDeviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Version/17.5 Mobile/15E148 Safari/604.1"),
    "iPhone / Safari",
  );
  assert.equal(formatUserAgentDeviceLabel("curl/8.7.1"), "CLI / curl");
  assert.equal(formatUserAgentDeviceLabel(""), "Unknown");
});

test("createClientOperationToken falls back when crypto.randomUUID is unavailable", () => {
  const token = withCrypto(
    {
      getRandomValues: (array: Uint8Array) => {
        for (let index = 0; index < array.length; index += 1) {
          array[index] = index + 1;
        }
        return array;
      },
    } as unknown as Crypto,
    () => createClientOperationToken("request"),
  );

  assert.equal(token, "request-01020304-0506-4708-890a-0b0c0d0e0f10");
});

test("createClientOperationToken fails closed when secure randomness is unavailable", () => {
  assert.throws(
    () => withCrypto(undefined, () => createClientOperationToken("request")),
    /Web Crypto API is not available/,
  );
});

test("formatRechargeCurrencyAmount prefers currency symbols for standard recharge currencies", () => {
  assert.equal(formatRechargeCurrencyAmount("29.90", "CNY"), "¥29.90");
  assert.equal(formatRechargeCurrencyAmount("100", "USD"), "$100.00");
  assert.equal(formatRechargeCurrencyAmount("5", "EUR"), "€5.00");
  assert.equal(formatRechargeCurrencyAmount("0", "CNY"), "¥0.00");
});

test("createIdempotencyParams creates only idempotency keys for generated SDK write calls", () => {
  const params = withCrypto(
    {
      randomUUID: () => "11111111-2222-4333-8444-555555555555",
      getRandomValues: (array: Uint8Array) => array,
    } as unknown as Crypto,
    () => createIdempotencyParams(" commerce-wallet-topup "),
  );

  assert.deepEqual(params, {
    idempotencyKey: "commerce-wallet-topup-11111111-2222-4333-8444-555555555555",
  });
});

test("curl snippet conversion strips caller-owned request id headers", () => {
  const snippets = generateCodeSnippets(`curl https://api.example.test/v1/chat/completions \\
  -H "Authorization: Bearer sk-test" \\
  -H "X-Request-Id: client-generated" \\
  -H "Vendor-Request-Id: client-generated" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"gpt-4o","messages":[]}'`);

  assert.equal(snippets.cURL.includes("X-Request-Id"), false);
  assert.equal(snippets.cURL.includes("Vendor-Request-Id"), false);
  assert.equal(snippets.JavaScript?.includes("X-Request-Id"), false);
  assert.equal(snippets.JavaScript?.includes("Vendor-Request-Id"), false);
  assert.equal(snippets.Python?.includes("X-Request-Id"), false);
  assert.equal(snippets.Python?.includes("Vendor-Request-Id"), false);
  assert.equal(snippets.JavaScript?.includes("Authorization"), true);
  assert.equal(snippets.Python?.includes("Content-Type"), true);
});

test("getLoadErrorMessage returns Error messages", () => {
  assert.equal(getLoadErrorMessage(new Error("network unavailable"), "Fallback"), "network unavailable");
});

test("getLoadErrorMessage falls back for empty or non-Error values", () => {
  assert.equal(getLoadErrorMessage(new Error(""), "Fallback"), "Fallback");
  assert.equal(getLoadErrorMessage("network unavailable", "Fallback"), "Fallback");
  assert.equal(getLoadErrorMessage({ message: "raw object" }, "Fallback"), "Fallback");
  assert.equal(getLoadErrorMessage(null, "Fallback"), "Fallback");
});

test("normalizeGeneratedSdkBaseUrl strips generated SDK API prefixes from deployment base URLs", () => {
  assert.equal(normalizeGeneratedSdkBaseUrl("/app/v3/api", "/app/v3/api"), "");
  assert.equal(normalizeGeneratedSdkBaseUrl("https://tenant.example.com/app/v3/api", "/app/v3/api"), "https://tenant.example.com");
  assert.equal(
    normalizeGeneratedSdkBaseUrl("https://tenant.example.com/base/app/v3/api", "/app/v3/api"),
    "https://tenant.example.com/base",
  );
  assert.equal(normalizeGeneratedSdkBaseUrl("/backend/v3/api", "/backend/v3/api"), "");
  assert.equal(normalizeGeneratedSdkBaseUrl("https://admin.example.com/backend/v3/api/", "/backend/v3/api"), "https://admin.example.com");
  assert.equal(
    normalizeGeneratedSdkBaseUrl("http://127.0.0.1:3900/app/v3/api", "/app/v3/api"),
    "http://127.0.0.1:3900",
  );
});

test("normalizeGeneratedSdkBaseUrl preserves raw origins and unrelated root-relative bases", () => {
  assert.equal(normalizeGeneratedSdkBaseUrl("https://tenant.example.com", "/app/v3/api"), "https://tenant.example.com");
  assert.equal(normalizeGeneratedSdkBaseUrl("/tenant-a", "/app/v3/api"), "/tenant-a");
  assert.equal(normalizeGeneratedSdkBaseUrl("", "/app/v3/api"), "");
});

type BrowserRuntimeLocationStub = {
  hostname: string;
  protocol: string;
  port: string;
  origin: string;
};

function withBrowserRuntimeDocument<T>(
  document: Record<string, string>,
  fn: () => T,
  location: BrowserRuntimeLocationStub = {
    hostname: "127.0.0.1",
    protocol: "http:",
    port: "4734",
    origin: "http://127.0.0.1:4734",
  },
): T {
  const globals = globalThis as unknown as Record<string, unknown>;
  const previousBridge = globals.SDKWORK_RUNTIME_ENV;
  // `readRuntimeEnv` falls back to process.env in Node; the host process env
  // (e.g. SDKWORK_DEPLOYMENT_PROFILE=standalone from a desktop shell) must not
  // reshape the browser document simulation.
  const shadowedProcessKeys = [
    "SDKWORK_DEPLOY_MODE",
    "SDKWORK_DEPLOYMENT_PROFILE",
    "SDKWORK_API_BASE_URL",
    "SDKWORK_API_DEV_PORT",
    "VITE_SDKWORK_DEPLOY_MODE",
    "VITE_SDKWORK_DEPLOYMENT_PROFILE",
    "VITE_API_BASE_URL",
  ];
  const previousProcessEnv = new Map(shadowedProcessKeys.map((key) => [key, process.env[key]]));
  for (const key of shadowedProcessKeys) {
    delete process.env[key];
  }
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    enumerable: true,
    value: { __CLOUDROUTER_ENV__: document, location },
  });
  globals.SDKWORK_RUNTIME_ENV = document;
  try {
    return fn();
  } finally {
    for (const [key, value] of previousProcessEnv) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    if (previousBridge === undefined) {
      delete globals.SDKWORK_RUNTIME_ENV;
    } else {
      globals.SDKWORK_RUNTIME_ENV = previousBridge;
    }
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, "window", originalWindowDescriptor);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
}

test("dev:cloud dependency bases stay same-origin instead of deriving the gateway dev port", () => {
  // The dev runtime document authors the canonical same-origin RELATIVE bases
  // (BROWSER_RUNTIME_ENV_SPEC.md §2/§5.1). `resolveSharedDependencySurfaceBaseUrl`
  // must return them instead of calling `resolveBaseUrl()` with no candidate,
  // which derived `http://127.0.0.1:3910` (sdk-common's cloud-gateway dev port)
  // and made IAM/auth startup calls fail with ERR_CONNECTION_REFUSED.
  const devCloudDocument = {
    VITE_API_BASE_URL: "/v1",
    VITE_CLOUDROUTER_APP_API_BASE_URL: "/app/v3/api",
    VITE_CLOUDROUTER_BACKEND_API_BASE_URL: "/backend/v3/api",
    VITE_CLOUDROUTER_OPEN_API_BASE_URL: "/v1",
    VITE_SDKWORK_DEPLOYMENT_PROFILE: "cloud",
    VITE_SDKWORK_CLOUDROUTER_ROUTER_PROFILE_ID: "cloud.development",
  };
  withBrowserRuntimeDocument(devCloudDocument, () => {
    assert.equal(resolveSharedDependencySurfaceBaseUrl("/app/v3/api"), "/app/v3/api");
    assert.equal(resolveSharedDependencySurfaceBaseUrl("/backend/v3/api"), "/backend/v3/api");
    assert.equal(resolveSharedDependencySurfaceBaseUrl("/v1"), "/v1");
    // Generated SDK transport root: the canonical prefix folds to the empty
    // same-origin base, never to a fabricated gateway dev port.
    assert.equal(
      normalizeGeneratedSdkBaseUrl(resolveSharedDependencySurfaceBaseUrl("/app/v3/api")!, "/app/v3/api"),
      "",
    );
    assert.equal(
      normalizeGeneratedSdkBaseUrl(resolveSharedDependencySurfaceBaseUrl("/backend/v3/api")!, "/backend/v3/api"),
      "",
    );
    // The two dependency chains without an inline VITE_CLOUDROUTER_* fallback
    // (the IAM/auth and messaging startup paths) resolve through the authored
    // surface bases too.
    assert.equal(resolveRequiredAppbaseAppBaseUrl({}), "/app/v3/api");
    assert.equal(resolveRequiredMessagingAppBaseUrl({}), "/app/v3/api");
    const resolved = [
      resolveSharedDependencySurfaceBaseUrl("/app/v3/api"),
      resolveSharedDependencySurfaceBaseUrl("/backend/v3/api"),
      resolveRequiredAppbaseAppBaseUrl({}),
      resolveRequiredMessagingAppBaseUrl({}),
    ].join(" ");
    assert.doesNotMatch(resolved, /3910|api-dev\.sdkwork\.com/u);
  });
});

test("deployed cloud documents keep the absolute dependency family base", () => {
  const deployedCloudDocument = {
    VITE_API_BASE_URL: "https://api.sdkwork.com/v1",
    VITE_CLOUDROUTER_APP_API_BASE_URL: "https://api.sdkwork.com/app/v3/api",
    VITE_CLOUDROUTER_BACKEND_API_BASE_URL: "https://api.sdkwork.com/backend/v3/api",
    VITE_CLOUDROUTER_OPEN_API_BASE_URL: "https://api.sdkwork.com/v1",
    VITE_SDKWORK_DEPLOYMENT_PROFILE: "cloud",
  };
  withBrowserRuntimeDocument(
    deployedCloudDocument,
    () => {
      assert.equal(
        resolveSharedDependencySurfaceBaseUrl("/app/v3/api"),
        "https://api.sdkwork.com/app/v3/api",
      );
      assert.equal(
        normalizeGeneratedSdkBaseUrl(resolveSharedDependencySurfaceBaseUrl("/app/v3/api")!, "/app/v3/api"),
        "https://api.sdkwork.com",
      );
      assert.equal(
        resolveSharedDependencySurfaceBaseUrl("/backend/v3/api"),
        "https://api.sdkwork.com/backend/v3/api",
      );
    },
    {
      hostname: "router.sdkwork.com",
      protocol: "https:",
      port: "",
      origin: "https://router.sdkwork.com",
    },
  );
});

test("declared cloud build documents resolve to the matching deployment family member", () => {
  // Real build document (etc/browser/runtime-env.cloud.production.json): the
  // authored surface base is the `;`-joined multi-domain family, not a single
  // origin. The dependency base must select the family member of the page's
  // domain and keep exactly one origin.
  const cloudProduction = JSON.parse(
    readPortalSource("./etc/browser/runtime-env.cloud.production.json"),
  ) as Record<string, string> & { cloudApiBaseUrls?: string[] };
  const primaryApiOrigin = cloudProduction.cloudApiBaseUrls?.[0];
  assert.ok(primaryApiOrigin, "cloud production runtime document must declare its primary API origin");
  const document = {
    VITE_API_BASE_URL: cloudProduction.openApiBaseUrl,
    VITE_CLOUDROUTER_APP_API_BASE_URL: cloudProduction.appApiBaseUrl,
    VITE_CLOUDROUTER_BACKEND_API_BASE_URL: cloudProduction.backendApiBaseUrl,
    VITE_CLOUDROUTER_OPEN_API_BASE_URL: cloudProduction.openApiBaseUrl,
    VITE_SDKWORK_DEPLOYMENT_PROFILE: "cloud",
  };
  const sdkworkLocation = {
    hostname: "router.sdkwork.com",
    protocol: "https:",
    port: "",
    origin: "https://router.sdkwork.com",
  };
  withBrowserRuntimeDocument(document, () => {
    assert.equal(resolveSharedDependencySurfaceBaseUrl("/app/v3/api"), "https://api.sdkwork.com/app/v3/api");
    assert.equal(
      resolveSharedDependencySurfaceBaseUrl("/backend/v3/api"),
      "https://api.sdkwork.com/backend/v3/api",
    );
  }, sdkworkLocation);

  // Multi-domain family selection follows the page's registered domain.
  withBrowserRuntimeDocument(document, () => {
    assert.equal(resolveSharedDependencySurfaceBaseUrl("/app/v3/api"), "https://api.birdcoder.com/app/v3/api");
  }, {
    hostname: "router.birdcoder.com",
    protocol: "https:",
    port: "",
    origin: "https://router.birdcoder.com",
  });

  // Defensive: a page no declared candidate matches keeps the PRIMARY declared
  // origin instead of deriving the gateway dev port.
  withBrowserRuntimeDocument(document, () => {
    assert.equal(resolveSharedDependencySurfaceBaseUrl("/app/v3/api"), `${primaryApiOrigin}/app/v3/api`);
  });
});

test("reference document origins resolve to the API gateway in cross-origin cloud builds", () => {
  // The cloud portal is a static bundle: page-relative `/openapi/*` documents
  // only exist on the API gateway origin, so the reference loaders need that
  // origin to reach the schema-tabs manifest and the per-surface documents.
  const cloudProduction = JSON.parse(
    readPortalSource("./etc/browser/runtime-env.cloud.production.json"),
  ) as Record<string, string>;
  withBrowserRuntimeDocument(
    {
      VITE_API_BASE_URL: cloudProduction.openApiBaseUrl,
      VITE_CLOUDROUTER_OPEN_API_BASE_URL: cloudProduction.openApiBaseUrl,
      VITE_SDKWORK_DEPLOYMENT_PROFILE: "cloud",
    },
    () => {
      assert.deepEqual(
        resolveReferenceSchemaDocumentOrigins(),
        ["https://api.sdkwork.com"],
      );
    },
    {
      hostname: "router.sdkwork.com",
      protocol: "https:",
      port: "",
      origin: "https://router.sdkwork.com",
    },
  );

  // Same-origin (standalone) documents keep the page origin and add no extra
  // document origin.
  withBrowserRuntimeDocument(
    {
      VITE_API_BASE_URL: "/v1",
      VITE_CLOUDROUTER_OPEN_API_BASE_URL: "/v1",
      VITE_SDKWORK_DEPLOYMENT_PROFILE: "standalone",
    },
    () => {
      assert.deepEqual(resolveReferenceSchemaDocumentOrigins(), []);
    },
    {
      hostname: "router.sdkwork.com",
      protocol: "https:",
      port: "",
      origin: "https://router.sdkwork.com",
    },
  );
});

test("declared standalone build documents stay same-origin", () => {
  // Real build document (etc/browser/runtime-env.standalone.production.json):
  // every SDK base is the canonical same-origin root `/`.
  const standaloneProduction = JSON.parse(
    readPortalSource("./etc/browser/runtime-env.standalone.production.json"),
  ) as Record<string, string>;
  const document = {
    VITE_API_BASE_URL: standaloneProduction.openApiBaseUrl,
    VITE_CLOUDROUTER_APP_API_BASE_URL: standaloneProduction.appApiBaseUrl,
    VITE_CLOUDROUTER_BACKEND_API_BASE_URL: standaloneProduction.backendApiBaseUrl,
    VITE_SDKWORK_DEPLOYMENT_PROFILE: "standalone",
  };
  withBrowserRuntimeDocument(document, () => {
    assert.equal(resolveSharedDependencySurfaceBaseUrl("/app/v3/api"), "/app/v3/api");
    assert.equal(resolveSharedDependencySurfaceBaseUrl("/backend/v3/api"), "/backend/v3/api");
    assert.equal(
      normalizeGeneratedSdkBaseUrl(resolveSharedDependencySurfaceBaseUrl("/app/v3/api")!, "/app/v3/api"),
      "",
    );
  }, {
    hostname: "router.sdkwork.com",
    protocol: "https:",
    port: "",
    origin: "https://router.sdkwork.com",
  });
});

test("documents without authored surface bases keep the same-origin prefix", () => {
  // Legacy bundle: only the shared API base exists. A relative shared base IS
  // the same-origin contract, so no host/port derivation may run.
  withBrowserRuntimeDocument(
    { VITE_API_BASE_URL: "/v1", VITE_SDKWORK_DEPLOYMENT_PROFILE: "cloud" },
    () => {
      assert.equal(resolveSharedDependencySurfaceBaseUrl("/app/v3/api"), "/app/v3/api");
      assert.equal(resolveSharedDependencySurfaceBaseUrl("/backend/v3/api"), "/backend/v3/api");
    },
  );
});

test("standalone dev keeps the same same-origin dependency bases", () => {
  withBrowserRuntimeDocument(
    {
      VITE_API_BASE_URL: "/v1",
      VITE_CLOUDROUTER_APP_API_BASE_URL: "/app/v3/api",
      VITE_CLOUDROUTER_BACKEND_API_BASE_URL: "/backend/v3/api",
      VITE_SDKWORK_DEPLOYMENT_PROFILE: "standalone",
      VITE_SDKWORK_CLOUDROUTER_ROUTER_PROFILE_ID: "standalone.development",
    },
    () => {
      assert.equal(resolveSharedDependencySurfaceBaseUrl("/app/v3/api"), "/app/v3/api");
      assert.equal(resolveRequiredAppbaseAppBaseUrl({}), "/app/v3/api");
      assert.equal(
        normalizeGeneratedSdkBaseUrl(resolveSharedDependencySurfaceBaseUrl("/backend/v3/api")!, "/backend/v3/api"),
        "",
      );
    },
  );
});

test("dependency base resolution never derives from an empty candidate list", () => {
  // Regression guard for the 3910 defect: `resolveBaseUrlWithAlignProtocol()`
  // with no candidates derives sdk-common's cloud-gateway dev port on a local
  // page, which the dev ingress never serves.
  const source = readPortalSource(
    "./packages/sdkwork-cloudroutes-pc-commons/src/sdk-base-url.ts",
  );
  assert.doesNotMatch(source, /resolveBaseUrlWithAlignProtocol\(\s*\)/u);
  assert.match(source, /VITE_CLOUDROUTER_APP_API_BASE_URL/u);
  assert.match(source, /VITE_CLOUDROUTER_BACKEND_API_BASE_URL/u);
});

test("agents app SDK factory preserves the canonical app-api surface URL", async () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts", import.meta.url),
    "utf8",
  );
  assert.match(source, /resolveDependencyAppSurfaceBaseUrl\(options, 'VITE_SDKWORK_AGENT_APP_API_BASE_URL'\)/);
  // Scope the guard to buildAgentAppConfig's own body: later sibling builders
  // legitimately call normalizeGeneratedSdkBaseUrl, and a file-wide lazy regex
  // would match across them.
  const agentAppConfigBody = source.slice(
    source.indexOf("function buildAgentAppConfig"),
    source.indexOf("function buildAgentBackendConfig"),
  );
  assert.doesNotMatch(agentAppConfigBody, /normalizeGeneratedSdkBaseUrl\(/);

  const requestedUrls: string[] = [];
  const tokenManager = getCloudRouterGlobalTokenManager();
  tokenManager.setTokens({ accessToken: "agents-test-access-token" });
  globalThis.fetch = async (input) => {
    requestedUrls.push(String(input));
    return new Response(
      JSON.stringify({
        code: 0,
        data: {
          items: [],
          pageInfo: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
        },
      }),
      { headers: { "content-type": "application/json" }, status: 200 },
    );
  };

  try {
    const sameOriginClient = createSdkworkAgentAppSdkClient({ tokenManager });
    await sameOriginClient.ai.agents.list({ scope: "market", page: 1, pageSize: 20 });

    const hostedClient = createSdkworkAgentAppSdkClient({
      appBaseUrl: "https://tenant.example.com/router/app/v3/api",
      tokenManager,
    });
    await hostedClient.ai.agents.list({ scope: "market", page: 1, pageSize: 20 });
  } finally {
    tokenManager.clearTokens();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
  }

  assert.deepEqual(requestedUrls, [
    "/app/v3/api/ai/agents?scope=market&page=1&page_size=20",
    "https://tenant.example.com/router/app/v3/api/ai/agents?scope=market&page=1&page_size=20",
  ]);
});

test("canonical dependency surface base keeps every authored browser shape usable", () => {
  // The agents app SDK rejects an empty base URL and strips `/app/v3/api`
  // itself, so the factory must hand it ONE canonical surface URL for each
  // shape a browser document may author (BROWSER_RUNTIME_ENV_SPEC §5.1).
  assert.equal(resolveCanonicalDependencySurfaceBaseUrl(undefined, "/app/v3/api"), undefined);
  assert.equal(resolveCanonicalDependencySurfaceBaseUrl("   ", "/app/v3/api"), undefined);
  // Standalone documents author the same-origin ROOT; folding that to `''`
  // aborted the agents client with "base URL must not be empty".
  assert.equal(resolveCanonicalDependencySurfaceBaseUrl("/", "/app/v3/api"), "/app/v3/api");
  assert.equal(resolveCanonicalDependencySurfaceBaseUrl("/app/v3/api", "/app/v3/api"), "/app/v3/api");
  assert.equal(
    resolveCanonicalDependencySurfaceBaseUrl("/tenant-a", "/app/v3/api"),
    "/tenant-a/app/v3/api",
  );
  // Already canonical surface URLs stay verbatim, mount subpath included.
  assert.equal(
    resolveCanonicalDependencySurfaceBaseUrl("https://tenant.example.com/router/app/v3/api/", "/app/v3/api"),
    "https://tenant.example.com/router/app/v3/api",
  );
  assert.equal(
    resolveCanonicalDependencySurfaceBaseUrl("https://tenant.example.com/router", "/app/v3/api"),
    "https://tenant.example.com/router/app/v3/api",
  );
  // A cloud document authors the `;`-joined domain family: select one member
  // and append the canonical prefix instead of passing the raw list through.
  assert.equal(
    resolveCanonicalDependencySurfaceBaseUrl(
      "https://api-dev.sdkwork.com;https://api-dev.birdcoder.com",
      "/app/v3/api",
    ),
    "https://api-dev.sdkwork.com/app/v3/api",
  );
});

test("standalone same-origin root document constructs the agents app SDK client", async () => {
  // Regression: the standalone build document authors
  // `VITE_CLOUDROUTER_APP_API_BASE_URL: '/'`, which the agents app SDK reduced
  // to an empty transport base and rejected in its constructor, so the console
  // agent catalog failed with "Agents App SDK base URL must not be empty."
  const standaloneDocument = {
    VITE_API_BASE_URL: "/",
    VITE_CLOUDROUTER_APP_API_BASE_URL: "/",
    VITE_CLOUDROUTER_BACKEND_API_BASE_URL: "/",
    VITE_CLOUDROUTER_OPEN_API_BASE_URL: "/",
    VITE_SDKWORK_APPBASE_APP_API_BASE_URL: "/",
    VITE_SDKWORK_CLOUDROUTER_ROUTER_DEPLOYMENT_PROFILE: "standalone",
    VITE_SDKWORK_CLOUDROUTER_ROUTER_PROFILE_ID: "standalone.development",
  };
  const requestedUrls: string[] = [];
  const tokenManager = getCloudRouterGlobalTokenManager();
  tokenManager.setTokens({ accessToken: "agents-standalone-access-token" });
  globalThis.fetch = async (input) => {
    requestedUrls.push(String(input));
    return new Response(
      JSON.stringify({
        code: 0,
        data: {
          items: [],
          pageInfo: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
        },
      }),
      { headers: { "content-type": "application/json" }, status: 200 },
    );
  };

  try {
    assert.equal(
      withBrowserRuntimeDocument(standaloneDocument, () =>
        resolveCanonicalDependencySurfaceBaseUrl("/", "/app/v3/api")),
      "/app/v3/api",
    );
    const client = withBrowserRuntimeDocument(standaloneDocument, () =>
      createSdkworkAgentAppSdkClient({ tokenManager }));
    await client.ai.agents.list({ scope: "market", page: 1, pageSize: 20 });
  } finally {
    tokenManager.clearTokens();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
  }

  assert.deepEqual(requestedUrls, [
    "/app/v3/api/ai/agents?scope=market&page=1&page_size=20",
  ]);
});

test("media resource helpers keep structural media as objects", () => {
  const resource = toExternalUrlMediaResource("https://cdn.example.test/media.png", "image");

  assert.deepEqual(resource, {
    kind: "image",
    source: "external_url",
    url: "https://cdn.example.test/media.png",
    publicUrl: "https://cdn.example.test/media.png",
  });
  assert.equal(readMediaResourceUrl(resource), "https://cdn.example.test/media.png");
  assert.equal(readMediaResourceUrl("https://cdn.example.test/media.png"), "");
  assert.equal(readMediaResource("https://cdn.example.test/media.png"), undefined);
});

test("reference sidebar group collapse state defaults expanded and toggles by system category key", () => {
  assert.equal(isReferenceSidebarGroupCollapsed({}, "gateway", "chat"), false);
  assert.equal(createReferenceSidebarGroupKey("gateway", "chat"), "gateway::chat");

  const collapsed = toggleReferenceSidebarGroup({}, "gateway", "chat");
  assert.deepEqual(collapsed, { "gateway::chat": true });
  assert.equal(isReferenceSidebarGroupCollapsed(collapsed, "gateway", "chat"), true);
  assert.equal(isReferenceSidebarGroupCollapsed(collapsed, "app", "chat"), false);

  const expanded = toggleReferenceSidebarGroup(collapsed, "gateway", "chat");
  assert.deepEqual(expanded, {});
  assert.equal(isReferenceSidebarGroupCollapsed(expanded, "gateway", "chat"), false);
});

test("reference sidebar group element ids are safe and stable for aria controls", () => {
  assert.equal(
    createReferenceSidebarGroupElementId("api-reference-sidebar-group", "Cloud Router Open API", "Chat / Responses"),
    "api-reference-sidebar-group-cloud-router-open-api-chat-responses",
  );
  assert.equal(
    createReferenceSidebarGroupElementId("sdk-reference-sidebar-group", "", ""),
    "sdk-reference-sidebar-group-system-category",
  );
});

test("api base url defaults to same-origin edge gateway path when runtime env is absent", () => {
  assert.equal(API_BASE_URL, "/v1");
});

test("generated SDK metadata declares independent runtime base URL variables for every SDK surface", () => {
  assert.equal(SDK_SYSTEM_CONFIG.gateway.runtimeEnvName, "VITE_CLOUDROUTER_OPEN_API_BASE_URL");
  assert.equal(SDK_SYSTEM_CONFIG.app.runtimeEnvName, "VITE_CLOUDROUTER_APP_API_BASE_URL");
  assert.equal(SDK_SYSTEM_CONFIG.backend.runtimeEnvName, "VITE_CLOUDROUTER_BACKEND_API_BASE_URL");
});

test("documents runtime adapter prefers documents app base URL, then cloudrouter app base URL, then APP_API_PREFIX", () => {
  const source = readPortalSource("./packages/sdkwork-cloudroutes-pc-commons/src/documents-reference-runtime-adapter.ts");

  const documentsEnvIndex = source.indexOf("VITE_SDKWORK_DOCUMENTS_APP_API_BASE_URL");
  const cloudRouterEnvIndex = source.indexOf("VITE_CLOUDROUTER_APP_API_BASE_URL");
  const apiPrefixFallbackIndex = source.lastIndexOf("?? APP_API_PREFIX");

  assert.ok(documentsEnvIndex !== -1, "documents runtime adapter must read VITE_SDKWORK_DOCUMENTS_APP_API_BASE_URL");
  assert.ok(cloudRouterEnvIndex !== -1, "documents runtime adapter must retain VITE_CLOUDROUTER_APP_API_BASE_URL fallback");
  assert.ok(apiPrefixFallbackIndex !== -1, "documents runtime adapter must fall back to APP_API_PREFIX");
  assert.ok(documentsEnvIndex < cloudRouterEnvIndex, "documents runtime adapter must prefer the dedicated documents API base URL");
  assert.ok(cloudRouterEnvIndex < apiPrefixFallbackIndex, "documents runtime adapter must fall back to the cloudrouter app API base URL before APP_API_PREFIX");
});

test("documents runtime adapter caches a singleton SDK client bound to the cloudrouter token manager", () => {
  const source = readPortalSource("./packages/sdkwork-cloudroutes-pc-commons/src/documents-reference-runtime-adapter.ts");

  assert.match(source, /let documentsAppSdkClient: SdkworkDocumentsAppClient \| null = null;/);
  assert.match(source, /if \(!documentsAppSdkClient\) \{/);
  assert.match(source, /documentsAppSdkClient = createClient\(\{/);
  assert.match(source, /baseUrl: resolveDocumentsAppApiBaseUrl\(\),/);
  assert.match(source, /normalizeGeneratedSdkBaseUrl\(/);
  assert.match(source, /tokenManager: getCloudRouterGlobalTokenManager\(\),/);
  assert.match(source, /return documentsAppSdkClient as unknown as DocumentsAppSdkClient;/);
});

test("portal bootstrap mounts the documents runtime provider with the cloudrouter adapter", () => {
  const source = readPortalSource("./src/main.tsx");

  assert.match(source, /import \{ PortalQueryProvider, PortalErrorBoundary, cloudRouterDocumentsReferenceRuntime \} from '@sdkwork\/cloudroutes-pc-commons';/);
  assert.match(source, /import \{ DocumentsReferenceRuntimeProvider \} from '@sdkwork\/documents-pc-commons';/);
  assert.match(source, /<DocumentsReferenceRuntimeProvider value=\{cloudRouterDocumentsReferenceRuntime\}>/);
  assert.match(source, /<App \/>/);
  assert.match(source, /<\/DocumentsReferenceRuntimeProvider>/);
});

test("portal error boundary renders inside the i18n provider so its labels translate", () => {
  const source = readPortalSource("./src/main.tsx");

  const i18nProviderIndex = source.indexOf("<SdkworkI18nProvider");
  const boundaryIndex = source.indexOf("<PortalErrorBoundary>");
  const boundaryCloseIndex = source.indexOf("</PortalErrorBoundary>");
  const i18nProviderCloseIndex = source.lastIndexOf("</SdkworkI18nProvider>");

  assert.ok(i18nProviderIndex !== -1, "bootstrap must mount the i18n provider");
  assert.ok(boundaryIndex !== -1, "bootstrap must mount the portal error boundary");
  assert.ok(
    i18nProviderIndex < boundaryIndex,
    "the error boundary must be nested inside the i18n provider",
  );
  assert.ok(
    boundaryCloseIndex < i18nProviderCloseIndex,
    "the error boundary must close before the i18n provider",
  );
  assert.ok(
    source.indexOf("<App />") > boundaryIndex && source.indexOf("<App />") < boundaryCloseIndex,
    "the error boundary must wrap the app tree",
  );
});

test("portal shell offsets embedded documents routes below the fixed navbar", () => {
  const shellSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-shell/src/AppShellLayout.tsx");
  const indexCssSource = (readPortalSource("./src/index.css") + readPortalSource("./src/styles/feature.css"));

  assert.match(shellSource, /navbarAuthenticatedActionsStart/);
  assert.match(shellSource, /authenticatedActionsStart=\{navbarAuthenticatedActionsStart\}/);
  assert.match(shellSource, /PORTAL_HOST_OFFSET_ROUTE_PATTERN/);
  assert.match(shellSource, /product-docs\|docs\|dev-docs\|api-reference/);
  assert.match(shellSource, /sdkwork-cloudrouter-documents-host-offset flex-1/);
  assert.match(indexCssSource, /\.sdkwork-cloudrouter-documents-host-offset \{/);
  assert.match(indexCssSource, /padding-top: var\(--sdkwork-portal-navbar-height, 4rem\);/);
  assert.match(indexCssSource, /\.sdkwork-cloudrouter-documents-host-offset \.sdkwork-documents-shell-page-root \{/);
  assert.match(indexCssSource, /\.sdkwork-documents-shell-sticky-sidebar \{/);
});

test("portal shell offsets community workspace routes below the fixed navbar", () => {
  const shellSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-shell/src/AppShellLayout.tsx");
  const indexCssSource = (readPortalSource("./src/index.css") + readPortalSource("./src/styles/feature.css"));

  // Circle pages are ordinary workspace pages: no hero and no self-owned top
  // inset, so the fixed navbar would otherwise render on top of the circle
  // title. The offset ships with the shell's existing host-offset class.
  assert.match(shellSource, /\|partner-join\|community\|privacy/);
  assert.match(
    indexCssSource,
    /\.sdkwork-cloudrouter-documents-host-offset \{\s*padding-top: var\(--sdkwork-portal-navbar-height, 4rem\);/,
  );
});

test("portal shell offsets playground routes below the fixed navbar", () => {
  const shellSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-shell/src/AppShellLayout.tsx");
  const pageSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-playground/src/pages/Playground.tsx");
  const indexCssSource = (readPortalSource("./src/index.css") + readPortalSource("./src/styles/feature.css"));

  assert.match(shellSource, /sdkwork-cloudrouter-playground-host-offset flex-1/);
  assert.match(shellSource, /isPlayground/);
  assert.match(indexCssSource, /\.sdkwork-cloudrouter-playground-host-offset \{/);
  assert.match(indexCssSource, /position:\s*fixed;/);
  assert.match(indexCssSource, /top:\s*var\(--sdkwork-portal-navbar-height, 4rem\);/);
  assert.match(indexCssSource, /--sdkwork-playground-workspace-sidebar-width:/);
  assert.match(indexCssSource, /--sdkwork-playground-chat-sidebar-width:/);
  assert.match(indexCssSource, /--sdkwork-playground-rail-width:/);
  assert.match(indexCssSource, /\.sdkwork-playground-workspace-sidebar \{/);
  assert.match(indexCssSource, /\.sdkwork-playground-rail-item \{/);
  assert.match(indexCssSource, /\.sdkwork-playground-chat-sidebar \{/);
  assert.match(indexCssSource, /--sdkwork-studio-bg:/);
  assert.match(indexCssSource, /--sdkwork-image-generation-bg: var\(--sdkwork-studio-bg\)/);
  assert.match(indexCssSource, /\.sdkwork-playground-chat-composer__submit/);
  assert.match(indexCssSource, /\.sdkwork-playground-chat-message-bubble--user/);
  assert.match(pageSource, /flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden/);
  assert.doesNotMatch(pageSource, /pt-\[58px\]/);
  assert.doesNotMatch(pageSource, /h-\[100dvh\]/);
});

test("portal index.css registers tailwind sources for all external workspace UI integrations", () => {
  const indexCssSource = (readPortalSource("./src/index.css") + readPortalSource("./src/styles/feature.css"));

  for (const source of PORTAL_EXTERNAL_TAILWIND_SOURCES) {
    assert.match(
      indexCssSource,
      new RegExp(`@source "${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}";`),
      `index.css must register tailwind source: ${source}`,
    );
  }
});

test("portal i18n consumes documents catalogs from sdkwork-documents", () => {
  const resourcesSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/index.ts");
  const mainSource = readPortalSource("./src/main.tsx");

  assert.match(resourcesSource, /from '@sdkwork\/documents-pc-i18n'/);
  assert.match(resourcesSource, /publicDocsMessages/);
  assert.match(resourcesSource, /publicApiReferenceMessages/);
  assert.match(resourcesSource, /publicSdkReferenceMessages/);
  assert.match(resourcesSource, /publicLegalMessages/);
  assert.doesNotMatch(resourcesSource, /\.\/public\/docs/);
  assert.match(mainSource, /platformName: 'Cloud Router'/);
  assert.match(mainSource, /defaultVariables=/);
});

test("documents legal pages ship complete bilingual policy documents", () => {
  for (const documentId of LEGAL_DOCUMENT_IDS) {
    for (const locale of ["en", "zh"] as const) {
      const document = LEGAL_DOCUMENTS[locale][documentId];

      assert.equal(document.id, documentId);
      assert.equal(document.locale, locale);
      assert.equal(document.path, LEGAL_DOCUMENT_PATHS[documentId]);
      assert.match(document.path, /^\/[a-z-]+$/);
      assert.ok(document.title.length >= 2, `${documentId}/${locale} title is too short`);
      assert.ok(document.summary.length >= 40, `${documentId}/${locale} summary is too short`);
      assert.match(document.effectiveDate, /^\d{4}-\d{2}-\d{2}$/);
      assert.match(document.lastUpdated, /^\d{4}-\d{2}-\d{2}$/);
      assert.match(document.contactEmail, /^[^@\s]+@[^@\s]+$/);
      assert.ok(document.sections.length >= 4, `${documentId}/${locale} needs real sections`);

      const sectionIds = new Set<string>();
      for (const section of document.sections) {
        assert.match(section.id, /^[a-z0-9-]+$/, `${documentId}/${locale} section id must be a stable anchor`);
        assert.ok(!sectionIds.has(section.id), `${documentId}/${locale} has duplicate section ${section.id}`);
        sectionIds.add(section.id);
        assert.ok(section.heading.trim().length > 0);
        assert.ok(section.blocks.length > 0);

        for (const block of section.blocks) {
          switch (block.type) {
            case "paragraph":
              assert.ok(block.text.trim().length > 0);
              break;
            case "bulletList":
            case "numberedList":
              assert.ok(block.items.length > 0);
              assert.ok(block.items.every((item) => item.trim().length > 0));
              break;
            case "table":
              assert.ok(block.columns.length >= 2);
              assert.ok(block.rows.length > 0);
              assert.ok(
                block.rows.every((row) => row.length === block.columns.length),
                `${documentId}/${locale}/${section.id} table rows must match the column count`,
              );
              break;
            case "callout":
              assert.ok(block.title.trim().length > 0);
              assert.ok(block.text.trim().length > 0);
              break;
            case "definitions":
              assert.ok(block.items.length > 0);
              assert.ok(block.items.every((item) => item.term.trim().length > 0 && item.description.trim().length > 0));
              break;
            default: {
              const exhaustive: never = block;
              assert.fail(`unhandled legal block ${String(exhaustive)}`);
            }
          }
        }
      }
    }
  }
});

test("documents legal page chrome is bilingual and resolvable for host locales", () => {
  const englishLegalKeys = Object.keys(cloudRouterI18nResources.en.translation)
    .filter((key) => key.startsWith("legal."))
    .sort();
  const chineseLegalKeys = Object.keys(cloudRouterI18nResources.zh.translation)
    .filter((key) => key.startsWith("legal."))
    .sort();

  assert.ok(englishLegalKeys.length >= 12, "documents legal chrome must reach the portal catalog");
  assert.deepEqual(chineseLegalKeys, englishLegalKeys);
  assert.match(cloudRouterI18nResources.en.translation["legal.page.fallbackNotice"], /\{\{locale\}\}/);

  assert.equal(resolveLegalLocale("zh-CN"), "zh");
  assert.equal(resolveLegalLocale("zh-Hant"), "zh");
  assert.equal(resolveLegalLocale("en-GB"), "en");
  assert.equal(resolveLegalLocale("de-DE"), "en");
  assert.equal(resolveLegalLocale(undefined), "en");
});

test("portal mounts the shared sdkwork-documents legal policy pages", () => {
  const appSource = readPortalSource("./src/App.tsx");
  const shellSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-shell/src/AppShellLayout.tsx");
  const footerSource = readPortalSource("./packages/sdkwork-cloudroutes-pc-commons/src/components/Footer.tsx");

  assert.match(appSource, /from '@sdkwork\/documents-pc-legal\/paths'/);
  assert.match(appSource, /import\('@sdkwork\/documents-pc-legal'\)/);
  assert.match(appSource, /LEGAL_DOCUMENT_PATHS\['privacy-policy'\]/);
  assert.match(appSource, /LEGAL_DOCUMENT_PATHS\['terms-of-service'\]/);
  assert.match(appSource, /LEGAL_DOCUMENT_PATHS\['cookie-policy'\]/);
  assert.match(shellSource, /privacy\|terms\|cookies/);
  assert.match(footerSource, /href: '\/cookies'/);
});

test("admin exposes the document center module backed by the shared documents editor", () => {  const registrySource = readPortalSource("./packages/sdkwork-cloudrouter-pc-admin-shell/src/adminModuleRegistry.ts");
  const hostSource = readPortalSource("./src/admin/cloudRouterAdminHostMount.tsx");
  const moduleSettingsSource = readPortalSource("./packages/sdkwork-cloudroutes-pc-commons/src/admin-modules.ts");
  const mainSource = readPortalSource("./src/main.tsx");

  assert.match(registrySource, /id: 'documentCenter'/);
  assert.match(registrySource, /pathPrefixes: \['\/admin\/documents'\]/);
  assert.match(registrySource, /path: '\/admin\/documents\/new'/);
  assert.match(moduleSettingsSource, /id: 'documentCenter'/);
  assert.match(hostSource, /documents-pc-admin-documents/);
  assert.match(hostSource, /DocumentsAdminRuntimeProvider/);
  assert.match(hostSource, /createCloudRouterDocumentsAdminClient/);
  assert.match(mainSource, /documents-pc-admin-documents\/styles\.css/);
});

test("portal serves public documents at /docs and relocates developer docs to /dev-docs", () => {
  const appSource = readPortalSource("./src/App.tsx");
  const shellSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-shell/src/AppShellLayout.tsx");
  const menuSource = readPortalSource("./packages/sdkwork-cloudroutes-pc-commons/src/homepage-menu.ts");
  const footerSource = readPortalSource("./packages/sdkwork-cloudroutes-pc-commons/src/components/Footer.tsx");

  assert.match(appSource, /path="\/docs"/);
  assert.match(appSource, /path="\/docs\/:documentRef"/);
  assert.match(appSource, /documents-pc-public-documents\/runtime/);
  assert.match(appSource, /createCloudRouterPublicDocumentsClient/);
  assert.match(shellSource, /path="\/dev-docs"/);
  assert.match(shellSource, /to="\/dev-docs\/api-reference"/);
  // The API reference header entry lives in the operator-configurable registry now.
  assert.match(menuSource, /'\/dev-docs\/api-reference'/);
  assert.match(footerSource, /'\/dev-docs\/product-docs'/);
});

test("sdk clients use a static IAM runtime reset dependency so Vite can chunk the portal deterministically", () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts", import.meta.url),
    "utf8",
  );
  const iamRuntimeSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/iam-runtime.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /from '\.\/iam-runtime\.ts';/);
  assert.doesNotMatch(source, /await import\('\.\/iam-runtime\.ts'\)/);
  assert.doesNotMatch(
    iamRuntimeSource,
    /SDKWORK_IAM_BOOTSTRAP_|readCloudRouterRuntimeEnv\('SDKWORK_APP_ID'\)/u,
    "Cloud Router IAM runtime must not read runtime identity scope from bootstrap env variables.",
  );
  assert.match(
    iamRuntimeSource,
    /appId:\s*resolveCloudRouterDeployApplicationId\(\)/u,
    "Cloud Router IAM runtime must take its app identity from the deploy application anchor.",
  );
  assert.doesNotMatch(
    iamRuntimeSource,
    /sdkwork-cloudrouter/u,
    "Cloud Router IAM runtime must not fall back to the retired IAM runtime app id.",
  );
});

test("global token manager seeds bootstrap access token before login session exists", () => {
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();
  const previousAccessToken = process.env.SDKWORK_ACCESS_TOKEN;
  process.env.SDKWORK_ACCESS_TOKEN = "bootstrap-access-token";

  try {
    assert.equal(getCloudRouterGlobalTokenManager().getAccessToken(), "bootstrap-access-token");
    assert.equal(getCloudRouterGlobalTokenManager().getAuthToken(), undefined);
  } finally {
    if (previousAccessToken === undefined) {
      delete process.env.SDKWORK_ACCESS_TOKEN;
    } else {
      process.env.SDKWORK_ACCESS_TOKEN = previousAccessToken;
    }
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
  }
});

test("stored login session replaces bootstrap access token in global token manager", () => {
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();
  const previousAccessToken = process.env.SDKWORK_ACCESS_TOKEN;
  process.env.SDKWORK_ACCESS_TOKEN = "bootstrap-access-token";

  try {
    storeAppSessionFromResult({
      accessToken: "session-access-token",
      authToken: "session-auth-token",
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    });

    assert.equal(getCloudRouterGlobalTokenManager().getAccessToken(), "session-access-token");
    assert.equal(getCloudRouterGlobalTokenManager().getAuthToken(), "session-auth-token");
  } finally {
    if (previousAccessToken === undefined) {
      delete process.env.SDKWORK_ACCESS_TOKEN;
    } else {
      process.env.SDKWORK_ACCESS_TOKEN = previousAccessToken;
    }
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
  }
});

test("stored session token helpers strip Bearer prefixes from persisted tokens", () => {
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();

  try {
    storeAppSessionFromResult({
      accessToken: "Bearer session-access-token",
      authToken: "Bearer session-auth-token",
      refreshToken: "Bearer session-refresh-token",
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      context: {
        tenantId: "100001",
        userId: "1",
        sessionId: "session-1",
      },
    });

    assert.equal(getStoredAppSessionAccessToken(), "session-access-token");
    assert.equal(getStoredAppSessionAuthToken(), "session-auth-token");
    assert.equal(loadStoredAppSessionToken()?.refreshToken, "session-refresh-token");
    assert.equal(getCloudRouterGlobalTokenManager().getAccessToken(), "session-access-token");
    assert.equal(getCloudRouterGlobalTokenManager().getAuthToken(), "session-auth-token");
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
  }
});

test("credential entry token preparation restores bootstrap access token over stored session tokens", () => {
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();
  const previousAccessToken = process.env.SDKWORK_ACCESS_TOKEN;
  process.env.SDKWORK_ACCESS_TOKEN = "bootstrap-access-token";

  try {
    storeAppSessionFromResult({
      accessToken: "session-access-token",
      authToken: "session-auth-token",
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    });

    const tokenManager = getCloudRouterGlobalTokenManager();
    prepareCloudRouterCredentialEntryTokens();

    assert.equal(tokenManager.getAccessToken(), "bootstrap-access-token");
    assert.equal(tokenManager.getAuthToken(), undefined);
  } finally {
    if (previousAccessToken === undefined) {
      delete process.env.SDKWORK_ACCESS_TOKEN;
    } else {
      process.env.SDKWORK_ACCESS_TOKEN = previousAccessToken;
    }
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
  }
});

test("open gateway SDK clients never inherit portal session tokens", () => {
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();

  try {
    storeAppSessionFromResult({
      accessToken: "access-token-open-gateway",
      authToken: "auth-token-open-gateway",
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    });

    const implicitClient = getCloudRouterAiSdkClient() as unknown as {
      httpClient?: { authConfig?: { authMode?: string; tokenManager?: { getAccessToken?: () => string | undefined } } };
    };
    assert.equal(implicitClient.httpClient?.authConfig?.tokenManager?.getAccessToken?.(), undefined);

    const explicitClient = createCloudRouterAiSdkClient({
      apiKey: "sk-open-gateway",
    }) as unknown as {
      httpClient?: { authConfig?: { apiKey?: string; authMode?: string; tokenManager?: { getAccessToken?: () => string | undefined } } };
    };
    assert.equal(explicitClient.httpClient?.authConfig?.authMode, "apikey");
    assert.equal(explicitClient.httpClient?.authConfig?.apiKey, "sk-open-gateway");
    assert.equal(explicitClient.httpClient?.authConfig?.tokenManager?.getAccessToken?.(), undefined);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
  }
});

test("commons exports an adaptive admin table shell with a fixed footer slot", () => {
  const shellSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/AdminTableShell.tsx", import.meta.url),
    "utf8",
  );
  const indexSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/index.ts", import.meta.url),
    "utf8",
  );

  for (const marker of [
    "export interface AdminTableShellProps",
    "export function AdminTableShell",
    "min-h-0 flex-1 overflow-hidden",
    "min-h-0 flex-1 overflow-auto",
    "data-admin-table-shell-viewport",
    "data-admin-table-shell-footer",
  ]) {
    assert.ok(shellSource.includes(marker), `missing admin table shell marker: ${marker}`);
  }

  // Either spelling satisfies the intent here, which is that the barrel re-exports
  // AdminTableShell. The extension-qualified form is the one to prefer: this package's
  // `src/` still carries stray in-place `tsc` emit beside its sources, and a bare
  // specifier resolves to the stale `.js` copy ahead of the real source.
  assert.match(indexSource, /export \* from '\.\/components\/AdminTableShell(?:\.tsx)?';/);
});

test("navbar notification dropdown has a portal-side outside click dismiss guard", () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx", import.meta.url),
    "utf8",
  );

  for (const marker of [
    "const notificationBellRef = useRef<HTMLDivElement>(null)",
    "const handleNotificationPointerDown = (event: PointerEvent) => {",
    "notificationBellRef.current.contains(target)",
    "notificationBellRef.current.querySelector('[role=\"menu\"]')",
    "notificationBellRef.current.querySelector<HTMLButtonElement>('button[aria-label]')",
    "toggleButton?.click()",
    "document.addEventListener('pointerdown', handleNotificationPointerDown, true)",
    "document.removeEventListener('pointerdown', handleNotificationPointerDown, true)",
    "ref={notificationBellRef}",
    "data-cloud-notification-bell",
  ]) {
    assert.ok(source.includes(marker), `missing navbar notification dismiss marker: ${marker}`);
  }
});

test("portal notification service composes the shared service with canonical pagination and app scope", () => {
  const serviceSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/notificationService.ts", import.meta.url),
    "utf8",
  );
  const navbarSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx", import.meta.url),
    "utf8",
  );

  for (const marker of [
    "createSdkworkNotificationService({",
    "appId: DEFAULT_NOTIFICATION_APP_ID",
    "page_size: DEFAULT_NOTIFICATION_PAGE_SIZE",
    "pageSize: params?.page_size ?? DEFAULT_NOTIFICATION_PAGE_SIZE",
    "appSdkClient.notification.acknowledge.create(notificationId)",
    "appSdkClient.notification.popupSeen.create(notificationId)",
  ]) {
    assert.ok(serviceSource.includes(marker), `missing shared notification service marker: ${marker}`);
  }

  assert.doesNotMatch(serviceSource, /createIdempotencyParams/u);
  assert.ok(navbarSource.includes("service={notificationService}"));
  assert.ok(navbarSource.includes("const notificationService = useMemo(() => createPortalNotificationService(), [])"));
});

test("portal notification facade remains typed and backend SDK construction has no cross-domain compatibility overlay", () => {
  const notificationSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/notificationService.ts", import.meta.url),
    "utf8",
  );
  const sdkClientsSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts", import.meta.url),
    "utf8",
  );

  for (const marker of [
    "export type PortalNotificationClient = SdkworkNotificationGeneratedClient;",
    "appSdkClient.notification.list({",
    "appSdkClient.notification.acknowledge.create(notificationId)",
    "appSdkClient.notification.popupSeen.create(notificationId)",
  ]) {
    assert.ok(notificationSource.includes(marker), `missing notification client facade marker: ${marker}`);
  }

  assert.doesNotMatch(notificationSource, /appId: params\?\.appId/u);

  for (const marker of [
    "BackendDomainDependencyOverlay",
    "createBackendDomainCanonicalFacade",
    "attachManagementAlias",
    "facade.catalog.spus",
    "CloudRouterBackendDomainTransportSdkClient",
  ]) {
    assert.equal(sdkClientsSource.includes(marker), false, `retired backend aggregation marker must be absent: ${marker}`);
  }

  assert.match(
    sdkClientsSource,
    /createCloudRouterBackendSdkClient[\s\S]*?new SdkworkBackendClient\(buildBackendConfig\(options\)\)/,
  );

  assert.doesNotMatch(
    sdkClientsSource,
    /TCommerce extends SdkworkBackendClient\['commerce'\] & SdkworkCommerceGeneratedBackendClient/,
  );
});

test("cloudrouter backend client constructs without loading business-domain SDK resources", () => {
  const client = createCloudRouterBackendSdkClient({
    backendBaseUrl: "http://127.0.0.1:18081/backend/v3/api",
  });
  const resources = client as unknown as Record<string, unknown>;

  assert.equal(resources.catalog, undefined);
  assert.equal(resources.orders, undefined);
  assert.equal(resources.wallet, undefined);
  assert.equal(typeof client.system.monitor.nodes.list, "function");
  assert.equal(typeof client.system.rateLimits.ip.list, "function");
});

test("iam directory app operations keep one canonical params shape before the appbase SDK boundary", () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/iamDirectoryApiOperations.ts", import.meta.url),
    "utf8",
  );

  for (const marker of [
    "organization_id?:",
    "department_id?:",
    "user_id?:",
    "scope_id?:",
    "page_size?:",
    "params.pageSize ?? params.page_size",
  ]) {
    assert.doesNotMatch(source, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  for (const marker of [
    "organizationId?: string;",
    "departmentId?: string;",
    "userId?: string;",
    "scopeId?: string;",
    "pageSize?: number;",
    "...(params.q ? { q: params.q } : {})",
  ]) {
    assert.ok(source.includes(marker), `missing canonical IAM directory params marker: ${marker}`);
  }
});

test("runtime stream URL uses standard lower snake case query parameters", () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/runtime.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /\?after_event_no=/);
  assert.doesNotMatch(source, /\?afterEventNo=/);
});

test("admin resource center collection metadata reads only the canonical pageSize field", () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/AdminResourceCenter.tsx", import.meta.url),
    "utf8",
  );

  assert.deepEqual(
    readAdminResourceCollectionMeta({ data: { total: 42, page: 2, pageSize: 20 } }),
    { total: 42, page: 2, pageSize: 20 },
  );
  assert.deepEqual(
    readAdminResourceCollectionMeta({
      data: {
        items: [],
        pageInfo: {
          mode: "offset",
          page: 2,
          pageSize: 20,
          totalItems: "42",
          totalPages: 3,
          hasMore: true,
        },
      },
    }),
    { total: 42, totalPages: 3, hasMore: true, page: 2, pageSize: 20 },
  );
  assert.deepEqual(
    readAdminResourceCollectionMeta({
      data: {
        items: [],
        pageInfo: {
          mode: "offset",
          page: 1,
          pageSize: 20,
          totalItems: "9007199254740993",
          totalPages: 450359962737050,
          hasMore: true,
        },
      },
    }),
    { totalPages: 450359962737050, hasMore: true, page: 1, pageSize: 20 },
  );
  assert.equal(readAdminResourceCollectionMeta({ data: { total: 42, page: 2, page_size: 20 } }), null);
  assert.equal(readAdminResourceCollectionMeta({ data: { total: 42, page: 0, pageSize: 20 } }), null);
  assert.equal(readAdminResourceCollectionMeta({ data: { total: 42, page: 1, pageSize: -1 } }), null);
  assert.equal(
    readAdminResourceCollectionMeta({ data: { total: 42, page: 1.5, pageSize: 20 } }),
    null,
  );
  assert.doesNotMatch(source, /pageSize\s*\?\?\s*data\.page_size/);
  assert.doesNotMatch(source, /data\.page_size/);
});

test("admin resource center row action buttons keep their labels on one line", () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/AdminResourceCenter.tsx", import.meta.url),
    "utf8",
  );

  // 行操作列会被多列表格挤压：按钮缺少 `whitespace-nowrap` / `shrink-0` 时，
  // 「编辑」「删除」这类 CJK 标签会被折成竖排两行（窄屏 + 多列时高发）。
  const helperStart = source.indexOf("function adminResourceRowActionClassName");
  assert.notEqual(helperStart, -1, "missing adminResourceRowActionClassName");
  const helper = source.slice(
    helperStart,
    source.indexOf("function groupAdminResourceSections", helperStart),
  ).split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
  for (const utility of ["shrink-0", "whitespace-nowrap"]) {
    const found = helper.match(new RegExp(`\\b${utility}\\b`, "g")) ?? [];
    assert.equal(found.length, 2, `both row action tones must declare ${utility}`);
  }

  // 「详情」行操作按钮同样必须整词不换行。
  const openStart = source.indexOf("onClick={() => onRecordOpen(record, activeSection)}");
  assert.notEqual(openStart, -1, "missing record open action button");
  const openButton = source.slice(source.lastIndexOf("<button", openStart), openStart);
  for (const utility of ["shrink-0", "whitespace-nowrap"]) {
    assert.ok(openButton.includes(utility), `record open action button must declare ${utility}`);
  }
});

test("portal css stabilizes navbar notification dropdown empty state dimensions", () => {
  const cssSource = readFileSync(
    new URL("./src/index.css", import.meta.url),
    "utf8",
  );
  const navbarSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx", import.meta.url),
    "utf8",
  );

  assert.ok(
    navbarSource.includes('className="cloud-router-navbar-notification-bell"'),
    "Navbar must pass the notification bell CSS scope class",
  );

  for (const marker of [
    ".cloud-router-navbar-notification-bell",
    ".cloud-router-navbar-notification-bell [role=\"menu\"]",
    "width: min(22rem, calc(100vw - 2rem));",
    "min-width: min(22rem, calc(100vw - 2rem));",
    ".cloud-router-navbar-notification-bell [role=\"menu\"] > div:nth-child(2)",
    "min-height: 7rem;",
    ".cloud-router-navbar-notification-bell [role=\"menu\"] > div:nth-child(2) > div:not(:has(*))",
    "white-space: normal;",
  ]) {
    assert.ok(cssSource.includes(marker), `missing navbar notification CSS marker: ${marker}`);
  }
});

test("navbar localizes notification controls and uses runtime site branding", () => {
  const navbarSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx", import.meta.url),
    "utf8",
  );
  const siteBrandingSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/siteBranding.ts", import.meta.url),
    "utf8",
  );

  for (const marker of [
    "useSiteBranding()",
    "siteBranding.siteName",
    "siteBranding.shortName",
    "siteBranding.logo",
    "acknowledge: t('commons.navbar.acknowledge'",
    "ariaLabel: t('commons.navbar.notificationCenter'",
    "detailsTitle: t('commons.navbar.notificationDetails'",
    "empty: t('commons.navbar.emptyNotifications'",
    "loading: t('commons.navbar.loadingNotifications'",
    "retry: t('commons.navbar.retryNotifications'",
    "source: t('commons.navbar.notificationSourceGateway'",
    "viewAll: t('commons.navbar.viewAllNotifications'",
    "applySiteBrandingToDocument",
  ]) {
    assert.ok(navbarSource.includes(marker) || siteBrandingSource.includes(marker), `missing site branding marker: ${marker}`);
  }

  assert.doesNotMatch(navbarSource, />\s*Cloud Router\s*</u, "Navbar must render the configurable site name instead of hard-coded text");
});

test("footer renders configurable site branding and copyright", () => {
  const footerSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/Footer.tsx", import.meta.url),
    "utf8",
  );

  for (const marker of [
    "useSiteBranding()",
    "siteBranding.siteName",
    "siteBranding.footerCopyright",
    // The mark is rendered through the shared brand mark, which owns the
    // operator-logo/default-logo decision for every surface.
    "<BrandMark branding={siteBranding} size=\"lg\" />",
    "siteBranding.icpRecordNumber",
    "siteBranding.icpRecordUrl",
    "siteBranding.policeRecordNumber",
    "siteBranding.policeRecordUrl",
    "footer.icpRecordLabel",
    "footer.policeRecordLabel",
  ]) {
    assert.ok(footerSource.includes(marker), `missing footer branding marker: ${marker}`);
  }

  assert.doesNotMatch(footerSource, />\s*Cloud Router\s*</u, "Footer must render the configurable site name instead of hard-coded text");
  assert.doesNotMatch(footerSource, /XXXXXXX|浜琁CP|beian\.miit\.gov\.cn/, "Footer must render filing records from site branding instead of hard-coded placeholders");
  assert.ok(footerSource.includes('target="_blank"'), "Footer filing links must open official query pages in a new tab");
});

test("console layout keeps readable navigation labels and valid logout markup", () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-console-shell/src/ConsoleLayout.tsx", import.meta.url),
    "utf8",
  );

  for (const label of [
    "Dashboard",
    "Token management",
    "Call statistics",
    "Wallet & top-up",
    "Bills and Reports",
    "Message Center",
    "Account overview",
    "Configuration center",
    "Log out",
  ]) {
    assert.match(source, new RegExp(`['">]${label}['"<]`));
  }

  const legacyConsoleMojibakePattern = new RegExp(
    `[\\u3400-\\u9fff]|${[
      "\\u6d60",
      "\\u748b",
      "\\u95bd",
      "\\u7490",
      "\\u5a11",
      "\\u5bb8",
      "\\u93c8",
      "\\u95b0",
      "\\u95ab",
    ].join("|")}`,
    "u",
  );
  assert.doesNotMatch(source, legacyConsoleMojibakePattern);
  assert.doesNotMatch(source, /path:\s*'\/console\/recharge'/);
  assert.doesNotMatch(source, /path:\s*'\/console\/checkout'/);
  assert.doesNotMatch(source, /path:\s*'\/console\/payment'/);
  assert.doesNotMatch(source, /console\.recharge\.nav\.recharge/);
  assert.doesNotMatch(source, /console\.checkout\.nav\.checkout/);
  assert.match(
    source,
    /\{sidebarOpen && <span>\{t\("console\.core\.consolelayout\.text\.12hokt7", "Log out"\)\}<\/span>\}/,
  );
});

test("console sidebar keeps dashboard top-level and groups the remaining menus by workflow", () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-console-shell/src/ConsoleLayout.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /const CONSOLE_SIDEBAR_GROUPS_DEFAULT_OPEN = true;/);
  assert.match(source, /const consoleSidebarItems = \[/);
  assert.match(source, /const consoleSidebarGroups = \[/);
  assert.match(source, /function ConsoleSidebarGroup/);
  assert.match(source, /defaultOpen=\{CONSOLE_SIDEBAR_GROUPS_DEFAULT_OPEN\}/);
  assert.match(source, /t\(group\.groupKey, group\.fallbackLabel\)/);
  assert.match(source, /t\(item\.labelKey, item\.fallbackLabel\)/);

  assert.match(
    source,
    /itemBlock\(\{\s*path: '\/console\/dashboard',\s*labelKey: 'console\.menu\.dashboard'/,
    "Dashboard should be a top-level console sidebar item.",
  );
  assert.doesNotMatch(
    source,
    /groupBlock\('console\.menu\.group\.[^']+',\s*'[^']+',\s*\[[\s\S]{0,320}path: '\/console\/dashboard'/,
    "Dashboard must not be nested inside a sidebar group.",
  );

  for (const groupKey of [
    "console.menu.group.observability",
    "console.menu.group.integration",
    "console.menu.group.accountBusiness",
    "console.menu.group.notificationsSettings",
  ]) {
    assert.match(source, new RegExp(`groupBlock\\('${groupKey}'`));
  }

  for (const path of [
    "/console/usage",
    "/console/api-keys",
    "/console/account",
    "/console/wallet",
    "/console/memberships",
    "/console/settlements",
    "/console/notifications",
    "/console/settings",
  ]) {
    assert.match(source, new RegExp(`path: '${path.replace(/\//g, "\\/")}'`));
  }

  assert.doesNotMatch(source, /to="\/console\/settings"/);
  assert.doesNotMatch(source, /mainNavigation\.map/);
  assert.doesNotMatch(source, /path:\s*'\/console\/recharge'/);
  assert.doesNotMatch(source, /path:\s*'\/console\/checkout'/);
  assert.doesNotMatch(source, /path:\s*'\/console\/payment'/);
  assert.doesNotMatch(source, /console\.menu\.group\.aiWorkspace/);
  // The agents console shipped as a top-level sidebar surface
  // (feat(console-agents)); lock it in instead of guarding against it.
  assert.match(source, /path:\s*'\/console\/agents'/);
  assert.match(source, /labelKey: 'console\.menu\.agents'/);
});

test("console business routes compose T1 domain PC packages through Cloud Router extensions", () => {
  const appSource = readPortalSource("./src/App.tsx");
  const mountSource = readPortalSource("./src/console-business/consoleBusinessHostMount.tsx");
  const walletSource = readPortalSource("./src/console-business/CloudRouterWalletPage.tsx");

  assert.match(appSource, /CloudRouterConsoleBusinessHostRoutes/);
  // The console business navbar contribution is the Token Bank balance, which
  // the account dropdown renders instead of a standalone header chip.
  assert.match(appSource, /createCloudRouterConsoleBusinessAccountMenuSlot/);
  assert.match(mountSource, /CloudRouterWalletPage/);
  assert.match(walletSource, /@sdkwork\/account-pc-wallet/);
  assert.match(mountSource, /@sdkwork\/payment-pc-payment/);
  assert.doesNotMatch(appSource, /from '@sdkwork\/commerce-pc-host'/);
  assert.doesNotMatch(appSource, /CloudRouterConsoleCommerceHostRoutes/);
  assert.doesNotMatch(appSource, /consoleCommerceViews/);
  assert.doesNotMatch(appSource, /cloudrouter-pc-console-wallet/);
  assert.doesNotMatch(appSource, /cloudrouter-pc-console-recharge/);
  assert.doesNotMatch(appSource, /cloudrouter-pc-console-commerce/);
});

test("console recharge exchange wording stays consistent in shell navigation and i18n resources", () => {
  const consoleShellSource = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-console-shell/src/ConsoleLayout.tsx", import.meta.url),
    "utf8",
  );
  const billingI18nSource = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/console/billing.ts", import.meta.url),
    "utf8",
  );
  const rechargeI18nSource = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/console/recharge.ts", import.meta.url),
    "utf8",
  );

  assert.match(consoleShellSource, /fallbackLabel: 'Wallet & top-up'/);
  assert.match(billingI18nSource, /"console\.billing\.billingview\.text\.gd62li": "\u5145\u503c\u5151\u6362"/u);
  assert.match(billingI18nSource, /"console\.billing\.billingview\.text\.1iq97ql": "\u5151\u6362"/u);
  assert.match(billingI18nSource, /"console\.billing\.billingview\.text\.1wlfhep": "\u5145\u503c"/u);
  assert.match(rechargeI18nSource, /"console\.recharge\.tabs\.redeem": "\u5151\u6362"/u);
  assert.doesNotMatch(billingI18nSource, /"console\.billing\.billingview\.text\.gd62li": "\u94b1\u5305\u4e0e\u5145\u503c"/u);
  assert.doesNotMatch(billingI18nSource, /"console\.billing\.billingview\.text\.1iq97ql": "\u5361\u5bc6\u5151\u6362"/u);
  assert.doesNotMatch(billingI18nSource, /"console\.billing\.billingview\.text\.1wlfhep": "\u5728\u7ebf\u5145\u503c"/u);
  assert.doesNotMatch(rechargeI18nSource, /"console\.recharge\.tabs\.redeem": "\u5361\u5bc6\u5151\u6362"/u);
});
test("portal auth helpers preserve the current route for login-required actions", () => {
  clearStoredAppSessionToken();

  assert.equal(hasStoredPortalSession(), false);
  assert.equal(
    buildPortalAuthLoginRedirect({
      hash: "#comments",
      pathname: "/models/openai/gpt-4o",
      search: "?sort=top",
    }),
    "/auth/login?redirect=%2Fmodels%2Fopenai%2Fgpt-4o%3Fsort%3Dtop%23comments",
  );
  assert.deepEqual(
    resolvePortalLoginRequiredAction({
      hasSession: false,
      location: {
        hash: "#install",
        pathname: "/models/openai/gpt-4o",
        search: "?tab=config",
      },
    }),
    {
      allowed: false,
      redirectTo: "/auth/login?redirect=%2Fmodels%2Fopenai%2Fgpt-4o%3Ftab%3Dconfig%23install",
    },
  );
  assert.deepEqual(
    resolvePortalLoginRequiredAction({
      hasSession: true,
      location: { pathname: "/playground", search: "", hash: "" },
    }),
    { allowed: true },
  );

  storeAppSessionFromResult({
    accessToken: "partial-access",
    authToken: "partial-auth",
  });
  assert.equal(hasStoredPortalSession(), true);

  storeAppSessionFromResult({
    accessToken: "full-access",
    authToken: "full-auth",
    context: {
      tenantId: "tenant-42",
      userId: "user-42",
      sessionId: "session-42",
    },
  });
  assert.equal(hasStoredPortalSession(), true);
  clearStoredAppSessionToken();
});

function portalTestAccessToken(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.signature`;
}

test("portal account initials handle latin, CJK, and empty names", () => {
  assert.equal(resolvePortalAccountInitials("Bird Coder"), "BC");
  assert.equal(resolvePortalAccountInitials("  sdkwork   cloud "), "SC");
  assert.equal(resolvePortalAccountInitials("sdkwork"), "S");
  assert.equal(resolvePortalAccountInitials("张三"), "张");
  assert.equal(resolvePortalAccountInitials(""), "");
});

test("portal account profile fills in from token claims and the generic fallback", () => {
  assert.deepEqual(readPortalAccountProfileFromClaims(undefined), {
    signedIn: true,
    displayName: "Account",
    email: "",
    initials: "A",
    userId: "",
    avatarUrl: "",
  });

  const emailOnly = readPortalAccountProfileFromClaims({ email: "bird@example.com" });
  assert.equal(emailOnly.displayName, "bird@example.com");
  assert.equal(emailOnly.initials, "B");

  assert.deepEqual(
    readPortalAccountProfileFromClaims({
      sub: "user-1",
      display_name: "Bird Coder",
      email: "bird@example.com",
      picture: "https://cdn.example.com/bird.png",
    }),
    {
      signedIn: true,
      displayName: "Bird Coder",
      email: "bird@example.com",
      initials: "BC",
      userId: "user-1",
      avatarUrl: "https://cdn.example.com/bird.png",
    },
  );
});

test("portal account profile upgrades from the current user endpoint", async () => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    enumerable: true,
    value: {},
  });
  globalThis.fetch = (async () => new Response(JSON.stringify({
    code: 0,
    data: {
      item: {
        id: "user-9",
        displayName: "Cloud User",
        email: "cloud@example.com",
        avatar: {
          kind: "image",
          source: "external_url",
          publicUrl: "https://cdn.example.com/avatar.png",
        },
      },
    },
    traceId: "trace-account",
  }), {
    headers: { "content-type": "application/json" },
    status: 200,
  })) as typeof fetch;
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();
  storeAppSessionFromResult({
    accessToken: portalTestAccessToken({ sub: "user-42" }),
    authToken: "auth-token",
  });

  try {
    const profile = await fetchPortalAccountProfile();

    assert.deepEqual(profile, {
      signedIn: true,
      displayName: "Cloud User",
      email: "cloud@example.com",
      initials: "CU",
      userId: "user-9",
      avatarUrl: "https://cdn.example.com/avatar.png",
    });
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, "window", originalWindowDescriptor);
    }
  }
});

test("portal account profile follows the stored IAM session", () => {
  clearStoredAppSessionToken();
  assert.deepEqual(loadPortalAccountProfile(), ANONYMOUS_PORTAL_ACCOUNT);

  storeAppSessionFromResult({
    accessToken: portalTestAccessToken({
      sub: "user-42",
      display_name: "sdkwork cloud",
      email: "cloud@example.com",
    }),
    authToken: "auth-token",
  });
  assert.deepEqual(loadPortalAccountProfile(), {
    signedIn: true,
    displayName: "sdkwork cloud",
    email: "cloud@example.com",
    initials: "SC",
    userId: "user-42",
    avatarUrl: "",
  });

  clearStoredAppSessionToken();
  assert.deepEqual(loadPortalAccountProfile(), ANONYMOUS_PORTAL_ACCOUNT);
});

test("authenticated page shells render the shared account menu", () => {
  const navbarSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx", import.meta.url),
    "utf8",
  );
  const adminHeaderSource = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-admin-shell/src/AdminHeader.tsx", import.meta.url),
    "utf8",
  );
  const menuSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/PortalAccountMenu.tsx", import.meta.url),
    "utf8",
  );

  assert.match(navbarSource, /<PortalAccountMenu/u);
  assert.match(adminHeaderSource, /<PortalAccountMenu/u);
  assert.match(menuSource, /onMouseEnter=\{openMenu\}/u);
  assert.match(menuSource, /onMouseLeave=\{scheduleClose\}/u);
  assert.match(menuSource, /addEventListener\('pointerdown'/u);
  assert.match(menuSource, /signOutPortalAccount/u);
  assert.match(menuSource, /commons\.account\.signedInAs/u);
});

test("account menu renders the host slot inside the dropdown, lazily", () => {
  const menuSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/PortalAccountMenu.tsx", import.meta.url),
    "utf8",
  );
  const navbarSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx", import.meta.url),
    "utf8",
  );
  const shellSource = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-shell/src/AppShellLayout.tsx", import.meta.url),
    "utf8",
  );

  // The slot is a factory rendered only while the dropdown is open, so a host
  // can keep its data hooks inside the menu content without booting them on
  // every page load.
  assert.match(menuSource, /menuHeaderSlot\?: \(\) => ReactNode/u);
  assert.match(menuSource, /\{menuHeaderSlot\?\.\(\)\}/u);
  assert.match(navbarSource, /menuHeaderSlot=\{authenticatedMenuSlot\}/u);
  assert.match(shellSource, /authenticatedMenuSlot=\{navbarAuthenticatedMenuSlot\}/u);
});

test("portal auth login redirect never re-wraps an auth-route URL", () => {  assert.equal(
    buildPortalAuthLoginRedirect({
      hash: "",
      pathname: "/auth/login",
      search: "?redirect=%2Fconsole%2Fdashboard",
    }),
    "/auth/login?redirect=%2Fconsole%2Fdashboard",
  );
  assert.equal(
    buildPortalAuthLoginRedirect({
      hash: "",
      pathname: "/auth/login",
      search: "?redirect=%2Fauth%2Flogin%3Fredirect%3D%252Fconsole",
    }),
    "/auth/login?redirect=%2Fauth%2Flogin%3Fredirect%3D%252Fconsole",
  );
  assert.equal(
    buildPortalAuthLoginRedirect({
      hash: "",
      pathname: "/auth/register",
      search: "",
    }),
    "/auth/login",
  );
  assert.equal(
    buildPortalAuthLoginRedirect({
      hash: "#comments",
      pathname: "/models/openai/gpt-4o",
      search: "?sort=top",
    }),
    "/auth/login?redirect=%2Fmodels%2Fopenai%2Fgpt-4o%3Fsort%3Dtop%23comments",
  );
});

test("hosted sign-out route lives under the published auth base path", () => {
  // The page is served by @sdkwork/auth-pc-react; this application owns the
  // URL the desktop shells open, so the published constant and the matcher
  // must agree.
  assert.equal(PORTAL_AUTH_BASE_PATH, "/auth");
  assert.equal(PORTAL_AUTH_SIGN_OUT_PATH, "/auth/sign-out");
  assert.equal(isPortalAuthRoute(PORTAL_AUTH_SIGN_OUT_PATH), true);
  assert.equal(isPortalSignOutPath(PORTAL_AUTH_SIGN_OUT_PATH), true);
  assert.equal(isPortalSignOutPath("/auth/sign-out/"), true);
  assert.equal(isPortalSignOutPath("/auth/login"), false);
  assert.equal(isPortalSignOutPath("/auth/sign-outside"), false);
  assert.equal(isPortalSignOutPath("/console"), false);
});

test("navbar sign-in preserves the current public route while console links use route protection", () => {
  const navbarSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx", import.meta.url),
    "utf8",
  );

  assert.match(navbarSource, /buildPortalAuthLoginRedirect/u);
  assert.match(navbarSource, /const handleSignIn = \(\) => \{\s*navigate\(buildPortalAuthLoginRedirect\(location\)\);\s*\}/u);
  assert.match(navbarSource, /<Link to="\/console"/u);
  assert.doesNotMatch(navbarSource, /redirect=\/console/u);
});

test("console sidebar exposes memberships as the commerce upgrade entry point", () => {
  const consoleShellSource = readFileSync(
    new URL("./packages/sdkwork-cloudrouter-pc-console-shell/src/ConsoleLayout.tsx", import.meta.url),
    "utf8",
  );
  const menuSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/homepage-menu.ts", import.meta.url),
    "utf8",
  );

  assert.match(consoleShellSource, /path: '\/console\/memberships'/);
  assert.match(consoleShellSource, /fallbackLabel: 'Memberships'/);
  assert.match(menuSource, /labelKey: 'nav\.tokenPlan'/u);
  assert.match(menuSource, /href: '\/token-plan'/u);
  assert.doesNotMatch(menuSource, /href: '\/console\/memberships'/u);
  assert.doesNotMatch(menuSource, /\/console\/billing\?vip/u);
});

test("navbar keeps the public GitHub repository entry hidden", () => {
  const navbarSource = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(navbarSource, /github\.com\/sdkwork-ai\/sdkwork-cloudrouter\.git/u);
  assert.doesNotMatch(navbarSource, /GitHub Repository/u);
  assert.doesNotMatch(navbarSource, /\bGithub\b/u);
});

test("sdk request boundary validates query primitives and safe path segments", () => {
  assert.equal(optionalInteger(" 2026 ", "year"), 2026);
  assert.equal(optionalPositiveInteger(" 2 ", "page"), 2);
  assert.equal(optionalBoundedPositiveInteger("100", "pageSize", 100), 100);
  assert.equal(optionalText(" query ", "searchQuery", 128), "query");
  assert.equal(optionalText(" ", "searchQuery", 128), undefined);
  assert.equal(requiredSafePathSegment("app-1_2.3~stable", "appId"), "app-1_2.3~stable");
  assert.deepEqual(
    pruneUndefinedQueryParams({
      page: 2,
      pageSize: 100,
      searchQuery: "gpt-4o",
      empty: undefined,
      zero: 0,
    }),
    {
      page: "2",
      pageSize: "100",
      searchQuery: "gpt-4o",
      zero: "0",
    },
  );

  assert.throws(() => optionalInteger("2026.5", "year"), /year must be an integer/);
  assert.throws(() => optionalInteger("1e2", "page"), /page must be an integer/);
  assert.throws(() => optionalPositiveInteger(0, "page"), /page must be a positive integer/);
  assert.throws(() => optionalBoundedPositiveInteger(101, "pageSize", 100), /pageSize must be between 1 and 100/);
  assert.throws(() => optionalText({ value: "2026-05-05" }, "startTime", 64), /startTime must be a string/);
  assert.throws(() => optionalText("x".repeat(129), "searchQuery", 128), /searchQuery must be at most 128 characters/);
  assert.throws(() => requiredSafePathSegment("", "appId"), /appId is required/);
  assert.throws(() => requiredSafePathSegment(" app-1 ", "appId"), /appId must be a safe path segment/);
  assert.throws(() => requiredSafePathSegment("../admin", "appId"), /appId must be a safe path segment/);
  assert.throws(() => requiredSafePathSegment("app?debug=true", "appId"), /appId must be a safe path segment/);
});

test("syntaxHighlightJson accepts unknown and unserializable display values", () => {
  const circular: Record<string, unknown> = { name: "cycle" };
  circular.self = circular;

  assert.equal(syntaxHighlightJson(undefined), "undefined");
  assert.match(syntaxHighlightJson({ ok: true }), /<span class="[^"]+">true<\/span>/);
  assert.match(syntaxHighlightJson("<script>"), /&lt;script&gt;/);
  assert.doesNotThrow(() => syntaxHighlightJson(circular));
  assert.match(syntaxHighlightJson(circular), /\[Unserializable JSON value\]/);
});

test("api result readers support generated SDK data objects and raw API envelopes", () => {
  const items = [{ id: "runtime-model" }];

  assert.deepEqual(readApiItems({ items }), items);
  assert.deepEqual(readApiItems({ data: items }), items);
  assert.deepEqual(readApiItems({ code: "2000", msg: "success", data: { items } }), items);
  assert.deepEqual(readApiItems(items), items);
  assert.deepEqual(readApiRecord({ items }), { items });
  assert.deepEqual(readApiRecord({ data: items, total: 1 }), { data: items, total: 1 });
  assert.deepEqual(readApiRecord({ code: "default", name: "Default group" }), {
    code: "default",
    name: "Default group",
  });
  assert.deepEqual(readApiRecord({ message: "Scheduled maintenance", status: "active" }), {
    message: "Scheduled maintenance",
    status: "active",
  });
  assert.deepEqual(readApiRecord({ code: "2000", data: { items } }), { items });
  assert.deepEqual(readApiRecord({ code: 0, data: { items } }), { items });
  assert.deepEqual(readApiRecord({ code: "200", data: { items } }), { items });
});

test("api result required list reader fails closed for malformed list payloads", () => {
  const items = [{ id: "runtime-model" }];

  assert.deepEqual(readRequiredApiItems({ items: [] }, "Model list is missing"), []);
  assert.deepEqual(readRequiredApiItems({ items }, "Model list is missing"), items);
  assert.deepEqual(readRequiredApiItems(items, "Model list is missing"), items);
  assert.deepEqual(readRequiredApiItems({ data: items }, "Model list is missing"), items);
  assert.deepEqual(readRequiredApiItems({ code: "2000", data: { items: [] } }, "Model list is missing"), []);
  assert.deepEqual(readRequiredApiItems({ code: "2000", data: { logs: [] } }, "Log list is missing", ["logs"]), []);
  assert.throws(
    () => readRequiredApiItems({ ok: true }, "Model list is missing"),
    /Model list is missing/,
  );
  assert.throws(
    () => readRequiredApiItems({ code: "2000", data: { ok: true } }, "Model list is missing"),
    /Model list is missing/,
  );
  assert.throws(
    () => readRequiredApiItems({ code: "2000", data: { item: { id: "model-1" } } }, "Model list is missing"),
    /Model list is missing/,
  );
});

test("api result required item reader fails closed when command responses omit returned entities", () => {
  assert.deepEqual(readRequiredApiItem({ item: { id: "group-1" } }, "Missing group"), { id: "group-1" });
  assert.deepEqual(readRequiredApiItem({ code: "2000", data: { item: { id: "group-2" } } }, "Missing group"), {
    id: "group-2",
  });
  assert.throws(
    () => readRequiredApiItem({ id: "direct-entity" }, "Missing nested item", ["item"]),
    /Missing nested item/,
  );
  assert.throws(
    () => readRequiredApiItem({ items: [] }, "Created group response is missing data"),
    /Created group response is missing data/,
  );
  assert.throws(
    () => readRequiredApiItem({ updated: true }, "Updated group response is missing data"),
    /Updated group response is missing data/,
  );
  assert.throws(
    () => readRequiredApiItem({ code: "2000", data: null }, "Created group response is missing data"),
    /Created group response is missing data/,
  );
});

test("api result required string reader rejects missing or blank stable fields", () => {
  assert.equal(readRequiredString({ id: " group-1 " }, "id", "Group id is required"), "group-1");
  assert.equal(readRequiredString({ id: 42 }, "id", "Group id is required"), "42");
  assert.throws(
    () => readRequiredString({ id: " " }, "id", "Group id is required"),
    /Group id is required/,
  );
  assert.throws(
    () => readRequiredString({}, "id", "Group id is required"),
    /Group id is required/,
  );
});

test("api result required number reader rejects missing or invalid stable numeric fields", () => {
  assert.equal(readRequiredNumber({ id: 42 }, "id", "User id is required"), 42);
  assert.equal(readRequiredNumber({ id: "42" }, "id", "User id is required"), 42);
  assert.throws(
    () => readRequiredNumber({ id: 0 }, "id", "User id is required"),
    /User id is required/,
  );
  assert.throws(
    () => readRequiredNumber({ id: "not-a-number" }, "id", "User id is required"),
    /User id is required/,
  );
});

test("api result required non-negative number reader rejects missing or invalid pagination totals", () => {
  assert.equal(readRequiredNonNegativeNumber({ total: 0 }, "total", "Total is required"), 0);
  assert.equal(readRequiredNonNegativeNumber({ total: "0" }, "total", "Total is required"), 0);
  assert.equal(readRequiredNonNegativeNumber({ total: "42" }, "total", "Total is required"), 42);
  assert.throws(
    () => readRequiredNonNegativeNumber({ total: -1 }, "total", "Total is required"),
    /Total is required/,
  );
  assert.throws(
    () => readRequiredNonNegativeNumber({ total: "not-a-number" }, "total", "Total is required"),
    /Total is required/,
  );
  assert.throws(
    () => readRequiredNonNegativeNumber({}, "total", "Total is required"),
    /Total is required/,
  );
});

test("ensureSdkworkApiSuccess accepts generated SDK data objects and raw success envelopes", () => {
  assert.doesNotThrow(() => ensureSdkworkApiSuccess({ code: 0, data: { ok: true } }, "Failed to fetch apps"));
  assert.doesNotThrow(() => ensureSdkworkApiSuccess({ code: "200", data: { ok: true } }, "Failed to fetch apps"));
  assert.doesNotThrow(() => ensureSdkworkApiSuccess({ items: [] }, "Failed to fetch apps"));
  assert.doesNotThrow(() => ensureSdkworkApiSuccess({ items: [{ id: "runtime-model" }] }, "Failed to fetch models"));
  assert.doesNotThrow(() => ensureSdkworkApiSuccess([{ id: "runtime-model" }], "Failed to fetch models"));
  assert.doesNotThrow(() =>
    ensureSdkworkApiSuccess(
      { code: "default", name: "Default group", message: "Standard routing group" },
      "Failed to add group",
    ),
  );
  assert.throws(
    () => ensureSdkworkApiSuccess({}, "Failed to fetch apps"),
    /Failed to fetch apps/,
  );
  assert.throws(
    () => ensureSdkworkApiSuccess([], "Failed to fetch models"),
    /Failed to fetch models/,
  );
  assert.throws(
    () => ensureSdkworkApiSuccess("<!doctype html><html></html>", "Failed to fetch apps"),
    /Failed to fetch apps/,
  );
  assert.throws(
    () => ensureSdkworkApiSuccess({ code: "4001", msg: "Invalid group", data: null }, "Failed to add group"),
    /Invalid group/,
  );
  assert.throws(
    () => ensureSdkworkApiSuccess({ code: "4001", msg: "Invalid group" }, "Failed to add group"),
    /Invalid group/,
  );
  assert.throws(
    () => ensureSdkworkApiSuccess({ code: "4001" }, "Failed to add group"),
    /Failed to add group: 4001/,
  );
  assert.throws(
    () => ensureSdkworkApiSuccess({ code: 5000, message: "System error", data: null }, "Failed to add group"),
    /System error/,
  );
  assert.throws(
    () => ensureSdkworkApiSuccess({ code: 5000, message: "System error" }, "Failed to add group"),
    /System error/,
  );
  assert.throws(
    () => ensureSdkworkApiSuccess({ code: 5000 }, "Failed to add group"),
    /Failed to add group: 5000/,
  );
});

test("createAppSession stores dual IAM tokens returned as generated SDK data objects", async () => {
  const captured: { url: string; method: string; headers: Record<string, string> }[] = [];
  const tokenManager = getCloudRouterGlobalTokenManager();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    enumerable: true,
    value: {},
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    captured.push({
      url,
      method: init?.method ?? "GET",
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
    });
    return new Response(
      JSON.stringify({
        code: 0,
        data: {
          accessToken: "access-token-2026",
          authToken: "auth-token-2026",
          refreshToken: "refresh-token-2026",
          expiresAt: new Date(Date.now() + 3600_000).toISOString(),
          sessionId: "session-2026",
          context: {
            appId: "sdkwork-cloudrouter",
            authLevel: "password",
            dataScope: ["tenant:tenant-2026"],
            deploymentMode: "saas",
            environment: "dev",
            organizationId: "org-2026",
            permissionScope: ["cloudrouter.console.access"],
            standardRoleCodes: ["org_admin"],
            sessionId: "session-2026",
            tenantId: "tenant-2026",
            userId: "user-2026",
          },
        },
        traceId: "trace-create-session-2026",
      }),
      {
        status: 200,
        headers: { "content-type": "application/json" },
      },
    );
  }) as typeof fetch;
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();
  tokenManager.setTokens({ accessToken: "credential-entry-access-token" });

  try {
    const result = (await createAppSession({ tokenManager }))!;

    assert.equal(captured.length, 1);
    assert.equal(captured[0].url, "/app/v3/api/auth/sessions");
    assert.equal(captured[0].method, "POST");
    assert.equal(captured[0].headers["access-token"], "credential-entry-access-token");
    assert.equal(captured[0].headers["x-request-id"], undefined);
    assert.equal(getStoredAppSessionAuthToken(), "auth-token-2026");
    assert.equal(getStoredAppSessionAccessToken(), "access-token-2026");
    assert.equal(result.authToken, "auth-token-2026");
    assert.equal(result.accessToken, "access-token-2026");
    assert.equal(result.refreshToken, "refresh-token-2026");
    assert.equal(result.sessionId, "session-2026");
    assert.equal(result.context?.tenantId, "tenant-2026");
    assert.deepEqual(loadStoredAppSessionToken()?.context?.standardRoleCodes, ["org_admin"]);
    assert.equal(hasStoredPortalSession(), true);
  } finally {
    tokenManager.clearTokens();
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, "window", originalWindowDescriptor);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
});

test("current session retrieval preserves stored refresh token when the server omits it", () => {
  clearStoredAppSessionToken();

  try {
    storeAppSessionFromResult({
      accessToken: "access-token-old",
      authToken: "auth-token-old",
      refreshToken: "refresh-token-2026",
      sessionId: "session-2026",
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    });

    const stored = storeAppSessionFromResult({
      accessToken: "access-token-current",
      authToken: "auth-token-current",
      sessionId: "session-2026",
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    });

    assert.equal(stored.refreshToken, "refresh-token-2026");
    assert.equal(stored.sessionId, "session-2026");
    assert.equal(loadStoredAppSessionToken()?.refreshToken, "refresh-token-2026");
    assert.equal(getStoredAppSessionAuthToken(), "auth-token-current");
    assert.equal(getStoredAppSessionAccessToken(), "access-token-current");
  } finally {
    clearStoredAppSessionToken();
  }
});

test("revokeAppSession deletes the persisted server session before clearing local tokens", async () => {
  const captured: { url: string; method: string; headers: Record<string, string> }[] = [];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    enumerable: true,
    value: {},
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    captured.push({
      url,
      method: init?.method ?? "GET",
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
    });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();
  storeAppSessionFromResult({
    accessToken: "access-token-logout",
    authToken: "auth-token-logout",
    refreshToken: "refresh-token-logout",
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    sessionId: "session-logout",
  });

  try {
    await revokeAppSession();

    assert.equal(captured.length, 1);
    assert.equal(captured[0].url, "/app/v3/api/auth/sessions/current");
    assert.equal(captured[0].method, "DELETE");
    assert.equal(captured[0].headers.authorization, "Bearer auth-token-logout");
    assert.equal(captured[0].headers["access-token"], "access-token-logout");
    assert.equal(getStoredAppSessionAuthToken(), undefined);
    assert.equal(getStoredAppSessionAccessToken(), undefined);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, "window", originalWindowDescriptor);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
});

function portalAdminSessionPayload(
  accessToken: string,
  authToken: string,
  sessionId: string,
  options: { permissionScope?: string[] } = {},
) {
  return {
    accessToken,
    authToken,
    sessionId,
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    context: {
      tenantId: "tenant-admin",
      userId: "user-admin",
      sessionId,
      permissionScope: options.permissionScope ?? ["cloudrouter.admin.access", "cloudrouter.system.read"],
    },
  };
}

test("portal admin access check authorizes the effective IAM permission scope without a business endpoint probe", async () => {
  for (const [permissionScope, expectedState] of [
    [["*"], "allowed"],
    [["cloudrouter.*"], "allowed"],
    [["cloudrouter.admin.access"], "allowed"],
    [["cloudrouter.console.access"], "forbidden"],
  ] as const) {
    const captured: { url: string; method: string }[] = [];
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      enumerable: true,
      value: {},
    });
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      captured.push({ url, method: init?.method ?? "GET" });
      if (url === "/app/v3/api/auth/sessions/current") {
        return new Response(
          JSON.stringify({
            code: 0,
            data: portalAdminSessionPayload(
              `access-${expectedState}-${permissionScope[0]}`,
              `auth-${expectedState}-${permissionScope[0]}`,
              `session-${expectedState}-${permissionScope[0]}`,
              { permissionScope: [...permissionScope] },
            ),
            traceId: `trace-${expectedState}-${permissionScope[0]}`,
          }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      }
      throw new Error(`Unexpected SDK request ${init?.method ?? "GET"} ${url}`);
    }) as typeof fetch;
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    storeAppSessionFromResult(
      portalAdminSessionPayload(
        `seed-access-${expectedState}-${permissionScope[0]}`,
        `seed-auth-${expectedState}-${permissionScope[0]}`,
        `seed-session-${expectedState}-${permissionScope[0]}`,
      ),
    );

    try {
      const state = await verifyCurrentPortalAdminAccess();

      assert.equal(state, expectedState);
      assert.deepEqual(
        captured.map((request) => `${request.method} ${request.url}`),
        ["GET /app/v3/api/auth/sessions/current"],
      );
      assert.equal(getStoredAppSessionAuthToken(), `auth-${expectedState}-${permissionScope[0]}`);
      assert.equal(getStoredAppSessionAccessToken(), `access-${expectedState}-${permissionScope[0]}`);
    } finally {
      clearStoredAppSessionToken();
      resetCloudRouterSdkClients();
      globalThis.fetch = originalFetch;
      if (originalWindowDescriptor) {
        Object.defineProperty(globalThis, "window", originalWindowDescriptor);
      } else {
        delete (globalThis as { window?: Window }).window;
      }
    }
  }
});

test("portal admin access check clears an expired IAM session", async () => {
  const captured: { url: string; method: string }[] = [];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    enumerable: true,
    value: {
      dispatchEvent: () => true,
      location: {
        hash: "",
        hostname: "localhost",
        protocol: "http:",
        pathname: "/admin/dashboard",
        replace: () => undefined,
        search: "",
      },
    },
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    // The same-origin base-URL resolver now emits absolute origins; match by path.
    const parsed = new URL(rawUrl, "http://localhost");
    const url = `${parsed.pathname}${parsed.search}`;
    captured.push({ url, method: init?.method ?? "GET" });
    if (url === "/app/v3/api/auth/sessions/current") {
      return new Response(JSON.stringify({ code: "401", msg: "session expired" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    }
    throw new Error(`Unexpected SDK request ${init?.method ?? "GET"} ${url}`);
  }) as typeof fetch;
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();
  storeAppSessionFromResult(portalAdminSessionPayload("access-expired", "auth-expired", "session-expired"));

  try {
    const state = await verifyCurrentPortalAdminAccess();

    assert.equal(state, "anonymous");
    assert.deepEqual(
      captured.map((request) => `${request.method} ${request.url}`),
      ["GET /app/v3/api/auth/sessions/current"],
    );
    assert.equal(getStoredAppSessionAuthToken(), undefined);
    assert.equal(getStoredAppSessionAccessToken(), undefined);
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, "window", originalWindowDescriptor);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
});

test("portal admin access check reports a current-session service failure", async () => {
  const captured: { url: string; method: string }[] = [];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    enumerable: true,
    value: {},
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    captured.push({ url, method: init?.method ?? "GET" });
    if (url === "/app/v3/api/auth/sessions/current") {
      return new Response(JSON.stringify({
        code: 50301,
        detail: "Current-session service is unavailable",
        status: 503,
        title: "Service unavailable",
        traceId: "trace-current-session-failure",
        type: "https://sdkwork.example/problems/service-unavailable",
      }), {
        status: 503,
        headers: { "content-type": "application/problem+json" },
      });
    }
    throw new Error(`Unexpected SDK request ${init?.method ?? "GET"} ${url}`);
  }) as typeof fetch;
  clearStoredAppSessionToken();
  resetCloudRouterSdkClients();
  storeAppSessionFromResult(
    portalAdminSessionPayload("access-service-failure", "auth-service-failure", "session-service-failure"),
  );

  try {
    const state = await verifyCurrentPortalAdminAccess();

    assert.equal(state, "error");
    assert.deepEqual(
      captured.map((request) => `${request.method} ${request.url}`),
      Array.from({ length: 3 }, () => "GET /app/v3/api/auth/sessions/current"),
    );
  } finally {
    clearStoredAppSessionToken();
    resetCloudRouterSdkClients();
    globalThis.fetch = originalFetch;
    if (originalWindowDescriptor) {
      Object.defineProperty(globalThis, "window", originalWindowDescriptor);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
});

test("portal admin access check uses IAM session RBAC without a backend business probe", () => {
  const source = readFileSync(
    new URL("./packages/sdkwork-cloudroutes-pc-commons/src/portal-session.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /hasPortalAdminSurfaceAccess/);
  assert.match(source, /auth\.sessions\.current\.retrieve\(\)/);
  assert.doesNotMatch(source, /getCloudRouterBackendSdkClient/);
  assert.doesNotMatch(source, /installation\.status\.retrieve/);
});

test("portal admin access keeps permission scope when context omits sessionId and honors admin role fallback", () => {
  clearStoredAppSessionToken();
  try {
    storeAppSessionFromResult({
      code: 0,
      data: {
        accessToken: "admin-access-no-session-id",
        authToken: "admin-auth-no-session-id",
        context: {
          tenantId: "100001",
          userId: "admin-user",
          permissionScope: ["cloudrouter.admin.access"],
        },
      },
    });
    const stored = loadStoredAppSessionToken();
    assert.deepEqual(stored?.context?.permissionScope, ["cloudrouter.admin.access"]);
    assert.equal(hasPortalAdminSurfaceAccess(), true);

    storeAppSessionFromResult({
      code: 0,
      data: {
        accessToken: "admin-access-role-fallback",
        authToken: "admin-auth-role-fallback",
        context: {
          tenantId: "100001",
          userId: "admin-user",
          permissionScope: ["cloudrouter.console.access"],
          standardRoleCodes: ["platform_super_admin"],
        },
      },
    });
    const firstScope = readPortalPermissionScope();
    const secondScope = readPortalPermissionScope();
    assert.equal(firstScope, secondScope, "unchanged permission scopes must keep a stable array reference");
    assert.ok(firstScope.includes("*"));
    assert.equal(hasPortalAdminSurfaceAccess(firstScope), true);
  } finally {
    clearStoredAppSessionToken();
  }
});

test("storing an identical app session does not emit another portal session change event", () => {
  clearStoredAppSessionToken();
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  let dispatches = 0;
  try {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      enumerable: true,
      value: {
        dispatchEvent: () => {
          dispatches += 1;
          return true;
        },
      },
    });
    const payload = {
      code: 0,
      data: {
        accessToken: "same-access",
        authToken: "same-auth",
        sessionId: "same-session",
        context: {
          tenantId: "100001",
          userId: "same-user",
          permissionScope: ["cloudrouter.admin.access"],
        },
      },
    };
    storeAppSessionFromResult(payload);
    const afterFirst = dispatches;
    storeAppSessionFromResult(payload);
    assert.equal(dispatches, afterFirst, "an unchanged session response must not broadcast a session change");
  } finally {
    clearStoredAppSessionToken();
    if (originalWindow) {
      Object.defineProperty(globalThis, "window", originalWindow);
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  }
});

test("BusinessStatePanel resolves invalid or missing kind before reading style metadata", () => {
  const source = readFileSync(new URL("./packages/sdkwork-cloudroutes-pc-commons/src/components/BusinessState.tsx", import.meta.url), "utf8");

  assert.match(source, /function resolveBusinessStateKind\(/);
  assert.match(source, /const resolvedKind = resolveBusinessStateKind\(kind\)/);
  assert.match(source, /const style = stateStyle\[resolvedKind\]/);
  assert.doesNotMatch(source, /const style = stateStyle\[kind\]/);
  assert.match(source, /aria-live=\{resolvedKind === 'loading' \? 'polite' : 'assertive'\}/);
});

test("app-surface services do not supply client auth context selectors", () => {
  const sdkClientsSource = readPackageSource("packages/sdkwork-cloudroutes-pc-commons/src/sdk-clients.ts");
  const appSurfaceServiceSources = [
    "packages/sdkwork-cloudrouter-pc-admin-record/src/recordService.ts",
    "packages/sdkwork-cloudrouter-pc-playground/src/playgroundGenerationsService.ts",
  ];

  assert.match(sdkClientsSource, /sanitizeSdkHttpRequestOptions/);
  assert.match(sdkClientsSource, /auth-projection/);

  for (const relativePath of appSurfaceServiceSources) {
    const source = readPackageSource(relativePath);
    assert.doesNotMatch(source, /resolveStoredPortalTenantId/u, `${relativePath} must not resolve portal tenant for API calls`);
    assert.doesNotMatch(source, /resolveDriveTenantId/u, `${relativePath} must not resolve drive tenant for API calls`);
    assert.doesNotMatch(source, /resolveAgentTenantId/u, `${relativePath} must not resolve agent tenant for API calls`);
    assert.doesNotMatch(source, /tenantId:\s*resolve/u, `${relativePath} must not pass resolved tenantId to SDK calls`);
  }
});

test("portal header exposes the Smart Hardware Market and mounts its storefront routes", () => {
  const navbarSource = readPortalSource("./packages/sdkwork-cloudroutes-pc-commons/src/components/Navbar.tsx");
  const menuSource = readPortalSource("./packages/sdkwork-cloudroutes-pc-commons/src/homepage-menu.ts");
  const appSource = readPortalSource("./src/App.tsx");
  const navigationSource = readPortalSource(
    "./packages/sdkwork-cloudrouter-pc-i18n/src/resources/shared/navigation.ts",
  );
  const resourcesSource = readPortalSource("./packages/sdkwork-cloudrouter-pc-i18n/src/resources/index.ts");
  const domainServiceSource = readPortalSource(
    "./packages/sdkwork-cloudroutes-pc-commons/src/domain-service-providers.ts",
  );
  const purchaseDialogSource = readPortalSource(
    "./packages/sdkwork-cloudrouter-pc-hardware-market/src/components/HardwareMarketPurchaseDialog.tsx",
  );

  // Header entry: one link in the operator-configurable registry, localized in both required
  // locales. The navbar renders whatever the registry lists, so the registry is the source of
  // truth the admin menu manager toggles.
  assert.ok(menuSource.includes("labelKey: 'nav.hardwareMarket'"));
  assert.ok(menuSource.includes("href: '/hardware-market'"));
  assert.ok(navbarSource.includes("HOMEPAGE_MENU_CATALOG"));
  assert.ok(navigationSource.includes('"nav.hardwareMarket": "Hardware Market"'));
  assert.ok(navigationSource.includes('"nav.hardwareMarket": "智能硬件市场"'));

  // Storefront routes stay lazy and deep-linkable inside the portal shell.
  assert.ok(appSource.includes("path=\"/hardware-market\""));
  assert.ok(appSource.includes("path=\"/hardware-market/product/:productId\""));
  assert.match(appSource, /import\('@sdkwork\/cloudrouter-pc-hardware-market'\)/u);

  // Product Center capability: the market catalog bundle is composed by the host
  // i18n catalog, and checkout flows through the shared order service port.
  assert.ok(resourcesSource.includes('@sdkwork/cloudrouter-pc-hardware-market/i18n'));
  assert.ok(resourcesSource.includes('hardwareMarketMessages'));
  assert.ok(domainServiceSource.includes('createSdkworkPhysicalPurchaseService'));
  assert.ok(domainServiceSource.includes('getCloudRouterPhysicalPurchaseService'));
  assert.ok(purchaseDialogSource.includes('getCloudRouterPhysicalPurchaseService'));
  assert.ok(purchaseDialogSource.includes('hasStoredPortalSession'));
});

function readPackageSource(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}
