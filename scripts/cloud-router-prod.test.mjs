import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';

import {
  assertOemOnlineDevArgsCompatible,
  parseCloudRouterProdArgs,
  resolveOemOnlineDevContext,
} from './cloud-router-prod.mjs';
import {
  OEM_DEV_DOMAIN_ENV,
  OEM_DEV_PROFILE_ID_ENV,
  OEM_DEV_SURFACE_CONFIG_DIR_ENV,
  resolveOemDevSurfaceEnvFile,
} from './lib/oem-dev-surface-env.mjs';
import { PORTAL_DEV_WATCH_IGNORED } from './lib/portal-dev-watch-ignored.mjs';

async function readJsonFile(filePath) {
  const fs = await import('node:fs/promises');
  return JSON.parse(await fs.readFile(filePath, 'utf8'));
}

function decodeTokenClaims(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
}

test('prod args keep the profile pin and capture only an explicit OEM domain', () => {
  const parsed = parseCloudRouterProdArgs([
    '--deployment-profile', 'cloud',
    '--environment', 'production',
    '--oem-domain', 'birdcoder.com',
  ], {});
  assert.equal(parsed.oemDomain, 'birdcoder.com');
  assert.equal(parsed.deploymentProfile, 'cloud');
  assert.equal(parsed.environment, 'production');
  assert.deepEqual(parsed.forwarded, [
    '--deployment-profile', 'cloud',
    '--environment', 'production',
  ]);
  assert.equal(parseCloudRouterProdArgs(['--oem-domain=birdcoder.com'], {}).oemDomain, 'birdcoder.com');
  assert.equal(parseCloudRouterProdArgs([], { SDKWORK_OEM_DOMAIN: 'birdcoder.com' }).oemDomain, 'birdcoder.com');
  const defaulted = parseCloudRouterProdArgs(['--oem-domain', 'birdcoder.com'], {});
  assert.equal(defaulted.deploymentProfile, 'cloud');
  assert.equal(defaulted.environment, 'production');
  assert.deepEqual(defaulted.forwarded, [
    '--deployment-profile', 'cloud',
    '--environment', 'production',
  ]);
  assert.throws(
    () => parseCloudRouterProdArgs(['--deployment-profile', 'standalone', '--environment', 'production'], {}),
    /deployment profile cloud/u,
  );
  assert.throws(
    () => parseCloudRouterProdArgs(['--environment', 'development'], {}),
    /environment production/u,
  );
});

test('OEM online dev rejects generic surface-selection and transport overrides', () => {
  const compatible = parseCloudRouterProdArgs([
    '--deployment-profile', 'cloud',
    '--environment', 'production',
    '--oem-domain', 'birdcoder.com',
    '--dry-run',
  ], {});
  assert.doesNotThrow(() => assertOemOnlineDevArgsCompatible(compatible));
  for (const extra of [
    ['--architecture', 'h5'],
    ['--same-origin-fanout'],
    ['--api-origin', 'https://api.birdcoder.com'],
  ]) {
    const parsed = parseCloudRouterProdArgs([
      '--deployment-profile', 'cloud',
      '--environment', 'production',
      '--oem-domain', 'birdcoder.com',
      ...extra,
    ], {});
    assert.throws(
      () => assertOemOnlineDevArgsCompatible(parsed),
      /do not combine --oem-domain/u,
    );
  }
});

