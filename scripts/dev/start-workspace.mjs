#!/usr/bin/env node

import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  formatAccessEndpointCatalogLines,
  resolveAccessEndpointReports,
} from '@sdkwork/app-topology/access-endpoints';
import { formatResolvedNetworkAccessLines } from '@sdkwork/app-topology/network-access';
import {
  defaultCloudRouterDevPostgresDatabaseUrl,
  defaultCloudRouterDevPostgresMaxConnections,
  resolveWorkspaceDevDatabaseEnv,
} from './cloud-router-dev-database-env.mjs';
import {
  mergePortalPublicRuntimeEnv,
  omitPortalPublicRuntimeEnv,
  portalPublicRuntimeEnvLineValue,
  resolvePortalPublicRuntimeEnv,
} from '../portal-public-runtime-env.mjs';
import { ensureCloudRouterBrowserDevelopmentEnv } from './cloud-router-application-env.mjs';
import {
  CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS,
  alignStandaloneSameOriginBrowserSdkRuntimeEnv,
} from '../lib/cloud-router-browser-env-contract.mjs';
import {
  CLOUD_ROUTER_EDGE_ENV_KEYS,
  buildRuntimeEdgePrivateEnv,
  resolveEdgeEnvValue,
} from '../lib/cloud-router-edge-env-contract.mjs';
import {
  applyTopologyProfileToWorkspaceSettings,
  bridgeLegacyWorkspaceEnv,
  bridgeTopologyBindEnvToLegacyRustEnv,
  IAM_APPLICATION_BOOTSTRAP_ENV,
  loadTopologyProfileForWorkspace,
  resolveWorkspaceRuntimePlan,
  waitForHttpHealthy,
  waitForWorkspaceHealthSurfaces,
} from '../lib/cloud-router-topology.mjs';
import {
  deriveFoundationEnvFromResolution,
  resolveComposition,
} from '../../../sdkwork-specs/tools/lib/composition-resolver.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repositoryRoot = path.resolve(__dirname, '..', '..');

const DEFAULT_GATEWAY_BIND = '127.0.0.1:18080';
const DEFAULT_ADMIN_API_BIND = '127.0.0.1:18081';
const DEFAULT_APP_API_BIND = '127.0.0.1:18082';
const DEFAULT_SERVER_BIND = '0.0.0.0:3905';
const DEFAULT_PORTAL_BIND = '127.0.0.1:3901';
const DEFAULT_REMOTE_API_INGRESS_ORIGIN = 'http://127.0.0.1:3902';
const DEFAULT_EXTERNAL_SCHEME = 'http';
const DEFAULT_DEV_DATABASE_RELATIVE_PATH = path.join('target', 'dev', 'cloudrouter.sqlite');
const DEFAULT_MODELS_CATALOG_RELATIVE_PATH = path.join('..', 'sdkwork-models');
// Per-machine dev runtime secrets, persisted once under the git-ignored
// `.sdkwork/secrets/` directory. The previous shared constant was published in
// this repository and is now rejected by the server startup guard
// (`security_startup_guard.rs`): a shared, known pepper/session secret would
// let anyone forge sessions against a deployment that copied it. Each purpose
// gets a distinct value; env vars still win over the persisted file.
const DEV_RUNTIME_SECRETS_RELATIVE_PATH = path.join(
  '.sdkwork',
  'secrets',
  'dev-runtime-secrets.json',
);
let cachedDevRuntimeSecrets = null;
function resolveDevRuntimeSecrets() {
  if (cachedDevRuntimeSecrets) {
    return cachedDevRuntimeSecrets;
  }
  const secretsPath = path.join(repositoryRoot, DEV_RUNTIME_SECRETS_RELATIVE_PATH);
  let stored = {};
  if (existsSync(secretsPath)) {
    try {
      stored = JSON.parse(readFileSync(secretsPath, 'utf8'));
    } catch {
      stored = {};
    }
  }
  const generated = {
    apiKeyPepper:
      typeof stored.apiKeyPepper === 'string' && stored.apiKeyPepper.length >= 32
        ? stored.apiKeyPepper
        : randomBytes(48).toString('base64url'),
    trustedSubjectSecret:
      typeof stored.trustedSubjectSecret === 'string' &&
      stored.trustedSubjectSecret.length >= 32
        ? stored.trustedSubjectSecret
        : randomBytes(48).toString('base64url'),
    appSessionSecret:
      typeof stored.appSessionSecret === 'string' &&
      stored.appSessionSecret.length >= 32
        ? stored.appSessionSecret
        : randomBytes(48).toString('base64url'),
  };
  mkdirSync(path.dirname(secretsPath), { recursive: true });
  writeFileSync(secretsPath, `${JSON.stringify(generated, null, 2)}\n`, {
    mode: 0o600,
  });
  cachedDevRuntimeSecrets = generated;
  return generated;
}
// Must stay byte-identical to `ai_routing_seed.rs`
// `DEFAULT_MEDIA_GATEWAY_API_KEY_SECRET`, which seeds the matching
// `iam_gateway_api_key` row in development-like installs.
const DEFAULT_DEV_MEDIA_GATEWAY_API_KEY = 'sk-dev-internal-media-gateway';
// Mirrors sdkwork-rtc/etc/topology/overrides/*.development.env so locally
// configured RTC provider secrets can be sealed and hydrated by the composed
// RTC runtime without a manual env override.
const DEFAULT_DEV_RTC_PROVIDER_CREDENTIAL_MASTER_SECRET =
  'sdkwork-rtc-development-provider-credential-master';
const UPSTREAM_CREDENTIAL_KEY_RING_ENV =
  'SDKWORK_CLOUDROUTER_UPSTREAM_CREDENTIAL_KEY_RING';
const UPSTREAM_CREDENTIAL_KEY_RING_FILE_ENV =
  'SDKWORK_CLOUDROUTER_UPSTREAM_CREDENTIAL_KEY_RING_FILE';
const INTERNAL_GATEWAY_SIGNING_SECRET_ENV =
  'SDKWORK_CLOUDROUTER_INTERNAL_GATEWAY_SIGNING_SECRET';
const INTERNAL_GATEWAY_SIGNING_SECRET_FILE_ENV =
  'SDKWORK_CLOUDROUTER_INTERNAL_GATEWAY_SIGNING_SECRET_FILE';
const DEFAULT_DEV_UPSTREAM_CREDENTIAL_KEY_RING_RELATIVE_PATH = path.join(
  '.sdkwork',
  'secrets',
  'upstream-credential-key-ring.development.json',
);
const DEFAULT_DEV_INTERNAL_GATEWAY_SIGNING_SECRET_RELATIVE_PATH = path.join(
  '.sdkwork',
  'secrets',
  'internal-gateway-signing.development.secret',
);
const EDGE_GATEWAY_PACKAGE = 'sdkwork-api-cloudrouter-standalone-gateway';
const APP_API_GATEWAY_PACKAGE = 'sdkwork-cloudrouter-standalone-gateway';
const DEFAULT_DEV_REDIS_HOST = '127.0.0.1';
const DEFAULT_DEV_REDIS_PORT = '6379';
const DEFAULT_DEV_REDIS_DATABASE = '0';
const GATEWAY_API_PREFIX = '/v1';
const BACKEND_API_PREFIX = '/backend/v3/api';
const APP_API_PREFIX = '/app/v3/api';
const CLIENT_PUBLIC_RUNTIME_DEFAULTS = Object.freeze({
  toolApiEnabled: 'false',
});

function requireValue(argv, index, flag) {
  const value = argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}

function splitBind(bind, flagName) {
  const match = String(bind ?? '').trim().match(/^(.*):(\d+)$/u);
  if (!match) {
    throw new Error(`${flagName} must be a host:port value`);
  }

  const host = match[1];
  const port = Number.parseInt(match[2], 10);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${flagName} must be a host:port value`);
  }

  return { host, port: String(port) };
}

function listenHostFromBindHost(host) {
  if (host === '[::]') {
    return '::';
  }
  return host;
}

function toPortablePath(value) {
  return value.replaceAll(path.sep, '/');
}

function loopbackUrl(bind, pathSuffix) {
  const { host, port } = splitBind(bind, '--bind');
  const loopbackHost = host === '0.0.0.0' || host === '[::]' || host === '::'
    ? '127.0.0.1'
    : host;
  return `http://${loopbackHost}:${port}${pathSuffix}`;
}

export async function waitForPortalReady(settings, {
  waitFn = waitForHttpHealthy,
  timeoutMs = 2000,
  pollMs = 500,
  maxAttempts = 60,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  const portalUrl = loopbackUrl(settings.portalBind, '/');
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (await waitFn(portalUrl, timeoutMs)) {
      return portalUrl;
    }
    await sleep(pollMs);
  }
  throw new Error(`timed out waiting for portal at ${portalUrl}`);
}

function forwardingOrigin(value, flagName) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${flagName} must be an HTTP/HTTPS origin`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${flagName} must be an HTTP/HTTPS origin`);
  }
  if ((parsed.pathname && parsed.pathname !== '/') || parsed.search || parsed.hash) {
    throw new Error(`${flagName} must be an origin without path, query, or hash`);
  }

  return parsed.origin;
}

