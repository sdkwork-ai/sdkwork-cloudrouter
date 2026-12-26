import { describe, expect, it } from "vitest";

import {
  DEFAULT_DEPLOY_APP_LIST_FILTER,
  DEPLOY_APP_CATEGORIES,
  DEPLOY_FILTER_PARAMS,
  DEPLOY_OWNERSHIP_FILTERS,
  deployAppKindCategory,
  deployAppKindMessageKey,
  deployOwnershipMessageKey,
  hasActiveDeployAppListFilter,
  isDeployAppListQueryInvalid,
  isValidDeployOrganizationId,
  normalizeDeployOrganizationId,
  parseDeployAppListFilter,
  resolveDeployAppCategory,
  resolveDeployAppPagination,
  toDeployAppListQuery,
  writeDeployAppListFilter,
} from "../src/services/deploy-application-filter";
import { DEPLOY_APP_KINDS } from "../src/types/application-catalog";

/**
 * Deploy list filter contract: the header category tab must map to exactly one
 * wire `app_kind` set, and the URL must round-trip the same choice (including
 * the retired single-kind values older links still carry).
 */
describe("deploy application categories", () => {
  it("covers every deploy app kind in exactly one category", () => {
    const covered = DEPLOY_APP_CATEGORIES.flatMap((category) => category.appKinds);
    expect([...covered].sort()).toEqual([...DEPLOY_APP_KINDS].sort());
    expect(new Set(covered).size).toBe(covered.length);
  });

  it("groups the shipped surfaces the header tabs offer", () => {
    expect(DEPLOY_APP_CATEGORIES.map((category) => category.id)).toEqual([
      "all",
      "desktop",
      "mobile",
      "pad",
      "miniProgram",
      "h5",
      "pc",
      "api",
      "docker",
    ]);
    expect(DEPLOY_APP_CATEGORIES.find((category) => category.id === "desktop")?.appKinds)
      .toEqual(["DESKTOP_APP"]);
    expect(DEPLOY_APP_CATEGORIES.find((category) => category.id === "mobile")?.appKinds)
      .toEqual(["IOS_APP", "ANDROID_APP", "HARMONYOS_APP", "FLUTTER_APP"]);
    expect(DEPLOY_APP_CATEGORIES.find((category) => category.id === "miniProgram")?.appKinds)
      .toEqual(["WECHAT_MINIPROGRAM", "DOUYIN_MINIPROGRAM"]);
    expect(DEPLOY_APP_CATEGORIES.find((category) => category.id === "pad")?.appKinds)
      .toEqual(["PAD_APP"]);
    expect(DEPLOY_APP_CATEGORIES.find((category) => category.id === "h5")?.appKinds)
      .toEqual(["H5_WEB"]);
    // PC web keeps the canonical PC_WEB kind plus the legacy static/SPA rows
    // the spec maps to the PC web surface.
    expect(DEPLOY_APP_CATEGORIES.find((category) => category.id === "pc")?.appKinds)
      .toEqual(["PC_WEB", "STATIC_WEB", "SPA_WEB"]);
    expect(DEPLOY_APP_CATEGORIES.find((category) => category.id === "api")?.appKinds)
      .toEqual(["API_SERVICE"]);
    expect(DEPLOY_APP_CATEGORIES.find((category) => category.id === "docker")?.appKinds)
      .toEqual(["DOCKER_APP"]);
  });

  it("maps every category to its app_kind values and omits app_kind for all", () => {
    expect(toDeployAppListQuery({ category: "all", ownership: "all" })).toEqual({});
    for (const category of DEPLOY_APP_CATEGORIES) {
      const query = toDeployAppListQuery({ category: category.id, ownership: "all" });
      if (category.id === "all") {
        expect(query).toEqual({});
      } else {
        expect(query).toEqual({ appKind: [...category.appKinds] });
      }
    }
    expect(toDeployAppListQuery({ category: "mobile", ownership: "all" }))
      .toEqual({ appKind: ["IOS_APP", "ANDROID_APP", "HARMONYOS_APP", "FLUTTER_APP"] });
    expect(toDeployAppListQuery({ category: "h5", ownership: "all" }))
      .toEqual({ appKind: ["H5_WEB"] });
    expect(toDeployAppListQuery({ category: "pc", ownership: "all" }))
      .toEqual({ appKind: ["PC_WEB", "STATIC_WEB", "SPA_WEB"] });
    expect(toDeployAppListQuery({ category: "pad", ownership: "all" }))
      .toEqual({ appKind: ["PAD_APP"] });
    expect(toDeployAppListQuery({ category: "docker", ownership: "all" }))
      .toEqual({ appKind: ["DOCKER_APP"] });
  });

  it("resolves the category of a row kind while keeping the per-kind badge label", () => {
    for (const kind of DEPLOY_APP_KINDS) {
      const category = deployAppKindCategory(kind);
      expect(category).not.toBe("all");
      expect(DEPLOY_APP_CATEGORIES.find((candidate) => candidate.id === category)?.appKinds)
        .toContain(kind);
    }
    expect(deployAppKindCategory("IOS_APP")).toBe("mobile");
    expect(deployAppKindCategory("ANDROID_APP")).toBe("mobile");
    expect(deployAppKindCategory("H5_WEB")).toBe("h5");
    expect(deployAppKindCategory("PC_WEB")).toBe("pc");
    expect(deployAppKindCategory("STATIC_WEB")).toBe("pc");
    expect(deployAppKindCategory("SPA_WEB")).toBe("pc");
    expect(deployAppKindCategory("PAD_APP")).toBe("pad");
    expect(deployAppKindCategory("DOCKER_APP")).toBe("docker");
    expect(deployAppKindCategory("DESKTOP_APP")).toBe("desktop");
    expect(deployAppKindCategory("UNKNOWN_KIND")).toBe("all");
    // The row badge still names the concrete kind, not the category.
    expect(deployAppKindMessageKey("IOS_APP")).toBe("ios");
    expect(deployAppKindMessageKey("FLUTTER_APP")).toBe("flutter");
    expect(deployAppKindMessageKey(undefined)).toBeUndefined();
  });

  it("normalizes retired single-kind ids to their category", () => {
    expect(resolveDeployAppCategory("ios")).toBe("mobile");
    expect(resolveDeployAppCategory("android")).toBe("mobile");
    expect(resolveDeployAppCategory("harmonyos")).toBe("mobile");
    expect(resolveDeployAppCategory("flutter")).toBe("mobile");
    expect(resolveDeployAppCategory("h5")).toBe("h5");
    expect(resolveDeployAppCategory("pc")).toBe("pc");
    expect(resolveDeployAppCategory("pad")).toBe("pad");
    expect(resolveDeployAppCategory("docker")).toBe("docker");
    expect(resolveDeployAppCategory("legacyWeb")).toBe("pc");
    // The retired combined web category no longer names one tab.
    expect(resolveDeployAppCategory("web")).toBe("all");
    expect(resolveDeployAppCategory("mobile")).toBe("mobile");
    expect(resolveDeployAppCategory("retired")).toBe("all");
    expect(resolveDeployAppCategory(undefined)).toBe("all");
  });
});

