import { getSdkworkAppstoreBackendSdkClient } from "@sdkwork/cloudroutes-pc-commons/runtime";

/**
 * The operator analytics the App Store backend actually aggregates.
 *
 * These three counts are the only store-wide figures the backend computes
 * (`appstore.analytics.operator.dashboard.retrieve` counts listings, publishers,
 * and open reviews in SQL). A field the backend does not report stays absent so
 * the console can render "unknown" instead of inventing a zero.
 */
export interface AppStoreOperatorDashboard {
  listingCount?: number;
  publisherCount?: number;
  pendingReviewCount?: number;
}

/** One trending storefront search term (`appstore_catalog_trending_term`). */
export interface AppStoreTrendingTerm {
  term: string;
  rank?: number;
  score?: number;
  locale?: string;
}

/** One recent storefront search recorded by the backend. */
export interface AppStoreRecentSearch {
  queryText: string;
  resultCount?: number;
  createdAt?: string;
}

/** Aggregated storefront search analytics. */
export interface AppStoreOperatorSearchAnalytics {
  trendingTerms: readonly AppStoreTrendingTerm[];
  recentSearches: readonly AppStoreRecentSearch[];
}

export interface AppStoreOperatorAnalyticsQuery {
  dateFrom?: string;
  dateTo?: string;
  /** Free-text filter forwarded as the `q` parameter to the search read. */
  query?: string;
}

/** App Store operator analytics transport seam (structural for test doubles). */
export interface AppStoreOperatorAnalyticsTransport {
  analytics: {
    appstore: {
      analytics: {
        operator: {
          dashboard: {
            retrieve(params?: { dateFrom?: string; dateTo?: string }): Promise<unknown>;
          };
          search: {
            retrieve(params?: {
              q?: string;
              dateFrom?: string;
              dateTo?: string;
            }): Promise<unknown>;
          };
        };
      };
    };
  };
}

export type AppStoreOperatorAnalyticsErrorKind =
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "unavailable"
  | "validation"
  | "unknown";

/** Normalized failure the analytics page switches on. */
export class AppStoreOperatorAnalyticsError extends Error {
  readonly kind: AppStoreOperatorAnalyticsErrorKind;
  readonly status?: number;

