import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  AppDownloadProfileServiceError,
  createAppDownloadProfileService,
  isAppDownloadProfileForbidden,
  type DownloadProfileTransport,
} from "../src/services/app-download-profile";
import {
  validateAppDownloadProfileInput,
  type AppDownloadProfileInput,
} from "../src/types/app-download-profile";

const retrieve = vi.fn();
const update = vi.fn();

const transport: DownloadProfileTransport = {
  applications: {
    appstore: {
      applications: {
        downloadProfile: { retrieve, update },
      },
    },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

function validInput(overrides: Partial<AppDownloadProfileInput> = {}): AppDownloadProfileInput {
  return {
    mobileAppQrUrl: "https://appstore.example.com/app/acme-notes",
    miniprogramQrUrl: "https://appstore.example.com/mp/miniprogram-wechat/acme-notes",
    miniprogramPlatformCode: "wechat",
    ...overrides,
  };
}

describe("App Store download profile service", () => {
  it("maps the stored profile", async () => {
    retrieve.mockResolvedValue({
      appId: "acme-notes",
      mobileAppQrUrl: "https://appstore.example.com/mobile",
      miniprogramQrUrl: "https://appstore.example.com/mini",
      miniprogramPlatformCode: "wechat",
      version: 3,
      updatedBy: "ops-1",
      updatedAt: "2026-12-14T00:00:00Z",
    });

    const service = createAppDownloadProfileService(transport);
    const profile = await service.retrieve("acme-notes");

    expect(retrieve).toHaveBeenCalledWith("acme-notes");
    expect(profile).toEqual({
      appId: "acme-notes",
      mobileAppQrUrl: "https://appstore.example.com/mobile",
      miniprogramQrUrl: "https://appstore.example.com/mini",
      miniprogramPlatformCode: "wechat",
      version: 3,
      updatedBy: "ops-1",
      updatedAt: "2026-12-14T00:00:00Z",
    });
  });

  it("reports an empty profile for an application that was never configured", async () => {
    retrieve.mockResolvedValue({ appId: "acme-notes", version: 0 });
    const service = createAppDownloadProfileService(transport);
    expect(await service.retrieve("acme-notes")).toEqual({ appId: "acme-notes", version: 0 });
  });

  it("reads the item out of a full envelope too", async () => {
    retrieve.mockResolvedValue({
      code: 0,
      data: {
        item: {
          app_id: "acme-notes",
          mobile_app_qr_url: "https://appstore.example.com/mobile",
          version: 1,
        },
      },
      traceId: "trace-1",
    });
    const service = createAppDownloadProfileService(transport);
    const profile = await service.retrieve("acme-notes");
    expect(profile.mobileAppQrUrl).toBe("https://appstore.example.com/mobile");
  });

  it("sends the complete replacement with an idempotency key", async () => {
    update.mockResolvedValue({ appId: "acme-notes", version: 2 });
    const service = createAppDownloadProfileService(transport);
    await service.save("acme-notes", validInput());

    expect(update).toHaveBeenCalledTimes(1);
    const [appId, body, params] = update.mock.calls[0] as [
      string,
      Record<string, unknown>,
      { idempotencyKey: string },
    ];
    expect(appId).toBe("acme-notes");
    expect(body).toEqual({
      mobileAppQrUrl: "https://appstore.example.com/app/acme-notes",
      miniprogramQrUrl: "https://appstore.example.com/mp/miniprogram-wechat/acme-notes",
      miniprogramPlatformCode: "wechat",
    });
    expect(params.idempotencyKey).toBeTruthy();
  });

  it("refuses an invalid target before dispatch", async () => {
    const service = createAppDownloadProfileService(transport);
    await expect(
      service.save("acme-notes", validInput({ mobileAppQrUrl: "/relative/path" })),
    ).rejects.toBeInstanceOf(AppDownloadProfileServiceError);
    expect(update).not.toHaveBeenCalled();
  });

  it("normalizes forbidden failures", async () => {
    retrieve.mockRejectedValue({ status: 403, detail: "no permission" });
    const service = createAppDownloadProfileService(transport);
    const error = await service.retrieve("acme-notes").catch((nextError: unknown) => nextError);
    expect(isAppDownloadProfileForbidden(error)).toBe(true);
  });

  it("rejects a blank application id", async () => {
    const service = createAppDownloadProfileService(transport);
    await expect(service.retrieve("   ")).rejects.toBeInstanceOf(AppDownloadProfileServiceError);
    expect(retrieve).not.toHaveBeenCalled();
  });
});

describe("validateAppDownloadProfileInput", () => {
  it("accepts empty targets and a named platform", () => {
    expect(
      validateAppDownloadProfileInput({
        mobileAppQrUrl: "",
        miniprogramQrUrl: "",
        miniprogramPlatformCode: "",
      }),
    ).toEqual([]);
    expect(validateAppDownloadProfileInput(validInput())).toEqual([]);
  });

  it("rejects non-http targets", () => {
    expect(
      validateAppDownloadProfileInput(validInput({ mobileAppQrUrl: "ftp://example.com/x" })).map(
        (issue) => issue.code,
      ),
    ).toEqual(["mobile-qr-invalid"]);
    expect(
      validateAppDownloadProfileInput(validInput({ miniprogramQrUrl: "app://mini" })).map(
        (issue) => issue.code,
      ),
    ).toEqual(["miniprogram-qr-invalid"]);
  });

  it("rejects a platform without a mini-program target", () => {
    expect(
      validateAppDownloadProfileInput(
        validInput({ miniprogramQrUrl: "", miniprogramPlatformCode: "wechat" }),
      ).map((issue) => issue.code),
    ).toEqual(["miniprogram-platform-requires-url"]);
  });

  it("rejects a target with whitespace", () => {
    expect(
      validateAppDownloadProfileInput(
        validInput({ mobileAppQrUrl: "https://example.com/a b" }),
      ).map((issue) => issue.code),
    ).toEqual(["mobile-qr-invalid"]);
  });
});