describe("deploy ownership filter", () => {
  it("offers exactly the three tenant-visible levels plus all", () => {
    expect(DEPLOY_OWNERSHIP_FILTERS.map((filter) => filter.id))
      .toEqual(["all", "TENANT", "ORGANIZATION", "USER"]);
    expect(DEPLOY_OWNERSHIP_FILTERS.map((filter) => filter.messageKey))
      .toEqual(["all", "tenant", "organization", "user"]);
  });

  it("maps ownership to ownership_scope and omits the all choice", () => {
    expect(toDeployAppListQuery({ category: "all", ownership: "all" })).toEqual({});
    expect(toDeployAppListQuery({ category: "all", ownership: "TENANT" }))
      .toEqual({ ownershipScope: "TENANT" });
    expect(toDeployAppListQuery({ category: "all", ownership: "USER" }))
      .toEqual({ ownershipScope: "USER" });
    expect(toDeployAppListQuery({ category: "all", ownership: "ORGANIZATION" }))
      .toEqual({ ownershipScope: "ORGANIZATION" });
  });

  it("sends owner_organization_id only for a valid organization scope", () => {
    expect(toDeployAppListQuery({ category: "all", ownership: "ORGANIZATION", organizationId: "42" }))
      .toEqual({ ownershipScope: "ORGANIZATION", ownerOrganizationId: "42" });
    expect(toDeployAppListQuery({ category: "all", ownership: "ORGANIZATION", organizationId: " 42 " }))
      .toEqual({ ownershipScope: "ORGANIZATION", ownerOrganizationId: "42" });
    // `0` is the tenant encoding, not an organization.
    expect(toDeployAppListQuery({ category: "all", ownership: "ORGANIZATION", organizationId: "0" }))
      .toEqual({ ownershipScope: "ORGANIZATION" });
    // A malformed id never widens another scope with a stray parameter.
    expect(toDeployAppListQuery({ category: "all", ownership: "TENANT", organizationId: "42" }))
      .toEqual({ ownershipScope: "TENANT" });
    expect(toDeployAppListQuery({ category: "all", ownership: "ORGANIZATION", organizationId: "abc" }))
      .toEqual({ ownershipScope: "ORGANIZATION" });
  });

  it("validates organization ids as positive decimals", () => {
    expect(isValidDeployOrganizationId("1")).toBe(true);
    expect(isValidDeployOrganizationId("42")).toBe(true);
    expect(isValidDeployOrganizationId("0")).toBe(false);
    expect(isValidDeployOrganizationId("-1")).toBe(false);
    expect(isValidDeployOrganizationId("1.5")).toBe(false);
    expect(isValidDeployOrganizationId("abc")).toBe(false);
    expect(isValidDeployOrganizationId("")).toBe(false);
    expect(normalizeDeployOrganizationId(" 42 ")).toBe("42");
    expect(normalizeDeployOrganizationId("0")).toBeUndefined();
  });
});

