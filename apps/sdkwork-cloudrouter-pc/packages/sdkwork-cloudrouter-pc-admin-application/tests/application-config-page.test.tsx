/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ApplicationConfigPage,
  DEFAULT_APPLICATION_RUNTIME,
  applyGlobalLoginPolicyWhenUnconfigured,
  createApplicationLoginPolicyService,
  createDownloadCatalogAdminService,
  mapApplicationLoginPolicy,
  validateLoginPolicyDraft,
  type ApplicationConfigRecordLoader,
  type ApplicationLoginPolicyService,
  type ApplicationRuntimeService,
  type DownloadCatalogTransport,
} from "../src";
import { zh } from "../src/i18n/zh-CN/iam/application/catalog";
import type {
  ApplicationAccessTokenIssuer,
  ApplicationRecord,
} from "../src/types/application-catalog";
import type {
  ApplicationConfigSectionId,
  ApplicationLoginPolicyRecord,
} from "../src/types/application-config";

/**
 * Per-application configuration page: the login-verification section renders
 * the IAM channel switches, refuses to save with both login channels closed,
 * sends the loaded revision on save, and reloads on a 409 conflict. The
 * downloads section preselects the catalog linked to this application.
 */

const copy = zh.applicationConfig;
const ANCHOR = "1812345678901234567";
const DEPLOY_APP_ID = "app-uuid-1";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function configuredRecord(
  overrides: Partial<ApplicationLoginPolicyRecord> = {},
): ApplicationLoginPolicyRecord {
  return {
    applicationId: ANCHOR,
    configured: true,
    enterpriseLoginEnabled: true,
    enterpriseRegistrationEnabled: true,
    extensions: {},
    personalLoginEnabled: false,
    personalRegistrationEnabled: true,
    revision: 3,
    updatedAt: "2026-12-01T00:00:00Z",
    updatedBy: "admin-1",
    ...overrides,
  };
}

function fakeLoginService(
  overrides: Partial<ApplicationLoginPolicyService> = {},
): ApplicationLoginPolicyService {
  return {
    resetToDefaults: vi.fn(async () => configuredRecord({ revision: 4 })),
    retrieve: vi.fn(async () => configuredRecord()),
    save: vi.fn(async (_id, draft, expectedRevision) =>
      configuredRecord({ ...draft, revision: expectedRevision + 1 })),
    ...overrides,
  };
}

function fakeDownloadTransport(): DownloadCatalogTransport {
  const catalog = {
    appId: DEPLOY_APP_ID,
    cards: [],
    catalogKey: "birdcoder-desktop",
    createdAt: "2026-01-01T00:00:00Z",
    defaultChannelKey: "stable",
    id: "catalog-1",
    productKey: "birdcoder",
    productName: "BirdCoder",
    productVersion: "1.4.0",
    revision: "7",
    status: "PUBLISHED",
    updatedAt: "2026-01-02T00:00:00Z",
    version: "9",
  };
  return {
    app: {
      list: vi.fn(async () => ({
        items: [{ id: DEPLOY_APP_ID, name: "BirdCoder Desktop", slug: "birdcoder" }],
        pageInfo: {},
      })),
    },
    channels: {
      list: vi.fn(async () => ({ items: [], pageInfo: {} })),
    },
    downloads: {
      downloadCard: {
        delete: vi.fn(async () => undefined),
        update: vi.fn(async () => ({})),
      },
      downloadCatalog: {
        list: vi.fn(async () => ({
          items: [{ ...catalog, cards: undefined }],
        })),
        publish: vi.fn(async () => catalog),
        retrieve: vi.fn(async () => catalog),
        update: vi.fn(async () => catalog),
      },
      downloadItem: {
        delete: vi.fn(async () => undefined),
        update: vi.fn(async () => ({})),
      },
      downloadUpdate: {
        update: vi.fn(async () => ({})),
      },
    },
    release: {
      list: vi.fn(async () => ({ items: [], pageInfo: {} })),
    },
  };
}

