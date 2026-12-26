import { useEffect, useState } from 'react';
import { uuid } from '@sdkwork/utils/id';
import type { DriveUploaderBlobLike, DriveUploaderUploadResult } from '@sdkwork/drive-app-sdk';

export type { DriveUploaderBlobLike };
import type { CloudRouterMediaKind, CloudRouterMediaResource } from './media-resource.ts';
import { readMediaResourceUrl, toExternalUrlMediaResource } from './media-resource.ts';
import { readApiRecord } from './api-result.ts';

const DRIVE_MEDIA_URL_TTL_SECONDS = 3600;
const DRIVE_MEDIA_URL_REFRESH_MS = 25 * 60 * 1000;
const DRIVE_MEDIA_URI_PREFIX = 'drive://spaces/';

interface CachedDriveMediaUrl {
  url: string;
  expiresAtEpochMs: number;
}

const driveMediaUrlCache = new Map<string, CachedDriveMediaUrl>();

export interface UploadResultToDriveMediaOptions {
  /** 显式指定媒体种类；未提供时按 Drive 返回的 contentTypeGroup / contentType 推导。 */
  kind?: CloudRouterMediaKind;
  /** 统一上传目录归类，便于运营侧按类别检索 drive 引用。 */
  category?: string;
  /** 统一上传目录用途标识。 */
  slot?: string;
}

export function uploadResultToDriveMediaResource(
  result: DriveUploaderUploadResult,
  options: UploadResultToDriveMediaOptions = {},
): CloudRouterMediaResource {
  const uploadItem = result.uploadItem;
  const kind = options.kind ?? inferDriveMediaKind(uploadItem.contentTypeGroup, uploadItem.contentType);
  return {
    id: uploadItem.nodeId,
    kind,
    source: 'drive',
    uri: `${DRIVE_MEDIA_URI_PREFIX}${uploadItem.spaceId}/nodes/${uploadItem.nodeId}`,
    fileName: uploadItem.originalFileName,
    mimeType: uploadItem.contentType,
    sizeBytes: uploadItem.contentLength,
    metadata: {
      drive: {
        spaceId: uploadItem.spaceId,
        nodeId: uploadItem.nodeId,
        ...(uploadItem.storageProviderId ? { storageProviderId: uploadItem.storageProviderId } : {}),
        ...(uploadItem.scene ? { scene: uploadItem.scene } : {}),
        ...(uploadItem.source ? { source: uploadItem.source } : {}),
        ...(uploadItem.uploadProfileCode ? { uploadProfileCode: uploadItem.uploadProfileCode } : {}),
        ...(uploadItem.contentTypeGroup ? { contentTypeGroup: uploadItem.contentTypeGroup } : {}),
      },
      ...(options.category ? { uploadCategory: options.category } : {}),
      ...(options.slot ? { uploadSlot: options.slot } : {}),
    },
  };
}

/** 由 Drive 的 contentTypeGroup / contentType 推导媒体种类。 */
export function inferDriveMediaKind(
  contentTypeGroup: string | undefined,
  contentType: string | undefined,
): CloudRouterMediaKind {
  const group = (contentTypeGroup ?? '').trim().toLowerCase();
  if (group === 'image' || group === 'video' || group === 'audio') {
    return group;
  }
  if (group === 'text' || group === 'document' || group === 'archive' || group === 'binary') {
    return 'document';
  }
  const mime = (contentType ?? '').trim().toLowerCase();
  if (mime.startsWith('image/')) {
    return 'image';
  }
  if (mime.startsWith('video/')) {
    return 'video';
  }
  if (mime.startsWith('audio/')) {
    return 'audio';
  }
  return 'document';
}

export function attachDriveShareToken<T extends CloudRouterMediaResource>(
  media: T,
  token: string,
): T {
  const metadata = media.metadata ?? {};
  const ref = readDriveNodeRef(media);
  const drive = metadata.drive && typeof metadata.drive === 'object' ? metadata.drive as Record<string, unknown> : {};
  return {
    ...media,
    metadata: {
      ...metadata,
      drive: {
        ...drive,
        ...(ref === undefined ? {} : { spaceId: ref.spaceId, nodeId: ref.nodeId }),
        shareToken: token,
      },
    },
  };
}

export function readDriveShareToken(media: CloudRouterMediaResource | undefined): string {
  if (!media || media.source !== 'drive') {
    return '';
  }
  const driveMetadata = media.metadata?.drive;
  if (!driveMetadata || typeof driveMetadata !== 'object') {
    return '';
  }
  const token = (driveMetadata as Record<string, unknown>).shareToken;
  return typeof token === 'string' ? token : '';
}

export function isDriveMediaResource(media: CloudRouterMediaResource | undefined): boolean {
  return Boolean(media && media.source === 'drive');
}

