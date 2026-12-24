import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

async function exists(relativePath) {
  try {
    await stat(path.join(ROOT, relativePath));
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

async function read(relativePath) {
  return readFile(path.join(ROOT, relativePath), 'utf8');
}

async function readJson(relativePath) {
  return JSON.parse(await read(relativePath));
}

function envValue(envFile, key) {
  const line = envFile.split(/\r?\n/u).find((entry) => entry.startsWith(`${key}=`));
  assert.ok(line, `${key} should be declared`);
  return line.slice(key.length + 1);
}

test('standalone.development profile env declares the workspace default binds', async () => {
  const { workspaceStopTargets } = await import('./stop-cloud-router-application.mjs');
  const targets = new Map(workspaceStopTargets([]).map((target) => [target.name, target.bind]));
  const profileEnv = await read('etc/topology/standalone.development.env');

  // `sdkwork-app stop` sweeps the ports declared as bindEnv in the profile env;
  // they must match the binds the dev workspace actually binds, or stop misses them.
  assert.equal(
    envValue(profileEnv, 'SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_INGRESS_BIND'),
    targets.get('server'),
  );
  // APP_RUNTIME_TOPOLOGY_SPEC.md section 8.2: the browser-visible dev binds are
  // the adaptive web ingress plus the two private renderer ports; the retired
  // portal renderer bind (3901) no longer exists in any profile env.
  assert.equal(
    envValue(profileEnv, 'SDKWORK_CLOUDROUTER_ROUTER_WEB_DEV_INGRESS_BIND'),
    '127.0.0.1:4734',
  );
  assert.equal(
    envValue(profileEnv, 'SDKWORK_CLOUDROUTER_ROUTER_PC_INTERNAL_DEV_PORT'),
    '4736',
  );
  assert.equal(
    envValue(profileEnv, 'SDKWORK_CLOUDROUTER_ROUTER_H5_INTERNAL_DEV_PORT'),
    '4737',
  );
  assert.doesNotMatch(profileEnv, /INTERNAL_PORTAL_RENDERER_BIND/u);
});

test('declares v5 topology spec and profile env files for sdkwork-cloudrouter', async () => {
  assert.equal(await exists('specs/topology.spec.json'), true);
  assert.equal(await exists('scripts/lib/cloud-router-topology.mjs'), true);
  // The legacy `cloud-router-dev.mjs` runner is retired from every browser,
  // server, and plan entrypoint; it remains only as the carrier of the
  // client-local `dev:desktop:sqlite` variant (PNPM_SCRIPT_SPEC section 4).
  assert.equal(await exists('scripts/cloud-router-dev.mjs'), true);
  assert.equal(await exists('docs/topology-standard.md'), true);

  const spec = await readJson('specs/topology.spec.json');
  assert.equal(spec.schemaVersion, 5);
  assert.equal(spec.kind, 'sdkwork.app.topology');
  assert.equal(spec.appId, 'sdkwork-cloudrouter');
  assert.equal(spec.archetype, 'application-http-gateway');
  assert.equal(spec.defaults.developmentProfileId, 'standalone.development');
  assert.ok(spec.surfaces['application.public-ingress']);
  assert.ok(spec.surfaces['application.backend-http']);
  assert.ok(spec.surfaces['application.open-http']);
  assert.ok(spec.surfaces['platform.api-gateway']);
  const standaloneDevelopment = spec.orchestration.profiles['standalone.development'];
  assert.deepEqual(standaloneDevelopment.accessEndpoints, [
    {
      id: 'application-ui',
      kind: 'user-interface',
      source: { processId: 'portal-renderer' },
      path: '/',
      primary: true,
      runtimeTargets: ['browser'],
      clientArchitectures: ['pc-web', 'h5'],
    },
    {
      id: 'application-api-reference',
      kind: 'api-reference',
      source: { surfaceId: 'application.public-ingress' },
      path: '/openapi.json',
      runtimeTargets: ['browser'],
    },
  ]);
  // APP_RUNTIME_TOPOLOGY_SPEC.md section 8.2: one WEB_DEV_INGRESS client process
  // plus a dev-server-proxy delivery whose renderers cover both pc-web and h5.
  const adaptiveClient = standaloneDevelopment.processes
    .find((process) => process.id === 'portal-renderer');
  assert.equal(adaptiveClient.bindEnv, 'SDKWORK_CLOUDROUTER_ROUTER_WEB_DEV_INGRESS_BIND');
  assert.deepEqual(adaptiveClient.clientArchitectures, ['pc-web', 'h5']);
  assert.equal(adaptiveClient.script, undefined);
  const [adaptiveDelivery] = standaloneDevelopment.browserDeliveries;
  assert.equal(adaptiveDelivery.deliveryMode, 'dev-server-proxy');
  assert.equal(adaptiveDelivery.clientProcessId, 'portal-renderer');
  assert.equal(adaptiveDelivery.preserveCanonicalPaths, true);
  assert.deepEqual(Object.keys(adaptiveDelivery.renderers), ['pc-web', 'h5']);
  assert.equal(adaptiveDelivery.renderers.h5.applicationRoot, 'apps/sdkwork-cloudrouter-h5');
  assert.equal(
    adaptiveDelivery.renderers['pc-web'].portEnv,
    'SDKWORK_CLOUDROUTER_ROUTER_PC_INTERNAL_DEV_PORT',
  );
  assert.equal(
    adaptiveDelivery.renderers.h5.portEnv,
    'SDKWORK_CLOUDROUTER_ROUTER_H5_INTERNAL_DEV_PORT',
  );
  // `pnpm prod` (governed exception, PNPM_SCRIPT_SPEC.md section 3.1) serves the
  // same adaptive delivery for cloud.production: local renderers, deployed
  // production platform gateway as the server-side fan-out target.
  const productionProfile = spec.orchestration.profiles['cloud.production'];
  const productionClient = productionProfile.processes
    .find((process) => process.id === 'portal-renderer');
  assert.ok(productionClient, 'cloud.production must declare the local prod client process');
  assert.equal(productionClient.role, 'client');
  assert.equal(productionClient.bindEnv, 'SDKWORK_CLOUDROUTER_ROUTER_WEB_DEV_INGRESS_BIND');
  assert.deepEqual(productionClient.clientArchitectures, ['pc-web', 'h5']);
  const [productionDelivery] = productionProfile.browserDeliveries;
  assert.equal(productionDelivery.deliveryMode, 'dev-server-proxy');
  assert.equal(productionDelivery.apiSurfaceId, 'platform.api-gateway');
  assert.equal(productionDelivery.clientProcessId, 'portal-renderer');
  assert.equal(productionDelivery.preserveCanonicalPaths, true);
  assert.equal(productionDelivery.renderers['pc-web'].args.at(-1), 'cloud.production');
  assert.equal(productionDelivery.renderers.h5.args.at(-1), 'cloud.production');
  // The production profile must keep one gateway-static lane per architecture
  // the development client process declares, or the mobile client has no
  // deployment target.
  const productionLanes = spec.orchestration.profiles['standalone.production']
    .browserDeliveries
    .filter((delivery) => delivery.applicationRoot === 'apps/sdkwork-cloudrouter-pc')
    .flatMap((delivery) => delivery.clientArchitectures);
  assert.deepEqual([...productionLanes].sort(), ['h5', 'pc-web']);

  for (const profileId of [
    'standalone.development',
    'standalone.production',
    'cloud.development',
    'cloud.production',
  ]) {
    const profilePath = spec.profileFiles[profileId];
    assert.equal(await exists(profilePath), true, `${profilePath} should exist`);
    const profileEnv = await read(profilePath);
    assert.match(profileEnv, /SDKWORK_CLOUDROUTER_ROUTER_PROFILE_ID=/);
    assert.match(profileEnv, /VITE_SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_HTTP_URL=/);
    if (profileId.startsWith('standalone.')) {
      assert.doesNotMatch(
        profileEnv,
        /^(?:VITE_)?SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL=/m,
      );
    } else {
      assert.match(profileEnv, /^SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL=/m);
      assert.match(profileEnv, /^VITE_SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL=/m);
    }
  }

  // `pnpm prod` (PNPM_SCRIPT_SPEC.md section 3.1) is the only non-development
  // profile that declares a local development surface: one adaptive browser
  // ingress plus two private renderer ports. Every deployment value stays
  // domain-only, so no build or deploy artifact can inherit a loopback origin.
  const productionEnv = await read('etc/topology/cloud.production.env');
  assert.equal(
    envValue(productionEnv, 'SDKWORK_CLOUDROUTER_ROUTER_WEB_DEV_INGRESS_BIND'),
    '127.0.0.1:4734',
  );
  assert.equal(
    envValue(productionEnv, 'SDKWORK_CLOUDROUTER_ROUTER_PC_INTERNAL_DEV_PORT'),
    '4736',
  );
  assert.equal(
    envValue(productionEnv, 'SDKWORK_CLOUDROUTER_ROUTER_H5_INTERNAL_DEV_PORT'),
    '4737',
  );
  for (const rawLine of productionEnv.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    assert.ok(separator > 0, `cloud.production.env line must be KEY=VALUE: ${line}`);
    const key = line.slice(0, separator).trim();
    // Only the three declared local dev binds may carry a loopback origin; the
    // CORS allow-list is a page-origin allow-list (it legitimately names the
    // tauri://localhost desktop scheme), not a service URL.
    if (!key.endsWith('_URL')) continue;
    assert.doesNotMatch(
      line.slice(separator + 1),
      /127\.0\.0\.1|localhost/u,
      `${key} must stay domain-only in the production profile`,
    );
  }
});

test('root package.json wires @sdkwork/app-topology and canonical dev scripts', async () => {
  const packageJson = await readJson('package.json');
  const spec = await readJson('specs/topology.spec.json');
  assert.equal(packageJson.dependencies['@sdkwork/app-topology'], 'workspace:*');
  assert.equal(packageJson.scripts.dev, 'pnpm dev:standalone');
  // PNPM_SCRIPT_SPEC.md section 2 pins the canonical facade delegation, and
  // `check:dev-bootstrap` (check-dev-bootstrap-coverage.mjs, the repository's
  // own enforcement of "every public entrypoint that calls the `sdkwork-app`
  // facade bootstraps the root workspace install first") requires the preflight
  // to sit in FRONT of the facade, never behind it. Both hold at once: the
  // bootstrap preflight may precede the delegation, and the delegation itself
  // must remain the terminal command with the profile it selects.
  assert.match(
    packageJson.scripts['dev:standalone'],
    /^(?:node scripts\/lib\/ensure-cloud-router-node-deps\.mjs && )?pnpm exec sdkwork-app dev --deployment-profile standalone$/u,
  );
  assert.match(
    packageJson.scripts['dev:cloud'],
    /^(?:node scripts\/lib\/ensure-cloud-router-node-deps\.mjs && )?pnpm exec sdkwork-app dev --deployment-profile cloud$/u,
  );
  // PNPM_SCRIPT_SPEC.md section 3.1 (governed exception): `prod` starts the
  // local adaptive development surface against the deployed production
  // platform gateway. It is a development-surface command, never a deployment
  // command: the lifecycle environment is pinned explicitly and the profile
  // stays cloud.
  assert.equal(
    packageJson.scripts.prod,
    'node scripts/lib/ensure-cloud-router-node-deps.mjs && node scripts/cloud-router-prod.mjs --deployment-profile cloud --environment production',
  );
  // APP_RUNTIME_TOPOLOGY_SPEC.md section 8.2: `sdkwork-app dev` consults
  // `_sdkwork:dev:<deploymentProfile>` in the repository root first and returns
  // when it finds one, so a surviving private root dev hook would silently
  // replace the framework's generic development and the adaptive ingress would
  // never start. They are retired rather than aliased.
  assert.equal(packageJson.scripts['_sdkwork:dev:standalone'], undefined);
  assert.equal(packageJson.scripts['_sdkwork:dev:cloud'], undefined);
  assert.equal(packageJson.scripts['dev:browser'], 'pnpm dev:browser:postgres:standalone');
  assert.match(packageJson.scripts['dev:browser:postgres:standalone'], /sdkwork-app dev/u);
  assert.match(packageJson.scripts['dev:browser:postgres:standalone'], /--deployment-profile standalone/u);
  assert.match(packageJson.scripts['dev:browser:postgres:standalone'], /--runtime-target browser/u);
  assert.match(packageJson.scripts['dev:browser:cloud'], /--deployment-profile cloud/u);
  assert.equal(packageJson.scripts['dev:desktop'], 'pnpm dev:desktop:postgres:standalone');
  assert.match(packageJson.scripts['dev:desktop:postgres:standalone'], /--runtime-target desktop/u);
  assert.match(packageJson.scripts['topology:validate'], /sdkwork-topology\.mjs validate/);
  assert.match(packageJson.scripts['gateway:matrix'], /sdkwork-topology\.mjs print-matrix/);
  // The legacy applicationDev indirection is retired with the old runner.
  assert.equal(spec.scripts.applicationDev, undefined);
  // The adaptive delivery owns renderer invocation now, so a component that
  // still named a private package script would contradict it.
  assert.equal(spec.components.portalRenderer, undefined);
  assert.equal(spec.scripts.pnpm.dev.deploymentProfile, 'standalone');
});

test('application topology declares no platform host config bundle', async () => {
  const spec = await readJson('specs/topology.spec.json');
  assert.equal(spec.components.platformGateway, undefined);
  assert.deepEqual(spec.packaging.targets, []);
});

test('v5 topology adapter resolves two-segment development profiles', async () => {
  const {
    resolveDevProfileId,
    runtime,
  } = await import('./lib/cloud-router-topology.mjs');

  assert.equal('serviceLayoutValues' in runtime, false);
  assert.equal(resolveDevProfileId('standalone'), 'standalone.development');
  assert.equal(resolveDevProfileId('cloud'), 'cloud.development');
  assert.throws(
    () => resolveDevProfileId('private'),
    /deploymentProfile must be one of: standalone, cloud/u,
  );
});

test('start-workspace loads topology profile env from adapter', async () => {
  const workspaceScript = await read('scripts/dev/start-workspace.mjs');
  assert.match(workspaceScript, /loadTopologyProfileForWorkspace/);
  assert.match(workspaceScript, /IAM_APPLICATION_BOOTSTRAP_ENV/);
  assert.match(workspaceScript, /applyTopologyProfileToWorkspaceSettings/);
  assert.match(workspaceScript, /waitForWorkspaceHealthSurfaces/);
  assert.match(workspaceScript, /bridgeTopologyBindEnvToLegacyRustEnv/);
  assert.match(workspaceScript, /--deployment-profile/);
  assert.match(workspaceScript, /--service-layout is retired/);
  assert.match(workspaceScript, /--topology is retired/);
});

test('workspace topology reads only the application-scoped deployment profile key', async () => {
  const { applyTopologyProfileToWorkspaceSettings } = await import('./lib/cloud-router-topology.mjs');
  const settings = applyTopologyProfileToWorkspaceSettings({}, {
    SDKWORK_CLOUDROUTER_ROUTER_DEPLOYMENT_PROFILE: 'cloud',
    SDKWORK_CLOUDROUTER_DEPLOYMENT_PROFILE: 'standalone',
  });
  assert.equal(settings.deploymentProfile, 'cloud');

  const retiredOnlySettings = applyTopologyProfileToWorkspaceSettings({}, {
    SDKWORK_CLOUDROUTER_DEPLOYMENT_PROFILE: 'standalone',
  });
  assert.equal(retiredOnlySettings.deploymentProfile, undefined);
});

test('cloud client development resolves the remote platform gateway origin', async () => {
  const { applyTopologyProfileToWorkspaceSettings } = await import('./lib/cloud-router-topology.mjs');

  const cloudSettings = applyTopologyProfileToWorkspaceSettings({
    runtimeMode: 'client',
    remoteApiIngressOrigin: 'http://127.0.0.1:3902',
  }, {
    SDKWORK_CLOUDROUTER_ROUTER_DEPLOYMENT_PROFILE: 'cloud',
    SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL: 'https://api-dev.sdkwork.com',
  });
  assert.equal(cloudSettings.remoteApiIngressOrigin, 'https://api-dev.sdkwork.com');

  const explicitSettings = applyTopologyProfileToWorkspaceSettings({
    runtimeMode: 'client',
    remoteApiIngressOrigin: 'https://gateway.example.com',
    remoteApiIngressOriginExplicit: true,
  }, {
    SDKWORK_CLOUDROUTER_ROUTER_DEPLOYMENT_PROFILE: 'cloud',
    SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL: 'https://api-dev.sdkwork.com',
  });
  assert.equal(explicitSettings.remoteApiIngressOrigin, 'https://gateway.example.com');

  const standaloneSettings = applyTopologyProfileToWorkspaceSettings({
    runtimeMode: 'client',
    remoteApiIngressOrigin: 'http://127.0.0.1:3902',
  }, {
    SDKWORK_CLOUDROUTER_ROUTER_DEPLOYMENT_PROFILE: 'standalone',
  });
  assert.equal(standaloneSettings.remoteApiIngressOrigin, 'http://127.0.0.1:3902');

  assert.throws(
    () => applyTopologyProfileToWorkspaceSettings({
      runtimeMode: 'client',
      remoteApiIngressOrigin: 'http://127.0.0.1:3902',
    }, {
      SDKWORK_CLOUDROUTER_ROUTER_DEPLOYMENT_PROFILE: 'cloud',
    }),
    /dev:cloud must not fall back to loopback API defaults/u,
  );
});

test('workspace health gate resolves URLs from topology runtime mode', async () => {
  const {
    loopbackHealthUrlFromBind,
    resolveWorkspaceHealthCheckUrls,
    waitForWorkspaceHealthSurfaces,
  } = await import('./lib/cloud-router-topology.mjs');

  assert.equal(loopbackHealthUrlFromBind('0.0.0.0:3900'), 'http://127.0.0.1:3900/healthz');
  assert.deepEqual(resolveWorkspaceHealthCheckUrls({
    runtimeMode: 'all-in-one',
    serverBind: '0.0.0.0:3900',
  }), ['http://127.0.0.1:3900/healthz']);
  assert.deepEqual(resolveWorkspaceHealthCheckUrls({
    runtimeMode: 'client',
    sdkworkApiGatewayBind: '127.0.0.1:3902',
  }), ['http://127.0.0.1:3902/healthz']);

  const calls = [];
  await waitForWorkspaceHealthSurfaces({
    runtimeMode: 'all-in-one',
    serverBind: '0.0.0.0:3900',
  }, {
    waitFn: async (url) => {
      calls.push(url);
      return true;
    },
    sleep: async () => {},
  });
  assert.deepEqual(calls, ['http://127.0.0.1:3900/healthz']);
});

test('bridgeTopologyBindEnvToLegacyRustEnv maps topology binds to Rust service env keys', async () => {
  const { bridgeTopologyBindEnvToLegacyRustEnv } = await import('./lib/cloud-router-topology.mjs');
  const bridged = bridgeTopologyBindEnvToLegacyRustEnv({
    SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_INGRESS_BIND: '0.0.0.0:3900',
    SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_OPEN_HTTP_BIND: '127.0.0.1:18080',
    SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_BACKEND_HTTP_BIND: '127.0.0.1:18081',
    SDKWORK_CLOUDROUTER_ROUTER_INTERNAL_APP_API_BIND: '127.0.0.1:18082',
  });
  assert.equal(bridged.SDKWORK_CLOUDROUTER_SERVER_BIND, '0.0.0.0:3900');
  assert.equal(bridged.SDKWORK_CLOUDROUTER_GATEWAY_BIND, '127.0.0.1:18080');
  assert.equal(bridged.SDKWORK_CLOUDROUTER_ADMIN_API_BIND, '127.0.0.1:18081');
  assert.equal(bridged.SDKWORK_CLOUDROUTER_APP_API_BIND, '127.0.0.1:18082');
  // The retired portal renderer bind is no longer bridged: no Rust surface
  // consumes SDKWORK_CLOUDROUTER_PORTAL_BIND.
  assert.equal(bridged.SDKWORK_CLOUDROUTER_PORTAL_BIND, undefined);
});

test('cloud-router dev dry-run omits cloud-only surfaces from standalone env', async () => {
  const { loadTopologyProfileForWorkspace, resolveSurfaceHttpUrl, REPO_ROOT } = await import('./lib/cloud-router-topology.mjs');
  const { env } = loadTopologyProfileForWorkspace();
  assert.equal(resolveSurfaceHttpUrl(env, 'application.public-ingress'), 'http://127.0.0.1:3905');
  assert.equal(resolveSurfaceHttpUrl(env, 'platform.api-gateway'), undefined);
  assert.equal(env.SDKWORK_APP_ROOT, REPO_ROOT);
  assert.equal(env.SDKWORK_CLOUDROUTER_ROUTER_APP_ROOT, REPO_ROOT);
  assert.equal(env.SDKWORK_IAM_APP_ROOT, path.resolve(REPO_ROOT, '..', 'sdkwork-iam'));
});

test('portal vite config uses topology client env for dev proxy fallbacks', async () => {
  const viteConfig = await read('apps/sdkwork-cloudrouter-pc/vite.config.ts');
  assert.match(viteConfig, /VITE_SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_HTTP_URL/);
  assert.match(viteConfig, /VITE_SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_BACKEND_HTTP_URL/);
  assert.match(viteConfig, /VITE_SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_OPEN_HTTP_URL/);
  assert.match(viteConfig, /VITE_SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL/);
  assert.doesNotMatch(viteConfig, /PORTAL_DEV_PROXY_GATEWAY_TARGET:\s*'http:\/\/127\.0\.0\.1:3902'/);
});

test('cloud-router topology adapter bridges legacy portal env keys', async () => {
  const { bridgeLegacyWorkspaceEnv } = await import('./lib/cloud-router-topology.mjs');
  const profileEnv = {
    SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_HTTP_URL: 'http://127.0.0.1:3900',
    SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_BACKEND_HTTP_URL: 'http://127.0.0.1:3900',
    SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_OPEN_HTTP_URL: 'http://127.0.0.1:3900',
    SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL: 'http://127.0.0.1:3902',
  };
  const allInOne = bridgeLegacyWorkspaceEnv(profileEnv, { runtimeMode: 'all-in-one' });
  assert.equal(allInOne.VITE_CLOUDROUTER_APP_API_BASE_URL, undefined);
  assert.equal(allInOne.PORTAL_PUBLIC_APP_API_BASE_URL, '/app/v3/api');

  const client = bridgeLegacyWorkspaceEnv(profileEnv, { runtimeMode: 'client' });
  assert.equal(client.VITE_CLOUDROUTER_APP_API_BASE_URL, 'http://127.0.0.1:3902/app/v3/api');
  assert.equal(client.VITE_CLOUDROUTER_BACKEND_API_BASE_URL, 'http://127.0.0.1:3902/backend/v3/api');
  assert.equal(client.VITE_CLOUDROUTER_OPEN_API_BASE_URL, 'http://127.0.0.1:3902/v1');
  assert.equal(client.VITE_SDKWORK_IAM_APP_API_BASE_URL, 'http://127.0.0.1:3902');

  const clientWithoutPlatform = bridgeLegacyWorkspaceEnv({
    SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_BACKEND_HTTP_URL: 'http://127.0.0.1:18081',
    SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_OPEN_HTTP_URL: 'http://127.0.0.1:18080',
  }, { runtimeMode: 'client' });
  assert.equal(clientWithoutPlatform.VITE_CLOUDROUTER_BACKEND_API_BASE_URL, undefined);
  assert.equal(clientWithoutPlatform.VITE_CLOUDROUTER_OPEN_API_BASE_URL, undefined);
  assert.equal(
    Object.values(clientWithoutPlatform).some((value) => String(value).includes('undefined')),
    false,
  );
});

test('profile env files do not use retired topology vocabulary', async () => {
  const spec = await readJson('specs/topology.spec.json');
  const retiredEnvKeys = spec.retired?.envKeys ?? [];
  for (const profileId of Object.keys(spec.profileFiles)) {
    const profileEnv = await read(spec.profileFiles[profileId]);
    for (const retiredKey of retiredEnvKeys) {
      assert.doesNotMatch(
        profileEnv,
        new RegExp(`^${retiredKey}=`, 'm'),
        `${profileId} must not declare retired env key ${retiredKey}`,
      );
    }
    assert.doesNotMatch(profileEnv, /^SDKWORK_CLOUDROUTER_ROUTER_TOPOLOGY=/m);
    assert.match(profileEnv, /SDKWORK_CLOUDROUTER_ROUTER_DEPLOYMENT_PROFILE=/);
    assert.match(profileEnv, /SDKWORK_CLOUDROUTER_ROUTER_PROFILE_ID=/);
  }
});

test('parseWorkspaceArgs rejects retired topology CLI flags', async () => {
  const { parseWorkspaceArgs } = await import('./dev/start-workspace.mjs');
  assert.throws(
    () => parseWorkspaceArgs(['--topology', 'standalone']),
    /--topology is retired/u,
  );
  assert.throws(
    () => parseWorkspaceArgs(['--internal-distributed']),
    /--internal-distributed is retired/u,
  );
  assert.throws(
    () => parseWorkspaceArgs(['--all-in-one']),
    /--all-in-one is retired/u,
  );
  assert.throws(
    () => parseWorkspaceArgs(['--service-layout', 'split-services']),
    /--service-layout is retired/u,
  );
});

test('agent.workflow.json contains no application-owned platform host package target', async () => {
  const spec = await readJson('specs/topology.spec.json');
  const workflow = await readJson('agent.workflow.json');
  assert.deepEqual(spec.packaging.targets, []);
  assert.equal(workflow.targets.some((target) => target.variant === 'config-bundle'), false);
  assert.equal(workflow.lifecycle.package.some((step) => /cloud gateway/u.test(step.name)), false);
  assert.equal(workflow.lifecycle.validate.some((step) => /cloud gateway/u.test(step.name)), false);
});

test('the legacy cloud-router dev runner is retired from every browser and plan entrypoint', async () => {
  const packageJson = await readJson('package.json');
  const spec = await readJson('specs/topology.spec.json');
  // PNPM_SCRIPT_SPEC.md section 3: `sdkwork-app dev` is the only development
  // orchestration path for browser/server/cloud. The retired runner survives
  // solely as the carrier of the client-local `dev:desktop:sqlite` variant.
  for (const [name, script] of Object.entries(packageJson.scripts)) {
    if (name === 'dev:desktop:sqlite') continue;
    assert.doesNotMatch(String(script), /cloud-router-dev/u, `script ${name} still references the retired runner`);
  }
  assert.equal(spec.internalUpstreams, undefined);
  // The retired portal renderer bind must not be reintroduced in any profile.
  const retiredEnvKeys = spec.retired?.envKeys ?? [];
  assert.ok(retiredEnvKeys.includes('SDKWORK_CLOUDROUTER_ROUTER_INTERNAL_PORTAL_RENDERER_BIND'));
});

test('CI verification plan includes commercial contract guardians and portal typecheck', async () => {
  const module = await import('./verify-cloud-router-application.mjs');
  const plan = module.buildVerificationPlan({ ci: true }, {});
  const labels = plan.map((step) => step.label);

  assert.ok(labels.includes('frontend contract guard'));
  assert.ok(labels.includes('openapi precision audit'));
  assert.ok(labels.includes('portal frontend typecheck'));
});

test('verification plan runs topology checks before tooling contract tests', async () => {
  const module = await import('./verify-cloud-router-application.mjs');
  const plan = module.buildVerificationPlan({ fast: true }, {});
  const labels = plan.map((step) => step.label);
  const topologyValidateIndex = labels.indexOf('topology spec validate');
  const topologyContractIndex = labels.indexOf('topology contract tests');
  const toolingIndex = labels.indexOf('tooling contract tests');

  assert.ok(topologyValidateIndex >= 0);
  assert.ok(topologyContractIndex >= 0);
  assert.ok(toolingIndex >= 0);
  assert.ok(topologyValidateIndex < toolingIndex);
  assert.ok(topologyContractIndex < toolingIndex);
});

test('cloud-router embedded IAM bootstrap standard stays aligned with sdkwork-iam framework', async () => {
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const path = await import('node:path');
  const scriptPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    'dev',
    'sdkwork-cloudrouter-iam-application-bootstrap-standard.test.mjs',
  );
  const result = spawnSync(process.execPath, [scriptPath], {
    cwd: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
