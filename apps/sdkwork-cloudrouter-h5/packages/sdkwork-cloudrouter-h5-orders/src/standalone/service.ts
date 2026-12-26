/**
 * Direct generated-SDK operations used by the standalone cashier entry.
 *
 * The entry receives the injected `SdkworkAppClient` from its bootstrap and
 * never constructs a client or raw HTTP transport itself.
 */
import type {
  CashierOrder,
  CashierPayment,
  CashierStatus,
  SdkworkAppClient,
} from '@sdkwork/order-app-sdk';

import type { AnonymousWireMethod } from '../anonymousPaymentLaunch.js';

export type StandaloneCashierView = CashierOrder & {
  readonly capabilityExpiresAt?: string;
};

export async function loadStandaloneCashier(
  client: SdkworkAppClient,
  token: string,
): Promise<StandaloneCashierView> {
  return (await client.orderCashier.cashier.retrieve(token)) as StandaloneCashierView;
}

export async function createStandaloneCashierPayment(
  client: SdkworkAppClient,
  token: string,
  paymentMethod: AnonymousWireMethod,
  authorization?: { readonly openid: string; readonly openidBinding: string },
): Promise<CashierPayment> {
  return client.orderCashier.cashier.payments.create(token, {
    paymentMethod,
    ...(authorization
      ? { openid: authorization.openid, openidBinding: authorization.openidBinding }
      : {}),
  });
}

export async function loadStandaloneCashierStatus(
  client: SdkworkAppClient,
  token: string,
): Promise<CashierStatus> {
  return client.orderCashier.cashier.status.retrieve(token);
}

export async function exchangeStandaloneLegacyCashierToken(
  client: SdkworkAppClient,
  orderId: string,
  outTradeNo: string,
): Promise<string> {
  const link = await client.orderCashier.cashier.links.create({ orderId, outTradeNo });
  const token = link?.token?.trim();
  if (!token) {
    throw new Error('Cashier link exchange returned no capability token.');
  }
  return token;
}

export async function resolveStandaloneOwnCashierOrderId(
  client: SdkworkAppClient,
  token: string,
): Promise<string | undefined> {
  const view = await loadStandaloneCashier(client, token);
  const orderId = view.orderId?.trim();
  if (!orderId) return undefined;
  try {
    const order = await client.orderOrders.orders.retrieve(orderId);
    const resolvedId = (order as { orderId?: string } | undefined)?.orderId?.trim();
    return resolvedId === orderId ? orderId : undefined;
  } catch {
    return undefined;
  }
}
