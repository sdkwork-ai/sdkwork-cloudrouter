#!/usr/bin/env node
/**
 * Verify that built Cloud Router browser bundles were produced from the
 * selected OEM's generated env configuration.
 *
 * A canonical default-brand build patched with another OEM's base URL still
 * embeds the default brand's public application token. The customer IAM server
 * rejects that pair with `40103 invalid or expired IAM access token`. This
 * gate checks the same domain-named env file the build consumed, the public
 * token claims, and the built runtime documents before deployment.
 *
 * Authority: sdkwork-specs/OEM_SURFACE_CONFIG_SPEC.md §5.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { OEM_BRAND_ASSET_FILES, resolveOemBrandAssets } from './lib/oem-brand-assets.mjs';
import {
  assertApplicationAccessToken,
  PUBLIC_APP_ACCESS_TOKEN_KEY,
} from '../../sdkwork-specs/tools/app-access-token.mjs';
import {
  oemSurfaceConfigDirectory,
  oemSurfaceConfigFileName,
  assertOemSurfaceConfigFile,
  verifyOemSurfaceConfigSetIntegrity,
} from '../../sdkwork-specs/tools/oem-surface-config.mjs';
import {
  readMaterialization,
  resolveReleaseOem,
} from '../../sdkwork-specs/tools/oem-binding.mjs';

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, '..');
const SUPPORTED_ENVIRONMENTS = ['development', 'test', 'staging', 'demo', 'production'];
const DEPLOYMENT_PROFILE = 'cloud';

function trim(value) {
  return String(value ?? '').trim();
}

function parseArgs(argv) {
  const options = {
    root: REPOSITORY_ROOT,
    oemDomain: '',
    environment: 'production',
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '-h' || token === '--help') {
      options.help = true;
      continue;
    }
    if (token === '--root' || token === '--oem-domain' || token === '--environment') {
      const value = trim(argv[index + 1]);
      if (!value) {
        throw new Error(`${token} requires a value.`);
      }
      const key = token === '--oem-domain' ? 'oemDomain'
        : token === '--environment' ? 'environment'
          : 'root';
      options[key] = value;
      index += 1;
      continue;
    }
    throw new Error(`Unsupported option: ${token}`);
  }
  options.root = path.resolve(options.root);
  return options;
}

function printHelp() {
  console.log(`Usage: node scripts/check-cloud-router-oem-build.mjs --oem-domain <domain> [options]

Verify that cloud production PC/H5 dist trees use the selected OEM's generated
env configuration and public application token.

Options:
  --root <dir>          Repository root (default: this repository)
  --oem-domain <domain> Explicit release OEM domain (required)
  --environment <name>  development|test|staging|demo|production (default production)
  -h, --help            Show this help
`);
}

function parseEnv(text) {
  const values = {};
  for (const rawLine of String(text ?? '').split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const separator = line.indexOf('=');
    if (separator <= 0) {
      continue;
    }
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/u, ''));
}

function relative(root, filePath) {
  return path.relative(root, filePath).replaceAll('\\', '/');
}

function environmentAlias(environment) {
  return environment === 'production' ? 'prod' : environment;
}

function distContainsToken(distPath, token) {
  const pending = [distPath];
  while (pending.length > 0) {
    const current = pending.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const entryPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        pending.push(entryPath);
        continue;
      }
      if (!/\.(?:js|mjs|html)$/u.test(entry.name)) {
        continue;
      }
      if (readFileSync(entryPath, 'utf8').includes(token)) {
        return true;
      }
    }
  }
  return false;
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

/**
 * A branded browser bundle must carry the selected OEM's artwork.
 *
 * An OEM with `etc/oem/<key>/brand/` overrides the shipped `public/` files;
 * every other OEM must still ship the untouched shipped fallback. Comparing
 * the built bytes catches a bundle built for one brand and re-labelled for
 * another.
 */
function assertOemBrandAssets({ root, selectedOem, surface, distPath, domain }) {
  const branding = resolveOemBrandAssets({ rootDir: root, oemKey: selectedOem.key });
  const overridden = new Map((branding?.assets ?? []).map((asset) => [asset.fileName, asset.sourcePath]));
  for (const asset of OEM_BRAND_ASSET_FILES) {
    const expectedSource = overridden.get(asset.fileName)
      ?? path.join(root, String(surface.root), 'public', ...asset.fileName.split('/'));
    if (!existsSync(expectedSource)) {
      throw new Error(
        `missing expected brand asset ${relative(root, expectedSource)} for OEM ${selectedOem.key}.`,
      );
    }
    const builtPath = path.join(distPath, ...asset.fileName.split('/'));
    if (!existsSync(builtPath)) {
      throw new Error(
        `${relative(root, distPath)} is missing ${asset.fileName}; the bundle was not built with OEM artwork. `
        + `Rebuild with --oem-domain ${domain}.`,
      );
    }
    if (sha256File(builtPath) !== sha256File(expectedSource)) {
      throw new Error(
        `${relative(root, builtPath)} does not carry the ${selectedOem.key} OEM brand asset `
        + `${relative(root, expectedSource)}; the bundle ships another brand's artwork. `
        + `Rebuild with --oem-domain ${domain} instead of reusing a sibling OEM build.`,
      );
    }
  }
}

