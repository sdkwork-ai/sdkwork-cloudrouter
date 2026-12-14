/**
 * Cloud Router's thin adapter over the sdkwork-specs OEM surface-config standard.
 *
 * Authority: sdkwork-specs/OEM_SURFACE_CONFIG_SPEC.md.
 *
 * The adapter only finds the explicit domain argument and calls the standard
 * resolver/build-context. It never re-implements binding selection, domain
 * normalization, config naming, token generation, or validation.
 */

import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { prepareOemBuildContext } from '../../../sdkwork-specs/tools/oem-build-context.mjs';
import {
  normalizeOemDomain,
  OEM_DOMAIN_ENV,
  resolveReleaseOem,
} from '../../../sdkwork-specs/tools/oem-binding.mjs';

export const CLOUD_ROUTER_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
);

/**
 * Remove `--oem-domain` from an argv list before the owning script parses its
 * legacy option set. The returned domain is the explicit CLI value only; env
 * fallback is applied by `resolveCloudRouterOem`.
 * @param argv - original process argv
 * @returns the remaining argv and the explicit domain (or empty string)
 */
export function splitOemDomainArgs(argv = process.argv.slice(2)) {
  const args = [];
  let domain = '';
  for (let index = 0; index < argv.length; index += 1) {
    const token = String(argv[index]);
    if (token === '--') {
      continue;
    }
    if (token === '--oem-domain') {
      const value = String(argv[index + 1] ?? '').trim();
      if (!value) {
        throw new Error('--oem-domain requires a value.');
      }
      domain = value;
      index += 1;
      continue;
    }
    if (token.startsWith('--oem-domain=')) {
      const value = token.slice('--oem-domain='.length).trim();
      if (!value) {
        throw new Error('--oem-domain requires a value.');
      }
      domain = value;
      continue;
    }
    args.push(token);
  }
  return { args, domain };
}

/**
 * Resolve the selected release OEM for a Cloud Router script.
 * @param options - argv, environment, root, and whether the lane is a release/build
 * @returns null when no domain was supplied and the lane does not require one
 */
export function resolveCloudRouterOem({
  argv = process.argv.slice(2),
  env = process.env,
  rootDir = CLOUD_ROUTER_ROOT,
  required = false,
} = {}) {
  const { domain: explicitDomain } = splitOemDomainArgs(argv);
  const domain = explicitDomain || String(env?.[OEM_DOMAIN_ENV] ?? '').trim();
  if (!domain) {
    if (required) {
      throw new Error(
        'an online build or package requires an explicit OEM domain: '
        + 'pass --oem-domain <domain> (or set SDKWORK_OEM_DOMAIN). Use the generated OEM env config '
        + 'etc/oem/<key>/config/<domain>/<domain>.<surfaceId>.<profileId>.<env|json>; if it is missing, '
        + 'run node <sdkwork-specs>/tools/oem-build-context.mjs --root . --oem-domain <domain>. '
        + 'The catalog default is never a build or package selection.',
      );
    }
    return null;
  }
  const selected = resolveReleaseOem({ rootDir, domain, env });
  return {
    key: selected.key,
    domain: normalizeOemDomain(domain),
    digest: selected.digest,
    binding: selected.binding,
  };
}

/**
 * Materialize the standard OEM build context for the selected domain.
 * @param options - root and resolved OEM domain
 * @returns the standard build-context result, or null when no domain is selected
 */
export function prepareCloudRouterOemContext({
  rootDir = CLOUD_ROUTER_ROOT,
  domain = '',
} = {}) {
  if (!domain) return null;
  return prepareOemBuildContext({ rootDir, oemDomain: domain });
}

/**
 * Verify the standard OEM build context without rewriting files.
 * @param options - root and resolved OEM domain
 * @returns the standard build-context verification result, or null
 */
export function checkCloudRouterOemContext({
  rootDir = CLOUD_ROUTER_ROOT,
  domain = '',
} = {}) {
  if (!domain) return null;
  return prepareOemBuildContext({ rootDir, oemDomain: domain, check: true });
}

/**
 * Apply the OEM identity to a child-process environment bag.
 * @param env - base environment
 * @param oem - resolved OEM selection
 * @returns the environment for a child build
 */
export function oemBuildEnvironment(env, oem) {
  if (!oem) return env;
  return {
    ...env,
    SDKWORK_OEM: oem.key,
    [OEM_DOMAIN_ENV]: oem.domain,
    SDKWORK_OEM_BINDING_SHA256: oem.digest,
  };
}
