/**
 * Online development (`pnpm prod`) OEM surface-config overlay.
 *
 * The API build lane materializes the selected OEM's domain-named surface env
 * into the renderer `.env.<profile>` carrier. `prod` is a development surface
 * and must not rewrite those committed carriers, so its launcher points Vite
 * at the verified OEM carrier through the process environment instead:
 *
 *   SDKWORK_CLOUDROUTER_OEM_DEV_SURFACE_CONFIG_DIR  etc/oem/<key>/config/<domain>
 *   SDKWORK_CLOUDROUTER_OEM_DEV_PROFILE_ID          cloud.production
 *   SDKWORK_OEM_DOMAIN                              <domain>
 *
 * Each renderer reads only its own `<domain>.<surfaceId>.<profileId>.env`
 * file. That keeps the per-surface public application token (PC and H5 carry
 * different deploy-application anchors) with the renderer that owns it.
 */

import fs from 'node:fs';
import path from 'node:path';

import { loadEnvFile } from './merge-env-file.mjs';

export const OEM_DEV_SURFACE_CONFIG_DIR_ENV = 'SDKWORK_CLOUDROUTER_OEM_DEV_SURFACE_CONFIG_DIR';
export const OEM_DEV_PROFILE_ID_ENV = 'SDKWORK_CLOUDROUTER_OEM_DEV_PROFILE_ID';
export const OEM_DEV_DOMAIN_ENV = 'SDKWORK_OEM_DOMAIN';
/** Explicit cross-origin OEM online-dev switch: the browser calls this domain-only HTTPS edge directly. */
export const OEM_DEV_BROWSER_API_ORIGIN_ENV = 'SDKWORK_BROWSER_API_ORIGIN';

function trimmed(value) {
  return String(value ?? '').trim();
}

/**
 * Resolve the verified OEM surface env file for one browser renderer.
 *
 * Returns `null` when no OEM dev overlay is active. Any partially configured
 * overlay fails closed instead of silently falling back to the committed
 * default-brand carrier.
 *
 * @param {{ configDir?: string, env?: NodeJS.ProcessEnv }} [options]
 * @returns {string | null} absolute env file path
 */
export function resolveOemDevSurfaceEnvFile({ configDir, env = process.env } = {}) {
  const configDirectory = trimmed(env?.[OEM_DEV_SURFACE_CONFIG_DIR_ENV]);
  if (!configDirectory) {
    return null;
  }
  const domain = trimmed(env?.[OEM_DEV_DOMAIN_ENV]);
  const profileId = trimmed(env?.[OEM_DEV_PROFILE_ID_ENV]);
  if (!domain || !profileId) {
    throw new Error(
      `${OEM_DEV_SURFACE_CONFIG_DIR_ENV} requires ${OEM_DEV_DOMAIN_ENV} and `
      + `${OEM_DEV_PROFILE_ID_ENV} to identify the domain-named OEM surface config.`,
    );
  }
  const surfaceId = path.basename(path.resolve(configDir ?? process.cwd()));
  const filePath = path.join(
    path.resolve(configDirectory),
    `${domain}.${surfaceId}.${profileId}.env`,
  );
  if (!fs.existsSync(filePath)) {
    throw new Error(
      `OEM online-dev surface config is missing: ${filePath}. `
      + `Run node ../sdkwork-specs/tools/oem-build-context.mjs --root . --oem-domain ${domain}.`,
    );
  }
  return filePath;
}

/**
 * Read the OEM surface env overlay for one browser renderer.
 *
 * @param {{ configDir?: string, env?: NodeJS.ProcessEnv }} [options]
 * @returns {Record<string, string>} empty when no overlay is active
 */
export function readOemDevSurfaceEnv({ configDir, env = process.env } = {}) {
  const filePath = resolveOemDevSurfaceEnvFile({ configDir, env });
  if (!filePath) {
    return {};
  }
  return loadEnvFile(filePath);
}


/**
 * Resolve the explicit cross-origin browser API origin for an OEM online-dev
 * session. The value is only honored for the cloud.production OEM surface; it
 * must be a domain-only HTTPS origin equal to the selected OEM edge.
 *
 * @param {{ env?: NodeJS.ProcessEnv }} [options]
 * @returns {string} '' when same-origin fan-out is active
 */
export function resolveOemDevBrowserApiOrigin({ env = process.env } = {}) {
  const value = trimmed(env?.[OEM_DEV_BROWSER_API_ORIGIN_ENV]);
  if (!value) return '';
  if (trimmed(env?.[OEM_DEV_PROFILE_ID_ENV]) !== 'cloud.production') {
    throw new Error(
      `${OEM_DEV_BROWSER_API_ORIGIN_ENV} is only valid for the cloud.production OEM dev surface (pnpm prod -- --oem-domain <domain>).`,
    );
  }
  return value;
}
