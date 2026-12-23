import { describe, expect, it } from "vitest";

import {
  buildResourceLinkChangeSet,
  environmentIntegrationsFromResourceLinks,
  validateApplicationIntegration,
} from "../src/services/application-integration-document";
import {
  evaluateApplicationIntegrationReadiness,
  isBindableEnvironmentKey,
  normalizeBindableEnvironmentKey,
  resolveApplicationIntegrationSurface,
} from "../src/services/application-integration-requirements";
import type {
  ApplicationChannelAccountOption,
  ApplicationResourceLinkRecord,
} from "../src/types/application-integrations";

const wechatOfficial: ApplicationChannelAccountOption = {
  appId: "wx-official",
  displayName: "Official",
  enabled: true,
  id: "ra-official",
  kind: "official-account",
  providerCode: "wechat",
  status: "active",
};

function link(overrides: Partial<ApplicationResourceLinkRecord>): ApplicationResourceLinkRecord {
  return {
    bindingStatus: "ACTIVE",
    environment: "production",
    id: "link-1",
    isDefault: false,
    metadata: {},
    resourceKind: "official_account",
    resourceRef: "wx-official",
    ...overrides,
  };
}

describe("application kind integration matrix", () => {
  it("maps every Deploy app kind to a commercial surface", () => {
    expect(resolveApplicationIntegrationSurface("H5_WEB").id).toBe("h5");
    expect(resolveApplicationIntegrationSurface("PC_WEB").id).toBe("pc");
    expect(resolveApplicationIntegrationSurface("WECHAT_MINIPROGRAM").id).toBe("wechat-mini-program");
    expect(resolveApplicationIntegrationSurface("DOUYIN_MINIPROGRAM").id).toBe("douyin-mini-program");
    expect(resolveApplicationIntegrationSurface("FLUTTER_APP").id).toBe("flutter");
    expect(resolveApplicationIntegrationSurface("IOS_APP").id).toBe("ios");
    expect(resolveApplicationIntegrationSurface("ANDROID_APP").id).toBe("android");
    expect(resolveApplicationIntegrationSurface("HARMONYOS_APP").id).toBe("harmonyos");
    expect(resolveApplicationIntegrationSurface("DESKTOP_APP").id).toBe("desktop");
    expect(resolveApplicationIntegrationSurface("API_SERVICE").id).toBe("api");
    expect(resolveApplicationIntegrationSurface("SPA_WEB").id).toBe("web-legacy");
    expect(resolveApplicationIntegrationSurface("UNKNOWN_KIND").id).toBe("unknown");
  });

  it("binds only the five fleet lifecycle environments", () => {
    for (const environment of ["development", "test", "staging", "demo", "production"]) {
      expect(isBindableEnvironmentKey(environment)).toBe(true);
    }
    expect(isBindableEnvironmentKey("custom-prod")).toBe(false);
    expect(normalizeBindableEnvironmentKey(" PRODUCTION ")).toBe("production");
    expect(normalizeBindableEnvironmentKey("preview")).toBeUndefined();
  });

  it("warns that a WeChat mini program still needs its mini program account", () => {
    const issues = validateApplicationIntegration({
      appKind: "WECHAT_MINIPROGRAM",
      channelAccounts: [wechatOfficial],
      environment: "production",
      integration: {
        officialAccount: {
          appId: "wx-official",
          displayName: "Official",
          enabled: true,
          id: "ra-official",
          providerCode: "wechat",
          resourceAccountKind: "official-account",
        },
      },
    });
    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "required-integration-missing", severity: "warning" }),
    ]));
    // The missing mini program is the required channel, so the same gap is not
    // repeated as a separate auto-login warning.
    expect(issues.some((issue) => issue.code === "auto-login-not-configured")).toBe(false);
  });

  it("warns when the official account's web domain is not verified", () => {
    const issues = validateApplicationIntegration({
      appKind: "H5_WEB",
      channelAccounts: [{ ...wechatOfficial, domainVerifyStatus: "pending" }],
      environment: "production",
      integration: {
        officialAccount: {
          appId: "wx-official",
          displayName: "Official",
          enabled: true,
          id: "ra-official",
          providerCode: "wechat",
          resourceAccountKind: "official-account",
        },
      },
    });
    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({
        code: "channel-domain-unverified",
        params: expect.objectContaining({ status: "pending" }),
        severity: "warning",
      }),
    ]));
  });

  it("rejects a disabled channel binding row and keeps it disabled on save", () => {
    const integration = {
      officialAccount: {
        appId: "wx-official",
        displayName: "Official",
        enabled: false,
        id: "ra-official",
        providerCode: "wechat",
        resourceAccountKind: "official-account" as const,
      },
    };
    const issues = validateApplicationIntegration({
      appKind: "H5_WEB",
      // The catalog account itself is healthy; only the binding row is disabled.
      channelAccounts: [wechatOfficial],
      environment: "production",
      integration,
    });
    expect(issues).toContainEqual(expect.objectContaining({
      code: "channel-disabled",
      severity: "error",
    }));

    const changeSet = buildResourceLinkChangeSet({
      environment: "production",
      existingLinks: [],
      integration,
    });
    expect(changeSet.upserts).toEqual([expect.objectContaining({
      bindingStatus: "DISABLED",
      resourceKind: "official_account",
      resourceRef: "ra-official",
    })]);
  });

  it("warns when the IAM installation type disagrees with the Deploy app kind", () => {
    const issues = validateApplicationIntegration({
      appKind: "WECHAT_MINIPROGRAM",
      iamApplicationType: "pc",
      channelAccounts: [],
      environment: "production",
      integration: {},
    });
    expect(issues).toEqual([
      expect.objectContaining({
        code: "application-type-mismatch",
        params: expect.objectContaining({ expected: "miniprogram", registered: "pc" }),
        severity: "warning",
      }),
    ]);
  });

  it("compares only IAM's own application-type vocabulary", () => {
    const mismatches = (appKind: string, iamApplicationType: string) =>
      validateApplicationIntegration({
        appKind,
        iamApplicationType,
        channelAccounts: [],
        environment: "production",
        integration: {},
      }).filter((issue) => issue.code === "application-type-mismatch");

    // A correctly provisioned pair never warns: both planes name the endpoint.
    for (const [appKind, iamType] of [
      ["H5_WEB", "h5"],
      ["PC_WEB", "pc"],
      ["FLUTTER_APP", "flutter"],
      ["API_SERVICE", "api"],
      ["WECHAT_MINIPROGRAM", "miniprogram"],
      ["DOUYIN_MINIPROGRAM", "miniprogram"],
      ["IOS_APP", "ios"],
      ["ANDROID_APP", "android"],
      ["HARMONYOS_APP", "harmonyos"],
      ["DESKTOP_APP", "desktop"],
    ]) {
      expect(mismatches(appKind, iamType), `${appKind} vs ${iamType}`).toEqual([]);
    }

    // A real disagreement names two values IAM can store.
    expect(mismatches("DESKTOP_APP", "pc")).toEqual([
      expect.objectContaining({
        code: "application-type-mismatch",
        params: expect.objectContaining({ expected: "desktop", registered: "pc" }),
      }),
    ]);
    expect(mismatches("FLUTTER_APP", "other")).toEqual([
      expect.objectContaining({
        code: "application-type-mismatch",
        params: expect.objectContaining({ expected: "flutter", registered: "other" }),
      }),
    ]);
    // A legacy registration that stored the collapsed value is a real defect too.
    expect(mismatches("WECHAT_MINIPROGRAM", "other")).toEqual([
      expect.objectContaining({
        code: "application-type-mismatch",
        params: expect.objectContaining({ expected: "miniprogram", registered: "other" }),
      }),
    ]);

    // Legacy web kinds cannot name one endpoint, and an unreadable value is not a
    // governance defect.
    expect(mismatches("SPA_WEB", "h5")).toEqual([]);
    expect(mismatches("STATIC_WEB", "pc")).toEqual([]);
    expect(mismatches("H5_WEB", "h5-web")).toEqual([]);
  });
});

describe("resource link document conversion", () => {
  it("refuses to build a change set for a non-lifecycle environment", () => {
    expect(() => buildResourceLinkChangeSet({
      environment: "custom-prod",
      existingLinks: [],
      integration: {},
    })).toThrow(/cannot carry account bindings/);
  });
});
