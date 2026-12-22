import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  api: {
    retrieve: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  runtimeRetrieve: vi.fn(),
}));

vi.mock("@sdkwork/cloudroutes-pc-commons/runtime", () => ({
  getCloudRouterAppSdkClient: () => ({
    iam: { auth: { runtime: { retrieve: mocks.runtimeRetrieve } } },
  }),
  getSdkworkAppbaseBackendSdkClient: () => ({
    iam: { applicationLoginPolicies: mocks.api },
  }),
}));

import {
  getApplicationLoginPolicyService,
  resetApplicationLoginPolicyService,
} from "../src/services/application-login-policy";

const globalPolicy = {
  personalLoginEnabled: false,
  enterpriseLoginEnabled: true,
  personalRegistrationEnabled: false,
  enterpriseRegistrationEnabled: true,
};

const unconfiguredRecord = {
  applicationId: "app-1",
  configured: false,
  personalLoginEnabled: true,
  enterpriseLoginEnabled: true,
  personalRegistrationEnabled: true,
  enterpriseRegistrationEnabled: true,
  extensions: {},
  revision: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  resetApplicationLoginPolicyService();
});

describe("default application login policy service", () => {
  it("clears an override through DELETE and displays the effective global policy", async () => {
    mocks.api.delete.mockResolvedValue(undefined);
    mocks.runtimeRetrieve.mockResolvedValue({ accountScopePolicy: globalPolicy });

    const result = await getApplicationLoginPolicyService().resetToDefaults("app-1", 5);

    expect(mocks.api.delete).toHaveBeenCalledWith("app-1", { expectedRevision: "5" });
    expect(mocks.api.update).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      applicationId: "app-1",
      configured: false,
      revision: 0,
      personalLoginEnabled: false,
      enterpriseLoginEnabled: true,
      personalRegistrationEnabled: false,
      enterpriseRegistrationEnabled: true,
    });
  });

  it("shows the global policy for an unconfigured application without writing an override", async () => {
    mocks.api.retrieve.mockResolvedValue({ item: unconfiguredRecord });
    mocks.runtimeRetrieve.mockResolvedValue({ accountScopePolicy: globalPolicy });

    const result = await getApplicationLoginPolicyService().retrieve("app-1");

    expect(mocks.runtimeRetrieve).toHaveBeenCalledTimes(1);
    expect(result.configured).toBe(false);
    expect(result.revision).toBe(0);
    expect(result.personalLoginEnabled).toBe(false);
    expect(result.enterpriseLoginEnabled).toBe(true);
    expect(result.personalRegistrationEnabled).toBe(false);
    expect(result.enterpriseRegistrationEnabled).toBe(true);
  });

  it("keeps a configured application's own policy and skips the global read", async () => {
    mocks.api.retrieve.mockResolvedValue({
      item: {
        ...unconfiguredRecord,
        configured: true,
        personalLoginEnabled: false,
        enterpriseLoginEnabled: true,
        personalRegistrationEnabled: false,
        enterpriseRegistrationEnabled: true,
        revision: 3,
      },
    });

    const result = await getApplicationLoginPolicyService().retrieve("app-1");

    expect(mocks.runtimeRetrieve).not.toHaveBeenCalled();
    expect(result.configured).toBe(true);
    expect(result.revision).toBe(3);
    expect(result.personalLoginEnabled).toBe(false);
    expect(result.enterpriseLoginEnabled).toBe(true);
  });
});
