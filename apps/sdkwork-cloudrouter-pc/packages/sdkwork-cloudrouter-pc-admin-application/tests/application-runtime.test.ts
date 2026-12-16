import { describe, expect, it } from "vitest";

import {
  buildApplicationRuntimeUpdate,
  DEFAULT_APPLICATION_RUNTIME,
  toApplicationRuntimeForm,
  validateApplicationRuntimeForm,
  type ApplicationRuntimeForm,
} from "../src/services/application-runtime";

describe("application runtime settings mapping", () => {
  it("falls back to the backend defaults for a deployment that never saved settings", () => {
    expect(toApplicationRuntimeForm({})).toEqual(DEFAULT_APPLICATION_RUNTIME);
  });

  it("reads the public media URL and filing fields from the settings response", () => {
    const form = toApplicationRuntimeForm({
      siteName: "Acme Router",
      logo: { kind: "image", source: "external_url", publicUrl: "https://cdn.example.test/logo.png" },
      icon: { kind: "image", source: "drive", id: "asset-1", url: "/api/assets/asset-1" },
      icpRecordNumber: "京ICP备00000000号-1",
      icpRecordUrl: "https://beian.miit.gov.cn/",
      policeRecordNumber: "京公网安备 11000000000000号",
      policeRecordUrl: "https://beian.mps.gov.cn/",
    });

    expect(form.siteName).toBe("Acme Router");
    expect(form.logoUrl).toBe("https://cdn.example.test/logo.png");
    expect(form.iconUrl).toBe("/api/assets/asset-1");
    expect(form.icpRecordNumber).toBe("京ICP备00000000号-1");
    expect(form.policeRecordUrl).toBe("https://beian.mps.gov.cn/");
  });

  it("reads the membership feature switch and defaults it on for older responses", () => {
    expect(toApplicationRuntimeForm({}).membershipEnabled).toBe(true);
    expect(toApplicationRuntimeForm({ membershipEnabled: false }).membershipEnabled).toBe(false);
    expect(toApplicationRuntimeForm({ membershipEnabled: true }).membershipEnabled).toBe(true);
  });
});

describe("application runtime update payload", () => {
  const base = DEFAULT_APPLICATION_RUNTIME;

  it("sends every text field but leaves an unchanged media resource untouched", () => {
    const previous: ApplicationRuntimeForm = { ...base, logoUrl: "https://cdn.example.test/old.png" };
    const payload = buildApplicationRuntimeUpdate({ ...previous, siteName: "  Acme  " }, previous);

    expect(payload.siteName).toBe("Acme");
    expect(payload.icpRecordNumber).toBe("");
    expect("logo" in payload).toBe(false);
    expect("icon" in payload).toBe(false);
    expect("favicon" in payload).toBe(false);
  });

  it("sends the membership feature switch", () => {
    const payload = buildApplicationRuntimeUpdate(
      { ...base, membershipEnabled: false },
      base,
    );

    expect(payload.membershipEnabled).toBe(false);
    expect(
      buildApplicationRuntimeUpdate({ ...base, membershipEnabled: true }, base).membershipEnabled,
    ).toBe(true);
  });

  it("writes an external-url media resource when a media URL changes", () => {
    const payload = buildApplicationRuntimeUpdate(
      { ...base, logoUrl: " https://cdn.example.test/new.png " },
      base,
    );

    expect(payload.logo).toEqual({
      kind: "image",
      source: "external_url",
      url: "https://cdn.example.test/new.png",
      publicUrl: "https://cdn.example.test/new.png",
    });
  });

  it("sends the explicit clear shape when an existing media URL is cleared", () => {
    const previous: ApplicationRuntimeForm = { ...base, faviconUrl: "/favicon.ico" };
    const payload = buildApplicationRuntimeUpdate({ ...previous, faviconUrl: "" }, previous);

    expect(payload.favicon).toEqual({ kind: "image", source: "external_url", publicUrl: "" });
  });
});

describe("application runtime validation", () => {
  it("accepts the default runtime document", () => {
    expect(validateApplicationRuntimeForm(DEFAULT_APPLICATION_RUNTIME)).toBeNull();
  });

  it("requires a non-blank application name", () => {
    expect(
      validateApplicationRuntimeForm({ ...DEFAULT_APPLICATION_RUNTIME, siteName: "   " }),
    ).toEqual({ field: "siteName", reason: "required" });
  });

  it("rejects invalid colors and non-http filing links", () => {
    expect(
      validateApplicationRuntimeForm({ ...DEFAULT_APPLICATION_RUNTIME, brandColor: "blue" }),
    ).toEqual({ field: "brandColor", reason: "color" });
    expect(
      validateApplicationRuntimeForm({
        ...DEFAULT_APPLICATION_RUNTIME,
        icpRecordUrl: "javascript:alert(1)",
      }),
    ).toEqual({ field: "icpRecordUrl", reason: "url" });
  });

  it("accepts ICP filing metadata and root-relative support links", () => {
    expect(
      validateApplicationRuntimeForm({
        ...DEFAULT_APPLICATION_RUNTIME,
        icpRecordNumber: "京ICP备00000000号-1",
        icpRecordUrl: "https://beian.miit.gov.cn/",
        policeRecordNumber: "京公网安备 11000000000000号",
        policeRecordUrl: "https://beian.mps.gov.cn/",
        supportUrl: "/support",
      }),
    ).toBeNull();
  });

  it("accepts either state of the membership feature switch", () => {
    expect(
      validateApplicationRuntimeForm({ ...DEFAULT_APPLICATION_RUNTIME, membershipEnabled: false }),
    ).toBeNull();
  });
});
