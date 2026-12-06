import { getSdkworkDriveAppSdkClient } from '@sdkwork/cloudroutes-pc-commons/sdk-clients';
import type { SpaceBrowserActions } from 'sdkwork-drive-pc-admin-operations';

/**
 * CRUD transport for the storage center's space file browser.
 *
 * The admin backend plane is deliberately read-only for node content, so every
 * mutation goes through the Drive App API with the operator's own credential.
 * Drive's permission service decides whether the operator may create, rename,
 * move, trash, restore, or permanently delete a node in that space.
 */
export function createSpaceBrowserActions(): SpaceBrowserActions {
  return {
    async createFolder({ spaceId, parentNodeId, name }) {
      const created = await getSdkworkDriveAppSdkClient().drive.nodes.folders.create({
        spaceId,
        nodeName: name,
        ...(parentNodeId ? { parentNodeId } : {}),
      });
      return { id: created.id };
    },
    async renameNode({ nodeId, name }) {
      await getSdkworkDriveAppSdkClient().drive.nodes.update(nodeId, {
        nodeName: name,
      });
    },
    async moveNode({ nodeId, targetParentNodeId }) {
      await getSdkworkDriveAppSdkClient().drive.nodes.move(
        nodeId,
        targetParentNodeId ? { targetParentNodeId } : {},
      );
    },
    async trashNode({ node }) {
      await getSdkworkDriveAppSdkClient().drive.trash.create(node.id, {});
    },
    async restoreNode({ node }) {
      await getSdkworkDriveAppSdkClient().drive.trash.restore(node.id, {});
    },
    async deleteNodePermanently({ node }) {
      await getSdkworkDriveAppSdkClient().drive.nodes.delete(node.id);
    },
    async downloadNode({ node }) {
      const grant = await getSdkworkDriveAppSdkClient().drive.nodes.downloadUrls.retrieve(
        node.id,
      );
      const anchor = document.createElement('a');
      anchor.href = grant.downloadUrl;
      anchor.rel = 'noopener noreferrer';
      anchor.target = '_blank';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    },
  };
}
