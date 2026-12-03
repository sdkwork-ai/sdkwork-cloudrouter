/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApplicationUpdateDialog, createAppUpdateService } from "../src";
import { zh } from "../src/i18n/zh-CN/iam/application/catalog";
import type { AppUpdateTransport } from "../src";

/**
 * Application update & distribution workbench: the platform matrix, the manual
 * update configuration, the publish/rollout/rollback commands, and the package
 * download entry all render from the Deploy update-target client behind the
 * service seam.
 */

const copy = zh.appUpdate;

const windowsTarget = {
  allowDowngrade: false,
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
  forceUpdate: true,
  id: "target-win-x64",
  label: "Windows 10/11",
  minimumSupportedVersion: "1.0.0",
  platform: "windows",
  provider: "deployments",
  publishedAt: "2026-01-02T00:00:00Z",
  requireSignature: true,
  rolloutPercentage: 25,
  rolloutState: "active",
  sha256: "a".repeat(64),
  sizeBytes: "104857600",
  supported: true,
  updateStandard: "electron-updater",
  updatedAt: "2026-01-03T00:00:00Z",
  version: "7",
};

const androidTarget = {
  ...windowsTarget,
  architecture: "arm64",
  channel: "beta",
  currentVersion: "",
  deliveryKind: "store",
  downloadUrl: "",
  forceUpdate: false,
  id: "target-android-arm64",
  label: "Android phones",
  platform: "android",
  publishedAt: undefined,
  rolloutPercentage: 100,
  storeUrl: "https://play.google.com/store/apps/details?id=com.example.app",
  updateStandard: "play-store",
  version: "1",
};

const miniProgramTarget = {
  ...windowsTarget,
  architecture: "universal",
  deliveryKind: "in_app",
  downloadUrl: "https://cdn.example.com/mini/storefront.zip",
  id: "target-generic-universal",
  label: "WeChat mini program",
  platform: "generic",
  publishedAt: undefined,
  provider: "deployments",
  updateStandard: "generic-in-app",
  version: "2",
};

const comingSoonTarget = {
  ...windowsTarget,
  architecture: "arm64",
  comingSoon: true,
  comingSoonNote: "预计 2027 Q1 上线",
  currentVersion: "",
  downloadUrl: "",
  enabled: false,
  id: "target-harmonyos-arm64",
  label: "HarmonyOS 手机",
  platform: "harmonyos",
  provider: "none",
  publishedAt: undefined,
  updateStandard: "appgallery",
  version: "1",
};

const releasePayload = {
  channel: "stable",
  downloadUrl: "https://cdn.example.com/app/App-1.4.0.exe",
  id: "release-1",
  mandatory: true,
  minimumSupportedVersion: "1.0.0",
  publishedAt: "2026-01-02T00:00:00Z",
  releaseNotes: "Fixes the update prompt",
  rolloutPercentage: 25,
  sha256: "a".repeat(64),
  sizeBytes: "104857600",
  status: "published",
  version: "1.4.0",
  versionCode: "10400",
};

function transport(overrides: Partial<AppUpdateTransport> = {}): AppUpdateTransport {
  return {
    rollout: { publish: vi.fn(async () => ({ ...windowsTarget, rolloutPercentage: 40 })) },
    summary: {
      retrieve: vi.fn(async () => ({
        appId: "deploy-1",
        missingPlatforms: ["ios"],
        platforms: [{
          currentVersion: "1.4.0",
          platform: "windows",
          publishedCount: 1,
          rolloutPercentage: 25,
          rolloutState: "active",
          supported: true,
          targetCount: 1,
        }],
        publishedCount: 1,
        targetCount: 4,
      })),
    },
    targets: {
      delete: vi.fn(async () => undefined),
      list: vi.fn(async () => ({
        items: [windowsTarget, androidTarget, miniProgramTarget, comingSoonTarget],
        pageInfo: { page: 1, pageSize: 100, totalItems: "4" },
      })),
      releases: {
        list: vi.fn(async () => ({
          items: [releasePayload, previousReleasePayload],
          pageInfo: { page: 1, pageSize: 20, totalItems: "2" },
        })),
        publish: vi.fn(async () => ({ ...releasePayload, version: "1.5.0" })),
        rollback: vi.fn(async () => ({ ...releasePayload, status: "rolled_back" })),
      },
      retrieve: vi.fn(async () => windowsTarget),
      update: vi.fn(async () => windowsTarget),
    },
    ...overrides,
  };
}

