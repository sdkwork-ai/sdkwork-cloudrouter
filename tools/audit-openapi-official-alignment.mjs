#!/usr/bin/env node
/**
 * Open API official-base-URL / official-path alignment audit.
 *
 * The contract promises a drop-in relay: a caller takes a vendor's official
 * base URL, replaces only the host with the Cloud Router origin, and the call
 * works. This audit measures that promise against three facts:
 *
 *   1. the published open-api contract (`apis/open-api/...openapi.json`),
 *   2. the router's vendor-native endpoint registry
 *      (`data/ai-routing/resources/vendor-native-resources.json`), and
 *   3. the vendor catalog's official base URLs
 *      (`../sdkwork-models/models/<vendor>/<region>/vendor.json`).
 *
 * It reports four independent gaps:
 *
 *   - base-url: a catalog protocol base URL (`host + pathPrefix`) plus the
 *     protocol's operation suffix is not published at the gateway origin;
 *   - path-mismatch: a published vendor door's path (after the gateway's
 *     vendor namespace is stripped) is not the path the endpoint registry
 *     declares for that vendor (typically a compatibility alias);
 *   - missing-door: a registered vendor-native endpoint has no published door
 *     at its official vendor-relative path;
 *   - unrouted: a published vendor operation is in the fail-closed ledger.
 *
 * Usage:
 *   node tools/audit-openapi-official-alignment.mjs [--root .] [--json] [--check]
 *
 * `--check` exits 1 when any gap is found. The default mode prints the report
 * and exits 0 so it can be used while a migration is in flight.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const root = path.resolve(process.cwd(), option("--root", "."));
const catalogRoot = path.resolve(
  option("--catalog", path.join(root, "..", "sdkwork-models", "models")),
);
const asJson = args.includes("--json");
const check = args.includes("--check");

const CONTRACT = path.join(
  root,
  "apis/open-api/cloudrouter/cloudrouter-open-api.openapi.json",
);
const REGISTRY = path.join(
  root,
  "data/ai-routing/resources/vendor-native-resources.json",
);
const UNROUTED = path.join(root, "data/ai-routing/declared-unrouted.json");
const NON_OFFICIAL_DOORS = path.join(
  root,
  "data/ai-routing/declared-non-official-doors.json",
);
const OFFICIAL_VENDOR_DIR = path.join(root, "generated/openapi/official");

const METHODS = ["get", "post", "put", "patch", "delete"];

/** The operation suffix a vendor SDK appends to its official base URL. */
const PROTOCOL_SUFFIX = {
  openai_compatible: "/chat/completions",
  openai_responses: "/responses",
  anthropic_messages: "/v1/messages",
};

/** Catalog vendor code -> open-api namespace (when they differ). */
const CATALOG_TO_NAMESPACE = { kuaishou: "kling" };
/** Registry vendorCode -> open-api namespace (when they differ). */
const REGISTRY_TO_NAMESPACE = { gemini: "google" };

const normalize = (value) =>
  value
    .replace(/\{[^}]*\}/g, "{}")
    .replace(/\/+$/, "")
    .toLowerCase();

/**
 * Legacy contract rows whose runtime canonicalizer rewrites them to the
 * vendor's official path before dispatch. Keeping the mapping explicit makes
 * the audit compare the real upstream path instead of the old alias.
 */
const CONTRACT_ALIAS_OFFICIAL_RELATIVE_PATHS = {
  "/kling/v1/tasks/{task_id}": "/v1/images/generations/{task_id}",
  "/kling/v1/videos/generations": "/v1/videos/text2video",
  "/kling/v1/videos/generations/{task_id}": "/v1/videos/text2video/{task_id}",
  "/kling/v1/videos/avatar": "/v1/videos/avatar/image2video",
};

const readJson = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));

/**
 * Mirror of the unambiguous part of
 * `crates/sdkwork-cloudrouter-http/src/official_open_api_paths.rs`. The runtime
 * accepts these official root paths through the compatibility resolver even
 * though the generated OpenAPI document still lists the namespaced path.
 */
