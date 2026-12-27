/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const paymentSdk = vi.hoisted(() => ({
  payments: {
    merchantBindings: {
      create: vi.fn(),
      delete: vi.fn(),
      list: vi.fn(async () => ({
        items: [{
          confirmationStatus: "confirmed",
          environment: "production",
          id: "binding-1",
          merchantId: "merchant-1",
          merchantName: "Acme Merchant",
          merchantNo: "mch-1",
          products: [{ productCode: "wechat_jsapi" }],
          providerAccountId: "pa-1",
          status: "active",
        }],
        pageInfo: { hasMore: false },
      })),
      update: vi.fn(),
    },
    methods: {
      list: vi.fn(async () => ({
        items: [{ displayName: "WeChat JSAPI", methodKey: "wechat_jsapi", providerCode: "wechat_pay", status: "active" }],
        pageInfo: { hasMore: false },
      })),
    },
    paymentApps: {
      create: vi.fn(),
      list: vi.fn(async () => ({
        items: [{
          appKind: "web_app",
          bindingCount: 1,
          createdAt: "2026-12-27T00:00:00Z",
          displayName: "Storefront",
          id: "pay-app-1",
          providerAppId: "wx-app-1",
          providerCode: "wechat_pay",
          sourceId: "410000000000000001",
          sourceKind: "deploy_application",
          status: "active",
          updatedAt: "2026-12-27T00:00:00Z",
          version: "1",
        }],
        pageInfo: { hasMore: false },
      })),
    },
    paymentMerchants: {
      list: vi.fn(async () => ({
        items: [{
          accountMode: "direct",
          accountNo: "wechat-prod",
          accountName: "WeChat Production",
          createdAt: "2026-12-27T00:00:00Z",
          displayName: "WeChat Production",
          environment: "production",
          id: "merchant-1",
          merchantNo: "mch-1",
          providerAccountId: "pa-1",
          providerCode: "wechat_pay",
          settledCurrency: "CNY",
          settlementCurrency: "CNY",
          status: "active",
          updatedAt: "2026-12-27T00:00:00Z",
          version: "1",
        }],
        pageInfo: { hasMore: false },
      })),
    },
  },
}));

vi.mock("@sdkwork/cloudroutes-pc-commons/sdk-clients", () => ({
  getSdkworkPaymentBackendSdkClient: () => paymentSdk,
}));

import { ApplicationPaymentAssociationsDrawer } from "../src/components/ApplicationPaymentAssociationsDrawer";
import type { ApplicationIntegrationService } from "../src/types/application-integrations";
import type { ApplicationRecord } from "../src/types/application-catalog";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const deployApp: ApplicationRecord = {
  deployApplicationId: "410000000000000001",
  environment: "production",
  groupId: "deploy",
  id: "deploy-app-1",
  kind: "H5_WEB",
  name: "Storefront",
  ownershipScope: "TENANT",
};

describe("application payment associations drawer", () => {
  it("runs the one-click payment test as the application and renders the result", async () => {
    const testPaymentIntegration = vi.fn(async () => ({
      deployAppId: "deploy-app-1",
      environment: "production",
      finishedAt: "2026-12-27T12:00:01Z",
      startedAt: "2026-12-27T12:00:00Z",
      status: "passed" as const,
      steps: [
        { key: "access-token" as const, status: "passed" as const, summary: "issued" },
        { key: "payment" as const, status: "passed" as const, summary: "payment ok" },
      ],
      token: { ownershipScope: "TENANT" },
    }));
    const service = { testPaymentIntegration } as unknown as ApplicationIntegrationService;

    render(
      <ApplicationPaymentAssociationsDrawer
        appKind="H5_WEB"
        applicationName="Storefront"
        deployApp={deployApp}
        deployApplicationId="410000000000000001"
        environment="production"
        onClose={() => undefined}
        testService={service}
      />,
    );

    const button = await screen.findByRole("button", { name: "一键测试支付" });
    fireEvent.click(button);

    await waitFor(() => expect(testPaymentIntegration).toHaveBeenCalledTimes(1));
    expect(testPaymentIntegration).toHaveBeenCalledWith({
      application: deployApp,
      deployAppId: "deploy-app-1",
      deployApplicationId: "410000000000000001",
      environment: "production",
    });
    expect(await screen.findByText("应用集成一键测试通过。")).toBeTruthy();
    expect(document.querySelector("[data-test-step='payment']")?.getAttribute("data-test-step-status"))
      .toBe("passed");
  });
});
