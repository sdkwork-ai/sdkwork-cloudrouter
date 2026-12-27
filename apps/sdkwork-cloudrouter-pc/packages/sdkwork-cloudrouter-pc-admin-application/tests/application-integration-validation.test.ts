import { describe, expect, it } from "vitest";

import { validateApplicationIntegration } from "../src/services/application-integration-document";
import type {
  ApplicationChannelAccountOption,
  ApplicationEnvironmentIntegration,
} from "../src/types/application-integrations";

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

function integration(
  overrides: Partial<ApplicationEnvironmentIntegration> = {},
): ApplicationEnvironmentIntegration {
  return {
    officialAccount: {
      appId: "wx-official-1",
      displayName: "Acme Official",
      enabled: true,
      id: "ra-official-1",
      providerCode: "wechat",
      resourceAccountKind: "official-account",
      status: "active",
    },
    ...overrides,
  };
}

describe("application integration validation completeness", () => {
  it("rejects a binding whose AppID no longer matches the catalog account", () => {
    const issues = validateApplicationIntegration({
      appKind: "H5_WEB",
      channelAccounts: [officialAccount],
      environment: "production",
      integration: integration({
        officialAccount: {
          ...integration().officialAccount!,
          appId: "wx-stale",
        },
      }),
    });

    expect(issues).toContainEqual(expect.objectContaining({
      code: "channel-app-id-mismatch",
      severity: "error",
    }));
  });

  it("rejects a binding whose provider no longer matches the catalog account", () => {
    const issues = validateApplicationIntegration({
      appKind: "H5_WEB",
      channelAccounts: [{ ...officialAccount, providerCode: "alipay" }],
      environment: "production",
      integration: integration(),
    });

    expect(issues).toContainEqual(expect.objectContaining({
      code: "channel-provider-mismatch",
      severity: "error",
    }));
  });

  it("rejects an invalid official-account login scope and association channel", () => {
    const issues = validateApplicationIntegration({
      appKind: "H5_WEB",
      channelAccounts: [officialAccount],
      environment: "production",
      integration: integration({
        officialAccount: {
          ...integration().officialAccount!,
          loginAuthorization: {
            accountAssociation: {
              autoLinkVerifiedContact: true,
              channel: "sms" as never,
              enabled: true,
              requireContactBinding: false,
            },
            autoRegistrationEnabled: true,
            enabled: true,
            scope: "snsapi_login" as never,
          },
        },
      }),
    });

    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "official-account-login-scope-invalid", severity: "error" }),
      expect.objectContaining({ code: "official-account-login-channel-invalid", severity: "error" }),
    ]));
  });
});
