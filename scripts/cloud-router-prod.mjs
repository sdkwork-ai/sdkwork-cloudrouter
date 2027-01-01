#!/usr/bin/env node
/**
 * `pnpm prod` — local development surface against the deployed production
 * environment (PNPM_SCRIPT_SPEC.md section 3.1).
 *
 * Without `--oem-domain` the command keeps the existing `sdkwork-app dev`
 * delegation. With `--oem-domain <domain>` (or `SDKWORK_OEM_DOMAIN`) it aligns
 * with the OEM online-dev lane: the selected OEM binding is resolved through
 * the canonical `oem-binding` resolver, the domain-named OEM surface env is
 * verified against its manifest, and the local adaptive web ingress / Vite
 * renderers receive that brand's API origin and per-surface public application
 * tokens. Nothing is built, packaged, or deployed, and committed carriers are
 * never rewritten.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import {
  canonicalRepositoryRoot,
  createTopologyRuntime,
  loadTopologySpec,
  removeRuntimeStateFile,
  resolveRepositoryRuntimeStateDirectory,
  startAdaptiveWebDelivery,
  writePrivateJsonAtomically,
} from '@sdkwork/app-topology';

import {
  assertApplicationAccessToken,
  isApplicationAccessTokenPendingAppId,
} from '../../sdkwork-specs/tools/app-access-token.mjs';
import {
  oemBindingEnvironmentValues,
  readMaterialization,
  readTopologySpec,
  resolveSelectedOem,
} from '../../sdkwork-specs/tools/oem-binding.mjs';
import { assertOemSurfaceConfigFile } from '../../sdkwork-specs/tools/oem-surface-config.mjs';

import { loadEnvFile } from './lib/merge-env-file.mjs';
import {
  OEM_DEV_BROWSER_API_ORIGIN_ENV,
  OEM_DEV_DOMAIN_ENV,
  OEM_DEV_PROFILE_ID_ENV,
  OEM_DEV_SURFACE_CONFIG_DIR_ENV,
} from './lib/oem-dev-surface-env.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROFILE_ID = 'cloud.production';
const DEPLOYMENT_PROFILE = 'cloud';
const ENVIRONMENT = 'production';
const PC_SURFACE_ID = 'sdkwork-cloudrouter-pc';
const H5_SURFACE_ID = 'sdkwork-cloudrouter-h5';
const OEM_BROWSER_SURFACES = Object.freeze([PC_SURFACE_ID, H5_SURFACE_ID]);
const BROWSER_DEV_PROXY_ENV_KEYS = Object.freeze([
  'SDKWORK_CLOUDROUTER_BROWSER_DEV_PROXY_OPEN_API_ORIGIN',
  'SDKWORK_CLOUDROUTER_BROWSER_DEV_PROXY_BACKEND_API_ORIGIN',
  'SDKWORK_CLOUDROUTER_BROWSER_DEV_PROXY_APP_API_ORIGIN',
]);
const SESSION_HEARTBEAT_MS = 2000;
const SDKWORK_APP_SCRIPT = path.join(
  ROOT,
  'node_modules',
  '@sdkwork',
  'app-topology',
  'scripts',
  'sdkwork-app.mjs',
);

function fail(message) {
  console.error(`error: ${message}`);
  return 1;
}

function trimmed(value) {
  return String(value ?? '').trim();
}

function relativeToRoot(filePath) {
  return path.relative(ROOT, filePath).replaceAll('\\', '/');
}

/**
 * Parse the `prod` invocation. The profile pin (`--deployment-profile cloud
 * --environment production`) is validated here and forwarded so both the OEM
 * lane and the default `sdkwork-app dev` lane select the same profile.
 *
 * @param {string[]} argv
 * @param {NodeJS.ProcessEnv} [env]
 */
