import type { ApplicationScaffoldService } from "../types/application-scaffolds";
import type { ApplicationScaffoldStatus } from "../types/application-scaffolds";
import type { ApplicationScaffoldAdminService } from "./application-scaffold-admin";
import type {
  AppStoreOperatorAnalyticsService,
  AppStoreRecentSearch,
  AppStoreTrendingTerm,
} from "./appstore-operator-analytics";

/**
 * Read-only App Center operations snapshot.
 *
 * Every figure is a server answer, never a browser estimate:
 *
 * - store counts come from `analytics.operator.dashboard.retrieve`, which
 *   aggregates them in SQL. A field the backend did not report stays `undefined`
 *   so the card renders "unknown" instead of a fabricated zero.
 * - storefront search analytics come from `analytics.operator.search.retrieve`.
 * - deploy scaffold counts come from the deploy list's own `total` per status,
 *   so a status card is a filtered server total, not the size of a loaded page.
 *
 * There is deliberately no "count the items I fetched" path: the App Store
 * backend's lists are cursor pages without a total, so counting a page would
 * report the page size as if it were the collection size.
 */
export interface AppCenterAnalyticsSnapshot {
  store: {
    listingCount?: number;
    publisherCount?: number;
    pendingReviewCount?: number;
  };
  scaffoldsByStatus: Record<ApplicationScaffoldStatus, number | undefined>;
  /** Sum of the reported status totals; absent when the backend reported none. */
  scaffoldsTotal?: number;
  scaffoldCategoriesTotal?: number;
  search: {
    trendingTerms: readonly AppStoreTrendingTerm[];
    recentSearches: readonly AppStoreRecentSearch[];
  };
}

export interface AppCenterAnalyticsDependencies {
  analytics: AppStoreOperatorAnalyticsService;
  scaffolds: Pick<ApplicationScaffoldService, "list">;
  scaffoldAdmin: Pick<ApplicationScaffoldAdminService, "listCategories">;
}

export type AppCenterAnalyticsSource =
  | "dashboard"
  | "search"
  | "scaffolds"
  | "scaffoldCategories";

export interface AppCenterAnalyticsFailure {
  source: AppCenterAnalyticsSource;
  error: unknown;
}

export interface AppCenterAnalyticsResult {
  snapshot: AppCenterAnalyticsSnapshot;
  failures: readonly AppCenterAnalyticsFailure[];
}

const SCAFFOLD_STATUSES: readonly ApplicationScaffoldStatus[] = [
  "DRAFT",
  "PENDING_REVIEW",
  "PUBLISHED",
  "REJECTED",
  "DISABLED",
];

const EMPTY_SNAPSHOT: AppCenterAnalyticsSnapshot = {
  store: {},
  scaffoldsByStatus: {
    DRAFT: undefined,
    PENDING_REVIEW: undefined,
    PUBLISHED: undefined,
    REJECTED: undefined,
    DISABLED: undefined,
  },
  scaffoldsTotal: undefined,
  search: { trendingTerms: [], recentSearches: [] },
};

export async function loadAppCenterAnalytics(
  deps: AppCenterAnalyticsDependencies,
): Promise<AppCenterAnalyticsResult> {
  const failures: AppCenterAnalyticsFailure[] = [];
  const snapshot: AppCenterAnalyticsSnapshot = {
    ...EMPTY_SNAPSHOT,
    store: {},
    scaffoldsByStatus: { ...EMPTY_SNAPSHOT.scaffoldsByStatus },
    search: { trendingTerms: [], recentSearches: [] },
  };

  const [dashboard, search, scaffoldResults, scaffoldCategories] = await Promise.all([
    settle("dashboard", () => deps.analytics.getDashboard()),
    settle("search", () => deps.analytics.getSearchAnalytics()),
    Promise.allSettled(
      SCAFFOLD_STATUSES.map((status) =>
        deps.scaffolds.list({ page: 1, pageSize: 1, status }),
      ),
    ),
    settle("scaffoldCategories", () => deps.scaffoldAdmin.listCategories()),
  ]);

  if (dashboard.ok) {
    snapshot.store = dashboard.value;
  } else {
    failures.push({ source: "dashboard", error: dashboard.error });
  }

  if (search.ok) {
    snapshot.search = {
      trendingTerms: search.value.trendingTerms,
      recentSearches: search.value.recentSearches,
    };
  } else {
    failures.push({ source: "search", error: search.error });
  }

  let scaffoldFailureRecorded = false;
  SCAFFOLD_STATUSES.forEach((status, index) => {
    const result = scaffoldResults[index];
    if (result?.status === "fulfilled") {
      const total = result.value.total;
      snapshot.scaffoldsByStatus[status] = total;
      if (total !== undefined) {
        snapshot.scaffoldsTotal = (snapshot.scaffoldsTotal ?? 0) + total;
      }
    } else if (result?.status === "rejected" && !scaffoldFailureRecorded) {
      scaffoldFailureRecorded = true;
      failures.push({ source: "scaffolds", error: result.reason });
    }
  });

  if (scaffoldCategories.ok) {
    snapshot.scaffoldCategoriesTotal = scaffoldCategories.value.length;
  } else {
    failures.push({ source: "scaffoldCategories", error: scaffoldCategories.error });
  }

  return { snapshot, failures };
}

type SettleResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: unknown };

async function settle<T>(
  _source: AppCenterAnalyticsSource,
  load: () => Promise<T>,
): Promise<SettleResult<T>> {
  try {
    return { ok: true, value: await load() };
  } catch (error) {
    return { ok: false, error };
  }
}
