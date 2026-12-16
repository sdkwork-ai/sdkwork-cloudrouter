// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { getCloudRouterDriveImageService } from './drive-image-services';
import { getCloudRouterUploadSlot } from './upload-catalog';
const host = globalThis as typeof globalThis & { __SDKWORK_DRIVE_APP_SDK_CLIENT__?: unknown };
const original = host.__SDKWORK_DRIVE_APP_SDK_CLIENT__;
afterEach(() => { host.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = original; });
function fixture(outage = false) {
  const create = vi.fn();
  if (outage) create.mockRejectedValueOnce(new Error('fixture outage'));
  else create.mockResolvedValue({ token: 'reader' });
  const upload = vi.fn(async (profile: string, request: { originalFileName: string; appResourceId: string }) => ({
    uploadItem: { id: 'item-draft', taskId: 'task-1', nodeId: 'node-draft', spaceId: request.appResourceId,
      appResourceType: 'site.settings_brand_asset', uploadProfileCode: profile, contentType: 'image/svg+xml', contentLength: '8',
      originalFileName: request.originalFileName, status: 'completed' },
    uploadSession: { id: 'session-1', spaceId: request.appResourceId, nodeId: 'node-draft', state: 'completed' }, parts: [],
  }));
  host.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = {
    uploader: { uploadByProfile: upload, uploadImage: (request: { originalFileName: string; appResourceId: string }) => upload('image', request) },
    drive: { shareLinks: { create } },
  };
  return create;
}
function selectedLogo(value: string) { return value === 'published' ? 'site-qr-code' : 'site-logo'; }
it.each(['draft', 'published'])('%s selection never publishes during upload; explicit publication or an outage leaves a valid private value', async (kind) => {
  const share = fixture(kind === 'published');
  const service = getCloudRouterDriveImageService(selectedLogo(kind));
  const slot = getCloudRouterUploadSlot(selectedLogo(kind));
  const value = await service.upload({ file: new File(['<svg/>'], 'brand.svg', { type: 'image/svg+xml' }), appResourceId: slot.appResourceId });
  expect(share).not.toHaveBeenCalled();
  expect(value.uri).toBe(`drive://spaces/${slot.appResourceId}/nodes/node-draft`);
  expect(value.metadata?.drive?.shareToken).toBeUndefined();
  expect(value.source).toBe('drive');
});
it('permits explicitly opted-in publication', async () => {
  const share = fixture();
  const service = getCloudRouterDriveImageService('site-logo', { publicShare: true });
  const slot = getCloudRouterUploadSlot('site-logo');
  await service.upload({ file: new File(['<svg/>'], 'brand.svg', { type: 'image/svg+xml' }), appResourceId: slot.appResourceId });
  expect(share).toHaveBeenCalledTimes(1);
});