function assertApiOrigins(runtime, expectedOrigin, label) {
  const cloudOrigins = Array.isArray(runtime.cloudApiBaseUrls) ? runtime.cloudApiBaseUrls : [];
  if (cloudOrigins.length === 0) {
    throw new Error(`${label}: runtime-env.json has no cloudApiBaseUrls; it was not produced by the OEM build.`);
  }
  for (const origin of cloudOrigins) {
    if (trim(origin).replace(/\/+$/u, '') !== expectedOrigin) {
      throw new Error(
        `${label}: runtime-env.json API origin ${origin} does not match the selected OEM API ${expectedOrigin}.`,
      );
    }
  }
  for (const [key, value] of Object.entries(runtime)) {
    if (!/(?:ApiBaseUrl|API_BASE_URL)$/u.test(key) || typeof value !== 'string') {
      continue;
    }
    for (const entry of value.split(/[;,]/u).map((item) => item.trim()).filter(Boolean)) {
      if (!/^https?:\/\//u.test(entry)) {
        continue;
      }
      if (entry.replace(/\/+$/u, '') !== expectedOrigin) {
        throw new Error(
          `${label}: runtime-env.json ${key} contains ${entry}, expected the selected OEM API ${expectedOrigin}.`,
        );
      }
    }
  }
}

