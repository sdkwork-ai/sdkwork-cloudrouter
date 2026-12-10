import { useEffect, useState } from "react";
import {
  getSdkworkAssetsAppSdkClient,
  useResolvedMediaResourceUrl,
  type CloudRouterMediaResource,
} from "@sdkwork/cloudroutes-pc-commons/runtime";

/**
 * One App Store icon reference already resolved by the admin backend.
 *
 * The inventory reports a media resource id, not a durable URL: the store
 * keeps the Drive/Assets reference and the browser resolves a short-lived
 * download URL. A failed or missing reference is not an error state — the tile
 * falls back to the application's initial so the row keeps its identity.
 */
const resolvedAssetCache = new Map<string, CloudRouterMediaResource | null>();

export function StoreListingIcon({
  iconMediaResourceId,
  iconUrl,
  name,
}: {
  iconMediaResourceId?: string;
  iconUrl?: string;
  name: string;
}) {
  const assetId = iconMediaResourceId?.trim() ?? "";
  const [resolvedMedia, setResolvedMedia] = useState<CloudRouterMediaResource | undefined>(() =>
    assetId ? resolvedAssetCache.get(assetId) ?? undefined : undefined,
  );

  useEffect(() => {
    if (!assetId) {
      setResolvedMedia(undefined);
      return;
    }
    const cached = resolvedAssetCache.get(assetId);
    if (cached !== undefined) {
      setResolvedMedia(cached ?? undefined);
      return;
    }
    let cancelled = false;
    let retrieve: Promise<unknown>;
    try {
      retrieve = getSdkworkAssetsAppSdkClient().assets.retrieve(assetId);
    } catch {
      // An admin deployment without the Assets surface cannot resolve the
      // reference; the tile keeps the application initial instead.
      resolvedAssetCache.set(assetId, null);
      return;
    }
    void retrieve
      .then(
        (asset) => {
          const media = assetToMediaResource(asset);
          resolvedAssetCache.set(assetId, media ?? null);
          if (!cancelled) {
            setResolvedMedia(media);
          }
        },
        () => {
          resolvedAssetCache.set(assetId, null);
          if (!cancelled) {
            setResolvedMedia(undefined);
          }
        },
      );
    return () => {
      cancelled = true;
    };
  }, [assetId]);

  const resolvedUrl = useResolvedMediaResourceUrl(resolvedMedia);
  const src = iconUrl?.trim() || resolvedUrl;
  const initial = name.trim().charAt(0).toLocaleUpperCase() || "?";

  if (src) {
    return (
      <img
        alt=""
        className="h-8 w-8 shrink-0 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] object-cover"
        data-listing-icon="image"
        src={src}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--sdk-radius-control)] bg-[var(--sdk-color-brand-primary-soft)] text-xs font-semibold text-[var(--sdk-color-brand-primary)]"
      data-listing-icon="fallback"
    >
      {initial}
    </span>
  );
}

/** Read the Drive/Assets asset into the media-resource vocabulary the resolver takes. */
function assetToMediaResource(value: unknown): CloudRouterMediaResource | undefined {
  const record = asRecord(value);
  const snapshot = asRecord(record.resourceSnapshot ?? record.resource_snapshot);
  const directUrl =
    readString(snapshot.publicUrl ?? snapshot.public_url ?? snapshot.url)
    ?? readString(record.publicUrl ?? record.public_url)
    ?? readString(record.url);
  if (directUrl) {
    return { kind: "image", source: "external_url", url: directUrl };
  }

  const spaceId = readString(record.driveSpaceId ?? record.drive_space_id);
  const nodeId = readString(
    record.driveNodeId ?? record.drive_node_id ?? record.assetId ?? record.asset_id ?? record.id,
  );
  if (!spaceId || !nodeId) {
    return undefined;
  }
  return {
    kind: "image",
    source: "drive",
    uri: `drive://spaces/${spaceId}/nodes/${nodeId}`,
    metadata: { drive: { spaceId, nodeId } },
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