function forwardingOriginFromBind(bind, flagName) {
  return forwardingOrigin(loopbackUrl(bind, ''), flagName);
}

function appendPath(origin, pathSuffix) {
  return `${String(origin).replace(/\/+$/u, '')}${pathSuffix}`;
}

function remoteApiIngressOrigin(settings) {
  return settings.remoteApiIngressOrigin;
}

function loadCompositionResolution(workspaceRoot) {
  try {
    return resolveComposition(workspaceRoot);
  } catch (error) {
    console.warn(
      `[start-workspace] composition resolver unavailable: ${error instanceof Error ? error.message : String(error)}`,
    );
    return {
      integrations: [],
      env: {},
      requiresPlatformGatewayProcess: false,
      issues: [],
    };
  }
}

function deriveFoundationPortalEnv(runtimeEnv, settings, {
  cloudRouterAppApiBaseUrl,
  cloudRouterBackendApiBaseUrl,
  compositionResolution,
  productSurfaceMode = 'same-origin',
}) {
  // Standalone browser dev mounts every composed app-api surface on the same
  // portal edge prefix (/app/v3/api). Remote ingress (for example :3902) is
  // only valid for client-only shared-gateway sessions.
  const platformGatewayOrigin = productSurfaceMode === 'same-origin'
    ? ''
    : remoteApiIngressOrigin(settings);
  const derived = deriveFoundationEnvFromResolution(compositionResolution, {
    platformApiOrigin: platformGatewayOrigin,
    applicationAppApiBaseUrl: cloudRouterAppApiBaseUrl,
    applicationBackendApiBaseUrl: cloudRouterBackendApiBaseUrl,
  });

  const merged = { ...runtimeEnv };
  for (const [key, value] of Object.entries(derived)) {
    if (merged[key] === undefined || productSurfaceMode === 'same-origin') {
      merged[key] = value;
    }
  }
  return merged;
}

function sharedFoundationAppApiBaseUrl(settings) {
  return appendPath(remoteApiIngressOrigin(settings), APP_API_PREFIX);
}

function sharedFoundationBackendApiBaseUrl(settings) {
  return appendPath(remoteApiIngressOrigin(settings), BACKEND_API_PREFIX);
}

function withBrowserDevelopmentViteRuntimeEnv(env, settings, {
  productSurfaceMode = 'same-origin',
} = {}) {
  const merged = omitPortalPublicRuntimeEnv(
    withSharedFoundationPortalRuntimeEnv(env, settings, { productSurfaceMode }),
  );
  return productSurfaceMode === 'same-origin'
    ? alignStandaloneSameOriginBrowserSdkRuntimeEnv(merged)
    : merged;
}

function withSharedFoundationPortalRuntimeEnv(env, settings, {
  productSurfaceMode = 'same-origin',
  compositionResolution = loadCompositionResolution(repositoryRoot),
} = {}) {
  const sdkBaseUrl = String(
    env.PORTAL_PUBLIC_SDK_BASE_URL ?? remoteApiIngressOrigin(settings),
  ).trim();
  const runtimeEnvInput = productSurfaceMode === 'shared-gateway'
    ? {
        ...env,
        ...bridgeLegacyWorkspaceEnv(env, { runtimeMode: settings.runtimeMode }),
        PORTAL_PUBLIC_SDK_BASE_URL: sdkBaseUrl,
      }
    : {
        ...env,
        ...bridgeLegacyWorkspaceEnv(env, { runtimeMode: settings.runtimeMode }),
        PORTAL_PUBLIC_API_BASE_URL: String(env.PORTAL_PUBLIC_API_BASE_URL ?? GATEWAY_API_PREFIX).trim(),
        PORTAL_PUBLIC_OPEN_API_BASE_URL: String(
          env.PORTAL_PUBLIC_OPEN_API_BASE_URL ?? env.PORTAL_PUBLIC_API_BASE_URL ?? GATEWAY_API_PREFIX,
        ).trim(),
        PORTAL_PUBLIC_APP_API_BASE_URL: String(env.PORTAL_PUBLIC_APP_API_BASE_URL ?? APP_API_PREFIX).trim(),
        PORTAL_PUBLIC_BACKEND_API_BASE_URL: String(
          env.PORTAL_PUBLIC_BACKEND_API_BASE_URL ?? BACKEND_API_PREFIX,
        ).trim(),
      };
  const runtimeEnv = mergePortalPublicRuntimeEnv(
    runtimeEnvInput,
    productSurfaceMode === 'shared-gateway' ? CLIENT_PUBLIC_RUNTIME_DEFAULTS : undefined,
  );
  const cloudRouterOpenApiBaseUrl = runtimeEnv.VITE_CLOUDROUTER_OPEN_API_BASE_URL
    ?? runtimeEnv.PORTAL_PUBLIC_OPEN_API_BASE_URL
    ?? runtimeEnv.PORTAL_PUBLIC_API_BASE_URL
    ?? (productSurfaceMode === 'same-origin'
      ? GATEWAY_API_PREFIX
      : appendPath(sdkBaseUrl, GATEWAY_API_PREFIX));
  const cloudRouterAppApiBaseUrl = runtimeEnv.VITE_CLOUDROUTER_APP_API_BASE_URL
    ?? runtimeEnv.PORTAL_PUBLIC_APP_API_BASE_URL
    ?? (productSurfaceMode === 'same-origin'
      ? APP_API_PREFIX
      : appendPath(sdkBaseUrl, APP_API_PREFIX));
  const cloudRouterBackendApiBaseUrl = runtimeEnv.VITE_CLOUDROUTER_BACKEND_API_BASE_URL
    ?? runtimeEnv.PORTAL_PUBLIC_BACKEND_API_BASE_URL
    ?? (productSurfaceMode === 'same-origin'
      ? BACKEND_API_PREFIX
      : appendPath(sdkBaseUrl, BACKEND_API_PREFIX));

  return deriveFoundationPortalEnv({
    ...runtimeEnv,
    VITE_CLOUDROUTER_OPEN_API_BASE_URL: cloudRouterOpenApiBaseUrl,
    VITE_CLOUDROUTER_APP_API_BASE_URL: cloudRouterAppApiBaseUrl,
    VITE_CLOUDROUTER_BACKEND_API_BASE_URL: cloudRouterBackendApiBaseUrl,
  }, settings, {
    cloudRouterAppApiBaseUrl,
    cloudRouterBackendApiBaseUrl,
    compositionResolution,
    productSurfaceMode,
  });
}

function normalizeExternalScheme(value, flagName) {
  const scheme = String(value ?? '').trim().toLowerCase();
  if (scheme !== 'http' && scheme !== 'https') {
    throw new Error(`${flagName} must be http or https`);
  }
  return scheme;
}

function pnpmCommand(platform = process.platform) {
  return platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
}

function shellForPnpm(platform = process.platform) {
  return platform === 'win32';
}

function cargoCommand(platform = process.platform) {
  return platform === 'win32' ? 'cargo.exe' : 'cargo';
}

export function cloudRouterDevCargoTargetDir(workspaceRoot) {
  return process.env.SDKWORK_CLOUDROUTER_DEV_CARGO_TARGET_DIR
    ?? path.join(workspaceRoot, 'target', 'dev-workspace');
}

export function cloudRouterDevInstallerBinaryPath(
  workspaceRoot,
  platform = process.platform,
) {
  return path.join(
    cloudRouterDevCargoTargetDir(workspaceRoot),
    'debug',
    platform === 'win32' ? 'cloudrouterctl.exe' : 'cloudrouterctl',
  );
}

function cloudRouterDevCargoEnv(workspaceRoot, baseEnv = process.env) {
  return {
    ...baseEnv,
    ...IAM_APPLICATION_BOOTSTRAP_ENV,
    CARGO_TARGET_DIR: cloudRouterDevCargoTargetDir(workspaceRoot),
  };
}

