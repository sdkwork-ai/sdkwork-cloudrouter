import i18n from 'i18next';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { productCenterAdminMessages } from '../i18n/index.ts';
import { ProductDetailPage } from './ProductDetailPage.tsx';
import type { ProductCenterService } from '../productCenterService.ts';

const product = {
  id: 'p-1',
  tenantId: 't-1',
  organizationId: 'o-1',
  productNo: 'P-1',
  categoryId: 'c-1',
  brandId: 'b-1',
  name: 'Router',
  title: 'Router Pro',
  productType: 'physical',
  status: 'draft',
  salesStatus: 'inactive',
  attributes: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  version: '3',
} as unknown as Awaited<ReturnType<ProductCenterService['retrieveProduct']>>;

function pageOf<T>(items: T[]) {
  return { items, pageInfo: { page: 1, pageSize: 20, totalItems: items.length, hasNextPage: false } };
}

function createStubService(): ProductCenterService {
  return {
    retrieveProduct: async () => product,
    listCategoryAttributes: async () => pageOf([{
      id: 'ca-1',
      attributeId: 'a-1',
      categoryId: 'c-1',
      attributeRole: 'key',
      required: true,
      searchable: true,
      filterable: true,
      comparable: false,
      sortOrder: '0',
      status: 'active',
      version: '1',
    }]),
    listAttributes: async () => pageOf([{
      id: 'a-1',
      attributeNo: 'A-1',
      name: 'Colour',
      valueType: 'enum',
      inputHint: 'select',
      isMultiValue: false,
      status: 'active',
      sortOrder: '0',
      version: '1',
    }]),
    listAttributeValues: async () => pageOf([{
      id: 'av-1',
      attributeId: 'a-1',
      valueCode: 'BLACK',
      displayValue: 'Black',
      sortOrder: '0',
      status: 'active',
      version: '1',
    }]),
    listMedia: vi.fn(async () => pageOf([])),
    listSkus: async () => pageOf([{
      id: 's-1',
      productId: 'p-1',
      skuNo: 'P-1-01',
      name: 'Router Pro - Black',
      title: 'Router Pro - Black',
      currencyCode: 'CNY',
      currencySymbol: '¥',
      minorUnitExponent: '2',
      salePriceMinor: '129900',
      minOrderQuantity: '1',
      stepQuantity: '1',
      fulfillmentType: 'physical',
      inventoryTracking: 'quantity',
      inventoryPolicy: 'deny',
      status: 'active',
      salesStatus: 'active',
      attributeValues: [{ attributeId: 'a-1', attributeValueId: 'av-1', attributeNo: 'A-1', valueCode: 'BLACK', displayValue: 'Black' }],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      version: '1',
    }]),
    listCategories: async () => pageOf([{
      id: 'c-1',
      categoryNo: 'C-1',
      name: 'Routers',
      path: '/C-1',
      depth: '1',
      isLeaf: true,
      status: 'active',
      sortOrder: '0',
      version: '1',
    }]),
    listBrands: async () => pageOf([{
      id: 'b-1',
      brandNo: 'B-1',
      name: 'SDKWork',
      status: 'active',
      sortOrder: '0',
      version: '1',
    }]),
  } as unknown as ProductCenterService;
}

beforeAll(async () => {
  await i18n.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    resources: { en: { translation: productCenterAdminMessages.en } },
    interpolation: { escapeValue: false },
  });
});

