/**
 * No-login cashier status projection.
 *
 * Re-opening a QR must show the truth: a paid link is success, an expired link
 * is a timeout, and only an unknown non-payable state is "not payable".
 */
import assert from 'node:assert/strict';
import test from 'node:test';

const {
  isCashierLinkGoneError,
  resolveCashierPhaseFromView,
} = await import(
  '../packages/sdkwork-cloudrouter-h5-orders/src/anonymousPaymentLaunch.ts'
);

test('a payable view is ready and a paid view is success', () => {
  assert.equal(resolveCashierPhaseFromView({ payable: true, status: 'pending_payment' }), 'ready');
  assert.equal(resolveCashierPhaseFromView({ payable: false, status: 'paid' }), 'paid');
  assert.equal(resolveCashierPhaseFromView({ payable: false, status: 'refunded' }), 'paid');
  assert.equal(resolveCashierPhaseFromView({ payable: false, status: 'fulfilled' }), 'paid');
});

test('expired, cancelled and unknown unpaid states stay distinct', () => {
  assert.equal(resolveCashierPhaseFromView({ payable: false, status: 'expired' }), 'expired');
  assert.equal(resolveCashierPhaseFromView({ payable: false, status: 'timeout' }), 'expired');
  assert.equal(resolveCashierPhaseFromView({ payable: false, status: 'cancelled' }), 'cancelled');
  assert.equal(resolveCashierPhaseFromView({ payable: false, status: 'closed' }), 'cancelled');
  assert.equal(resolveCashierPhaseFromView({ payable: false, status: 'unknown' }), 'not_payable');
});

test('a 404 cashier link is reported as a dead link, not a creation failure', () => {
  // The backend collapses unknown, tampered and expired tokens to 404 so the
  // cashier cannot be used to enumerate orders. The page still distinguishes
  // that outcome from a transient/creation failure and asks for a new QR.
  assert.equal(isCashierLinkGoneError({ code: 40401 }), true);
  assert.equal(isCashierLinkGoneError({ status: 404 }), true);
  assert.equal(isCashierLinkGoneError({ statusCode: 404 }), true);
  assert.equal(isCashierLinkGoneError({ response: { status: 404 } }), true);
  assert.equal(isCashierLinkGoneError({ code: 40902 }), false);
  assert.equal(isCashierLinkGoneError(new Error('network down')), false);
  assert.equal(isCashierLinkGoneError(undefined), false);
});