export function ensureCloudRouterDevSecurityFiles({
  workspaceRoot = repositoryRoot,
  env = process.env,
  dryRun = false,
  randomBytesFn = randomBytes,
} = {}) {
  const resolvedEnv = {};
  const hasConfiguredKeyRing =
    String(env[UPSTREAM_CREDENTIAL_KEY_RING_ENV] ?? '').trim()
    || String(env[UPSTREAM_CREDENTIAL_KEY_RING_FILE_ENV] ?? '').trim();

  const keyRingFile = path.join(
    workspaceRoot,
    DEFAULT_DEV_UPSTREAM_CREDENTIAL_KEY_RING_RELATIVE_PATH,
  );
  if (!hasConfiguredKeyRing && !dryRun && !existsSync(keyRingFile)) {
    mkdirSync(path.dirname(keyRingFile), { recursive: true, mode: 0o700 });
    const keyRing = {
      activeKeyId: 'development-local-v1',
      activeKey: randomBytesFn(32).toString('base64url'),
      fingerprintKey: randomBytesFn(32).toString('base64url'),
      decryptionKeys: [],
    };
    try {
      writeFileSync(keyRingFile, `${JSON.stringify(keyRing, null, 2)}\n`, {
        encoding: 'utf8',
        flag: 'wx',
        mode: 0o600,
      });
    } catch (error) {
      if (error?.code !== 'EEXIST') {
        throw error;
      }
    }
  }
  if (!hasConfiguredKeyRing) {
    resolvedEnv[UPSTREAM_CREDENTIAL_KEY_RING_FILE_ENV] = keyRingFile;
  }

  const hasConfiguredInternalGatewaySecret =
    String(env[INTERNAL_GATEWAY_SIGNING_SECRET_ENV] ?? '').trim()
    || String(env[INTERNAL_GATEWAY_SIGNING_SECRET_FILE_ENV] ?? '').trim();
  const internalGatewaySigningSecretFile = path.join(
    workspaceRoot,
    DEFAULT_DEV_INTERNAL_GATEWAY_SIGNING_SECRET_RELATIVE_PATH,
  );
  if (
    !hasConfiguredInternalGatewaySecret
    && !dryRun
    && !existsSync(internalGatewaySigningSecretFile)
  ) {
    mkdirSync(path.dirname(internalGatewaySigningSecretFile), {
      recursive: true,
      mode: 0o700,
    });
    try {
      writeFileSync(
        internalGatewaySigningSecretFile,
        `${randomBytesFn(32).toString('base64url')}\n`,
        { encoding: 'utf8', flag: 'wx', mode: 0o600 },
      );
    } catch (error) {
      if (error?.code !== 'EEXIST') {
        throw error;
      }
    }
  }
  if (!hasConfiguredInternalGatewaySecret) {
    resolvedEnv[INTERNAL_GATEWAY_SIGNING_SECRET_FILE_ENV] =
      internalGatewaySigningSecretFile;
  }

  return resolvedEnv;
}

export function cloudRouterRustDevPackages(settings) {
  if (settings.runtimeMode === 'client') {
    return [];
  }

  const packages = ['sdkwork-cloudrouter-installer'];
  if (settings.runtimeMode === 'all-in-one') {
    packages.push(EDGE_GATEWAY_PACKAGE);
    return packages;
  }

  if (settings.runtimeMode === 'distributed') {
    packages.push(
      'sdkwork-cloudrouter-edge-runtime',
      APP_API_GATEWAY_PACKAGE,
      'sdkwork-cloudrouter-admin-gateway',
      APP_API_GATEWAY_PACKAGE,
    );
  }

  return packages;
}

export function cargoRunPackageArgs(packageName, trailingArgs = []) {
  const args = ['run', '-p', packageName];
  if (trailingArgs.length > 0) {
    args.push('--', ...trailingArgs);
  }
  return args;
}

function rustPrebuildStep(settings, { workspaceRoot, platform }) {
  const packages = cloudRouterRustDevPackages(settings);
  if (packages.length === 0) {
    return null;
  }

  // The prebuild must see the SAME environment as the runtime step it warms.
  // Route-manifest and topology build scripts declare `rerun-if-env-changed`
  // on SDKWORK_* variables, so a prebuild under the bare cargo env leaves the
  // all-in-one gateway's units cold: `cargo run` then recompiles the whole
  // closure inside the health-check budget and `pnpm dev` fails on
  // `application.public-ingress` before the server ever binds.
  const runtimeEnv = settings.runtimeMode === 'all-in-one'
    ? edgeServerEnv(settings)
    : undefined;

  return {
    name: 'rust-prebuild',
    command: cargoCommand(platform),
    args: ['build', ...packages.flatMap((packageName) => ['-p', packageName])],
    cwd: workspaceRoot,
    env: cloudRouterDevCargoEnv(workspaceRoot, runtimeEnv),
    shell: false,
    windowsHide: platform === 'win32',
    blocking: true,
  };
}

function localSqliteDatabaseUrl(workspaceRoot) {
  return `sqlite://${toPortablePath(DEFAULT_DEV_DATABASE_RELATIVE_PATH)}`;
}

function environmentDatabaseConfig(
  workspaceRoot = repositoryRoot,
  { skipDevEnvFile = false } = {},
) {
  return resolveWorkspaceDevDatabaseEnv({
    env: process.env,
    workspaceRoot,
    forwardedDatabaseUrl: skipDevEnvFile,
    defaultDatabase: 'none',
  });
}

function defaultPostgresDatabaseUrl() {
  return defaultCloudRouterDevPostgresDatabaseUrl();
}

function defaultModelsCatalogRoot(workspaceRoot) {
  return path.join(workspaceRoot, DEFAULT_MODELS_CATALOG_RELATIVE_PATH);
}

function resolveModelsCatalogRoot(settings, workspaceRoot) {
  return String(
    process.env.SDKWORK_MODELS_CATALOG_ROOT ?? settings.modelsCatalogRoot ?? defaultModelsCatalogRoot(workspaceRoot),
  ).trim();
}

function ensureLocalSqliteDatabaseDirectory(settings, workspaceRoot) {
  const defaultDatabaseUrl = localSqliteDatabaseUrl(workspaceRoot);
  if (settings.databaseUrl !== defaultDatabaseUrl) {
    return;
  }
  mkdirSync(path.dirname(path.join(workspaceRoot, DEFAULT_DEV_DATABASE_RELATIVE_PATH)), {
    recursive: true,
  });
}

export function parseWorkspaceArgs(argv = [], {
  workspaceRoot = repositoryRoot,
  skipDevEnvFile = false,
} = {}) {
  const settings = {
    databaseUrl: null,
    gatewayBind: DEFAULT_GATEWAY_BIND,
    adminApiBind: DEFAULT_ADMIN_API_BIND,
    appApiBind: DEFAULT_APP_API_BIND,
    serverBind: DEFAULT_SERVER_BIND,
    portalBind: DEFAULT_PORTAL_BIND,
    remoteApiIngressOrigin: DEFAULT_REMOTE_API_INGRESS_ORIGIN,
    remoteApiIngressOriginExplicit: false,
    environment: undefined,
    runtimeTarget: undefined,
    externalScheme: DEFAULT_EXTERNAL_SCHEME,
    trustForwardedHeaders: false,
    gatewayForwardUrl: null,
    backendApiForwardUrl: null,
    appApiForwardUrl: null,
    runtimeMode: 'all-in-one',
    runtimeModeExplicit: false,
    explicitForwarding: false,
    deploymentProfile: 'standalone',
    regionCode: undefined,
    profileId: undefined,
    gatewayBindExplicit: false,
    adminApiBindExplicit: false,
    appApiBindExplicit: false,
    serverBindExplicit: false,
    portalBindExplicit: false,
    install: false,
    dryRun: false,
    planFormat: 'text',
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case '--database-url':
        settings.databaseUrl = requireValue(argv, index, arg);
        index += 1;
        break;
      case '--gateway-bind':
        settings.gatewayBind = requireValue(argv, index, arg);
        settings.gatewayBindExplicit = true;
        index += 1;
        break;
      case '--admin-api-bind':
        settings.adminApiBind = requireValue(argv, index, arg);
        settings.adminApiBindExplicit = true;
        index += 1;
        break;
      case '--app-api-bind':
        settings.appApiBind = requireValue(argv, index, arg);
        settings.appApiBindExplicit = true;
        index += 1;
        break;
      case '--server-bind':
        settings.serverBind = requireValue(argv, index, arg);
        settings.serverBindExplicit = true;
        index += 1;
        break;
      case '--portal-bind':
        settings.portalBind = requireValue(argv, index, arg);
        settings.portalBindExplicit = true;
        index += 1;
        break;
      case '--remote-api-ingress-url':
        settings.remoteApiIngressOrigin = forwardingOrigin(requireValue(argv, index, arg), arg);
        settings.remoteApiIngressOriginExplicit = true;
        index += 1;
        break;
      case '--environment':
        {
          const value = requireValue(argv, index, arg);
          if (value !== 'development') {
            throw new Error(
              `start-workspace supports only --environment development; got ${value}`,
            );
          }
          settings.environment = value;
          index += 1;
          break;
        }
      case '--runtime-target':
        {
          const value = requireValue(argv, index, arg);
          if (!['browser', 'desktop', 'server'].includes(value)) {
            throw new Error(
              `--runtime-target must be browser, desktop, or server; got ${value}`,
            );
          }
          settings.runtimeTarget = value;
          index += 1;
          break;
        }
      case '--external-scheme':
        settings.externalScheme = normalizeExternalScheme(requireValue(argv, index, arg), arg);
        index += 1;
        break;
      case '--trust-forwarded-headers':
        settings.trustForwardedHeaders = true;
        break;
      case '--gateway-forward-url':
        settings.gatewayForwardUrl = forwardingOrigin(requireValue(argv, index, arg), arg);
        settings.explicitForwarding = true;
        index += 1;
        break;
      case '--backend-api-forward-url':
        settings.backendApiForwardUrl = forwardingOrigin(requireValue(argv, index, arg), arg);
        settings.explicitForwarding = true;
        index += 1;
        break;
      case '--app-api-forward-url':
        settings.appApiForwardUrl = forwardingOrigin(requireValue(argv, index, arg), arg);
        settings.explicitForwarding = true;
        index += 1;
        break;
      case '--topology':
        throw new Error(
          '--topology is retired; use --deployment-profile (standalone|cloud)',
        );
      case '--deployment-profile':
        settings.deploymentProfile = requireValue(argv, index, arg);
        index += 1;
        break;
      case '--region':
        settings.regionCode = requireValue(argv, index, arg);
        index += 1;
        break;
      case '--hosting':
        throw new Error(
          '--hosting is retired; use --deployment-profile (standalone or cloud)',
        );
      case '--service-layout':
        throw new Error(
          '--service-layout is retired; process decomposition is not a topology profile axis. Use --distributed only for local split-process debugging.',
        );
      case '--distributed':
        settings.runtimeMode = 'distributed';
        settings.runtimeModeExplicit = true;
        break;
      case '--internal-distributed':
        throw new Error(
          '--internal-distributed is retired; use --distributed for local split-process debugging',
        );
      case '--all-in-one':
        throw new Error(
          '--all-in-one is retired; all-in-one is the default local runtime mode',
        );
      case '--client-only':
        settings.runtimeMode = 'client';
        settings.runtimeModeExplicit = true;
        break;
      case '--install':
        settings.install = true;
        break;
      case '--dry-run':
        settings.dryRun = true;
        break;
      case '--plan-format':
        settings.planFormat = requireValue(argv, index, arg);
        index += 1;
        break;
      case '--help':
      case '-h':
        settings.help = true;
        break;
      default:
        throw new Error(`unknown option: ${arg}`);
    }
  }

  for (const [flagName, value] of [
    ['--gateway-bind', settings.gatewayBind],
    ['--admin-api-bind', settings.adminApiBind],
    ['--app-api-bind', settings.appApiBind],
    ['--server-bind', settings.serverBind],
    ['--portal-bind', settings.portalBind],
  ]) {
    splitBind(value, flagName);
  }

  if (!['text', 'json'].includes(settings.planFormat)) {
    throw new Error('--plan-format must be text or json');
  }
  settings.externalScheme = normalizeExternalScheme(settings.externalScheme, '--external-scheme');

  if (settings.explicitForwarding && !settings.runtimeModeExplicit) {
    settings.runtimeMode = 'distributed';
  }
  if (settings.runtimeMode !== 'client' && settings.databaseUrl === null) {
    settings.databaseUrl = environmentDatabaseConfig(workspaceRoot, { skipDevEnvFile }).databaseUrl
      ?? defaultPostgresDatabaseUrl();
  }
  const topologyProfile = loadTopologyProfileForWorkspace({
    deploymentProfile: settings.deploymentProfile,
    env: process.env,
    includeIamDatabase: false,
    regionCode: settings.regionCode,
  });
  applyTopologyProfileToWorkspaceSettings(settings, topologyProfile.profileEnv);
  const legacyBindEnv = bridgeTopologyBindEnvToLegacyRustEnv(
    topologyProfile.profileEnv,
    settings,
  );
  for (const [key, value] of Object.entries({ ...topologyProfile.profileEnv, ...legacyBindEnv })) {
    if (value !== undefined && !key.startsWith('VITE_')) {
      process.env[key] = value;
    }
  }
  for (const [key, value] of Object.entries(IAM_APPLICATION_BOOTSTRAP_ENV)) {
    if (value !== undefined) {
      process.env[key] = value;
    }
  }
  const edgeServerOrigin = forwardingOriginFromBind(settings.serverBind, '--server-bind');
  if (settings.runtimeMode === 'client') {
    settings.gatewayForwardUrl ??= settings.remoteApiIngressOrigin;
    settings.backendApiForwardUrl ??= settings.remoteApiIngressOrigin;
    settings.appApiForwardUrl ??= settings.remoteApiIngressOrigin;
  } else if (settings.runtimeMode === 'all-in-one') {
    settings.gatewayForwardUrl ??= edgeServerOrigin;
    settings.backendApiForwardUrl ??= edgeServerOrigin;
    settings.appApiForwardUrl ??= edgeServerOrigin;
  } else {
    settings.gatewayForwardUrl ??= forwardingOriginFromBind(settings.gatewayBind, '--gateway-bind');
    settings.backendApiForwardUrl ??= forwardingOriginFromBind(settings.adminApiBind, '--admin-api-bind');
    settings.appApiForwardUrl ??= forwardingOriginFromBind(settings.appApiBind, '--app-api-bind');
  }

  return settings;
}

