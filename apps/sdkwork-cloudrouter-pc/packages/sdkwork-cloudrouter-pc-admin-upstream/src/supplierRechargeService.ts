import { createIdempotencyParams } from '@sdkwork/cloudroutes-pc-commons/idempotency';
import { getCloudRouterBackendSdkClient } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import type {
  CreateUpstreamSupplierRechargeOrderRequest,
  CreateUpstreamSupplierRechargeSubscriptionOrderRequest,
  RedeemUpstreamSupplierRechargeCouponRequest,
  UpstreamRechargeCouponRedemption,
  UpstreamRechargeOrder,
  UpstreamRechargeSubscriptionOrder,
  UpstreamRechargeSubscriptionPlans,
  UpstreamSupplierRechargeOverview,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';

/**
 * Reads a relay's live recharge balance and package catalog through the
 * management API. The browser never contacts the relay itself: the backend
 * resolves the supplier's API key and performs the API-key exchange.
 */
export async function getUpstreamSupplierRecharge(
  supplierId: string,
): Promise<UpstreamSupplierRechargeOverview> {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.recharge.retrieve(supplierId);
}

/**
 * Creates a recharge order on the relay. The package or custom amount is
 * quoted by the relay; this call returns the cashier link and QR payload.
 */
export async function createUpstreamSupplierRechargeOrder(
  supplierId: string,
  input: CreateUpstreamSupplierRechargeOrderRequest,
): Promise<UpstreamRechargeOrder> {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.recharge.orders.create(
    supplierId,
    input,
    createIdempotencyParams('upstream-supplier-recharge-order'),
  );
}

/** Polls one relay recharge order owned by the same API key. */
export async function getUpstreamSupplierRechargeOrder(
  supplierId: string,
  orderId: string,
): Promise<UpstreamRechargeOrder> {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.recharge.orders.retrieve(
    supplierId,
    orderId,
  );
}

/** Redeems a coupon code on the relay for the account behind this supplier. */
export async function redeemUpstreamSupplierRechargeCoupon(
  supplierId: string,
  input: RedeemUpstreamSupplierRechargeCouponRequest,
): Promise<UpstreamRechargeCouponRedemption> {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.recharge.coupons.redeem(
    supplierId,
    input,
    createIdempotencyParams('upstream-supplier-recharge-coupon'),
  );
}

/** Reads the subscription packages the relay offers to this API key owner. */
export async function listUpstreamSupplierRechargeSubscriptionPlans(
  supplierId: string,
): Promise<UpstreamRechargeSubscriptionPlans> {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.recharge.subscriptions.plans.retrieve(
    supplierId,
  );
}

/** Creates a subscription purchase order on the relay. */
export async function createUpstreamSupplierRechargeSubscriptionOrder(
  supplierId: string,
  input: CreateUpstreamSupplierRechargeSubscriptionOrderRequest,
): Promise<UpstreamRechargeSubscriptionOrder> {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.recharge.subscriptions.orders.create(
    supplierId,
    input,
    createIdempotencyParams('upstream-supplier-recharge-subscription'),
  );
}

/** Polls one subscription order owned by the same API key. */
export async function getUpstreamSupplierRechargeSubscriptionOrder(
  supplierId: string,
  orderId: string,
): Promise<UpstreamRechargeSubscriptionOrder> {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.recharge.subscriptions.orders.retrieve(
    supplierId,
    orderId,
  );
}

export const supplierRechargeService = {
  getUpstreamSupplierRecharge,
  createUpstreamSupplierRechargeOrder,
  getUpstreamSupplierRechargeOrder,
  redeemUpstreamSupplierRechargeCoupon,
  listUpstreamSupplierRechargeSubscriptionPlans,
  createUpstreamSupplierRechargeSubscriptionOrder,
  getUpstreamSupplierRechargeSubscriptionOrder,
};
