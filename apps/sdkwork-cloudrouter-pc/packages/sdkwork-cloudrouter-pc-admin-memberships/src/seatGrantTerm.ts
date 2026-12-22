/**
 * Adds a package's fixed billing duration (in days) to an instant.
 *
 * This mirrors the backend's paid membership term resolution, which adds the
 * package `duration_days` directly, so the operator preview shows the expiry
 * the server persists for the same package.
 */
export function addPackageTermDays(base: Date, durationDays: number): Date {
  const days = Number.isFinite(durationDays) ? Math.max(1, Math.trunc(durationDays)) : 1;
  return new Date(base.getTime() + days * 86_400_000);
}

/** Parses a backend timestamp as UTC even when it carries no zone suffix. */
export function parseBackendTimestamp(value: string | undefined): Date | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  let normalized = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
  // PostgreSQL `timestamptz::text` emits short offsets such as `+00` and up
  // to microsecond precision. Normalize both for browser/Node Date parsing:
  // appending `Z` to an existing `+00` produces an invalid `+00Z` timestamp.
  normalized = normalized.replace(/\.(\d{3})\d+/, '.$1');
  if (/[+-]\d{2}$/.test(normalized)) {
    normalized = `${normalized}:00`;
  }
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)) {
    normalized = `${normalized}Z`;
  }
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}
