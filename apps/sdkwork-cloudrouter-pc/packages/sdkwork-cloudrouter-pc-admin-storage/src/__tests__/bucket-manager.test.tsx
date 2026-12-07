/* @vitest-environment jsdom */

/**
 * Bucket management is the Cloud Router surface over drive's admin-storage
 * service. These tests pin the contract that matters commercially:
 *
 * 1. The provider list is read through `listAllProviders`, not the 20-row page
 *    that used to hide Tencent COS;
 * 2. switching the configured bucket writes through `updateProvider` and then
 *    verifies the bucket on the vendor (`initializeBucket`);
 * 3. the object browser is only offered for the configured bucket.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { type ReactNode } from 'react';

const hoisted = vi.hoisted(() => ({
  calls: [] as string[],
  service: {
    listAllProviders: vi.fn(),
    listBuckets: vi.fn(),
    getDefaultBinding: vi.fn(),
    updateProvider: vi.fn(),
    initializeBucket: vi.fn(),
    initializeProvider: vi.fn(),
    headBucket: vi.fn(),
    deleteBucket: vi.fn(),
    getBucketCors: vi.fn(),
    setBucketCors: vi.fn(),
    getCapabilities: vi.fn(),
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, defaultValue?: string, options?: Record<string, unknown>) => {
      const template = defaultValue ?? key;
      if (!options) return template;
      return Object.entries(options).reduce(
        (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
        template,
      );
    },
    i18n: { resolvedLanguage: 'en-US', language: 'en-US' },
  }),
}));

vi.mock('sdkwork-drive-pc-admin-storage-providers', () => ({
  StorageObjectBrowser: ({ provider }: { provider: { id: string } }) =>
    `browser:${provider.id}` as unknown as ReactNode,
  providerDisplayName: (_translate: unknown, provider: { displayName?: string; id?: string }) =>
    provider.displayName ?? provider.id ?? '',
}));

vi.mock('sdkwork-drive-pc-admin-storage-buckets', () => ({
  BucketObjectManagerDialog: (props: { bucket: string; size?: string; open?: boolean }) =>
    React.createElement('div', {
      'data-bucket': props.bucket,
      'data-size': props.size,
      'data-testid': 'bucket-dialog',
    }),
}));

import { BucketManagerSection } from '../buckets/BucketManagerSection';
import type { StorageProviderAdminService } from 'sdkwork-drive-pc-admin-storage-providers';

const providers = [
  {
    id: 'provider-cos',
    providerKind: 'tencent_cos',
    displayName: 'Built-in Tencent Cloud COS',
    endpointUrl: 'https://cos.ap-guangzhou.myqcloud.com',
    region: 'ap-guangzhou',
    bucket: 'sdkwork-drive-cos-1250000000',
    pathStyle: false,
    strictTls: true,
    credentialConfigured: true,
    status: 'active',
    version: 1,
  },
  {
    id: 'provider-s3',
    providerKind: 's3_compatible',
    displayName: 'Built-in Amazon S3',
    endpointUrl: 'https://s3.us-east-1.amazonaws.com',
    region: 'us-east-1',
    bucket: 'sdkwork-drive-s3-compatible',
    pathStyle: true,
    strictTls: true,
    credentialConfigured: true,
    status: 'active',
    version: 1,
  },
];

const buckets = [
  {
    bucket: 'sdkwork-drive-cos-1250000000',
    configured: true,
    exists: true,
    region: 'ap-guangzhou',
    creationDateIso: '2026-01-02T03:04:05.000Z',
  },
  {
    bucket: 'sdkwork-drive-cos-archive',
    configured: false,
    exists: true,
    region: 'ap-guangzhou',
    creationDateIso: '2026-01-03T03:04:05.000Z',
  },
];

function service(): StorageProviderAdminService {
  return {
    listAllProviders: hoisted.service.listAllProviders,
    listBuckets: hoisted.service.listBuckets,
    getDefaultBinding: hoisted.service.getDefaultBinding,
    updateProvider: hoisted.service.updateProvider,
    initializeBucket: hoisted.service.initializeBucket,
    initializeProvider: hoisted.service.initializeProvider,
    headBucket: hoisted.service.headBucket,
    deleteBucket: hoisted.service.deleteBucket,
    getBucketCors: hoisted.service.getBucketCors,
    setBucketCors: hoisted.service.setBucketCors,
    getCapabilities: hoisted.service.getCapabilities,
  } as unknown as StorageProviderAdminService;
}

describe('BucketManagerSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.service.listAllProviders.mockResolvedValue(providers);
    hoisted.service.listBuckets.mockResolvedValue(buckets);
    hoisted.service.getDefaultBinding.mockResolvedValue({
      providerId: 'provider-cos',
      bucket: 'sdkwork-drive-cos-1250000000',
    });
    hoisted.service.updateProvider.mockResolvedValue(providers[0]);
    hoisted.service.initializeBucket.mockResolvedValue({
      providerId: 'provider-cos',
      bucket: 'sdkwork-drive-cos-archive',
      changed: false,
    });
    hoisted.service.initializeProvider.mockResolvedValue({
      providerId: 'provider-cos',
      bucket: 'sdkwork-drive-cos-1250000000',
      bucketCreated: true,
      bucketVerified: true,
      defaultBindingCreated: false,
      logicalPlaneCreated: false,
      routingSwitched: true,
      logicalBucketCount: '4',
      businessBindingCount: '12',
      objectWriteVerified: true,
      objectReadVerified: true,
      objectDeleteVerified: true,
      multipartVerified: true,
      presignedUploadVerified: true,
      presignedDownloadVerified: true,
      ready: true,
    });
    hoisted.service.headBucket.mockResolvedValue({
      providerId: 'provider-cos',
      bucket: 'sdkwork-drive-cos-1250000000',
      exists: true,
    });
    hoisted.service.deleteBucket.mockResolvedValue(true);
    hoisted.service.getBucketCors.mockResolvedValue({
      providerId: 'provider-cos',
      bucket: 'sdkwork-drive-cos-1250000000',
      rules: [],
    });
    hoisted.service.setBucketCors.mockImplementation(
      async (_providerId: string, input: { bucket?: string; rules: unknown[] }) => ({
        providerId: 'provider-cos',
        bucket: input.bucket ?? '',
        rules: input.rules,
      }),
    );
    hoisted.service.getCapabilities.mockResolvedValue({
      providerId: 'provider-cos',
      providerKind: 'tencent_cos',
      supportsBucketCors: true,
      bucketCorsMaxRules: 100,
    });
  });

  it('lists every provider through listAllProviders and shows account buckets', async () => {
    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    expect(await screen.findByText('sdkwork-drive-cos-1250000000')).toBeTruthy();
    expect(await screen.findByText('sdkwork-drive-cos-archive')).toBeTruthy();
    expect(hoisted.service.listAllProviders).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'active' }),
    );
    // The configured bucket is labelled; the other one is offered for use.
    expect(screen.getByText('Configured')).toBeTruthy();
    expect(screen.getByText('Available')).toBeTruthy();
    expect(screen.getByText('Use this bucket')).toBeTruthy();
    cleanup();
  });

  it('switches the configured bucket through the shared service and re-verifies it', async () => {
    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    fireEvent.click(await screen.findByText('Use this bucket'));

    await waitFor(() => {
      expect(hoisted.service.updateProvider).toHaveBeenCalledWith(
        'provider-cos',
        { bucket: 'sdkwork-drive-cos-archive' },
      );
      expect(hoisted.service.initializeBucket).toHaveBeenCalledWith('provider-cos');
    });
    cleanup();
  });

  it('offers object browsing only for the configured bucket', async () => {
    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={(provider) => <div data-testid="object-browser">{provider.bucket}</div>}
      />,
    );

    const browseButtons = await screen.findAllByText('Browse files');
    expect(browseButtons).toHaveLength(2);
    expect((browseButtons[0] as HTMLButtonElement).disabled).toBe(false);
    expect((browseButtons[1] as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(browseButtons[0]!);
    expect(await screen.findByTestId('object-browser')).toBeTruthy();
    cleanup();
  });

  it('opens drive\'s bucket object manager fullscreen from Browse files', async () => {
    render(<BucketManagerSection service={service()} />);

    const browseButtons = await screen.findAllByText('Browse files');
    fireEvent.click(browseButtons[0]!);

    const dialog = await screen.findByTestId('bucket-dialog');
    expect(dialog.getAttribute('data-size')).toBe('fullscreen');
    expect(dialog.getAttribute('data-bucket')).toBe('sdkwork-drive-cos-1250000000');
    cleanup();
  });

  it('reports an empty plane when no active provider exists', async () => {
    hoisted.service.listAllProviders.mockResolvedValueOnce([]);

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    expect(await screen.findByText('No active storage provider yet.')).toBeTruthy();
    cleanup();
  });

  it('selects the tenant default provider before the first row', async () => {
    hoisted.service.listAllProviders.mockResolvedValueOnce([providers[1], providers[0]]);

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    await waitFor(() => {
      expect(hoisted.service.listBuckets).toHaveBeenCalledWith('provider-cos', expect.anything());
    });
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('provider-cos');
    cleanup();
  });

  it('shows the configured bucket before it exists and initializes it in one click', async () => {
    hoisted.service.listBuckets.mockResolvedValue([
      {
        bucket: 'sdkwork-drive-cos-1250000000',
        configured: true,
        exists: false,
        region: 'ap-guangzhou',
      },
    ]);

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    expect(await screen.findByText('Pending initialization')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Initialize provider' })[0]!);

    await waitFor(() => {
      expect(hoisted.service.initializeProvider).toHaveBeenCalledWith('provider-cos', {
        adoptAsDefault: true,
      });
    });
    expect(
      await screen.findByText(/Storage is ready: bucket "sdkwork-drive-cos-1250000000", 4 logical buckets and 12 business bindings verified\./),
    ).toBeTruthy();
    cleanup();
  });

  it('refuses to attach a bucket from another signing region', async () => {
    hoisted.service.listBuckets.mockResolvedValue([
      {
        bucket: 'sdkwork-drive-cos-1250000000',
        configured: true,
        exists: true,
        region: 'ap-guangzhou',
      },
      {
        bucket: 'sdkwork-drive-cos-shanghai',
        configured: false,
        exists: true,
        region: 'ap-shanghai',
      },
    ]);

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    fireEvent.click(await screen.findByText('Use this bucket'));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getAllByText(/ap-shanghai/).length).toBeGreaterThan(0);
    expect(hoisted.service.updateProvider).not.toHaveBeenCalled();
    cleanup();
  });

  it('keeps the configured bucket visible when the vendor inventory fails', async () => {
    hoisted.service.listBuckets.mockRejectedValue(new Error('endpoint offline'));

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    expect(await screen.findByText('Pending initialization')).toBeTruthy();
    expect(screen.getAllByText('sdkwork-drive-cos-1250000000').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    cleanup();
  });

  it('edits and saves the bucket CORS policy from the row action', async () => {
    hoisted.service.getBucketCors.mockResolvedValue({
      providerId: 'provider-cos',
      bucket: 'sdkwork-drive-cos-1250000000',
      rules: [
        {
          id: 'desktop-upload',
          allowedOrigins: ['dsh-app://app'],
          allowedMethods: ['PUT', 'GET'],
          allowedHeaders: ['*'],
          exposeHeaders: ['ETag'],
          maxAgeSeconds: 3600,
        },
      ],
    });

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    const corsButtons = await screen.findAllByRole('button', { name: 'CORS' });
    fireEvent.click(corsButtons[0]!);

    expect(await screen.findByRole('dialog')).toBeTruthy();
    // The row's own bucket and region travel with the request: the inventory
    // spans regions, and the clicked bucket is not necessarily the configured one.
    await waitFor(() => {
      expect(hoisted.service.getBucketCors).toHaveBeenCalledWith('provider-cos', {
        bucket: 'sdkwork-drive-cos-1250000000',
        region: 'ap-guangzhou',
      });
    });
    expect((screen.getByDisplayValue('dsh-app://app') as HTMLInputElement).value).toBe(
      'dsh-app://app',
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'POST' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save CORS settings' }));

    await waitFor(() => {
      expect(hoisted.service.setBucketCors).toHaveBeenCalledWith(
        'provider-cos',
        expect.objectContaining({
          bucket: 'sdkwork-drive-cos-1250000000',
          region: 'ap-guangzhou',
          rules: [
            expect.objectContaining({
              id: 'desktop-upload',
              allowedOrigins: ['dsh-app://app'],
              allowedMethods: expect.arrayContaining(['PUT', 'GET', 'POST']),
              maxAgeSeconds: 3600,
            }),
          ],
        }),
      );
    });
    expect(await screen.findByText(/CORS settings saved/)).toBeTruthy();
    cleanup();
  });

  it('offers the recommended origin rule when the bucket has no CORS configuration', async () => {
    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    const corsButtons = await screen.findAllByRole('button', { name: 'CORS' });
    fireEvent.click(corsButtons[0]!);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Add the recommended rule' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save CORS settings' }));

    await waitFor(() => {
      expect(hoisted.service.setBucketCors).toHaveBeenCalledWith(
        'provider-cos',
        expect.objectContaining({
          rules: [
            expect.objectContaining({
              allowedOrigins: ['*'],
              allowedMethods: expect.arrayContaining(['PUT', 'POST']),
            }),
          ],
        }),
      );
    });
    cleanup();
  });

  it('closes the file browser when the configured bucket is deleted', async () => {
    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    fireEvent.click((await screen.findAllByText('Browse files'))[0]!);
    expect(await screen.findByTestId('object-browser')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Delete bucket' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(hoisted.service.deleteBucket).toHaveBeenCalledWith('provider-cos');
    });
    // The panel addressed a bucket that no longer exists; leaving it open shows
    // an empty list labelled with a deleted bucket.
    await waitFor(() => {
      expect(screen.queryByTestId('object-browser')).toBeNull();
    });
    cleanup();
  });

  it('keeps the selection and reports only a failed vendor verification', async () => {
    hoisted.service.initializeBucket.mockRejectedValueOnce(new Error('Access Denied.'));

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    fireEvent.click(await screen.findByText('Use this bucket'));

    await waitFor(() => {
      expect(hoisted.service.updateProvider).toHaveBeenCalledWith(
        'provider-cos',
        { bucket: 'sdkwork-drive-cos-archive' },
      );
    });
    // The write succeeded; claiming "could not be selected" would send the
    // operator to repeat a switch that is already persisted.
    expect(
      await screen.findByText(/The bucket was selected, but it could not be verified/),
    ).toBeTruthy();
    cleanup();
  });

  it('hides the CORS action for a local filesystem provider', async () => {
    hoisted.service.getCapabilities.mockResolvedValueOnce({
      providerId: 'provider-local',
      providerKind: 'local_filesystem',
      supportsBucketCors: false,
      bucketCorsMaxRules: 0,
    });
    hoisted.service.listAllProviders.mockResolvedValueOnce([
      {
        ...providers[0],
        id: 'provider-local',
        providerKind: 'local_filesystem',
        displayName: 'Local filesystem',
        bucket: 'local-bucket',
        region: undefined,
      },
    ]);
    hoisted.service.listBuckets.mockResolvedValueOnce([
      { bucket: 'local-bucket', configured: true, exists: true },
    ]);

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    expect(await screen.findByText('local-bucket')).toBeTruthy();
    // A local store has no vendor bucket policy; offering the action would only
    // produce a 409 dead end.
    expect(screen.queryByRole('button', { name: 'CORS' })).toBeNull();
    cleanup();
  });

  it('hides CORS for a vendor whose S3 API has no bucket CORS sub-resource', async () => {
    hoisted.service.getCapabilities.mockResolvedValueOnce({
      providerId: 'provider-minio',
      providerKind: 'minio',
      supportsBucketCors: false,
      bucketCorsMaxRules: 0,
    });
    hoisted.service.listAllProviders.mockResolvedValueOnce([
      {
        ...providers[0],
        id: 'provider-minio',
        providerKind: 'minio',
        displayName: 'MinIO',
        bucket: 'minio-bucket',
      },
    ]);
    hoisted.service.listBuckets.mockResolvedValueOnce([
      { bucket: 'minio-bucket', configured: true, exists: true },
    ]);

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    expect(await screen.findByText('minio-bucket')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'CORS' })).toBeNull();
    // MinIO serves every origin by default, but the operator still needs to know
    // why the action is missing instead of assuming the console is broken.
    expect(
      await screen.findByText(/does not expose bucket CORS through the S3 API/),
    ).toBeTruthy();
    cleanup();
  });

  it('stops adding CORS rules at the vendor ceiling', async () => {
    hoisted.service.getCapabilities.mockResolvedValueOnce({
      providerId: 'provider-cos',
      providerKind: 'aliyun_oss',
      supportsBucketCors: true,
      bucketCorsMaxRules: 1,
    });
    hoisted.service.getBucketCors.mockResolvedValueOnce({
      providerId: 'provider-cos',
      bucket: 'sdkwork-drive-cos-1253947560',
      rules: [
        {
          allowedOrigins: ['*'],
          allowedMethods: ['PUT'],
          allowedHeaders: ['*'],
          exposeHeaders: ['ETag'],
        },
      ],
    });

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    fireEvent.click((await screen.findAllByRole('button', { name: 'CORS' }))[0]!);
    const addRule = await screen.findByRole('button', { name: 'Add rule' });
    expect((addRule as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/allows at most 1 rules/)).toBeTruthy();
    cleanup();
  });

  it('refuses to replace a CORS policy it could not read', async () => {
    hoisted.service.getBucketCors.mockRejectedValueOnce(new Error('Access Denied.'));

    render(
      <BucketManagerSection
        service={service()}
        renderObjectBrowser={() => <div data-testid="object-browser" />}
      />,
    );

    fireEvent.click((await screen.findAllByRole('button', { name: 'CORS' }))[0]!);
    expect(await screen.findByText(/CORS settings could not be loaded/)).toBeTruthy();
    // PUT replaces the whole document, so an unknown current policy must not be
    // offered for editing: saving would drop rules the operator cannot see.
    expect(screen.queryByRole('button', { name: 'Add the recommended rule' })).toBeNull();
    expect(
      (screen.getByRole('button', { name: 'Save CORS settings' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    hoisted.service.getBucketCors.mockResolvedValueOnce({
      providerId: 'provider-cos',
      bucket: 'sdkwork-drive-cos-1253947560',
      rules: [],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('button', { name: 'Add the recommended rule' })).toBeTruthy();
    expect(hoisted.service.getBucketCors).toHaveBeenCalledTimes(2);
    cleanup();
  });
});
