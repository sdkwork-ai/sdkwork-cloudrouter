import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(scriptDir, "..");

const HTTP_METHODS = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
  "trace",
]);

const TARGETS = [
  {
    surface: "app-api",
    apiSurface: "app-api",
    packageName: "sdkwork-routes-cloudrouter-app-api",
    capability: "router",
    apiAuthority: "sdkwork-cloudrouter-app-api",
    sdkFamily: "cloudrouter-app-sdk",
    prefix: "/app/v3/api",
    crateRoot: "crates/sdkwork-routes-cloudrouter-app-api",
    openApiPaths: [
      "apis/app-api/cloudrouter/cloudrouter-app-api.openapi.json",
      "generated/openapi/cloudrouter-app-openapi.json",
    ],
    routeManifestPath:
      "sdks/_route-manifests/app-api/sdkwork-routes-cloudrouter-app-api.route-manifest.json",
  },
  {
    surface: "backend-api",
    apiSurface: "backend-api",
    packageName: "sdkwork-routes-cloudrouter-backend-api",
    capability: "router",
    apiAuthority: "sdkwork-cloudrouter-backend-api",
    sdkFamily: "cloudrouter-backend-sdk",
    prefix: "/backend/v3/api",
    crateRoot: "crates/sdkwork-routes-cloudrouter-backend-api",
    openApiPaths: [
      "apis/backend-api/cloudrouter/cloudrouter-backend-api.openapi.json",
      "generated/openapi/cloudrouter-backend-openapi.json",
    ],
    routeManifestPath:
      "sdks/_route-manifests/backend-api/sdkwork-routes-cloudrouter-backend-api.route-manifest.json",
  },
  {
    surface: "open-api",
    apiSurface: "open-api",
    packageName: "sdkwork-routes-cloudrouter-open-api",
    capability: "router",
    apiAuthority: "sdkwork-cloudrouter-open-api",
    sdkFamily: "cloudrouter-open-sdk",
    prefix: "/v1",
    crateRoot: "crates/sdkwork-routes-cloudrouter-llm-open-api",
    openApiPaths: [
      // The gateway generator authors the portal contract and this script
      // stamps it. The open SDK family snapshot is a generator-owned
      // owner-only projection of this file, and `apis/` is materialized from
      // that projection, so neither may be written here: writing the full
      // document would overwrite the projection.
      "apps/sdkwork-cloudrouter-pc/public/openapi.json",
    ],
    routeManifestPath:
      "sdks/_route-manifests/open-api/sdkwork-routes-cloudrouter-open-api.route-manifest.json",
  },
];

function parseArgs(argv) {
  return {
    apply: argv.includes("--apply"),
    check: argv.includes("--check") || !argv.includes("--apply"),
  };
}

function inferExternalProtocolId(routePath, operation) {
  const normalized = String(
    operation?.["x-sdkwork-legacy-contract-path"] ?? routePath ?? "",
  ).replace(/\\/g, "/");
  if (normalized.startsWith("/v1/")) {
    return "openai-v1";
  }
  if (normalized.startsWith("/alibaba/")) {
    return "alibaba-dashscope-v1";
  }
  if (normalized.startsWith("/anthropic/")) {
    return "anthropic-messages";
  }
  if (normalized.startsWith("/black_forest_labs/")) {
    return "black-forest-labs-v1";
  }
  if (normalized.startsWith("/bytedance/")) {
    if (normalized.startsWith("/bytedance/api/v3/tts/unidirectional")) {
      return "bytedance-tts-v1";
    }
    return "bytedance-ark-v3";
  }
  if (normalized.startsWith("/elevenlabs/")) {
    return "elevenlabs-v1";
  }
  if (normalized.startsWith("/google/")) {
    return "google-gemini-v1beta";
  }
  if (normalized.startsWith("/jimeng/")) {
    return "jimeng-v1";
  }
  if (normalized.startsWith("/kling/")) {
    return "kling-v1";
  }
  if (normalized.startsWith("/luma_ai/")) {
    return "luma-dream-machine-v1";
  }
  if (normalized.startsWith("/midjourney/")) {
    return "midjourney-v1";
  }
  if (normalized.startsWith("/minimax/")) {
    return "minimax-v1";
  }
  if (normalized.startsWith("/mureka/")) {
    return "mureka-v1";
  }
  if (normalized.startsWith("/nano-banana/")) {
    return "nano-banana-v1";
  }
  if (normalized.startsWith("/pixverse/")) {
    return "pixverse-openapi-v2";
  }
  if (normalized.startsWith("/runway/")) {
    return "runway-v1";
  }
  if (normalized.startsWith("/stability_ai/")) {
    return "stability-ai-v2beta";
  }
  if (normalized.startsWith("/suno/")) {
    return "suno-v1";
  }
  if (normalized.startsWith("/vidu/")) {
    return "vidu-v1";
  }
  if (normalized.startsWith("/volcengine/")) {
    if (normalized.startsWith("/volcengine/api/v3/audio/speech")) {
      return "volcengine-v1";
    }
    if (normalized.startsWith("/volcengine/api/v3/")) {
      return "volcengine-ark-v3";
    }
    return "volcengine-v1";
  }
  if (normalized.startsWith("/zhipu/")) {
    return "zhipu-v4";
  }
  if (normalized.startsWith("/typesafe/")) {
    return "typesafe-v1";
  }
  if (normalized.startsWith("/xai/")) {
    return "xai-v1";
  }
  return "cloudrouter-vendor-relay";
}

