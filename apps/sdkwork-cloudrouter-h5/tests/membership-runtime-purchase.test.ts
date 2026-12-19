import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signedIn: true,
  createCheckout: vi.fn(),
  createRechargeOrder: vi.fn(),
  listRechargePackages: vi.fn(),
  readRechargeSettings: vi.fn(),
  retrieveTokenBank: vi.fn(),
}));

vi.mock("@sdkwork/cloudrouter-h5-core/sdk", () => ({
  getCloudRouterH5CommerceServices: () => {
    throw new Error("not used by this behavior test");
  },
  hasCloudRouterCommerceSession: () => mocks.signedIn,
  selectCloudRouterOrganization: vi.fn(),
  toSdkworkAccountPointsFromMicro: (value: unknown) => Number(value ?? 0) / 1_000_000,
  unwrapSdkworkAccountResource: (value: unknown) =>
    (value as { data?: unknown } | null)?.data ?? value,
  unwrapSdkworkMembershipPageItems: (value: unknown) => {
    const data = (value as { data?: { items?: unknown[] } } | null)?.data;
    return Array.isArray(data?.items) ? data.items : [];
  },
  unwrapSdkworkMembershipResponse: (value: unknown) =>
    (value as { data?: unknown } | null)?.data ?? value,
}));

const { createCloudRouterMembershipRuntime } = await import(
  "../packages/sdkwork-cloudrouter-h5-membership/src/runtime.ts"
);

interface RuntimeFixtureOptions {
  info?: unknown;
  infoThrows?: boolean;
  status?: unknown;
  statusThrows?: boolean;
}

function createRuntime(options: RuntimeFixtureOptions = {}) {
  const infoRetrieve = options.infoThrows
    ? vi.fn().mockRejectedValue(new Error("info unavailable"))
    : vi.fn().mockResolvedValue(options.info ?? { code: 0, data: null });
  const statusRetrieve = options.statusThrows
    ? vi.fn().mockRejectedValue(new Error("status unavailable"))
    : vi.fn().mockResolvedValue(options.status ?? { code: 0, data: { active: false, planRank: 0 } });
  const services = {
    account: {
      tokenBank: {
        account: {
          retrieve: mocks.retrieveTokenBank,
        },
      },
    },
    couponRecharge: {},
    iamApp: {},
    membership: {
      memberships: {
        current: {
          retrieve: infoRetrieve,
          status: { retrieve: statusRetrieve },
        },
      },
    },
    membershipApp: {},
    membershipCheckout: {
      createCheckout: mocks.createCheckout,
      getCheckoutStatus: vi.fn(),
    },
    order: {},
    tokenBankRecharge: {
      createOrder: mocks.createRechargeOrder,
      listPackages: mocks.listRechargePackages,
      readSettings: mocks.readRechargeSettings,
    },
  };
  const runtime = createCloudRouterMembershipRuntime(services as never);
  return { infoRetrieve, runtime, statusRetrieve };
}

beforeEach(() => {
  mocks.signedIn = true;
  mocks.createCheckout.mockReset();
  mocks.createCheckout.mockResolvedValue({
    amountCny: 58,
    cashierUrl: "https://cashier.test/order-h5",
    durationDays: 30,
    orderId: "order-h5",
    packageName: "标准会员·月卡",
    status: "pending",
    targetLevelName: "标准会员",
  });
  mocks.createRechargeOrder.mockReset();
  mocks.listRechargePackages.mockReset();
  mocks.readRechargeSettings.mockReset();
  mocks.retrieveTokenBank.mockReset();
});