function serviceEnv(settings, bindEnvName, bindValue, {
  startupInstallMode = 'ensure',
} = {}) {
  const databaseMaxConnections = process.env.SDKWORK_DATABASE_MAX_CONNECTIONS
    ?? (String(settings.databaseUrl ?? '').trim().toLowerCase().startsWith('sqlite:')
      ? '1'
      : defaultCloudRouterDevPostgresMaxConnections());
  const redisUrl = String(process.env.SDKWORK_CLOUDROUTER_REDIS_URL ?? '').trim();
  const baseEnv = { ...process.env };
  for (const key of [
    UPSTREAM_CREDENTIAL_KEY_RING_ENV,
    UPSTREAM_CREDENTIAL_KEY_RING_FILE_ENV,
    INTERNAL_GATEWAY_SIGNING_SECRET_ENV,
    INTERNAL_GATEWAY_SIGNING_SECRET_FILE_ENV,
  ]) {
    if (!String(baseEnv[key] ?? '').trim()) {
      delete baseEnv[key];
    }
  }
  const developmentSecurityEnv =
    ensureCloudRouterDevSecurityFiles({
      workspaceRoot: settings.workspaceRoot ?? repositoryRoot,
      env: baseEnv,
      dryRun: settings.dryRun === true,
    });
  const redisStructuredDefaults = redisUrl
    ? {}
    : {
        SDKWORK_CLOUDROUTER_REDIS_HOST:
          process.env.SDKWORK_CLOUDROUTER_REDIS_HOST ?? DEFAULT_DEV_REDIS_HOST,
        SDKWORK_CLOUDROUTER_REDIS_PORT:
          process.env.SDKWORK_CLOUDROUTER_REDIS_PORT ?? DEFAULT_DEV_REDIS_PORT,
        SDKWORK_CLOUDROUTER_REDIS_DATABASE:
          process.env.SDKWORK_CLOUDROUTER_REDIS_DATABASE ?? DEFAULT_DEV_REDIS_DATABASE,
      };
  if (redisUrl) {
    delete baseEnv.SDKWORK_CLOUDROUTER_REDIS_HOST;
    delete baseEnv.SDKWORK_CLOUDROUTER_REDIS_PORT;
    delete baseEnv.SDKWORK_CLOUDROUTER_REDIS_DATABASE;
    delete baseEnv.SDKWORK_CLOUDROUTER_REDIS_USERNAME;
  }
  const runtimeEnvironment = String(
    process.env.SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT ??
      process.env.SDKWORK_ENVIRONMENT ??
      'development',
  ).toLowerCase();
  const rtcCredentialMasterSecret =
    process.env.SDKWORK_RTC_PROVIDER_CREDENTIAL_MASTER_SECRET ??
    (runtimeEnvironment === 'development' || runtimeEnvironment === 'test'
      ? DEFAULT_DEV_RTC_PROVIDER_CREDENTIAL_MASTER_SECRET
      : undefined);
  const env = {
    ...baseEnv,
    ...IAM_APPLICATION_BOOTSTRAP_ENV,
    ...redisStructuredDefaults,
    ...developmentSecurityEnv,
    SDKWORK_CLOUDROUTER_DEPLOYMENT_MODE: 'server',
    [bindEnvName]: bindValue,
    SDKWORK_DATABASE_ENGINE: String(settings.databaseUrl ?? '').trim().toLowerCase().startsWith('sqlite:')
      ? 'sqlite'
      : 'postgresql',
    SDKWORK_DATABASE_URL: settings.databaseUrl,
    SDKWORK_CLOUDROUTER_REDIS_ENABLED:
      process.env.SDKWORK_CLOUDROUTER_REDIS_ENABLED ?? 'true',
    SDKWORK_CLOUDROUTER_STARTUP_INSTALL_MODE: startupInstallMode,
    ...(rtcCredentialMasterSecret
      ? { SDKWORK_RTC_PROVIDER_CREDENTIAL_MASTER_SECRET: rtcCredentialMasterSecret }
      : {}),
    SDKWORK_MODELS_CATALOG_ROOT: settings.modelsCatalogRoot,
    SDKWORK_CLOUDROUTER_MODEL_RANKING_RUN_ON_STARTUP:
      process.env.SDKWORK_CLOUDROUTER_MODEL_RANKING_RUN_ON_STARTUP ?? 'false',
    SDKWORK_CLOUDROUTER_USAGE_SETTLEMENT_WORKER_ENABLED:
      process.env.SDKWORK_CLOUDROUTER_USAGE_SETTLEMENT_WORKER_ENABLED ?? 'false',
    SDKWORK_CLOUDROUTER_API_KEY_PEPPER:
      process.env.SDKWORK_CLOUDROUTER_API_KEY_PEPPER ??
      resolveDevRuntimeSecrets().apiKeyPepper,
    SDKWORK_CLOUDROUTER_TRUSTED_SUBJECT_SECRET:
      process.env.SDKWORK_CLOUDROUTER_TRUSTED_SUBJECT_SECRET ??
      resolveDevRuntimeSecrets().trustedSubjectSecret,
    SDKWORK_CLOUDROUTER_APP_SESSION_SECRET:
      process.env.SDKWORK_CLOUDROUTER_APP_SESSION_SECRET ??
      resolveDevRuntimeSecrets().appSessionSecret,
    // Two names for one lifecycle. The installer reads
    // `SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT` (the literal of
    // `installer::ENV_INSTALL_ENVIRONMENT`); the rest of the dev stack reads
    // `SDKWORK_CLOUDROUTER_INSTALL_ENVIRONMENT`. Exporting only the latter sent
    // the installer to its `DEFAULT_INSTALL_ENVIRONMENT` fallback
    // ("production"), which seeded every bundled vendor account disabled and
    // silently broke account-route → billing → vendor on a dev box. Both are
    // exported so neither reader can drift again.
    SDKWORK_CLOUDROUTER_INSTALL_ENVIRONMENT:
      process.env.SDKWORK_CLOUDROUTER_INSTALL_ENVIRONMENT
      ?? process.env.SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT
      ?? 'development',
    SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT:
      process.env.SDKWORK_CLOUDROUTER_ROUTER_ENVIRONMENT
      ?? process.env.SDKWORK_CLOUDROUTER_INSTALL_ENVIRONMENT
      ?? 'development',
    SDKWORK_ENVIRONMENT:
      process.env.SDKWORK_ENVIRONMENT
      ?? process.env.SDKWORK_CLOUDROUTER_INSTALL_ENVIRONMENT
      ?? 'development',
    // `installer::new` rejects any seed profile other than
    // `DEFAULT_SEED_PROFILE` ("standard"), so a stale "commercial" default here
    // would abort the dev install outright.
    SDKWORK_CLOUDROUTER_INSTALL_SEED_PROFILE:
      process.env.SDKWORK_CLOUDROUTER_INSTALL_SEED_PROFILE ?? 'standard',
    // The generations media gateway hop (sdkwork-generations → this gateway's
    // public /v1 pipeline) needs a gateway API key. `ai_routing_seed` seeds the
    // matching dev-only credential row under the same literal; production must
    // configure both values explicitly instead.
    ...(settings.gatewayForwardUrl
      ? { GENERATIONS_MEDIA_GATEWAY_BASE_URL: settings.gatewayForwardUrl }
      : {}),
    GENERATIONS_MEDIA_GATEWAY_API_KEY:
      process.env.GENERATIONS_MEDIA_GATEWAY_API_KEY ?? DEFAULT_DEV_MEDIA_GATEWAY_API_KEY,
  };
  if (databaseMaxConnections !== undefined) {
    env.SDKWORK_DATABASE_MAX_CONNECTIONS = databaseMaxConnections;
  }

  return env;
}

