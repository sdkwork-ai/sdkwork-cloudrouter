/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CloudRouterDeployApplicationDetailPage } from "../src";

vi.mock("../src/services/deployment-app-detail-adapter", () => ({
  createCloudRouterDeploymentApplicationDetailDataSource: () => ({
    loadDetail: async ({ appId }: { appId: string }) => ({
      delivery: {
        deployments: { availability: "available", items: [] },
        domains: { availability: "unavailable", availabilityReason: "forbidden", items: [] },
        readiness: { availability: "available", items: [], status: "READY" },
        releases: { availability: "available", items: [] },
      },
      detail: {
        appDomainSuffixes: [],
        appKind: "PC_WEB",
        appStatus: "ACTIVE",
        defaultEnvironment: "production",
        deployApplicationId: "410000000000000001",
        id: appId,
        metadata: {},
        name: "Skyline Analytics",
        nginxConfigOverridden: false,
        slug: "skyline-analytics",
      },
    }),
  }),
}));

vi.mock("../src/components/ApplicationSsoSettings", () => ({
  ApplicationSsoLoginSettingsPanel: (props: {
    applicationId: string;
    environment: string;
  }) => (
    <div
      data-application-id={props.applicationId}
      data-environment={props.environment}
      data-testid="sso-settings-panel"
    />
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("deployment application detail SSO view", () => {
  it("opens SSO settings as a tab instead of stacking them below the page", async () => {
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <MemoryRouter initialEntries={["/admin/applications/deploy/app-1"]}>
          <Routes>
            <Route
              element={<CloudRouterDeployApplicationDetailPage />}
              path="/admin/applications/deploy/:appId"
            />
          </Routes>
        </MemoryRouter>
      </SdkworkI18nProvider>,
    );

    await screen.findAllByText("Skyline Analytics");

    const ssoTab = screen.getByRole("tab", { name: "SSO 登录" });
    expect(ssoTab.getAttribute("data-application-view")).toBe("sso");
    // The SSO settings are not stacked under the page; the overview does not
    // mount them until the operator selects their own tab.
    expect(screen.queryByTestId("sso-settings-panel")).toBeNull();

    fireEvent.mouseDown(ssoTab, { button: 0, ctrlKey: false });
    fireEvent.click(ssoTab);
    await waitFor(() => {
      expect(ssoTab.getAttribute("aria-selected")).toBe("true");
    });

    const panel = await screen.findByTestId("sso-settings-panel");
    expect(panel.getAttribute("data-application-id")).toBe("410000000000000001");
    expect(panel.getAttribute("data-environment")).toBe("production");
    expect(screen.getAllByTestId("sso-settings-panel")).toHaveLength(1);
  });
});
