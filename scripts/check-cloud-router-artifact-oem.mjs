#!/usr/bin/env node
/**
 * Verify that a built Cloud Router browser artifact belongs to the selected OEM.
 *
 * Packaging and container staging reuse fixed canonical dist paths, so a build
 * from another OEM can be picked up if the artifact runtime document and baked
 * public application token are not checked against the explicit binding.
 *
 * Authority: sdkwork-specs/OEM_DEPLOYMENT_SPEC.md §8,
 * sdkwork-specs/OEM_SURFACE_CONFIG_SPEC.md §5.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import {
  createApplicationAccessToken,
  PUBLIC_APP_ACCESS_TOKEN_KEY,
} from '../../sdkwork-specs/tools/app-access-token.mjs';
import {
  oemSurfaceConfigDirectory,
  oemSurfaceConfigFileName,
} from '../../sdkwork-specs/tools/oem-surface-config.mjs';
import { distContainsToken, parseEnv } from './check-cloud-router-oem-build.mjs';
import { resolveOemReleaseContext } from './oem-release-context.mjs';

const REPOSITORY_ROOT = path.resolve(import.meta.dirname, '..');

function parseArgs(argv) {
  const options = {
    dist: '',
    oemDomain: '',
    surfaceId: '',
    profileId: '',
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--help' || token === '-h') {
      options.help = true;
      continue;
    }
    if (token === '--dist' || token === '--oem-domain' || token === '--surface-id' || token === '--profile-id') {
      const value = String(argv[index + 1] ?? '').trim();
      if (!value) throw new Error(`${token} requires a value.`);
      const key = token === '--dist' ? 'dist'
        : token === '--oem-domain' ? 'oemDomain'
          : token === '--surface-id' ? 'surfaceId' : 'profileId';
      options[key] = value;
      index += 1;
      continue;
    }
    throw new Error(`Unsupported artifact OEM check option: ${token}`);
  }
  return options;
}

/**
 * Return every OEM isolation issue for one built browser artifact directory.
 * @param options - repository root, artifact directory, explicit OEM domain, surface/profile.
 * @returns array of human-readable issues; empty means the artifact is isolated and valid.
 */
export function checkArtifactOem({
  root = REPOSITORY_ROOT,
  distDir,
  oemDomain,
  surfaceId,
  profileId,
} = {}) {
  const issues = [];
  const rootDir = path.resolve(root);
  const resolvedDist = path.resolve(distDir);
  if (!existsSync(resolvedDist)) {
    return [`built artifact directory is missing: ${resolvedDist}`];
  }
  let context;
  try {
    context = resolveOemReleaseContext({ appRoot: rootDir, oemDomain });
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
  const runtimePath = path.join(resolvedDist, 'runtime-env.json');
  if (!existsSync(runtimePath)) {
    issues.push(`built artifact is missing runtime-env.json: ${resolvedDist}`);
  } else {
    let runtime;
    try {
      runtime = JSON.parse(readFileSync(runtimePath, 'utf8').replace(/^\uFEFF/u, ''));
    } catch (error) {
      issues.push(`runtime-env.json is unreadable: ${error instanceof Error ? error.message : String(error)}`);
      runtime = null;
    }
    if (runtime) {
      if (runtime.SDKWORK_OEM !== context.key) {
        issues.push(
          `runtime-env.json records SDKWORK_OEM=${runtime.SDKWORK_OEM || '<empty>'}, expected ${context.key} (${context.domain})`,
        );
      }
      if (runtime.SDKWORK_OEM_BINDING_SHA256 !== context.bindingSha256) {
        issues.push(
          `runtime-env.json binding digest does not match ${context.key}/${context.domain}`,
        );
      }
    }
  }
  if (surfaceId && profileId) {
    const [deploymentProfile, environment] = String(profileId).split('.');
    const configDir = oemSurfaceConfigDirectory(context.key, context.domain);
    const configName = oemSurfaceConfigFileName({
      domain: context.domain,
      surfaceId,
      profileId,
      format: 'vite',
    });
    const configPath = path.join(rootDir, ...configDir.split('/'), configName);
    let token = '';
    if (existsSync(configPath)) {
      const values = parseEnv(readFileSync(configPath, 'utf8'));
      token = String(values[PUBLIC_APP_ACCESS_TOKEN_KEY] ?? '').trim();
      if (!token) {
        issues.push(`OEM surface config has no ${PUBLIC_APP_ACCESS_TOKEN_KEY}: ${path.relative(rootDir, configPath)}`);
      }
    } else if (deploymentProfile && environment) {
      // The PC standalone development/production profiles are owned by the
      // application env generator rather than the domain surface-config set.
      // Derive the expected public token from the immutable binding instead of
      // falling back to another OEM's canonical carrier.
      let binding;
      try {
        binding = JSON.parse(
          readFileSync(path.join(rootDir, context.bindingPath), 'utf8').replace(/^\uFEFF/u, ''),
        );
      } catch (error) {
        issues.push(`OEM binding is unreadable: ${error instanceof Error ? error.message : String(error)}`);
        binding = null;
      }
      const surfaceBinding = binding?.surfaces?.[surfaceId];
      const envBinding = binding?.environments?.[environment];
      if (surfaceBinding?.deployApplicationId && envBinding) {
        token = createApplicationAccessToken({
          appId: String(surfaceBinding.deployApplicationId),
          tenantId: String(envBinding.tenantId ?? '100001'),
          organizationId: String(envBinding.organizationId ?? '0'),
          environment,
          deploymentProfile,
          runtimeTarget: String(surfaceBinding.runtimeTarget ?? 'browser').trim() || 'browser',
          ownershipScope: String(binding?.tokens?.ownershipScope ?? 'TENANT'),
          permissionScope: ['iam:self'],
        });
      } else {
        issues.push(`OEM surface config missing for ${context.domain} and binding has no ${surfaceId} anchor`);
      }
    }
    if (token && !distContainsToken(resolvedDist, token)) {
      issues.push(
        `built artifact does not contain the ${context.key}/${context.domain} public application token for ${surfaceId}/${profileId}`,
      );
    }
  }
  return issues;
}

function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) {
    console.log(`Usage: node scripts/check-cloud-router-artifact-oem.mjs --dist <dir> --oem-domain <domain> [options]

Options:
  --dist <dir>          Built browser artifact directory (contains runtime-env.json)
  --oem-domain <domain> Explicit OEM binding domain (required)
  --surface-id <id>     Surface id for the baked public token check
  --profile-id <id>     Profile id for the surface config (e.g. standalone.production)
  -h, --help            Show this help`);
    return 0;
  }
  if (!options.dist || !options.oemDomain) {
    throw new Error('--dist and --oem-domain are required');
  }
  const issues = checkArtifactOem({
    distDir: options.dist,
    oemDomain: options.oemDomain,
    surfaceId: options.surfaceId,
    profileId: options.profileId,
  });
  if (issues.length > 0) {
    for (const issue of issues) console.error(`[artifact-oem] ${issue}`);
    return 1;
  }
  console.log(
    `[artifact-oem] verified ${path.resolve(options.dist)} for ${options.oemDomain}`
    + `${options.surfaceId ? ` (${options.surfaceId}${options.profileId ? `/${options.profileId}` : ''})` : ''}`,
  );
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`[artifact-oem] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

export {
  parseArgs,
};
