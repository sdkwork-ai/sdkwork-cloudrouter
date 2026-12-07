import { describe, expect, it, vi } from "vitest";

import {
  buildPublishBody,
  buildRolloutBody,
  buildTargetBody,
  classifyAppUpdateError,
  createAppUpdateService,
  emptyPublishDraft,
  emptyTargetDraft,
  isSafeUpdateHref,
  mapAppUpdateReleasePage,
  mapAppUpdateSummary,
  mapAppUpdateTarget,
  normalizeUpdateHref,
  rolloutDraftFrom,
  targetDraftFrom,
  validatePublishDraft,
  validateRolloutDraft,
  validateTargetDraft,
  type AppUpdateTransport,
  type AppUpdateTargetRecord,
} from "../src";

/**
 * Application update service: the Deploy update-target wire shape in, typed
 * records out; drafts in, request bodies out; invalid forms refused before the
 * network. The workbench depends on every mapping here.
 */

const targetPayload = {
  allowDowngrade: true,
  allowPrerelease: true,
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
  id: "target-1",
  label: "Windows 10/11",
  minimumSupportedVersion: "1.0.0",
  minOsVersion: "10.0",
  platform: "windows",
  provider: "deployments",
  publishedAt: "2026-01-02T00:00:00Z",
  releaseNotesUrl: "https://example.com/releases/1.4.0",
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

const releasePayload = {
  channel: "stable",
  downloadUrl: "https://cdn.example.com/app/App-1.4.0.exe",
  id: "release-1",
  mandatory: true,
  minimumSupportedVersion: "1.0.0",
  publishedAt: "2026-01-02T00:00:00Z",
  releaseNotes: "Fixes the update prompt",
  rolloutPercentage: 25,
  status: "published",
  version: "1.4.0",
  versionCode: "10400",
};

function transport(overrides: Partial<AppUpdateTransport> = {}): AppUpdateTransport {
  return {
    rollout: { publish: vi.fn(async () => targetPayload) },
    summary: {
      retrieve: vi.fn(async () => ({
        appId: "deploy-1",
        missingPlatforms: ["android"],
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
        targetCount: 1,
      })),
    },
    targets: {
      delete: vi.fn(async () => undefined),
      list: vi.fn(async () => ({
        items: [targetPayload],
        pageInfo: { page: 1, pageSize: 100, totalItems: "1" },
      })),
      releases: {
        list: vi.fn(async () => ({
          items: [releasePayload],
          pageInfo: { page: 1, pageSize: 20, totalItems: "1" },
        })),
        publish: vi.fn(async () => releasePayload),
        rollback: vi.fn(async () => ({ ...releasePayload, status: "rolled_back" })),
      },
      retrieve: vi.fn(async () => targetPayload),
      update: vi.fn(async () => targetPayload),
    },
    ...overrides,
  };
}

describe("application update target mapping", () => {
  it("maps every installer, policy and rollout fact of one target", () => {
    const target = mapAppUpdateTarget(targetPayload);

    expect(target).toMatchObject({
      appId: "deploy-1",
      architecture: "x64",
      channel: "stable",
      currentVersion: "1.4.0",
      deliveryKind: "installer",
      forceUpdate: true,
      platform: "windows",
      provider: "deployments",
      rolloutPercentage: 25,
      rolloutState: "active",
      updateStandard: "electron-updater",
    });
    expect(target?.allowedChannels).toEqual(["stable", "beta"]);
    expect(target?.downloadUrl).toBe("https://cdn.example.com/app/App-1.4.0.exe");
    expect(target?.sizeBytes).toBe("104857600");
    expect(target?.publishedAt).toBe("2026-01-02T00:00:00Z");
    expect(target?.version).toBe("7");
  });

  it("maps and enforces the coming-soon announcement", async () => {
    const source = {
      ...targetPayload,
      comingSoon: true,
      comingSoonNote: "预计 2027 Q1 上线",
    };
    const target = mapAppUpdateTarget(source);
    expect(target?.comingSoon).toBe(true);
    expect(target?.comingSoonNote).toBe("预计 2027 Q1 上线");

    const draft = targetDraftFrom(target!);
    const body = buildTargetBody(draft);
    // The console never sends an inconsistent pair: a coming-soon target is
    // disabled and provider-less, exactly like the service enforces.
    expect(body).toMatchObject({
      comingSoon: true,
      comingSoonNote: "预计 2027 Q1 上线",
      enabled: false,
      provider: "none",
    });

    expect(validateTargetDraft({ ...draft, comingSoonNote: "x".repeat(161) }, "windows"))
      .toContainEqual({
        code: "target-coming-soon-note-too-long",
        field: "comingSoonNote",
      });
  });

  it("does not demand a store page for a coming-soon platform", () => {
    const issues = validateTargetDraft(
      {
        ...emptyTargetDraft("android"),
        comingSoon: true,
        storeUrl: "",
        updateStandard: "play-store",
      },
      "android",
    );
    expect(issues.map((issue) => issue.code)).not.toContain("target-store-url-required");
  });

  it("normalizes unknown vocabulary instead of failing a row", () => {
    const target = mapAppUpdateTarget({
      ...targetPayload,
      channel: "canary",
      deliveryKind: "sideways",
      platform: "solaris",
      provider: "partners",
      rolloutState: "warming",
      updateStandard: "custom-protocol",
    });

    // An unknown but well-formed platform degrades to the generic surface, so a
    // newer backend platform still renders rather than disappearing.
    expect(target?.platform).toBe("generic");
    expect(target?.channel).toBe("stable");
    expect(target?.deliveryKind).toBe("unclassified");
    expect(target?.provider).toBe("deployments");
    expect(target?.rolloutState).toBe("active");
  });

  it("reads the target page window and its total", async () => {
    const page = await createAppUpdateService(transport()).listTargets("deploy-1");

    expect(page.items).toHaveLength(1);
    expect(page.pageInfo.totalItems).toBe(1);
    expect(page.pageInfo.hasMore).toBe(false);
  });

  it("maps the app summary with its missing mandatory platforms", async () => {
    const summary = await createAppUpdateService(transport()).retrieveSummary("deploy-1");

    expect(summary.missingPlatforms).toEqual(["android"]);
    expect(summary.platforms[0]).toMatchObject({
      currentVersion: "1.4.0",
      platform: "windows",
      publishedCount: 1,
    });
  });

  it("maps a release ledger page", async () => {
    const page = await createAppUpdateService(transport()).listReleases(
      "deploy-1",
      "windows",
      "x64",
    );

    expect(page.items[0]).toMatchObject({
      mandatory: true,
      releaseNotes: "Fixes the update prompt",
      status: "published",
      version: "1.4.0",
      versionCode: "10400",
    });
  });

  it("maps an unreported summary from the raw wire", () => {
    const summary = mapAppUpdateSummary({ appId: "deploy-9" }, "deploy-9");
    // Counts the backend did not report stay absent instead of becoming zero.
    expect(summary.targetCount).toBeUndefined();
    expect(summary.publishedCount).toBeUndefined();
    expect(summary.missingPlatforms).toEqual([]);
  });

  it("maps a page without pageInfo from the returned row count", () => {
    const page = mapAppUpdateReleasePage({ items: [releasePayload] }, 1, 20);
    expect(page.pageInfo.hasMore).toBe(false);
    expect(page.pageInfo.page).toBe(1);
  });
});

describe("application update service operations", () => {
  it("sends the manual configuration body and returns the mapped target", async () => {
    const fake = transport();
    const service = createAppUpdateService(fake);
    const draft = {
      ...targetDraftFrom(mapAppUpdateTarget(targetPayload)!),
      downloadUrl: "cdn.example.com/app/App-1.4.0.exe",
      currentVersion: " 1.4.1 ",
    };

    const saved = await service.saveTarget("deploy-1", "windows", "x64", draft);

    expect(saved.currentVersion).toBe("1.4.0");
    const call = (fake.targets.update as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call?.[0]).toBe("deploy-1");
    expect(call?.[1]).toBe("windows");
    expect(call?.[2]).toBe("x64");
    expect(call?.[3]).toMatchObject({
      channel: "stable",
      currentVersion: "1.4.1",
      deliveryKind: "installer",
      // A bare host is normalized to https before it reaches the wire.
      downloadUrl: "https://cdn.example.com/app/App-1.4.0.exe",
      forceUpdate: true,
      rolloutPercentage: 25,
      updateStandard: "electron-updater",
    });
    expect(call?.[4]).toMatchObject({ idempotencyKey: expect.any(String) });
  });

  it("publishes a version onto the target channel", async () => {
    const fake = transport();
    const service = createAppUpdateService(fake);
    const draft = {
      ...emptyPublishDraft(mapAppUpdateTarget(targetPayload)!),
      downloadUrl: "https://cdn.example.com/app/App-1.4.1.exe",
      releaseNotes: " Stability fixes ",
      version: "1.4.1",
    };

    const release = await service.publishRelease("deploy-1", "windows", "x64", draft);

    expect(release.version).toBe("1.4.0");
    const call = (fake.targets.releases.publish as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call?.[3]).toMatchObject({
      mandatory: true,
      releaseNotes: "Stability fixes",
      version: "1.4.1",
    });
  });

  it("rolls a version back with optional notes", async () => {
    const fake = transport();
    const service = createAppUpdateService(fake);

    const release = await service.rollbackRelease("deploy-1", "windows", "x64", "1.3.9", " bad build ");

    expect(release.status).toBe("rolled_back");
    const call = (fake.targets.releases.rollback as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call?.[3]).toBe("1.3.9");
    expect(call?.[4]).toEqual({ releaseNotes: "bad build" });
  });

  it("changes rollout without publishing a version", async () => {
    const fake = transport();
    const service = createAppUpdateService(fake);

    await service.updateRollout("deploy-1", "android", "arm64", {
      rolloutPercentage: "40",
      state: "paused",
    });

    const call = (fake.rollout.publish as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call?.[1]).toBe("android");
    expect(call?.[2]).toBe("arm64");
    expect(call?.[3]).toEqual({ rolloutPercentage: 40, state: "paused" });
  });

  it("deletes a target by its platform and architecture", async () => {
    const fake = transport();
    await createAppUpdateService(fake).deleteTarget("deploy-1", "ios", "universal");
    expect(fake.targets.delete).toHaveBeenCalledWith("deploy-1", "ios", "universal");
  });
});

describe("application update validation", () => {
  const windowsTarget = (): AppUpdateTargetRecord => mapAppUpdateTarget(targetPayload)!;

  it("accepts the stored target as a valid baseline", () => {
    expect(validateTargetDraft(targetDraftFrom(windowsTarget()), "windows")).toEqual([]);
  });

  it("refuses a protocol the platform cannot carry", () => {
    const issues = validateTargetDraft(
      { ...targetDraftFrom(windowsTarget()), updateStandard: "sparkle" },
      "windows",
    );
    expect(issues).toContainEqual({ code: "target-standard-incompatible", field: "updateStandard" });
  });

  it("requires the store page for a store delivery", () => {
    const issues = validateTargetDraft(
      {
        ...emptyTargetDraft("android"),
        storeUrl: "",
        updateStandard: "play-store",
      },
      "android",
    );
    expect(issues).toContainEqual({ code: "target-store-url-required", field: "storeUrl" });
  });

  it("requires a manifest URL for an external provider", () => {
    const issues = validateTargetDraft(
      { ...targetDraftFrom(windowsTarget()), manifestUrl: "", provider: "external" },
      "windows",
    );
    expect(issues).toContainEqual({ code: "target-manifest-required", field: "manifestUrl" });
  });

  it("bounds the check interval and the rollout", () => {
    const issues = validateTargetDraft(
      {
        ...targetDraftFrom(windowsTarget()),
        checkIntervalMinutes: "5",
        rolloutPercentage: "120",
      },
      "windows",
    );
    expect(issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["target-interval-invalid", "target-rollout-invalid"]),
    );
  });

  it("refuses malformed versions, digests and sizes", () => {
    const issues = validateTargetDraft(
      {
        ...targetDraftFrom(windowsTarget()),
        currentVersion: "one.four",
        minimumSupportedVersion: "latest",
        sha256: "abc",
        sizeBytes: "-1",
      },
      "windows",
    );
    expect(issues.map((issue) => issue.field)).toEqual(
      expect.arrayContaining(["currentVersion", "minimumSupportedVersion", "sha256", "sizeBytes"]),
    );
  });

  it("requires the published channel to be one of the allowed channels", () => {
    const issues = validateTargetDraft(
      {
        ...targetDraftFrom(windowsTarget()),
        allowedChannels: ["beta"],
        channel: "stable",
      },
      "windows",
    );
    expect(issues).toContainEqual({ code: "target-channel-not-allowed", field: "allowedChannels" });
  });

  it("requires a package URL when publishing an installer", () => {
    const issues = validatePublishDraft(
      { ...emptyPublishDraft(windowsTarget()), downloadUrl: "", version: "1.5.0" },
      { allowedChannels: ["stable"], deliveryKind: "installer" },
    );
    expect(issues).toContainEqual({ code: "release-download-required", field: "downloadUrl" });
  });

  it("refuses a publish without a semantic version", () => {
    const missing = validatePublishDraft(
      { ...emptyPublishDraft(windowsTarget()), version: "" },
      { allowedChannels: ["stable"], deliveryKind: "store" },
    );
    expect(missing).toEqual(
      expect.arrayContaining([{ code: "release-version-required", field: "version" }]),
    );

    const invalid = validatePublishDraft(
      { ...emptyPublishDraft(windowsTarget()), version: "v1.4" },
      { allowedChannels: ["stable"], deliveryKind: "store" },
    );
    expect(invalid).toContainEqual({ code: "release-version-invalid", field: "version" });
  });

  it("bounds the rollout control", () => {
    expect(validateRolloutDraft({ rolloutPercentage: "50", state: "paused" })).toEqual([]);
    expect(validateRolloutDraft({ rolloutPercentage: "-1", state: "active" })).toContainEqual({
      code: "target-rollout-invalid",
      field: "rolloutPercentage",
    });
  });

  it("normalizes and validates package URLs", () => {
    expect(isSafeUpdateHref("https://cdn.example.com/app.exe")).toBe(true);
    expect(isSafeUpdateHref("/downloads/app.exe")).toBe(true);
    expect(isSafeUpdateHref("ftp://cdn.example.com/app.exe")).toBe(false);
    expect(isSafeUpdateHref("cdn.example.com/app.exe")).toBe(false);
    expect(normalizeUpdateHref("cdn.example.com/app.exe")).toBe("https://cdn.example.com/app.exe");
    expect(normalizeUpdateHref("/downloads/app.exe")).toBe("/downloads/app.exe");
  });

  it("builds request bodies that omit empty optional numbers", () => {
    const body = buildTargetBody({ ...targetDraftFrom(windowsTarget()), sizeBytes: "" });
    expect(body).not.toHaveProperty("sizeBytes");
    expect(buildPublishBody(emptyPublishDraft(windowsTarget()))).toMatchObject({
      rolloutPercentage: 25,
      version: "",
    });
    expect(buildRolloutBody({ rolloutPercentage: "30", state: "halted" })).toEqual({
      rolloutPercentage: 30,
      state: "halted",
    });
  });

  it("keeps rollout drafts tied to the stored target", () => {
    const draft = rolloutDraftFrom(windowsTarget());
    expect(draft).toEqual({ rolloutPercentage: "25", state: "active" });
  });
});

describe("application update failures", () => {
  it("classifies transport failures at the service boundary", async () => {
    const fake = transport();
    (fake.targets.list as ReturnType<typeof vi.fn>).mockRejectedValue(
      Object.assign(new Error("forbidden"), { status: 403 }),
    );

    await expect(createAppUpdateService(fake).listTargets("deploy-1")).rejects.toMatchObject({
      kind: "forbidden",
    });
    expect(classifyAppUpdateError(Object.assign(new Error("conflict"), { status: 409 }))).toBe(
      "conflict",
    );
    expect(classifyAppUpdateError(new TypeError("Failed to fetch"))).toBe("unavailable");
  });
});
