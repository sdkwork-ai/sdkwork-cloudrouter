import type { MembershipsAdminTeamTermUnit } from './membershipsService';

export interface SeatGrantTermDraft {
  unit: MembershipsAdminTeamTermUnit;
  value: number;
}

/**
 * Derives the default calendar term from a package's fixed day count.
 *
 * The catalog stores a day count (`30`, `90`, `365`), but the operator surface
 * speaks in calendar months and years. A 365-day package becomes "1 year", a
 * 90-day package "3 months", and anything else stays a day count.
 */
export function defaultTermForPackage(durationDays: number): SeatGrantTermDraft {
  const days = Math.max(1, Math.trunc(durationDays));
  if (days >= 360 && days % 365 === 0) {
    return { unit: 'year', value: days / 365 };
  }
  if (days >= 25 && days % 30 === 0) {
    return { unit: 'month', value: days / 30 };
  }
  return { unit: 'day', value: days };
}

/**
 * Adds a calendar term to an instant using UTC month arithmetic.
 *
 * Month/year addition clamps to the last day of the target month (Jan 31 + 1
 * month = Feb 28/29), which is exactly what the backend does with `chrono`
 * `checked_add_months`. Keeping the same rule here means the previewed expiry
 * is the expiry the server persists.
 */
export function addCalendarTerm(
  base: Date,
  unit: MembershipsAdminTeamTermUnit,
  value: number,
): Date {
  const next = new Date(base.getTime());
  if (unit === 'day') {
    next.setUTCDate(next.getUTCDate() + value);
    return next;
  }
  const months = unit === 'year' ? value * 12 : value;
  const targetDay = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(targetDay, lastDay));
  return next;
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
