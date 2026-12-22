/**
 * Pure Token Plan member-summary projection.
 *
 * The membership controller's live summary is authoritative. A tier override
 * exists only for the short interval after checkout while the controller is
 * refreshing, and is never allowed to survive expiry or a non-member state.
 */
export interface TokenPlanMemberSummaryState {
  readonly isAuthenticated: boolean;
  readonly status: string;
  readonly isMember: boolean;
  readonly currentLevelValue: number | null;
}

/** Resolves the subscription tier key shown on the Token Plan cards. */
export function resolveTokenPlanMembershipTierKey(
  summary: TokenPlanMemberSummaryState,
  tierOverride: string | null,
): string {
  if (!summary.isAuthenticated || summary.status === "guest" || !summary.isMember) {
    return "none";
  }
  if (tierOverride) {
    return tierOverride;
  }
  if (summary.currentLevelValue !== null && summary.currentLevelValue >= 2) {
    return "peak";
  }
  return "pro";
}
