import {
  getCloudRouterUploadSlot,
  uploadCloudRouterFile,
} from '@sdkwork/cloudroutes-pc-commons/file-upload';
import type { SpaceBrowserUploader } from 'sdkwork-drive-pc-admin-operations';

/** Upload purpose registered in the Cloud Router upload catalogue. */
const SPACE_FILE_UPLOAD_SLOT = 'admin-drive-space-file' as const;

/**
 * Upload transport for the storage center's space file browser.
 *
 * Cloud Router already owns one upload entry (`uploadCloudRouterFile`) that
 * resolves the drive app SDK, the uploader profile, the declared slot, and the
 * optional share link. The space browser therefore receives a thin port
 * adapter instead of a second upload implementation; the target space and
 * folder travel as `spaceId` / `parentNodeId`.
 *
 * Authorization stays with Drive: the signed-in operator must actually be a
 * writer on the space. A governance operator browsing someone else's space
 * gets Drive's permission error in the upload task, not a silent success.
 */
export function createSpaceBrowserUploader(): SpaceBrowserUploader {
  const slot = getCloudRouterUploadSlot(SPACE_FILE_UPLOAD_SLOT);
  return {
    maxFileSizeBytes: slot.maxSizeBytes,
    multiple: true,
    async uploadFile({ spaceId, parentNodeId, file, signal, onProgress }) {
      const uploaded = await uploadCloudRouterFile({
        slot: SPACE_FILE_UPLOAD_SLOT,
        file,
        appResourceId: spaceId,
        spaceId,
        ...(parentNodeId ? { parentNodeId } : {}),
        signal,
        onProgress: (progress) => {
          onProgress?.({
            uploadedBytes: progress.uploadedBytes,
            totalBytes: progress.totalBytes,
            percent: progress.percent,
          });
        },
      });
      return { nodeId: uploaded.drive.nodeId };
    },
  };
}
