import type { OfficialUpstreamAccountGroupPlanItem } from './official-upstream-account-group-plan-item';

/** Official upstream account groups initialization schema exposed by Cloud Router. */
export interface OfficialUpstreamAccountGroupsInitialization {
  /** Created field on official upstream account groups initialization. */
  created: OfficialUpstreamAccountGroupPlanItem[];
  /** Created count field on official upstream account groups initialization. */
  createdCount: number;
  /** Dry run field on official upstream account groups initialization. */
  dryRun: boolean;
  /** Locale field on official upstream account groups initialization. */
  locale: string;
  /** Planned field on official upstream account groups initialization. */
  planned: OfficialUpstreamAccountGroupPlanItem[];
  /** Skipped field on official upstream account groups initialization. */
  skipped: OfficialUpstreamAccountGroupPlanItem[];
}
