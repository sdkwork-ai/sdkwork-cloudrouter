import { describe, expect, it } from "vitest";

import {
  buildResourceLinkChangeSet,
  isEnvironmentIntegrationEmpty,
  linkApplication,
  mapApplicationResourceLink,
  normalizeOfficialAccountLoginConfig,
  readApplicationIntegrationDocument,
  unlinkApplication,
  readEnvironmentIntegration,
  resolveDeployApplicationForRecord,
  resolvePaymentEnvironment,
  summarizeApplicationIntegration,
  upsertEnvironmentIntegration,
  validateApplicationIntegration,
  writeApplicationIntegrationDocument,
} from "../src/services/application-integration-document";
import {
  APPLICATION_INTEGRATION_METADATA_KEY,
  APPLICATION_INTEGRATION_SCHEMA,
} from "../src/types/application-integrations";
import type {
  ApplicationChannelAccountOption,
  ApplicationEnvironmentIntegration,
} from "../src/types/application-integrations";
import type { ApplicationRecord } from "../src/types/application-catalog";

const officialAccount: ApplicationChannelAccountOption = {
  id: "ra-official-1",
  kind: "official-account",
  appId: "wx-official-1",
  displayName: "Acme Official",
  providerCode: "wechat",
  enabled: true,
  status: "active",
  authorizationStatus: "authorized",
};

const miniProgram: ApplicationChannelAccountOption = {
  id: "ra-mini-1",
  kind: "mini-program",
  appId: "wx-mini-1",
  displayName: "Acme Mini",
  providerCode: "wechat_mini_program",
  enabled: true,
  status: "active",
  authorizationStatus: "authorized",
};

function environmentIntegration(
  overrides: Partial<ApplicationEnvironmentIntegration> = {},
): ApplicationEnvironmentIntegration {
  return { ...overrides };
}

