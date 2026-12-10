import type { PageInfo } from './page-info';
import type { UpstreamAccountGroupTag } from './upstream-account-group-tag';

/** Upstream account group tag list response schema exposed by Cloud Router. */
export interface UpstreamAccountGroupTagListResponse {
  /** Items field on upstream account group tag list response. */
  items: UpstreamAccountGroupTag[];
  /** Page info field on upstream account group tag list response. */
  pageInfo: PageInfo;
}