  constructor(kind: AppStoreOperatorAnalyticsErrorKind, message: string, status?: number) {
    super(message);
    this.name = "AppStoreOperatorAnalyticsError";
    this.kind = kind;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

/** Read-only App Store operator analytics over the generated backend client. */
export interface AppStoreOperatorAnalyticsService {
  getDashboard(query?: AppStoreOperatorAnalyticsQuery): Promise<AppStoreOperatorDashboard>;
  getSearchAnalytics(
    query?: AppStoreOperatorAnalyticsQuery,
  ): Promise<AppStoreOperatorSearchAnalytics>;
}

/**
 * Build the operator analytics service.
 * @param transport - generated appstore backend client (or a test recorder).
 */
export function createAppStoreOperatorAnalyticsService(
  transport: AppStoreOperatorAnalyticsTransport,
): AppStoreOperatorAnalyticsService {
  const operator = transport.analytics.appstore.analytics.operator;

  return {
    async getDashboard(query) {
      const payload = await call("operator.dashboard.retrieve", () =>
        operator.dashboard.retrieve(rangeParams(query)),
      );
      return projectDashboard(payload);
    },

    async getSearchAnalytics(query) {
      const payload = await call("operator.search.retrieve", () =>
        operator.search.retrieve({
          ...rangeParams(query),
          ...(query?.query?.trim() ? { q: query.query.trim() } : {}),
        }),
      );
      return projectSearchAnalytics(payload);
    },
  };
}

/** Resolve the configured analytics service from the shared appstore client. */
export function getAppStoreOperatorAnalyticsService(): AppStoreOperatorAnalyticsService {
  return createAppStoreOperatorAnalyticsService(
    getSdkworkAppstoreBackendSdkClient() as unknown as AppStoreOperatorAnalyticsTransport,
  );
}

export function isAppStoreOperatorAnalyticsForbidden(error: unknown): boolean {
  return error instanceof AppStoreOperatorAnalyticsError &&
    (error.kind === "forbidden" || error.kind === "unauthorized");
}

export function isAppStoreOperatorAnalyticsUnavailable(error: unknown): boolean {
  return error instanceof AppStoreOperatorAnalyticsError &&
    (error.kind === "unavailable" || error.kind === "unknown");
}

function rangeParams(query: AppStoreOperatorAnalyticsQuery | undefined): {
  dateFrom?: string;
  dateTo?: string;
} {
  return {
    ...(query?.dateFrom?.trim() ? { dateFrom: query.dateFrom.trim() } : {}),
    ...(query?.dateTo?.trim() ? { dateTo: query.dateTo.trim() } : {}),
  };
}

/**
 * The dashboard payload is an untyped `SdkWorkResourceResponse`; the backend
 * serializes `OperatorDashboardStats` under `item` with camelCase field names.
 */
function projectDashboard(payload: unknown): AppStoreOperatorDashboard {
  const item = unwrapItem(payload);
  const listingCount = readNumber(item, "listingCount");
  const publisherCount = readNumber(item, "publisherCount");
  const pendingReviewCount = readNumber(item, "pendingReviewCount");
  return {
    ...(listingCount === undefined ? {} : { listingCount }),
    ...(publisherCount === undefined ? {} : { publisherCount }),
    ...(pendingReviewCount === undefined ? {} : { pendingReviewCount }),
  };
}

function projectSearchAnalytics(payload: unknown): AppStoreOperatorSearchAnalytics {
  const item = unwrapItem(payload);
  const trending = Array.isArray(item.trendingTerms) ? item.trendingTerms : [];
  const recent = Array.isArray(item.recentSearches) ? item.recentSearches : [];
  return {
    trendingTerms: trending
      .map((value): AppStoreTrendingTerm | undefined => {
        const record = asRecord(value);
        const term = readString(record.term);
        if (!term) {
          return undefined;
        }
        return {
          term,
          ...optionalField("rank", readNumber(record, "rank")),
          ...optionalField("score", readNumber(record, "score")),
          ...optionalField("locale", readString(record.locale)),
        };
      })
      .filter(defined),
    recentSearches: recent
      .map((value): AppStoreRecentSearch | undefined => {
        const record = asRecord(value);
        const queryText = readString(record.queryText);
        if (!queryText) {
          return undefined;
        }
        return {
          queryText,
          ...optionalField("resultCount", readNumber(record, "resultCount")),
          ...optionalField("createdAt", readString(record.createdAt)),
        };
      })
      .filter(defined),
  };
}

/** The envelope's `item`, falling back to the bare record for test doubles. */
function unwrapItem(payload: unknown): Record<string, unknown> {
  const root = asRecord(payload);
  const item = asRecord(root.item);
  return Object.keys(item).length > 0 ? item : root;
}

/** Spread-able optional property: absent when the value is missing. */
function optionalField<TKey extends string, TValue>(
  key: TKey,
  value: TValue | undefined,
): Partial<Record<TKey, TValue>> {
  return value === undefined ? {} : { [key]: value } as Partial<Record<TKey, TValue>>;
}

function readNumber(record: Record<string, unknown>, field: string): number | undefined {
  const value = record[field];
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

async function call<T>(operation: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const record = asRecord(error);
    const status = Number(record.status ?? record.statusCode ?? record.status_code);
    const detail = readString(record.detail ?? record.message) ?? `${operation} failed`;
    if (status === 401) {
      throw new AppStoreOperatorAnalyticsError("unauthorized", detail, status);
    }
    if (status === 403) {
      throw new AppStoreOperatorAnalyticsError("forbidden", detail, status);
    }
    if (status === 404) {
      throw new AppStoreOperatorAnalyticsError("not-found", detail, status);
    }
    if (status === 400 || status === 422) {
      throw new AppStoreOperatorAnalyticsError("validation", detail, status);
    }
    if (status === 429 || status === 502 || status === 503 || status === 504) {
      throw new AppStoreOperatorAnalyticsError("unavailable", detail, status);
    }
    throw new AppStoreOperatorAnalyticsError("unknown", detail, status);
  }
}

function defined<T>(value: T | undefined): value is T {
  return value !== undefined;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}
