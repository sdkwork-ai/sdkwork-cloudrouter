/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApplicationRuntimeConfigSection } from "../src/pages/ApplicationRuntimeConfigSection";
import {
  DEFAULT_APPLICATION_RUNTIME,
  type ApplicationRuntimeForm,
  type ApplicationRuntimeService,
} from "../src/services/application-runtime";
import { zh } from "../src/i18n/zh-CN/iam/application/catalog";

const copy = zh.applicationConfig.runtime;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function fakeService(
  loaded: ApplicationRuntimeForm = {
    ...DEFAULT_APPLICATION_RUNTIME,
    siteName: "Acme Router",
    logoUrl: "https://cdn.example.test/logo.png",
    icpRecordNumber: "京ICP备00000000号-1",
  },
): ApplicationRuntimeService {
  return {
    retrieve: vi.fn(async (_appId: string) => loaded),
    save: vi.fn(async (_appId: string, input) => input),
  };
}

function renderSection(service: ApplicationRuntimeService) {
  return render(
    <SdkworkI18nProvider locale="zh-CN">
      <ApplicationRuntimeConfigSection appId="sdkwork-birdcoder" service={service} />
    </SdkworkI18nProvider>,
  );
}

function inputById(id: string): HTMLInputElement {
  const element = document.getElementById(id);
  expect(element, `input #${id}`).not.toBeNull();
  return element as HTMLInputElement;
}

