import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = path.resolve(scriptDir, "..");

const TARGETS = [
  {
    surface: "app-api",
    manifestPath:
      "sdks/_route-manifests/app-api/sdkwork-routes-cloudrouter-app-api.route-manifest.json",
    outputPath: "crates/sdkwork-routes-cloudrouter-app-api/src/http_route_manifest.rs",
  },
  {
    surface: "backend-api",
    manifestPath:
      "sdks/_route-manifests/backend-api/sdkwork-routes-cloudrouter-backend-api.route-manifest.json",
    outputPath: "crates/sdkwork-routes-cloudrouter-backend-api/src/http_route_manifest.rs",
  },
  {
    surface: "open-api",
    manifestPath:
      "sdks/_route-manifests/open-api/sdkwork-routes-cloudrouter-open-api.route-manifest.json",
    outputPath:
      "crates/sdkwork-api-cloudrouter-assembly/src/generated_open_http_route_manifest.rs",
  },
];

const METHOD_MAP = {
  GET: "Get",
  POST: "Post",
  PUT: "Put",
  PATCH: "Patch",
  DELETE: "Delete",
};

const AUTH_BUILDER = {
  public: "public",
  "dual-token": "dual_token",
  "dual-token-or-anonymous": "dual_token_or_anonymous",
  "api-key": "api_key",
  "api-key-or-dual-token": "api_key_or_dual_token",
  oauth: "oauth",
  openApiFlexible: "open_api_flexible",
};

const RUSTFMT_FN_CALL_WIDTH = 60;

function parseArgs(argv) {
  return {
    apply: argv.includes("--apply"),
    check: argv.includes("--check") || !argv.includes("--apply"),
  };
}

function escapeRustString(value) {
  return value.replaceAll("\\", "\\\\").replaceAll("\"", "\\\"");
}

function routeEntry(route, authorities) {
  const method = METHOD_MAP[route.method];
  if (!method) {
    throw new Error(`unsupported HTTP method ${route.method} for ${route.path}`);
  }
  const authMode = route.auth?.mode ?? "dual-token";
  const builder = AUTH_BUILDER[authMode];
  if (!builder) {
    throw new Error(`unsupported auth mode ${authMode} for ${route.path}`);
  }
  const tag = Array.isArray(route.tags) && route.tags.length > 0 ? route.tags[0] : "router";
  const operationId =
    route.operationId ??
    `${route.method.toLowerCase()}.${route.path.replace(/[{}]/g, "").replaceAll("/", ".")}`;
  const suffix = logRetentionSuffix(route, authorities);
  const args = [
    `HttpMethod::${method}`,
    `"${escapeRustString(route.path)}"`,
    `"${escapeRustString(tag)}"`,
    `"${escapeRustString(operationId)}"`,
  ].join(", ");
  if (args.length <= RUSTFMT_FN_CALL_WIDTH) {
    return `    HttpRoute::${builder}(${args})${suffix},`;
  }
  return `    HttpRoute::${builder}(
        HttpMethod::${method},
        "${escapeRustString(route.path)}",
        "${escapeRustString(tag)}",
        "${escapeRustString(operationId)}",
    )${suffix},`;
}


/// Emits `.with_log_retention("...")` when the route's OpenAPI authority
/// declares `x-sdkwork-log-retention` (values: `"permanent"` or `"<n>d"`),
/// so per-route retention declarations survive the generated-manifest
/// round trip. Routes without the extension stay on the default retention.
function logRetentionSuffix(route, authorities) {
  const file = route.source?.openApiAuthority;
  const operation = authorities
    .get(file)
    ?.paths?.[route.path]?.[route.method.toLowerCase()];
  const retention = operation?.["x-sdkwork-log-retention"];
  if (typeof retention !== "string" || !retention.trim()) {
    return "";
  }
  return `.with_log_retention("${escapeRustString(retention)}")`;
}

/// Loads the OpenAPI authority documents referenced by the routes
/// (`route.source.openApiAuthority`) for `x-sdkwork-log-retention` lookups.
async function loadOpenApiAuthorities(routes) {
  const authorities = new Map();
  for (const route of routes) {
    const file = route.source?.openApiAuthority;
    if (!file || authorities.has(file)) {
      continue;
    }
    const raw = await readFile(path.join(workspaceRoot, file), "utf8");
    authorities.set(file, JSON.parse(raw));
  }
  return authorities;
}

