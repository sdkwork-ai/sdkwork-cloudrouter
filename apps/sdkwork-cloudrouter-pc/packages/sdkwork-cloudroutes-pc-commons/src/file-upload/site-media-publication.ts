import type { CloudRouterMediaResource } from '../media-resource.ts';
import { attachDriveShareToken, isDriveMediaResource, readDriveShareToken } from '../drive-media.ts';
import type { DriveUploadImageValue } from '@sdkwork/drive-upload-image-core';

/** A persisted Drive reference without a reader secret is a legitimate private draft. */
export function driveMediaValueForForm(value: CloudRouterMediaResource): DriveUploadImageValue | null {
  if (!value) return null;
  if (isDriveMediaResource(value)) {
    return { uri: value.uri ?? '', source: 'drive', metadata: value.metadata ?? {} };
  }
  const uri = value.url ?? value.publicUrl ?? value.uri;
  return uri ? { uri, source: 'external' } : null;
}

export type SiteMediaPublication<T extends CloudRouterMediaResource = CloudRouterMediaResource> = {
  media: T;
  requiresReaderGrant: boolean;
};

export async function siteMediaForSave<T extends CloudRouterMediaResource>(
  value: T | undefined,
  before: T | undefined,
  request: (nodeId: string) => Promise<{ token?: string }>,
): Promise<SiteMediaPublication<T> | undefined> {
  if (!value || !isDriveMediaResource(value) || readDriveShareToken(value)) return value === undefined ? undefined : { media: value, requiresReaderGrant: false };
  const changed = before === undefined || JSON.stringify(value) !== JSON.stringify(before);
  if (!changed) return { media: value, requiresReaderGrant: false };
  const uri = value.uri ?? '';
  const prefix = 'drive://spaces/';
  const parts = uri.startsWith(prefix) ? uri.slice(prefix.length).split('/') : [];
  const nodeId = parts[0] && parts[1] === 'nodes' ? parts[2] : undefined;
  if (!nodeId) return { media: value, requiresReaderGrant: true };
  try {
    const result = await request(nodeId);
    return { media: result?.token ? attachDriveShareToken(value, result.token) : value, requiresReaderGrant: !result?.token };
  } catch {
    return { media: value, requiresReaderGrant: true };
  }
}