describe("H5 membership runtime purchase action", () => {
  it("submits a fresh purchase for a member without an active subscription", async () => {
    const { runtime } = createRuntime();

    await expect(runtime.createMembershipOrder({
      packageId: 202,
      paymentMethod: "wechat_pay",
      targetPlanRank: 2,
    })).resolves.toMatchObject({
      cashierUrl: "https://cashier.test/order-h5",
      orderId: "order-h5",
      packageName: "标准会员·月卡",
      status: "pending",
      targetPlanName: "标准会员",
    });

    expect(mocks.createCheckout).toHaveBeenCalledWith({
      action: "purchase",
      packageId: 202,
      paymentMethod: "wechat_pay",
      paymentProduct: "mobile_cashier_h5",
    });
  });

  it("submits an upgrade when the target rank is above the active rank", async () => {
    const { runtime } = createRuntime({
      status: { code: 0, data: { active: true, planRank: 1 } },
      statusThrows: false,
      infoThrows: true,
    });

    await runtime.createMembershipOrder({
      packageId: 202,
      paymentMethod: "alipay",
      targetPlanRank: 2,
    });

    expect(mocks.createCheckout).toHaveBeenCalledWith({
      action: "upgrade",
      packageId: 202,
      paymentMethod: "alipay",
      paymentProduct: "mobile_cashier_h5",
    });
  });

  it("submits a renewal when the target rank is not above the active rank", async () => {
    const { runtime } = createRuntime({
      info: {
        code: 0,
        data: { membershipStatus: "active", planName: "标准会员", planRank: 2 },
      },
    });

    await runtime.createMembershipOrder({
      packageId: 202,
      paymentMethod: "wechat_pay",
      targetPlanRank: 2,
    });

    expect(mocks.createCheckout).toHaveBeenCalledWith({
      action: "renew",
      packageId: 202,
      paymentMethod: "wechat_pay",
      paymentProduct: "mobile_cashier_h5",
    });
  });

  it("fails closed instead of buying a fresh plan when both membership reads fail", async () => {
    const { runtime } = createRuntime({ infoThrows: true, statusThrows: true });

    await expect(runtime.createMembershipOrder({
      packageId: 202,
      paymentMethod: "wechat_pay",
      targetPlanRank: 2,
    })).rejects.toThrow("status unavailable");
    expect(mocks.createCheckout).not.toHaveBeenCalled();
  });

  it("creates the H5 Token Bank recharge with the selected package or custom amount", async () => {
    mocks.createRechargeOrder.mockResolvedValue({
      amountCny: 90,
      cashierUrl: "https://cashier.test/recharge-h5",
      orderId: "recharge-order-h5",
      points: 125_000_000,
      status: "pending",
    });
    const { runtime } = createRuntime();

    await expect(runtime.createRechargeOrder({
      packageId: "recharge-900",
      paymentMethod: "alipay",
    })).resolves.toEqual({
      amountCny: 90,
      cashierUrl: "https://cashier.test/recharge-h5",
      orderId: "recharge-order-h5",
      points: 125,
      status: "pending",
    });
    expect(mocks.createRechargeOrder).toHaveBeenCalledWith({
      packageId: "recharge-900",
      paymentMethod: "alipay",
      paymentProduct: "mobile_cashier_h5",
      source: "cloudrouter-h5-membership",
    });

    await runtime.createRechargeOrder({ amount: " 12.50 ", paymentMethod: "wechat_pay" });
    expect(mocks.createRechargeOrder).toHaveBeenLastCalledWith({
      amount: "12.50",
      paymentMethod: "wechat_pay",
      paymentProduct: "mobile_cashier_h5",
      source: "cloudrouter-h5-membership",
    });
  });

  it("reads the Token Bank balance in whole Compute Credits rather than raw micro-credits", async () => {
    mocks.retrieveTokenBank.mockResolvedValue({
      code: 0,
      data: { availableAmount: "250000000" },
    });
    const { runtime } = createRuntime();

    await expect(runtime.loadTokenBankBalance()).resolves.toBe(250);
  });

  it("converts the package grant from micro-credits once and leaves bonus credits whole", async () => {
    mocks.listRechargePackages.mockResolvedValue([
      {
        bonusPoints: 20,
        currencyCode: "CNY",
        grantAmount: 125_000_000,
        id: "recharge-900",
        points: 125_000_000,
        priceAmount: 90,
      },
    ]);
    const { runtime } = createRuntime();

    await expect(runtime.loadRechargePackages()).resolves.toEqual([
      {
        bonusPoints: 20,
        currencyCode: "CNY",
        id: "recharge-900",
        points: 125,
        priceAmount: 90,
      },
    ]);
  });

  it("preserves the base currency, points rate, and currency rates from the same exchange-rule settings", async () => {
    mocks.readRechargeSettings.mockResolvedValue({
      baseCurrencyCode: "CNY",
      basePointsPerCny: 10,
      currencyToCnyRates: { CNY: "1", USD: "7.5" },
    });
    const { runtime } = createRuntime();

    await expect(runtime.loadRechargeSettings()).resolves.toEqual({
      baseCurrencyCode: "CNY",
      basePointsPerCny: 10,
      currencyToCnyRates: { CNY: "1", USD: "7.5" },
    });
  });
});
