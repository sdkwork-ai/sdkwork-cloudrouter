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
  const normalized = trimmed.includes('T') ? trimmed : `${trimmed.replace(' ', 'T')}Z`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}
