import type { PageInfo } from './page-info';

/** Paged registry instances. */
export interface AdminRegistryInstancePage {
  /** Instances. */
  items: unknown[];
  /** Page info field on admin registry instance page. */
  pageInfo: PageInfo;
}