function renderManifest(routes, target, authorities) {
  const routeBlock = routes.map((route) => routeEntry(route, authorities)).join("\n");
  const appManifestAlias = target.surface === "app-api"
    ? `
/// Cloudrouter-owned app-api route manifest.
pub fn cloud_router_app_http_route_manifest() -> HttpRouteManifest {
    http_route_manifest()
}
`
    : "";
  const appManifestTests = target.surface === "app-api"
    ? `
#[cfg(test)]
mod tests {
    use sdkwork_web_contract::RouteAuth;
    use sdkwork_web_core::{resolve_public_path, WebRequestContextProfile};

    fn assert_public_route(method: &str, path: &str) {
        let manifest = super::http_route_manifest();
        let route = manifest
            .match_route(method, path)
            .unwrap_or_else(|| panic!("{method} {path} must be registered"));
        assert_eq!(
            RouteAuth::Public,
            route.auth,
            "{method} {path} must be public"
        );
        assert!(
            resolve_public_path(
                method,
                path,
                &WebRequestContextProfile::default(),
                Some(&manifest),
            ),
            "{method} {path} must resolve as a public path",
        );
    }

    fn assert_dual_token_or_anonymous_route(method: &str, path: &str) {
        let manifest = super::http_route_manifest();
        let route = manifest
            .match_route(method, path)
            .unwrap_or_else(|| panic!("{method} {path} must be registered"));
        assert_eq!(
            RouteAuth::DualTokenOrAnonymous,
            route.auth,
            "{method} {path} must accept anonymous visitors while still resolving a signed-in principal"
        );
        assert!(
            !resolve_public_path(
                method,
                path,
                &WebRequestContextProfile::default(),
                Some(&manifest),
            ),
            "{method} {path} must keep resolving credentials when they are present",
        );
    }

    #[test]
    fn public_catalog_routes_allow_anonymous_access() {
        assert_public_route("GET", "/app/v3/api/system/app/runtime");
    }

    #[test]
    fn optional_credential_catalog_routes_resolve_a_signed_in_principal() {
        // The price list and the account-group catalog are browser-visible
        // catalog data, so a signed-out visitor must be served. They are
        // dual-token-or-anonymous, not public: every shipped app SDK client
        // calls them through the shared dual-token transport, and a public
        // profile rejects those credentials in the framework
        // credential-contamination guard (40001).
        assert_dual_token_or_anonymous_route("GET", "/app/v3/api/ai/pricing/rates");
        assert_dual_token_or_anonymous_route("GET", "/app/v3/api/ai/routing/account_groups");
    }
}
`
    : "";

  return `// @generated by tools/generate-cloudrouter-http-route-manifest-rs.mjs — do not edit

use sdkwork_web_contract::{HttpMethod, HttpRoute};
use sdkwork_web_core::HttpRouteManifest;

const HTTP_ROUTES: &[HttpRoute] = &[
${routeBlock}
];

pub fn http_route_manifest() -> HttpRouteManifest {
    HttpRouteManifest::new(HTTP_ROUTES)
}
${appManifestAlias}${appManifestTests}
`.trimEnd() + "\n";
}

async function processTarget(target, mode) {
  const manifest = JSON.parse(
    await readFile(path.join(workspaceRoot, target.manifestPath), "utf8"),
  );
  const authorities = await loadOpenApiAuthorities(manifest.routes);
  const content = renderManifest(manifest.routes, target, authorities);
  const outputPath = path.join(workspaceRoot, target.outputPath);
  let existing = null;
  try {
    existing = await readFile(outputPath, "utf8");
  } catch {
    existing = null;
  }
  if (existing === content) {
    return {
      surface: target.surface,
      status: "ok",
      routeCount: content.match(/HttpRoute::/g).length,
    };
  }
  if (mode.check) {
    return {
      surface: target.surface,
      status: "drift",
      routeCount: content.match(/HttpRoute::/g).length,
    };
  }
  await writeFile(outputPath, content, "utf8");
  return {
    surface: target.surface,
    status: "wrote",
    routeCount: content.match(/HttpRoute::/g).length,
  };
}

async function main() {
  const mode = parseArgs(process.argv.slice(2));
  const summaries = [];
  for (const target of TARGETS) {
    summaries.push(await processTarget(target, mode));
  }
  for (const summary of summaries) {
    console.log(
      `[${summary.surface}] routes=${summary.routeCount} status=${summary.status}`,
    );
  }
  if (mode.check && summaries.some((summary) => summary.status === "drift")) {
    console.error("Generated http_route_manifest.rs files are out of date.");
    process.exitCode = 1;
  }
}

await main();