describe("application runtime settings section", () => {
  it("renders the loaded application name, logo and filing information", async () => {
    renderSection(fakeService());

    await waitFor(() => {
      expect(inputById("application-runtime-site-name").value).toBe("Acme Router");
    });
    expect(inputById("application-runtime-logo-url").value).toBe("https://cdn.example.test/logo.png");
    expect(inputById("application-runtime-icp-number").value).toBe("京ICP备00000000号-1");
    expect(screen.getAllByText(copy.title).length).toBeGreaterThan(0);
  });

  it("saves an edited name with the loaded snapshot as the media baseline", async () => {
    const service = fakeService();
    renderSection(service);
    await waitFor(() => {
      expect(inputById("application-runtime-site-name").value).toBe("Acme Router");
    });

    const save = screen.getByRole("button", { name: copy.save }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    fireEvent.change(inputById("application-runtime-site-name"), {
      target: { value: "Acme Cloud Router" },
    });
    await waitFor(() => {
      expect(save.disabled).toBe(false);
    });
    fireEvent.click(save);

    await waitFor(() => {
      expect(service.save).toHaveBeenCalledTimes(1);
    });
    const [appId, input, previous] = (service.save as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      ApplicationRuntimeForm,
      ApplicationRuntimeForm,
    ];
    expect(appId).toBe("sdkwork-birdcoder");
    expect(service.retrieve).toHaveBeenCalledWith("sdkwork-birdcoder");
    expect(input.siteName).toBe("Acme Cloud Router");
    expect(previous.siteName).toBe("Acme Router");
    expect(previous.logoUrl).toBe("https://cdn.example.test/logo.png");
    await waitFor(() => {
      expect(screen.getByText(copy.saved)).toBeTruthy();
    });
  });

  it("blocks saving an invalid color and explains which field is wrong", async () => {
    const service = fakeService();
    renderSection(service);
    await waitFor(() => {
      expect(inputById("application-runtime-brand-color").value).toBe("#0f172a");
    });

    fireEvent.change(inputById("application-runtime-brand-color"), {
      target: { value: "blue" },
    });

    await waitFor(() => {
      expect(screen.getByText(new RegExp(copy.validation.color, "u"))).toBeTruthy();
    });
    const save = screen.getByRole("button", { name: copy.save }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
  });

  it("lets the operator discard unsaved changes and blocks reload while dirty", async () => {
    const service = fakeService();
    renderSection(service);
    await waitFor(() => {
      expect(inputById("application-runtime-site-name").value).toBe("Acme Router");
    });

    const reload = screen.getByRole("button", { name: copy.reload }) as HTMLButtonElement;
    expect(reload.disabled).toBe(false);

    fireEvent.change(inputById("application-runtime-site-name"), {
      target: { value: "Acme Draft" },
    });
    await waitFor(() => {
      expect(screen.getByText(copy.unsavedChanges)).toBeTruthy();
    });
    expect(reload.disabled).toBe(true);

    const discard = screen.getByRole("button", { name: copy.discard }) as HTMLButtonElement;
    expect(discard.disabled).toBe(false);
    fireEvent.click(discard);

    await waitFor(() => {
      expect(inputById("application-runtime-site-name").value).toBe("Acme Router");
    });
    expect(screen.getByText(copy.unchanged)).toBeTruthy();
    expect((screen.getByRole("button", { name: copy.save }) as HTMLButtonElement).disabled).toBe(true);
    expect(reload.disabled).toBe(false);
    expect(service.save).not.toHaveBeenCalled();
  });

  it("saves dirty valid changes with Ctrl+S", async () => {
    const service = fakeService();
    renderSection(service);
    await waitFor(() => {
      expect(inputById("application-runtime-site-name").value).toBe("Acme Router");
    });

    fireEvent.change(inputById("application-runtime-site-name"), {
      target: { value: "Acme Keyboard" },
    });
    fireEvent.keyDown(window, { ctrlKey: true, key: "s" });

    await waitFor(() => {
      expect(service.save).toHaveBeenCalledTimes(1);
    });
    const [appId, input] = (service.save as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      ApplicationRuntimeForm,
    ];
    expect(appId).toBe("sdkwork-birdcoder");
    expect(input.siteName).toBe("Acme Keyboard");
    await waitFor(() => {
      expect(screen.getByText(copy.saved)).toBeTruthy();
    });
  });

  it("saves the membership feature switch from the application settings", async () => {
    const service = fakeService();
    renderSection(service);
    await waitFor(() => {
      expect(inputById("application-runtime-site-name").value).toBe("Acme Router");
    });

    const membership = screen.getByRole("switch", { name: copy.membershipEnabled });
    expect((membership as HTMLButtonElement).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(membership);
    await waitFor(() => {
      expect((membership as HTMLButtonElement).getAttribute("aria-checked")).toBe("false");
    });
    fireEvent.click(screen.getByRole("button", { name: copy.save }));

    await waitFor(() => {
      expect(service.save).toHaveBeenCalledTimes(1);
    });
    const [appId, input] = (service.save as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      ApplicationRuntimeForm,
    ];
    expect(appId).toBe("sdkwork-birdcoder");
    expect(input.membershipEnabled).toBe(false);
  });

  it("clears a media URL through its clear control", async () => {
    renderSection(fakeService());
    await waitFor(() => {
      expect(inputById("application-runtime-logo-url").value).toBe(
        "https://cdn.example.test/logo.png",
      );
    });

    fireEvent.click(
      screen.getByRole("button", { name: `${copy.clearMedia} ${copy.logoUrl}` }),
    );
    await waitFor(() => {
      expect(inputById("application-runtime-logo-url").value).toBe("");
    });
    expect(screen.getByText(copy.unsavedChanges)).toBeTruthy();
  });

  it("updates the live brand preview while editing the draft", async () => {
    const { container } = renderSection(fakeService());
    await waitFor(() => {
      expect(inputById("application-runtime-site-name").value).toBe("Acme Router");
    });
    const preview = container.querySelector("[data-application-runtime-preview]");
    expect(preview).not.toBeNull();
    expect(within(preview as HTMLElement).getByText("Acme Router")).toBeTruthy();
    expect(within(preview as HTMLElement).getByText("京ICP备00000000号-1")).toBeTruthy();

    fireEvent.change(inputById("application-runtime-site-name"), {
      target: { value: "Nebula Gateway" },
    });
    const icp = inputById("application-runtime-icp-number");
    fireEvent.change(icp, { target: { value: "沪ICP备00000000号-2" } });

    await waitFor(() => {
      expect(within(preview as HTMLElement).getByText("Nebula Gateway")).toBeTruthy();
    });
    expect(within(preview as HTMLElement).getByText("沪ICP备00000000号-2")).toBeTruthy();
    expect(within(preview as HTMLElement).queryByText("京ICP备00000000号-1")).toBeNull();
  });

  it("exposes the colour picker with an accessible name", async () => {
    renderSection(fakeService());
    await waitFor(() => {
      expect(inputById("application-runtime-brand-color").value).toBe("#0f172a");
    });
    const picker = screen.getByLabelText(`${copy.brandColor} · ${copy.colorPicker}`);
    expect((picker as HTMLInputElement).value).toBe("#0f172a");
  });
});
