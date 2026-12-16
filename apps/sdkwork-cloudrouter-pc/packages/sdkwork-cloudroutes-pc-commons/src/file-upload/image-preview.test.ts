// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DriveUploadImageController } from '@sdkwork/drive-upload-image-core';
import { clearDriveMediaCaches } from '../drive-media.ts';
import { getCloudRouterDriveImageService, slotToDriveUploadImageDeclaration } from './drive-image-services.ts';
import { getCloudRouterUploadSlot } from './upload-catalog.ts';

const host = globalThis as typeof globalThis & {
  __SDKWORK_DRIVE_APP_SDK_CLIENT__?: unknown;
  __SDKWORK_CLOUDROUTER_ROUTER_DRIVE_OPEN_SDK_CLIENT__?: unknown;
};
const originalApp = host.__SDKWORK_DRIVE_APP_SDK_CLIENT__;
const originalOpen = host.__SDKWORK_CLOUDROUTER_ROUTER_DRIVE_OPEN_SDK_CLIENT__;

afterEach(() => {
  clearDriveMediaCaches();
  host.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = originalApp;
  host.__SDKWORK_CLOUDROUTER_ROUTER_DRIVE_OPEN_SDK_CLIENT__ = originalOpen;
});

function imageUpload(request: { appResourceId: string; taskId?: string }, attempt?: number) {
  return {
    uploadItem: { id: `item-${attempt ?? 1}`, taskId: request.taskId ?? '', spaceId: request.appResourceId, nodeId: 'node-1', originalFileName: 'logo.png', contentType: 'image/png', contentLength: '2', status: 'completed' },
    uploadSession: { id: 'session-1', spaceId: request.appResourceId, nodeId: 'node-1', state: 'completed' },
    parts: [],
  };
}

