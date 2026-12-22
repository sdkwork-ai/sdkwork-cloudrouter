import type { UpstreamAccountGroup } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { upstreamService } from './upstreamService';

/**
 * Adds or removes one account from an account group while preserving every
 * other member's priority, weight, enabled and status settings.
 */
export async function syncAccountGroupMembership(
  accountId: string,
  group: UpstreamAccountGroup,
  shouldBeMember: boolean,
): Promise<void> {
  const members = await upstreamService.accountGroups.listMembers(group.id);
  const existing = members.map(({ accountId: memberId, enabled, priority, routingWeight, status, supportedModels }) => ({
    accountId: memberId,
    enabled,
    priority,
    routingWeight,
    status,
    supportedModels,
  }));
  const isMember = existing.some((member) => member.accountId === accountId);
  if (isMember === shouldBeMember) return;
  const items = shouldBeMember
    ? [...existing, { accountId, priority: 100, routingWeight: 100, enabled: true, status: 1 }]
    : existing.filter((member) => member.accountId !== accountId);
  await upstreamService.accountGroups.replaceMembers(group, { items });
}
