/**
 * Build-time brand artwork for one selected OEM.
 *
 * The shipped `public/` files stay the fallback mark. An OEM that needs its own
 * artwork declares it under `etc/oem/<key>/brand/` (the same key the OEM
 * binding and `oem.catalog.json` use); the Vite plugin emits those bytes over
 * the fallback URLs for a build and serves them from the dev server. Selection
 * is per build, so one OEM's build never ships another OEM's mark.
 *
 * Recognised file names mirror the renderer `public/` paths they replace:
 * `brand/logo.png`, `favicon-16.png`, `favicon-32.png`, `favicon.ico` and
 * `apple-touch-icon.png`.
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/** Browser paths an OEM branding directory can replace. */
export const OEM_BRAND_ASSET_FILES = Object.freeze([
  { fileName: 'brand/logo.png', sourceName: 'logo.png', contentType: 'image/png' },
  { fileName: 'favicon-16.png', sourceName: 'favicon-16.png', contentType: 'image/png' },
  { fileName: 'favicon-32.png', sourceName: 'favicon-32.png', contentType: 'image/png' },
  { fileName: 'favicon.ico', sourceName: 'favicon.ico', contentType: 'image/x-icon' },
  { fileName: 'apple-touch-icon.png', sourceName: 'apple-touch-icon.png', contentType: 'image/png' },
]);

const OEM_KEY_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/u;
const BRAND_DIR_NAME = 'brand';

function trim(value) {
  return String(value ?? '').trim();
}

/**
 * Resolve the OEM key whose brand artwork a build should use from its
 * recorded build provenance.
 *
 * The canonical build runners export `SDKWORK_OEM` after resolving the explicit
 * OEM domain; a materialized Vite profile carries the same provenance value as
 * `VITE_SDKWORK_OEM`. This keys the `etc/oem/<key>/brand/` lookup only and
 * never selects or switches a binding. An absent key keeps the shipped
 * fallback artwork.
 * @param env - build environment bag
 * @returns the OEM key or an empty string
 */
export function resolveOemBrandingKey(env = {}) {
  return trim(env?.SDKWORK_OEM) || trim(env?.VITE_SDKWORK_OEM);
}

function readOemCatalog(rootDir) {
  const catalogPath = path.join(rootDir, 'etc', 'oem', 'oem.catalog.json');
  if (!existsSync(catalogPath)) {
    return null;
  }
  const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
  return catalog && typeof catalog.oems === 'object' && catalog.oems !== null ? catalog : null;
}

/**
 * Resolve the artwork configured for one OEM.
 *
 * A missing `brand/` directory means "use the shipped fallback mark"; an
 * explicit key that the catalog does not declare, or a `brand/` directory
 * without a logo, fails instead of silently shipping another brand's mark.
 * @param options - repository root and the selected OEM key
 * @returns the resolved asset list, or null when the OEM has no custom artwork
 */
export function resolveOemBrandAssets({ rootDir, oemKey = '' } = {}) {
  const key = trim(oemKey);
  if (!key) {
    return null;
  }
  if (!OEM_KEY_PATTERN.test(key)) {
    throw new Error(
      `OEM branding key ${JSON.stringify(key)} is not a catalog key `
      + '(lowercase letters, digits, and dashes).',
    );
  }
  const root = path.resolve(rootDir);
  const catalog = readOemCatalog(root);
  if (!catalog || !Object.hasOwn(catalog.oems, key)) {
    throw new Error(
      `OEM branding key ${key} is not declared in ${path.join(root, 'etc', 'oem', 'oem.catalog.json')}; `
      + 'refusing to select artwork for an unknown OEM.',
    );
  }
  const brandDir = path.join(root, 'etc', 'oem', key, BRAND_DIR_NAME);
  if (!existsSync(brandDir)) {
    return null;
  }
  if (!statSync(brandDir).isDirectory()) {
    throw new Error(`${brandDir} must be a directory holding the ${key} OEM brand artwork.`);
  }
  const assets = [];
  for (const definition of OEM_BRAND_ASSET_FILES) {
    const sourcePath = path.join(brandDir, definition.sourceName);
    if (!existsSync(sourcePath)) {
      continue;
    }
    if (!statSync(sourcePath).isFile()) {
      throw new Error(`${sourcePath} must be a regular file.`);
    }
    const bytes = readFileSync(sourcePath);
    if (bytes.length === 0) {
      throw new Error(`${sourcePath} is empty; the ${key} OEM brand asset must carry image bytes.`);
    }
    assets.push({
      ...definition,
      sourcePath,
      bytes,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });
  }
  if (!assets.some((asset) => asset.sourceName === 'logo.png')) {
    throw new Error(
      `${brandDir} declares OEM artwork but has no logo.png; add the ${key} logo or remove the directory.`,
    );
  }
  return { oemKey: key, brandDir, assets };
}

/**
 * Vite plugin that replaces the shipped brand artwork with the selected OEM's
 * files, both in the dev server and in a build.
 * @param options - repository root and selected OEM key
 * @returns a Vite plugin (a no-op plugin when the OEM ships no custom artwork)
 */
export function createOemBrandAssetPlugin({ rootDir, oemKey = '' } = {}) {
  const branding = resolveOemBrandAssets({ rootDir, oemKey });
  if (!branding) {
    return { name: 'cloudrouter-oem-brand-assets' };
  }
  const assetsByUrl = new Map(
    branding.assets.map((asset) => [`/${asset.fileName}`, asset]),
  );
  return {
    name: 'cloudrouter-oem-brand-assets',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          next();
          return;
        }
        const requestPath = new URL(request.url ?? '/', 'http://localhost').pathname;
        const asset = assetsByUrl.get(requestPath);
        if (!asset) {
          next();
          return;
        }
        response.statusCode = 200;
        response.setHeader('Content-Type', asset.contentType);
        response.setHeader('Content-Length', String(asset.bytes.length));
        response.setHeader('Cache-Control', 'no-cache');
        response.end(request.method === 'HEAD' ? undefined : asset.bytes);
      });
    },
    generateBundle() {
      // Vite copies `public/` before the Rollup write, so emitting the same
      // paths here replaces the shipped fallback mark in the final bundle.
      for (const asset of branding.assets) {
        this.emitFile({
          type: 'asset',
          fileName: asset.fileName,
          source: asset.bytes,
        });
      }
    },
  };
}