function renderView(fake: AppUpdateTransport = transport(), onOpenReleases = vi.fn()) {
  return render(
    <SdkworkI18nProvider locale="zh-CN">
      <ApplicationUpdateDialog
        app={{ id: "deploy-1", kind: "桌面应用", name: "BirdCoder" }}
        messages={copy}
        onClose={() => {}}
        onOpenReleases={onOpenReleases}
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

describe("application update workbench", () => {
  it("renders the dialog, the surface matrix and the missing mandatory platforms", async () => {
    renderView();

    await screen.findByText("Windows · x64");
    expect(screen.getAllByText("BirdCoder").length).toBeGreaterThan(0);
    expect(screen.getByText("Android · ARM64")).toBeTruthy();
    expect(screen.getByText("通用 / 小程序 · 通用")).toBeTruthy();
    // Desktop, mobile, container and generic surfaces are all rendered so a gap
    // is visible even when the application has no target for it.
    expect(screen.getByText("桌面端")).toBeTruthy();
    expect(screen.getByText("移动端")).toBeTruthy();
    expect(screen.getByText("容器与镜像")).toBeTruthy();

    expect(screen.getAllByText(/iOS/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/HarmonyOS/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("25%").length).toBeGreaterThan(0);
    expect(screen.getAllByText("已发布").length).toBeGreaterThan(0);
    // A platform that is not built yet stays visible as "coming soon" with its
    // operator note, offers no download, and cannot publish.
    expect(screen.getByText("HarmonyOS · ARM64")).toBeTruthy();
    expect(screen.getAllByText("敬请期待").length).toBeGreaterThan(0);
    expect(screen.getByText("预计 2027 Q1 上线")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "发布版本 harmonyos/arm64" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.queryByRole("button", { name: "下载 harmonyos/arm64" })).toBeNull();
    // No page-level or dialog tabs: the matrix is the dialog's content, and the
    // release ledger is a drawer of its own.
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
  });

  it("opens the application's release drawer from the toolbar", async () => {
    const onOpenReleases = vi.fn();
    renderView(transport(), onOpenReleases);

    await screen.findByText("Windows · x64");
    fireEvent.click(screen.getByRole("button", { name: copy.actions.releases }));
    expect(onOpenReleases).toHaveBeenCalledTimes(1);
  });

  it("publishes a version from the platform row", async () => {
    const fake = transport();
    renderView(fake);

    await screen.findByText("Windows · x64");
    fireEvent.click(screen.getByRole("button", { name: "发布版本 windows/x64" }));

    await screen.findByLabelText(copy.fields.version);
    const versionInput = screen.getByLabelText(copy.fields.version);
    fireEvent.change(versionInput, { target: { value: "1.5.0" } });
    fireEvent.click(screen.getByRole("button", { name: "发布版本" }));

    await waitFor(() => expect(fake.targets.releases.publish).toHaveBeenCalledTimes(1));
    const call = (fake.targets.releases.publish as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call?.[0]).toBe("deploy-1");
    expect(call?.[1]).toBe("windows");
    expect(call?.[2]).toBe("x64");
    expect(call?.[3]).toMatchObject({
      channel: "stable",
      downloadUrl: "https://cdn.example.com/app/App-1.4.0.exe",
      version: "1.5.0",
    });
    await screen.findByText(copy.notices.published);
  });

  it("saves the manual update configuration of one target", async () => {
    const fake = transport();
    renderView(fake);

    await screen.findByText("Windows · x64");
    fireEvent.click(screen.getByRole("button", { name: "更新配置 windows/x64" }));

    await screen.findByText("更新协议");
    const downloadInput = screen.getByDisplayValue("https://cdn.example.com/app/App-1.4.0.exe");
    fireEvent.change(downloadInput, { target: { value: "https://cdn.example.com/app/App-1.4.2.exe" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(fake.targets.update).toHaveBeenCalledTimes(1));
    const call = (fake.targets.update as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call?.[0]).toBe("deploy-1");
    expect(call?.[1]).toBe("windows");
    expect(call?.[2]).toBe("x64");
    expect(call?.[3]).toMatchObject({
      downloadUrl: "https://cdn.example.com/app/App-1.4.2.exe",
      forceUpdate: true,
      updateStandard: "electron-updater",
    });
    await screen.findByText(copy.notices.saved);
  });

  it("pauses a rollout without publishing a version", async () => {
    const fake = transport();
    renderView(fake);

    await screen.findByText("Windows · x64");
    fireEvent.click(screen.getByRole("button", { name: "灰度控制 windows/x64" }));

    await screen.findByText("灰度状态");
    fireEvent.change(screen.getByLabelText(copy.fields.rollout), { target: { value: "40" } });
    fireEvent.change(screen.getByLabelText(copy.fields.rolloutState), {
      target: { value: "paused" },
    });
    fireEvent.click(screen.getByRole("button", { name: "灰度控制" }));

    await waitFor(() => expect(fake.rollout.publish).toHaveBeenCalledTimes(1));
    const call = (fake.rollout.publish as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call?.[3]).toEqual({ rolloutPercentage: 40, state: "paused" });
    await screen.findByText(copy.notices.rolloutUpdated);
  });

  it("opens the published package for download", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderView();

    await screen.findByText("Windows · x64");
    fireEvent.click(screen.getByRole("button", { name: "下载 windows/x64" }));

    expect(open).toHaveBeenCalledWith(
      "https://cdn.example.com/app/App-1.4.0.exe",
      "_blank",
      "noopener,noreferrer",
    );

    // A store delivery has no package URL; the store page is what "download"
    // means for a mobile target.
    fireEvent.click(screen.getByRole("button", { name: "打开商店页 android/arm64" }));
    expect(open).toHaveBeenCalledWith(
      "https://play.google.com/store/apps/details?id=com.example.app",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("adds a target for a platform that has none, then configures it", async () => {
    renderView();

    await screen.findByText("Windows · x64");
    const desktop = document.querySelector('[data-update-surface="desktop"]') as HTMLElement;
    fireEvent.click(within(desktop).getByRole("button", { name: copy.actions.addTarget }));

    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText(copy.fields.architecture), {
      target: { value: "arm64" },
    });
    // The add dialog hands the selected pair to the configuration dialog, which
    // is where the operator fills the installer facts before the target exists.
    fireEvent.click(screen.getByRole("button", { name: copy.actions.configure }));

    await screen.findByText("更新协议");
    expect(screen.getByText("Windows · arm64")).toBeTruthy();
  });
});