describe('ProductDetailPage preview behavior', { timeout: 20_000 }, () => {
  const testHost = globalThis as typeof globalThis & { __SDKWORK_DRIVE_APP_SDK_CLIENT__?: unknown };
  beforeAll(() => {
    testHost.__SDKWORK_DRIVE_APP_SDK_CLIENT__ ??= {
      drive: { nodes: { downloadUrls: { retrieve: async () => ({ downloadUrl: 'https://cdn.example/product-preview-library.txt', expiresAtEpochMs: String(Date.now() + 600_000) }) } } },
    };
  });
  it('renders product facts, the category attribute editor, and the SKU matrix', async () => {
    render(
      <I18nextProvider i18n={i18n}>
        <ProductDetailPage productId="p-1" service={createStubService()} />
      </I18nextProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Router Pro' })).toBeTruthy();
    expect(await screen.findByText('Product attributes')).toBeTruthy();
    expect(await screen.findByText('Colour')).toBeTruthy();
    expect(screen.getByRole('combobox')).toBeTruthy();
    expect(await screen.findByText('P-1-01')).toBeTruthy();
    expect(await screen.findByText('Routers')).toBeTruthy();
  });

  beforeEach(() => {
    testHost.__SDKWORK_DRIVE_APP_SDK_CLIENT__ = {
      drive: { nodes: { downloadUrls: { retrieve: async () => ({ downloadUrl: 'https://cdn.example/product-preview-library.txt', expiresAtEpochMs: String(Date.now() + 600_000) }) } } },
    };
  });

  afterEach(() => {
    delete testHost.__SDKWORK_DRIVE_APP_SDK_CLIENT__;
    vi.restoreAllMocks();
  });

  it('opens an uploaded document on demand, reads its actual bytes, and releases the preview dialog', { timeout: 12_000 }, async () => {
    const service = createStubService();
    const appSdk = (globalThis as typeof globalThis & { __SDKWORK_DRIVE_APP_SDK_CLIENT__?: unknown }).__SDKWORK_DRIVE_APP_SDK_CLIENT__;
    const retrieve = vi.fn(async () => ({ downloadUrl: 'https://cdn.example/product-preview-library.txt', expiresAtEpochMs: String(Date.now() + 600_000) }));
    (globalThis as typeof globalThis & { __SDKWORK_DRIVE_APP_SDK_CLIENT__?: unknown }).__SDKWORK_DRIVE_APP_SDK_CLIENT__ = { drive: { nodes: { downloadUrls: { retrieve } } } };
    const originalShowModal = HTMLDialogElement.prototype.showModal;
    const originalClose = HTMLDialogElement.prototype.close;
    try {
    const payload = new TextEncoder().encode('uploaded-document-content');
    vi.spyOn(service, 'listMedia').mockResolvedValue(pageOf([{
      id: 'media-doc',
      ownerType: 'spu',
      ownerId: 'p-1',
      mediaRole: 'detail_image',
      mediaResourceId: 'resource-doc',
      sortOrder: '0',
      status: 'active',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      version: '1',
      resourceSnapshot: {
        id: 'resource-doc', kind: 'document', source: 'drive', uri: 'drive://spaces/space-1/nodes/node-doc',
        metadata: { drive: { spaceId: 'space-1', nodeId: 'node-doc' } }, fileName: 'guide.txt', mimeType: 'text/plain', sizeBytes: String(payload.byteLength),
      },
    }, {
      id: 'media-image',
      ownerType: 'spu',
      ownerId: 'p-1',
      mediaRole: 'main_image',
      mediaResourceId: 'resource-image',
      sortOrder: '1',
      status: 'active',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      version: '1',
      resourceSnapshot: {
        id: 'resource-image',
        kind: 'image',
        source: 'external_url',
        url: 'https://cdn.example/image.png',
        fileName: 'image.png',
      },
    }]));
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(payload, { status: 200 }));
    const showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
    const closeModal = vi.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); });
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = closeModal;

    render(<I18nextProvider i18n={i18n}><ProductDetailPage productId="p-1" service={service} /></I18nextProvider>);

    await screen.findByRole('heading', { name: 'Media' });
    const open = (await screen.findByText('document')).closest('button');
    if (open === null) {
      throw new Error('Open button not found');
    }
    const imageElement = document.querySelector('img');
    expect(imageElement?.getAttribute('src')).toBe('https://cdn.example/image.png');
    expect(imageElement?.closest('figure')?.textContent).toContain('Main image');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(showModal).not.toHaveBeenCalled();

    fireEvent.click(open);
    expect(await screen.findByText('uploaded-document-content')).toBeTruthy();
    expect(document.querySelectorAll('dialog')).toHaveLength(1);
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('https://cdn.example/product-preview-library.txt', { signal: expect.any(Object) });

    fireEvent(await screen.findByRole('dialog'), new Event('cancel'));
    await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
    expect(closeModal).toHaveBeenCalledTimes(1);

    fireEvent.click(open);
    expect(await screen.findByText('uploaded-document-content')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
    expect(closeModal).toHaveBeenCalledTimes(2);
    expect(retrieve).toHaveBeenCalledTimes(2);
    } finally {
      (globalThis as typeof globalThis & { __SDKWORK_DRIVE_APP_SDK_CLIENT__?: unknown }).__SDKWORK_DRIVE_APP_SDK_CLIENT__ = appSdk;
      HTMLDialogElement.prototype.showModal = originalShowModal;
      HTMLDialogElement.prototype.close = originalClose;
    }
  });

  it('keeps the page usable and reports a failed read without leaving a dialog open', { timeout: 4_000 }, async () => {
    const service = createStubService();
    const appSdk = (globalThis as typeof globalThis & { __SDKWORK_DRIVE_APP_SDK_CLIENT__?: unknown }).__SDKWORK_DRIVE_APP_SDK_CLIENT__;
    const retrieve = vi.fn(async () => ({ downloadUrl: 'https://cdn.example/product-preview-library.txt', expiresAtEpochMs: String(Date.now() + 600_000) }));
    (globalThis as typeof globalThis & { __SDKWORK_DRIVE_APP_SDK_CLIENT__?: unknown }).__SDKWORK_DRIVE_APP_SDK_CLIENT__ = { drive: { nodes: { downloadUrls: { retrieve } } } };
    const originalShowModal = HTMLDialogElement.prototype.showModal;
    try {
    vi.spyOn(service, 'listMedia').mockResolvedValue(pageOf([{
      id: 'media-doc',
      ownerType: 'spu',
      ownerId: 'p-1',
      mediaRole: 'detail_image',
      mediaResourceId: 'resource-doc',
      sortOrder: '0',
      status: 'active',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      version: '1',
      resourceSnapshot: { id: 'resource-doc', kind: 'document', source: 'drive', uri: 'drive://spaces/space-1/nodes/node-doc', metadata: { drive: { spaceId: 'space-1', nodeId: 'node-doc' } }, fileName: 'guide.pdf', mimeType: 'application/pdf' },
    }]));
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(null, { status: 403 }));
    const showModal = vi.fn();
    HTMLDialogElement.prototype.showModal = showModal;

    render(<I18nextProvider i18n={i18n}><ProductDetailPage productId="p-1" service={service} /></I18nextProvider>);
    fireEvent.click(await screen.findByRole('button', { name: /^Open file$/ }, { timeout: 12000 }));

    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'File read failed');
    expect(await screen.findByRole('button', { name: /^Open file$/ })).toBeTruthy();
    expect(document.querySelector('dialog')).toBeNull();
    expect(showModal).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith('https://cdn.example/product-preview-library.txt', { method: 'HEAD' });
    } finally {
      (globalThis as typeof globalThis & { __SDKWORK_DRIVE_APP_SDK_CLIENT__?: unknown }).__SDKWORK_DRIVE_APP_SDK_CLIENT__ = appSdk;
      HTMLDialogElement.prototype.showModal = originalShowModal;
    }
  });
});
