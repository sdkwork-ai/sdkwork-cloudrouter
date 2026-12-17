/* @vitest-environment jsdom */

import { describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

const hoisted = vi.hoisted(() => ({
  spacesProps: undefined as undefined | Record<string, unknown>,
  filesProps: undefined as undefined | Record<string, unknown>,
  filesDialogProps: undefined as undefined | Record<string, unknown>,
  knowledgeProps: undefined as undefined | Record<string, unknown>,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, defaultValue?: string) => defaultValue ?? key,
    i18n: {
      resolvedLanguage: 'en-US',
      language: 'en-US',
      on: vi.fn(),
      off: vi.fn(),
    },
  }),
}));

vi.mock('sdkwork-drive-pc-commons', () => ({
  LanguageProvider: ({ children }: { children?: ReactNode }) => children,
}));

vi.mock('@sdkwork/cloudroutes-pc-commons/runtime', () => ({
  getLoadErrorMessage: (_error: unknown, fallback: string) => fallback,
  hasPortalPermission: () => true,
}));

vi.mock('sdkwork-knowledgebase-pc-admin-provider-ui', async () => {
  const React = await import('react');
  return {
    ProviderAdminWorkspace: (props: Record<string, unknown>) => {
      hoisted.knowledgeProps = props;
      return React.createElement('div', { 'data-testid': 'kb-provider-admin' }, 'provider-admin');
    },
  };
});

vi.mock('../knowledgeService', () => ({
  getKnowledgebaseProviderAdminService: () => ({
    getProviderDefault: vi.fn(),
  }),
}));

vi.mock('@sdkwork/cloudroutes-pc-commons', () => ({
  AdminResourceCenter: () => null,
}));

vi.mock('sdkwork-drive-pc-admin-storage-providers', () => ({
  StorageObjectBrowser: () => null,
  StorageProviderEditor: () => null,
  StorageBindingsAdminPage: () => null,
  StorageOverviewAdminPage: () => null,
  StorageProviderKindsAdminPage: () => null,
  providerDisplayName: (_translate: unknown, provider: { displayName?: string; id?: string }) =>
    provider.displayName ?? provider.id ?? '',
  createStorageProviderAdminService: () => ({
    listProviders: vi.fn().mockResolvedValue([]),
    listAllProviders: vi.fn().mockResolvedValue([]),
    updateProvider: vi.fn(),
  }),
}));

vi.mock('sdkwork-drive-pc-admin-operations', async () => {
  const React = await import('react');
  return {
    SpacesAdminPage: (props: Record<string, unknown>) => {
      hoisted.spacesProps = props;
      return React.createElement('div', { 'data-testid': 'spaces-page' }, 'spaces');
    },
    FilesAdminPage: (props: Record<string, unknown>) => {
      hoisted.filesProps = props;
      return React.createElement('div', { 'data-testid': 'files-page' }, 'files');
    },
    SpaceFilesDialog: (props: Record<string, unknown>) => {
      hoisted.filesDialogProps = props;
      const space = props.space as { id?: string } | undefined;
      return React.createElement(
        'div',
        { 'data-space': space?.id, 'data-testid': 'space-files-dialog' },
        'dialog',
      );
    },
    createSpaceBrowserDataSource: () => ({ listNodes: vi.fn() }),
  };
});

vi.mock('../storageService', () => ({
  backendStorageProvidersList: vi.fn().mockResolvedValue([]),
  backendStorageProviderCreate: vi.fn(),
  backendStorageProviderUpdate: vi.fn(),
  backendStorageProviderDelete: vi.fn(),
  backendStorageProviderHealthCheck: vi.fn(),
  backendStorageProviderRotateCredential: vi.fn(),
  backendStorageProviderAccountsList: vi.fn().mockResolvedValue([]),
  backendStorageProviderAccountsPage: vi.fn().mockResolvedValue({ items: [], hasMore: false }),
  backendStorageProviderAccountCreate: vi.fn(),
  getStorageProviderAdminService: () => ({
    listProviders: vi.fn().mockResolvedValue([]),
    listAllProviders: vi.fn().mockResolvedValue([]),
    updateProvider: vi.fn(),
  }),
  getDriveAdminStorageSdkClient: () => ({ request: vi.fn() }),
  backendStorageInitializeProviderDefaults: vi.fn().mockResolvedValue([]),
  backendStorageDefaultBucketsList: vi.fn().mockResolvedValue({ items: [] }),
  backendStorageDefaultBucketUpdate: vi.fn(),
  backendStorageGarbageCollectionJobsList: vi.fn().mockResolvedValue({ items: [] }),
  backendStorageGarbageCollectionJobCreate: vi.fn(),
  backendStorageQuotasList: vi.fn().mockResolvedValue({ items: [] }),
  backendStorageQuotaCreate: vi.fn(),
  backendStorageReconciliationRunsList: vi.fn().mockResolvedValue({ items: [] }),
  backendStorageReconciliationRunCreate: vi.fn(),
  backendStorageUsageList: vi.fn().mockResolvedValue({ items: [] }),
  getDriveAdminBackendSdkClient: () => ({ request: vi.fn() }),
  getDriveAdminSession: () => () => ({}),
}));

