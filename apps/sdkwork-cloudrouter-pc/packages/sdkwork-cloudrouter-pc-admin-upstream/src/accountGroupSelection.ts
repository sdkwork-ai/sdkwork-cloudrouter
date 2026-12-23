import type {
  CreateUpstreamAccountRequest,
  UpstreamAccountGroup,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';

export type CreateUpstreamAccountMembershipInput = NonNullable<
  CreateUpstreamAccountRequest['memberships']
>[number];

/** The backend accepts at most 100 initial memberships in one create command. */
export const MAX_INITIAL_ACCOUNT_GROUPS = 100;

const NEW_MEMBERSHIP_DEFAULTS = {
  priority: 100,
  routingWeight: 100,
  enabled: true,
} as const;

/**
 * Keeps only groups that still exist in the current tenant's loaded group
 * list, removes duplicates, and returns ids in the list's display order.
 */
export function normalizeAccountGroupIds(
  groups: readonly UpstreamAccountGroup[],
  ids: readonly string[] | null | undefined,
): string[] {
  const wanted = new Set((ids ?? []).filter((id) => id !== ''));
  return groups.filter((group) => wanted.has(group.id)).map((group) => group.id);
}

/**
 * Resolves the groups preselected by the create/copy form.
 *
 * Priority:
 * 1. The source account's existing groups when copying.
 * 2. The group currently selected in the sidebar (the form's default group).
 * 3. Every group flagged as the tenant default, so an all-accounts/ungrouped
 *    view still opens with the default groups visibly checked.
 */
export function resolveInitialAccountGroupIds({
  groups,
  selectedGroupId,
  sourceGroupIds,
}: {
  groups: readonly UpstreamAccountGroup[];
  selectedGroupId?: string | null;
  sourceGroupIds?: readonly string[] | null;
}): string[] {
  const source = normalizeAccountGroupIds(groups, sourceGroupIds);
  if (source.length > 0) return source;

  const selected = normalizeAccountGroupIds(
    groups,
    selectedGroupId ? [selectedGroupId] : [],
  );
  if (selected.length > 0) return selected;

  return groups.filter((group) => group.isDefault).map((group) => group.id);
}

/** Toggles one group while preserving the loaded group list's order. */
export function toggleAccountGroupId(
  groups: readonly UpstreamAccountGroup[],
  selectedIds: readonly string[],
  groupId: string,
): string[] {
  const next = selectedIds.includes(groupId)
    ? selectedIds.filter((id) => id !== groupId)
    : [...selectedIds, groupId];
  return normalizeAccountGroupIds(groups, next);
}

/**
 * Converts selected group ids into the create command's initial memberships.
 * Each membership starts enabled at priority/weight 100; existing member
 * settings are never copied or overwritten by the create form.
 */
export function buildInitialAccountMemberships(
  groups: readonly UpstreamAccountGroup[],
  selectedIds: readonly string[],
): CreateUpstreamAccountMembershipInput[] {
  return normalizeAccountGroupIds(groups, selectedIds)
    .slice(0, MAX_INITIAL_ACCOUNT_GROUPS)
    .map((groupId) => ({
      groupId,
      ...NEW_MEMBERSHIP_DEFAULTS,
    }));
}