describe("deploy filter URL codec", () => {
  it("round-trips category, ownership, and organization through the query", () => {
    const written = writeDeployAppListFilter(
      new URLSearchParams("tab=keep"),
      { category: "mobile", ownership: "ORGANIZATION", organizationId: "7" },
    );

    expect(written.get("tab")).toBe("keep");
    expect(written.get(DEPLOY_FILTER_PARAMS.kind)).toBe("mobile");
    expect(written.get(DEPLOY_FILTER_PARAMS.ownership)).toBe("ORGANIZATION");
    expect(written.get(DEPLOY_FILTER_PARAMS.organization)).toBe("7");
    expect(parseDeployAppListFilter(written)).toEqual({
      category: "mobile",
      ownership: "ORGANIZATION",
      organizationId: "7",
    });
  });

  it("removes default parameters so a cleared list has a clean URL", () => {
    const written = writeDeployAppListFilter(
      new URLSearchParams("kind=ios&scope=USER&org=7&tab=keep"),
      DEFAULT_DEPLOY_APP_LIST_FILTER,
    );
    expect(written.get("kind")).toBeNull();
    expect(written.get("scope")).toBeNull();
    expect(written.get("org")).toBeNull();
    expect(written.get("tab")).toBe("keep");
    expect(parseDeployAppListFilter(written)).toEqual(DEFAULT_DEPLOY_APP_LIST_FILTER);
  });

  it("opens a retired single-kind link on its category", () => {
    expect(parseDeployAppListFilter("kind=ios")).toEqual({ category: "mobile", ownership: "all" });
    expect(parseDeployAppListFilter("kind=h5")).toEqual({ category: "h5", ownership: "all" });
    expect(parseDeployAppListFilter("kind=pc&scope=USER"))
      .toEqual({ category: "pc", ownership: "USER" });
    expect(parseDeployAppListFilter("kind=legacyWeb"))
      .toEqual({ category: "pc", ownership: "all" });
    expect(parseDeployAppListFilter("kind=mobile&scope=ORGANIZATION&org=7"))
      .toEqual({ category: "mobile", ownership: "ORGANIZATION", organizationId: "7" });
  });

  it("drops the organization parameter unless the scope is ORGANIZATION", () => {
    const written = writeDeployAppListFilter(new URLSearchParams(), {
      category: "all",
      ownership: "TENANT",
      organizationId: "7",
    });
    expect(written.get(DEPLOY_FILTER_PARAMS.organization)).toBeNull();
    expect(parseDeployAppListFilter(written)).toEqual({ category: "all", ownership: "TENANT" });
  });

  it("degrades unknown or malformed values to the all default instead of throwing", () => {
    expect(parseDeployAppListFilter("kind=retired&scope=NOPE&org=abc")).toEqual({
      category: "all",
      ownership: "all",
    });
    expect(parseDeployAppListFilter("scope=ORGANIZATION&org=0")).toEqual({
      category: "all",
      ownership: "ORGANIZATION",
    });
    expect(parseDeployAppListFilter("scope=USER&org=7")).toEqual({
      category: "all",
      ownership: "USER",
    });
  });

  it("reports whether a filter narrows the server query", () => {
    expect(hasActiveDeployAppListFilter(DEFAULT_DEPLOY_APP_LIST_FILTER)).toBe(false);
    expect(hasActiveDeployAppListFilter({ category: "h5", ownership: "all" })).toBe(true);
    expect(hasActiveDeployAppListFilter({ category: "pc", ownership: "all" })).toBe(true);
    expect(hasActiveDeployAppListFilter({ category: "pad", ownership: "all" })).toBe(true);
    expect(hasActiveDeployAppListFilter({ category: "docker", ownership: "all" })).toBe(true);
    expect(hasActiveDeployAppListFilter({ category: "all", ownership: "USER" })).toBe(true);
    expect(hasActiveDeployAppListFilter({
      category: "all",
      ownership: "ORGANIZATION",
      organizationId: "7",
    })).toBe(true);
    expect(hasActiveDeployAppListFilter({
      category: "all",
      ownership: "all",
      organizationId: "42",
    })).toBe(false);
  });
});