function fakeRecord(
  overrides: Partial<ApplicationRecord> = {},
): ApplicationRecord {
  return {
    deployApplicationId: ANCHOR,
    environment: "production",
    groupId: "deploy",
    id: DEPLOY_APP_ID,
    kind: "PC_WEB",
    name: "BirdCoder",
    organizationId: "0",
    reference: "birdcoder",
    status: "READY",
    updatedAt: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

function fakeLoadRecord(record: ApplicationRecord = fakeRecord()) {
  return vi.fn(async () => ({
    context: { organizationId: "0", tenantId: "100001" },
    record,
  }));
}

function renderConfig(options: {
  section?: ApplicationConfigSectionId;
  accessTokenIssuer?: ApplicationAccessTokenIssuer;
  loadRecord?: ApplicationConfigRecordLoader;
  loginService?: ApplicationLoginPolicyService;
  downloadService?: ReturnType<typeof createDownloadCatalogAdminService>;
  onSelectSection?: (section: ApplicationConfigSectionId) => void;
  runtimeService?: ApplicationRuntimeService;
} = {}) {
  return render(
    <MemoryRouter>
      <SdkworkI18nProvider locale="zh-CN">
        <ApplicationConfigPage
          accessTokenIssuer={options.accessTokenIssuer}
          applicationId={ANCHOR}
          deployAppId={DEPLOY_APP_ID}
          downloadService={options.downloadService}
          loadRecord={options.loadRecord ?? fakeLoadRecord()}
          loginPolicyService={options.loginService ?? fakeLoginService()}
          onSelectSection={options.onSelectSection}
          runtimeService={options.runtimeService}
          section={options.section ?? "login-verification"}
        />
      </SdkworkI18nProvider>
    </MemoryRouter>,
  );
}

function switchById(id: string): HTMLElement {
  const element = document.getElementById(id);
  expect(element, `switch #${id}`).not.toBeNull();
  return element!;
}

describe("application login policy global fallback display", () => {
  const globalPolicy = {
    personalLoginEnabled: false,
    enterpriseLoginEnabled: true,
    personalRegistrationEnabled: false,
    enterpriseRegistrationEnabled: true,
  };

  it("shows the global policy for an unconfigured application while keeping it an override target", () => {
    const result = applyGlobalLoginPolicyWhenUnconfigured({
      item: {
        applicationId: ANCHOR,
        configured: false,
        personalLoginEnabled: true,
        enterpriseLoginEnabled: true,
        personalRegistrationEnabled: true,
        enterpriseRegistrationEnabled: true,
        revision: 0,
      },
    }, ANCHOR, globalPolicy);

    expect(result?.configured).toBe(false);
    expect(result?.revision).toBe(0);
    expect(result?.personalLoginEnabled).toBe(false);
    expect(result?.enterpriseLoginEnabled).toBe(true);
    expect(result?.personalRegistrationEnabled).toBe(false);
    expect(result?.enterpriseRegistrationEnabled).toBe(true);
  });

  it("keeps a configured application's own policy over the global policy", () => {
    const result = applyGlobalLoginPolicyWhenUnconfigured({
      item: {
        applicationId: ANCHOR,
        configured: true,
        personalLoginEnabled: true,
        enterpriseLoginEnabled: false,
        personalRegistrationEnabled: true,
        enterpriseRegistrationEnabled: false,
        revision: 3,
      },
    }, ANCHOR, globalPolicy);

    expect(result?.configured).toBe(true);
    expect(result?.revision).toBe(3);
    expect(result?.personalLoginEnabled).toBe(true);
    expect(result?.enterpriseLoginEnabled).toBe(false);
  });

  it("keeps the deployment-default display when no global policy is available", () => {
    const value = {
      item: {
        applicationId: ANCHOR,
        configured: false,
        personalLoginEnabled: true,
        enterpriseLoginEnabled: true,
        personalRegistrationEnabled: true,
        enterpriseRegistrationEnabled: true,
        revision: 0,
      },
    };
    const result = applyGlobalLoginPolicyWhenUnconfigured(value, ANCHOR, undefined);

    expect(result?.configured).toBe(false);
    expect(result?.personalLoginEnabled).toBe(true);
    expect(result?.enterpriseLoginEnabled).toBe(true);
  });
});

describe("application login policy draft validation", () => {
  it("requires at least one login channel", () => {
    expect(validateLoginPolicyDraft({
      enterpriseLoginEnabled: false,
      enterpriseRegistrationEnabled: true,
      personalLoginEnabled: false,
      personalRegistrationEnabled: true,
    })).toBe("login-channel-required");
    expect(validateLoginPolicyDraft({
      enterpriseLoginEnabled: true,
      enterpriseRegistrationEnabled: false,
      personalLoginEnabled: false,
      personalRegistrationEnabled: false,
    })).toBeNull();
  });

  it("maps the wire record with deployment-default fallbacks", () => {
    const mapped = mapApplicationLoginPolicy(
      { applicationId: ANCHOR, revision: 2 },
      ANCHOR,
    );
    expect(mapped?.personalLoginEnabled).toBe(true);
    expect(mapped?.enterpriseLoginEnabled).toBe(true);
    expect(mapped?.revision).toBe(2);
  });
});

describe("application configuration page — login verification", () => {
  it("renders the sidebar sections and the saved switches", async () => {
    renderConfig();

    expect(screen.getAllByText(copy.sections.loginVerification).length).toBeGreaterThan(0);
    expect(screen.getAllByText(copy.sections.downloads).length).toBeGreaterThan(0);

    await waitFor(() => {
      expect(switchById("application-config-personal-login").getAttribute("data-state")).toBe("unchecked");
    });
    expect(switchById("application-config-enterprise-login").getAttribute("data-state")).toBe("checked");
    expect(screen.getByText(copy.login.configuredBadge)).toBeTruthy();
  });

  it("warns and blocks saving when both login channels are closed", async () => {
    renderConfig();
    await waitFor(() => {
      expect(switchById("application-config-enterprise-login")).toBeTruthy();
    });

    fireEvent.click(switchById("application-config-enterprise-login"));

    await waitFor(() => {
      expect(screen.getByText(copy.login.channelWarning)).toBeTruthy();
    });
    const save = screen.getByRole("button", { name: copy.login.save }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
  });

  it("closes the matching registration channel when its login channel is turned off", async () => {
    const service = fakeLoginService({
      retrieve: vi.fn(async () => configuredRecord({
        personalLoginEnabled: true,
        enterpriseLoginEnabled: true,
        personalRegistrationEnabled: true,
        enterpriseRegistrationEnabled: true,
      })),
    });
    renderConfig({ loginService: service });
    await waitFor(() => {
      expect(switchById("application-config-enterprise-login")).toBeTruthy();
    });

    fireEvent.click(switchById("application-config-enterprise-login"));

    expect(switchById("application-config-enterprise-registration").getAttribute("data-state"))
      .toBe("unchecked");
    expect(switchById("application-config-personal-registration").getAttribute("data-state"))
      .toBe("checked");
    const save = screen.getByRole("button", { name: copy.login.save }) as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    await waitFor(() => {
      expect(service.save).toHaveBeenCalledWith(
        ANCHOR,
        expect.objectContaining({
          enterpriseLoginEnabled: false,
          enterpriseRegistrationEnabled: false,
          personalLoginEnabled: true,
          personalRegistrationEnabled: true,
        }),
        3,
      );
    });
  });

  it("saves with the loaded revision and shows the saved notice", async () => {
    const service = fakeLoginService();
    renderConfig({ loginService: service });
    await waitFor(() => {
      expect(switchById("application-config-personal-login")).toBeTruthy();
    });

    fireEvent.click(switchById("application-config-personal-login"));
    const save = await screen.findByRole("button", { name: copy.login.save });
    await waitFor(() => {
      expect((save as HTMLButtonElement).disabled).toBe(false);
    });
    fireEvent.click(save);

    await waitFor(() => {
      expect(service.save).toHaveBeenCalledWith(
        ANCHOR,
        expect.objectContaining({ personalLoginEnabled: true }),
        3,
      );
      expect(screen.getByText(copy.login.saved)).toBeTruthy();
    });
  });

  it("reloads and warns instead of overwriting on a revision conflict", async () => {
    const conflict = Object.assign(new Error("conflict"), { status: 409 });
    const service = fakeLoginService({
      save: vi.fn(async () => {
        throw conflict;
      }),
    });
    renderConfig({ loginService: service });
    await waitFor(() => {
      expect(switchById("application-config-personal-login")).toBeTruthy();
    });

    fireEvent.click(switchById("application-config-personal-login"));
    fireEvent.click(await screen.findByRole("button", { name: copy.login.save }));

    await waitFor(() => {
      expect(screen.getByText(copy.login.conflict)).toBeTruthy();
      expect(service.retrieve).toHaveBeenCalledTimes(2);
    });
  });

  it("clears the application override and returns to the global default", async () => {
    const resetToDefaults = vi.fn(async () => ({
      applicationId: ANCHOR,
      configured: false,
      enterpriseLoginEnabled: true,
      enterpriseRegistrationEnabled: true,
      extensions: {},
      personalLoginEnabled: true,
      personalRegistrationEnabled: true,
      revision: 0,
    }));
    const loginService = fakeLoginService({ resetToDefaults });
    renderConfig({ loginService });

    await waitFor(() => {
      expect(switchById("application-config-personal-login")).toBeTruthy();
    });
    expect(screen.getByText(copy.login.configuredBadge)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: copy.login.resetDefaults }));

    await waitFor(() => {
      expect(resetToDefaults).toHaveBeenCalledWith(ANCHOR, 3);
    });
    await screen.findByText(copy.login.defaultBadge);
    expect((screen.getByRole("button", { name: copy.login.resetDefaults }) as HTMLButtonElement).disabled)
      .toBe(true);
  });

  it("shows the forbidden copy when the caller lacks the manage permission", async () => {
    const forbidden = Object.assign(new Error("forbidden"), { status: 403 });
    const service = fakeLoginService({
      save: vi.fn(async () => {
        throw forbidden;
      }),
    });
    renderConfig({ loginService: service });
    await waitFor(() => {
      expect(switchById("application-config-personal-login")).toBeTruthy();
    });

    fireEvent.click(switchById("application-config-personal-login"));
    fireEvent.click(await screen.findByRole("button", { name: copy.login.save }));

    await waitFor(() => {
      expect(screen.getByText(copy.login.saveErrorForbidden)).toBeTruthy();
    });
  });
});

describe("application configuration page — downloads", () => {
  it("preselects the catalog linked to this application", async () => {
    renderConfig({
      section: "downloads",
      downloadService: createDownloadCatalogAdminService(fakeDownloadTransport()),
    });

    await screen.findAllByText("BirdCoder");
    expect(screen.queryByText(copy.downloads.noCatalogLinked)).toBeNull();
  });

  it("sends the loaded revision through the transport seam", async () => {
    const retrieve = vi.fn(async () => configuredRecord());
    const update = vi.fn(async () => configuredRecord({ revision: 4 }));
    const reset = vi.fn(async () => configuredRecord({
      configured: false,
      revision: 0,
      personalLoginEnabled: true,
      enterpriseLoginEnabled: true,
      personalRegistrationEnabled: true,
      enterpriseRegistrationEnabled: true,
    }));
    const service = createApplicationLoginPolicyService({
      applicationLoginPolicies: { retrieve, update, reset },
    });

    await service.save(ANCHOR, {
      enterpriseLoginEnabled: true,
      enterpriseRegistrationEnabled: true,
      personalLoginEnabled: true,
      personalRegistrationEnabled: true,
    }, 3);

    expect(update).toHaveBeenCalledWith(ANCHOR, expect.objectContaining({
      expectedRevision: 3,
      personalLoginEnabled: true,
    }));
  });

  it("clears an application override through reset instead of writing an all-open override", async () => {
    const retrieve = vi.fn(async () => configuredRecord());
    const update = vi.fn(async () => configuredRecord({ revision: 4 }));
    const reset = vi.fn(async () => configuredRecord({
      configured: false,
      revision: 0,
      personalLoginEnabled: true,
      enterpriseLoginEnabled: true,
      personalRegistrationEnabled: true,
      enterpriseRegistrationEnabled: true,
    }));
    const service = createApplicationLoginPolicyService({
      applicationLoginPolicies: { retrieve, update, reset },
    });

    const record = await service.resetToDefaults(ANCHOR, 3);

    expect(reset).toHaveBeenCalledWith(ANCHOR, 3);
    expect(update).not.toHaveBeenCalled();
    expect(record.configured).toBe(false);
    expect(record.revision).toBe(0);
  });
});

describe("application configuration page — grouped sidebar", () => {
  it("renders capability groups with their sections", async () => {
    renderConfig();
    await waitFor(() => {
      expect(switchById("application-config-personal-login")).toBeTruthy();
    });

    for (const label of [
      copy.groups.identityAccess,
      copy.groups.channels,
      copy.groups.distribution,
      copy.groups.deployment,
      copy.groups.source,
    ]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    for (const id of [
      "login-verification",
      "access-token",
      "integrations",
      "downloads",
      "updates",
      "deployment",
      "source-remix",
    ]) {
      expect(document.querySelector(`[data-application-config-section="${id}"]`)).not.toBeNull();
    }
  });
});

describe("application configuration page — record-driven sections", () => {
  it("shows the deployment summary for the resolved record", async () => {
    renderConfig({ section: "deployment" });

    await waitFor(() => {
      expect(screen.getByText("BirdCoder")).toBeTruthy();
    });
    expect(screen.getAllByText(ANCHOR).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: copy.deploymentSection.openDetail })).toBeTruthy();
    expect(screen.getByRole("button", { name: copy.deploymentSection.openHistory })).toBeTruthy();
  });

  it("issues an access token once and hides it on demand", async () => {
    const issuer = vi.fn(async () => ({
      accessToken: "tok-secret-123",
      expiresAt: "2026-12-11T01:00:00Z",
      sessionId: "sess-1",
    }));
    renderConfig({ accessTokenIssuer: issuer, section: "access-token" });

    fireEvent.click(await screen.findByRole("button", { name: copy.accessTokenSection.issue }));

    await waitFor(() => {
      expect(screen.getByText("tok-secret-123")).toBeTruthy();
      expect(screen.getByText("sess-1")).toBeTruthy();
    });
    expect(issuer).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: "100001" }),
      expect.objectContaining({ id: DEPLOY_APP_ID }),
    );

    fireEvent.click(screen.getByRole("button", { name: copy.accessTokenSection.hide }));
    await waitFor(() => {
      expect(screen.queryByText("tok-secret-123")).toBeNull();
    });
  });

  it("offers only the integration entries the application kind can use", async () => {
    renderConfig({ section: "integrations" });

    await waitFor(() => {
      expect(document.querySelector('[data-application-config-integration="official-account"]')).not.toBeNull();
    });
  });

  it("offers no integration entries for an API service", async () => {
    renderConfig({
      loadRecord: fakeLoadRecord(fakeRecord({ kind: "API_SERVICE" })),
      section: "integrations",
    });

    await waitFor(() => {
      expect(screen.getByText(copy.integrationsSection.description)).toBeTruthy();
    });
    expect(document.querySelector('[data-application-config-integration="official-account"]')).toBeNull();
    expect(document.querySelector('[data-application-config-integration="payment"]')).toBeNull();
  });

  it("renders the updates and source entry points", async () => {
    const { unmount } = renderConfig({ section: "updates" });
    expect(
      await screen.findByRole("button", { name: copy.updatesSection.openUpdates }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: copy.updatesSection.openReleases })).toBeTruthy();
    unmount();

    renderConfig({ section: "source-remix" });
    expect(
      await screen.findByRole("button", { name: copy.sourceSection.openSource }),
    ).toBeTruthy();
  });

  it("explains when the deploy record cannot be resolved", async () => {
    renderConfig({
      loadRecord: vi.fn(async () => undefined),
      section: "deployment",
    });

    await waitFor(() => {
    expect(screen.getByText(copy.recordNotFound)).toBeTruthy();
  });
});

