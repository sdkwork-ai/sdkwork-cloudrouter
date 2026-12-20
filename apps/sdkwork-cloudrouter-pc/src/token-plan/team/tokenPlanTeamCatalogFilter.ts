import type {
  SdkworkTeamPackage,
  SdkworkTeamPackageGroup,
} from '@sdkwork/membership-pc-subscription/catalog';

/**
 * The membership catalog is shared by more than one product family. The Token
 * Plan sells CloudRouter's own team catalog; the WorkBuddy Enterprise family is
 * reference data for WorkBuddy capabilities and must not surface here as plans,
 * prices, or billing-cycle tabs.
 */
const WORKBUDDY_TEAM_PLAN_ID_PREFIX = 'plan-workbuddy-';

function isTokenPlanTeamPackage(pkg: { readonly planId?: string }): boolean {
  return !(pkg.planId ?? '').trim().toLowerCase().startsWith(WORKBUDDY_TEAM_PLAN_ID_PREFIX);
}

/** Drops foreign-family packages from a Token Plan team package list. */
export function filterTokenPlanTeamPackages(
  packages: readonly SdkworkTeamPackage[],
): SdkworkTeamPackage[] {
  return packages.filter(isTokenPlanTeamPackage);
}

/**
 * Drops foreign-family packages from each billing-cycle group and removes a
 * group that existed only for a filtered family so no empty cycle tab remains.
 */
export function filterTokenPlanTeamPackageGroups(
  groups: readonly SdkworkTeamPackageGroup[],
): SdkworkTeamPackageGroup[] {
  const filtered: SdkworkTeamPackageGroup[] = [];
  for (const group of groups) {
    const sourcePackages = group.packages ?? [];
    const packages = filterTokenPlanTeamPackages(sourcePackages);
    if (sourcePackages.length > 0 && packages.length === 0) {
      continue;
    }
    filtered.push({ ...group, packages });
  }
  return filtered;
}