/** 从 drive 媒体引用中解出空间与节点标识。 */
export function readDriveNodeRef(
  media: CloudRouterMediaResource | undefined,
): { spaceId: string; nodeId: string } | undefined {
  if (!media || media.source !== 'drive') {
    return undefined;
  }
  const driveMetadata = media.metadata?.drive;
  const record = driveMetadata && typeof driveMetadata === 'object'
    ? (driveMetadata as Record<string, unknown>)
    : undefined;
  const metadataSpaceId = typeof record?.spaceId === 'string' ? record.spaceId : '';
  const metadataNodeId = typeof record?.nodeId === 'string' ? record.nodeId : '';
  if (metadataSpaceId && metadataNodeId) {
    return { spaceId: metadataSpaceId, nodeId: metadataNodeId };
  }
  return parseDriveMediaUri(media.uri ?? '');
}

/** 解析 `drive://spaces/<spaceId>/nodes/<nodeId>` 形式的引用。 */
export function parseDriveMediaUri(
  uri: string,
): { spaceId: string; nodeId: string } | undefined {
  if (!uri.startsWith(DRIVE_MEDIA_URI_PREFIX)) {
    return undefined;
  }
  const segments = uri.slice(DRIVE_MEDIA_URI_PREFIX.length).split('/');
  const spaceId = segments[0] ?? '';
  const nodeId = segments[2] ?? '';
  if (!spaceId || segments[1] !== 'nodes' || !nodeId) {
    return undefined;
  }
  return { spaceId, nodeId };
}

/**
 * 读取业务侧持久化的媒体字段。
 *
 * 兼容三种形态：Drive 媒体对象、`drive://` 引用字符串（业务表仅能存字符串时使用）、
 * 以及历史遗留的普通外链 URL。
 */
export function readDriveMediaReference(
  value: unknown,
  kind: CloudRouterMediaKind = 'image',
): CloudRouterMediaResource | undefined {
  if (typeof value === 'string') {
    const normalized = value.trim();
    if (!normalized) {
      return undefined;
    }
    const ref = parseDriveMediaUri(normalized);
    if (ref) {
      return {
        kind,
        source: 'drive',
        uri: normalized,
        metadata: { drive: { ...ref } },
      };
    }
    return toExternalUrlMediaResource(normalized, kind);
  }
  return readDriveMediaResource(value, kind);
}

function readDriveMediaResource(
  value: unknown,
  kind: CloudRouterMediaKind,
): CloudRouterMediaResource | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.kind === 'string' && typeof record.source === 'string') {
    return value as CloudRouterMediaResource;
  }
  const uri = typeof record.uri === 'string' ? record.uri : '';
  const url = readMediaResourceUrl(value);
  if (uri.startsWith(DRIVE_MEDIA_URI_PREFIX)) {
    return readDriveMediaReference(uri, kind);
  }
  return url ? toExternalUrlMediaResource(url, kind) : undefined;
}

/**
 * 序列化为可持久化到「仅接受字符串」的业务字段的引用。
 *
 * Drive 分享链接只提供一次性 token、下载地址带 TTL，因此这里持久化稳定的
 * `drive://` 引用；读取时通过 {@link readDriveMediaReference} 还原。
 */
export function toDriveMediaReference(
  media: CloudRouterMediaResource | undefined,
): string | undefined {
  if (!media) {
    return undefined;
  }
  if (isDriveMediaResource(media)) {
    return media.uri ?? undefined;
  }
  return readMediaResourceUrl(media) || undefined;
}

const driveNodeShareTokenCache = new Map<string, string>();

/**
 * Drop every drive media credential cached for the current session.
 *
 * A minted reader share token and a presigned download URL are both issued
 * for one authenticated account; keeping them across a sign-out or an account
 * switch would let the next account reuse the previous account's access. The
 * session bridge calls this whenever the IAM session changes.
 */
export function clearDriveMediaCaches(): void {
  driveNodeShareTokenCache.clear();
  driveMediaUrlCache.clear();
  driveDownloadCache.clear();
}

/** 无预存 token 时为节点补建只读分享链接，使 drive 引用可独立解析。 */
async function ensureDriveShareToken(media: CloudRouterMediaResource): Promise<string> {
  const ref = readDriveNodeRef(media);
  if (!ref) {
    return '';
  }
  // The authenticated owner's download grant must not mint a public share for
  // an unpublished draft merely to render the admin preview. Reader links
  // obtained at upload time remain the source for anonymous/public surfaces.
  const existing = readDriveShareToken(media);
  if (existing) {
    return existing;
  }
  const cached = driveNodeShareTokenCache.get(ref.nodeId);
  if (cached) {
    return cached;
  }
  const { getEntryDriveAppSdkClient } = await import('./entry-drive-clients.ts');
  const client = getEntryDriveAppSdkClient();
  const shareLink = await client.drive.shareLinks.create(ref.nodeId, {
    id: uuid(),
    role: 'reader',
  });
  driveNodeShareTokenCache.set(ref.nodeId, shareLink.token);
  return shareLink.token;
}

