import { describe, expect, it, vi } from 'vitest';

/**
 * The admin invite console must never own a second copy of the invite data. These
 * tests pin that: every read and write goes through the IAM Backend API surface,
 * and the wire payloads are the documented ones.
 */

const retrievePolicy = vi.fn();
const updatePolicy = vi.fn();
const listCodes = vi.fn();
const createCode = vi.fn();
const enableCode = vi.fn();
const disableCode = vi.fn();
const revokeCode = vi.fn();
const listRules = vi.fn();
const createRule = vi.fn();
const updateRule = vi.fn();
const deleteRule = vi.fn();
const listGrants = vi.fn();
const holdGrant = vi.fn();
const reverseGrant = vi.fn();

vi.mock('@sdkwork/cloudroutes-pc-commons/runtime', () => ({
  getSdkworkAppbaseBackendSdkClient: () => ({
    iam: {
      inviteSettings: { retrieve: retrievePolicy, update: updatePolicy },
      inviteCodes: {
        list: listCodes,
        create: createCode,
        enable: enableCode,
        disable: disableCode,
        revoke: revokeCode,
      },
      inviteRewardRules: {
        list: listRules,
        create: createRule,
        update: updateRule,
        delete: deleteRule,
      },
      inviteRewardGrants: { list: listGrants, hold: holdGrant, reverse: reverseGrant },
    },
  }),
  ensureSdkworkApiSuccess: (result: unknown) => {
    if (result === null || typeof result !== 'object') {
      throw new Error('malformed response');
    }
  },
  readApiRecord: (value: unknown) =>
    value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {},
  readBoolean: (record: Record<string, unknown>, key: string, fallback = false) =>
    typeof record[key] === 'boolean' ? (record[key] as boolean) : fallback,
  readNumber: (record: Record<string, unknown>, key: string, fallback = 0) =>
    typeof record[key] === 'number' ? (record[key] as number) : fallback,
  readString: (record: Record<string, unknown>, key: string, fallback = '') =>
    typeof record[key] === 'string' ? (record[key] as string) : fallback,
}));

const service = await import('../src/inviteAdminService');

describe('invite settings', () => {
  it('reads the policy from data.item', async () => {
    retrievePolicy.mockResolvedValueOnce({
      item: {
        enabled: true,
        registerRequired: true,
        loginRequired: false,
        oauthSignupRequired: false,
        rejectInvalidSuppliedCode: true,
        selfServiceCodes: true,
        maxActiveCodesPerUser: 2,
        defaultCodeMaxUses: 5,
        bindInvitee: true,
        rewardsEnabled: true,
      },
    });
    const settings = await service.fetchCloudRouterInviteSettings();
    expect(settings.enabled).toBe(true);
    expect(settings.registerRequired).toBe(true);
    expect(settings.maxActiveCodesPerUser).toBe(2);
  });

  it('defaults rejectInvalidSuppliedCode to true so the console never under-reports', async () => {
    retrievePolicy.mockResolvedValueOnce({ item: { enabled: true } });
    const settings = await service.fetchCloudRouterInviteSettings();
    expect(settings.rejectInvalidSuppliedCode).toBe(true);
    expect(settings.bindInvitee).toBe(true);
  });

  it('sends only the changed fields on update', async () => {
    updatePolicy.mockResolvedValueOnce({ item: { enabled: true, loginRequired: true } });
    await service.updateCloudRouterInviteSettings({ loginRequired: true });
    expect(updatePolicy).toHaveBeenCalledWith({ loginRequired: true });
  });
});

describe('invite codes', () => {
  it('maps the IAM page payload', async () => {
    listCodes.mockResolvedValueOnce({
      items: [
        {
          inviteCodeId: 'c1',
          inviteCode: 'ABCDEFGQ',
          ownerUserId: 'u1',
          issuer: 'operator',
          status: 'active',
          maxUses: 5,
          usedCount: 1,
          remainingUses: 4,
          label: '',
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      page: 1,
      pageSize: 20,
      total: 1,
    });
    const page = await service.listCloudRouterInviteCodes({});
    expect(page.total).toBe(1);
    expect(page.items[0].inviteCode).toBe('ABCDEFGQ');
    expect(page.items[0].remainingUses).toBe(4);
  });

  it('passes camelCase list params to the generated client', async () => {
    listCodes.mockResolvedValueOnce({ items: [], page: 1, pageSize: 10, total: 0 });
    await service.listCloudRouterInviteCodes({ page: 2, pageSize: 10, status: 'active' });
    expect(listCodes).toHaveBeenCalledWith({ page: 2, pageSize: 10, status: 'active' });
  });

  it('issues a code with only the supplied fields', async () => {
    createCode.mockResolvedValueOnce({ item: { inviteCodeId: 'c2', inviteCode: 'XYZ' } });
    await service.issueCloudRouterInviteCode({ ownerUserId: 'u9' });
    expect(createCode).toHaveBeenCalledWith({ ownerUserId: 'u9' });
  });

  it('routes each status action to its own operation', async () => {
    enableCode.mockResolvedValue({ item: { inviteCodeId: 'c1', status: 'active' } });
    disableCode.mockResolvedValue({ item: { inviteCodeId: 'c1', status: 'disabled' } });
    revokeCode.mockResolvedValue({ item: { inviteCodeId: 'c1', status: 'revoked' } });

    await service.changeCloudRouterInviteCodeStatus('c1', 'enable');
    await service.changeCloudRouterInviteCodeStatus('c1', 'disable');
    await service.changeCloudRouterInviteCodeStatus('c1', 'revoke');

    expect(enableCode).toHaveBeenCalledWith('c1', {});
    expect(disableCode).toHaveBeenCalledWith('c1', {});
    expect(revokeCode).toHaveBeenCalledWith('c1', {});
  });
});

describe('reward rules', () => {
  it('creates a rule with the operator payload', async () => {
    createRule.mockResolvedValueOnce({ item: { rewardRuleId: 'r1', name: 'Bonus' } });
    const rule = await service.createCloudRouterInviteRewardRule({
      name: 'Bonus',
      rewardType: 'points',
      amount: '100',
    });
    expect(rule.rewardRuleId).toBe('r1');
    expect(createRule).toHaveBeenCalledWith({
      name: 'Bonus',
      rewardType: 'points',
      amount: '100',
    });
  });

  it('deletes a rule by id', async () => {
    // A delete answers `204 No Content`, so the generated client resolves to
    // `undefined`; the service must not treat that as a malformed envelope.
    deleteRule.mockResolvedValueOnce(undefined);
    await expect(service.deleteCloudRouterInviteRewardRule('r1')).resolves.toBeUndefined();
    expect(deleteRule).toHaveBeenCalledWith('r1');
  });
});

describe('reward grants', () => {
  it('holds and reverses through their own operations', async () => {
    holdGrant.mockResolvedValueOnce({ item: { rewardGrantId: 'g1', status: 'held' } });
    reverseGrant.mockResolvedValueOnce({ item: { rewardGrantId: 'g1', status: 'reversed' } });

    await service.holdCloudRouterInviteRewardGrant('g1', 'abuse');
    await service.reverseCloudRouterInviteRewardGrant('g1');

    expect(holdGrant).toHaveBeenCalledWith('g1', { reason: 'abuse' });
    expect(reverseGrant).toHaveBeenCalledWith('g1', {});
  });
});
