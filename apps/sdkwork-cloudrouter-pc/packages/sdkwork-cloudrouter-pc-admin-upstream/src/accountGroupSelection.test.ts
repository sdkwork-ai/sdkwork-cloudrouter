import { describe, expect, it } from 'vitest';
import type { UpstreamAccountGroup } from '@sdkwork/cloudrouter-pc-admin-core/sdk';

import {
  MAX_INITIAL_ACCOUNT_GROUPS,
  buildInitialAccountMemberships,
  normalizeAccountGroupIds,
  resolveInitialAccountGroupIds,
  toggleAccountGroupId,
} from './accountGroupSelection';

function group(id: string, isDefault = false): UpstreamAccountGroup {
  return {
    id,
    groupCode: id,
    groupName: id,
    saleMultiplier: '1',
    isDefault,
    tags: [],
  } as unknown as UpstreamAccountGroup;
}

describe('account group multi-select defaults', () => {
  const groups = [group('g1'), group('g2'), group('g3', true)];

  it('preselects the group selected in the sidebar for a new account', () => {
    expect(resolveInitialAccountGroupIds({ groups, selectedGroupId: 'g2' })).toEqual(['g2']);
  });

  it('falls back to tenant-default groups when the current view has no selected group', () => {
    expect(resolveInitialAccountGroupIds({ groups, selectedGroupId: null })).toEqual(['g3']);
  });

  it('keeps every existing source group when copying an account', () => {
    expect(resolveInitialAccountGroupIds({
      groups,
      selectedGroupId: 'g2',
      sourceGroupIds: ['g1', 'g3'],
    })).toEqual(['g1', 'g3']);
  });

  it('uses the sidebar selection when copying an account that belongs to no group', () => {
    expect(resolveInitialAccountGroupIds({
      groups,
      selectedGroupId: 'g2',
      sourceGroupIds: [],
    })).toEqual(['g2']);
  });

  it('normalizes away unknown and duplicate ids and keeps display order', () => {
    expect(normalizeAccountGroupIds(groups, ['g3', 'missing', 'g1', 'g3'])).toEqual(['g1', 'g3']);
  });

  it('toggles a group while preserving the group list ordering', () => {
    expect(toggleAccountGroupId(groups, ['g3'], 'g1')).toEqual(['g1', 'g3']);
    expect(toggleAccountGroupId(groups, ['g1', 'g3'], 'g1')).toEqual(['g3']);
  });

  it('builds one default-enabled membership per selected group', () => {
    expect(buildInitialAccountMemberships(groups, ['g3', 'g1', 'g3'])).toEqual([
      { groupId: 'g1', priority: 100, routingWeight: 100, enabled: true },
      { groupId: 'g3', priority: 100, routingWeight: 100, enabled: true },
    ]);
  });

  it('caps initial memberships at the create command limit', () => {
    const manyGroups = Array.from({ length: MAX_INITIAL_ACCOUNT_GROUPS + 2 }, (_, index) => group(`g${index}`));
    const memberships = buildInitialAccountMemberships(manyGroups, manyGroups.map((item) => item.id));
    expect(memberships).toHaveLength(MAX_INITIAL_ACCOUNT_GROUPS);
    expect(memberships[0]?.groupId).toBe('g0');
    expect(memberships.at(-1)?.groupId).toBe(`g${MAX_INITIAL_ACCOUNT_GROUPS - 1}`);
  });
});
