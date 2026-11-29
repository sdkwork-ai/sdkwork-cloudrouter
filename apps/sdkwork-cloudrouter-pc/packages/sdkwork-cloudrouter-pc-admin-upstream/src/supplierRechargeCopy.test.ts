import { describe, expect, it } from 'vitest';
import {
  MICRO_UNITS_PER_CREDIT,
  formatRechargeBalance,
  formatRechargeMoney,
  formatRechargePoints,
  rechargeOrderIsOpen,
  rechargeOrderStatusKey,
  rechargePointsUnitLabelKey,
  resolveRechargeBalanceUnit,
} from './supplierRechargeCopy';

/** Minimal i18next stand-in: echoes unknown keys like the real runtime. */
function translateEchoingKeys(bundle: Record<string, string>) {
  return (key: string) => bundle[key] ?? key;
}

/**
 * Guards the relay recharge dialog's presentation rules.
 *
 * The dialog renders relay-owned values, so the failure modes worth pinning are
 * the ones that would show an operator a wrong amount or a raw enum value: a
 * non-numeric amount must stay reviewable, ledger micro units must be divided
 * exactly once, terminal statuses must stop polling, and unknown status or unit
 * vocabulary must degrade to copy instead of leaking.
 */
describe('relay recharge copy', () => {
  it('renders a major-unit amount with two fraction digits', () => {
    const formatted = formatRechargeMoney('10.00', 'CNY');
    expect(formatted).toMatch(/10[.,]00/);
    expect(formatted).toMatch(/¥|CNY|元/);
  });

  it('falls back to the raw amount when the relay sends a non-numeric value', () => {
    expect(formatRechargeMoney('not-a-number', 'CNY')).toBe('not-a-number CNY');
  });

  it('divides the ledger micro unit exactly once for every credits amount', () => {
    // Regression: the dialog used to render the raw micro integer, so a
    // 100-credit package showed as 100,000,000 credits.
    expect(formatRechargePoints(100 * MICRO_UNITS_PER_CREDIT, 'credits')).toBe('100 credits');
    expect(formatRechargePoints(MICRO_UNITS_PER_CREDIT, 'credits')).toBe('1 credits');
    expect(formatRechargePoints(150_000_000, 'credits')).toBe('150 credits');
    expect(formatRechargePoints(0, '')).toBe('0');
    expect(formatRechargePoints(1, '')).toBe('0.000001');
  });

  it('formats the relay balance in the same unit as the packages', () => {
    expect(formatRechargeBalance('250000000', 'credits')).toBe('250 credits');
    expect(formatRechargeBalance('0', 'credits')).toBe('0 credits');
    // A malformed balance must stay readable instead of becoming NaN/0.
    expect(formatRechargeBalance('n/a', 'credits')).toBe('n/a credits');
    expect(formatRechargeBalance('  ', '')).toBe('');
  });

  it('stops polling for terminal relay statuses only', () => {
    for (const status of ['paid', 'failed', 'cancelled', 'CANCELED']) {
      expect(rechargeOrderIsOpen(status)).toBe(false);
    }
    for (const status of ['pending', 'pending_payment', 'processing', '']) {
      expect(rechargeOrderIsOpen(status)).toBe(true);
    }
  });

  it('maps order statuses onto dialog copy keys and never leaks vendor vocabulary', () => {
    expect(rechargeOrderStatusKey('paid')).toBe(
      'admin.upstream.supplier.recharge.order.status.paid',
    );
    expect(rechargeOrderStatusKey('cancelled')).toBe(
      'admin.upstream.supplier.recharge.order.status.cancelled',
    );
    expect(rechargeOrderStatusKey('unknown-vendor-status')).toBe(
      'admin.upstream.supplier.recharge.order.status.pending',
    );
  });

  it('translates both the current Token Bank unit and the legacy points unit', () => {
    expect(rechargePointsUnitLabelKey('TOKEN_BANK')).toBe(
      'admin.upstream.supplier.recharge.unit.tokenBank',
    );
    expect(rechargePointsUnitLabelKey(' token_bank ')).toBe(
      'admin.upstream.supplier.recharge.unit.tokenBank',
    );
    expect(rechargePointsUnitLabelKey('POINTS')).toBe(
      'admin.upstream.supplier.recharge.unit.points',
    );
    expect(rechargePointsUnitLabelKey('积分')).toBeNull();
  });

  it('prefers the balance asset code over a mismatched catalog unit', () => {
    const t = translateEchoingKeys({
      'admin.upstream.supplier.recharge.unit.tokenBank': 'Compute Credits',
      'admin.upstream.supplier.recharge.unit.points': 'points',
    });
    // The balance says Token Bank; a stale catalog still says POINTS.
    expect(resolveRechargeBalanceUnit('TOKEN_BANK', 'POINTS', t)).toBe('Compute Credits');
    // An unrecognized balance unit falls back to the catalog unit.
    expect(resolveRechargeBalanceUnit('CREDITS', 'TOKEN_BANK', t)).toBe('Compute Credits');
    // Unknown vocabulary stays readable rather than rendering a raw i18n key.
    expect(resolveRechargeBalanceUnit('CREDITS', 'POINTS', t)).toBe('points');
  });
});