function portalEnv(settings, bootstrapEnv = {}) {
  const { host, port } = splitBind(settings.portalBind, '--portal-bind');
  const isClientMode = settings.runtimeMode === 'client';
  const proxyEnv = {
    [CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS.openApi]: settings.gatewayForwardUrl,
    [CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS.backendApi]: settings.backendApiForwardUrl,
    [CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS.appApi]: settings.appApiForwardUrl,
  };
  return {
    ...withBrowserDevelopmentViteRuntimeEnv(process.env, settings, {
      productSurfaceMode: isClientMode ? 'shared-gateway' : 'same-origin',
    }),
    ...bootstrapEnv,
    ...proxyEnv,
    HOST: host,
    PORT: port,
    OPENAPI_DEV_URL: appendPath(settings.gatewayForwardUrl, '/openapi.json'),
    SDKWORK_CLOUDROUTER_DEPLOYMENT_MODE:
      process.env.SDKWORK_CLOUDROUTER_DEPLOYMENT_MODE ?? (isClientMode ? 'web' : 'server'),
    SDKWORK_CLOUDROUTER_PORTAL_BIND: settings.portalBind,
  };
}

function edgeServerEnv(settings) {
  const allInOne = settings.runtimeMode === 'all-in-one';
  return {
    ...withSharedFoundationPortalRuntimeEnv(serviceEnv(settings, 'SDKWORK_CLOUDROUTER_SERVER_BIND', settings.serverBind, {
      startupInstallMode: 'skip',
    }), settings),
    SDKWORK_CLOUDROUTER_EDGE_SERVER: '1',
    SDKWORK_CLOUDROUTER_ALL_IN_ONE_RUNTIME: allInOne ? '1' : '0',
    SDKWORK_CLOUDROUTER_EDGE_GATEWAY_BASE_URL: settings.gatewayForwardUrl,
    SDKWORK_CLOUDROUTER_EDGE_BACKEND_API_BASE_URL: settings.backendApiForwardUrl,
    SDKWORK_CLOUDROUTER_EDGE_APP_API_BASE_URL: settings.appApiForwardUrl,
    SDKWORK_CLOUDROUTER_APP_RUNTIME_GATEWAY_BASE_URL: settings.gatewayForwardUrl,
    SDKWORK_CLOUDROUTER_EDGE_PORTAL_BASE_URL: forwardingOriginFromBind(
      settings.portalBind,
      '--portal-bind',
    ),
    SDKWORK_CLOUDROUTER_EDGE_EXTERNAL_SCHEME: settings.externalScheme,
    SDKWORK_CLOUDROUTER_EDGE_TRUST_FORWARDED_HEADERS: settings.trustForwardedHeaders ? '1' : '0',
    ...buildRuntimeEdgePrivateEnv(process.env),
  };
}

export function buildWorkspaceCommandPlan(settings, {
  workspaceRoot = repositoryRoot,
  platform = process.platform,
} = {}) {
  settings.workspaceRoot = workspaceRoot;
  const portalRelativeDir = 'apps/sdkwork-cloudrouter-pc';
  splitBind(settings.portalBind, '--portal-bind');
  if (settings.runtimeMode !== 'client') {
    settings.databaseUrl ??= environmentDatabaseConfig(workspaceRoot).databaseUrl
      ?? defaultPostgresDatabaseUrl();
    settings.modelsCatalogRoot = resolveModelsCatalogRoot(settings, workspaceRoot);
    ensureLocalSqliteDatabaseDirectory(settings, workspaceRoot);
  }
  const portalBootstrap = ensureCloudRouterBrowserDevelopmentEnv({
    workspaceRoot,
    portalRuntimeEnv: portalEnv(settings),
    env: process.env,
    deploymentProfile: settings.deploymentProfile,
    dryRun: settings.dryRun === true,
  });
  const portalLaunchEnv = (runtimeSettings) => portalEnv(runtimeSettings, portalBootstrap.mergedEnv);
  const steps = [];

  if (settings.install) {
    steps.push({
      name: 'portal-install',
      command: pnpmCommand(platform),
      args: ['--dir', portalRelativeDir, 'install'],
      cwd: workspaceRoot,
      env: process.env,
      shell: shellForPnpm(platform),
      windowsHide: platform === 'win32',
      blocking: true,
    });
  }

  if (settings.runtimeMode === 'client') {
    steps.push({
        name: 'portal',
        command: pnpmCommand(platform),
        args: ['--dir', portalRelativeDir, 'run', '_sdkwork:client:browser'],
        cwd: workspaceRoot,
        env: portalLaunchEnv(settings),
        shell: shellForPnpm(platform),
        windowsHide: platform === 'win32',
      });

    return {
      nodeExecutable: process.execPath,
      applicationEnvFile: portalBootstrap.profileFilePath,
      steps,
    };
  }

  const prebuildSteps = [
    rustPrebuildStep(settings, { workspaceRoot, platform }),
  ].filter(Boolean);

  const blockingRuntimeSteps = [
    {
      name: 'installer',
      command: cloudRouterDevInstallerBinaryPath(workspaceRoot, platform),
      args: ['ensure'],
      cwd: workspaceRoot,
      env: cloudRouterDevCargoEnv(
        workspaceRoot,
        serviceEnv(settings, 'SDKWORK_CLOUDROUTER_INSTALLER_BIND', '127.0.0.1:0'),
      ),
      shell: false,
      windowsHide: platform === 'win32',
      blocking: true,
    },
    {
      name: 'model-catalog-refresh',
      command: cloudRouterDevInstallerBinaryPath(workspaceRoot, platform),
      args: [
        'refresh-catalog',
        '--catalog-root',
        settings.modelsCatalogRoot,
        '--force',
      ],
      cwd: workspaceRoot,
      env: cloudRouterDevCargoEnv(
        workspaceRoot,
        serviceEnv(settings, 'SDKWORK_CLOUDROUTER_INSTALLER_BIND', '127.0.0.1:0'),
      ),
      shell: false,
      windowsHide: platform === 'win32',
      blocking: true,
      failureHint:
        'model catalog refresh failed. Run pnpm models:check, verify SDKWORK_MODELS_CATALOG_ROOT, and retry refresh-catalog before starting services.',
    },
  ];
  const distributedRuntimeSteps = settings.runtimeMode === 'distributed'
    ? [
    {
      name: 'gateway',
      command: cargoCommand(platform),
      args: cargoRunPackageArgs('sdkwork-cloudrouter-edge-runtime'),
      cwd: workspaceRoot,
      env: cloudRouterDevCargoEnv(
        workspaceRoot,
        serviceEnv(settings, 'SDKWORK_CLOUDROUTER_GATEWAY_BIND', settings.gatewayBind, {
          startupInstallMode: 'skip',
        }),
      ),
      shell: false,
      windowsHide: platform === 'win32',
    },
    {
      name: 'admin-api',
      command: cargoCommand(platform),
      args: cargoRunPackageArgs('sdkwork-cloudrouter-admin-gateway'),
      cwd: workspaceRoot,
      env: cloudRouterDevCargoEnv(
        workspaceRoot,
        serviceEnv(settings, 'SDKWORK_CLOUDROUTER_ADMIN_API_BIND', settings.adminApiBind, {
          startupInstallMode: 'skip',
        }),
      ),
      shell: false,
      windowsHide: platform === 'win32',
    },
    {
      name: 'app-api',
      command: cargoCommand(platform),
      args: cargoRunPackageArgs(APP_API_GATEWAY_PACKAGE),
      cwd: workspaceRoot,
      env: cloudRouterDevCargoEnv(workspaceRoot, {
        ...serviceEnv(settings, 'SDKWORK_CLOUDROUTER_APP_API_BIND', settings.appApiBind, {
          startupInstallMode: 'skip',
        }),
        SDKWORK_CLOUDROUTER_APP_RUNTIME_GATEWAY_BASE_URL: settings.gatewayForwardUrl,
      }),
      shell: false,
      windowsHide: platform === 'win32',
    },
    ]
    : [];
  const interactiveRuntimeSteps = [
    {
      name: 'portal',
      command: pnpmCommand(platform),
      args: ['--dir', portalRelativeDir, 'run', '_sdkwork:client:browser'],
      cwd: workspaceRoot,
      env: portalLaunchEnv(settings),
      shell: shellForPnpm(platform),
      windowsHide: platform === 'win32',
    },
    {
      name: 'server',
      command: cargoCommand(platform),
      args: cargoRunPackageArgs(EDGE_GATEWAY_PACKAGE),
      cwd: workspaceRoot,
      env: cloudRouterDevCargoEnv(workspaceRoot, edgeServerEnv(settings)),
      shell: false,
      windowsHide: platform === 'win32',
    },
  ];

  steps.push(...prebuildSteps, ...blockingRuntimeSteps, ...distributedRuntimeSteps, ...interactiveRuntimeSteps);

  return {
    nodeExecutable: process.execPath,
    applicationEnvFile: portalBootstrap.profileFilePath,
    steps,
  };
}

