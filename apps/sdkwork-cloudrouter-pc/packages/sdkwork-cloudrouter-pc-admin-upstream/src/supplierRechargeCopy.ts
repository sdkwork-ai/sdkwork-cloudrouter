/**
 * Presentation helpers for the relay recharge dialog.
 *
 * They are pure so the dialog stays a rendering component and the amount,
 * credits, and status rules can be tested without React or the backend.
 */

/** Account ledger scale: one whole Compute Credit is one million micro units. */
export const MICRO_UNITS_PER_CREDIT = 1_000_000;

/** Formats a major-unit decimal string with the currency's Intl rules. */
export function formatRechargeMoney(amount: string, currencyCode: string): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) {
    return `${amount} ${currencyCode}`.trim();
  }
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currencyCode || 'CNY',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${amount} ${currencyCode}`.trim();
  }
}

/**
 * Formats an asset grant carried as integer **micro** units.
 *
 * The relay contract and the order catalog both carry the asset in the account
 * ledger's micro unit (1 Compute Credit = 1e6). Rendering the raw integer made
 * every amount a million times too large, so the conversion happens exactly
 * once here for the balance, the package grid, and the order summary.
 */
export function formatRechargePoints(microUnits: number, pointsUnit: string): string {
  const credits = microUnits / MICRO_UNITS_PER_CREDIT;
  const formatted = Number.isFinite(credits)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(credits)
    : String(microUnits);
  return pointsUnit ? `${formatted} ${pointsUnit}` : formatted;
}

/**
 * Formats a relay balance string that also arrives in micro units.
 *
 * A non-numeric balance stays reviewable instead of being silently turned into
 * `NaN` or `0`.
 */
export function formatRechargeBalance(amount: string, pointsUnit: string): string {
  const trimmed = amount.trim();
  const microUnits = Number(trimmed);
  if (trimmed === '' || !Number.isFinite(microUnits)) {
    return `${trimmed} ${pointsUnit}`.trim();
  }
  return formatRechargePoints(microUnits, pointsUnit);
}

/**
 * Metric-friendly label key for a relay order status.
 *
 * Unknown relay vocabulary degrades to `pending` so the dialog never renders a
 * raw enum value to an operator.
 */
export function rechargeOrderStatusKey(status: string): string {
  switch (status.trim().toLowerCase()) {
    case 'paid':
      return 'admin.upstream.supplier.recharge.order.status.paid';
    case 'failed':
      return 'admin.upstream.supplier.recharge.order.status.failed';
    case 'cancelled':
    case 'canceled':
      return 'admin.upstream.supplier.recharge.order.status.cancelled';
    default:
      return 'admin.upstream.supplier.recharge.order.status.pending';
  }
}

/** Whether an order still needs payment polling. */
export function rechargeOrderIsOpen(status: string): boolean {
  return !['paid', 'failed', 'cancelled', 'canceled'].includes(status.trim().toLowerCase());
}

/**
 * Resolves the display unit for the relay's credited asset.
 *
 * `TOKEN_BANK` is the unit this deployment's relays advertise (and the unit the
 * balance endpoint reports). `POINTS` stays mapped for older relays that
 * advertised the legacy asset, so a version skew never renders a raw acronym.
 */
export function rechargePointsUnitLabelKey(pointsUnit: string): string | null {
  switch (pointsUnit.trim().toUpperCase()) {
    case 'TOKEN_BANK':
      return 'admin.upstream.supplier.recharge.unit.tokenBank';
    case 'POINTS':
      return 'admin.upstream.supplier.recharge.unit.points';
    default:
      return null;
  }
}

/**
 * Resolves the unit label for a relay balance.
 *
 * The balance payload carries the asset code while the catalog carries
 * `pointsUnit`; prefer the balance's own code so a mismatched catalog cannot
 * relabel the wallet the operator is looking at.
 */
export function resolveRechargeBalanceUnit(
  balanceUnit: string,
  pointsUnit: string,
  translate: (key: string) => string | null | undefined,
): string {
  const candidates = [balanceUnit, pointsUnit];
  for (const candidate of candidates) {
    const key = rechargePointsUnitLabelKey(candidate);
    if (!key) {
      continue;
    }
    const label = translate(key);
    // i18next echoes the key when a bundle lacks it; never render that.
    if (label && label !== key) {
      return label;
    }
  }
  return balanceUnit.trim() || pointsUnit.trim();
}
