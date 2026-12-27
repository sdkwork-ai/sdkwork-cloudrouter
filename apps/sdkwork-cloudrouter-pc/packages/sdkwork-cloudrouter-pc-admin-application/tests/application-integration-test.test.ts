import { describe, expect, it, vi } from "vitest";

import {
  runApplicationIntegrationTest,
  runApplicationPaymentIntegrationTest,
  type ApplicationIntegrationTestDependencies,
} from "../src/services/application-integration-test";
import type { ApplicationAccessToken, ApplicationRecord } from "../src/types/application-catalog";
import type {
  ApplicationChannelAccountOption,
  ApplicationEnvironmentIntegration,
  ApplicationIntegrationTestInput,
} from "../src/types/application-integrations";

const deployApplication: ApplicationRecord = {
  deployApplicationId: "410000000000000001",
  environment: "production",
  groupId: "deploy",
  id: "deploy-app-1",
  kind: "WECHAT_MINIPROGRAM",
  name: "Storefront",
  ownershipScope: "USER",
  reference: "storefront",
};

const officialAccount: ApplicationChannelAccountOption = {
  appId: "wx-official-1",
  authorizationStatus: "authorized",
  displayName: "Acme Official",
  enabled: true,
  id: "ra-official-1",
  kind: "official-account",
  providerCode: "wechat",
  status: "active",
};

const miniProgram: ApplicationChannelAccountOption = {
  appId: "wx-mini-1",
  authorizationStatus: "authorized",
  displayName: "Acme Mini",
  enabled: true,
  id: "ra-mini-1",
  kind: "mini-program",
  providerCode: "wechat_mini_program",
  status: "active",
};

const integration: ApplicationEnvironmentIntegration = {
  miniProgram: {
    appId: "wx-mini-1",
    displayName: "Acme Mini",
    enabled: true,
    id: "ra-mini-1",
    providerCode: "wechat_mini_program",
    resourceAccountKind: "mini-program",
    status: "active",
  },
  officialAccount: {
    appId: "wx-official-1",
    displayName: "Acme Official",
    enabled: true,
    id: "ra-official-1",
    providerCode: "wechat",
    resourceAccountKind: "official-account",
    status: "active",
  },
};

function testInput(overrides: Partial<ApplicationIntegrationTestInput> = {}): ApplicationIntegrationTestInput {
  return {
    application: deployApplication,
    channelAccounts: [officialAccount, miniProgram],
    deployAppId: "deploy-app-1",
    deployApplicationId: "410000000000000001",
    environment: "production",
    environmentLevel: "PRODUCTION",
    integration,
    ...overrides,
  };
}

function issuedToken(overrides: Partial<ApplicationAccessToken> = {}): ApplicationAccessToken {
  return {
    accessToken: "access-token-secret",
    appId: "410000000000000001",
    authToken: "auth-token-secret",
    environment: "production",
    expiresAt: "2026-12-27T13:00:00Z",
    installationId: "tapp-1",
    organizationId: "0",
    ownershipScope: "USER",
    sessionId: "sess-1",
    ...overrides,
  };
}

