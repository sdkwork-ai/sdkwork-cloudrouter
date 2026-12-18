// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DomainVerificationWorkspace } from './DomainVerificationWorkspace';
import { createDomainApi, createHttpClient, type HttpClient } from '@sdkwork/deployments-app-sdk';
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
  files: [] as import('../domainTypes').DomainVerificationFile[],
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
const zone: import('../domainTypes').DomainZone = { id: 'zone-id', apexHostname: 'example.com', scope: 'USER', status: 'ACTIVE', hostnameCount: '0', verifiedHostnameCount: '0', certificateCount: '0', bindingCount: '0', updatedAt: '2026-12-17T00:00:00Z', version: '1' };
const file: import('../domainTypes').DomainVerificationFile = { id: 'file-id', zoneId: 'zone-id', hostname: 'mp.example.com', platform: 'WECHAT_OFFICIAL_ACCOUNT', fileName: 'MP_verify_abcdef.txt', content: 'abcdef', createdAt: '2026-12-17T00:00:00Z', updatedAt: '2026-12-17T00:00:00Z' };
afterEach(() => { cleanup(); vi.clearAllMocks(); state.files = []; });
vi.mock('@sdkwork/cloudroutes-pc-commons/idempotency', () => ({
  createIdempotencyParams: (key: string, options?: { signal?: AbortSignal }) => ({ idempotencyKey: key, ...options }),
}));

describe('Domain verification workspace', () => {
  it('uploads the selected DNS-only host and displays it after the authoritative list refresh', async () => {
    state.create.mockImplementation(async (_: string, input: import('../domainTypes').CreateDomainVerificationFileInput) => {
      const saved = { ...file, ...input, hostname: input.hostname ?? zone.apexHostname };
      state.files = [saved]; return saved;
    });
    render(<DomainVerificationWorkspace zone={zone} initialHostname="mp.example.com"/>);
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
  it('sends an exact-host upload through the generated HTTP client then reloads by hostname', {timeout:15000}, async () => {
    let saved: Record<string, unknown> | undefined;
    const requests: Array<{ method?: string; url?: string; headers?: Record<string, string>; body?: unknown }> = [];
    const input = { platform: 'WECHAT_OFFICIAL_ACCOUNT' as const, fileName: file.fileName, content: 'abcdef', hostname: 'mp.example.com' };
    const intercepted = {
      executeFetch: async (url: string, request: {method?: string;body?:unknown;headers?:Record<string,string>}): Promise<Response> => {
        const raw = request.body;
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw instanceof FormData ? Object.fromEntries(raw.entries()) : {};
        requests.push({ method: String(request.method), url: String(url), body: parsed, headers: request.headers });
        if (String(url).endsWith('/hostnames')) {
          return new Response(JSON.stringify({ code: 0, traceId: 'trace', data: { items: [], pageInfo: { mode: 'offset', page: 1, pageSize: 200, totalItems: '0', hasMore: false } } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (request.method === 'GET') {
          return new Response(JSON.stringify({ code: 0, traceId: 'trace', data: { items: saved ? [{ ...file, ...saved }] : [], pageInfo: { mode: 'offset', page: 1, pageSize: 20, totalItems: saved ? '1' : '0', hasMore: false } } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (request.method === 'POST') {
          saved = { ...file, ...input };
          return new Response(JSON.stringify({ code: 0, traceId: 'trace', data: saved }), { status: 201, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(JSON.stringify({ code: 0, traceId: 'trace' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      },
    };
    const testHttp: HttpClient = createHttpClient({ baseUrl: 'https://gateway.example/app/v3/api' });
    testHttp.setAccessToken('test-only-access');
    testHttp.setAuthToken('test-only-auth');
    (testHttp as unknown as {executeFetch: (...args: unknown[]) => Promise<Response>}).executeFetch = (...args) => intercepted.executeFetch(args[0] as string, args[1] as {method?:string;body?:unknown;headers?:Record<string,string>});
    const endpoint = createDomainApi(testHttp).domainZones.verificationFiles;
    state.create.mockImplementation(async (zone: string, value: typeof input) => endpoint.create(zone, value, {idempotencyKey:'domain-verification-file-create-fixture'}));
    const listed = vi.mocked(domainCenterService.listVerificationFiles).mockImplementation(async () => {
      const page = await endpoint.list('zone-id') as unknown as Response;
      return ((await page.json()) as {data:{items:import('../domainTypes').DomainVerificationFile[]}}).data.items;
    });
    render(<DomainVerificationWorkspace zone={zone} initialHostname="mp.example.com"/>);
    await waitFor(() => expect(screen.getByLabelText('File name')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('File name'), { target: { value: file.fileName } });
    fireEvent.change(screen.getByLabelText('File content'), { target: { value: 'abcdef' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Upload verification file' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Upload verification file' }));
    const publicUrl = await screen.findByRole('link', { name: 'https://mp.example.com/MP_verify_abcdef.txt' }, {timeout:5000});
    expect(publicUrl).toHaveAttribute('href','https://mp.example.com/MP_verify_abcdef.txt');
    expect(requests.filter(request => request.method === 'POST')).toMatchObject([{ url: 'https://gateway.example/app/v3/api/domain_zones/zone-id/verification_files', body: input }]);
    expect(requests.find(request => request.method === 'POST')?.headers?.['Idempotency-Key']).toMatch(/^domain-verification-file-create-/);
    expect(state.createTxt).not.toHaveBeenCalled();
    expect(listed).toHaveBeenCalledTimes(2);
    expect(requests.find(request => request.url?.endsWith('/verification_files') && request.method === 'GET')).toBeDefined();
  });
});
