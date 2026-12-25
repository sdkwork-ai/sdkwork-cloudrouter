import type { DefaultUpstreamAccountInitializationItem } from './default-upstream-account-initialization-item';

/** Default upstream accounts initialization schema exposed by Cloud Router. */
export interface DefaultUpstreamAccountsInitialization {
  /** Accounts created field on default upstream accounts initialization. */
  accountsCreated: number;
  /** Accounts skipped field on default upstream accounts initialization. */
  accountsSkipped: number;
  /** Groups created field on default upstream accounts initialization. */
  groupsCreated: number;
  /** Groups skipped field on default upstream accounts initialization. */
  groupsSkipped: number;
  /** Items field on default upstream accounts initialization. */
  items: DefaultUpstreamAccountInitializationItem[];
  /** Locale field on default upstream accounts initialization. */
  locale: string;
  /** Suppliers created field on default upstream accounts initialization. */
  suppliersCreated: number;
  /** Suppliers skipped field on default upstream accounts initialization. */
  suppliersSkipped: number;
  /** Suppliers total field on default upstream accounts initialization. */
  suppliersTotal: number;
  /** Suppliers updated field on default upstream accounts initialization. */
  suppliersUpdated: number;
}
