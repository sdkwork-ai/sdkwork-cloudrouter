import {
  hasMultiplierFilter,
  matchesDecimalFacet,
  matchesMultiplierRange,
  type MultiplierRangeValue,
} from './decimalFacet';

/** Minimal group shape needed by the manage-groups dialog filters. */
export interface AccountGroupFilterSource {
  id: string;
  groupCode: string;
  groupName: string;
  saleMultiplier: string;
  tags?: readonly string[] | null;
}

export interface AccountGroupFilterCriteria<T extends AccountGroupFilterSource> {
  query: string;
  displayName: (group: T) => string;
  multiplierValue: string;
  multiplierRange: MultiplierRangeValue;
}

/**
 * Matches a group against a free-text query.
 *
 * The query covers the localized display name, the default group name, the
 * group code and raw tag codes, matching the search behavior of the account
 * form's group multi-select.
 */
export function matchesAccountGroupQuery(
  group: Pick<AccountGroupFilterSource, 'groupCode' | 'groupName' | 'tags'>,
  query: string,
  displayName: string,
): boolean {
  const normalized = query.trim().toLowerCase();
  if (normalized === '') return true;
  return displayName.toLowerCase().includes(normalized)
    || group.groupName.toLowerCase().includes(normalized)
    || group.groupCode.toLowerCase().includes(normalized)
    || (group.tags ?? []).some((tag) => tag.toLowerCase().includes(normalized));
}

/**
 * Applies the manage-groups dialog filters: exact configured multiplier or
 * sale-multiplier range (mutually exclusive, exact wins), plus free-text query.
 */
export function filterAccountGroups<T extends AccountGroupFilterSource>(
  groups: readonly T[],
  criteria: AccountGroupFilterCriteria<T>,
): T[] {
  let next = [...groups];
  if (criteria.multiplierValue !== '') {
    next = next.filter((group) => matchesDecimalFacet(group.saleMultiplier, criteria.multiplierValue));
  } else if (hasMultiplierFilter(criteria.multiplierRange)) {
    next = next.filter((group) => matchesMultiplierRange(group, criteria.multiplierRange));
  }
  if (criteria.query.trim() !== '') {
    next = next.filter((group) => matchesAccountGroupQuery(
      group,
      criteria.query,
      criteria.displayName(group),
    ));
  }
  return next;
}