/// Whether a route is a genuine vendor-compatible external wire protocol
/// surface. Every gateway `/v1` route (except the SDKWork-owned recharge
/// operations) and partner relay prefix is external wire protocol.
function isExternalWireProtocolRoute(routePath, operation) {
  const normalized = String(
    operation?.["x-sdkwork-legacy-contract-path"] ?? routePath ?? "",
  ).replace(/\\/g, "/");
  // SDKWork-owned relay recharge operations live under `/v1` for parity with
  // the rest of the gateway, but they answer the standard `SdkWorkApiResponse`
  // envelope and `application/problem+json` failures. They are business
  // open-api operations, not OpenAI-compatible wire mirrors (API_SPEC §4.5.2).
  if (normalized.startsWith("/v1/recharge/")) {
    return false;
  }
  if (normalized.startsWith("/v1/")) {
    return true;
  }
  return (
    normalized.startsWith("/alibaba/") ||
    normalized.startsWith("/anthropic/") ||
    normalized.startsWith("/black_forest_labs/") ||
    normalized.startsWith("/bytedance/") ||
    normalized.startsWith("/elevenlabs/") ||
    normalized.startsWith("/google/") ||
    normalized.startsWith("/jimeng/") ||
    normalized.startsWith("/kling/") ||
    normalized.startsWith("/luma_ai/") ||
    normalized.startsWith("/midjourney/") ||
    normalized.startsWith("/minimax/") ||
    normalized.startsWith("/mureka/") ||
    normalized.startsWith("/nano-banana/") ||
    normalized.startsWith("/pixverse/") ||
    normalized.startsWith("/runway/") ||
    normalized.startsWith("/stability_ai/") ||
    normalized.startsWith("/suno/") ||
    normalized.startsWith("/vidu/") ||
    normalized.startsWith("/volcengine/") ||
    normalized.startsWith("/xai/") ||
    normalized.startsWith("/zhipu/") ||
    normalized.startsWith("/typesafe/")
  );
}

function inferAuth(operation) {
  // x-route-scope classifies the frontend route (public/console/admin); it is
  // not an authentication profile. OpenAPI security is the route authority.
  const security = Array.isArray(operation.security) ? operation.security : [];
  if (security.length === 0) {
    return { mode: "public", required: false };
  }
  // Optional-credential catalog reads (sdkwork-web-contract RouteAuth::
  // DualTokenOrAnonymous) declare their mode explicitly: the security scheme
  // pair is identical to `dual-token`, so the auth-mode extension is the only
  // distinguisher and must survive re-stamping.
  if (operation["x-sdkwork-auth-mode"] === "dual-token-or-anonymous") {
    return { mode: "dual-token-or-anonymous", required: false };
  }
  const names = Object.keys(security[0] ?? {});
  if (names.includes("ApiKeyAuth") || names.includes("X-API-Key")) {
    return { mode: "api-key", required: true };
  }
  // The open-api gateway surface authenticates through one bearer header
  // classified by prefix: `sk-`/`sp-` gateway API keys or IAM auth-token
  // sessions. The canonical profile for that dual-channel bearer model is
  // `api-key-or-dual-token` (API_SPEC §9.2), not `dual-token`, which would
  // require a separate AuthToken+AccessToken scheme pair.
  if (
    Array.isArray(operation.security) &&
    operation.security.some(
      (entry) =>
        Object.keys(entry).includes("bearerAuth") ||
        Object.keys(entry).includes("ApiKey"),
    )
  ) {
    return { mode: "api-key-or-dual-token", required: true };
  }
  return { mode: "dual-token", required: true };
}