function canonicalOfficialPath(path) {
  const prefixMappings = [
    ["/apps/anthropic", "/anthropic"],
    ["/api/anthropic", "/anthropic"],
    ["/step_plan", "/anthropic"],
    ["/api/compatible", "/anthropic"],
    ["/compatible-mode/v1", "/v1"],
    ["/openai/v1", "/v1"],
    ["/v1beta/openai", "/v1"],
    ["/api/paas/v4/chat/completions", "/v1/chat/completions"],
    ["/api/paas/v4/embeddings", "/v1/embeddings"],
    ["/api/v3/chat/completions", "/v1/chat/completions"],
    ["/api/v3/responses", "/v1/responses"],
    ["/v2/chat/completions", "/v1/chat/completions"],
    ["/v1/messages", "/anthropic/v1/messages"],
    ["/v1/claude-code", "/anthropic/v1/claude-code"],
    ["/responses", "/v1/responses"],
  ];
  for (const [from, to] of prefixMappings) {
    if (path === from) return to;
    if (path.startsWith(`${from}/`)) return `${to}${path.slice(from.length)}`;
  }
  return path;
}

function loadContract() {
  const document = readJson(CONTRACT);
  const operations = new Map(); // normalized "METHOD path" -> published path
  const exactPaths = new Set();
  const legacyPaths = new Set();
  for (const [pathKey, item] of Object.entries(document.paths ?? {})) {
    exactPaths.add(pathKey);
    for (const method of METHODS) {
      if (item[method]) {
        operations.set(`${method.toUpperCase()} ${pathKey}`, pathKey);
        const legacyPath = item[method]["x-sdkwork-legacy-contract-path"];
        if (typeof legacyPath === "string") legacyPaths.add(legacyPath);
      }
    }
  }
  return { document, operations, exactPaths, legacyPaths };
}

function loadRegistry() {
  const document = readJson(REGISTRY);
  const byVendorMethodPath = new Map();
  for (const item of document.items ?? []) {
    const vendor = REGISTRY_TO_NAMESPACE[item.vendorCode] ?? item.vendorCode;
    const key = `${vendor} ${item.method.toUpperCase()} ${normalize(item.pathTemplate)}`;
    if (!byVendorMethodPath.has(key)) byVendorMethodPath.set(key, []);
    byVendorMethodPath.get(key).push(item);
  }
  return { items: document.items ?? [], byVendorMethodPath };
}

function loadCatalog() {
  const rows = [];
  if (!existsSync(catalogRoot)) return rows;
  for (const vendor of readdirSync(catalogRoot)) {
    const vendorRoot = path.join(catalogRoot, vendor);
    if (!statSync(vendorRoot).isDirectory()) continue;
    for (const region of readdirSync(vendorRoot)) {
      const file = path.join(vendorRoot, region, "vendor.json");
      if (!existsSync(file)) continue;
      const record = readJson(file);
      rows.push({
        vendor,
        region,
        protocolBaseUrls: record.protocolBaseUrls ?? {},
        apiEndpoints: record.apiEndpoints ?? {},
        nativeApiBaseUrl: record.nativeApiBaseUrl ?? null,
      });
    }
  }
  return rows;
}

function loadOfficialVendorPaths() {
  const pathsByVendor = new Map();
  const manifestFile = path.join(OFFICIAL_VENDOR_DIR, "manifest.json");
  if (!existsSync(manifestFile)) return pathsByVendor;
  const manifest = readJson(manifestFile);
  for (const [vendor, entry] of Object.entries(manifest.vendors ?? {})) {
    const file = path.join(OFFICIAL_VENDOR_DIR, entry.file);
    if (!existsSync(file)) continue;
    pathsByVendor.set(vendor, Object.keys(readJson(file).paths ?? {}));
  }
  return pathsByVendor;
}

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Matches a published OpenAPI path pattern against a concrete or templated
 * registry path. `{model}` and embedded placeholders such as
 * `{model}:generateImages` must match the corresponding concrete segment.
 */
function pathPatternMatches(pattern, actual) {
  const patternSegments = pattern.split("/").filter(Boolean).map((segment) => segment.toLowerCase());
  const actualSegments = actual.split("/").filter(Boolean).map((segment) => segment.toLowerCase());
  if (patternSegments.length !== actualSegments.length) return false;
  return patternSegments.every((patternSegment, index) => {
    let expression = "";
    let cursor = 0;
    for (const match of patternSegment.matchAll(/\{[^}]+\}/g)) {
      expression += escapeRegex(patternSegment.slice(cursor, match.index));
      expression += "[^/]+";
      cursor = match.index + match[0].length;
    }
    expression += escapeRegex(patternSegment.slice(cursor));
    return new RegExp(`^${expression}$`).test(actualSegments[index]);
  });
}

