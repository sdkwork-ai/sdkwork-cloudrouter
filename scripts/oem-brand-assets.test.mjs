#!/usr/bin/env node

// Tests for scripts/lib/oem-brand-assets.mjs: OEM artwork selection, build
// emission over the shipped public fallback, and dev-server serving.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  OEM_BRAND_ASSET_FILES,
  createOemBrandAssetPlugin,
  resolveOemBrandAssets,
  resolveOemBrandingKey,
} from './lib/oem-brand-assets.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeCatalogRoot(keys) {
  const root = mkdtempSync(path.join(tmpdir(), 'oem-brand-assets-'));
  mkdirSync(path.join(root, 'etc', 'oem'), { recursive: true });
  const oems = Object.fromEntries(keys.map((key) => [key, { label: key, binding: `${key}/oem.json` }]));
  writeFileSync(
    path.join(root, 'etc', 'oem', 'oem.catalog.json'),
    JSON.stringify({ schemaVersion: 1, kind: 'sdkwork.oem.catalog', default: keys[0], oems }),
  );
  return root;
}

test('aidaxuesheng declares the AI学伴 artwork derived from sdkwork-daxuedazi', () => {
  const branding = resolveOemBrandAssets({ rootDir: REPO_ROOT, oemKey: 'aidaxuesheng' });
  assert.ok(branding, 'aidaxuesheng must have OEM brand artwork');
  const logo = branding.assets.find((asset) => asset.fileName === 'brand/logo.png');
  assert.ok(logo, 'brand/logo.png is required');
  assert.equal(logo.sourcePath, path.join(REPO_ROOT, 'etc', 'oem', 'aidaxuesheng', 'brand', 'logo.png'));
  assert.equal(logo.contentType, 'image/png');
  assert.deepEqual(logo.bytes, readFileSync(logo.sourcePath));
  assert.match(logo.sha256, /^[0-9a-f]{64}$/u);
  assert.deepEqual(
    branding.assets.map((asset) => asset.fileName).sort(),
    [
      'apple-touch-icon.png',
      'brand/logo.png',
      'favicon-16.png',
      'favicon-32.png',
      'favicon.ico',
    ],
  );
});

test('an OEM without a brand directory keeps the shipped fallback artwork', () => {
  const branding = resolveOemBrandAssets({ rootDir: REPO_ROOT, oemKey: 'sdkwork' });
  assert.equal(branding, null);
  assert.equal(resolveOemBrandAssets({ rootDir: REPO_ROOT, oemKey: '' }), null);
});

test('an unknown or malformed OEM key fails instead of selecting another brand', () => {
  assert.throws(
    () => resolveOemBrandAssets({ rootDir: REPO_ROOT, oemKey: 'missing-oem' }),
    /is not declared/u,
  );
  assert.throws(
    () => resolveOemBrandAssets({ rootDir: REPO_ROOT, oemKey: 'Not A Key' }),
    /is not a catalog key/u,
  );
});

test('a brand directory without logo.png fails', () => {
  const root = makeCatalogRoot(['broken']);
  try {
    mkdirSync(path.join(root, 'etc', 'oem', 'broken', 'brand'), { recursive: true });
    writeFileSync(path.join(root, 'etc', 'oem', 'broken', 'brand', 'favicon-32.png'), 'x');
    assert.throws(
      () => resolveOemBrandAssets({ rootDir: root, oemKey: 'broken' }),
      /has no logo\.png/u,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('resolveOemBrandingKey prefers the selected build OEM over the Vite profile value', () => {
  assert.equal(resolveOemBrandingKey({}), '');
  assert.equal(resolveOemBrandingKey({ VITE_SDKWORK_OEM: 'aidaxuesheng' }), 'aidaxuesheng');
  assert.equal(
    resolveOemBrandingKey({ SDKWORK_OEM: 'birdcoder', VITE_SDKWORK_OEM: 'aidaxuesheng' }),
    'birdcoder',
  );
});

test('the build plugin emits the OEM asset bytes under their public file names', () => {
  const plugin = createOemBrandAssetPlugin({ rootDir: REPO_ROOT, oemKey: 'aidaxuesheng' });
  const emitted = [];
  plugin.generateBundle.call({ emitFile(file) { emitted.push(file); } });
  assert.deepEqual(
    emitted.map((file) => file.fileName).sort(),
    OEM_BRAND_ASSET_FILES.map((asset) => asset.fileName).sort(),
  );
  for (const file of emitted) {
    assert.equal(file.type, 'asset');
    const sourceName = OEM_BRAND_ASSET_FILES.find((asset) => asset.fileName === file.fileName).sourceName;
    const source = readFileSync(path.join(REPO_ROOT, 'etc', 'oem', 'aidaxuesheng', 'brand', sourceName));
    assert.deepEqual(file.source, source, `${file.fileName} must carry the OEM asset`);
  }
});

test('the dev middleware serves the OEM asset and passes other paths through', async () => {
  const plugin = createOemBrandAssetPlugin({ rootDir: REPO_ROOT, oemKey: 'aidaxuesheng' });
  let middleware;
  plugin.configureServer({ middlewares: { use(handler) { middleware = handler; } } });
  assert.equal(typeof middleware, 'function');

  const response = {
    headers: {},
    statusCode: 0,
    body: undefined,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    end(body) { this.body = body; },
  };
  let nextCalled = false;
  middleware(
    { method: 'GET', url: '/brand/logo.png?v=1' },
    response,
    () => { nextCalled = true; },
  );
  assert.equal(nextCalled, false);
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['content-type'], 'image/png');
  assert.deepEqual(
    response.body,
    readFileSync(path.join(REPO_ROOT, 'etc', 'oem', 'aidaxuesheng', 'brand', 'logo.png')),
  );

  middleware({ method: 'GET', url: '/favicon.svg' }, response, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});
