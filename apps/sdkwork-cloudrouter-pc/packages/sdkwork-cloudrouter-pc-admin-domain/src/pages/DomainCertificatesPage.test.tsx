// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { domainCenterService } from '../domainService';
import { downloadCertificateArtifact } from '../domainCertificateArtifact';
import { DomainCertificatesPage } from './DomainCertificatesPage';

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
  AdminTableShell: ({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
  BottomPagination: () => <div data-testid="bottom-pagination" />,
  BusinessStateTableRow: ({ colSpan, title }: { colSpan: number; title: string }) => (
    <tr><td colSpan={colSpan}>{title}</td></tr>
  ),
  ConfirmDialog: () => null,
  resolveProblemMessage: (_cause: unknown, _t: unknown, fallback: string) => fallback,
}));

vi.mock('../hooks/useDomainResources', () => ({
  useDomainZones: () => ({ data: [{ id: 'zone-1', apexHostname: 'example.com' }] }),
  useDomainCloudAccounts: () => ({ data: [] }),
  usableDnsAccounts: () => [],
}));

vi.mock('../domainCertificateArtifact', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../domainCertificateArtifact')>();
  return {
    ...actual,
    downloadCertificateArtifact: vi.fn().mockResolvedValue(undefined),
  };
});

vi.mock('../domainService', () => ({
  DomainSdkCapabilityError: class extends Error {},
  domainCenterService: {
    listCertificates: vi.fn(),
    listAllCertificates: vi.fn(),
    listAllHostnames: vi.fn(),
    createCertificate: vi.fn(),
    retrieveCertificateChallenges: vi.fn(),
    verifyCertificateChallenges: vi.fn(),
    retrieveCertificate: vi.fn(),
    retrieveCertificateArtifact: vi.fn(),
    retryCertificateArchive: vi.fn(),
    listCertificateRenewals: vi.fn(),
    renewCertificate: vi.fn(),
    updateCertificate: vi.fn(),
    listAcmeAccounts: vi.fn(),
    createAcmeAccount: vi.fn(),
    updateAcmeAccount: vi.fn(),
    readAcmeAccountEnvironment: vi.fn(),
    revokeCertificate: vi.fn(),
    listRevokedCertificates: vi.fn(),
  },
}));

/** One pending manual order for `*.birdcoder.cn`: the screenshot's scenario. */
const pendingPresentation = {
  presentationMode: 'MANUAL',
  presentationReleased: false,
  items: [
    {
      identifier: '*.birdcoder.cn',
      recordName: '_acme-challenge.birdcoder.cn',
      recordType: 'TXT',
      recordValue: 'wildcard-proof',
      status: 'PENDING',
    },
  ],
};

