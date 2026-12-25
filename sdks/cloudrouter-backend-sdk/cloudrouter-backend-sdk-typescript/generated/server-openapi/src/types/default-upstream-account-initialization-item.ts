/** Default upstream account initialization item schema exposed by Cloud Router. */
export interface DefaultUpstreamAccountInitializationItem {
  /** Account code field on default upstream account initialization item. */
  accountCode: string;
  /** Account name field on default upstream account initialization item. */
  accountName: string;
  /** Group codes field on default upstream account initialization item. */
  groupCodes: string[];
  /** Status field on default upstream account initialization item. */
  status: 'created' | 'skipped';
  /** Supplier code field on default upstream account initialization item. */
  supplierCode: string;
  /** Supplier type field on default upstream account initialization item. */
  supplierType: 'official' | 'relay';
  /** Vendor code field on default upstream account initialization item. */
  vendorCode: string;
  /** Vendor name field on default upstream account initialization item. */
  vendorName: string;
}
