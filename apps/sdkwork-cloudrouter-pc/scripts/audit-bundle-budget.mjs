import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

/**
 * PC portal bundle budget gate.
 *
 * The home entry must stay fast: measure the real initial static graph from
 * the built index.html (entry script + modulepreloads + CSS + their static
 * imports), not the whole dist directory. Admin, console, playground and
 * route-specific chunks are lazy-loaded and excluded from the initial totals.
 */
const MAX_INITIAL_JS_GZIP_BYTES = 400 * 1024;
const MAX_INITIAL_CSS_GZIP_BYTES = 48 * 1024;
const MAX_INITIAL_TOTAL_GZIP_BYTES = 448 * 1024;
const MAX_LARGEST_INITIAL_CHUNK_GZIP_BYTES = 160 * 1024;
const MAX_INITIAL_ASSET_COUNT = 96;
const MIN_LAZY_ROUTE_CHUNK_COUNT = 20;

const portalRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function resolveDistRoot() {
  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--dist") {
      return path.resolve(args[index + 1]);
    }
    if (!args[index].startsWith("-")) {
      return path.resolve(args[index]);
    }
  }
  for (const candidate of [
    path.join(portalRoot, "dist", "cloud", "prod"),
    path.join(portalRoot, "dist", "standalone", "prod"),
    path.join(portalRoot, "dist"),
  ]) {
    if (existsSync(path.join(candidate, "index.html"))) {
      return candidate;
    }
  }
  return path.join(portalRoot, "dist", "cloud", "prod");
}

const distRoot = resolveDistRoot();
const htmlPath = path.join(distRoot, "index.html");
if (!existsSync(htmlPath)) {
  console.error(`Portal bundle budget failed: missing build artifact ${htmlPath}`);
  process.exit(1);
}

const html = readFileSync(htmlPath, "utf8");

function assetRelativeFromReference(reference) {
  if (!reference.startsWith("/assets/")) {
    return null;
  }
  return reference.slice(1);
}

function collectStaticAssetImports(relativePath) {
  if (!relativePath.endsWith(".js")) {
    return [];
  }
  const source = readFileSync(path.join(distRoot, relativePath), "utf8");
  const imports = new Set();
  for (const match of source.matchAll(/(?:^|[;\n])\s*import\s*(?:[\w*{},\s$]+?\sfrom\s*)?["'](\.[^"']+)["']/gu)) {
    const specifier = match[1];
    if (!/\.(?:js|css)$/u.test(specifier)) {
      continue;
    }
    imports.add(path.posix.normalize(path.posix.join(path.posix.dirname(relativePath), specifier)));
  }
  return [...imports];
}

const initialAssets = new Set();
for (const match of html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/gu)) {
  const relativePath = assetRelativeFromReference(match[1]);
  if (relativePath) {
    initialAssets.add(relativePath);
  }
}

const entryScripts = [...html.matchAll(/<script type="module"[^>]+src="(\/assets\/[^"]+\.js)"/gu)]
  .map((match) => assetRelativeFromReference(match[1]))
  .filter(Boolean);
if (entryScripts.length === 0) {
  console.error("Portal bundle budget failed: index.html has no module entry script");
  process.exit(1);
}

const queue = [...entryScripts];
while (queue.length > 0) {
  const current = queue.shift();
  if (!initialAssets.has(current)) {
    initialAssets.add(current);
  }
  for (const imported of collectStaticAssetImports(current)) {
    if (!initialAssets.has(imported)) {
      initialAssets.add(imported);
      queue.push(imported);
    }
  }
}

const failures = [];
let jsRaw = 0;
let jsGzip = 0;
let cssRaw = 0;
let cssGzip = 0;
let largestChunk = { name: "none", gzip: 0, raw: 0 };

for (const relativePath of [...initialAssets].sort()) {
  const assetPath = path.join(distRoot, relativePath);
  if (!existsSync(assetPath)) {
    failures.push(`initial asset is missing on disk: ${relativePath}`);
    continue;
  }
  const bytes = readFileSync(assetPath);
  const gzip = zlib.gzipSync(bytes, { level: 9 }).length;
  if (relativePath.endsWith(".css")) {
    cssRaw += bytes.length;
    cssGzip += gzip;
  } else {
    jsRaw += bytes.length;
    jsGzip += gzip;
    if (gzip > largestChunk.gzip) {
      largestChunk = { name: relativePath, gzip, raw: bytes.length };
    }
  }
}

const assetsDir = path.join(distRoot, "assets");
const assetNames = existsSync(assetsDir) ? readdirSync(assetsDir) : [];
const initialNames = new Set([...initialAssets].map((relativePath) => path.posix.basename(relativePath)));
const lazyRouteChunkCount = assetNames
  .filter((name) => name.endsWith(".js") && !name.startsWith("vendor-") && !initialNames.has(name))
  .filter((name) => statSync(path.join(assetsDir, name)).size > 0)
  .length;
const vendorChunkNames = assetNames.filter((name) => name.startsWith("vendor-") && name.endsWith(".js"));

const totalGzip = jsGzip + cssGzip;
if (initialAssets.size > MAX_INITIAL_ASSET_COUNT) {
  failures.push(`initial asset count ${initialAssets.size} > ${MAX_INITIAL_ASSET_COUNT}`);
}
if (jsGzip > MAX_INITIAL_JS_GZIP_BYTES) {
  failures.push(`initial JS gzip ${jsGzip} > ${MAX_INITIAL_JS_GZIP_BYTES}`);
}
if (cssGzip > MAX_INITIAL_CSS_GZIP_BYTES) {
  failures.push(`initial CSS gzip ${cssGzip} > ${MAX_INITIAL_CSS_GZIP_BYTES}`);
}
if (totalGzip > MAX_INITIAL_TOTAL_GZIP_BYTES) {
  failures.push(`initial total gzip ${totalGzip} > ${MAX_INITIAL_TOTAL_GZIP_BYTES}`);
}
if (largestChunk.gzip > MAX_LARGEST_INITIAL_CHUNK_GZIP_BYTES) {
  failures.push(`largest initial chunk ${largestChunk.name} gzip ${largestChunk.gzip} > ${MAX_LARGEST_INITIAL_CHUNK_GZIP_BYTES}`);
}
if (vendorChunkNames.length === 0) {
  failures.push("portal build must emit explicit vendor chunks");
}
if (lazyRouteChunkCount < MIN_LAZY_ROUTE_CHUNK_COUNT) {
  failures.push(`portal build must emit at least ${MIN_LAZY_ROUTE_CHUNK_COUNT} lazy route chunks; found ${lazyRouteChunkCount}`);
}

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`FAIL ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    `Portal bundle budget passed: ${initialAssets.size} initial assets, `
      + `JS ${(jsRaw / 1024).toFixed(1)} KiB raw / ${(jsGzip / 1024).toFixed(1)} KiB gzip, `
      + `CSS ${(cssRaw / 1024).toFixed(1)} KiB raw / ${(cssGzip / 1024).toFixed(1)} KiB gzip, `
      + `largest initial chunk ${largestChunk.name} (${(largestChunk.raw / 1024).toFixed(1)} KiB raw / ${(largestChunk.gzip / 1024).toFixed(1)} KiB gzip), `
      + `${lazyRouteChunkCount} lazy route chunks`,
  );
}
