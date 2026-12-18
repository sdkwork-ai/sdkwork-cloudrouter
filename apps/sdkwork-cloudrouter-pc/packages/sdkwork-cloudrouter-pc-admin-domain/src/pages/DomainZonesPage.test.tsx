// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DomainZonesPage } from './DomainZonesPage';
import { domainCenterService } from '../domainService';

vi.mock('react-i18next', () => {
  const t = (key: string, fallback: string, options?: Record<string, unknown>) =>
    Object.entries(options ?? {}).reduce((value, [name, replacement]) => value.replaceAll(`{{${name}}}`, String(replacement)), fallback);
  return { useTranslation: () => ({ t, i18n: { resolvedLanguage: 'en-US' } }) };
});
vi.mock('@sdkwork/cloudroutes-pc-commons', () => ({
  resolveProblemMessage: (_error: unknown, _t: unknown, fallback: string) => fallback,
  AdminTableShell: ({ children, header }: { children: React.ReactNode; header: React.ReactNode }) => <div>{header}{children}</div>,
  ConfirmDialog: () => null,
  BusinessStateTableRow: ({ title }: { title: string }) => <tr><td>{title}</td></tr>,
}));
vi.mock('../hooks/useDomainResources', () => ({ useDomainCloudAccounts: () => ({ data: [], status: 'ready', error: null, reload: vi.fn() }) }));
const zone = { id: 'zone-id', apexHostname: 'example.com', scope: 'USER', status: 'ACTIVE', hostnameCount: '0', verifiedHostnameCount: '0', certificateCount: '0', bindingCount: '0', updatedAt: '2026-12-17T00:00:00Z', version: '1' };
vi.mock('../hooks/useDomainPagedList', () => ({ useDomainPagedList: () => ({
  status: 'ready', items: [zone], error: null, page: 1, pageSize: 20, totalItems: 1, totalPages: 1, hasMore: false, isRefreshing: false,
  reload: vi.fn(), goToPage: vi.fn(), goToPreviousPage: vi.fn(), goToNextPage: vi.fn(), changePageSize: vi.fn(), updateItems: vi.fn(),
}) }));
const file = { id: 'file-a', zoneId: 'zone-id', platform: 'WECHAT_OFFICIAL_ACCOUNT' as const, fileName: 'MP_verify_abcdef.txt', content: 'abcdef', hostname: 'example.com', createdAt: '2026-12-17T00:00:00Z', updatedAt: '2026-12-17T00:00:00Z' };
vi.mock('../domainService', () => ({ domainCenterService: {
  listVerificationFiles: vi.fn(), listAllHostnames: vi.fn(), createVerificationFile: vi.fn(), deleteVerificationFile: vi.fn(), checkVerificationFile: vi.fn(), createDnsRecord: vi.fn(),
} }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('Root-domain file dialog', () => {
  it('selects the apex, saves a platform proof without TXT, then clears its listing on delete', async () => {
    vi.mocked(domainCenterService.listAllHostnames).mockResolvedValue([]);
    vi.mocked(domainCenterService.listVerificationFiles).mockResolvedValueOnce([]).mockResolvedValue([]);
    vi.mocked(domainCenterService.createVerificationFile).mockImplementation(async (_zoneId, input) => {
      vi.mocked(domainCenterService.listVerificationFiles).mockResolvedValue([file]);
      vi.mocked(domainCenterService.deleteVerificationFile).mockImplementation(async () => { vi.mocked(domainCenterService.listVerificationFiles).mockResolvedValue([]); });
      return { ...file, ...input };
    });
    render(<DomainZonesPage onNavigate={vi.fn()}/>);
    fireEvent.click(screen.getByRole('button', { name: 'Verification files' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Ownership verification files');
    expect(screen.getByLabelText('Exact hostname')).toHaveValue('example.com');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Upload verification file' })).toBeEnabled());
    fireEvent.change(screen.getByLabelText('File name'), { target: { value: file.fileName } });
    fireEvent.change(screen.getByLabelText('File content'), { target: { value: file.content } });
    const save = screen.getByRole('button', { name: 'Upload verification file' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(screen.getByRole('link', { name: 'https://example.com/MP_verify_abcdef.txt' })).toBeInTheDocument());
    expect(domainCenterService.createVerificationFile).toHaveBeenCalledWith('zone-id', { platform: 'WECHAT_OFFICIAL_ACCOUNT', fileName: file.fileName, content: file.content });
    expect(domainCenterService.createDnsRecord).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'https://example.com/MP_verify_abcdef.txt' })).not.toBeInTheDocument());
    expect(domainCenterService.deleteVerificationFile).toHaveBeenCalledWith('zone-id', file.id);
    expect(domainCenterService.listVerificationFiles).toHaveBeenCalledTimes(3);
  });
});
