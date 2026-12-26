import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { default: defineViteConfig } = await import('../vite.config.ts');

function createFakeDevServer() {
  const handlers = [];
  return {
    handlers,
    middlewares: {
      use: (handler) => handlers.push(handler),
    },
  };
}

function runMiddleware(handler, url) {
  return new Promise((resolve) => {
    const response = {
      statusCode: 0,
      headers: {},
      setHeader(name, value) {
        this.headers[name] = value;
      },
      end(body) {
        resolve({ statusCode: this.statusCode, headers: this.headers, body });
      },
    };
    handler({ url }, response, () => resolve(null));
  });
}

async function resolveRuntimeEnvPlugin(mode) {
  const config = await defineViteConfig({ mode, command: 'serve' });
  const plugins = (config.plugins ?? []).flat();
  const plugin = plugins.find((candidate) => candidate?.name === 'cloudrouter-runtime-env-document');
  assert.ok(plugin, `${mode} must register the runtime-env document plugin`);
  return plugin;
}

test('dev server answers /runtime-env.json with a same-origin document', async () => {
  for (const mode of ['standalone.development', 'cloud.development']) {
    const plugin = await resolveRuntimeEnvPlugin(mode);
    const server = createFakeDevServer();
    plugin.configureServer(server);
    assert.equal(server.handlers.length, 1);

    const response = await runMiddleware(server.handlers[0], '/runtime-env.json');
    assert.equal(response.statusCode, 200, mode);
    assert.equal(response.headers['Content-Type'], 'application/json; charset=utf-8', mode);
    assert.equal(response.headers['Cache-Control'], 'no-store', mode);

    const document = JSON.parse(response.body);
    // APP_RUNTIME_TOPOLOGY_SPEC §8.2 / CONFIG_SPEC §3.1: in dev the page origin
    // is the adaptive web ingress and every API base stays same-origin relative.
    assert.equal(document.browserOriginMode, 'same-origin', mode);
    assert.equal(document.profileId, mode);
    assert.equal(document.deploymentProfile, mode.split('.')[0], mode);
    assert.equal(document.environment, mode.split('.')[1], mode);
    assert.equal(document.appApiBaseUrl, '/app/v3/api', mode);
    assert.equal(document.backendApiBaseUrl, '/backend/v3/api', mode);
    assert.equal(document.openApiBaseUrl, '/v1', mode);
  }
});

test('OEM cross-origin mode answers /runtime-env.json with the selected OEM edge', async () => {
  const previous = { ...process.env };
  process.env.SDKWORK_BROWSER_API_ORIGIN = 'https://api.birdcoder.com';
  process.env.SDKWORK_CLOUDROUTER_OEM_DEV_PROFILE_ID = 'cloud.production';
  try {
    const plugin = await resolveRuntimeEnvPlugin('cloud.production');
    const server = createFakeDevServer();
    plugin.configureServer(server);
    const response = await runMiddleware(server.handlers[0], '/runtime-env.json');
    assert.equal(response.statusCode, 200);
    const document = JSON.parse(response.body);
    assert.equal(document.browserOriginMode, 'cross-origin');
    assert.equal(document.profileId, 'cloud.production');
    assert.equal(document.deploymentProfile, 'cloud');
    assert.equal(document.environment, 'production');
    assert.equal(document.appApiBaseUrl, 'https://api.birdcoder.com');
    assert.equal(document.backendApiBaseUrl, 'https://api.birdcoder.com');
    assert.equal(document.openApiBaseUrl, 'https://api.birdcoder.com');
  } finally {
    for (const key of Object.keys(process.env)) {
      if (!(key in previous)) delete process.env[key];
    }
    Object.assign(process.env, previous);
  }
});

test('non-runtime-env requests pass through to the vite static stack', async () => {
  const plugin = await resolveRuntimeEnvPlugin('standalone.development');
  const server = createFakeDevServer();
  plugin.configureServer(server);
  const passed = await runMiddleware(server.handlers[0], '/index.html');
  assert.equal(passed, null);
});

test('the dependency cache carries the adaptive renderer label', async () => {
  // APP_RUNTIME_TOPOLOGY_SPEC.md §8.2: the adaptive ingress attributes every
  // `/node_modules/.vite/` dependency URL to the renderer whose cache label
  // equals the application-root basename. An unlabeled default cache
  // (`node_modules/.vite`) is rejected with 410 and the H5 page never boots.
  const config = await defineViteConfig({ mode: 'cloud.development', command: 'serve' });
  const cacheDir = String(config.cacheDir ?? '').replaceAll('\\', '/');
  assert.match(
    cacheDir,
    /\/node_modules\/\.vite\/sdkwork-cloudrouter-h5$/u,
    `h5 cacheDir must be node_modules/.vite/sdkwork-cloudrouter-h5, got ${cacheDir}`,
  );
});

test('dev server never lets transformed modules be read from the browser disk cache', async () => {
  // Regression guard: a stale/corrupt Chromium disk-cache entry on a Vite
  // module (`Cache-Control: no-cache` + ETag -> 304 -> disk read) fails with
  // `net::ERR_CACHE_READ_FAILURE` and black-screens the renderer. The dev
  // server must answer with `Cache-Control: no-store` and ignore conditional
  // headers so a poisoned cache entry is healed with a fresh 200 response.
  const config = await defineViteConfig({ mode: 'cloud.development', command: 'serve' });
  assert.equal(config.server?.headers?.['Cache-Control'], 'no-store');
  const plugins = (config.plugins ?? []).flat();
  const plugin = plugins.find((candidate) => candidate?.name === 'sdkwork-portal-dev-no-store');
  assert.ok(plugin, 'H5 Vite config must register the dev no-store plugin');

  const server = createFakeDevServer();
  plugin.configureServer(server);
  assert.equal(server.handlers.length, 1);

  const request = {
    method: 'GET',
    headers: {
      'if-none-match': 'W/"stale"',
      'if-modified-since': 'Sat, 26 Dec 2026 00:00:00 GMT',
    },
  };
  const responseHeaders = {};
  const response = {
    setHeader(name, value) {
      responseHeaders[name] = value;
    },
  };
  let nextCalled = false;
  server.handlers[0](request, response, () => {
    nextCalled = true;
  });
  assert.equal(request.headers['if-none-match'], undefined);
  assert.equal(request.headers['if-modified-since'], undefined);
  assert.equal(responseHeaders['Cache-Control'], 'no-store');
  assert.equal(nextCalled, true);
});

test('the source tree never carries a deploy-time runtime-env.json that would poison dev', () => {
  // public/runtime-env.json is a build artifact materialized per profile by the
  // canonical browser build runner (gitignored). A leftover of a previous
  // cloud-profile build served verbatim by the dev server used to point the
  // H5 browser at the deploy-time cloud edge instead of the same-origin
  // ingress; the dev middleware now shadows it, and the checkout must not
  // carry one either.
  assert.equal(fs.existsSync(path.join(ROOT, 'public', 'runtime-env.json')), false);
});
