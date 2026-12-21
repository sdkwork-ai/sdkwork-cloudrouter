import assert from "node:assert/strict";
import { test } from "node:test";

import type { SdkworkOrderAppSdkClient } from "@sdkwork/cloudroutes-pc-commons/sdk-clients";

import {
  createCloudRouterCashierCheckoutDriver,
  isCloudRouterCashierPayable,
  isCloudRouterCashierSettled,
  loadCloudRouterCashierOrder,
  toCloudRouterCashierOrder,
  type CloudRouterCashierOrder,
} from "../packages/sdkwork-cloudrouter-pc-cashier/src/cashierService.ts";

interface FakeOrderClientCalls {
  paymentCreates: Array<{
    orderId: string;
    body: Record<string, unknown>;
    idempotencyKey?: string;
  }>;
  paymentSuccessReads: number;
  orderReads: number;
}

function createFakeOrderClient(input: {
  createPayment?: (call: {
    orderId: string;
    body: Record<string, unknown>;
    idempotencyKey?: string;
  }) => unknown;
  paymentPaid?: boolean | (() => boolean);
  latestOrder?: Record<string, unknown> | (() => unknown);
  retrieveOrder?: () => unknown;
} = {}) {
  const calls: FakeOrderClientCalls = {
    paymentCreates: [],
    paymentSuccessReads: 0,
    orderReads: 0,
  };
  let paid = false;
  const client = {
    orders: {
      async retrieve() {
        calls.orderReads += 1;
        if (input.retrieveOrder) {
          return input.retrieveOrder();
        }
        const latest = typeof input.latestOrder === "function"
          ? input.latestOrder()
          : input.latestOrder;
        return latest ?? sampleOrder();
      },
      payments: {
        async create(
          orderId: string,
          body: Record<string, unknown>,
          options?: { idempotencyKey?: string },
        ) {
          calls.paymentCreates.push({
            orderId,
            body,
            idempotencyKey: options?.idempotencyKey,
          });
          if (input.createPayment) {
            return input.createPayment({ orderId, body, idempotencyKey: options?.idempotencyKey });
          }
          return {
            paymentParams: {
              cashierUrl: "https://pay.test/cashier/ORDER-1",
              expiresAt: "2026-07-27T04:15:00.000Z",
              qrCodePayload: "weixin://wxpay/bizpayurl?pr=ORDER-1",
            },
          };
        },
      },
      paymentSuccess: {
        async retrieve() {
          calls.paymentSuccessReads += 1;
          if (typeof input.paymentPaid === "function") {
            paid = input.paymentPaid();
          } else if (input.paymentPaid !== undefined) {
            paid = input.paymentPaid;
          }
          return { paid, status: paid ? "paid" : "pending_payment" };
        },
      },
    },
  } as unknown as SdkworkOrderAppSdkClient;
  return { calls, client };
}

function sampleOrder(overrides: Partial<CloudRouterCashierOrder> = {}): CloudRouterCashierOrder {
  return {
    id: "ORDER-1",
    orderSn: "ORD-20260727-1",
    subject: "membership",
    status: "pending_payment",
    statusName: "Awaiting payment",
    totalAmount: "9900",
    currencyCode: "CNY",
    expireTime: "2026-07-27T04:30:00.000Z",
    ...overrides,
  };
}

test("cashier payment create maps the mocked provider payload and reuses one idempotency key", async () => {
  const { calls, client } = createFakeOrderClient();
  const driver = createCloudRouterCashierCheckoutDriver(sampleOrder(), {
    client,
    paymentMethod: "wechat_pay",
  });

  const first = await driver.createPayment();
  const second = await driver.createPayment();

  assert.equal(first.orderId, "ORDER-1");
  assert.equal(first.status, "pending");
  assert.equal(first.qrCode, "weixin://wxpay/bizpayurl?pr=ORDER-1");
  assert.equal(first.cashierUrl, "https://pay.test/cashier/ORDER-1");
  assert.equal(first.expiresAt, "2026-07-27T04:15:00.000Z");
  assert.equal(second.qrCode, first.qrCode);
  assert.equal(calls.paymentCreates.length, 2);
  assert.deepEqual(calls.paymentCreates.map((call) => call.body), [
    { paymentMethod: "wechat_pay" },
    { paymentMethod: "wechat_pay" },
  ]);
  assert.ok(calls.paymentCreates[0]?.idempotencyKey);
  assert.equal(calls.paymentCreates[1]?.idempotencyKey, calls.paymentCreates[0]?.idempotencyKey);
  assert.match(calls.paymentCreates[0]?.idempotencyKey ?? "", /^cloudrouter-cashier-payment:ORDER-1:wechat_pay-/u);
});

