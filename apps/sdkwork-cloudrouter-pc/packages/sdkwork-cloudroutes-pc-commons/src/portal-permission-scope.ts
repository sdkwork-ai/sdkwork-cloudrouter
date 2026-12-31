import { loadStoredAppSessionToken } from './app-session-token.ts';

const LEGACY_PERMISSION_CODE_REPLACEMENTS: Readonly<Record<string, string>> = {
  'cloudrouter:admin': 'cloudrouter.admin.access',
  'cloudrouter:console': 'cloudrouter.console.access',
};

/**
 * Server-projected standard role codes that imply the Cloud Router admin
 * domain even when an existing session row was materialized before the
 * Cloud Router IAM module catalog was federated into the IAM permission
 * catalog. The backend remains the authority for every API call; these
 * grants only keep the shell's permission hints from contradicting the
 * signed-in operator's role.
 */
const ADMIN_ROLE_PERMISSION_FALLBACKS: Readonly<Record<string, readonly string[]>> = {
  org_admin: ['cloudrouter.*'],
  platform_developer: ['cloudrouter.*'],
  platform_super_admin: ['*'],
  platform_system_admin: ['cloudrouter.*'],
};

const EMPTY_PERMISSION_SCOPE: readonly string[] = Object.freeze([]);
let cachedPermissionScope: readonly string[] = EMPTY_PERMISSION_SCOPE;

export function normalizePortalPermissionCode(permissionCode: string): string {
  const normalized = permissionCode.trim();
  return LEGACY_PERMISSION_CODE_REPLACEMENTS[normalized] ?? normalized;
}

export function readPortalPermissionScope(): readonly string[] {
  const context = loadStoredAppSessionToken()?.context;
  const permissionScope = context?.permissionScope;
  const roleCodes = context?.standardRoleCodes;
  const codes = new Set<string>();
  if (permissionScope?.length) {
    for (const code of permissionScope) {
      const normalized = normalizePortalPermissionCode(code);
      if (normalized) {
        codes.add(normalized);
      }
    }
  }
  if (roleCodes?.length) {
    for (const roleCode of roleCodes) {
      const granted = ADMIN_ROLE_PERMISSION_FALLBACKS[roleCode.trim().toLowerCase()];
      if (!granted) {
        continue;
      }
      for (const code of granted) {
        codes.add(code);
      }
    }
  }
  if (codes.size === 0) {
    return cachedPermissionScope.length === 0 ? cachedPermissionScope : (cachedPermissionScope = EMPTY_PERMISSION_SCOPE);
  }
  const next = [...codes];
  if (samePermissionScope(cachedPermissionScope, next)) {
    return cachedPermissionScope;
  }
  cachedPermissionScope = Object.freeze(next);
  return cachedPermissionScope;
}

function samePermissionScope(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((code, index) => code === right[index]);
}

/**
 * IAM role codes of the signed-in operator, as IAM resolved them.
 *
 * The admin console filters the AI-foundation catalogs by role, and a catalog
 * record names the roles allowed to see it. The codes therefore come from the
 * session context IAM already resolved for this session — never from a role
 * code the page invents. An unsigned-in or role-less session resolves to an
 * empty list, which callers translate into the catalog's "all data" view.
 */
export function readPortalRoleCodes(): readonly string[] {
  const roleCodes = loadStoredAppSessionToken()?.context?.standardRoleCodes;
  if (!roleCodes?.length) {
    return [];
  }
  return roleCodes
    .map((code) => code.trim())
    .filter((code) => code.length > 0);
}

function portalPermissionMatches(granted: string, required: string): boolean {
  const normalizedGranted = granted.trim().toLowerCase();
  const normalizedRequired = required.trim().toLowerCase();
  if (!normalizedGranted || !normalizedRequired) {
    return false;
  }
  if (normalizedGranted === '*' || normalizedGranted === normalizedRequired) {
    return true;
  }
  if (normalizedGranted.endsWith('.*')) {
    const prefix = normalizedGranted.slice(0, -2).replace(/\.$/, '');
    return normalizedRequired === prefix || normalizedRequired.startsWith(`${prefix}.`);
  }
  if (normalizedGranted.startsWith('*.')) {
    const action = normalizedGranted.slice(2).replace(/^\./, '');
    return normalizedRequired.endsWith(action)
      && normalizedRequired.split('.').at(-1) === action;
  }
  return false;
}

function hasPermissionInScope(grantedCodes: readonly string[], required: string): boolean {
  return grantedCodes.some((granted) => portalPermissionMatches(granted, required));
}

export function hasPortalPermission(
  requiredPermission: string,
  grantedScope: readonly string[] = readPortalPermissionScope(),
): boolean {
  return hasPermissionInScope(grantedScope, requiredPermission);
}

export function hasPortalAdminSurfaceAccess(
  grantedScope: readonly string[] = readPortalPermissionScope(),
): boolean {
  return (
    hasPortalPermission('cloudrouter.admin.access', grantedScope)
    || hasPortalPermission('cloudrouter.system.read', grantedScope)
    || hasPermissionInScope(grantedScope, '*')
  );
}
