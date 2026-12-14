/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppDownloadSettingsDrawer } from "../src/components/AppDownloadSettingsDrawer";
import { useApplicationCatalogMessages } from "../src/i18n";
import {
  AppDownloadProfileServiceError,
  type AppDownloadProfileService,
} from "../src/services/app-download-profile";
import type { AppDownloadProfile } from "../src/types/app-download-profile";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function createService(profile?: AppDownloadProfile): AppDownloadProfileService {
  return {
    retrieve: vi.fn().mockResolvedValue(profile ?? { appId: "acme-notes", version: 0 }),
    save: vi.fn().mockResolvedValue({ appId: "acme-notes", version: 1 }),
  };
}

function Harness({
  service,
  onClose = () => undefined,
  onSaved = () => undefined,
}: {
  service: AppDownloadProfileService;
  onClose?: () => void;
  onSaved?: () => void;
}) {
  const messages = useApplicationCatalogMessages();
  return (
    <AppDownloadSettingsDrawer
      appId="acme-notes"
      appName="Acme Notes"
      messages={messages}
      onClose={onClose}
      onSaved={onSaved}
      service={service}
    />
  );
}

describe("AppDownloadSettingsDrawer", () => {
  it("loads the stored scan targets into the form", async () => {
    const service = createService({
      appId: "acme-notes",
      mobileAppQrUrl: "https://appstore.example.com/mobile",
      miniprogramQrUrl: "https://appstore.example.com/mini",
      miniprogramPlatformCode: "wechat",
      version: 2,
      updatedBy: "ops-1",
    });
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <Harness service={service} />
      </SdkworkI18nProvider>,
    );

    expect(await screen.findByText("/app/acme-notes")).toBeTruthy();
    expect(
      (screen.getByLabelText("移动端 App 二维码链接") as HTMLInputElement).value,
    ).toBe("https://appstore.example.com/mobile");
    expect(
      (screen.getByLabelText("小程序二维码链接") as HTMLInputElement).value,
    ).toBe("https://appstore.example.com/mini");
    expect(service.retrieve).toHaveBeenCalledWith("acme-notes");
  });

  it("keeps an invalid target in the form and never calls save", async () => {
    const service = createService();
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <Harness service={service} />
      </SdkworkI18nProvider>,
    );

    fireEvent.change(await screen.findByLabelText("移动端 App 二维码链接"), {
      target: { value: "app://not-http" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    expect(await screen.findByText("请填写以 http:// 或 https:// 开头的绝对地址。")).toBeTruthy();
    expect(service.save).not.toHaveBeenCalled();
  });

  it("saves the trimmed replacement and reports success", async () => {
    const service = createService();
    const onSaved = vi.fn();
    const onClose = vi.fn();
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <Harness onClose={onClose} onSaved={onSaved} service={service} />
      </SdkworkI18nProvider>,
    );

    fireEvent.change(await screen.findByLabelText("移动端 App 二维码链接"), {
      target: { value: "  https://appstore.example.com/mobile  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() => expect(service.save).toHaveBeenCalledTimes(1));
    expect(service.save).toHaveBeenCalledWith("acme-notes", {
      mobileAppQrUrl: "  https://appstore.example.com/mobile  ",
      miniprogramQrUrl: "",
      miniprogramPlatformCode: "",
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("explains a forbidden load", async () => {
    const service: AppDownloadProfileService = {
      retrieve: vi
        .fn()
        .mockRejectedValue(new AppDownloadProfileServiceError("forbidden", "no permission", 403)),
      save: vi.fn(),
    };
    render(
      <SdkworkI18nProvider locale="zh-CN">
        <Harness service={service} />
      </SdkworkI18nProvider>,
    );

    expect(
      await screen.findByText("当前账号没有维护下载设置的权限。"),
    ).toBeTruthy();
  });
});