function successfulDependencies(
  overrides: Partial<ApplicationIntegrationTestDependencies> = {},
): {
  calls: string[];
  dependencies: ApplicationIntegrationTestDependencies;
} {
  const calls: string[] = [];
  const dependencies: ApplicationIntegrationTestDependencies = {
    checkMiniProgramLogin: vi.fn(async (_accountId, tokens) => {
      calls.push(`mini:${tokens.accessToken}:${tokens.authToken}`);
      return { checkedAt: "2026-12-27T12:00:00Z", status: "succeeded", summary: "mini ok" };
    }),
    checkOfficialAccount: vi.fn(async (_accountId, tokens) => {
      calls.push(`official:${tokens.accessToken}:${tokens.authToken}`);
      return { checkedAt: "2026-12-27T12:00:00Z", status: "succeeded", summary: "official ok" };
    }),
    issueAccessToken: vi.fn(async () => {
      calls.push("token");
      return issuedToken();
    }),
    listMerchantBindings: vi.fn(async (paymentAppId, tokens) => {
      calls.push(`bindings:${paymentAppId}:${tokens.accessToken}:${tokens.authToken}`);
      return [{
        confirmationStatus: "confirmed",
        environment: "production",
        id: "binding-1",
        merchantNo: "mch-1",
        merchantStatus: "active",
        paymentAppId,
        products: [{ productCode: "wechat_jsapi", status: "active" }],
        providerAccountId: "pa-1",
        providerCode: "wechat_pay",
        status: "active",
      }];
    }),
    listPaymentApps: vi.fn(async (sourceKind, sourceId, tokens) => {
      calls.push(`apps:${sourceKind}:${sourceId}:${tokens.accessToken}:${tokens.authToken}`);
      if (sourceKind !== "deploy_application") {
        return [];
      }
      return [{
        id: "pay-app-1",
        providerAppId: "wx-mini-1",
        providerCode: "wechat_pay",
        sourceId,
        sourceKind,
        status: "active",
      }];
    }),
    now: () => new Date("2026-12-27T12:00:00Z"),
    testProviderAccount: vi.fn(async (providerAccountId, environment, tokens) => {
      calls.push(`provider:${providerAccountId}:${environment}:${tokens.accessToken}:${tokens.authToken}`);
      return { diagnostic: "balance ok", ok: true };
    }),
    ...overrides,
  };
  return { calls, dependencies };
}

