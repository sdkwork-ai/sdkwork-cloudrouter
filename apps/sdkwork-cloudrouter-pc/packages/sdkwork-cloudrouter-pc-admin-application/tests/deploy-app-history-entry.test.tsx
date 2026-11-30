/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApplicationManagementPage } from "../src";
import { zh } from "../src/i18n/zh-CN/iam/application/catalog";
import type {
  ApplicationCatalogContext,
  ApplicationGroupId,
  ApplicationRecord,
} from "../src";

/**
 * Deployment history entry point in the App Center deploy list.
 *
 * The command is a first-class row action on deploy rows (not a configuration
 * item), and it navigates to the application's own history route using the
 * deploy uuid the route expects.
 */

const copy = zh.deploymentHistory;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const deployApplication: ApplicationRecord = {
  deployApplicationId: "410000000000000001",
  environment: "production",
  groupId: "deploy",
  id: "deploy-1",
  kind: "PC_WEB",
  name: "Storefront",
  reference: "storefront",
  status: "ACTIVE",
};

const appStoreApplication: ApplicationRecord = {
  groupId: "app-store",
  id: "library-1",
  kind: "DESKTOP_WINDOWS",
  name: "sdkwork-birdcoder",
  status: "installed",
  version: "1.2.0",
};

function createLoaders() {
  return {
    "app-store": vi.fn().mockResolvedValue([appStoreApplication]),
    deploy: vi.fn().mockResolvedValue([deployApplication]),
    iam: vi.fn().mockResolvedValue([]),
  } satisfies Partial<Record<ApplicationGroupId, () => Promise<readonly ApplicationRecord[]>>>;
}

function LocationProbe() {
  const location = useLocation();
  return <div data-history-route>{location.pathname}</div>;
}

function renderPage(activeView: "deploy" | "app-store") {
  const resolveContext = vi.fn(
    async (): Promise<ApplicationCatalogContext> => ({ tenantId: "tenant-1", tenantName: "Acme" }),
  );
  return render(
    <SdkworkI18nProvider locale="zh-CN">
      <MemoryRouter initialEntries={["/admin/applications/deploy"]}>
        <Routes>
          <Route
            element={(
              <ApplicationManagementPage
                activeView={activeView}
                backTo="/admin/dashboard"
                loaders={createLoaders()}
                resolveContext={resolveContext}
                tenantId="tenant-1"
              />
            )}
            path="/admin/applications/deploy"
          />
          <Route
            element={<div>deployment history route</div>}
            path="/admin/applications/deploy/:appId/history"
          />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </SdkworkI18nProvider>,
  );
}

describe("deployment history row action", () => {
  it("navigates to the deploy application's history route", async () => {
    renderPage("deploy");

    await screen.findByText("Storefront");
    fireEvent.click(screen.getAllByRole("button", { name: copy.action })[0]);

    await waitFor(() => {
      expect(document.querySelector("[data-history-route]")?.textContent)
        .toBe("/admin/applications/deploy/deploy-1/history");
    });
    await screen.findByText("deployment history route");
  });

  it("is not offered on App Store rows", async () => {
    renderPage("app-store");

    await screen.findByText("sdkwork-birdcoder");
    expect(screen.queryByRole("button", { name: copy.action })).toBeNull();
  });
});
