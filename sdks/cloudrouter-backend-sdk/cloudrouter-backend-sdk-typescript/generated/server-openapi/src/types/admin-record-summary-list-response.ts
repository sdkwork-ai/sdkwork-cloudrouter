import type { AdminRecordSummary } from './admin-record-summary';
import type { PageInfo } from './page-info';

/** Admin record summary list response schema exposed by Cloud Router. */
export interface AdminRecordSummaryListResponse {
  /** Items field on admin record summary list response. */
  items: AdminRecordSummary[];
  /** Page info field on admin record summary list response. */
  pageInfo: PageInfo;
}