const issuedCertificate = {
  id: 'certificate-1',
  currentVersionId: 'version-1',
  certName: 'birdcoder.cn-wildcard',
  identifiers: ['*.birdcoder.cn', 'birdcoder.cn'],
  issuer: 'R11',
  notBefore: '2026-12-04T00:00:00Z',
  notAfter: '2027-03-04T00:00:00Z',
  status: 'ACTIVE',
  presentationMode: 'MANUAL',
  certificateSource: 'MANAGED',
  archiveStatus: 'ARCHIVED',
  archiveSpaceId: 'space-1',
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(domainCenterService.listCertificates).mockResolvedValue({
    items: [],
    pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '0', totalPages: 0, hasMore: false },
  } as never);
  vi.mocked(domainCenterService.listAllCertificates).mockResolvedValue([]);
  vi.mocked(domainCenterService.listAllHostnames).mockResolvedValue([] as never);
  vi.mocked(domainCenterService.createCertificate).mockResolvedValue({
    id: 'certificate-1',
    certName: 'birdcoder.cn-wildcard',
    identifiers: ['*.birdcoder.cn'],
    status: 'PENDING',
    presentationMode: 'MANUAL',
    certificateSource: 'MANAGED',
  } as never);
  vi.mocked(domainCenterService.listAcmeAccounts).mockResolvedValue({
    items: [
      {
        id: 'account-1',
        tenantId: '100001',
        caProfile: 'LETS_ENCRYPT_STAGING',
        directoryUrl: 'https://acme-staging-v02.api.letsencrypt.org/directory',
        contactEmail: 'ops@example.com',
        status: 'ACTIVE',
        createdAt: '2026-12-05T00:00:00Z',
        updatedAt: '2026-12-05T00:00:00Z',
        version: '1',
      },
    ],
    pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '1', totalPages: 1, hasMore: false },
  } as never);
  vi.mocked(domainCenterService.createAcmeAccount).mockResolvedValue({
    id: 'account-2',
    tenantId: '100001',
    caProfile: 'LETS_ENCRYPT_PRODUCTION',
    directoryUrl: 'https://acme-v02.api.letsencrypt.org/directory',
    contactEmail: 'ops@example.com',
    status: 'ACTIVE',
    createdAt: '2026-12-05T00:00:00Z',
    updatedAt: '2026-12-05T00:00:00Z',
    version: '1',
  } as never);
  vi.mocked(domainCenterService.createCertificate).mockResolvedValue({
    id: 'certificate-1',
    certName: 'birdcoder.cn-wildcard',
    identifiers: ['*.birdcoder.cn'],
    status: 'PENDING',
    presentationMode: 'MANUAL',
    certificateSource: 'MANAGED',
  } as never);
  vi.mocked(domainCenterService.retrieveCertificateChallenges).mockResolvedValue(pendingPresentation as never);
  vi.mocked(domainCenterService.verifyCertificateChallenges).mockResolvedValue({ accepted: true } as never);
  vi.mocked(domainCenterService.retrieveCertificate).mockResolvedValue(issuedCertificate as never);
  vi.mocked(domainCenterService.retrieveCertificateArtifact).mockResolvedValue({
    fileName: 'certificate-1.zip',
    mediaType: 'application/zip',
    sizeBytes: '0',
    sha256: '0'.repeat(64),
    contentBase64: '',
    downloadUrl: 'https://drive.example.com/certificate-1.zip',
  });
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

afterEach(cleanup);

