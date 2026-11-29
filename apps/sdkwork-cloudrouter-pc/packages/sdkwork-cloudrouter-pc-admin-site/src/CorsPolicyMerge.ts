/**
 * Pure CORS policy helpers for the admin console.
 *
 * The server is the authority for validation and merge (`CorsPolicyRuntime` in
 * `sdkwork-cloudrouter-http`); these helpers only power the live preview and
 * inline field feedback so an operator sees the merge before saving.
 */

export type CorsLayerSettings = {
  allowAllOrigins?: boolean;
  allowCredentials?: boolean;
  allowedOrigins: string[];
};

export type CorsOriginSource = 'deployment' | 'policyDefault' | 'environment';

export type CorsOriginEntry = {
  origin: string;
  source: CorsOriginSource;
};

export type CorsEffectivePreview = {
  allowAllOrigins: boolean;
  allowCredentials: boolean;
  entries: CorsOriginEntry[];
  origins: string[];
};

const HOST_WILDCARD = /^https?:\/\/(\*{1,2})\.([a-z0-9-]+\.)+[a-z]{2,}$/iu;

/** Returns `null` for a valid origin, otherwise a short operator-facing reason. */
export function validateCorsOrigin(origin: string): string | null {
  const value = origin.trim();
  if (!value) {
    return 'empty';
  }
  if (value !== origin) {
    return 'whitespace';
  }
  if (value.length > 2048) {
    return 'too-long';
  }
  if (value.includes('*')) {
    return HOST_WILDCARD.test(value) ? null : 'bad-wildcard';
  }
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return 'not-a-url';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return 'bad-scheme';
  }
  if (parsed.username || parsed.password) {
    return 'credentials';
  }
  if ((parsed.pathname && parsed.pathname !== '/') || parsed.search || parsed.hash) {
    return 'path';
  }
  if (!parsed.hostname) {
    return 'no-host';
  }
  return null;
}

/** Splits editor lines into trimmed, non-empty, de-duplicated origins. */
export { formatOriginLines, parseOriginLines } from './CorsOriginLines';

function normalizeOriginList(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const origins: string[] = [];
  for (const raw of values) {
    const origin = raw.trim();
    if (!origin || seen.has(origin)) {
      continue;
    }
    seen.add(origin);
    origins.push(origin);
  }
  return origins;
}

/** Lowercases scheme and host of an exact origin; leaves wildcards untouched. */
export function normalizeOriginForComparison(origin: string): string {
  const value = origin.trim();
  if (value.includes('*')) {
    return value.toLowerCase();
  }
  try {
    const parsed = new URL(value);
    const port = parsed.port ? `:${parsed.port}` : '';
    return `${parsed.protocol.toLowerCase()}//${parsed.hostname.toLowerCase()}${port}`;
  } catch {
    return value.toLowerCase();
  }
}

/**
 * Merges the deployment floor, the policy defaults and the current environment
 * override exactly like the server does: union, deployment first, de-duplicated.
 */
export function mergeCorsLayers(input: {
  deployment?: CorsLayerSettings | null;
  defaults?: CorsLayerSettings | null;
  environmentOverride?: CorsLayerSettings | null;
}): CorsEffectivePreview {
  const entries: CorsOriginEntry[] = [];
  const seen = new Set<string>();
  const push = (origin: string, source: CorsOriginSource) => {
    const key = normalizeOriginForComparison(origin);
    if (!key || seen.has(key)) {
      return;
    }
    seen.add(key);
    entries.push({ origin, source });
  };
  for (const origin of input.deployment?.allowedOrigins ?? []) {
    push(origin, 'deployment');
  }
  for (const origin of input.defaults?.allowedOrigins ?? []) {
    push(origin, 'policyDefault');
  }
  for (const origin of input.environmentOverride?.allowedOrigins ?? []) {
    push(origin, 'environment');
  }
  const allowAllOrigins =
    input.environmentOverride?.allowAllOrigins ??
    input.defaults?.allowAllOrigins ??
    input.deployment?.allowAllOrigins ??
    false;
  const allowCredentials =
    input.environmentOverride?.allowCredentials ??
    input.defaults?.allowCredentials ??
    input.deployment?.allowCredentials ??
    true;
  return {
    allowAllOrigins,
    allowCredentials,
    entries,
    origins: entries.map((entry) => entry.origin),
  };
}

/** Maps one editor layer to the wire shape (omitted flags mean "inherit"). */
export function toLayerPayload(
  origins: readonly string[],
  allowAllOrigins?: boolean,
  allowCredentials?: boolean,
): CorsLayerSettings {
  const payload: CorsLayerSettings = { allowedOrigins: normalizeOriginList(origins) };
  if (allowAllOrigins !== undefined) {
    payload.allowAllOrigins = allowAllOrigins;
  }
  if (allowCredentials !== undefined) {
    payload.allowCredentials = allowCredentials;
  }
  return payload;
}

/** Tri-state editor value: inherit the next layer, force on, or force off. */
export type InheritToggle = 'inherit' | 'on' | 'off';

export function toggleToFlag(toggle: InheritToggle): boolean | undefined {
  if (toggle === 'inherit') {
    return undefined;
  }
  return toggle === 'on';
}

export function flagToToggle(value: boolean | undefined): InheritToggle {
  if (value === undefined) {
    return 'inherit';
  }
  return value ? 'on' : 'off';
}