describe("application integration document", () => {
  it("reads a missing or foreign document as empty without inventing data", () => {
    expect(readApplicationIntegrationDocument({})).toEqual({
      schema: APPLICATION_INTEGRATION_SCHEMA,
      linkedApplications: [],
      environments: {},
      migratedEnvironments: [],
    });
    expect(readApplicationIntegrationDocument({ integrations: { schema: "future/v9" } })).toEqual({
      schema: APPLICATION_INTEGRATION_SCHEMA,
      linkedApplications: [],
      environments: {},
      migratedEnvironments: [],
    });
  });

  it("round-trips the document and keeps unrelated metadata keys", () => {
    const metadata = { category: "mall", media: { logo: "drive://logo" } };
    const document = upsertEnvironmentIntegration(
      readApplicationIntegrationDocument(metadata),
      "production",
      environmentIntegration({
        officialAccount: {
          id: officialAccount.id,
          appId: officialAccount.appId,
          displayName: officialAccount.displayName,
          providerCode: officialAccount.providerCode,
          resourceAccountKind: "official-account",
          enabled: true,
        },
      }),
    );
    const next = writeApplicationIntegrationDocument(metadata, document);

    expect(next.category).toBe("mall");
    expect(next.media).toEqual({ logo: "drive://logo" });
    expect(readApplicationIntegrationDocument(next).environments.production.officialAccount?.id)
      .toBe(officialAccount.id);
  });

  it("removes an environment instead of persisting an empty shell", () => {
    const document = upsertEnvironmentIntegration(
      readApplicationIntegrationDocument({}),
      "production",
      environmentIntegration(),
    );

    expect(document.environments.production).toBeUndefined();
    expect(isEnvironmentIntegrationEmpty(readEnvironmentIntegration(document, "production"))).toBe(true);
  });

  it("links a cross-system application once and resolves it before identifier fallback", () => {
    const linked = linkApplication(readApplicationIntegrationDocument({}), {
      groupId: "iam",
      id: "iam-1",
      reference: "acme-console",
    });
    const linkedAgain = linkApplication(linked, {
      groupId: "iam",
      id: "iam-1",
      reference: "acme-console",
      name: "Console",
    });

    expect(linkedAgain.linkedApplications).toEqual([
      { groupId: "iam", id: "iam-1", reference: "acme-console", name: "Console" },
    ]);

    const deployApplication: ApplicationRecord = {
      groupId: "deploy",
      id: "deploy-1",
      name: "Storefront",
      reference: "storefront",
      metadata: writeApplicationIntegrationDocument({}, linkedAgain),
    };
    const iamApplication: ApplicationRecord = {
      groupId: "iam",
      id: "iam-1",
      name: "Console",
      reference: "unrelated",
    };
    expect(resolveDeployApplicationForRecord(iamApplication, [deployApplication])?.id).toBe("deploy-1");
  });

  it("removes a stale cross-system link without touching the same row id in another group", () => {
    const document = {
      ...readApplicationIntegrationDocument({}),
      linkedApplications: [
        { groupId: "iam" as const, id: "app-1" },
        { groupId: "app-store" as const, id: "app-1" },
      ],
    };

    expect(unlinkApplication(document, { groupId: "iam", id: "app-1" }).linkedApplications).toEqual([
      { groupId: "app-store", id: "app-1" },
    ]);
    expect(unlinkApplication(document, { groupId: "iam", id: "unknown" })).toBe(document);
  });

  it("falls back to an exact identifier match for an unpinned IAM row", () => {
    const deployApplication: ApplicationRecord = {
      groupId: "deploy",
      id: "deploy-1",
      name: "Console",
      reference: "acme-console",
    };
    const iamApplication: ApplicationRecord = {
      groupId: "iam",
      id: "iam-1",
      name: "Console",
      reference: "acme-console",
    };

    expect(resolveDeployApplicationForRecord(iamApplication, [deployApplication])?.id).toBe("deploy-1");
  });

  it("prefers the IAM installation's deployApplicationId over a name match", () => {
    const namedMatch: ApplicationRecord = {
      groupId: "deploy",
      id: "deploy-named",
      name: "Console",
      reference: "acme-console",
    };
    const anchored: ApplicationRecord = {
      deployApplicationId: "410000000000000001",
      groupId: "deploy",
      id: "deploy-anchored",
      name: "Something else",
      reference: "other-console",
    };
    const iamApplication: ApplicationRecord = {
      deployApplicationId: "410000000000000001",
      groupId: "iam",
      id: "iam-1",
      name: "Console",
      reference: "acme-console",
    };

    expect(resolveDeployApplicationForRecord(iamApplication, [namedMatch, anchored])?.id)
      .toBe("deploy-anchored");
  });

  it("does not steal a Deploy app that is already linked to another row of the same group", () => {
    const deployApplication: ApplicationRecord = {
      groupId: "deploy",
      id: "deploy-1",
      name: "Console",
      reference: "acme-console",
      metadata: writeApplicationIntegrationDocument({}, linkApplication(
        readApplicationIntegrationDocument({}),
        { groupId: "iam", id: "iam-other", reference: "acme-console" },
      )),
    };
    const iamApplication: ApplicationRecord = {
      groupId: "iam",
      id: "iam-1",
      name: "Console",
      reference: "acme-console",
    };

    expect(resolveDeployApplicationForRecord(iamApplication, [deployApplication])).toBeUndefined();
  });

  it("maps app environments to payment environments", () => {
    expect(resolvePaymentEnvironment("prod", undefined)).toBe("production");
    expect(resolvePaymentEnvironment("production", undefined)).toBe("production");
    expect(resolvePaymentEnvironment("test", "STAGING")).toBe("sandbox");
    expect(resolvePaymentEnvironment("dev", undefined)).toBe("development");
    expect(resolvePaymentEnvironment("custom", undefined)).toBe("sandbox");
  });

  it("summarizes only configured environments", () => {
    const metadata = writeApplicationIntegrationDocument({}, upsertEnvironmentIntegration(
      readApplicationIntegrationDocument({}),
      "production",
      environmentIntegration({
        officialAccount: {
          id: officialAccount.id,
          appId: officialAccount.appId,
          displayName: officialAccount.displayName,
          providerCode: officialAccount.providerCode,
          resourceAccountKind: "official-account",
          enabled: true,
        },
      }),
    ));

    expect(summarizeApplicationIntegration(metadata, "deploy-1", false)).toEqual({
      deployAppId: "deploy-1",
      linked: false,
      environmentCount: 1,
      officialAccountCount: 1,
      miniProgramCount: 0,
    });
    expect(summarizeApplicationIntegration({}, "deploy-1", false)).toBeUndefined();
  });

  it("keeps the metadata key name stable for other Deploy writers", () => {
    expect(APPLICATION_INTEGRATION_METADATA_KEY).toBe("integrations");
  });

  it("writes the stable channel account id and never writes legacy payment bindings", () => {
    const changes = buildResourceLinkChangeSet({
      environment: "production",
      existingLinks: [],
      integration: environmentIntegration({
        officialAccount: {
          id: "ra-official-1",
          appId: "wx-official-1",
          displayName: "Acme Official",
          providerCode: "wechat",
          resourceAccountKind: "official-account",
          enabled: true,
        },
      }),
    });

    expect(changes.upserts).toHaveLength(1);
    expect(changes.upserts[0]).toMatchObject({
      resourceKind: "official_account",
      resourceRef: "ra-official-1",
      metadata: { accountId: "ra-official-1", appId: "wx-official-1" },
    });
    expect(changes.upserts).toHaveLength(1);
  });
});
