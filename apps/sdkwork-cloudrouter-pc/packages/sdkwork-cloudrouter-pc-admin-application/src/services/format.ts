/**
 * Shared date + value formatting for the App Center surfaces.
 *
 * Lists, drawers, and detail inspectors print the same timestamps, so one
 * formatter keeps the absolute/relative shape and the empty placeholder
 * identical everywhere instead of each component re-implementing `toLocaleString`.
 */

/** Localized date + time, or the em-dash placeholder when absent/invalid. */
export function formatDateTime(value: string | undefined | null): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

/** Localized date only, or the em-dash placeholder when absent/invalid. */
export function formatDate(value: string | undefined | null): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

/**
 * Human package size from a decimal byte string.
 *
 * The wire carries sizes as decimal strings (int64 contract), so the value is
 * parsed only for display and never used for arithmetic elsewhere.
 */
export function formatBytes(value: string | undefined | null): string {
  if (!value) {
    return "—";
  }
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(size >= 10 ? 1 : 2)} ${units[unit]}`;
}
