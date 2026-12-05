// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DomainDnsRecordsPage } from './DomainDnsRecordsPage';

vi.mock('react-i18next', () => {
  const translate = (
    key: string,
    fallbackOrOptions?: string | { defaultValue?: string },
    options?: Record<string, unknown>,
  ): string => {
    const optionsObject =
      fallbackOrOptions && typeof fallbackOrOptions === 'object' ? fallbackOrOptions : options;
    let template = key;
    if (typeof fallbackOrOptions === 'string') {
      template = fallbackOrOptions;
    } else if (typeof fallbackOrOptions?.defaultValue === 'string') {
      template = fallbackOrOptions.defaultValue;
    }
    return Object.entries(optionsObject ?? {}).reduce(
      (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
      template,
    );
  };
  return { useTranslation: () => ({ t: translate, i18n: { resolvedLanguage: 'en-US' } }) };
});

vi.mock('@sdkwork/cloudroutes-pc-commons', () => ({
  AdminTableShell: ({ header, children }: { header?: React.ReactNode; children?: React.ReactNode }) => (
    <div>
      {header}
      {children}
    </div>
  ),
  ConfirmDialog: () => null,
  BusinessStateTableRow: () => null,
  resolveProblemMessage: (_cause: unknown, _t: unknown, fallback: string) => fallback,
}));

const zones = [
  {
    id: 'zone-1',
    apexHostname: 'acme.example.com',
    scope: 'USER',
    status: 'ACTIVE',
    hostnameCount: '0',
    verifiedHostnameCount: '0',
    certificateCount: '0',
    bindingCount: '0',
    updatedAt: '2026-11-28T00:00:00Z',
    version: '1',
  },
];

vi.mock('../hooks/useDomainResources', () => ({
  useDomainZones: () => ({
    status: 'ready',
    data: zones,
    zoneById: new Map(zones.map((zone) => [zone.id, zone])),
    reload: vi.fn(),
  }),
}));

/**
 * The record list is swapped per test, so the create-placeholder assertions see
 * an empty table and the verify assertions see a real stored row.
 */
let pagedItems: unknown[] = [];

vi.mock('../hooks/useDomainPagedList', () => ({
  useDomainPagedList: () => ({
    status: 'ready',
    items: pagedItems,
    error: null,
    page: 1,
    pageSize: 10,
    totalItems: 0,
    totalPages: 0,
    hasMore: false,
    isRefreshing: false,
    load: vi.fn(),
    reload: vi.fn(),
    goToPage: vi.fn(),
    goToPreviousPage: vi.fn(),
    goToNextPage: vi.fn(),
    changePageSize: vi.fn(),
    updateItems: vi.fn(),
  }),
}));

vi.mock('../domainService', () => ({
  domainCenterService: {
    listDnsRecords: vi.fn(),
    syncDnsRecords: vi.fn(),
    createDnsRecord: vi.fn(),
    updateDnsRecord: vi.fn(),
    deleteDnsRecord: vi.fn(),
    setDnsRecordStatus: vi.fn(),
    verifyDnsRecord: vi.fn(),
  },
}));

/** The mocked service, typed so a test can assert on the call it observed. */
async function mockedService(): Promise<{
  verifyDnsRecord: ReturnType<typeof vi.fn>;
  deleteDnsRecord: ReturnType<typeof vi.fn>;
}> {
  const service = await import('../domainService');
  return service.domainCenterService as unknown as {
    verifyDnsRecord: ReturnType<typeof vi.fn>;
    deleteDnsRecord: ReturnType<typeof vi.fn>;
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** The value text input is the only mono input that is not host/TTL/priority. */
function valueField(): HTMLInputElement {
  return screen.getByPlaceholderText(/203\.0\.113\.10|2001:db8::1|app\.example\.com|mail\.example\.com|ns1\.example\.com|sdkwork-verification|0 issue/);
}

describe('DomainDnsRecordsPage placeholder action', () => {
  it('fills the value field with an editable placeholder for the selected type', () => {
    render(<DomainDnsRecordsPage onNavigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /add record/i }));

    const before = valueField();
    expect(before.value).toBe('');

    fireEvent.click(screen.getByRole('button', { name: /generate placeholder value/i }));

    const after = valueField();
    expect(after.value).toMatch(/^(203\.0\.113|198\.51\.100|192\.0\.2)\.\d{1,3}$/);
    // Editing stays available, which is the point of a placeholder.
    fireEvent.change(after, { target: { value: '198.51.100.7' } });
    expect(after.value).toBe('198.51.100.7');
  });

  it('never fills a priority for a non-MX record', () => {
    render(<DomainDnsRecordsPage onNavigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /add record/i }));
    fireEvent.click(screen.getByRole('button', { name: /generate placeholder value/i }));

    const priority = screen.getByPlaceholderText('10') as HTMLInputElement;
    expect(priority.value).toBe('');
    expect(priority.disabled).toBe(true);
  });
});

describe('DomainDnsRecordsPage verification column', () => {
  beforeEach(() => {
    pagedItems = [];
  });

  function storedRecord(verificationStatus: string): Record<string, unknown> {
    return {
      id: 'record-1',
      recordName: 'www.example.com',
      host: 'www',
      recordType: 'A',
      recordValue: '203.0.113.10',
      recordStatus: 'ENABLED',
      dnsProvider: 'UNASSIGNED',
      providerAccountId: 'UNASSIGNED',
      syncedAt: '2026-11-01T00:00:00Z',
      verificationStatus,
    };
  }

  it('renders the verification state and a verify action for every stored record', () => {
    pagedItems = [storedRecord('UNVERIFIED')];
    render(<DomainDnsRecordsPage onNavigate={vi.fn()} />);

    // The column header the operator asked for.
    expect(screen.getByText('Verification')).toBeInTheDocument();
    expect(screen.getByText('Not verified')).toBeInTheDocument();
    // A record stored with no provider must still offer verification.
    expect(screen.getByRole('button', { name: /verify dns record/i })).toBeInTheDocument();
    // And it must not pretend a provider is publishing it.
    expect(screen.getByText('Not published')).toBeInTheDocument();
  });

  it('calls the verify service and shows what public DNS found', async () => {
    pagedItems = [storedRecord('UNVERIFIED')];
    const service = await mockedService();
    service.verifyDnsRecord.mockResolvedValue({
      ...storedRecord('VERIFIED'),
      verifiedAt: '2026-11-02T00:00:00Z',
    });

    render(<DomainDnsRecordsPage onNavigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /verify dns record/i }));

    await waitFor(() =>
      expect(service.verifyDnsRecord).toHaveBeenCalledWith('zone-1', 'record-1'),
    );
    await waitFor(() =>
      expect(screen.getByText(/now answers from public DNS/)).toBeInTheDocument(),
    );
  });

  it('says the check could not run instead of blaming the record', async () => {
    pagedItems = [storedRecord('UNVERIFIED')];
    const service = await mockedService();
    // The resolver was unreachable: the server deliberately does not call that
    // a mismatch, and neither may the page.
    service.verifyDnsRecord.mockResolvedValue(storedRecord('UNREACHABLE'));

    render(<DomainDnsRecordsPage onNavigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /verify dns record/i }));

    await waitFor(() =>
      expect(screen.getByText(/could not be checked/)).toBeInTheDocument(),
    );
    // The mismatch wording must not be used for a resolver failure.
    expect(screen.queryByText(/does not answer/)).not.toBeInTheDocument();
  });
});