describe("deploy filter error classification", () => {
  it("recognizes a rejected query by status and leaves outages generic", () => {
    expect(isDeployAppListQueryInvalid(Object.assign(new Error("bad request"), { status: 400 }))).toBe(true);
    expect(isDeployAppListQueryInvalid(Object.assign(new Error("invalid"), { status: 422 }))).toBe(true);
    expect(isDeployAppListQueryInvalid(Object.assign(new Error("boom"), { status: 500 }))).toBe(false);
    expect(isDeployAppListQueryInvalid(Object.assign(new Error("forbidden"), { status: 403 }))).toBe(false);
    expect(isDeployAppListQueryInvalid(undefined)).toBe(false);
  });

  it("maps every wire ownership scope to its label key", () => {
    expect(deployOwnershipMessageKey("PLATFORM")).toBe("platform");
    expect(deployOwnershipMessageKey("TENANT")).toBe("tenant");
    expect(deployOwnershipMessageKey("ORGANIZATION")).toBe("organization");
    expect(deployOwnershipMessageKey("USER")).toBe("user");
    expect(deployOwnershipMessageKey("nope")).toBeUndefined();
  });
});

describe("deploy list footer pagination", () => {
  it("reads the total, the page count, and the next-page flag from server metadata", () => {
    expect(resolveDeployAppPagination({
      itemCount: 20,
      page: 1,
      pageInfo: { hasMore: true, page: 1, pageSize: 20, totalItems: 45 },
      pageSize: 20,
    })).toEqual({
      hasNextPage: true,
      page: 1,
      pageSize: 20,
      totalItems: 45,
      totalPages: 3,
    });
  });

  it("keeps the last page open when the server reports no further page", () => {
    expect(resolveDeployAppPagination({
      itemCount: 5,
      page: 3,
      pageInfo: { hasMore: false, page: 3, pageSize: 20, totalItems: 45 },
      pageSize: 20,
    })).toMatchObject({ hasNextPage: false, page: 3, totalItems: 45, totalPages: 3 });
  });

  it("clamps a page that the total no longer has back onto the last page", () => {
    expect(resolveDeployAppPagination({
      itemCount: 0,
      page: 4,
      pageInfo: { hasMore: false, page: 4, pageSize: 20, totalItems: 45 },
      pageSize: 20,
    })).toMatchObject({ hasNextPage: false, page: 3, totalPages: 3 });
  });

  it("falls back to the page size when the backend reports no total", () => {
    expect(resolveDeployAppPagination({ itemCount: 2, page: 1, pageSize: 20 })).toEqual({
      hasNextPage: false,
      page: 1,
      pageSize: 20,
      totalItems: 2,
      totalPages: 1,
    });
    expect(resolveDeployAppPagination({ itemCount: 20, page: 2, pageSize: 20 })).toMatchObject({
      hasNextPage: false,
      page: 2,
      totalItems: 40,
      totalPages: 2,
    });
  });

  it("keeps an empty list on a single page", () => {
    expect(resolveDeployAppPagination({
      itemCount: 0,
      page: 1,
      pageInfo: { hasMore: false, page: 1, pageSize: 20, totalItems: 0 },
      pageSize: 20,
    })).toEqual({ hasNextPage: false, page: 1, pageSize: 20, totalItems: 0, totalPages: 1 });
  });
});