describe("one-click application integration test", () => {
  it("issues the application dual-token pair first and runs every linked integration as the application", async () => {
    const { calls, dependencies } = successfulDependencies();

    const report = await runApplicationIntegrationTest(testInput(), dependencies);

    expect(report.status).toBe("passed");
    expect(report.steps.map((step) => [step.key, step.status])).toEqual([
      ["access-token", "passed"],
      ["validation", "passed"],
      ["official-account", "passed"],
      ["mini-program", "passed"],
      ["payment", "passed"],
    ]);
    expect(calls[0]).toBe("token");
    expect(calls).toContain("official:access-token-secret:auth-token-secret");
    expect(calls).toContain("mini:access-token-secret:auth-token-secret");
    expect(calls).toContain("provider:pa-1:production:access-token-secret:auth-token-secret");
    expect(report.token).toEqual({
      appId: "410000000000000001",
      environment: "production",
      expiresAt: "2026-12-27T13:00:00Z",
      installationId: "tapp-1",
      organizationId: "0",
      ownershipScope: "USER",
      sessionId: "sess-1",
    });
    // Raw credentials are never echoed into the operator-facing report.
    expect(JSON.stringify(report)).not.toContain("access-token-secret");
    expect(JSON.stringify(report)).not.toContain("auth-token-secret");
  });

  it("fails the access-token step when the issuer cannot produce a complete dual-token pair", async () => {
    const checkOfficialAccount = vi.fn();
    const { dependencies } = successfulDependencies({
      checkOfficialAccount,
      issueAccessToken: vi.fn(async () => issuedToken({ authToken: undefined })),
    });

    const report = await runApplicationIntegrationTest(testInput(), dependencies);

    expect(report.status).toBe("failed");
    expect(report.steps[0]).toMatchObject({ key: "access-token", status: "failed" });
    expect(report.steps.find((step) => step.key === "official-account")).toMatchObject({
      key: "official-account",
      status: "skipped",
    });
    expect(checkOfficialAccount).not.toHaveBeenCalled();
  });

  it("keeps a channel probe failure in its own step and marks the report failed", async () => {
    const { dependencies } = successfulDependencies({
      checkOfficialAccount: vi.fn(async () => ({
        status: "failed" as const,
        summary: "invalid appsecret",
      })),
    });

    const report = await runApplicationIntegrationTest(testInput(), dependencies);

    expect(report.status).toBe("failed");
    expect(report.steps.find((step) => step.key === "official-account")).toMatchObject({
      key: "official-account",
      status: "failed",
      summary: "invalid appsecret",
    });
    expect(report.steps.find((step) => step.key === "mini-program")?.status).toBe("passed");
  });

  it("skips remote probes when binding validation finds an error", async () => {
    const checkOfficialAccount = vi.fn();
    const { dependencies } = successfulDependencies({
      checkOfficialAccount,
      channelAccounts: [{ ...officialAccount, enabled: false }],
    });

    const report = await runApplicationIntegrationTest(testInput({
      channelAccounts: [{ ...officialAccount, enabled: false }, miniProgram],
    }), dependencies);

    expect(report.status).toBe("failed");
    expect(report.steps.find((step) => step.key === "validation")).toMatchObject({
      key: "validation",
      status: "failed",
    });
    expect(checkOfficialAccount).not.toHaveBeenCalled();
    expect(report.steps.find((step) => step.key === "payment")?.status).toBe("skipped");
  });

  it("validates payment merchant bindings and fails when the provider account test rejects", async () => {
    const { dependencies } = successfulDependencies({
      testProviderAccount: vi.fn(async () => ({ diagnostic: "invalid api private key", ok: false })),
    });

    const report = await runApplicationIntegrationTest(testInput(), dependencies);

    expect(report.status).toBe("failed");
    const payment = report.steps.find((step) => step.key === "payment");
    expect(payment).toMatchObject({ key: "payment", status: "failed" });
    expect(payment?.details?.join(" ")).toContain("invalid api private key");
  });

  it("rejects unconfirmed or environment-mismatched merchant bindings before calling the provider", async () => {
    const testProviderAccount = vi.fn(async () => ({ ok: true }));
    const { dependencies } = successfulDependencies({
      listMerchantBindings: vi.fn(async () => [{
        confirmationStatus: "pending",
        environment: "production",
        id: "binding-1",
        merchantNo: "mch-1",
        merchantStatus: "active",
        products: [{ productCode: "wechat_jsapi", status: "active" }],
        providerAccountId: "pa-1",
        status: "active",
      }]),
      testProviderAccount,
    });

    const report = await runApplicationIntegrationTest(testInput(), dependencies);

    expect(report.status).toBe("failed");
    expect(report.steps.find((step) => step.key === "payment")?.status).toBe("failed");
    expect(report.steps.find((step) => step.key === "payment")?.details?.join(" ")).toContain("not confirmed");
    expect(testProviderAccount).not.toHaveBeenCalled();
  });

  it("skips the payment step when no payment application identity is registered", async () => {
    const { dependencies } = successfulDependencies({
      listPaymentApps: vi.fn(async () => []),
    });

    const report = await runApplicationIntegrationTest(testInput(), dependencies);

    expect(report.status).toBe("passed");
    expect(report.steps.find((step) => step.key === "payment")).toMatchObject({
      key: "payment",
      status: "skipped",
    });
  });

  it("runs the payment-only test with the same dual-token exchange", async () => {
    const { calls, dependencies } = successfulDependencies();

    const report = await runApplicationPaymentIntegrationTest({
      application: deployApplication,
      deployAppId: "deploy-app-1",
      deployApplicationId: "410000000000000001",
      environment: "production",
      environmentLevel: "PRODUCTION",
    }, dependencies);

    expect(report.status).toBe("passed");
    expect(report.steps.map((step) => [step.key, step.status])).toEqual([
      ["access-token", "passed"],
      ["payment", "passed"],
    ]);
    expect(calls[0]).toBe("token");
    expect(calls.some((call) => call.startsWith("provider:pa-1:production:access-token-secret:auth-token-secret"))).toBe(true);
  });
});
