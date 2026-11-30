import type {
  CashierOrder,
  CashierPayment,
  CashierStatus,
  SdkworkAppClient,
} from '@sdkwork/order-app-sdk';

import type { AnonymousWireMethod } from './anonymousPaymentLaunch.js';
import { requireCloudRouterOrderAppClient } from './runtime.js';

export {
  CASHIER_TOKEN_PREFIX,
  isCashierCapabilityToken,
} from './capabilityToken.js';
export {
  isCashierLinkGoneError,
  resolveAnonymousMethodOptions,
  resolveCashierLaunch,
  resolveCashierPhaseFromView,
} from './anonymousPaymentLaunch.js';
export type {
  AnonymousMethodOption,
  AnonymousWireMethod,
  CashierLaunch,
} from './anonymousPaymentLaunch.js';

/**
 * The cashier view plus the server-authoritative capability deadline.
 *
 * The generated client (`@sdkwork/order-app-sdk`) is rebuilt from
 * `order-app-api.openapi.json`, which now declares `capabilityExpiresAt`; until
 * this workspace regenerates it, the field is carried by this local extension so
 * the page can stop at the instant the session stops being payable instead of
 * counting down the (longer) order window.
 */
export type AnonymousCashierView = CashierOrder & {
  readonly capabilityExpiresAt?: string;
};

/** Loads the anonymous cashier view. */
export async function loadAnonymousCashier(token: string): Promise<AnonymousCashierView> {
  const client: SdkworkAppClient = requireCloudRouterOrderAppClient();
  return (await client.orderCashier.cashier.retrieve(token)) as AnonymousCashierView;
}

/**
 * Exchanges a legacy token-less cashier link for a capability token.
 *
 * Older QR codes carry `{base}/cashier/{orderId}?scene=..&outTradeNo=..`. The
 * order service verifies that the trade number matches the order (or its latest
 * payment attempt) and mints a short-lived token, so an already-issued link
 * opens the no-login cashier instead of the login wall.
 *
 * @param orderId - order primary key from the legacy path segment.
 * @param outTradeNo - merchant trade number from the legacy query string.
 * @returns the signed capability token.
 */
export async function resolveLegacyCashierToken(
  orderId: string,
  outTradeNo: string,
): Promise<string> {
  const client: SdkworkAppClient = requireCloudRouterOrderAppClient();
  const link = await client.orderCashier.cashier.links.create({ orderId, outTradeNo });
  const token = link?.token?.trim();
  if (!token) {
    throw new Error('Cashier link exchange returned no capability token.');
  }
  return token;
}

/** Creates a payment for the anonymous cashier. */
export async function createAnonymousCashierPayment(
  token: string,
  paymentMethod: AnonymousWireMethod,
  authorization?: { readonly openid: string; readonly openidBinding: string },
): Promise<CashierPayment> {
  const client: SdkworkAppClient = requireCloudRouterOrderAppClient();
  return client.orderCashier.cashier.payments.create(token, {
    paymentMethod,
    ...(authorization
      ? { openid: authorization.openid, openidBinding: authorization.openidBinding }
      : {}),
  });
}

/** Reads the anonymous cashier payment status. */
export async function loadAnonymousCashierStatus(token: string): Promise<CashierStatus> {
  const client: SdkworkAppClient = requireCloudRouterOrderAppClient();
  return client.orderCashier.cashier.status.retrieve(token);
}

/**
 * Resolves the signed-in cashier order behind a scanned capability token.
 *
 * A scanned QR must stay payable without signing in, so the anonymous page is
 * always a valid destination. When the browser already has a session and the
 * order belongs to that user, the signed-in cashier is the better surface: it
 * can use balance, show the payer's own order, and keep the order-center links.
 * A 404/403 from the owner-scoped retrieve means "not this user's order", which
 * is the ordinary proxy-payment case and falls back to the anonymous page.
 */
export async function resolveOwnCashierOrderId(token: string): Promise<string | undefined> {
  const view = await loadAnonymousCashier(token);
  const orderId = view.orderId?.trim();
  if (!orderId) {
    return undefined;
  }
  const client: SdkworkAppClient = requireCloudRouterOrderAppClient();
  try {
    const order = await client.orderOrders.orders.retrieve(orderId);
    const resolvedId = (order as { orderId?: string } | undefined)?.orderId?.trim();
    return resolvedId === orderId ? orderId : undefined;
  } catch {
    return undefined;
  }
}

/** True when a cashier order status means the payment settled. */
export function isCashierPaidStatus(status: string | undefined): boolean {
  const normalized = (status ?? '').trim().toLowerCase();
  return ['paid', 'fulfilled', 'completed', 'refunding', 'refunded'].includes(normalized);
}

/** True when the payment window is over because the order or trade expired. */
export function isCashierExpiredStatus(status: string | undefined): boolean {
  const normalized = (status ?? '').trim().toLowerCase();
  return ['expired', 'timeout', 'timed_out', 'timed-out'].includes(normalized);
}

/** True when a cashier order status is terminal and unpaid. */
export function isCashierClosedStatus(status: string | undefined): boolean {
  const normalized = (status ?? '').trim().toLowerCase();
  return ['cancelled', 'canceled', 'closed', 'expired', 'timeout', 'refund'].includes(normalized);
}
