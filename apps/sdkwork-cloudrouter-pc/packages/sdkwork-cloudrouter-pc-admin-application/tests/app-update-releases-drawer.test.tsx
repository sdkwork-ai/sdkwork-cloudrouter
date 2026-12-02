/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApplicationUpdateReleasesDrawer, createAppUpdateService } from "../src";
import { zh } from "../src/i18n/zh-CN/iam/application/catalog";
import type { AppUpdateTransport } from "../src";

/**
 * The release ledger of one application is a drawer of its own: the target
 * selector, the append-only version rows and the rollback command all stay
 * scoped to that application.
 */

const copy = zh.appUpdate;

const windowsTarget = {
  allowDowngrade: true,
  allowPrerelease: false,
  allowedChannels: ["stable", "beta"],
  appId: "deploy-1",
  architecture: "x64",
  channel: "stable",
  checkIntervalMinutes: 240,
  currentVersion: "1.4.0",
  deliveryKind: "installer",
  downloadUrl: "https://cdn.example.com/app/App-1.4.0.exe",
  enabled: true,
  forceUpdate: false,
  id: "target-win-x64",
  label: "Windows 10/11",
  platform: "windows",
  provider: "deployments",
  publishedAt: "2026-12-02T09:20:00Z",
  requireSignature: true,
  rolloutPercentage: 25,
  rolloutState: "active",
  supported: true,
  updateStandard: "electron-updater",
  updatedAt: "2026-12-02T09:20:00Z",
  version: "7",
};

const publishedRelease = {
  channel: "stable",
  downloadUrl: "https://cdn.example.com/app/App-1.4.0.exe",
  id: "release-1.4.0",
  mandatory: true,
  publishedAt: "2026-12-02T09:20:00Z",
  releaseNotes: "Fixes the update prompt",
  rolloutPercentage: 25,
  sizeBytes: "104857600",
  status: "published",
  version: "1.4.0",
  versionCode: "10400",
};

const supersededRelease = {
  ...publishedRelease,
  id: "release-1.3.9",
  mandatory: false,
  publishedAt: "2026-11-18T02:30:00Z",
  releaseNotes: "Stability fixes",
  rolloutPercentage: 100,
  status: "superseded",
  version: "1.3.9",
  versionCode: "10390",
};

function transport(overrides: Partial<AppUpdateTransport> = {}): AppUpdateTransport {
  return {
    rollout: { publish: vi.fn(async () => windowsTarget) },
    summary: {
      retrieve: vi.fn(async () => ({
        appId: "deploy-1",
        missingPlatforms: [],
        platforms: [],
        publishedCount: 1,
        targetCount: 1,
      })),
    },
    targets: {
      delete: vi.fn(async () => undefined),
      list: vi.fn(async () => ({
        items: [windowsTarget],
        pageInfo: { page: 1, pageSize: 100, totalItems: "1" },
      })),
      releases: {
        list: vi.fn(async () => ({
          items: [publishedRelease, supersededRelease],
          pageInfo: { page: 1, pageSize: 20, totalItems: "2" },
        })),
        publish: vi.fn(async () => publishedRelease),
        rollback: vi.fn(async () => ({ ...supersededRelease, status: "rolled_back" })),
      },
      retrieve: vi.fn(async () => windowsTarget),
      update: vi.fn(async () => windowsTarget),
    },
    ...overrides,
  };
}

function renderDrawer(fake: AppUpdateTransport = transport()) {
  return render(
    <SdkworkI18nProvider locale="zh-CN">
      <ApplicationUpdateReleasesDrawer
        app={{ id: "deploy-1", name: "BirdCoder" }}
        messages={copy}
        onClose={() => {}}
        open
        service={createAppUpdateService(fake)}
      />
    </SdkworkI18nProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("application release drawer", () => {
  it("lists the application's release ledger with its target selector", async () => {
    const fake = transport();
    renderDrawer(fake);

    await screen.findByText("1.4.0");
    expect(screen.getByText(/BirdCoder · 每个版本一条只追加记录/)).toBeTruthy();
    expect(screen.getByLabelText(copy.actions.selectTarget)).toBeTruthy();
    expect(screen.getByText("Fixes the update prompt")).toBeTruthy();
    expect(screen.getByText("1.3.9")).toBeTruthy();
    expect(screen.getByText("已被替代")).toBeTruthy();
    await waitFor(() => expect(fake.targets.list).toHaveBeenCalledWith("deploy-1", expect.anything()));
    expect(fake.targets.releases.list).toHaveBeenCalledWith(
      "deploy-1",
      "windows",
      "x64",
      { page: 1, pageSize: 20 },
    );
  });

  it("rolls back only a superseded release", async () => {
    const fake = transport();
    renderDrawer(fake);

    await screen.findByText("1.4.0");
    const rollbackButtons = screen.getAllByRole("button", { name: /^回滚/ });
    expect(rollbackButtons).toHaveLength(2);
    // The current publication cannot be rolled back to itself.
    expect((rollbackButtons[0] as HTMLButtonElement).disabled).toBe(true);
    expect((rollbackButtons[1] as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(rollbackButtons[1]!);
    await screen.findByText("回滚版本");
    const dialogs = screen.getAllByRole("dialog");
    fireEvent.click(
      within(dialogs[dialogs.length - 1]!).getByRole("button", { name: "回滚" }),
    );

    await waitFor(() => expect(fake.targets.releases.rollback).toHaveBeenCalledTimes(1));
    const call = (fake.targets.releases.rollback as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call?.[3]).toBe("1.3.9");
    await screen.findByText(copy.notices.rolledBack);
  });

  it("opens the published package for download", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderDrawer();

    await screen.findByText("1.4.0");
    fireEvent.click(screen.getByRole("button", { name: "下载 1.4.0" }));
    expect(open).toHaveBeenCalledWith(
      "https://cdn.example.com/app/App-1.4.0.exe",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("explains an application with no update target instead of a blank ledger", async () => {
    const fake = transport();
    (fake.targets.list as ReturnType<typeof vi.fn>).mockResolvedValue({
      items: [],
      pageInfo: { page: 1, pageSize: 100, totalItems: "0" },
    });
    renderDrawer(fake);

    await screen.findByText(/该目标还没有发布记录/);
    expect(screen.queryByLabelText(copy.actions.selectTarget)).toBeNull();
  });
});