export function workspaceBindTargets(settings) {
  const serviceTargets = settings.runtimeMode === 'client'
    ? []
    : settings.runtimeMode === 'distributed'
      ? [
          { name: 'gateway', bind: settings.gatewayBind },
          { name: 'admin-api', bind: settings.adminApiBind },
          { name: 'app-api', bind: settings.appApiBind },
        ]
      : [
          { name: 'server', bind: settings.serverBind },
        ];
  return [
    ...serviceTargets,
    { name: 'portal', bind: settings.portalBind },
  ].map((target) => {
    const { host, port } = splitBind(target.bind, `--${target.name}-bind`);
    return {
      ...target,
      host,
      port,
    };
  });
}

export async function canBindWorkspaceTarget(target) {
  return new Promise((resolve) => {
    const server = createServer();
    server.unref();
    server.once('error', () => resolve(false));
    server.listen(
      {
        host: listenHostFromBindHost(target.host),
        port: Number.parseInt(target.port, 10),
        exclusive: true,
      },
      () => {
        server.close(() => resolve(true));
      },
    );
  });
}

export async function findUnavailableWorkspaceBinds(
  settings,
  canBind = canBindWorkspaceTarget,
) {
  const unavailable = [];
  for (const target of workspaceBindTargets(settings)) {
    if (!(await canBind(target))) {
      unavailable.push(target);
    }
  }
  return unavailable;
}

export async function assertWorkspaceBindsAvailable(
  settings,
  canBind = canBindWorkspaceTarget,
) {
  await assertWorkspaceBindTargetsAvailable(workspaceBindTargets(settings), canBind);
}

export async function assertWorkspaceBindTargetsAvailable(
  targets,
  canBind = canBindWorkspaceTarget,
) {
  const unavailable = [];
  for (const target of targets) {
    if (!(await canBind(target))) {
      unavailable.push(target);
    }
  }
  if (unavailable.length === 0) {
    return;
  }

  throw new Error(
    `workspace ports are already in use: ${
      unavailable.map((target) => `${target.name} ${target.bind}`).join(', ')
    }. Stop the stale workspace process or restart with explicit --*-bind ports.`,
  );
}

export function workspaceAccessLines(settings, includeLanAccess = false, interfaces) {
  if (settings.runtimeMode === 'client') {
    return [
      '[start-workspace] Mode: remote client',
      '[start-workspace] Remote API Client Access',
      `[start-workspace]   Direct Portal Dev: ${loopbackUrl(settings.portalBind, '/')}`,
      `[start-workspace]   Remote API Ingress: ${remoteApiIngressOrigin(settings)}`,
      `[start-workspace]   Open API: ${appendPath(remoteApiIngressOrigin(settings), GATEWAY_API_PREFIX)}`,
      `[start-workspace]   Backend/Admin API: ${appendPath(remoteApiIngressOrigin(settings), BACKEND_API_PREFIX)}`,
      `[start-workspace]   App API: ${appendPath(remoteApiIngressOrigin(settings), APP_API_PREFIX)}`,
      `[start-workspace]   OpenAPI: ${appendPath(remoteApiIngressOrigin(settings), '/openapi.json')}`,
    ];
  }

  const runtimePlan = resolveWorkspaceRuntimePlan(settings);
  const accessCatalog = formatAccessEndpointCatalogLines(runtimePlan, {
    prefix: '[start-workspace] ',
  });
  const apiReference = resolveAccessEndpointReports(runtimePlan, {
    networkInterfaces: interfaces,
  }).find((endpoint) => endpoint.kind === 'api-reference');
  const apiNetworkLines = includeLanAccess && apiReference
    ? [
        '[start-workspace] Application API LAN OpenAPI (same Wi-Fi/LAN)',
        ...formatResolvedNetworkAccessLines(apiReference, {
          includeLocal: false,
          prefix: '[start-workspace]   ',
          unavailableText: 'unavailable (listener is loopback-only or no LAN IPv4 address was detected)',
        }),
      ]
    : [];
  const edgeAndPortal = [
    `[start-workspace] Mode: server (${settings.runtimeMode})`,
    ...accessCatalog,
    '[start-workspace] Application API Access',
    ...apiNetworkLines,
    `[start-workspace]   Gateway API: ${loopbackUrl(settings.serverBind, GATEWAY_API_PREFIX)}`,
    `[start-workspace]   Backend/Admin API: ${loopbackUrl(settings.serverBind, BACKEND_API_PREFIX)}`,
    `[start-workspace]   App API: ${loopbackUrl(settings.serverBind, APP_API_PREFIX)}`,
    `[start-workspace]   Gateway OpenAPI: ${loopbackUrl(settings.serverBind, '/openapi.json')}`,
    `[start-workspace]   Admin API OpenAPI: ${loopbackUrl(settings.serverBind, `${BACKEND_API_PREFIX}/openapi.json`)}`,
    `[start-workspace]   App API OpenAPI: ${loopbackUrl(settings.serverBind, `${APP_API_PREFIX}/openapi.json`)}`,
    '[start-workspace] Direct Service Access',
    `[start-workspace]   Direct Portal Dev: ${loopbackUrl(settings.portalBind, '/')}`,
    `[start-workspace]   Direct Portal Gateway API Proxy: ${loopbackUrl(settings.portalBind, GATEWAY_API_PREFIX)}`,
    `[start-workspace]   Direct Portal Backend/Admin API Proxy: ${loopbackUrl(settings.portalBind, BACKEND_API_PREFIX)}`,
    `[start-workspace]   Direct Portal App API Proxy: ${loopbackUrl(settings.portalBind, APP_API_PREFIX)}`,
    `[start-workspace]   Direct Portal Gateway OpenAPI Proxy: ${loopbackUrl(settings.portalBind, '/openapi.json')}`,
    `[start-workspace]   Direct Portal Admin API OpenAPI Proxy: ${loopbackUrl(settings.portalBind, `${BACKEND_API_PREFIX}/openapi.json`)}`,
    `[start-workspace]   Direct Portal App API OpenAPI Proxy: ${loopbackUrl(settings.portalBind, `${APP_API_PREFIX}/openapi.json`)}`,
  ];
  const edgeHealth = [
    '[start-workspace] Health Checks',
    `[start-workspace]   Application API Health: ${loopbackUrl(settings.serverBind, '/healthz')}`,
    `[start-workspace]   Application API Ready: ${loopbackUrl(settings.serverBind, '/readyz')}`,
  ];
  if (settings.runtimeMode !== 'distributed') {
    return [...edgeAndPortal, ...edgeHealth];
  }
  return [
    ...edgeAndPortal,
    '[start-workspace] Internal Validation Topology',
    '[start-workspace] OpenAPI Schemas',
    `[start-workspace]   Gateway OpenAPI: ${loopbackUrl(settings.gatewayBind, '/openapi.json')}`,
    `[start-workspace]   Admin API OpenAPI: ${loopbackUrl(settings.adminApiBind, `${BACKEND_API_PREFIX}/openapi.json`)}`,
    `[start-workspace]   App API OpenAPI: ${loopbackUrl(settings.appApiBind, `${APP_API_PREFIX}/openapi.json`)}`,
    '[start-workspace] API Access Paths',
    `[start-workspace]   OpenAI-compatible Gateway API: ${loopbackUrl(settings.gatewayBind, GATEWAY_API_PREFIX)}`,
    `[start-workspace]   Backend/Admin API: ${loopbackUrl(settings.adminApiBind, BACKEND_API_PREFIX)}`,
    `[start-workspace]   App API: ${loopbackUrl(settings.appApiBind, APP_API_PREFIX)}`,
    ...edgeHealth,
    `[start-workspace]   Gateway Health: ${loopbackUrl(settings.gatewayBind, '/healthz')}`,
    `[start-workspace]   Gateway Ready: ${loopbackUrl(settings.gatewayBind, '/readyz')}`,
    `[start-workspace]   Admin API Health: ${loopbackUrl(settings.adminApiBind, '/healthz')}`,
    `[start-workspace]   Admin API Ready: ${loopbackUrl(settings.adminApiBind, '/readyz')}`,
    `[start-workspace]   App API Health: ${loopbackUrl(settings.appApiBind, '/healthz')}`,
    `[start-workspace]   App API Ready: ${loopbackUrl(settings.appApiBind, '/readyz')}`,
  ];
}

