/** Initialize official upstream account groups request schema exposed by Cloud Router. */
export interface InitializeOfficialUpstreamAccountGroupsRequest {
  /** When true, return the plan without creating any groups. */
  dryRun?: boolean;
  /** Locale field on initialize official upstream account groups request. */
  locale?: string | null;
}
