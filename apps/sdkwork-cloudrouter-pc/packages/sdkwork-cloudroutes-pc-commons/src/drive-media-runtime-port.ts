import {
  createDriveUploadImageService,
  type DriveUploadImageDeclaration,
} from '@sdkwork/drive-upload-image-core';
import type {
  CommunityMediaRuntimePort,
} from '@sdkwork/community-mobile-react-community/host';
import type { SdkworkDriveAppClient } from '@sdkwork/drive-app-sdk';
import { resolveDriveMediaUrl } from './drive-media.ts';
import type { CloudRouterUploadSlot } from './file-upload/upload-catalog.ts';

/** Bind the community image form to the host's generated Drive client. */
export function createDriveMediaRuntimePort(input: {
  client: Pick<SdkworkDriveAppClient, 'uploader'>;
  declaration: DriveUploadImageDeclaration;
  uploadSlot?: CloudRouterUploadSlot;
}): Pick<CommunityMediaRuntimePort, 'uploadImages' | 'resolveDisplayUrl'> {
  const client = input.client as SdkworkDriveAppClient;
  const service = createDriveUploadImageService({
    uploader: client.uploader,
    declaration: input.declaration,
  });
  return {
    async uploadImages(files: File[]): Promise<string[]> {
      const uris: string[] = [];
      for (const file of files) {
        const value = await service.upload({
          file,
          appResourceId: input.uploadSlot?.appResourceId ?? 'community',
        });
        uris.push(value.uri);
      }
      return uris;
    },
    async resolveDisplayUrl(uri: string): Promise<string | null> {
      if (!uri.startsWith('drive://')) {
        return uri;
      }
      return await resolveDriveMediaUrl({
        kind: input.uploadSlot?.mediaKind ?? 'image',
        source: 'drive',
        uri,
      }) || null;
    },
  };
}