export function workspaceHelpText() {
  return `Usage: node scripts/dev/start-workspace.mjs [options]

Starts the standalone Cloud Router runtime and portal development server.
Use --client-only for a remote API client session that starts no local API host.

Options:
  --deployment-profile <standalone|cloud>
  --region <global|cn>                               Deployment region (REGION_SPEC.md); default global
                         Deployment profile (default standalone)
  --distributed          Use local split-process debugging; does not change the topology profile
  --database-url <url>    Optional shared SDKWORK_DATABASE_URL override (default ${defaultPostgresDatabaseUrl()})
  --gateway-bind <bind>   SDKWORK_CLOUDROUTER_GATEWAY_BIND override (default ${DEFAULT_GATEWAY_BIND})
  --admin-api-bind <bind> SDKWORK_CLOUDROUTER_ADMIN_API_BIND override (default ${DEFAULT_ADMIN_API_BIND})
  --app-api-bind <bind>   SDKWORK_CLOUDROUTER_APP_API_BIND override (default ${DEFAULT_APP_API_BIND})
  --server-bind <bind>    Rust edge server HOST:PORT override (default ${DEFAULT_SERVER_BIND})
  --portal-bind <bind>    Direct portal dev HOST:PORT override (default ${DEFAULT_PORTAL_BIND})
  --remote-api-ingress-url <url>
                         Remote application API origin for client-only mode (default ${DEFAULT_REMOTE_API_INGRESS_ORIGIN})
  --environment <development>  Lifecycle environment consumed from the sdkwork-app facade
  --runtime-target <browser|desktop|server>
                         Lifecycle runtime target consumed from the sdkwork-app facade
  --gateway-forward-url <url>
                         Rust edge server target for /v1 and /openapi.json
  --backend-api-forward-url <url>
                         Rust edge server target for /backend/v3/api
  --app-api-forward-url <url>
                         Rust edge server target for /app/v3/api
  --client-only          Start only the portal against the configured remote API ingress
  --external-scheme <scheme>
                         External request scheme reported upstream: http or https (default ${DEFAULT_EXTERNAL_SCHEME})
  --trust-forwarded-headers
                         Trust inbound x-forwarded-host/proto/for from a controlled upstream proxy
  --install               Run pnpm install for the portal before starting
  --dry-run               Print the command plan without running it
  --plan-format <format>  text or json for dry-run output
  -h, --help              Show this help
`;
}

function formatCommand(step) {
  return [step.command, ...step.args].join(' ');
}

export function renderWorkspaceDryRun(settings, plan) {
  const isClientMode = settings.runtimeMode === 'client';
  const portalRuntimeEnv = withSharedFoundationPortalRuntimeEnv(process.env, settings, {
    productSurfaceMode: isClientMode ? 'shared-gateway' : 'same-origin',
  });
  if (settings.planFormat === 'json') {
    return [JSON.stringify({
      mode: isClientMode ? 'client' : 'server',
      gatewayBind: settings.gatewayBind,
      adminApiBind: settings.adminApiBind,
      appApiBind: settings.appApiBind,
      serverBind: settings.serverBind,
      portalBind: settings.portalBind,
      remoteApiIngressOrigin: settings.remoteApiIngressOrigin,
      runtimeMode: settings.runtimeMode,
      modelsCatalogRoot: settings.modelsCatalogRoot,
      externalScheme: settings.externalScheme,
      trustForwardedHeaders: settings.trustForwardedHeaders,
      gatewayForwardUrl: settings.gatewayForwardUrl,
      backendApiForwardUrl: settings.backendApiForwardUrl,
      appApiForwardUrl: settings.appApiForwardUrl,
      steps: plan.steps.map((step) => ({
        name: step.name,
        command: step.command,
        args: step.args,
        cwd: step.cwd,
        blocking: step.blocking === true,
        ...(step.failureHint ? { failureHint: step.failureHint } : {}),
      })),
    }, null, 2)];
  }

  if (isClientMode) {
    const portalViteRuntimeEnv = withBrowserDevelopmentViteRuntimeEnv(process.env, settings, {
      productSurfaceMode: 'shared-gateway',
    });
    return [
      '[start-workspace] client launch settings',
      '  SDKWORK_CLOUDROUTER_RUNTIME_MODE=client',
      `  SDKWORK_CLOUDROUTER_PORTAL_BIND=${settings.portalBind}`,
      `  SDKWORK_CLOUDROUTER_REMOTE_API_INGRESS=${settings.remoteApiIngressOrigin}`,
      `  VITE_CLOUDROUTER_OPEN_API_BASE_URL=${portalViteRuntimeEnv.VITE_CLOUDROUTER_OPEN_API_BASE_URL ?? '(not configured)'}`,
      `  VITE_CLOUDROUTER_BACKEND_API_BASE_URL=${portalViteRuntimeEnv.VITE_CLOUDROUTER_BACKEND_API_BASE_URL ?? '(not configured)'}`,
      `  VITE_CLOUDROUTER_APP_API_BASE_URL=${portalViteRuntimeEnv.VITE_CLOUDROUTER_APP_API_BASE_URL ?? '(not configured)'}`,
      `  ${CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS.openApi}=${settings.gatewayForwardUrl}`,
      `  ${CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS.backendApi}=${settings.backendApiForwardUrl}`,
      `  ${CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS.appApi}=${settings.appApiForwardUrl}`,
      `  VITE_TOOL_API_ENABLED=${portalViteRuntimeEnv.VITE_TOOL_API_ENABLED ?? 'false'}`,
      ...workspaceAccessLines(settings),
      ...plan.steps.flatMap((step) => [
        `[start-workspace] ${step.name}: ${formatCommand(step)}`,
        ...(settings.dryRun && step.failureHint
          ? [`[start-workspace] ${step.name} failure hint: ${step.failureHint}`]
          : []),
      ]),
    ];
  }

  return [
    '[start-workspace] edge launch settings',
    `  SDKWORK_CLOUDROUTER_RUNTIME_MODE=${settings.runtimeMode}`,
    `  SDKWORK_DATABASE_URL=${settings.databaseUrl ?? defaultPostgresDatabaseUrl()}`,
    `  SDKWORK_MODELS_CATALOG_ROOT=${settings.modelsCatalogRoot}`,
    `  SDKWORK_CLOUDROUTER_GATEWAY_BIND=${settings.gatewayBind}`,
    `  SDKWORK_CLOUDROUTER_ADMIN_API_BIND=${settings.adminApiBind}`,
    `  SDKWORK_CLOUDROUTER_APP_API_BIND=${settings.appApiBind}`,
    `  SDKWORK_CLOUDROUTER_SERVER_BIND=${settings.serverBind}`,
    `  SDKWORK_CLOUDROUTER_PORTAL_BIND=${settings.portalBind}`,
    `  PORTAL_PUBLIC_SDK_BASE_URL=${portalRuntimeEnv.PORTAL_PUBLIC_SDK_BASE_URL ?? '(not configured)'}`,
    `  PORTAL_PUBLIC_API_BASE_URL=${portalPublicRuntimeEnvLineValue(portalRuntimeEnv, 'PORTAL_PUBLIC_API_BASE_URL')}`,
    `  PORTAL_PUBLIC_OPEN_API_BASE_URL=${portalPublicRuntimeEnvLineValue(portalRuntimeEnv, 'PORTAL_PUBLIC_OPEN_API_BASE_URL')}`,
    `  PORTAL_PUBLIC_BACKEND_API_BASE_URL=${portalPublicRuntimeEnvLineValue(portalRuntimeEnv, 'PORTAL_PUBLIC_BACKEND_API_BASE_URL')}`,
    `  PORTAL_PUBLIC_APP_API_BASE_URL=${portalPublicRuntimeEnvLineValue(portalRuntimeEnv, 'PORTAL_PUBLIC_APP_API_BASE_URL')}`,
    `  PORTAL_PUBLIC_APPBASE_BACKEND_API_BASE_URL=${portalRuntimeEnv.PORTAL_PUBLIC_APPBASE_BACKEND_API_BASE_URL ?? '(not configured)'}`,
    `  ${CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS.openApi}=${settings.gatewayForwardUrl}`,
    `  ${CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS.backendApi}=${settings.backendApiForwardUrl}`,
    `  ${CLOUD_ROUTER_BROWSER_DEV_PROXY_ENV_KEYS.appApi}=${settings.appApiForwardUrl}`,
    `  PORTAL_PUBLIC_TOOL_API_ENABLED=${portalRuntimeEnv.PORTAL_PUBLIC_TOOL_API_ENABLED}`,
    `  ${CLOUD_ROUTER_EDGE_ENV_KEYS.toolApiRateLimitRequests}=${resolveEdgeEnvValue(process.env, CLOUD_ROUTER_EDGE_ENV_KEYS.toolApiRateLimitRequests, '120')}`,
    `  ${CLOUD_ROUTER_EDGE_ENV_KEYS.toolApiRateLimitWindowSeconds}=${resolveEdgeEnvValue(process.env, CLOUD_ROUTER_EDGE_ENV_KEYS.toolApiRateLimitWindowSeconds, '60')}`,
    `  ${CLOUD_ROUTER_EDGE_ENV_KEYS.toolApiSdkArchiveRoot}=${resolveEdgeEnvValue(process.env, CLOUD_ROUTER_EDGE_ENV_KEYS.toolApiSdkArchiveRoot) ?? '(not configured)'}`,
    `  SDKWORK_CLOUDROUTER_ALL_IN_ONE_RUNTIME=${settings.runtimeMode === 'all-in-one' ? '1' : '0'}`,
    `  SDKWORK_CLOUDROUTER_EDGE_GATEWAY_BASE_URL=${settings.gatewayForwardUrl}`,
    `  SDKWORK_CLOUDROUTER_EDGE_BACKEND_API_BASE_URL=${settings.backendApiForwardUrl}`,
    `  SDKWORK_CLOUDROUTER_EDGE_APP_API_BASE_URL=${settings.appApiForwardUrl}`,
    `  SDKWORK_CLOUDROUTER_EDGE_PORTAL_BASE_URL=${forwardingOriginFromBind(settings.portalBind, '--portal-bind')}`,
    `  SDKWORK_CLOUDROUTER_EDGE_EXTERNAL_SCHEME=${settings.externalScheme}`,
    `  SDKWORK_CLOUDROUTER_EDGE_TRUST_FORWARDED_HEADERS=${settings.trustForwardedHeaders ? '1' : '0'}`,
    ...workspaceAccessLines(settings),
    ...plan.steps.flatMap((step) => [
      `[start-workspace] ${step.name}: ${formatCommand(step)}`,
      ...(settings.dryRun && step.failureHint
        ? [`[start-workspace] ${step.name} failure hint: ${step.failureHint}`]
        : []),
    ]),
  ];
}