describe('single-domain certificate issuance', () => {
  it('turns one domain into its TXT authorization and issues the certificate', async () => {
    render(<DomainCertificatesPage onNavigate={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add a domain to certify' }));

    // One input, one name: no zone selector, no verification-method selector.
    const domainInput = await screen.findByLabelText(/Domain/u);
    expect(screen.queryByLabelText('DNS zone')).not.toBeInTheDocument();
    fireEvent.change(domainInput, { target: { value: '*.BirdCoder.cn.' } });
    expect(screen.getAllByText(/birdcoder\.cn/).length).toBeGreaterThan(0);

    // Step 1 asks for the record; nothing is issued yet.
    fireEvent.click(screen.getByRole('button', { name: 'Get the TXT authorization' }));
    expect(await screen.findByText('TXT authorization')).toBeInTheDocument();
    expect(domainCenterService.createCertificate).toHaveBeenCalledWith(
      expect.objectContaining({
        certName: 'birdcoder.cn-wildcard',
        requestedIdentifiers: ['*.birdcoder.cn'],
        certificateScope: 'WILDCARD',
        validationMethod: 'DNS_01',
        challengePresentation: 'MANUAL',
      }),
    );
    expect(domainCenterService.verifyCertificateChallenges).not.toHaveBeenCalled();

    // The record the operator must publish, with both names a provider asks for.
    expect(await screen.findByText('wildcard-proof')).toBeInTheDocument();
    expect(screen.getByText('_acme-challenge.birdcoder.cn')).toBeInTheDocument();
    expect(screen.getByText('_acme-challenge')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Copy record name' }));
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('_acme-challenge.birdcoder.cn'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy record value' }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('wildcard-proof'));

    // Step 2: the operator says the record is published.
    fireEvent.click(screen.getByRole('button', { name: 'Issue the certificate' }));
    await waitFor(() =>
      expect(domainCenterService.verifyCertificateChallenges).toHaveBeenCalledWith('certificate-1'),
    );

    // Step 3: the issued certificate and its server-packed archive.
    expect(await screen.findByText('Certificate issued')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download certificate ZIP' }));
    await waitFor(() =>
      expect(domainCenterService.retrieveCertificateArtifact).toHaveBeenCalledWith('certificate-1'),
    );
    expect(downloadCertificateArtifact).toHaveBeenCalledWith(
      expect.objectContaining({ downloadUrl: 'https://drive.example.com/certificate-1.zip' }),
    );
    await waitFor(() =>
      expect(vi.mocked(domainCenterService.listCertificates).mock.calls.length).toBeGreaterThanOrEqual(2),
    );
  });

  it('refuses to request an order for an unusable domain', async () => {
    render(<DomainCertificatesPage onNavigate={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add a domain to certify' }));
    fireEvent.change(await screen.findByLabelText(/Domain/u), { target: { value: 'https://birdcoder.cn' } });
    fireEvent.click(screen.getByRole('button', { name: 'Get the TXT authorization' }));

    expect(
      await screen.findByText('Enter a domain you control, for example app.example.com or *.example.com'),
    ).toBeInTheDocument();
    expect(domainCenterService.createCertificate).not.toHaveBeenCalled();
  });

  it('downloads an issued certificate from the list and reports failures', async () => {
    vi.mocked(domainCenterService.listCertificates).mockResolvedValue({
      items: [{
        ...issuedCertificate,
        caProfile: 'LETS_ENCRYPT_PRODUCTION',
        certificateScope: 'WILDCARD',
        validationMethod: 'DNS_01',
        preferredKeyAlgorithm: 'RSA',
        renewalStatus: 'NONE',
        autoRenew: true,
      }],
      pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '1', totalPages: 1, hasMore: false },
    } as never);
    render(<DomainCertificatesPage onNavigate={() => undefined} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Download certificate ZIP' }));
    await waitFor(() => expect(downloadCertificateArtifact).toHaveBeenCalledOnce());
    expect(
      await screen.findByText(/packed on the server from the certificate library folder/u),
    ).toBeInTheDocument();

    vi.mocked(downloadCertificateArtifact).mockRejectedValueOnce(new Error('download failed'));
    fireEvent.click(screen.getByRole('button', { name: 'Download certificate ZIP' }));
    expect(await screen.findByText('Certificate ZIP could not be downloaded')).toBeInTheDocument();
  });
});

describe('manual certificate renewal', () => {
  /** A manual certificate whose renewal order is parked on a new TXT record. */
  const parkedRenewal = {
    ...issuedCertificate,
    // The renewal order has not produced a version yet: the certificate is
    // still serving its old one while the new order waits on the operator.
    status: 'PENDING',
    currentVersionId: 'version-1',
    caProfile: 'LETS_ENCRYPT_PRODUCTION',
    certificateScope: 'WILDCARD',
    validationMethod: 'DNS_01',
    preferredKeyAlgorithm: 'RSA',
    renewalStatus: 'PROCESSING',
    autoRenew: true,
  };

  beforeEach(() => {
    vi.mocked(domainCenterService.listCertificates).mockResolvedValue({
      items: [parkedRenewal],
      pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: '1', totalPages: 1, hasMore: false },
    } as never);
    vi.mocked(domainCenterService.retrieveCertificate).mockResolvedValue(parkedRenewal as never);
    vi.mocked(domainCenterService.renewCertificate).mockResolvedValue(parkedRenewal as never);
  });

  it('opens the renewal relay instead of planning a second order', async () => {
    render(<DomainCertificatesPage onNavigate={() => undefined} />);

    await screen.findByText('birdcoder.cn-wildcard');
    // The control names the state it is in, so the record waiting on the
    // operator is discoverable without opening anything.
    const renew = await screen.findByRole('button', {
      name: 'Renewal waiting for you: publish the new TXT record, then verify',
    });
    fireEvent.click(renew);

    // The relay shows the record the new order waits for, with copy controls.
    expect(await screen.findByText('TXT record for the renewal')).toBeInTheDocument();
    expect(await screen.findByText('wildcard-proof')).toBeInTheDocument();
    // Opening the relay must not plan another renewal: this certificate already
    // has an order waiting on the operator.
    expect(domainCenterService.renewCertificate).not.toHaveBeenCalled();
  });

  it('releases validation from the relay once the record is published', async () => {
    render(<DomainCertificatesPage onNavigate={() => undefined} />);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Renewal waiting for you: publish the new TXT record, then verify',
      }),
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Verify now' }));
    await waitFor(() =>
      expect(domainCenterService.verifyCertificateChallenges).toHaveBeenCalledWith('certificate-1'),
    );
  });
});
