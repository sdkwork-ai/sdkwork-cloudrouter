/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ApplicationConfigPage,
  createApplicationLoginPolicyService,
  createDownloadCatalogAdminService,
  mapApplicationLoginPolicy,
  validateLoginPolicyDraft,
  type ApplicationLoginPolicyService,
  type DownloadCatalogTransport,
} from "../src";
import { zh } from "../src/i18n/zh-CN/iam/application/catalog";
import type { ApplicationLoginPolicyRecord } from "../src/types/application-config";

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

function renderConfig(options: {
  section?: "login-verification" | "downloads";
  loginService?: ApplicationLoginPolicyService;
  downloadService?: ReturnType<typeof createDownloadCatalogAdminService>;
} = {}) {
  return render(
    <MemoryRouter>
      <SdkworkI18nProvider locale="zh-CN">
        <ApplicationConfigPage
          applicationId={ANCHOR}
          deployAppId={DEPLOY_APP_ID}
          downloadService={options.downloadService}
          loginPolicyService={options.loginService ?? fakeLoginService()}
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
    const service = createApplicationLoginPolicyService({
      applicationLoginPolicies: { retrieve, update },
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
});