// Canonical API surface label mirroring sdkwork-web-contract's
// infer_api_surface_from_path: /v1 is the reserved gateway API prefix;
// app/backend/internal use their reserved prefixes; other paths under `/`
// are open-api.
function inferApiSurfaceLabel(routePath) {
  if (routePath.startsWith("/app/v3/api")) return "app-api";
  if (routePath.startsWith("/backend/v3/api")) return "backend-api";
  if (routePath.startsWith("/internal/v3/api")) return "internal-api";
  if (routePath.startsWith("/v1")) return "gateway-api";
  if (routePath.startsWith("/")) return "open-api";
  return "open-api";
}

function inferSdkworkPermission(operation, routePath) {
  const operationId = String(operation.operationId ?? '').trim();
  if (!operationId) {
    return undefined;
  }

  const explicitPermissions = {
    'app.settings.retrieve': 'cloudrouter.site_settings.read',
    'app.settings.update': 'cloudrouter.site_settings.manage',
    'installation.status.retrieve': 'cloudrouter.system.read',
    'monitor.alerts.list': 'cloudrouter.system.read',
    'monitor.nodes.list': 'cloudrouter.system.read',
    'monitor.performance.list': 'cloudrouter.system.read',
    'rateLimits.apiKeys.list': 'cloudrouter.gateway.read',
    'rateLimits.apiKeys.create': 'cloudrouter.gateway.manage',
    'rateLimits.apiKeys.delete': 'cloudrouter.gateway.manage',
    'firewalls.rules.list': 'cloudrouter.gateway.read',
    'firewalls.rules.create': 'cloudrouter.gateway.manage',
    'firewalls.rules.delete': 'cloudrouter.gateway.manage',
  };
  if (explicitPermissions[operationId]) {
    return explicitPermissions[operationId];
  }
  if (operation['x-sdkwork-permission']) {
    return undefined;
  }

  const parts = operationId.split('.');
  const action = parts.at(-1);
  if (!action) {
    return undefined;
  }
  const resource = parts.slice(0, -1).join('.');
  if (!resource) {
    return undefined;
  }
  const permissionAction = action === 'list' || action === 'retrieve' || action === 'tree' ? 'read' : 'manage';
  return `cloudrouter.${resource.replaceAll('.', '_')}.${permissionAction}`;
}

/// Top-level path segments served outside the OpenAI-compatible prefix.
///
/// `x-api-prefix` names the OpenAI-compatible family, not the mount point of
/// the surface: provider-native routes are registered verbatim on the same
/// origin (`/kling/v1/videos/avatar`). An SDK generator that applies
/// `x-api-prefix` to every path emits `/v1/kling/v1/videos/avatar`, which the
/// gateway answers with 404 because `invocation_http` classifies every
/// `/v1/...` path as an OpenAI-compatible resource. Derived from the paths, so
/// the declaration cannot drift from what it describes.
function vendorPathPrefixes(document) {
  const apiPrefix = String(document["x-api-prefix"] ?? "").replace(/^\/+|\/+$/g, "");
  const found = new Set();
  for (const routePath of Object.keys(document.paths ?? {})) {
    const first = String(routePath).split("/").filter(Boolean)[0];
    if (!first || first === apiPrefix) continue;
    found.add(first);
  }
  return [...found].sort();
}

