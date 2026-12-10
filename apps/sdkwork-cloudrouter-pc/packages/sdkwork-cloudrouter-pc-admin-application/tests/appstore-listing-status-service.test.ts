import { describe, expect, it, vi } from "vitest";

import { createAppStoreListingService } from "../src";
import type { AppStoreListingTransport } from "../src";

/**
 * App Store listing lifecycle transport.
 *
 * The admin backend declares the lifecycle enum in lower case, while the
 * operator UI keeps the upper-case vocabulary its badges render; the service is
 * the only place that translation may live.
 */
function createTransport() {
  const statusUpdate = vi.fn().mockResolvedValue({});
  const transport: AppStoreListingTransport = {
    listings: {
      appstore: {
        listings: {
          admin: {
            list: vi.fn(),
            retrieve: vi.fn(),
            status: { update: statusUpdate },
            visibility: { update: vi.fn() },
          },
        },
      },
    },
  };
  return { statusUpdate, transport };
}

describe("app store listing status service", () => {
  it("maps the operator status vocabulary onto the lower-case wire enum", async () => {
    const { statusUpdate, transport } = createTransport();
    const service = createAppStoreListingService(transport);

    await service.updateStatus("listing-1", {
      listingStatus: "DELISTED",
      reason: "  duplicate listing  ",
    });

    expect(statusUpdate).toHaveBeenCalledWith(
      "listing-1",
      { listingStatus: "delisted", reasonDetail: "duplicate listing" },
      { idempotencyKey: expect.any(String) },
    );
  });

  it("omits an empty reason instead of sending a blank audit note", async () => {
    const { statusUpdate, transport } = createTransport();
    const service = createAppStoreListingService(transport);

    await service.updateStatus("listing-1", { listingStatus: "ACTIVE", reason: "   " });

    expect(statusUpdate).toHaveBeenCalledWith(
      "listing-1",
      { listingStatus: "active" },
      { idempotencyKey: expect.any(String) },
    );
  });

  it("rejects an unsupported lifecycle state before dispatching", async () => {
    const { statusUpdate, transport } = createTransport();
    const service = createAppStoreListingService(transport);

    await expect(
      service.updateStatus("listing-1", { listingStatus: "ARCHIVED" as never }),
    ).rejects.toMatchObject({ kind: "validation" });
    expect(statusUpdate).not.toHaveBeenCalled();
  });
});