interface CachedDriveDownload {
  url: string;
  expiresAtEpochMs: number;
}

const driveDownloadCache = new Map<string, CachedDriveDownload>();

function deadlineAfter(ttlSeconds: number): number {
  return Date.now() + Math.max(0, ttlSeconds) * 1000;
}

async function resolveDriveDownloadUrl(
  media: CloudRouterMediaResource,
  signal?: AbortSignal,
): Promise<string> {
  const ref = readDriveNodeRef(media);
  if (!ref) {
    return '';
  }
  // Editor previews use an authenticated node grant rather than leaking draft
  // bytes as a public reader link. The grant URL is only presentation state.
  const cacheKey = JSON.stringify([ref.spaceId, ref.nodeId]);
  const cached = driveDownloadCache.get(cacheKey);
  if (cached && cached.expiresAtEpochMs > Date.now() + DRIVE_MEDIA_URL_REFRESH_MS) {
    return cached.url;
  }
  const { getEntryDriveAppSdkClient } = await import('./entry-drive-clients.ts');
  const result = await getEntryDriveAppSdkClient().drive.nodes.downloadUrls.retrieve(ref.nodeId, {
    requestedTtlSeconds: 300,
  }, { ...(signal ? { signal } : {}) });
  const record = readApiRecord(result);
  const download = readApiRecord(record.item ?? record);
  const downloadUrl = typeof download.downloadUrl === 'string' ? download.downloadUrl.trim() : '';
  if (!downloadUrl) {
    return '';
  }
  const expiresAtEpochMs = Number(download.expiresAtEpochMs) > 0
    ? Number(download.expiresAtEpochMs)
    : Date.now() + 300 * 1000;
  if (expiresAtEpochMs > deadlineAfter(DRIVE_MEDIA_URL_REFRESH_MS)) {
    driveDownloadCache.set(cacheKey, { url: downloadUrl, expiresAtEpochMs });
  }
  return downloadUrl;
}

export async function resolveDriveMediaUrl(
  media: CloudRouterMediaResource | undefined,
  signal?: AbortSignal,
): Promise<string> {
  if (!media || signal?.aborted) {
    return '';
  }
  if (!isDriveMediaResource(media)) {
    return readMediaResourceUrl(media);
  }
  if (signal) {
    return resolveDriveDownloadUrl(media, signal);
  }
  // Public visitors must always resolve an explicit reader share. Editor
  // previews pass a signal to use the authenticated node grant resolver.
  // A Drive upload normally persists its reader share token for public media.
  // Without one, this visitor may be anonymous: "no displayable URL" is not an
  // exception to surface, as callers fall back to the shipped asset.
  const token = await ensureDriveShareToken(media).catch(() => '');
  if (!token) {
    return '';
  }
  const cached = driveMediaUrlCache.get(token);
  if (cached && cached.expiresAtEpochMs > Date.now() + DRIVE_MEDIA_URL_REFRESH_MS) {
    return cached.url;
  }
  const { getEntryDriveOpenSdkClient } = await import('./entry-drive-clients.ts');
  const client = getEntryDriveOpenSdkClient();
  const result = await client.drive.openShareLinksDownloadUrlsCreate(token, {
    requestedTtlSeconds: DRIVE_MEDIA_URL_TTL_SECONDS,
  });
  const record = readApiRecord(result);
  const download = readApiRecord(record.item ?? record);
  const downloadUrl = typeof download.downloadUrl === 'string' ? download.downloadUrl.trim() : '';
  if (!downloadUrl) {
    return '';
  }
  const expiresAtEpochMs = Number(download.expiresAtEpochMs) > 0
    ? Number(download.expiresAtEpochMs)
    : Date.now() + DRIVE_MEDIA_URL_TTL_SECONDS * 1000;
  driveMediaUrlCache.set(token, { url: downloadUrl, expiresAtEpochMs });
  return downloadUrl;
}

export function useResolvedMediaResourceUrl(
  media: CloudRouterMediaResource | undefined,
): string {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const refresh = () => {
      resolveDriveMediaUrl(media, controller.signal)
        .then((nextUrl) => {
          if (active) {
            setUrl(nextUrl);
          }
        })
        .catch(() => {
          if (active) {
            setUrl('');
          }
        });
    };
    refresh();
    const timer = window.setInterval(refresh, DRIVE_MEDIA_URL_REFRESH_MS);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [media]);
  return url;
}