export function parseCloudRouterProdArgs(argv, env = process.env) {
  const settings = {
    oemDomain: '',
    dryRun: false,
    deploymentProfile: '',
    environment: '',
    forwarded: [],
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--') continue;
    if (arg === '--oem-domain') {
      const value = trimmed(argv[index + 1]);
      if (!value) throw new Error('--oem-domain requires a value');
      settings.oemDomain = value;
      index += 1;
      continue;
    }
    if (arg.startsWith('--oem-domain=')) {
      const value = trimmed(arg.slice('--oem-domain='.length));
      if (!value) throw new Error('--oem-domain requires a value');
      settings.oemDomain = value;
      continue;
    }
    if (arg === '--dry-run') {
      settings.dryRun = true;
      settings.forwarded.push(arg);
      continue;
    }
    if (arg === '--deployment-profile') {
      settings.deploymentProfile = trimmed(argv[index + 1]);
      settings.forwarded.push(arg, argv[index + 1]);
      index += 1;
      continue;
    }
    if (arg.startsWith('--deployment-profile=')) {
      settings.deploymentProfile = trimmed(arg.slice('--deployment-profile='.length));
      settings.forwarded.push(arg);
      continue;
    }
    if (arg === '--environment') {
      settings.environment = trimmed(argv[index + 1]);
      settings.forwarded.push(arg, argv[index + 1]);
      index += 1;
      continue;
    }
    if (arg.startsWith('--environment=')) {
      settings.environment = trimmed(arg.slice('--environment='.length));
      settings.forwarded.push(arg);
      continue;
    }
    settings.forwarded.push(arg);
  }
  if (!settings.oemDomain) {
    settings.oemDomain = trimmed(env?.[OEM_DEV_DOMAIN_ENV]);
  }
  if (settings.deploymentProfile && settings.deploymentProfile !== DEPLOYMENT_PROFILE) {
    throw new Error(`prod must select deployment profile cloud, received ${settings.deploymentProfile}`);
  }
  if (settings.environment && settings.environment !== ENVIRONMENT) {
    throw new Error(`prod must select environment production, received ${settings.environment}`);
  }
  // `prod` is defined as the cloud.production development surface. Pin the
  // profile even when the launcher is invoked directly without the package
  // script's flags, so it can never inherit the sdkwork-app dev default
  // (`standalone.development`).
  if (!settings.deploymentProfile) {
    settings.deploymentProfile = DEPLOYMENT_PROFILE;
    settings.forwarded.unshift('--deployment-profile', DEPLOYMENT_PROFILE);
  }
  if (!settings.environment) {
    settings.environment = ENVIRONMENT;
    settings.forwarded.push('--environment', ENVIRONMENT);
  }
  return settings;
}