test('birdcoder OEM online dev uses the brand edge, surface env, and per-surface tokens', async () => {
  const context = resolveOemOnlineDevContext({
    rootDir: path.resolve(import.meta.dirname, '..'),
    domain: 'birdcoder.com',
    env: {},
  });
  assert.equal(context.key, 'birdcoder');
  assert.equal(context.domain, 'birdcoder.com');
  assert.equal(context.edge, 'https://api.birdcoder.com');
  assert.equal(context.delivery.apiTargetOrigin, context.edge);
  assert.equal(context.delivery.deliveryMode, 'dev-server-proxy');
  assert.deepEqual(
    context.delivery.renderers.map((renderer) => renderer.architecture).sort(),
    ['h5', 'pc-web'],
  );

  assert.equal(context.effectiveEnv.SDKWORK_OEM, 'birdcoder');
  assert.equal(context.effectiveEnv.SDKWORK_OEM_DOMAIN, 'birdcoder.com');
  assert.equal(context.effectiveEnv.VITE_SDKWORK_OEM, 'birdcoder');
  assert.equal(context.effectiveEnv.VITE_SDKWORK_PRIMARY_DOMAIN, 'birdcoder.com');
  assert.equal(context.effectiveEnv.VITE_CLOUDROUTER_APP_API_BASE_URL, 'https://api.birdcoder.com');
  assert.equal(context.effectiveEnv.VITE_SDKWORK_BRAND_NAME, 'BirdCoder');
  assert.equal(context.effectiveEnv.SDKWORK_BROWSER_API_ORIGIN, context.edge);
  assert.equal(context.effectiveEnv[OEM_DEV_SURFACE_CONFIG_DIR_ENV], path.dirname(context.surfaceFiles['sdkwork-cloudrouter-pc']));
  assert.equal(context.effectiveEnv[OEM_DEV_PROFILE_ID_ENV], 'cloud.production');
  assert.equal(context.effectiveEnv[OEM_DEV_DOMAIN_ENV], 'birdcoder.com');

  const binding = await readJsonFile(path.resolve(
    import.meta.dirname,
    '..',
    'etc',
    'oem',
    'birdcoder',
    'oem.json',
  ));
  const pcToken = decodeTokenClaims(context.surfaceEnvs['sdkwork-cloudrouter-pc'].SDKWORK_ACCESS_TOKEN);
  const h5Token = decodeTokenClaims(context.surfaceEnvs['sdkwork-cloudrouter-h5'].SDKWORK_ACCESS_TOKEN);
  assert.equal(pcToken.app_id, binding.surfaces['sdkwork-cloudrouter-pc'].deployApplicationId);
  assert.equal(h5Token.app_id, binding.surfaces['sdkwork-cloudrouter-h5'].deployApplicationId);
  assert.notEqual(pcToken.app_id, h5Token.app_id);
  for (const claims of [pcToken, h5Token]) {
    assert.equal(claims.environment, 'production');
    assert.equal(claims.deployment_profile, 'cloud');
    assert.equal(claims.runtime_target, 'browser');
    assert.equal(claims.tenant_id, '100001');
  }
  assert.equal(context.effectiveEnv.VITE_SDKWORK_DEPLOY_APPLICATION_ID, pcToken.app_id);
});

test('unknown OEM domain fails before any process starts', () => {
  assert.throws(
    () => resolveOemOnlineDevContext({
      rootDir: path.resolve(import.meta.dirname, '..'),
      domain: 'missing-oem.example',
      env: {},
    }),
    /does not resolve to a declared binding|not declared|no OEM binding/u,
  );
});

test('OEM dev surface overlay is opt-in and resolves only the renderer-owned carrier', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const configDir = path.join(root, 'apps', 'sdkwork-cloudrouter-pc');
  assert.equal(resolveOemDevSurfaceEnvFile({ configDir, env: {} }), null);
  const resolved = resolveOemDevSurfaceEnvFile({
    configDir,
    env: {
      [OEM_DEV_SURFACE_CONFIG_DIR_ENV]: path.join(root, 'etc', 'oem', 'birdcoder', 'config', 'birdcoder.com'),
      [OEM_DEV_PROFILE_ID_ENV]: 'cloud.production',
      [OEM_DEV_DOMAIN_ENV]: 'birdcoder.com',
    },
  });
  assert.equal(
    path.basename(resolved),
    'birdcoder.com.sdkwork-cloudrouter-pc.cloud.production.env',
  );
  assert.throws(
    () => resolveOemDevSurfaceEnvFile({
      configDir,
      env: { [OEM_DEV_SURFACE_CONFIG_DIR_ENV]: path.join(root, 'etc', 'oem', 'birdcoder', 'config', 'birdcoder.com') },
    }),
    /requires SDKWORK_OEM_DOMAIN/u,
  );
});

test('browser dev watchers ignore local screenshot and test artifact directories', () => {
  assert.ok(PORTAL_DEV_WATCH_IGNORED.includes('**/.screenshots/**'));
  assert.ok(PORTAL_DEV_WATCH_IGNORED.includes('**/test-results/**'));
  assert.ok(!PORTAL_DEV_WATCH_IGNORED.some((pattern) => pattern === '**/src/**'));
});
