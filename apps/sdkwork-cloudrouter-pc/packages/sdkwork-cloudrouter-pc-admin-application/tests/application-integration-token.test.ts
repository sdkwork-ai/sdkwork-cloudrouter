import { beforeEach, describe, expect, it, vi } from "vitest";

const createAppAccessToken = vi.hoisted(() => vi.fn());
const createBackendAccessCredential = vi.hoisted(() => vi.fn());

vi.mock("@sdkwork/cloudroutes-pc-commons/runtime", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@sdkwork/cloudroutes-pc-commons/runtime")>();
  return {
    ...actual,
    getSdkworkAppbaseAppSdkClient: () => ({
      iam: {
        appAccessTokens: {
          create: createAppAccessToken,
        },
      },
    }),
  };
});

vi.mock("../src/services/iam-service", () => ({
  getApplicationCatalogIamService: () => ({
    iam: {
      accessCredentials: {
        create: createBackendAccessCredential,
      },
    },
  }),
}));

import {
  issueApplicationAccessToken,
  issueApplicationAccessTokenForApplication,
} from "../src/services/application-catalog";
import type { ApplicationRecord } from "../src/types/application-catalog";

const userDeployApp: ApplicationRecord = {
  deployApplicationId: "410000000000000001",
  environment: "production",
  groupId: "deploy",
  id: "deploy-app-1",
  kind: "H5_WEB",
  name: "Storefront",
  ownershipScope: "USER",
  reference: "storefront",
};

describe("application access token issuance", () => {
  beforeEach(() => {
    createAppAccessToken.mockReset();
    createBackendAccessCredential.mockReset();
  });

  it("uses IAM app-api appAccessTokens.create with the deployment anchor and returns the dual-token pair", async () => {
    createAppAccessToken.mockResolvedValue({
      accessToken: "access-1",
      appId: "410000000000000001",
      authToken: "auth-1",
      environment: "production",
      expiresAt: "2026-12-27T13:00:00Z",
      installationId: "tapp-1",
      organizationId: "0",
      ownershipScope: "USER",
      sessionId: "sess-1",
    });

    const issued = await issueApplicationAccessToken(
      { tenantId: "tenant-1" },
      userDeployApp,
    );

    expect(createAppAccessToken).toHaveBeenCalledWith({
      appId: "410000000000000001",
      environment: "production",
      ownershipScope: "USER",
    });
    expect(createBackendAccessCredential).not.toHaveBeenCalled();
    expect(issued).toEqual({
      accessToken: "access-1",
      appId: "410000000000000001",
      authToken: "auth-1",
      environment: "production",
      expiresAt: "2026-12-27T13:00:00Z",
      installationId: "tapp-1",
      organizationId: "0",
      ownershipScope: "USER",
      sessionId: "sess-1",
    });
  });

  it("anchors IAM rows by installation id and rejects an incomplete response", async () => {
    createAppAccessToken.mockResolvedValue({
      authToken: "auth-only",
    });

    await expect(issueApplicationAccessTokenForApplication({
      groupId: "iam",
      id: "tapp-1",
      name: "IAM App",
    })).rejects.toThrow(/missing accessToken/u);
    expect(createAppAccessToken).toHaveBeenCalledWith({ installationId: "tapp-1" });
  });

  it("never sends caller tenant or organization selectors in the exchange body", async () => {
    createAppAccessToken.mockResolvedValue({
      accessToken: "access-1",
      authToken: "auth-1",
    });

    await issueApplicationAccessToken(
      { organizationId: "org-1", tenantId: "tenant-1" },
      userDeployApp,
    );

    const body = createAppAccessToken.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(body).not.toHaveProperty("tenantId");
    expect(body).not.toHaveProperty("organizationId");
  });
});