describe("application configuration page — shell and navigation", () => {
  it("presents the upgraded header with copyable identifiers and active section state", () => {
    renderConfig();

    expect(screen.getByText(copy.eyebrow)).toBeTruthy();
    expect(screen.getByText(ANCHOR)).toBeTruthy();
    expect(screen.getByText(DEPLOY_APP_ID)).toBeTruthy();
    expect(
      document
        .querySelector('[data-application-config-section="login-verification"]')
        ?.getAttribute("aria-current"),
    ).toBe("page");
    expect(
      document
        .querySelector('[data-application-config-section="runtime"]')
        ?.getAttribute("aria-current"),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: `${copy.copyId} ${copy.applicationIdLabel}` }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: `${copy.copyId} ${copy.deployAppIdLabel}` }),
    ).toBeTruthy();
    expect(screen.getByText(copy.groups.application)).toBeTruthy();
  });

  it("copies an identifier verbatim and confirms the copy", async () => {
    const writeText = vi.fn(async () => undefined);
    const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    try {
      renderConfig();

      fireEvent.click(
        screen.getByRole("button", { name: `${copy.copyId} ${copy.applicationIdLabel}` }),
      );

      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(ANCHOR);
      });
      await waitFor(() => {
        expect(screen.getByRole("button", { name: copy.copiedId })).toBeTruthy();
      });
    } finally {
      if (original) {
        Object.defineProperty(navigator, "clipboard", original);
      } else {
        delete (navigator as Navigator & { clipboard?: unknown }).clipboard;
      }
    }
  });

  it("routes a section selection through the navigation handler", () => {
    const onSelectSection = vi.fn();
    renderConfig({ onSelectSection });

    fireEvent.click(
      document.querySelector('[data-application-config-section="runtime"]') as HTMLElement,
    );

    expect(onSelectSection).toHaveBeenCalledWith("runtime");
  });

  it("guards leaving the runtime section while changes are unsaved", async () => {
    const service: ApplicationRuntimeService = {
      retrieve: vi.fn(async (_appId: string) => ({ ...DEFAULT_APPLICATION_RUNTIME })),
      save: vi.fn(async (_appId: string, input) => input),
    };
    const onSelectSection = vi.fn();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    try {
      renderConfig({ onSelectSection, runtimeService: service, section: "runtime" });
      await waitFor(() => {
        const input = document.getElementById("application-runtime-site-name") as HTMLInputElement | null;
        expect(input?.value).toBe(DEFAULT_APPLICATION_RUNTIME.siteName);
      });
      expect(service.retrieve).toHaveBeenCalledWith("birdcoder");
      const nameInput = document.getElementById(
        "application-runtime-site-name",
      ) as HTMLInputElement;

      fireEvent.change(nameInput, { target: { value: "Unsaved draft" } });
      await waitFor(() => {
        expect(screen.getByText(copy.runtime.unsavedChanges)).toBeTruthy();
      });

      fireEvent.click(
        document.querySelector(
          '[data-application-config-section="login-verification"]',
        ) as HTMLElement,
      );
      expect(confirmSpy).toHaveBeenCalledWith(copy.runtime.unsavedLeaveConfirm);
      expect(onSelectSection).not.toHaveBeenCalled();

      confirmSpy.mockReturnValue(true);
      fireEvent.click(
        document.querySelector(
          '[data-application-config-section="login-verification"]',
        ) as HTMLElement,
      );
      expect(onSelectSection).toHaveBeenCalledWith("login-verification");
    } finally {
      confirmSpy.mockRestore();
    }
  });
});
});