function main() {
  const { document, operations, exactPaths, legacyPaths } = loadContract();
  const { items: registryItems, byVendorMethodPath } = loadRegistry();
  const catalog = loadCatalog();
  const officialVendorPaths = loadOfficialVendorPaths();
  const unrouted = existsSync(UNROUTED) ? readJson(UNROUTED).items ?? [] : [];
  const nonOfficialDoors = existsSync(NON_OFFICIAL_DOORS)
    ? readJson(NON_OFFICIAL_DOORS).items ?? []
    : [];
  const nonOfficialByKey = new Map(
    nonOfficialDoors.map((item) => [
      `${item.apiCode} ${String(item.method).toUpperCase()} ${normalize(item.path)}`,
      item,
    ]),
  );
  const matchedNonOfficialKeys = new Set();
  const declaredNonOfficialDoors = [];

  const publishedVendorOps = [];
  for (const [pathKey, pathItem] of Object.entries(document.paths ?? {})) {
    for (const method of METHODS) {
      const operation = pathItem[method];
      if (!operation) continue;
      const namespace =
        operation["x-sdkwork-vendor-namespace"] ??
        pathItem["x-sdkwork-vendor-namespace"];
      if (!namespace) continue;
      const legacyPath =
        operation["x-sdkwork-legacy-contract-path"] ?? pathKey;
      const officialRelativePath =
        operation["x-sdkwork-official-path"] ??
        operation["x-sdkwork-official-path-candidate"] ??
        CONTRACT_ALIAS_OFFICIAL_RELATIVE_PATHS[legacyPath] ??
        `/${legacyPath.split("/").filter(Boolean).slice(1).join("/")}`;
    publishedVendorOps.push({
      method: method.toUpperCase(),
      namespace,
      path: pathKey,
      legacyPath,
      relativePath: officialRelativePath,
      normalizedRelativePath: normalize(officialRelativePath),
      registryKey: `${namespace} ${method.toUpperCase()} ${normalize(officialRelativePath)}`,
    });
    }
  }

  // One registry entry represents an endpoint family, not one HTTP operation:
  // for example POST /v1/files also answers GET /v1/files and
  // GET /v1/files/{file_id}/content. Treat those sub-resource and sibling
  // methods as the same family so the audit does not report the GET/DELETE
  // operations as contract aliases merely because the registry stores a
  // single representative row per api code.
  const registryFamiliesByNamespace = new Map();
  for (const item of registryItems) {
    const namespace = REGISTRY_TO_NAMESPACE[item.vendorCode] ?? item.vendorCode;
    if (!registryFamiliesByNamespace.has(namespace)) {
      registryFamiliesByNamespace.set(namespace, []);
    }
    registryFamiliesByNamespace.get(namespace).push(normalize(item.pathTemplate));
  }
  const matchesRegistryFamily = (operation) =>
    (registryFamiliesByNamespace.get(operation.namespace) ?? []).some(
      (familyPath) =>
        operation.normalizedRelativePath === familyPath ||
        operation.normalizedRelativePath.startsWith(`${familyPath}/`),
    );

  const familyMatched = [];
  const pathMismatches = [];
  for (const operation of publishedVendorOps) {
    if (byVendorMethodPath.has(operation.registryKey)) continue;
    if (matchesRegistryFamily(operation)) {
      familyMatched.push(`${operation.method} ${operation.path}`);
      continue;
    }
    pathMismatches.push(`${operation.method} ${operation.path}`);
  }
  familyMatched.sort();
  pathMismatches.sort();

  const publishedRegistryKeys = new Set(publishedVendorOps.map((operation) => operation.registryKey));
  const missingDoors = [];
  for (const item of registryItems) {
    const namespace = REGISTRY_TO_NAMESPACE[item.vendorCode] ?? item.vendorCode;
    const key = `${namespace} ${item.method.toUpperCase()} ${normalize(item.pathTemplate)}`;
    if (!publishedRegistryKeys.has(key)) {
      const officialPaths = officialVendorPaths.get(namespace) ?? [];
      const normalizedItemPath = normalize(item.pathTemplate);
      if (
        officialPaths.some(
          (officialPath) =>
            pathPatternMatches(officialPath, item.pathTemplate) ||
            normalize(officialPath).endsWith(normalizedItemPath),
        )
      ) {
        continue;
      }
      const ledgerKey = `${item.apiCode} ${item.method.toUpperCase()} ${normalizedItemPath}`;
      if (nonOfficialByKey.has(ledgerKey)) {
        matchedNonOfficialKeys.add(ledgerKey);
        declaredNonOfficialDoors.push({
          vendor: item.vendorCode,
          apiCode: item.apiCode,
          method: item.method,
          path: item.pathTemplate,
        });
        continue;
      }
      missingDoors.push({
        vendor: item.vendorCode,
        apiCode: item.apiCode,
        method: item.method,
        path: item.pathTemplate,
      });
    }
  }
  missingDoors.sort((a, b) =>
    `${a.vendor} ${a.method} ${a.path}`.localeCompare(`${b.vendor} ${b.method} ${b.path}`),
  );
  declaredNonOfficialDoors.sort((a, b) =>
    `${a.vendor} ${a.method} ${a.path}`.localeCompare(`${b.vendor} ${b.method} ${b.path}`),
  );
  const staleNonOfficialKeys = [...nonOfficialByKey.keys()].filter(
    (key) => !matchedNonOfficialKeys.has(key),
  );

  const baseUrlRows = [];
  for (const entry of catalog) {
    for (const [protocol, base] of Object.entries(entry.protocolBaseUrls ?? {})) {
      const suffix = PROTOCOL_SUFFIX[protocol];
      if (!suffix) continue;
      const basePath = (base?.pathPrefix ?? "").replace(/\/+$/, "");
      const officialPath = `${basePath}${suffix}` || suffix;
      const canonicalPath = canonicalOfficialPath(officialPath);
      const namespace = CATALOG_TO_NAMESPACE[entry.vendor] ?? entry.vendor;
      const officialPaths = officialVendorPaths.get(namespace) ?? [];
      const servedByOfficialView = officialPaths.some(
        (candidate) =>
          candidate === officialPath || pathPatternMatches(candidate, officialPath),
      );
      baseUrlRows.push({
        vendor: entry.vendor,
        region: entry.region,
        protocol,
        officialBase: `https://${base?.host ?? ""}${basePath}`,
        officialPath,
        servedDirect: exactPaths.has(officialPath),
        servedViaLegacy: legacyPaths.has(officialPath),
        servedViaAlias:
          canonicalPath !== officialPath &&
          (exactPaths.has(canonicalPath) || legacyPaths.has(canonicalPath)),
        servedByOfficialView,
        canonicalPath,
        served: exactPaths.has(officialPath) ||
          legacyPaths.has(officialPath) ||
          (canonicalPath !== officialPath &&
            (exactPaths.has(canonicalPath) || legacyPaths.has(canonicalPath))) ||
          servedByOfficialView,
      });
    }
  }
  const baseUrlFailures = baseUrlRows.filter((row) => !row.served);

  const byVendor = {};
  for (const row of baseUrlRows) {
    byVendor[row.vendor] ??= { ok: 0, fail: 0 };
    byVendor[row.vendor][row.served ? "ok" : "fail"] += 1;
  }

  const result = {
    contract: {
      path: path.relative(root, CONTRACT).replaceAll("\\", "/"),
      paths: Object.keys(document.paths ?? {}).length,
      operations: operations.size,
      vendorOperations: publishedVendorOps.length,
      vendorNamespaces: [...new Set(publishedVendorOps.map((op) => op.namespace))].sort(),
    },
    baseUrlAlignment: {
      total: baseUrlRows.length,
      served: baseUrlRows.length - baseUrlFailures.length,
      servedDirect: baseUrlRows.filter((row) => row.servedDirect).length,
      servedViaAlias: baseUrlRows.filter((row) => row.servedViaAlias).length,
      servedViaLegacy: baseUrlRows.filter((row) => row.servedViaLegacy).length,
      servedByOfficialViewAll: baseUrlRows.filter((row) => row.servedByOfficialView).length,
      servedByOfficialView: baseUrlRows.filter(
        (row) =>
          row.servedByOfficialView &&
          !row.servedDirect &&
          !row.servedViaLegacy &&
          !row.servedViaAlias,
      ).length,
      notServed: baseUrlFailures.length,
      byVendor,
      failures: baseUrlFailures,
    },
    vendorPathAlignment: {
      publishedVendorOperations: publishedVendorOps.length,
      matchedRegistry: publishedVendorOps.length - pathMismatches.length,
      exactMatchedRegistry:
        publishedVendorOps.length - pathMismatches.length - familyMatched.length,
      familyMatched: familyMatched.length,
      familyMatchedOperations: familyMatched,
      mismatched: pathMismatches.length,
      mismatches: pathMismatches,
      missingDoors: missingDoors.length,
      missingDoorList: missingDoors,
      declaredNonOfficialDoors: declaredNonOfficialDoors.length,
      declaredNonOfficialDoorList: declaredNonOfficialDoors,
      staleDeclaredNonOfficialDoors: staleNonOfficialKeys.length,
      staleDeclaredNonOfficialDoorList: staleNonOfficialKeys,
    },
    unroutedPublishedOperations: unrouted.map((item) => item.operation).sort(),
  };

  if (asJson) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    console.log(
      `open-api official alignment: ${result.contract.vendorOperations} vendor operation(s) across ` +
        `${result.contract.vendorNamespaces.length} namespace(s)`,
    );
    console.log(
      `\n1. Official base URL drop-in (catalog protocolBaseUrls + protocol suffix -> published path)` +
        `\n   served ${result.baseUrlAlignment.served}/${result.baseUrlAlignment.total}, ` +
        `direct ${result.baseUrlAlignment.servedDirect}, ` +
        `via official-root alias ${result.baseUrlAlignment.servedViaAlias}, ` +
        `NOT served ${result.baseUrlAlignment.notServed}`,
    );
    for (const row of baseUrlFailures) {
      console.log(
        `   NOT-SERVED ${row.vendor}/${row.region} ${row.protocol} base=${row.officialBase} -> ${row.officialPath}`,
      );
    }
    console.log(
      `\n2. Published vendor path vs vendor-native endpoint registry` +
        `\n   matched ${result.vendorPathAlignment.matchedRegistry}/` +
        `${result.vendorPathAlignment.publishedVendorOperations}, exact ` +
        `${result.vendorPathAlignment.exactMatchedRegistry}, family ` +
        `${result.vendorPathAlignment.familyMatched}, ` +
        `alias/unknown ${result.vendorPathAlignment.mismatched}`,
    );
    for (const mismatch of pathMismatches) console.log(`   ALIAS      ${mismatch}`);
    console.log(
      `\n3. Registered vendor-native endpoints with no published door` +
        `\n   missing ${missingDoors.length}`,
    );
    for (const door of missingDoors) {
      console.log(`   MISSING    ${door.vendor} ${door.method} ${door.path}  (${door.apiCode})`);
    }
    console.log(
      `\n3b. Declared non-official compatibility surfaces (not missing official doors)` +
        `\n   declared ${declaredNonOfficialDoors.length}, stale ${staleNonOfficialKeys.length}`,
    );
    for (const door of declaredNonOfficialDoors) {
      console.log(`   DECLARED   ${door.vendor} ${door.method} ${door.path}  (${door.apiCode})`);
    }
    console.log(
      `\n4. Published operations declared unrouted (fail closed)` +
        `\n   unrouted ${result.unroutedPublishedOperations.length}`,
    );
    for (const operation of result.unroutedPublishedOperations) {
      console.log(`   UNROUTED   ${operation}`);
    }
  }

  if (check) {
    const gap =
      result.baseUrlAlignment.notServed > 0 ||
      result.vendorPathAlignment.mismatched > 0 ||
      result.vendorPathAlignment.missingDoors > 0 ||
      result.vendorPathAlignment.staleDeclaredNonOfficialDoors > 0 ||
      result.unroutedPublishedOperations.length > 0;
    process.exitCode = gap ? 1 : 0;
  }
}

main();