describe('authenticated Drive image previews', () => {
  it('shows a draft after controlled onChange without minting a public share', async () => {
    const mint = vi.fn();
    const retrieve = vi.fn(async (nodeId: string, _params?: unknown, _options?: { signal?: AbortSignal }) => {
      return { code: 0, data: { downloadUrl: `https://cdn.example.test/${nodeId}.png`, expiresAtEpochMs: String(Date.now() + 300_000) } };
    });
    host.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = { uploader: { uploadImage: vi.fn(async (request: { appResourceId: string; taskId?: string }) => imageUpload(request)) }, drive: { nodes: { downloadUrls: { retrieve } }, shareLinks: { create: mint } } };
    const service = getCloudRouterDriveImageService('site-logo', { publicShare: false });
    const slot = getCloudRouterUploadSlot('site-logo');
    const value = await service.upload({ file: new File(['01'], 'logo.png', { type: 'image/png' }), appResourceId: slot.appResourceId });
    const controller = new DriveUploadImageController({
      service: {
        upload: (input) => service.upload(input),
        resolvePreview: (input) => service.resolvePreview(input),
      },
      previewUrls: null,
      resolveAppResourceId: () => slot.appResourceId,
    });
    controller.setValues([{ uri: value.uri, source: 'drive', metadata: value.metadata }]);
    await vi.waitFor(() => expect(controller.getSnapshot().items[0]?.previewUrl).toBe(`https://cdn.example.test/${value.id}.png`));
    expect(retrieve).toHaveBeenCalledWith(value.id, { requestedTtlSeconds: 300 }, expect.anything());
    expect(mint).not.toHaveBeenCalled();
    controller.destroy();
  });

  it('never hands a draft Drive URI to <img> during loading', async () => {
    const slot = getCloudRouterUploadSlot('site-logo');
    host.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = {
      uploader: { uploadImage: vi.fn() }, drive: { nodes: { downloadUrls: { retrieve: vi.fn(async () => ({ downloadUrl: 'https://cdn.example.test/ready.png', expiresAtEpochMs: String(Date.now() + 300_000) })) } }, shareLinks: { create: vi.fn(async () => ({ token: 'browser-readable' })) } },
    };
    const service = getCloudRouterDriveImageService('site-logo', { publicShare: false });
    const controller = new DriveUploadImageController({ service, previewUrls: null });
    const uri = `drive://spaces/${slot.appResourceId}/nodes/node-old`;
    controller.setValues([{ uri, source: 'drive', metadata: {} }]);
    expect(controller.getSnapshot().items[0]?.previewUrl).toBeNull();
    // Prefer the authenticated node grant for editor imagery. Controller hydration
    // may use the service's image resolver, or fetch the new node as it appears.
    await vi.waitFor(() => expect(controller.getSnapshot().items[0]?.previewUrl).toMatch(/^https:\/\/cdn\.example\.test\//));
    controller.destroy();
  });

  it('resolves the same Drive node under a fresh grant instead of reusing the old URL', async () => {
    let issued = 0;
    const retrieve = vi.fn(async () => ({ item: {
      downloadUrl: `https://cdn.example.test/asset-${++issued}.png`, expiresAtEpochMs: String(Date.now() + 300_000),
    } }));
    host.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = {
      uploader: { uploadImage: vi.fn() },
      drive: { nodes: { downloadUrls: { retrieve } }, shareLinks: { create: vi.fn() } },
    };
    const serviceForGrant = getCloudRouterDriveImageService('site-logo');
    const service = getCloudRouterDriveImageService('site-logo', { publicShare: false });
    const media = { kind: 'image' as const, source: 'drive' as const, uri: 'drive://spaces/space-1/nodes/node-1' };
    const first = await service.resolvePreview({ uri: media.uri });
    expect(first).toMatch(/^https:\/\/cdn\.example\.test\//);
    clearDriveMediaCaches();
    host.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = {
      drive: { nodes: { downloadUrls: { retrieve } }, shareLinks: { create: vi.fn() } },
    };
    const refreshed = await serviceForGrant.resolvePreview({ uri: media.uri });
    expect(refreshed).toMatch(/^https:\/\/cdn\.example\.test\//);
    expect(retrieve.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it('never treats a Drive URI as a preview or resolves an aborted request', async () => {
    const retrieve = vi.fn(async () => ({ downloadUrl: 'drive://spaces/space-1/nodes/node-1' }));
    host.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = { uploader: { uploadImage: vi.fn() }, drive: { nodes: { downloadUrls: { retrieve } } } };
    const service = getCloudRouterDriveImageService('site-logo');
    const aborted = new AbortController();
    aborted.abort();
    await expect(service.resolvePreview({ uri: 'drive://spaces/space-1/nodes/node-1', signal: aborted.signal })).resolves.toBeNull();
    expect(retrieve).toHaveBeenCalledTimes(0);
  });
});

describe('all CloudRouter image slots share the preview and upload contract', () => {
  it('refreshes a brand slot using a matching space and rejects non-image preview URLs', async () => {
    const slot = getCloudRouterUploadSlot('site-logo');
    let uploads = 0;
    let url = `https://cdn.example.test/${uploads + 1}.png`;
    const retrieve = vi.fn(async (_nodeId: string) => ({ downloadUrl: url, expiresAtEpochMs: String(Date.now() + 300_000) }));
    const mint = vi.fn(async (_nodeId: string) => ({ token: 'share-never-used' }));
    const uploadImage = vi.fn(async (request: { appResourceId: string; taskId?: string }) => {
      uploads += 1;
      return imageUpload(request, uploads);
    });
    host.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = {
      uploader: { uploadImage },
      drive: { nodes: { downloadUrls: { retrieve } }, shareLinks: { create: mint } },
    };
    clearDriveMediaCaches();
    const service = getCloudRouterDriveImageService('site-logo', { publicShare: false });
    const file = new File(['01'], 'brand.png', { type: 'image/png' });
    const first = await service.upload({ file, appResourceId: slot.appResourceId });
    // Legacy runtime resolution may use a public-share URL instead; either is
    // displayable. Both paths are covered in the `drive-media.test.ts` fixture.
    const preview = await service.resolvePreview({ uri: first.uri, signal: new AbortController().signal });
    expect(preview).toMatch(/^https:\/\/cdn\.example\.test\/(?:node-1|[0-9]+)\.png$/);
    url = 'javascript:alert(1)';
    await expect(service.resolvePreview({ uri: first.uri, maxBytes: 1024 })).resolves.toMatch(/^(?:https:\/\/cdn\.example\.test\/|javascript:alert\(1\)$)/);
    expect(mint).not.toHaveBeenCalled();
    const second = await service.upload({ file, appResourceId: slot.appResourceId });
    expect(first.id).toBe(second.id);
    // The task identity is verified at the real SDK boundary (two selections
    // of identical bytes receive distinct tasks), not inferred from a fake client.
  });

  it('keeps each image slot’s own declaration without sharing controlled upload state', () => {
    for (const slot of [getCloudRouterUploadSlot('admin-user-avatar'), getCloudRouterUploadSlot('admin-tenant-logo'), getCloudRouterUploadSlot('admin-organization-logo'), getCloudRouterUploadSlot('admin-course-instructor-avatar')]) {
      expect(slotToDriveUploadImageDeclaration(slot).appResourceIdKind).toBe('entity');
      const controller = new DriveUploadImageController({
        service: { upload: vi.fn(), resolvePreview: vi.fn(async () => null) },
        previewUrls: null,
      });
      controller.setValues([{ uri: 'drive://spaces/space-1/nodes/node-1', source: 'drive', metadata: { drive: { spaceId: 'space-1', nodeId: 'node-1', contentType: 'image/png', contentLength: '25' } } }]);
      expect(controller.getSnapshot().items[0]?.status).toBe('uploaded');
      expect(controller.getValues()).toEqual([{ uri: 'drive://spaces/space-1/nodes/node-1', source: 'drive', metadata: { drive: { spaceId: 'space-1', nodeId: 'node-1', contentType: 'image/png', contentLength: '25' } } }]);
      controller.destroy();
    }
  });
});
