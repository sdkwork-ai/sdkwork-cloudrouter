import { describe, expect, it, vi } from "vitest";

import {
  createAppStoreDownloadGrantService,
  createAppStoreReleaseService,
  isAppStoreReleaseForbidden,
  type AppStoreReleaseTransport,
} from "../src/services/appstore-releases";

/** Recorder transport: the shape a generated appstore client satisfies. */
function createTransport() {
  const retire = vi.fn(async () => ({}));
  const rolloutUpdate = vi.fn(async () => ({}));
  const createGrant = vi.fn(async () => ({
    item: {
      delivery: {
        downloadUrl: "https://drive.example/installer",
        downloadUrlExpiresAt: "2026-01-01T00:05:00Z",
        platform: "windows",
        architecture: "x64",
        packageFormat: "msi",
        fileSizeBytes: "1024",
        checksumSha256: "abc",
      },
    },
  }));
  const listReleases = vi.fn(async () => ({
    items: [
      {
        id: "release-1",
        releaseNo: "RL-1",
        listingId: "listing-1",
        channelId: "stable",
        versionName: "1.2.0",
        versionCode: "120",
        releaseStatus: "published",
        rollout: {
          rolloutStrategy: "staged",
          rolloutStatus: "in_progress",
          targetPercentage: 30,
          currentPercentage: 30,
        },
      },
    ],
    pageInfo: { nextCursor: "cursor-2", hasMore: true },
  }));
  const retrieveRelease = vi.fn(async () => ({
    item: { id: "release-1", versionName: "1.2.0", releaseStatus: "published" },
  }));
  const listArtifacts = vi.fn(async () => ({
    items: [
      {
        id: "artifact-1",
        platform: "windows",
        architecture: "x64",
        packageFormat: "msi",
        artifactStatus: "verified",
        fileSizeBytes: "2048",
        checksumSha256: "deadbeef",
      },
    ],
  }));
  const listGrants = vi.fn(async () => ({
    items: [
      {
        id: "grant-1",
        grantNo: "DG-1",
        listingId: "listing-1",
        releaseId: "release-1",
        artifactId: "artifact-1",
        grantStatus: "active",
        grantReason: "purchase",
        downloadCount: 0,
        maxDownloadCount: 1,
      },
    ],
    pageInfo: { hasMore: false },
  }));
  const revokeGrant = vi.fn(async () => ({}));

  const transport = {
    releases: {
      appstore: {
        releases: {
          list: listReleases,
          retrieve: retrieveRelease,
          artifacts: { list: listArtifacts },
          admin: { retire, rollout: { update: rolloutUpdate } },
        },
      },
    },
    downloadGrants: {
      appstore: {
        downloadGrants: {
          create: createGrant,
          admin: { list: listGrants, revoke: revokeGrant },
        },
      },
    },
  } as unknown as AppStoreReleaseTransport;

  return {
    transport,
    spies: { listReleases, retire, rolloutUpdate, createGrant, listGrants, revokeGrant },
  };
}

describe("app store release operations service", () => {
  it("maps the release inventory including the rollout projection", async () => {
    const { transport, spies } = createTransport();
    const service = createAppStoreReleaseService(transport);

    const page = await service.listReleases({ releaseStatus: "published", pageSize: 50 });

    expect(spies.listReleases).toHaveBeenCalledWith(
      expect.objectContaining({ status: "published", pageSize: 50 }),
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.releaseStatus).toBe("published");
    expect(page.items[0]?.rollout?.targetPercentage).toBe(30);
    expect(page.nextCursor).toBe("cursor-2");
    expect(page.hasMore).toBe(true);
  });

  it("drops an unknown status filter instead of sending it to the backend", async () => {
    const { transport, spies } = createTransport();
    const service = createAppStoreReleaseService(transport);

    await service.listReleases({ releaseStatus: "bogus" });

    const params = spies.listReleases.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(params.status).toBeUndefined();
  });

  it("retires a release with the operator reason and an idempotency key", async () => {
    const { transport, spies } = createTransport();
    const service = createAppStoreReleaseService(transport);

    await service.retireRelease("release-1", { reasonCode: "security" });

    const call = spies.retire.mock.calls[0] as unknown as [
      string,
      Record<string, unknown>,
      { idempotencyKey: string },
    ];
    expect(call[0]).toBe("release-1");
    expect(call[1]).toEqual({ reasonCode: "security" });
    expect(call[2].idempotencyKey).toBeTruthy();
  });

  it("rejects a takedown without a reason before dispatching", async () => {
    const { transport, spies } = createTransport();
    const service = createAppStoreReleaseService(transport);

    await expect(service.retireRelease("release-1", { reasonDetail: "  " })).rejects.toThrow(
      /reason is required/u,
    );
    expect(spies.retire).not.toHaveBeenCalled();
  });

  it("rejects a pause without a reason and an out-of-range percentage", async () => {
    const { transport, spies } = createTransport();
    const service = createAppStoreReleaseService(transport);

    await expect(
      service.updateRollout("release-1", { rolloutStrategy: "pause", targetPercentage: 0 }),
    ).rejects.toThrow(/reason is required/u);
    await expect(
      service.updateRollout("release-1", { rolloutStrategy: "staged", targetPercentage: 140 }),
    ).rejects.toThrow(/between 0 and 100/u);
    expect(spies.rolloutUpdate).not.toHaveBeenCalled();
  });

  it("maps the server-minted download ticket", async () => {
    const { transport } = createTransport();
    const service = createAppStoreReleaseService(transport);

    const ticket = await service.createDownloadTicket("artifact-1");

    expect(ticket.downloadUrl).toBe("https://drive.example/installer");
    expect(ticket.packageFormat).toBe("msi");
  });

  it("lists download grants and revokes with a reason", async () => {
    const { transport, spies } = createTransport();
    const service = createAppStoreDownloadGrantService(transport);

    const page = await service.listGrants({ grantStatus: "active" });
    expect(page.items[0]?.grantStatus).toBe("active");
    expect(page.hasMore).toBe(false);

    await service.revokeGrant("grant-1", { reasonDetail: "leaked link" });
    const call = spies.revokeGrant.mock.calls[0] as unknown as [
      string,
      Record<string, unknown>,
    ];
    expect(call[0]).toBe("grant-1");
    expect(call[1]).toEqual({ reasonDetail: "leaked link" });
  });

  it("normalizes a forbidden transport failure so the panel can explain it", async () => {
    const { transport, spies } = createTransport();
    spies.listReleases.mockRejectedValueOnce(
      Object.assign(new Error("forbidden"), { status: 403 }) as never,
    );
    const service = createAppStoreReleaseService(transport);

    try {
      await service.listReleases();
      throw new Error("the forbidden failure must propagate");
    } catch (error) {
      expect(isAppStoreReleaseForbidden(error)).toBe(true);
    }
  });
});