function assertDeploymentOrigin(value, label) {
  const raw = trimmed(value);
  if (!raw) {
    throw new Error(`${label} is required for OEM online dev.`);
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`${label} must be an absolute HTTPS origin: ${raw}`);
  }
  const authority = raw.slice(raw.indexOf('//') + 2).split(/[/?#]/u, 1)[0];
  if (
    parsed.protocol !== 'https:'
    || !/^https:\/\//iu.test(raw)
    || parsed.username !== ''
    || parsed.password !== ''
    || parsed.pathname !== '/'
    || parsed.search !== ''
    || parsed.hash !== ''
    || /:\d+$/u.test(authority)
    || parsed.hostname === 'localhost'
    || parsed.hostname === '127.0.0.1'
    || parsed.hostname === '[::1]'
  ) {
    throw new Error(`${label} must be a domain-only HTTPS origin: ${raw}`);
  }
  return parsed.origin;
}

function expectedSurfaceEnv({ selectedOem, domain, environmentBinding, edge, applicationOrigin, surfaceId, appId }) {
  const expected = {
    VITE_SDKWORK_OEM: selectedOem.key,
    VITE_SDKWORK_PRIMARY_DOMAIN: domain,
    VITE_SDKWORK_PROFILE_ID: PROFILE_ID,
    VITE_SDKWORK_DEPLOYMENT_PROFILE: DEPLOYMENT_PROFILE,
    VITE_SDKWORK_ENVIRONMENT: ENVIRONMENT,
    VITE_SDKWORK_CLOUDROUTER_ROUTER_PLATFORM_API_GATEWAY_HTTP_URL: edge,
    VITE_SDKWORK_CLOUDROUTER_ROUTER_APPLICATION_PUBLIC_HTTP_URL: applicationOrigin,
  };
  if (surfaceId === PC_SURFACE_ID) {
    expected.VITE_SDKWORK_DEPLOY_APPLICATION_ID = appId;
  }
  return expected;
}

function validateSurfaceEnv({
  values,
  selectedOem,
  domain,
  environmentBinding,
  edge,
  applicationOrigin,
  surfaceId,
  appId,
  filePath,
}) {
  for (const [key, value] of Object.entries(expectedSurfaceEnv({
    selectedOem,
    domain,
    environmentBinding,
    edge,
    applicationOrigin,
    surfaceId,
    appId,
  }))) {
    if (values[key] !== value) {
      throw new Error(
        `OEM online-dev surface config ${relativeToRoot(filePath)} declares `
        + `${key}=${values[key] ?? '<missing>'}, expected ${value}.`,
      );
    }
  }
  const token = trimmed(values.SDKWORK_ACCESS_TOKEN);
  if (!token) {
    throw new Error(`OEM online-dev surface config ${relativeToRoot(filePath)} is missing SDKWORK_ACCESS_TOKEN.`);
  }
  const organizationId = trimmed(environmentBinding.organizationId ?? '0') || '0';
  assertApplicationAccessToken(token, {
    appId,
    tenantId: trimmed(environmentBinding.tenantId),
    organizationId,
    environment: ENVIRONMENT,
    deploymentProfile: DEPLOYMENT_PROFILE,
    runtimeTarget: 'browser',
    loginScope: organizationId === '0' ? 'TENANT' : 'ORGANIZATION',
    ownershipScope: trimmed(selectedOem.binding.tokens?.ownershipScope) || 'TENANT',
  });
  return token;
}

/**
 * Resolve and verify the selected OEM's `cloud.production` browser surfaces
 * and build the effective topology + browser env. Pure with respect to files
 * and network (reads the verified carriers only).
 */
export function resolveOemOnlineDevContext({ rootDir = ROOT, domain, env = process.env } = {}) {
  const requestedDomain = trimmed(domain);
  if (!requestedDomain) {
    throw new Error('OEM online dev requires --oem-domain <domain> or SDKWORK_OEM_DOMAIN.');
  }
  const selectedOem = resolveSelectedOem({ rootDir, domain: requestedDomain, env: {} });
  if (!selectedOem) {
    throw new Error(`OEM domain ${requestedDomain} does not resolve to a declared binding.`);
  }
  if (selectedOem.binding.release?.enabled === false) {
    throw new Error(
      `OEM binding ${selectedOem.key} is staged (release.enabled=false); `
      + 'complete registration before starting an online dev session.',
    );
  }
  const domainName = trimmed(selectedOem.binding.brand?.primaryDomain);
  const environmentBinding = selectedOem.binding.environments?.[ENVIRONMENT];
  if (!environmentBinding) {
    throw new Error(`OEM binding ${selectedOem.key} declares no ${ENVIRONMENT} environment.`);
  }
  const edge = assertDeploymentOrigin(
    environmentBinding.apiBaseUrl,
    `OEM ${selectedOem.key} ${ENVIRONMENT}.apiBaseUrl`,
  );
  const applicationOrigin = assertDeploymentOrigin(
    environmentBinding.applicationBaseUrl,
    `OEM ${selectedOem.key} ${ENVIRONMENT}.applicationBaseUrl`,
  );

  const specPath = path.join(rootDir, 'specs', 'topology.spec.json');
  const runtime = createTopologyRuntime(loadTopologySpec(specPath), rootDir, specPath);
  const profileEnv = runtime.loadProfile(PROFILE_ID);
  const oemLayer = oemBindingEnvironmentValues(selectedOem.binding, PROFILE_ID, {
    topologySpec: readTopologySpec(rootDir),
    materialization: readMaterialization(rootDir),
  });

  const surfaceEnvs = {};
  const surfaceFiles = {};
  for (const surfaceId of OEM_BROWSER_SURFACES) {
    const appId = trimmed(selectedOem.binding.surfaces?.[surfaceId]?.deployApplicationId);
    if (!appId || isApplicationAccessTokenPendingAppId(appId)) {
      throw new Error(`OEM binding ${selectedOem.key} has no provisioned deploy application anchor for ${surfaceId}.`);
    }
    const verified = assertOemSurfaceConfigFile({
      rootDir,
      domain: domainName,
      surfaceId,
      profileId: PROFILE_ID,
      format: 'vite',
    });
    const values = loadEnvFile(verified.filePath);
    validateSurfaceEnv({
      values,
      selectedOem,
      domain: domainName,
      environmentBinding,
      edge,
      applicationOrigin,
      surfaceId,
      appId,
      filePath: verified.filePath,
    });
    surfaceEnvs[surfaceId] = values;
    surfaceFiles[surfaceId] = verified.filePath;
  }

  const pcSurfaceEnv = surfaceEnvs[PC_SURFACE_ID];
  const effectiveEnv = {
    ...env,
    ...profileEnv,
    ...oemLayer,
    ...pcSurfaceEnv,
  };
  for (const key of BROWSER_DEV_PROXY_ENV_KEYS) {
    effectiveEnv[key] = edge;
  }
  // A browser renderer reads its own surface carrier through this marker; the
  // shared process env only needs the domain + profile + config directory.
  effectiveEnv[OEM_DEV_SURFACE_CONFIG_DIR_ENV] = path.dirname(surfaceFiles[PC_SURFACE_ID]);
  effectiveEnv[OEM_DEV_PROFILE_ID_ENV] = PROFILE_ID;
  effectiveEnv[OEM_DEV_DOMAIN_ENV] = domainName;
  // OEM online dev uses the selected edge directly from the browser (cloud
  // style, aligned with sdkwork-enterprise-admin). The adaptive ingress stays
  // as the local entry that selects PC vs H5 by device class; API traffic goes
  // straight to the OEM production gateway.
  effectiveEnv[OEM_DEV_BROWSER_API_ORIGIN_ENV] = edge;

  const plan = runtime.resolvePlan(PROFILE_ID, 'browser', undefined, { profileEnv: effectiveEnv });
  const delivery = (plan.browserDeliveries ?? []).find(
    (candidate) => candidate.deliveryMode === 'dev-server-proxy'
      && Array.isArray(candidate.renderers)
      && candidate.renderers.length > 0,
  );
  if (!delivery) {
    throw new Error(`${PROFILE_ID} declares no adaptive browser development delivery.`);
  }
  if (delivery.apiTargetOrigin !== edge) {
    throw new Error(
      `${PROFILE_ID} browser delivery targets ${delivery.apiTargetOrigin}, `
      + `expected the selected OEM edge ${edge}.`,
    );
  }

  return {
    rootDir,
    selectedOem,
    key: selectedOem.key,
    domain: domainName,
    profileId: PROFILE_ID,
    environmentBinding,
    edge,
    applicationOrigin,
    runtime,
    plan,
    delivery,
    profileEnv,
    oemLayer,
    surfaceEnvs,
    surfaceFiles,
    effectiveEnv,
  };
}

async function assertRemoteHealth(edge) {
  const healthUrl = `${edge}/healthz`;
  let response;
  try {
    response = await fetch(healthUrl, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new Error(
      `production API is unreachable at ${healthUrl}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (!response.ok) {
    throw new Error(`production API health check failed at ${healthUrl} with HTTP ${response.status}.`);
  }
}

function formatOemPlan(context) {
  const renderers = context.delivery.renderers
    .map((renderer) => `${renderer.architecture}@127.0.0.1:${renderer.port} (${renderer.applicationRoot})`)
    .join(', ');
  return [
    'OEM online dev plan (dry run; no process, mutation, or network access)',
    `  OEM: ${context.key} (${context.domain})`,
    `  profile: ${context.profileId}`,
    `  edge: ${context.edge} (browser API base: direct cross-origin)`,
    `  application origin: ${context.applicationOrigin}`,
    `  surface config (verified): ${relativeToRoot(context.surfaceFiles[PC_SURFACE_ID])}`,
    `  surface config (verified): ${relativeToRoot(context.surfaceFiles[H5_SURFACE_ID])}`,
    `  entry: ${context.delivery.browserVisibleOrigin}`,
    `  renderers: ${renderers}`,
  ].join('\n');
}

/**
 * OEM mode is the verified adaptive PC/H5 direct-edge session. Selecting one
 * renderer, repointing the binding edge, or switching to fan-out would change
 * that contract, so those generic-plan flags are rejected before verification.
 */
export function assertOemOnlineDevArgsCompatible(settings) {
  const allowedFlags = new Set(['--deployment-profile', '--environment', '--dry-run']);
  const disallowed = (settings.forwarded ?? [])
    .filter((token) => String(token).startsWith('--'))
    .filter((token) => !allowedFlags.has(token.split('=', 1)[0]));
  if (disallowed.length > 0) {
    throw new Error(
      'OEM online dev starts the verified adaptive PC/H5 pair directly against the binding edge; '
      + `do not combine --oem-domain with ${disallowed.join(', ')}.`,
    );
  }
}

function sessionPath() {
  return path.join(
    resolveRepositoryRuntimeStateDirectory({ repoRoot: ROOT, owner: 'sdkwork-app' }),
    'development-session.json',
  );
}

function probeLoopbackPort(host, port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.listen({ host, port, exclusive: true }, () => {
      server.close(() => resolve(true));
    });
  });
}

async function assertAdaptiveDeliveryBindingsAvailable(delivery) {
  const targets = [];
  const ingressUrl = new URL(delivery.browserVisibleOrigin);
  targets.push({
    label: 'adaptive web ingress',
    host: ingressUrl.hostname,
    port: Number.parseInt(ingressUrl.port, 10),
  });
  for (const renderer of delivery.renderers) {
    targets.push({
      label: `${renderer.architecture} renderer`,
      host: renderer.host,
      port: renderer.port,
    });
  }
  for (const target of targets) {
    if (!Number.isInteger(target.port) || target.port <= 0) continue;
    if (!(await probeLoopbackPort(target.host, target.port))) {
      throw new Error(
        `OEM online dev cannot start: ${target.label} port ${target.host}:${target.port} is already in use. `
        + 'Stop the conflicting local process (for example `pnpm stop`) and retry so PC/mobile device '
        + 'selection never silently falls back to the other renderer.',
      );
    }
  }
}

async function startOemOnlineDev(context) {
  const { runtime, plan, delivery, effectiveEnv, selectedOem, domain } = context;
  await assertAdaptiveDeliveryBindingsAvailable(delivery);
  const report = {
    stdout: (message) => process.stdout.write(`[cloudrouter-prod] ${message}\n`),
    stderr: (message) => process.stderr.write(`[cloudrouter-prod] ${message}\n`),
  };
  let handle;
  try {
    handle = await startAdaptiveWebDelivery({
      runtime,
      plan,
      delivery,
      env: effectiveEnv,
      report,
    });
  } catch (error) {
    for (const renderer of handle?.renderers?.values?.() ?? []) {
      if (renderer.child?.pid && renderer.child.exitCode === null) {
        renderer.child.kill('SIGTERM');
      }
    }
    throw error;
  }
  const unavailable = delivery.renderers
    .filter((renderer) => {
      const started = [...handle.renderers.values()]
        .find((candidate) => candidate.architecture === renderer.architecture);
      return !started?.ready;
    })
    .map((renderer) => `${renderer.architecture} (${renderer.applicationRoot})`);
  if (unavailable.length > 0) {
    handle.close();
    throw new Error(
      `OEM online dev renderer(s) did not become ready: ${unavailable.join(', ')}. `
      + 'Refusing to serve a PC request from the mobile renderer or the reverse.',
    );
  }

  const sessionFile = sessionPath();
  const startedAt = new Date().toISOString();
  const childPids = [...handle.renderers.values()]
    .map((renderer) => renderer.child?.pid)
    .filter((pid) => Number.isSafeInteger(pid) && pid > 0);
  const writeSession = () => {
    writePrivateJsonAtomically(sessionFile, {
      schemaVersion: 1,
      repoRoot: canonicalRepositoryRoot(ROOT),
      supervisorPid: process.pid,
      profileId: PROFILE_ID,
      runtimeTarget: 'browser',
      ownedBindings: plan.ownedBindings,
      startedAt,
      heartbeatAt: new Date().toISOString(),
      childPids,
      oem: selectedOem.key,
      domain,
    });
  };
  writeSession();
  const heartbeat = setInterval(() => {
    try {
      writeSession();
    } catch (error) {
      report.stderr(`warning: could not refresh the online-dev session heartbeat: ${error instanceof Error ? error.message : String(error)}`);
    }
  }, SESSION_HEARTBEAT_MS);
  heartbeat.unref();

  let stopping = false;
  const cleanup = () => {
    if (stopping) return;
    stopping = true;
    clearInterval(heartbeat);
    try {
      handle.close();
    } catch {
      // The renderer children may already have exited.
    }
    removeRuntimeStateFile(sessionFile);
  };
  const signalExit = new Promise((resolve) => {
    const onSignal = () => {
      cleanup();
      resolve(0);
    };
    process.once('SIGINT', onSignal);
    process.once('SIGTERM', onSignal);
  });
  let resolveRendererExit;
  const rendererExit = new Promise((resolve) => {
    resolveRendererExit = resolve;
  });
  for (const [architecture, renderer] of handle.renderers) {
    const onRendererExit = (code, signal) => {
      if (stopping) return;
      report.stderr(
        `renderer ${architecture} exited unexpectedly (${signal ?? code ?? 'unknown'}); `
        + 'stopping the OEM session instead of silently serving desktop requests from the other renderer.',
      );
      resolveRendererExit(1);
    };
    if (renderer.child.exitCode !== null || renderer.child.signalCode !== null) {
      onRendererExit(renderer.child.exitCode, renderer.child.signalCode);
    } else {
      renderer.child.once('exit', onRendererExit);
    }
  }

  report.stdout(
    `online dev session: ${delivery.id}; profile ${PROFILE_ID} `
    + '(deployment-profile=cloud, environment=production, client-only dev surface); '
    + `edge ${context.edge}; OEM ${selectedOem.key} (${domain})`,
  );
  report.stdout(`entry: ${delivery.browserVisibleOrigin}`);
  report.stdout(
    `verified surface configs: ${relativeToRoot(context.surfaceFiles[PC_SURFACE_ID])}, `
    + `${relativeToRoot(context.surfaceFiles[H5_SURFACE_ID])}`,
  );
  report.stdout(`application origin: ${context.applicationOrigin}`);
  report.stdout(
    `browser API mode: cross-origin direct bases on ${context.edge} (PC/H5 call the OEM edge `
    + 'directly; the deployed production CORS allow-list is not widened)',
  );

  try {
    const exitCode = await Promise.race([signalExit, rendererExit]);
    return exitCode;
  } finally {
    cleanup();
  }
}

function runSdkworkAppDev(settings) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(SDKWORK_APP_SCRIPT)) {
      reject(new Error(
        `sdkwork-app is missing at ${SDKWORK_APP_SCRIPT}; run node scripts/lib/ensure-cloud-router-node-deps.mjs first.`,
      ));
      return;
    }
    const child = spawn(process.execPath, [SDKWORK_APP_SCRIPT, 'dev', ...settings.forwarded], {
      cwd: ROOT,
      stdio: 'inherit',
      env: process.env,
      windowsHide: true,
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (signal) {
        resolve(0);
        return;
      }
      resolve(code ?? 1);
    });
  });
}

export async function runCloudRouterProd(argv = process.argv.slice(2), env = process.env) {
  const settings = parseCloudRouterProdArgs(argv, env);
  if (!settings.oemDomain) {
    return runSdkworkAppDev(settings);
  }
  try {
    assertOemOnlineDevArgsCompatible(settings);
    const context = resolveOemOnlineDevContext({
      rootDir: ROOT,
      domain: settings.oemDomain,
      env,
    });
    if (settings.dryRun) {
      console.log(formatOemPlan(context));
      return 0;
    }
    await assertRemoteHealth(context.edge);
    return await startOemOnlineDev(context);
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  runCloudRouterProd().then((code) => {
    process.exitCode = code;
  }).catch((error) => {
    console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
