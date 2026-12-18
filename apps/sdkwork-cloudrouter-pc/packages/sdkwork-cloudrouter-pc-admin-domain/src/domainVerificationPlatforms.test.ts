import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DOMAIN_VERIFICATION_PLATFORMS,
  suggestVerificationFileName,
  verificationFileContentType,
  verificationFilePublicUrl,
} from './domainVerificationPlatforms';
import { isZoneExactHostname, txtProofMatches } from './domainVerificationGuide';

const api = vi.hoisted(() => ({
  domainZones: {
    verificationFiles: { create: vi.fn(), check: vi.fn(), delete: vi.fn(), list: vi.fn() },
    dnsRecords: { list: vi.fn(), create: vi.fn() },
  },
}));
vi.mock('@sdkwork/cloudroutes-pc-commons/runtime', () => ({
  getSdkworkDeploymentsAppSdkClient: () => ({ domain: api }),
}));
vi.mock('@sdkwork/cloudroutes-pc-commons/idempotency', () => ({
  createIdempotencyParams: (scope: string) => ({ idempotencyKey: scope }),
}));

import { domainCenterService } from './domainService';
afterEach(() => vi.clearAllMocks());

describe('WeChat proof workflow', () => {
  it('keeps the platform contract for the issued filenames and public URLs', () => {
    expect(DOMAIN_VERIFICATION_PLATFORMS.map(item => item.platform)).toEqual([
      'WECHAT_OFFICIAL_ACCOUNT', 'WECHAT_MINI_PROGRAM', 'ALIPAY', 'BYTEDANCE', 'APPLE', 'GOOGLE', 'CUSTOM',
    ]);
    expect(suggestVerificationFileName('WECHAT_OFFICIAL_ACCOUNT', 'token-42')).toBe('MP_verify_token-42.txt');
    expect(suggestVerificationFileName('WECHAT_OFFICIAL_ACCOUNT', 'MP_verify_token-42.txt')).toBe('MP_verify_token-42.txt');
    expect(verificationFileContentType('MP_verify_token-42.txt')).toBe('text/plain; charset=utf-8');
    expect(verificationFilePublicUrl('mp.example.com', 'MP_verify_token-42.txt'))
      .toBe('https://mp.example.com/MP_verify_token-42.txt');
  });

  it('accepts only one exact non-apex label at the root of this zone', () => {
    expect(isZoneExactHostname('example.com', 'mp')).toBe(true);
    expect(isZoneExactHostname('example.com', 'mp.example.com')).toBe(true);
    for (const bad of ['@', 'example.com', '*.example.com', 'bad_label.example.com', 'a.b', 'mp.other']) {
      expect(isZoneExactHostname('example.com', bad), bad).toBe(false);
    }
  });

  it('rejects TXT rows for another owner, type, state or token', () => {
    const record: import('./domainTypes').DomainDnsRecord = { id: 'record-id', host: '_sdkwork-verification-file.1.mp.example.com', dnsProvider: 'manual', providerAccountId: 'manual', syncedAt: '2026-12-17T00:00:00Z', verificationStatus: 'UNVERIFIED',
      recordType: 'TXT', recordName: '_sdkwork-verification-file.1.mp.example.com',
      recordStatus: 'ENABLED', recordValue: 'sdkwork-verification=MP_verify_abcdef.txt',
    };
    const proof = { name: record.recordName, value: record.recordValue, hostname: 'mp.example.com' };
    expect(txtProofMatches({ ...record, recordName: 'TXT' }, proof)).toBe(false);
    expect(txtProofMatches({ ...record, recordType: 'A' }, proof)).toBe(false);
    expect(txtProofMatches({ ...record, recordStatus: 'DISABLED' }, proof)).toBe(false);
    expect(txtProofMatches({ ...record, recordValue: `${record.recordValue}-extra` }, proof)).toBe(false);
    expect(txtProofMatches({ ...record, recordName: '_sdkwork-verification-file.1.root.example.com' }, proof)).toBe(false);
    expect(txtProofMatches(record, proof)).toBe(true);
  });

  it('sends exact-host upload to the typed SDK without issuing a TXT record', async () => {
    const input = { platform: 'WECHAT_OFFICIAL_ACCOUNT', fileName: 'MP_verify_abcdef.txt', content: 'abcdef', hostname: 'mp.example.com' } as const;
    api.domainZones.verificationFiles.create.mockResolvedValue({ id: 'file-id', ...input });
    api.domainZones.verificationFiles.check.mockResolvedValue({ matched: true, reachable: true, hostname: 'mp.example.com', checkedAt: '2026-12-17T00:00:00Z' });
    const uploaded = await domainCenterService.createVerificationFile('zone', input);
    expect(uploaded.fileName).toBe('MP_verify_abcdef.txt');
    expect(api.domainZones.verificationFiles.create).toHaveBeenCalledWith('zone', input, { idempotencyKey: 'domain-verification-file-create' });
    expect((await domainCenterService.checkVerificationFile('zone', 'file-id')).matched).toBe(true);
    await domainCenterService.deleteVerificationFile('zone', 'file-id');
    expect(api.domainZones.dnsRecords.create).not.toHaveBeenCalled();
  });
});
