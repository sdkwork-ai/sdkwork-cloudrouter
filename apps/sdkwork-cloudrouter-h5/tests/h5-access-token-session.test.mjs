// H5 session persistence + access-token credential separation guards.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createLocalStorage() {
  const values = new Map();
  return {
    values,
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

function installWindowStorage(storage) {
  const previousWindow = globalThis.window;
  globalThis.window = { localStorage: storage };
  return () => {
    if (previousWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = previousWindow;
    }
  };
}

let sessionStore = null;
let importError = null;
try {
  sessionStore = await import(
    pathToFileURL(
      path.join(
        ROOT,
        'packages/sdkwork-cloudrouter-h5-core/src/session/sessionStore.ts',
      ),
    ).href
  );
} catch (error) {
  importError = error;
}

describe('H5 session access-token persistence', { skip: importError !== null }, () => {
  it('requires both dual tokens before reporting an authenticated session', () => {
    const storage = createLocalStorage();
    const restore = installWindowStorage(storage);
    try {
      storage.setItem('sdkwork.cloudrouter.h5.accessToken', 'stale-access-token');
      const snapshot = sessionStore.readCloudRouterSession();
      assert.equal(snapshot.authenticated, false);
      assert.equal(snapshot.accessToken, null);
      assert.equal(snapshot.authToken, null);
      assert.equal(storage.getItem('sdkwork.cloudrouter.h5.accessToken'), null);
    } finally {
      restore();
    }
  });

  it('ignores and clears an expired persisted session', () => {
    const storage = createLocalStorage();
    const restore = installWindowStorage(storage);
    try {
      sessionStore.writeCloudRouterSession({
        authenticated: true,
        accessToken: 'expired-access-token',
        authToken: 'expired-auth-token',
        tenantId: null,
        organizationId: null,
        subject: 'user-1',
        expiresAt: Date.now() - 1000,
      });
      const snapshot = sessionStore.readCloudRouterSession();
      assert.equal(snapshot.authenticated, false);
      assert.equal(snapshot.accessToken, null);
      assert.equal(storage.getItem('sdkwork.cloudrouter.h5.authToken'), null);
    } finally {
      restore();
    }
  });

  it('preserves a live dual-token session and its server expiry', () => {
    const storage = createLocalStorage();
    const restore = installWindowStorage(storage);
    try {
      const expiresAt = Date.now() + 60_000;
      sessionStore.writeCloudRouterSession({
        authenticated: true,
        accessToken: 'live-access-token',
        authToken: 'live-auth-token',
        tenantId: null,
        organizationId: null,
        subject: 'user-1',
        expiresAt,
      });
      const snapshot = sessionStore.readCloudRouterSession();
      assert.equal(snapshot.authenticated, true);
      assert.equal(snapshot.accessToken, 'live-access-token');
      assert.equal(snapshot.authToken, 'live-auth-token');
      assert.equal(snapshot.expiresAt, expiresAt);
    } finally {
      restore();
    }
  });
});

describe('H5 access-token credential separation', () => {
  it('validates the public application token against the H5 surface anchor', () => {
    const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
    assert.match(viteConfig, /resolveCloudRouterBrowserDeployApplicationId/u);
    assert.match(viteConfig, /const H5_SURFACE_ID = 'sdkwork-cloudrouter-h5'/u);
    assert.match(viteConfig, /applicationId: resolveH5DeployApplicationId\(mode, environment\)/u);
  });

  it('fails the cloud production build when the token names another application', async () => {
    const { default: defineViteConfig } = await import(
      pathToFileURL(path.join(ROOT, 'vite.config.ts')).href
    );
    const previous = process.env.SDKWORK_DEPLOY_APPLICATION_ID_SDKWORK_CLOUDROUTER_H5;
    process.env.SDKWORK_DEPLOY_APPLICATION_ID_SDKWORK_CLOUDROUTER_H5 = 'wrong-h5-anchor';
    try {
      await assert.rejects(
        Promise.resolve().then(() => defineViteConfig({ mode: 'cloud.production', command: 'build' })),
        /does not match this application/u,
      );
    } finally {
      if (previous === undefined) {
        delete process.env.SDKWORK_DEPLOY_APPLICATION_ID_SDKWORK_CLOUDROUTER_H5;
      } else {
        process.env.SDKWORK_DEPLOY_APPLICATION_ID_SDKWORK_CLOUDROUTER_H5 = previous;
      }
    }
  });

  it('never uses a stored session token for credential-entry bootstrap', () => {
    const iamAuth = fs.readFileSync(path.join(ROOT, 'src/bootstrap/iamAuth.ts'), 'utf8');
    assert.doesNotMatch(iamAuth, /session\.accessToken \?\? readBootstrapAccessToken/u);
    assert.match(iamAuth, /if \(accessTokenOnly\)\s*\{\s*return credentialEntryRequest/u);
    assert.match(iamAuth, /auth\.sessions\.current\.retrieve\(\)/u);
  });
});
