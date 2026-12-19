/**
 * Behavioral wiring tests for the Token Plan purchase and Token Bank top-up
 * modals. The host owns only the adapter to the order-owned checkout/recharge
 * dialogs, so these tests execute the adapter contract rather than matching
 * source text.
 *
 * @vitest-environment jsdom
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  capturedCheckout: null as null | Record<string, any>,
  capturedRecharge: null as null | Record<string, any>,
  capturedCoupon: null as null | Record<string, any>,
  walletController: { refresh: vi.fn() },
  membershipController: { refresh: vi.fn() },
  navigate: vi.fn(),
  couponService: { id: "coupon-service" },
  tokenBankRechargeService: { id: "token-bank-recharge-service" },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => (typeof fallback === "string" ? fallback : key),
  }),
}));

vi.mock("@sdkwork/membership-pc-subscription/catalog", () => ({
  SDKWORK_SUBSCRIPTION_I18N_KEYS: {
    checkout: {
      activationDescription: "activationDescription",
      activationTitle: "activationTitle",
      close: "close",
      completed: "completed",
      creatingPayment: "creatingPayment",
      expired: "expired",
      expiredDescription: "expiredDescription",
      expiresIn: "expiresIn",
      paymentUnavailableDescription: "paymentUnavailableDescription",
      paymentUnavailableTitle: "paymentUnavailableTitle",
      payByQr: "payByQr",
      price: "price",
      retry: "retry",
      scanPrompt: "scanPrompt",
      secureDescription: "secureDescription",
      secureTitle: "secureTitle",
      selectedPlan: "selectedPlan",
      title: "title",
    },
  },
}));

vi.mock("@sdkwork/membership-pc-membership", () => ({
  useSdkworkMembershipController: () => mocks.membershipController,
}));

vi.mock("@sdkwork/account-pc-wallet", () => ({
  useSdkworkWalletController: () => mocks.walletController,
}));

vi.mock("@sdkwork/ui-pc-react", () => ({
  Button: ({ children, ...props }: Record<string, any>) => (
    <button type="button" {...props}>{children}</button>
  ),
}));

vi.mock("@sdkwork/order-pc-checkout", () => ({
  SdkworkOrderCheckoutDialog: (props: Record<string, any>) => {
    mocks.capturedCheckout = props;
    return <div data-testid="order-checkout-dialog" />;
  },
}));

vi.mock("@sdkwork/order-pc-recharge", () => ({
  SdkworkPointsRechargeDialog: (props: Record<string, any>) => {
    mocks.capturedRecharge = props;
    return <div data-testid="points-recharge-dialog" />;
  },
  SdkworkCouponRedemptionDialog: (props: Record<string, any>) => {
    mocks.capturedCoupon = props;
    return <div data-testid="coupon-redemption-dialog" />;
  },
}));

vi.mock("@sdkwork/cloudroutes-pc-commons/domain-service-providers", () => ({
  getCloudRouterCouponRechargeService: () => mocks.couponService,
  getCloudRouterTokenBankRechargeService: () => mocks.tokenBankRechargeService,
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => mocks.navigate,
}));

vi.mock("../src/console-business/consoleBusinessNavigation.ts", () => ({
  useConsoleBusinessNavigation: () => ({ walletPath: "/console/wallet" }),
}));

vi.mock("../src/token-plan/tokenPlanNavigation.ts", () => ({
  navigateTokenPlanProtectedRoute: vi.fn(),
}));

vi.mock("motion/react", async () => {
  const React = await import("react");
  return {
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => (
      React.createElement(React.Fragment, null, children)
    ),
    motion: {
      button: ({ children, ...props }: Record<string, any>) => (
        React.createElement("button", props, children)
      ),
      div: ({ children, ...props }: Record<string, any>) => (
        React.createElement("div", props, children)
      ),
    },
  };
});

const {
  CloudRouterTokenPlanCheckoutModal,
  CloudRouterTokenPlanTokenBankPurchaseModal,
  CloudRouterTokenPlanRedeemModal,
} = await import("../src/token-plan/CloudRouterTokenPlanCommerceModal.tsx");

const plan = {
  id: "membership-super-monthly",
  membershipTierKey: "pro",
  name: "Pro monthly",
  originalPrice: "¥199",
  packageNumericId: 42,
  packagePeriodLabel: "Monthly",
  priceLabel: "¥99",
};

beforeEach(() => {
  mocks.capturedCheckout = null;
  mocks.capturedRecharge = null;
  mocks.capturedCoupon = null;
  mocks.walletController.refresh.mockReset();
  mocks.membershipController.refresh.mockReset();
  mocks.navigate.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("CloudRouterTokenPlanCheckoutModal", () => {
  it("forwards the selected plan and the order-owned purchase callbacks unchanged", async () => {
    const onClose = vi.fn();
    const onPaymentCompleted = vi.fn();
    const onPaymentStatus = vi.fn().mockResolvedValue({
      orderId: "ORDER-PLAN-1",
      status: "pending",
    });
    const onPurchase = vi.fn().mockResolvedValue({
      orderId: "ORDER-PLAN-1",
      qrCode: "https://cashier.test/s1.plan",
      status: "pending",
    });

    render(
      <CloudRouterTokenPlanCheckoutModal
        isOpen
        onClose={onClose}
        onPaymentCompleted={onPaymentCompleted}
        onPaymentStatus={onPaymentStatus}
        onPurchase={onPurchase}
        plan={plan}
      />,
    );

    expect(screen.getByTestId("order-checkout-dialog")).toBeTruthy();
    const captured = mocks.capturedCheckout;
    expect(captured).not.toBeNull();
    expect(captured?.isOpen).toBe(true);
    expect(captured?.onClose).toBe(onClose);
    expect(captured?.summary).toEqual({
      id: "membership-super-monthly",
      name: "Pro monthly",
      originalPriceLabel: "¥199",
      periodLabel: "Monthly",
      priceLabel: "¥99",
    });
    expect(captured?.driver.onPaymentCompleted).toBe(onPaymentCompleted);
    expect(captured?.driver.createPayment).toBe(onPurchase);

    await expect(captured?.driver.createPayment()).resolves.toMatchObject({
      orderId: "ORDER-PLAN-1",
      status: "pending",
    });
    expect(onPurchase).toHaveBeenCalledTimes(1);

    await expect(
      captured?.driver.getPaymentStatus({ orderId: "ORDER-PLAN-1", status: "pending" }),
    ).resolves.toMatchObject({ orderId: "ORDER-PLAN-1", status: "pending" });
    expect(onPaymentStatus).toHaveBeenCalledWith("ORDER-PLAN-1");
  });

  it("reports a failed probe without calling the status port when the order id is missing", async () => {
    const onPaymentStatus = vi.fn();
    render(
      <CloudRouterTokenPlanCheckoutModal
        isOpen
        onClose={vi.fn()}
        onPaymentStatus={onPaymentStatus}
        onPurchase={vi.fn()}
        plan={plan}
      />,
    );

    await expect(
      mocks.capturedCheckout?.driver.getPaymentStatus({ status: "pending" }),
    ).resolves.toMatchObject({ status: "failed" });
    expect(onPaymentStatus).not.toHaveBeenCalled();
  });

  it("does not expose a polling driver when the host did not provide a status query", () => {
    render(
      <CloudRouterTokenPlanCheckoutModal
        isOpen
        onClose={vi.fn()}
        onPurchase={vi.fn()}
        plan={plan}
      />,
    );

    expect(mocks.capturedCheckout?.driver.getPaymentStatus).toBeUndefined();
  });
});

describe("CloudRouterTokenPlanTokenBankPurchaseModal", () => {
  it("uses the Token Bank recharge service and refreshes the wallet after credited payment", async () => {
    render(
      <CloudRouterTokenPlanTokenBankPurchaseModal
        currentPoints={125}
        isOpen
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByTestId("points-recharge-dialog")).toBeTruthy();
    const captured = mocks.capturedRecharge;
    expect(captured?.service).toBe(mocks.tokenBankRechargeService);
    expect(captured?.currentPoints).toBe(125);
    expect(captured?.copy.completed).toBe("支付完成，Token Bank 额度已到账");
    expect(captured?.copy.title).toBe("购买 Token Bank 额度");

    await captured?.onCompleted();
    expect(mocks.walletController.refresh).toHaveBeenCalledTimes(1);
    expect(mocks.membershipController.refresh).not.toHaveBeenCalled();
  });
});

describe("CloudRouterTokenPlanRedeemModal", () => {
  it("refreshes membership for subscription benefits and the wallet for Token Bank credit", async () => {
    const { unmount } = render(
      <CloudRouterTokenPlanRedeemModal isOpen onClose={vi.fn()} />,
    );

    expect(screen.getByTestId("coupon-redemption-dialog")).toBeTruthy();
    expect(mocks.capturedCoupon?.service).toBe(mocks.couponService);

    await mocks.capturedCoupon?.onCompleted({ benefitKind: "subscription" });
    expect(mocks.membershipController.refresh).toHaveBeenCalledTimes(1);
    expect(mocks.walletController.refresh).not.toHaveBeenCalled();

    await mocks.capturedCoupon?.onCompleted({ benefitKind: "token_bank_credit" });
    expect(mocks.walletController.refresh).toHaveBeenCalledTimes(1);
    expect(mocks.membershipController.refresh).toHaveBeenCalledTimes(1);
    unmount();
  });
});
