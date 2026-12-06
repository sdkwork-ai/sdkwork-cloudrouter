import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SpaceBrowserNode } from 'sdkwork-drive-pc-admin-operations';

const hoisted = vi.hoisted(() => ({
  foldersCreate: vi.fn(),
  nodesUpdate: vi.fn(),
  nodesMove: vi.fn(),
  nodesDelete: vi.fn(),
  downloadRetrieve: vi.fn(),
  trashCreate: vi.fn(),
  trashRestore: vi.fn(),
}));

vi.mock('@sdkwork/cloudroutes-pc-commons/sdk-clients', () => ({
  getSdkworkDriveAppSdkClient: () => ({
    drive: {
      nodes: {
        folders: { create: hoisted.foldersCreate },
        update: hoisted.nodesUpdate,
        move: hoisted.nodesMove,
        delete: hoisted.nodesDelete,
        downloadUrls: { retrieve: hoisted.downloadRetrieve },
      },
      trash: {
        create: hoisted.trashCreate,
        restore: hoisted.trashRestore,
      },
    },
  }),
}));

import { createSpaceBrowserActions } from '../spaceBrowserActions';

const NODE: SpaceBrowserNode = {
  id: 'node-001',
  spaceId: 'space-001',
  spaceName: 'Team Space',
  spaceType: 'team',
  parentNodeId: null,
  nodeType: 'file',
  nodeName: 'report.pdf',
  filePath: 'report.pdf',
  fileExtension: 'pdf',
  contentType: 'application/pdf',
  contentTypeGroup: 'document',
  contentLength: '2048',
  lifecycleStatus: 'active',
  version: '1',
  ownerSubjectType: 'team',
  ownerSubjectId: 'team-001',
  createdBy: 'user-001',
  updatedBy: 'user-001',
  createdAt: '2026-11-14T00:00:00Z',
  updatedAt: '2026-11-14T01:00:00Z',
};

afterEach(() => {
  vi.restoreAllMocks();
  Object.values(hoisted).forEach((mock) => mock.mockReset());
});

describe('createSpaceBrowserActions', () => {
  it('maps folder creation, rename, move, trash and restore to the app API', async () => {
    hoisted.foldersCreate.mockResolvedValue({ id: 'folder-009' });
    hoisted.nodesUpdate.mockResolvedValue({});
    hoisted.nodesMove.mockResolvedValue({});
    hoisted.trashCreate.mockResolvedValue({});
    hoisted.trashRestore.mockResolvedValue({});
    hoisted.nodesDelete.mockResolvedValue(undefined);

    const actions = createSpaceBrowserActions();

    await expect(
      actions.createFolder?.({ spaceId: 'space-001', parentNodeId: 'folder-root', name: 'Docs' }),
    ).resolves.toEqual({ id: 'folder-009' });
    await actions.renameNode?.({ spaceId: 'space-001', nodeId: 'node-001', name: 'renamed.pdf' });
    await actions.moveNode?.({ spaceId: 'space-001', nodeId: 'node-001', targetParentNodeId: 'folder-docs' });
    await actions.trashNode?.({ spaceId: 'space-001', node: NODE });
    await actions.restoreNode?.({ spaceId: 'space-001', node: NODE });
    await actions.deleteNodePermanently?.({ spaceId: 'space-001', node: NODE });

    expect(hoisted.foldersCreate).toHaveBeenCalledWith({
      spaceId: 'space-001',
      parentNodeId: 'folder-root',
      nodeName: 'Docs',
    });
    expect(hoisted.nodesUpdate).toHaveBeenCalledWith('node-001', { nodeName: 'renamed.pdf' });
    expect(hoisted.nodesMove).toHaveBeenCalledWith('node-001', {
      targetParentNodeId: 'folder-docs',
    });
    expect(hoisted.trashCreate).toHaveBeenCalledWith('node-001', {});
    expect(hoisted.trashRestore).toHaveBeenCalledWith('node-001', {});
    expect(hoisted.nodesDelete).toHaveBeenCalledWith('node-001');
  });

  it('opens the signed download URL for a file', async () => {
    hoisted.downloadRetrieve.mockResolvedValue({ downloadUrl: 'https://download.example/file' });
    let clickedHref = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
      function click(this: HTMLAnchorElement) {
        clickedHref = this.href;
      },
    );

    const actions = createSpaceBrowserActions();
    await actions.downloadNode?.({ spaceId: 'space-001', node: NODE });

    expect(hoisted.downloadRetrieve).toHaveBeenCalledWith('node-001');
    expect(clickedHref).toBe('https://download.example/file');
  });
});