function verifySurface({
  root,
  selectedOem,
  environment,
  surface,
  topologySpec,
}) {
  const profileId = `${DEPLOYMENT_PROFILE}.${environment}`;
  const domain = selectedOem.binding.brand.primaryDomain;
  const envBinding = selectedOem.binding.environments[environment];
  const apiOrigin = trim(envBinding.apiBaseUrl).replace(/\/+$/u, '');
  const applicationOrigin = trim(envBinding.applicationBaseUrl)
    || (Array.isArray(envBinding.publicHosts) && envBinding.publicHosts[0]
      ? `https://${trim(envBinding.publicHosts[0])}`
      : '');
  if (!applicationOrigin) {
    throw new Error(
      `OEM binding ${selectedOem.key} (${domain}) has no applicationBaseUrl or publicHosts for ${environment}; `
      + 'cannot verify the application entry URL.',
    );
  }
  const configDir = oemSurfaceConfigDirectory(selectedOem.key, domain);
  const configName = oemSurfaceConfigFileName({
    domain,
    surfaceId: surface.id,
    profileId,
    format: surface.format,
  });
  const configPath = path.join(root, ...configDir.split('/'), configName);
  if (!existsSync(configPath)) {
    throw new Error(
      `OEM env config missing: ${relative(root, configPath)}; run node <sdkwork-specs>/tools/oem-build-context.mjs `
      + `--root . --oem-domain ${domain} before building.`,
    );
  }
  const configContent = readFileSync(configPath, 'utf8');
  assertOemSurfaceConfigFile({
    rootDir: root,
    domain,
    surfaceId: surface.id,
    profileId,
    format: surface.format,
    content: configContent,
  });
  const values = parseEnv(configContent);
  const token = trim(values[PUBLIC_APP_ACCESS_TOKEN_KEY]);
  if (!token) {
    throw new Error(`OEM env config ${relative(root, configPath)} has no ${PUBLIC_APP_ACCESS_TOKEN_KEY}.`);
  }
  const surfaceBinding = selectedOem.binding.surfaces?.[surface.id];
  if (!surfaceBinding?.deployApplicationId) {
    throw new Error(`OEM binding ${selectedOem.key} has no anchor for surface ${surface.id}.`);
  }
  assertApplicationAccessToken(token, {
    appId: surfaceBinding.deployApplicationId,
    tenantId: envBinding.tenantId,
    organizationId: envBinding.organizationId,
    environment,
    deploymentProfile: DEPLOYMENT_PROFILE,
    runtimeTarget: surface.runtimeTarget,
    ownershipScope: selectedOem.binding.tokens?.ownershipScope,
  });

  const applicationUrlKeys = new Set();
  for (const topologySurface of Object.values(topologySpec?.surfaces ?? {})) {
    if (trim(topologySurface?.connectivityPlane) !== 'application') continue;
    for (const key of [topologySurface.httpUrlEnv, topologySurface.clientHttpEnv]) {
      if (trim(key)) applicationUrlKeys.add(trim(key));
    }
  }
  for (const key of Object.keys(surface.bindings ?? {})) {
    if (/(?:APPLICATION_.*_(?:PUBLIC|BACKEND|OPEN)_HTTP_URL|WEB_PUBLIC_HTTP_URL)$/u.test(key)) {
      applicationUrlKeys.add(key);
    }
  }
  let matchedApplicationOrigin = false;
  for (const key of applicationUrlKeys) {
    if (values[key] === undefined) continue;
    if (trim(values[key]).replace(/\/+$/u, '') !== applicationOrigin) {
      throw new Error(
        `${relative(root, configPath)} ${key}=${values[key]} does not match the selected OEM application entry `
        + `${applicationOrigin}. The build is using another OEM's env file.`,
      );
    }
    matchedApplicationOrigin = true;
  }
  if (!matchedApplicationOrigin) {
    throw new Error(
      `${relative(root, configPath)} has no application entry URL for ${environment}; re-materialize the OEM `
      + `env config for ${domain}.`,
    );
  }

  const alias = environmentAlias(environment);
  const distPath = path.join(root, String(surface.root), 'dist', DEPLOYMENT_PROFILE, alias);
  const runtimePath = path.join(distPath, 'runtime-env.json');
  if (!existsSync(runtimePath)) {
    throw new Error(
      `missing built runtime env ${relative(root, runtimePath)}; build with `
      + `node <sdkwork-specs>/tools/build-browser-client.mjs --root . --architecture ${surface.id.endsWith('-pc') ? 'pc' : 'h5'} `
      + `--environment ${alias} --deployment-profile ${DEPLOYMENT_PROFILE} --oem-domain ${domain}`,
    );
  }
  const runtime = readJson(runtimePath);
  if (runtime.deploymentProfile !== DEPLOYMENT_PROFILE
    || runtime.environment !== environment
    || runtime.profileId !== profileId) {
    throw new Error(`${relative(root, runtimePath)} is not ${profileId}.`);
  }
  const recordedOem = trim(runtime.SDKWORK_OEM);
  if (recordedOem !== selectedOem.key) {
    throw new Error(
      `${relative(root, runtimePath)} records SDKWORK_OEM=${recordedOem || '<empty>'}, expected ${selectedOem.key}. `
      + `Rebuild with --oem-domain ${domain}; do not rebind a canonical ${recordedOem || 'default'} build.`,
    );
  }
  if (trim(runtime.SDKWORK_OEM_BINDING_SHA256) !== selectedOem.digest) {
    throw new Error(
      `${relative(root, runtimePath)} binding digest does not match the selected OEM binding ${selectedOem.key}. `
      + `Re-materialize and rebuild with --oem-domain ${domain}.`,
    );
  }
  assertApiOrigins(runtime, apiOrigin, relative(root, runtimePath));
  if (!distContainsToken(distPath, token)) {
    throw new Error(
      `${relative(root, distPath)} does not contain the ${selectedOem.key} public application token from `
      + `${relative(root, configPath)}. It was built from another OEM env file; rebuild with `
      + `--oem-domain ${domain} instead of rebinding or reusing a canonical build.`,
    );
  }
  assertOemBrandAssets({ root, selectedOem, surface, distPath, domain });
  return {
    configPath: relative(root, configPath),
    distPath: relative(root, distPath),
    surfaceId: surface.id,
    tokenAppId: surfaceBinding.deployApplicationId,
  };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return 0;
  }
  if (!SUPPORTED_ENVIRONMENTS.includes(options.environment)) {
    throw new Error(`--environment must be one of ${SUPPORTED_ENVIRONMENTS.join(', ')}.`);
  }
  const root = options.root;
  const domain = trim(options.oemDomain) || trim(process.env.SDKWORK_OEM_DOMAIN);
  if (!domain) {
    throw new Error(
      'OEM domain required: pass --oem-domain <domain> (or SDKWORK_OEM_DOMAIN). Use the OEM env config under '
      + 'etc/oem/<key>/config/<domain>/; the catalog default is never a deployment input.',
    );
  }
  const selectedOem = resolveReleaseOem({ rootDir: root, domain });
  verifyOemSurfaceConfigSetIntegrity({
    rootDir: root,
    domain: selectedOem.binding.brand.primaryDomain,
  });
  const materialization = readMaterialization(root);
  const topology = readJson(path.join(root, 'specs', 'topology.spec.json'));
  const viteSurfaces = (materialization?.surfaces ?? []).filter(
    (surface) => surface.format === 'vite' && (surface.id.endsWith('-pc') || surface.id.endsWith('-h5')),
  );
  if (viteSurfaces.length === 0) {
    throw new Error('No Vite PC/H5 surfaces are declared in etc/client-env.materialization.json.');
  }
  const results = viteSurfaces.map((surface) => verifySurface({
    root,
    selectedOem,
    environment: options.environment,
    surface,
    topologySpec: topology,
  }));
  for (const result of results) {
    console.log(
      `[oem-deploy] using OEM env config: ${result.configPath} `
      + `(surface=${result.surfaceId}, token app_id=${result.tokenAppId}); dist=${result.distPath}`,
    );
  }
  console.log(
    `[oem-deploy] verified ${selectedOem.key} (${selectedOem.binding.brand.primaryDomain}) `
    + `${DEPLOYMENT_PROFILE}.${options.environment}; ${results.length} browser surface(s).`,
  );
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`[oem-deploy] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

export {
  assertApiOrigins,
  assertOemBrandAssets,
  distContainsToken,
  environmentAlias,
  main,
  parseArgs,
  parseEnv,
  readJson,
  sha256File,
  verifySurface,
};