test("cashier payment create prefers the provider QR fields and falls back to the cashier URL", async () => {
  const { client } = createFakeOrderClient({
    createPayment: () => ({
      paymentParams: {
        cashierUrl: "https://pay.test/cashier/ORDER-1",
        qrCodeUrl: "weixin://wxpay/bizpayurl?pr=from-qr-url",
        qrCodePayload: "weixin://wxpay/bizpayurl?pr=from-payload",
      },
    }),
  });
  const driver = createCloudRouterCashierCheckoutDriver(sampleOrder(), { client });

  const payment = await driver.createPayment();
  assert.equal(payment.qrCode, "weixin://wxpay/bizpayurl?pr=from-payload");
  assert.equal(payment.expiresAt, "2026-07-27T04:30:00.000Z");

  const { client: fallbackClient } = createFakeOrderClient({
    createPayment: () => ({
      paymentParams: { cashierUrl: "https://pay.test/cashier/ORDER-1" },
    }),
  });
  const fallbackDriver = createCloudRouterCashierCheckoutDriver(sampleOrder(), {
    client: fallbackClient,
  });
  const fallbackPayment = await fallbackDriver.createPayment();
  assert.equal(fallbackPayment.qrCode, "https://pay.test/cashier/ORDER-1");
  assert.equal(fallbackPayment.cashierUrl, "https://pay.test/cashier/ORDER-1");
});

test("cashier polling keeps the provider attempt deadline instead of widening to the order window", async () => {
  const { calls, client } = createFakeOrderClient({ paymentPaid: false });
  const driver = createCloudRouterCashierCheckoutDriver(sampleOrder(), { client });

  await driver.createPayment();
  const polled = await driver.getPaymentStatus();

  assert.equal(polled.status, "pending");
  assert.equal(polled.expiresAt, "2026-07-27T04:15:00.000Z");
  assert.equal(calls.paymentSuccessReads, 1);
  assert.equal(calls.orderReads, 1);
});

test("cashier polling completes once when the mocked provider webhook has settled the order", async () => {
  let paid = false;
  const { calls, client } = createFakeOrderClient({ paymentPaid: () => paid });
  let settledCallbacks = 0;
  const driver = createCloudRouterCashierCheckoutDriver(sampleOrder(), {
    client,
    onSettled: () => {
      settledCallbacks += 1;
    },
  });

  await driver.createPayment();
  assert.equal((await driver.getPaymentStatus()).status, "pending");

  paid = true;
  const first = await driver.getPaymentStatus();
  const second = await driver.getPaymentStatus();

  assert.equal(first.status, "completed");
  assert.equal(first.qrCode, undefined);
  assert.equal(second.status, "completed");
  assert.equal(settledCallbacks, 1);
  assert.equal(calls.paymentSuccessReads, 3);
  assert.equal(calls.orderReads, 1, "a settled payment must not need an order refresh");
});

test("cashier polling reports a cancelled or expired order as failed", async () => {
  for (const [status, expected] of [
    ["cancelled", "failed"],
    ["expired", "failed"],
    ["failed", "failed"],
    // A membership order can be `paid` before its fulfillment milestone is
    // recorded; the probe stays false, so the cashier must keep waiting.
    ["paid", "pending"],
    ["fulfilled", "completed"],
  ] as const) {
    const { client } = createFakeOrderClient({
      paymentPaid: false,
      latestOrder: sampleOrder({ status }),
    });
    const driver = createCloudRouterCashierCheckoutDriver(sampleOrder(), { client });

    const polled = await driver.getPaymentStatus();

    assert.equal(polled.status, expected, `order status ${status}`);
  }
});

test("cashier polling waits for fulfillment before reporting a paid membership order complete", async () => {
  let paid = false;
  const { client } = createFakeOrderClient({
    paymentPaid: () => paid,
    latestOrder: sampleOrder({ status: "paid" }),
  });
  const driver = createCloudRouterCashierCheckoutDriver(sampleOrder(), { client });

  // Payment recorded on the order, but the payment-success probe (which the
  // server keeps false until the membership fulfillment milestone exists)
  // still reports unpaid: keep the cashier pending.
  assert.equal((await driver.getPaymentStatus()).status, "pending");

  paid = true;
  assert.equal((await driver.getPaymentStatus()).status, "completed");
});