function stampOpenApiExtensions(document, target) {
  let changed = 0;
  if (target.apiSurface === "open-api") {
    document.info = document.info ?? {};
    if (document.info["x-sdkwork-wire-protocol"] !== "external") {
      document.info["x-sdkwork-wire-protocol"] = "external";
      changed += 1;
    }
    if (document.info["x-sdkwork-external-protocol-id"] !== "cloudrouter-vendor-gateway") {
      document.info["x-sdkwork-external-protocol-id"] = "cloudrouter-vendor-gateway";
      changed += 1;
    }
    const vendorPrefixes = vendorPathPrefixes(document);
    if (
      !Array.isArray(document["x-sdkwork-vendor-path-prefixes"]) ||
      document["x-sdkwork-vendor-path-prefixes"].join("\u0000") !== vendorPrefixes.join("\u0000")
    ) {
      document["x-sdkwork-vendor-path-prefixes"] = vendorPrefixes;
      changed += 1;
    }
  }
  const paths = document.paths ?? {};
  for (const [routePath, pathItem] of Object.entries(paths)) {
    if (!pathItem || typeof pathItem !== "object") {
      continue;
    }
    for (const [method, operation] of Object.entries(pathItem)) {
      if (!HTTP_METHODS.has(method) || !operation || typeof operation !== "object") {
        continue;
      }
      const owner = operation["x-sdkwork-owner"] ?? "sdkwork-cloudrouter";
      const apiAuthority = operation["x-sdkwork-api-authority"] ?? target.apiAuthority;
      const sourceRouteCrate = operation["x-sdkwork-source-route-crate"] ?? target.packageName;
      // Canonical surface follows web-contract path inference: /v1 is the
      // reserved gateway API prefix, other paths under / are open-api.
      const inferredSurface = inferApiSurfaceLabel(routePath);
      const extensions = {
        "x-sdkwork-owner": owner,
        "x-sdkwork-api-authority": apiAuthority,
        "x-sdkwork-request-context": "WebRequestContext",
        "x-sdkwork-api-surface": inferredSurface,
        "x-sdkwork-source-route-crate": sourceRouteCrate,
      };
      for (const [key, value] of Object.entries(extensions)) {
        if (operation[key] !== value) {
          operation[key] = value;
          changed += 1;
        }
      }
      const inferredPermission = inferSdkworkPermission(operation, routePath);
      if (inferredPermission && operation['x-sdkwork-permission'] !== inferredPermission) {
        operation['x-sdkwork-permission'] = inferredPermission;
        changed += 1;
      }
      const inferredAuth = inferAuth(operation);
      const authMode = inferredAuth.mode === "public" ? "anonymous" : inferredAuth.mode;
      if (operation['x-sdkwork-auth-mode'] !== authMode) {
        operation['x-sdkwork-auth-mode'] = authMode;
        changed += 1;
      }
      if (inferredAuth.required && operation['x-sdkwork-required-surface'] !== 'organizationMember') {
        operation['x-sdkwork-required-surface'] = 'organizationMember';
        changed += 1;
      }
      if (target.apiSurface === "open-api") {
        // Every gateway `/v1` route and partner relay prefix is external wire
        // protocol: the open-api surface is the OpenAI-compatible gateway
        // facade (including SDKWork-owned endpoints such as
        // `/v1/user/balance`, which use the OpenAI-compatible payload style).
        const isExternalProtocol = isExternalWireProtocolRoute(routePath, operation);
        if (operation["x-sdkwork-wire-protocol"] !== (isExternalProtocol ? "external" : undefined)) {
          if (isExternalProtocol) {
            operation["x-sdkwork-wire-protocol"] = "external";
          } else {
            delete operation["x-sdkwork-wire-protocol"];
            delete operation["x-sdkwork-external-protocol-id"];
          }
          changed += 1;
        }
        if (isExternalProtocol) {
          const externalProtocolId = inferExternalProtocolId(routePath, operation);
          if (operation["x-sdkwork-external-protocol-id"] !== externalProtocolId) {
            operation["x-sdkwork-external-protocol-id"] = externalProtocolId;
            changed += 1;
          }
        }
      }
      if (!operation.operationId && routePath) {
        operation.operationId = `${method}.${routePath.replace(/[{}]/g, "")}`;
        changed += 1;
      }
    }
  }
  return changed;
}

function buildRouteEntries(document, target) {
  const routes = [];
  const paths = document.paths ?? {};
  for (const [routePath, pathItem] of Object.entries(paths)) {
    if (!pathItem || typeof pathItem !== "object") {
      continue;
    }
    for (const [method, operation] of Object.entries(pathItem)) {
      if (!HTTP_METHODS.has(method) || !operation || typeof operation !== "object") {
        continue;
      }
      const entry = {
        method: method.toUpperCase(),
        path: routePath,
        operationId: operation.operationId ?? null,
        tags: Array.isArray(operation.tags) ? operation.tags : [],
        ...(target.apiSurface === "open-api" && isExternalWireProtocolRoute(routePath, operation)
          ? {
              "x-sdkwork-wire-protocol": "external",
              "x-sdkwork-external-protocol-id":
                operation["x-sdkwork-external-protocol-id"] ??
                inferExternalProtocolId(routePath, operation),
            }
          : {}),
        auth: inferAuth(operation),
        handler: {
          module: "crate::routes",
          name: null,
        },
        ownership: {
          owner:
            operation["x-sdkwork-owner"] ??
            "sdkwork-cloudrouter",
          apiAuthority:
            operation["x-sdkwork-api-authority"] ??
            target.apiAuthority,
        },
        source: {
          routeCrate:
            operation["x-sdkwork-source-route-crate"] ??
            target.packageName,
          openApiAuthority: target.openApiPaths[0],
        },
        requestContext: "WebRequestContext",
        apiSurface: target.apiSurface,
      };
      routes.push(entry);
      // The gateway authenticates against this manifest before dispatch. An
      // official-root vendor operation keeps its namespaced compatibility path
      // (`x-sdkwork-legacy-contract-path`); the path must be a first-class
      // route with the same operation identity, not just OpenAPI metadata.
      // Authority: sdkwork-specs/OPEN_API_BASE_URL_COMPATIBILITY_SPEC.md.
      if (target.apiSurface === "open-api") {
        const legacyPath = operation["x-sdkwork-legacy-contract-path"];
        if (typeof legacyPath === "string" && legacyPath && legacyPath !== routePath) {
          if (!legacyPath.startsWith("/")) {
            throw new Error(
              `invalid x-sdkwork-legacy-contract-path for ${entry.method} ${routePath}: ${legacyPath}`,
            );
          }
          if (document.paths?.[legacyPath]?.[method]) {
            throw new Error(
              `legacy path ${entry.method} ${legacyPath} of ${entry.operationId} is already a canonical operation`,
            );
          }
          if (
            routes.some(
              (candidate) =>
                candidate.method === entry.method && candidate.path === legacyPath,
            )
          ) {
            throw new Error(
              `legacy path ${entry.method} ${legacyPath} is declared by more than one operation`,
            );
          }
          routes.push({ ...entry, path: legacyPath });
        }
      }
    }
  }

  return routes;
}