function spawnStep(step, children) {
  console.log(`[start-workspace] ${step.name}: ${formatCommand(step)}`);
  const child = spawn(step.command, step.args, {
    cwd: step.cwd,
    env: step.env,
    stdio: 'inherit',
    shell: step.shell ?? false,
    windowsHide: step.windowsHide ?? process.platform === 'win32',
  });

  children.push(child);
  child.on('exit', (code, signal) => {
    if (signal) {
      console.log(`[start-workspace] ${step.name} exited with signal ${signal}`);
      return;
    }
    console.log(`[start-workspace] ${step.name} exited with code ${code ?? 0}`);
  });

  return child;
}

async function runBlockingStep(step) {
  console.log(`[start-workspace] ${step.name}: ${formatCommand(step)}`);
  await new Promise((resolve, reject) => {
    const child = spawn(step.command, step.args, {
      cwd: step.cwd,
      env: step.env,
      stdio: 'inherit',
      shell: step.shell ?? false,
      windowsHide: step.windowsHide ?? process.platform === 'win32',
    });

    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (signal) {
        reject(new Error(`${step.name} exited with signal ${signal}`));
        return;
      }
      if ((code ?? 1) !== 0) {
        reject(new Error(`${step.name} exited with code ${code}`));
        return;
      }
      resolve();
    });
  });
}

function childHasExited(child) {
  return child.exitCode !== null || child.signalCode !== null;
}

export async function terminateChildProcess(child, {
  platform = process.platform,
  spawnProcess = spawn,
} = {}) {
  if (!child || childHasExited(child)) {
    return;
  }

  if (platform === 'win32' && child.pid) {
    await new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      const fallbackKill = () => {
        try {
          child.kill('SIGTERM');
        } catch {
          // Process may already be gone.
        }
      };

      let killer;
      try {
        killer = spawnProcess('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        });
      } catch {
        fallbackKill();
        finish();
        return;
      }

      killer.once('exit', finish);
      killer.once('error', () => {
        fallbackKill();
        finish();
      });
    });
    return;
  }

  try {
    child.kill('SIGTERM');
  } catch {
    // Process may already be gone.
  }
}

async function stopChildren(children) {
  await Promise.all(children.map((child) => terminateChildProcess(child)));
}

async function main() {
  let settings;
  try {
    settings = parseWorkspaceArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`[start-workspace] ${error.message}`);
    console.error('');
    console.error(workspaceHelpText());
    process.exit(1);
  }

  if (settings.help) {
    console.log(workspaceHelpText());
    process.exit(0);
  }

  const plan = buildWorkspaceCommandPlan(settings);
  for (const line of renderWorkspaceDryRun(settings, plan)) {
    console.log(line);
  }

  if (settings.dryRun) {
    process.exit(0);
  }

  try {
    await assertWorkspaceBindsAvailable(settings);
  } catch (error) {
    console.error(`[start-workspace] ${error.message}`);
    process.exit(1);
  }

  const children = [];
  let shuttingDown = false;
  const shutdown = (reason, code = 0) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    console.log(`[start-workspace] stopping workspace: ${reason}`);
    void stopChildren(children).finally(() => process.exit(code));
  };

  process.on('SIGINT', () => shutdown('SIGINT', 130));
  process.on('SIGTERM', () => shutdown('SIGTERM', 143));

  const blockingSteps = plan.steps.filter((step) => step.blocking === true);
  const serviceSteps = plan.steps.filter((step) => step.blocking !== true);
  const portalSteps = serviceSteps.filter((step) => step.name === 'portal');
  const backendServiceSteps = serviceSteps.filter((step) => step.name !== 'portal');

  for (const step of blockingSteps) {
    try {
      await runBlockingStep(step);
    } catch (error) {
      console.error(`[start-workspace] ${error.message}`);
      if (step.failureHint) {
        console.error(`[start-workspace] ${step.failureHint}`);
      }
      process.exit(1);
    }
  }

  if (backendServiceSteps.length > 0) {
    const backendStepNames = new Set(backendServiceSteps.map((step) => step.name));
    try {
      await assertWorkspaceBindTargetsAvailable(
        workspaceBindTargets(settings).filter((target) => backendStepNames.has(target.name)),
      );
    } catch (error) {
      console.error(`[start-workspace] ${error.message}`);
      process.exit(1);
    }
  }

  for (const step of backendServiceSteps) {
    const child = spawnStep(step, children);
    child.on('error', (error) => {
      console.error(`[start-workspace] ${step.name} failed: ${error.message}`);
      shutdown(`${step.name} error`, 1);
    });
    child.on('exit', (code, signal) => {
      if (shuttingDown) {
        return;
      }
      if (signal || (code ?? 0) !== 0) {
        shutdown(`${step.name} exit`, code ?? 1);
      }
    });
  }

  if (portalSteps.length > 0) {
    try {
      await waitForWorkspaceHealthSurfaces(settings);
    } catch (error) {
      console.error(`[start-workspace] ${error.message}`);
      shutdown('health check failed', 1);
      return;
    }

    try {
      await assertWorkspaceBindTargetsAvailable(
        workspaceBindTargets(settings).filter((target) => target.name === 'portal'),
      );
    } catch (error) {
      console.error(`[start-workspace] ${error.message}`);
      shutdown('portal port preflight failed', 1);
      return;
    }
  }

  for (const step of portalSteps) {
    const child = spawnStep(step, children);
    child.on('error', (error) => {
      console.error(`[start-workspace] ${step.name} failed: ${error.message}`);
      shutdown(`${step.name} error`, 1);
    });
    child.on('exit', (code, signal) => {
      if (shuttingDown) {
        return;
      }
      if (signal || (code ?? 0) !== 0) {
        shutdown(`${step.name} exit`, code ?? 1);
      }
    });
  }

  if (portalSteps.length > 0) {
    try {
      await waitForPortalReady(settings);
      console.log('[start-workspace] application started successfully');
    } catch (error) {
      console.error(`[start-workspace] ${error.message}`);
      shutdown('portal readiness check failed', 1);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((error) => {
    console.error(`[start-workspace] ${error.message}`);
    process.exit(1);
  });
}