test("cashier polling stays pending when the order refresh is temporarily unavailable", async () => {
  const { client } = createFakeOrderClient({
    paymentPaid: false,
    latestOrder: () => {
      throw new Error("temporary order read failure");
    },
  });
  const driver = createCloudRouterCashierCheckoutDriver(sampleOrder(), { client });

  await driver.createPayment();
  const polled = await driver.getPaymentStatus();

  assert.equal(polled.status, "pending");
  assert.equal(polled.expiresAt, "2026-07-27T04:15:00.000Z");
});

test("cashier refuses to open a second provider trade for a settled or closed order", async () => {
  for (const [status, expected] of [
    ["paid", "completed"],
    ["fulfilled", "completed"],
    ["refunded", "completed"],
    ["pending_payment", "pending"],
    ["cancelled", "failed"],
    ["expired", "failed"],
  ] as const) {
    const { calls, client } = createFakeOrderClient();
    const driver = createCloudRouterCashierCheckoutDriver(sampleOrder({ status }), { client });

    const result = await driver.createPayment();

    assert.equal(result.status, expected, `order status ${status}`);
    if (status !== "pending_payment") {
      assert.equal(calls.paymentCreates.length, 0, `no provider call for ${status}`);
    } else {
      assert.equal(calls.paymentCreates.length, 1);
    }
  }
});

test("cashier order mapping validates the id and exposes payable versus settled states", () => {
  assert.equal(isCloudRouterCashierPayable(sampleOrder()), true);
  assert.equal(isCloudRouterCashierSettled(sampleOrder()), false);
  assert.equal(isCloudRouterCashierPayable(sampleOrder({ status: "paid" })), false);
  assert.equal(isCloudRouterCashierSettled(sampleOrder({ status: "paid" })), true);
  assert.throws(() => toCloudRouterCashierOrder({ status: "pending_payment" }), /orderId/u);

  const mapped = toCloudRouterCashierOrder({
    orderId: "ORDER-9",
    payableAmount: "2500",
    status: "pending_payment",
    subject: "token_bank_recharge",
  });
  assert.equal(mapped.id, "ORDER-9");
  assert.equal(mapped.orderSn, "ORDER-9");
  assert.equal(mapped.totalAmount, "2500");
  assert.equal(mapped.currencyCode, "CNY");
  assert.equal(mapped.statusName, "pending_payment");
});

test("cashier order mapping keeps the buyer's recorded payment method", () => {
  const mapped = toCloudRouterCashierOrder({
    orderId: "ORDER-10",
    totalAmount: "2500",
    status: "pending_payment",
    subject: "membership",
    paymentMethod: "alipay",
  });
  assert.equal(mapped.paymentMethod, "alipay");

  const noMethod = toCloudRouterCashierOrder({
    orderId: "ORDER-11",
    status: "pending_payment",
    subject: "membership",
  });
  assert.equal(noMethod.paymentMethod, undefined);
});

test("cashier payment continues with the order's chosen method instead of hard-coding wechat", async () => {
  const { calls, client } = createFakeOrderClient();
  const order = sampleOrder({ paymentMethod: "alipay" });
  const driver = createCloudRouterCashierCheckoutDriver(order, { client });

  await driver.createPayment();

  assert.deepEqual(calls.paymentCreates[0]?.body, { paymentMethod: "alipay" });
  assert.match(
    calls.paymentCreates[0]?.idempotencyKey ?? "",
    /^cloudrouter-cashier-payment:ORDER-1:alipay-/u,
  );

  // An explicit caller choice still wins over the order's recorded method.
  const { calls: explicitCalls, client: explicitClient } = createFakeOrderClient();
  const explicitDriver = createCloudRouterCashierCheckoutDriver(order, {
    client: explicitClient,
    paymentMethod: "wechat_pay",
  });
  await explicitDriver.createPayment();
  assert.deepEqual(explicitCalls.paymentCreates[0]?.body, { paymentMethod: "wechat_pay" });
});

test("loadCloudRouterCashierOrder reads through the generated SDK boundary", async () => {
  const { calls, client } = createFakeOrderClient();
  const loaded = await loadCloudRouterCashierOrder("ORDER-1", client);

  assert.equal(loaded.id, "ORDER-1");
  assert.equal(loaded.subject, "membership");
  assert.equal(calls.orderReads, 1);
});