import { StorageAdmin } from '../index';

describe('storage center workspace governance', () => {
  it('opens a space\'s files in a dialog instead of leaving the spaces list', async () => {
    const onSectionChange = vi.fn();

    const { rerender } = render(
      <StorageAdmin sectionId="spaces" onSectionChange={onSectionChange} />,
    );

    expect(await screen.findByTestId('spaces-page')).toBeTruthy();
    expect(screen.getByText('Space Management')).toBeTruthy();
    // The drive page receives a drive backend client and a session getter; it
    // owns the request shape and the rendering.
    expect(hoisted.spacesProps?.backendSdkClient).toBeTruthy();
    expect(typeof hoisted.spacesProps?.getSession).toBe('function');
    expect(typeof hoisted.spacesProps?.onOpenFiles).toBe('function');

    act(() => {
      (hoisted.spacesProps?.onOpenFiles as (space: Record<string, string>) => void)({
        id: 'space-001',
        displayName: 'Team Space',
        spaceType: 'team',
        ownerSubjectType: 'team',
        ownerSubjectId: 'team-001',
        lifecycleStatus: 'active',
      });
    });
    // Peeking into a space must not navigate: the list stays mounted behind the
    // dialog and closing it returns to the same scroll position.
    expect(onSectionChange).not.toHaveBeenCalled();
    expect(await screen.findByTestId('space-files-dialog')).toBeTruthy();
    expect(hoisted.filesDialogProps?.space).toMatchObject({
      id: 'space-001',
      displayName: 'Team Space',
    });
    expect(
      typeof (hoisted.filesDialogProps?.uploader as { uploadFile?: unknown })?.uploadFile,
    ).toBe('function');
    expect(
      typeof (hoisted.filesDialogProps?.actions as { createFolder?: unknown })?.createFolder,
    ).toBe('function');

    // The Files section stays a separate entry point for tenant-wide browsing.
    rerender(<StorageAdmin sectionId="files" onSectionChange={onSectionChange} />);

    expect(await screen.findByTestId('files-page')).toBeTruthy();
    expect(screen.getByText('File Management')).toBeTruthy();
    expect(hoisted.filesProps?.initialSpaceId).toBeUndefined();
    expect(typeof hoisted.filesProps?.getSession).toBe('function');
    // The storage center supplies the unified Cloud Router uploader so the
    // space browser can offer upload into the opened space/folder.
    expect(hoisted.filesProps?.uploader).toBeTruthy();
    expect(
      typeof (hoisted.filesProps?.uploader as { uploadFile?: unknown })?.uploadFile,
    ).toBe('function');
    expect(
      typeof (hoisted.filesProps?.actions as { createFolder?: unknown })?.createFolder,
    ).toBe('function');

    cleanup();
  });

  it('renders the file list without a preselected space when opened from the menu', async () => {
    render(<StorageAdmin sectionId="files" />);

    expect(await screen.findByTestId('files-page')).toBeTruthy();
    expect(hoisted.filesProps?.initialSpaceId).toBeUndefined();
  });

  it('mounts the Knowledgebase-owned Provider workspace in the storage knowledge group', async () => {
    const { rerender } = render(<StorageAdmin sectionId="knowledgeDefaultProvider" />);

    expect(await screen.findByTestId('kb-provider-admin')).toBeTruthy();
    expect(hoisted.knowledgeProps?.embedded).toBe(true);
    expect(hoisted.knowledgeProps?.initialTab).toBe('default');
    expect(hoisted.knowledgeProps?.apiAvailable).toBe(true);
    expect(typeof hoisted.knowledgeProps?.service).toBe('object');

    rerender(<StorageAdmin sectionId="knowledgeProviders" />);
    expect(hoisted.knowledgeProps?.initialTab).toBe('bindings');
    cleanup();
  });
});
