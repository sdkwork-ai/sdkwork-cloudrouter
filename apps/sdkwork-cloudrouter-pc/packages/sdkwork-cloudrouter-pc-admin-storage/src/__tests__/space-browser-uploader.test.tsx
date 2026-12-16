import { describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  upload: vi.fn(),
  slot: { maxSizeBytes: 2048 },
}));

vi.mock('@sdkwork/cloudroutes-pc-commons/file-upload', () => ({
  getCloudRouterUploadSlot: () => hoisted.slot,
  uploadCloudRouterFile: hoisted.upload,
}));

import { createSpaceBrowserUploader } from '../spaceBrowserUploader';

describe('createSpaceBrowserUploader', () => {
  it('routes the space and folder through the declared unified upload slot', async () => {
    hoisted.upload.mockImplementation(
      async (input: {
        onProgress?: (progress: {
          uploadedBytes: number;
          totalBytes: number;
          percent: number;
        }) => void;
      }) => {
        input.onProgress?.({ uploadedBytes: 5, totalBytes: 10, percent: 50 });
        return { drive: { nodeId: 'node-009' } };
      },
    );

    const uploader = createSpaceBrowserUploader();
    expect(uploader.maxFileSizeBytes).toBe(2048);

    const progress = vi.fn();
    const result = await uploader.uploadFile({
      spaceId: 'space-001',
      parentNodeId: 'folder-001',
      file: new File(['hello'], 'hello.txt', { type: 'text/plain' }),
      signal: new AbortController().signal,
      onProgress: progress,
    });

    expect(result).toEqual({ nodeId: 'node-009' });
    expect(hoisted.upload).toHaveBeenCalledWith(
      expect.objectContaining({
        slot: 'admin-drive-space-file',
        appResourceId: 'space-001',
        spaceId: 'space-001',
        parentNodeId: 'folder-001',
      }),
    );
    expect(progress).toHaveBeenCalledWith({
      uploadedBytes: 5,
      totalBytes: 10,
      percent: 50,
    });
  });
});
