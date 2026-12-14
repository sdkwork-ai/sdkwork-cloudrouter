/**
 * App Store listing administration models.
 *
 * Listings are the storefront records of published applications. Operators
 * browse them and change storefront visibility (visible / hidden / delisted /
 * region-restricted) with an audit reason.
 */

export type AppStoreListingVisibility =
  | "VISIBLE"
  | "HIDDEN"
  | "DELISTED"
  | "REGION_RESTRICTED";

/** One category a listing is filed under in the store catalogue. */
export interface AppStoreListingCategory {
  categoryId: string;
  categoryCode?: string;
  displayName: string;
  isPrimary?: boolean;
}

export interface AppStoreListing {
  listingId: string;
  listingCode?: string;
  /**
   * Catalog application identity (`appstore_application.id`).
   *
   * The download settings of the storefront detail page are keyed by it, and the
   * listing payload carries it as `appId`, so the row command needs no extra
   * lookup.
   */
  appId?: string;
  displayName: string;
  /** Storefront icon media reference (Assets/Drive asset id), when uploaded. */
  iconMediaResourceId?: string;
  /** Categories the listing is filed under, primary first when reported. */
  categories?: readonly AppStoreListingCategory[];
  publisherId?: string;
  publisherName?: string;
  listingStatus: string;
  storefrontVisibility?: string;
  categoryCode?: string;
  platform?: string;
  latestReleaseVersion?: string;
  updatedAt?: string;
}

export interface AppStoreListingPage {
  items: readonly AppStoreListing[];
  hasMore: boolean;
  nextCursor?: string;
  /** Exact listing total when the backend reports it. */
  total?: number;
}

/** Listing detail with the raw operator payload for the inspector. */
export interface AppStoreListingDetail extends AppStoreListing {
  attributes: Readonly<Record<string, unknown>>;
}

export interface AppStoreListingQuery {
  statusFilter?: string;
  reviewStatusFilter?: string;
  /** Case-insensitive keyword over listing slug, listing number, and app key. */
  keyword?: string;
  /** Only listings owned by this publisher. */
  publisherId?: string;
  cursor?: string;
  pageSize?: number;
}

export interface AppStoreListingVisibilityInput {
  storefrontVisibility: AppStoreListingVisibility;
  reason?: string;
}

/** Operator-owned listing lifecycle states accepted by the status command. */
export type AppStoreListingStatus = "ACTIVE" | "SUSPENDED" | "DELISTED";

export interface AppStoreListingStatusInput {
  listingStatus: AppStoreListingStatus;
  /**
   * Operator note carried as the audit reason.
   *
   * The status API requires a reason for suspend/delist, so a delist call
   * without one is rejected by the backend.
   */
  reason?: string;
}

export interface AppStoreListingService {
  list(query?: AppStoreListingQuery): Promise<AppStoreListingPage>;
  updateVisibility(listingId: string, input: AppStoreListingVisibilityInput): Promise<void>;
  updateStatus(listingId: string, input: AppStoreListingStatusInput): Promise<void>;
  /** Load listing detail; optional so older hosts remain valid. */
  getListing?(listingId: string): Promise<AppStoreListingDetail | undefined>;
}
