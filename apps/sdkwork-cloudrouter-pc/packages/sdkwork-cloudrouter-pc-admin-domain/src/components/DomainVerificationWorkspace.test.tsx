// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DomainVerificationWorkspace } from './DomainVerificationWorkspace';
import { createClient } from '@sdkwork/deployments-app-sdk';
import { domainCenterService } from '../domainService';

vi.mock('react-i18next', () => {
  const t = (_key: string, fallback: string) => fallback;
  return { useTranslation: () => ({ t }) };
});
vi.mock('@sdkwork/cloudroutes-pc-commons', () => ({
  resolveProblemMessage: (_error: unknown, _t: unknown, fallback: string) => fallback,
  BusinessStateTableRow: ({ kind, title }: { kind: string; title: string }) => <tr><td>{kind} {title}</td></tr>,
}));

const state = vi.hoisted(() => ({
  files: [] as Record<string, unknown>[],
  create: vi.fn(),
  check: vi.fn(),
  createTxt: vi.fn(),
  listTxt: vi.fn(),
  deleteFile: vi.fn(),
}));
vi.mock('../domainService', () => ({
  domainCenterService: {
    listVerificationFiles: vi.fn(async () => state.files),
    listAllHostnames: vi.fn(async () => []),
    listDnsRecords: state.listTxt,
    createDnsRecord: state.createTxt,
    createVerificationFile: state.create,
    checkVerificationFile: state.check,
    deleteVerificationFile: state.deleteFile,
  },
}));
const zone = { id: 'zone-id', apexHostname: 'example.com' };
const file = { id: 'file-id', zoneId: 'zone-id', hostname: 'mp.example.com', platform: 'WECHAT_OFFICIAL_ACCOUNT', fileName: 'MP_verify_abcdef.txt', content: 'abcdef', createdAt: '2026-12-17T00:00:00Z', updatedAt: '2026-12-17T00:00:00Z' };
afterEach(() => { cleanup(); vi.clearAllMocks(); state.files = []; });
vi.mock('@sdkwork/cloudroutes-pc-commons/idempotency', () => ({
  createIdempotencyParams: (key: string) => ({ idempotencyKey: key }),
}));

describe('Domain verification workspace', () => {
  it('uploads the selected DNS-only host and displays it after the authoritative list refresh', async () => {
    state.create.mockImplementation(async (_: string, input: Record<string, unknown>) => {
      const saved = { ...file, ...input, hostname: input.hostname ?? zone.apexHostname };
      state.files = [saved]; return saved;
    });
    const onTxt = vi.fn();
    render(<DomainVerificationWorkspace zone={zone} initialHostname="mp.example.com" onUploadRecord={onTxt}/>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Upload verification file' })).toBeEnabled());
    const name = screen.getByLabelText('File name');
    const content = screen.getByLabelText('File content');
    fireEvent.change(name, { target: { value: file.fileName } });
    fireEvent.change(content, { target: { value: 'abcdef' } });
    expect(name).toHaveValue(file.fileName);
    expect(content).toHaveValue('abcdef');
    const upload = screen.getByRole('button', { name: 'Upload verification file' });
    await waitFor(() => expect(upload).toBeEnabled());
    fireEvent.click(upload);
    await waitFor(() => expect(screen.getByRole('link', { name: 'https://mp.example.com/MP_verify_abcdef.txt' })).toBeInTheDocument());
    expect(state.create).toHaveBeenCalledWith('zone-id', { platform: 'WECHAT_OFFICIAL_ACCOUNT', fileName: file.fileName, content: 'abcdef', hostname: 'mp.example.com' });
    expect(state.createTxt).not.toHaveBeenCalled();
    expect(state.listTxt).not.toHaveBeenCalled();
    expect(onTxt).not.toHaveBeenCalled();
  });
  it('keeps another hostname and apex hidden and refreshes on HTTP reachability', async () => {
    state.files = [file, { ...file, id: 'apex', hostname: 'example.com' }, { ...file, id: 'other', hostname: 'other.example.com' }];
    state.check.mockReset().mockResolvedValue({ matched: true, reachable: true, hostname: 'mp.example.com', checkedAt: '2026-12-17T00:00:00Z' });
    render(<DomainVerificationWorkspace zone={zone} initialHostname="mp.example.com" />);
    await waitFor(() => expect(screen.getByRole('link', { name: 'https://mp.example.com/MP_verify_abcdef.txt' })).toBeInTheDocument());
    expect(screen.getAllByRole('link')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    await waitFor(() => expect(state.check).toHaveBeenCalledWith('zone-id', 'file-id'));
    await waitFor(() => expect(screen.getByText('Matched')).toBeInTheDocument(), {timeout:4500});
    expect(state.createTxt).not.toHaveBeenCalled();
    expect(state.check).toHaveBeenCalledWith('zone-id', 'file-id');
  });
  it('sends only an upload through the generated transport, then reloads the host-scoped proof', async () => {
    let saved: Record<string, unknown> | undefined;
    const requests: Array<{ method?: string; url?: string; headers?: Record<string, string>; body?: unknown }> = [];
    const input = { platform: 'WECHAT_OFFICIAL_ACCOUNT', fileName: file.fileName, content: 'abcdef', hostname: 'mp.example.com' };
    const client = createClient({
      baseUrl: 'https://gateway.example/app/v3/api',
      fetch: async (url: RequestInfo | URL, request?: RequestInit): Promise<Response> => {
        const raw = request?.body;
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw instanceof FormData ? Object.fromEntries(raw.entries()) : {};
        requests.push({ method: request?.method, url: String(url), body: parsed });
        if (!request?.method || request.method === 'GET') {
          return new Response(JSON.stringify({ code: 0, traceId: 'trace', data: { items: saved ? [{ ...file, ...saved }] : [], pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: saved ? '1' : '0', hasMore: false } } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (String(url).endsWith('/hostnames')) {
          return new Response(JSON.stringify({ code: 0, traceId: 'trace', data: { items: [], pageInfo: { mode: 'offset', page: 1, pageSize: 200, totalItems: '0', hasMore: false } } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (request.method === 'POST') {
          saved = { ...file, ...input };
          return new Response(JSON.stringify({ code: 0, traceId: 'trace', data: saved }), { status: 201, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(null, { status: 204 });
      },
    });
    state.create.mockImplementation(async (zone: string, value: typeof input, params: { idempotencyKey: string }) => client.domain.domainZones.verificationFiles.create(zone, value, params));
    state.files = [];
    const current = vi.mocked(domainCenterService.listVerificationFiles);
    current.mockImplementation(async () => {
      const page = await client.domain.domainZones.verificationFiles.list('zone-id');
      return page.items;
    });
    render(<DomainVerificationWorkspace zone={zone} initialHostname="mp.example.com"/>);
    await waitFor(() => expect(screen.getByLabelText('File name')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('File name'), { target: { value: file.fileName } });
    fireEvent.change(screen.getByLabelText('File content'), { target: { value: 'abcdef' } });
    const button = screen.getByRole('button', { name: 'Upload verification file' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole('link', { name: 'https://mp.example.com/MP_verify_abcdef.txt' })).toBeInTheDocument());
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ method: 'POST', url: 'https://gateway.example/app/v3/api/domain_zones/zone-id/verification_files', body: input });
    expect(state.createTxt).not.toHaveBeenCalled();
    const baseInspection = async () => {
      const page = await client.domain.domainZones.verificationFiles.list('zone-id');
      return page.items.some(item => item.hostname === 'mp.example.com' && item.fileName === file.fileName);
    };
    expect(await baseInspection()).toBe(true);
    expect(requests).toHaveLength(2);
  });
});