function buildRouteManifest(document, target) {
  return {
    schemaVersion: 1,
    kind: "sdkwork.route.manifest",
    packageName: target.packageName,
    surface: target.surface,
    owner: "sdkwork-cloudrouter",
    domain: "platform",
    capability: target.capability,
    apiAuthority: target.apiAuthority,
    sdkFamily: target.sdkFamily,
    prefix: target.prefix,
    source: {
      crateRoot: target.crateRoot,
      crateImport: target.packageName.replaceAll("-", "_"),
      openApiAuthority: target.openApiPaths[0],
    },
    routes: buildRouteEntries(document, target),
  };
}

async function processTarget(target, mode) {
  const primaryOpenApiPath = path.join(workspaceRoot, target.openApiPaths[0]);
  const document = JSON.parse(await readFile(primaryOpenApiPath, "utf8"));
  const stampedChanges = stampOpenApiExtensions(document, target);
  const routeManifest = buildRouteManifest(document, target);
  const manifestJson = `${JSON.stringify(routeManifest, null, 2)}\n`;
  const openApiJson = `${JSON.stringify(document, null, 2)}\n`;
  const manifestSha = createHash("sha256").update(manifestJson).digest("hex");

  // Every derived mirror of a surface's authority receives the same stamped
  // document. The previous open-api special case stamped only `apis/` and left
  // the SDK family copy unstamped, so `materialize-apis-contracts.mjs` copied
  // the unstamped copy over `apis/` and the two gates could never both pass.
  const stampedOpenApiPaths = target.openApiPaths;

  const outputs = [
    ...stampedOpenApiPaths.map((relativePath) => ({
      relativePath,
      content: openApiJson,
    })),
    {
      relativePath: target.routeManifestPath,
      content: manifestJson,
    },
  ];
  const messages = [];
  for (const output of outputs) {
    const absolutePath = path.join(workspaceRoot, output.relativePath);
    let existing = null;
    try {
      existing = await readFile(absolutePath, "utf8");
    } catch {
      existing = null;
    }
    if (existing === output.content) {
      messages.push(`ok ${output.relativePath}`);
      continue;
    }
    if (mode.check) {
      messages.push(`drift ${output.relativePath}`);
      continue;
    }
    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, output.content, "utf8");
    messages.push(`wrote ${output.relativePath}`);
  }

  return {
    stampedChanges,
    routeCount: routeManifest.routes.length,
    manifestSha,
    messages,
  };
}

async function main() {
  const mode = parseArgs(process.argv.slice(2));
  const summaries = [];
  for (const target of TARGETS) {
    summaries.push({
      surface: target.surface,
      ...(await processTarget(target, mode)),
    });
  }

  const drift = summaries.flatMap((summary) =>
    summary.messages.filter((message) => message.startsWith("drift ")),
  );
  for (const summary of summaries) {
    console.log(
      `[${summary.surface}] routes=${summary.routeCount} stamped=${summary.stampedChanges} manifestSha=${summary.manifestSha}`,
    );
    for (const message of summary.messages) {
      console.log(`  ${message}`);
    }
  }

  if (mode.check && drift.length > 0) {
    console.error(`OpenAPI/route-manifest standard extensions are out of date (${drift.length} files).`);
    process.exitCode = 1;
  }
}

await main();
