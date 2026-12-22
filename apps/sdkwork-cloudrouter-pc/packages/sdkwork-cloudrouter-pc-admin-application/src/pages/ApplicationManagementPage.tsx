import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { useNavigate, useParams, useLocation, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileSearch,
  FolderTree,
  History,
  Layers,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Rocket,
  Search,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  type DataTableColumn,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  Input,
  StatusBadge,
  StatusNotice,
  type StatusBadgeVariant,
} from "@sdkwork/ui-pc-react";
import { BottomPagination } from "@sdkwork/cloudroutes-pc-commons";

import {
  DeployApplicationCategoryRail,
  DeployApplicationHeaderFilters,
  type DeployOrganizationLookup,
} from "../components/DeployApplicationCategoryRail";
import {
  AppCenterCountLabel,
  AppCenterListHeader,
  AppCenterSummaryFooter,
  appCenterTableSlots,
} from "../components/AppCenterListShell";
import { ApplicationIntegrationDrawer } from "../components/ApplicationIntegrationDrawer";
import { ApplicationRowActionsMenu } from "../components/ApplicationRowActionsMenu";
import { ApplicationSsoSettingsDrawer } from "../components/ApplicationSsoSettings";
import { AppDownloadSettingsDrawer } from "../components/AppDownloadSettingsDrawer";
import { AppListingDetailDrawer } from "../components/AppListingDetailDrawer";
import { AppListingBatchDelistDialog } from "../components/AppListingBatchDelistDialog";
import { AppListingStatusDialog } from "../components/AppListingStatusDialog";
import { AppListingVisibilityDrawer } from "../components/AppListingVisibilityDrawer";
import { StoreListingIcon } from "../components/StoreListingIcon";
import {
  ApplicationUpdateDialog,
  type AppUpdateDialogApp,
} from "../components/ApplicationUpdateDialog";
import {
  ApplicationUpdateReleasesDrawer,
  type AppUpdateReleaseDrawerApp,
} from "../components/ApplicationUpdateReleasesDrawer";
import { AppSourceRemixDrawer } from "../components/AppSourceRemixDrawer";
import { AppStoreCategoryPanel } from "../components/AppStoreCategoryPanel";
import { useApplicationCatalogMessages, type ApplicationCatalogMessages } from "../i18n";
import { isApplicationCenterActionAllowed } from "../permissions/application-center-actions";
import { createApplicationIdentityService } from "../services/application-identity";
import type { AppUpdateService } from "../services/app-update-target";
import {
  correctDeployApplicationKind,
  isApplicationKindCorrectionConflict,
  isApplicationSourceUnavailable,
  isApplicationTokenForbidden,
  isApplicationTokenUnavailable,
  issueApplicationAccessToken,
  loadAppStoreApplicationPage,
  APP_STORE_PAGE_SIZE,
  APP_STORE_PAGE_SIZE_OPTIONS,
  loadDeployApplicationPage,
  loadDeployOrganizationOptions,
  resolveApplicationCatalogContext,
} from "../services/application-catalog";
import {
  getAppStoreListingService,
} from "../services/appstore-listings";
import type { AppDownloadProfileService } from "../services/app-download-profile";
import {
  DEFAULT_DEPLOY_APP_LIST_FILTER,
  DEFAULT_DEPLOY_APP_PAGE_SIZE,
  DEPLOY_APP_PAGE_SIZE_OPTIONS,
  deployAppKindMessageKey,
  hasActiveDeployAppListFilter,
  isDeployAppListQueryInvalid,
  isValidDeployOrganizationId,
  normalizeDeployOrganizationId,
  parseDeployAppListFilter,
  resolveDeployAppPagination,
  writeDeployAppListFilter,
} from "../services/deploy-application-filter";
import {
  resolveDeployApplicationForRecord,
  summarizeApplicationIntegration,
  summarizeApplicationIntegrationBindings,
} from "../services/application-integration-document";
import { getApplicationIntegrationService } from "../services/application-integrations";
import type {
  ApplicationIntegrationKind,
  ApplicationIntegrationSaveResult,
  ApplicationIntegrationService,
  ApplicationIntegrationSummary,
} from "../types/application-integrations";
import type {
  ApplicationAccessToken,
  ApplicationAccessTokenIssuer,
  ApplicationCatalogContext,
  ApplicationCatalogLoaderResult,
  ApplicationCatalogPage,
  ApplicationCatalogQuery,
  ApplicationGroupId,
  ApplicationGroupLoader,
  ApplicationGroupState,
  ApplicationRecord,
  DeployAppKind,
  DeployAppCategoryId,
  DeployAppListFilter,
  DeployOrganizationOption,
  DeployOwnershipFilterId,
} from "../types/application-catalog";
import type { AppStoreListing, AppStoreListingService } from "../types/appstore-listings";
import type { AppStoreCategoryService } from "../types/appstore-categories";
import type { DeployAppSourceService } from "../types/deploy-app-source";

interface ApplicationGroupDefinition {
  id: ApplicationGroupId;
  icon: LucideIcon;
  loader: ApplicationGroupLoader;
  messageKey: "appStore" | "deploy" | "iam";
}

const APPLICATION_GROUPS: readonly ApplicationGroupDefinition[] = [
  { id: "deploy", icon: Layers, loader: loadDeployApplicationPage, messageKey: "deploy" },
  { id: "app-store", icon: Store, loader: loadAppStoreApplicationPage, messageKey: "appStore" },
];

/**
 * Bounds on the list-row integration summary fan-out.
 *
 * Each summary is one `apps.resourceLinks.list` call per deploy application;
 * the list shows at most these many and leaves the rest to the drawer.
 */
const INTEGRATION_SUMMARY_LIMIT = 60;
const INTEGRATION_SUMMARY_CONCURRENCY = 6;

/** Left-navigation views: the three app sources plus category governance. */
export type ApplicationCatalogView = ApplicationGroupId | "categories";

/**
 * Endpoint kinds a draft correction may assign.
 *
 * `SPA_WEB` is the legacy rendering-model value and the deploy API refuses it as
 * a new assignment; every other canonical kind (including the static website
 * kind) is selectable.
 */
type KindCorrectionKind = Exclude<DeployAppKind, "SPA_WEB">;

const KIND_CORRECTION_OPTIONS: readonly KindCorrectionKind[] = [
  "H5_WEB",
  "PC_WEB",
  "WECHAT_MINIPROGRAM",
  "DOUYIN_MINIPROGRAM",
  "FLUTTER_APP",
  "IOS_APP",
  "ANDROID_APP",
  "HARMONYOS_APP",
  "DESKTOP_APP",
  "API_SERVICE",
  "STATIC_WEB",
];

/** Placeholder for the closed update dialog; it never mounts its content. */
const EMPTY_UPDATE_DIALOG_APP: AppUpdateDialogApp = { id: "", name: "" };

/** Placeholder for the closed release drawer; it never loads anything. */
const EMPTY_RELEASES_DRAWER_APP: AppUpdateReleaseDrawerApp = { id: "", name: "" };

/** Localized label of a stored kind; an unrecognized or legacy value prints as-is. */
function kindCorrectionLabel(
  messages: ApplicationCatalogMessages,
  kind: string | undefined,
): string {
  if (kind && (KIND_CORRECTION_OPTIONS as readonly string[]).includes(kind)) {
    return messages.kindCorrection.options[kind as KindCorrectionKind];
  }
  return kind ?? "-";
}

/**
 * Resolve the App Center view from its route.
 *
 * The App Center module owns one route per view so the admin shell sidebar is
 * the only left navigation; the index route redirects to
 * `/admin/applications/deploy`. Unknown subpaths fall back to the deployment
 * applications view. The IAM view is retired: an installation is one-to-one with
 * a deployment application, so it is reviewed through that application.
 */
export function resolveApplicationCatalogView(pathname: string): ApplicationCatalogView {
  if (/\/categories\/?$/u.test(pathname)) {
    return "categories";
  }
  if (/\/app-store\/?$/u.test(pathname)) {
    return "app-store";
  }
  return "deploy";
}

function createInitialGroupStates(): Record<ApplicationGroupId, ApplicationGroupState> {
  return {
    "app-store": { items: [], status: "loading" },
    deploy: { items: [], status: "loading" },
    iam: { items: [], status: "loading" },
  };
}

/**
 * Unified application management page.
 *
 * One entity (tenant or organization) owns applications in two independent
 * platforms. The page keeps them in separate groups so each platform's own
 * identifier, environment, and lifecycle vocabulary stays intact, while the
 * layout gives operators one place to see every deployment and store listing
 * the entity owns. The IAM view is retired: its installations are one-to-one
 * with deployment applications.
 */
export function ApplicationManagementPage({
  activeView: controlledView,
  appUpdateService,
  backTo,
  categoryService,
  correctKind,
  downloadProfileService,
  integrations,
  issueToken,
  listingService,
  loaders,
  loadOrganizations,
  organizationId,
  organizations,
  permissionScope,
  resolveContext,
  showViewNav = true,
  sourceService,
  tenantId,
}: {
  /** Controlled view used by the App Center routes (shell sidebar owns navigation). */
  activeView?: ApplicationCatalogView;
  /**
   * Test/extension seam for the deploy view's update & distribution workbench.
   *
   * Production omits it and the page reads the generated Deploy client through
   * the service, which is what keeps an inline host render from re-creating a
   * client on every pass.
   */
  appUpdateService?: AppUpdateService;
  backTo: string;
  /** Test/extension seam: override the App Store category transport. */
  categoryService?: AppStoreCategoryService;
  /** Test/extension seam: override the draft app-kind correction transport. */
  correctKind?: (appId: string, kind: DeployAppKind) => Promise<void>;
  /** Test/extension seam: override the App Store download-profile transport. */
  downloadProfileService?: AppDownloadProfileService;
  /** Test/extension seam: override the application integration transport. */
  integrations?: ApplicationIntegrationService;
  /** Test/extension seam: override access-token issuance. */
  issueToken?: ApplicationAccessTokenIssuer;
  /** Test/extension seam: override the App Store listing transport. */
  listingService?: AppStoreListingService;
  /** Test/extension seam: override one or more group loaders. */
  loaders?: Partial<Record<ApplicationGroupId, ApplicationGroupDefinition["loader"]>>;
  organizationId?: string;
  /**
   * Test/host seam: the granted permission codes.
   *
   * Production callers omit it and the live portal session scope is read. A
   * value here also decides whether the deploy rows expose the "Source & remix"
   * entry (`deploy.apps.read`) and whether its write controls render.
   */
  permissionScope?: readonly string[];
  /** Test/extension seam: override context resolution. */
  resolveContext?: (input: { organizationId?: string; tenantId?: string }) => Promise<ApplicationCatalogContext>;
  /**
   * Render the in-page view switcher.
   *
   * `false` for the App Center module, whose views are shell-sidebar routes;
   * tenant/organization drill-down pages keep the switcher because their paths
   * carry dynamic ownership ids the shell menu cannot express.
   */
  showViewNav?: boolean;
  /** Test/extension seam: override the Deploy source/remix transport. */
  sourceService?: DeployAppSourceService;
  tenantId?: string;
  /**
   * Organization directory for the deploy ownership filter.
   *
   * The host may pass an already-loaded list; when omitted the page asks IAM for
   * it lazily and falls back to a validated numeric organization id input.
   */
  organizations?: readonly DeployOrganizationOption[];
  /** Test/extension seam: override the organization directory transport. */
  loadOrganizations?: () => Promise<readonly DeployOrganizationOption[]>;
}) {
  const messages = useApplicationCatalogMessages();
  const navigate = useNavigate();
  const location = useLocation();
  // Extension seams are held in refs so an inline object in a host render does
  // not restart the load on every render.
  const loadersRef = useRef(loaders);
  loadersRef.current = loaders;
  const resolveContextRef = useRef(resolveContext);
  resolveContextRef.current = resolveContext;
  const issueTokenRef = useRef(issueToken);
  issueTokenRef.current = issueToken;
  const integrationsRef = useRef(integrations);
  integrationsRef.current = integrations;
  const listingServiceRef = useRef(listingService);
  listingServiceRef.current = listingService;
  const sourceServiceRef = useRef(sourceService);
  sourceServiceRef.current = sourceService;
  const organizationsRef = useRef(organizations);
  organizationsRef.current = organizations;
  const loadOrganizationsRef = useRef(loadOrganizations);
  loadOrganizationsRef.current = loadOrganizations;
  const [searchParams, setSearchParams] = useSearchParams();
  const [context, setContext] = useState<ApplicationCatalogContext>();
  const [groupStates, setGroupStates] = useState(createInitialGroupStates);
  const [internalView, setInternalView] = useState<ApplicationCatalogView>("iam");
  const activeView = controlledView ?? internalView;
  const [query, setQuery] = useState("");
  // The deploy list is an offset-paginated server table: the page window and
  // the search term are query inputs, never a slice of a downloaded array.
  const [deployPage, setDeployPage] = useState(1);
  const [deployPageSize, setDeployPageSize] = useState<number>(DEFAULT_DEPLOY_APP_PAGE_SIZE);
  const deploySearch = query.trim();
  // The App Store catalogue is cursor-paginated on the server. The footer walks
  // the pages with a stack of visited cursors — one entry per page, the first
  // entry being the un-cursored first page — so Previous/Next are real server
  // page moves rather than a growing list of appended rows.
  const [appStoreCursorStack, setAppStoreCursorStack] = useState<readonly (string | undefined)[]>([undefined]);
  const [appStorePageSize, setAppStorePageSize] = useState<number>(APP_STORE_PAGE_SIZE);
  const [appStoreSelectedRowIds, setAppStoreSelectedRowIds] = useState<readonly string[]>([]);
  // Per-row App Store commands opened from the page header. Detail and
  // visibility reuse the listing drawers the store panels already ship; the
  // lifecycle dialog is the status (delist / reinstate) command.
  const [listingDetailTarget, setListingDetailTarget] = useState<ApplicationRecord>();
  const [listingVisibilityTarget, setListingVisibilityTarget] = useState<ApplicationRecord>();
  const [listingStatusTarget, setListingStatusTarget] = useState<{
    action: "DELIST" | "REINSTATE";
    application: ApplicationRecord;
  }>();
  /**
   * The rows a batch delist run will act on.
   *
   * Held as the exact rows the operator checked (minus the ones already
   * delisted) so the confirmation names its subjects and a page change cannot
   * silently retarget it.
   */
  const [batchDelistTargets, setBatchDelistTargets] = useState<{
    listings: readonly ApplicationRecord[];
    skipped: number;
  }>();
  const [listingNotice, setListingNotice] = useState<
    { text: string; tone: "danger" | "success" }
  >();
  const [reloadToken, setReloadToken] = useState(0);
  const [tokenTarget, setTokenTarget] = useState<ApplicationRecord>();
  const [tokenState, setTokenState] = useState<
    | { status: "loading" }
    | { error: unknown; status: "error" }
    | { status: "ready"; value: ApplicationAccessToken }
  >({ status: "loading" });
  const [tokenRevealed, setTokenRevealed] = useState(false);
  const [tokenCopied, setTokenCopied] = useState(false);
  const [integrationTarget, setIntegrationTarget] = useState<{
    application: ApplicationRecord;
    kind: ApplicationIntegrationKind;
  }>();
  const [sourceTarget, setSourceTarget] = useState<ApplicationRecord>();
  // The deploy row whose update & distribution dialog is open. It is a
  // per-application command, never a page-level view switch.
  const [updateTarget, setUpdateTarget] = useState<ApplicationRecord>();
  // The deploy row whose release ledger drawer is open. It is the same
  // per-application command family as the update dialog, not a page view.
  const [releasesTarget, setReleasesTarget] = useState<ApplicationRecord>();
  // The App Store row whose storefront download settings are open. Scan targets
  // belong to the catalog application, so the command is offered on App Store
  // rows only.
  const [downloadSettingsTarget, setDownloadSettingsTarget] = useState<ApplicationRecord>();
  // The deploy row whose environment-scoped IAM SSO switch/origin is open.
  const [ssoSettingsTarget, setSsoSettingsTarget] = useState<ApplicationRecord>();
  // Draft endpoint-kind correction: the target row, the chosen kind, its
  // in-flight state, and the last failure. The deploy API guards the change, so
  // a conflict carries a specific explanation instead of a generic error.
  const [kindTarget, setKindTarget] = useState<ApplicationRecord>();
  const [kindDraft, setKindDraft] = useState<KindCorrectionKind>("H5_WEB");
  const [kindBusy, setKindBusy] = useState(false);
  const [kindError, setKindError] = useState<unknown>();
  const [kindNotice, setKindNotice] = useState<string | null>(null);
  const [organizationLookup, setOrganizationLookup] = useState<DeployOrganizationLookup>({
    options: [],
    status: "idle",
  });
  const [organizationDraft, setOrganizationDraft] = useState("");
  const [organizationDraftError, setOrganizationDraftError] = useState(false);
  // Both gates fall back to the live portal session scope when no seam is given.
  const canReadSource = permissionScope
    ? isApplicationCenterActionAllowed("sourceRead", permissionScope)
    : isApplicationCenterActionAllowed("sourceRead");
  const canWriteSource = permissionScope
    ? isApplicationCenterActionAllowed("sourceWrite", permissionScope)
    : isApplicationCenterActionAllowed("sourceWrite");
  const canProvisionIdentity = permissionScope
    ? isApplicationCenterActionAllowed("identityProvision", permissionScope)
    : isApplicationCenterActionAllowed("identityProvision");
  const canCorrectKind = permissionScope
    ? isApplicationCenterActionAllowed("kindCorrect", permissionScope)
    : isApplicationCenterActionAllowed("kindCorrect");
  // App Store listing lifecycle commands share the listing-visibility module
  // gate; the App Store backend still verifies the operator's own grant.
  const canManageListing = permissionScope
    ? isApplicationCenterActionAllowed("listingVisibility", permissionScope)
    : isApplicationCenterActionAllowed("listingVisibility");
  const [identityNotice, setIdentityNotice] = useState<
    { tone: "danger" | "success"; text: string } | null
  >(null);
  const [identityBusyId, setIdentityBusyId] = useState<string | null>(null);
  const [identityBulkBusy, setIdentityBulkBusy] = useState(false);
  const appUpdateServiceRef = useRef(appUpdateService);
  appUpdateServiceRef.current = appUpdateService;

  const activeGroup = activeView === "categories"
    ? undefined
    : (APPLICATION_GROUPS.find((group) => group.id === activeView) ?? APPLICATION_GROUPS[0]);
  const activeState = activeGroup ? groupStates[activeGroup.id] : undefined;
  const deployApplications = groupStates.deploy.items;
  const identityRepairCandidates = deployApplications.filter(
    (application) => application.identityStatus !== undefined && application.identityStatus !== "active",
  );

  // The deploy filter lives in the URL so a filtered list survives a refresh or
  // a shared link. An organization drill-down already fixes the scope, so its
  // ownership choice is coerced to "all" and the selector stays hidden.
  const parsedDeployFilter = useMemo(
    () => parseDeployAppListFilter(searchParams),
    [searchParams],
  );
  const deployFilter = useMemo<DeployAppListFilter>(() => (
    context?.organizationId
      ? { category: parsedDeployFilter.category, ownership: "all" }
      : parsedDeployFilter
  ), [context?.organizationId, parsedDeployFilter]);
  const deployFilterKey = [
    deployFilter.category,
    deployFilter.ownership,
    deployFilter.organizationId ?? "",
  ].join("|");
  const deployFilterRef = useRef(deployFilter);
  deployFilterRef.current = deployFilter;
  const deployFiltersActive = activeGroup?.id === "deploy"
    && hasActiveDeployAppListFilter(deployFilter);

  useEffect(() => {
    let cancelled = false;
    setContext(undefined);
    // Deploy and the App Store catalogue are re-queried by their own effects
    // (their filters, keyword, and page window are server-side); reset only the
    // groups that the context owns.
    setGroupStates((current) => ({
      ...current,
      "app-store": { items: [], status: "loading" },
      iam: { items: [], status: "loading" },
    }));
    const resolve = resolveContextRef.current ?? resolveApplicationCatalogContext;
    void resolve({ organizationId, tenantId }).then(async (resolved) => {
      if (cancelled) {
        return;
      }
      setContext(resolved);
      await Promise.all(APPLICATION_GROUPS.filter((group) => group.id === "iam").map(async (group) => {
        try {
          const loader = loadersRef.current?.[group.id] ?? group.loader;
          const items = await loader(resolved);
          if (!cancelled) {
            setGroupStates((current) => ({
              ...current,
              [group.id]: { items, status: "ready" },
            }));
          }
        } catch (error) {
          if (!cancelled) {
            setGroupStates((current) => ({
              ...current,
              [group.id]: { error, items: [], status: "error" },
            }));
          }
        }
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [organizationId, reloadToken, tenantId]);

  // Deploy list: one server page per (context, filter, search, window, refresh)
  // change. The hook keeps the previous rows while the next page is loading, so
  // the table never flashes empty between pages.
  useEffect(() => {
    if (!context) {
      return;
    }
    let cancelled = false;
    setGroupStates((current) => ({
      ...current,
      deploy: { ...current.deploy, status: "loading" },
    }));
    void (async () => {
      try {
        const loader = loadersRef.current?.deploy ?? loadDeployApplicationPage;
        const listQuery: ApplicationCatalogQuery = {
          deploy: deployFilterRef.current,
          page: deployPage,
          pageSize: deployPageSize,
          ...(deploySearch ? { keyword: deploySearch } : {}),
        };
        const result = await loader(context, listQuery);
        if (!cancelled) {
          setGroupStates((current) => ({
            ...current,
            deploy: { ...normalizeCatalogLoaderResult(result), status: "ready" },
          }));
        }
      } catch (error) {
        if (!cancelled) {
          setGroupStates((current) => ({
            ...current,
            deploy: { error, items: [], status: "error" },
          }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [context, deployFilterKey, deployPage, deployPageSize, deploySearch, reloadToken]);

  // App Store catalogue: one server page per (context, keyword, page cursor,
  // page size, refresh) change. The keyword and the cursor are backend facets,
  // and each answer replaces the window — the table never pretends a loaded
  // range is the whole catalogue, and the footer names the page it is on.
  const appStoreCursor = appStoreCursorStack[appStoreCursorStack.length - 1];
  useEffect(() => {
    if (!context) {
      return;
    }
    let cancelled = false;
    setGroupStates((current) => ({
      ...current,
      "app-store": { ...current["app-store"], status: "loading" },
    }));
    void (async () => {
      try {
        const loader = loadersRef.current?.["app-store"] ?? loadAppStoreApplicationPage;
        const result = await loader(context, {
          pageSize: appStorePageSize,
          ...(query.trim() ? { keyword: query.trim() } : {}),
          ...(appStoreCursor ? { cursor: appStoreCursor } : {}),
        });
        if (cancelled) {
          return;
        }
        const page = normalizeCatalogLoaderResult(result);
        setGroupStates((current) => ({
          ...current,
          "app-store": {
            items: page.items,
            status: "ready",
            ...(page.pageInfo ? { pageInfo: page.pageInfo } : {}),
          },
        }));
      } catch (error) {
        if (!cancelled) {
          setGroupStates((current) => ({
            ...current,
            "app-store": { error, items: [], status: "error" },
          }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [appStoreCursor, appStorePageSize, context, query, reloadToken]);

  // Keep the organization directory lookup lazy: it is only needed once the
  // operator picks the organization ownership filter. `status` is deliberately
  // not a dependency: the effect sets it, and depending on it would let React's
  // cleanup cancel the in-flight lookup it just started.
  useEffect(() => {
    if (activeGroup?.id !== "deploy" || deployFilter.ownership !== "ORGANIZATION") {
      return;
    }
    if (organizationsRef.current) {
      setOrganizationLookup({ options: organizationsRef.current, status: "ready" });
      return;
    }
    if (organizationLookup.status !== "idle") {
      return;
    }
    let cancelled = false;
    setOrganizationLookup({ options: [], status: "loading" });
    const load = loadOrganizationsRef.current ?? loadDeployOrganizationOptions;
    void load()
      .then((options) => {
        if (!cancelled) {
          setOrganizationLookup({ options, status: "ready" });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOrganizationLookup({ options: [], status: "failed" });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see comment above.
  }, [activeGroup?.id, deployFilter.ownership]);

  // Reflect URL changes (back/forward, shared link) back into the draft input.
  useEffect(() => {
    setOrganizationDraft(deployFilter.organizationId ?? "");
    setOrganizationDraftError(false);
  }, [deployFilter.organizationId, deployFilter.ownership]);

  const updateDeployFilter = (patch: Partial<DeployAppListFilter>) => {
    const next: DeployAppListFilter = { ...deployFilter, ...patch };
    // A narrower (or different) filter changes the result set, so the previous
    // page number no longer names the same window.
    setDeployPage(1);
    setSearchParams(
      (current) => writeDeployAppListFilter(current, next),
      { replace: true },
    );
  };

  const handleCategoryChange = (category: DeployAppCategoryId) => {
    updateDeployFilter({ category });
  };

  const handleOwnershipChange = (ownership: DeployOwnershipFilterId) => {
    setOrganizationDraftError(false);
    updateDeployFilter({
      ownership,
      ...(ownership === "ORGANIZATION" ? {} : { organizationId: undefined }),
    });
  };

  const commitOrganizationDraft = () => {
    const normalized = normalizeDeployOrganizationId(organizationDraft);
    if (!normalized) {
      if (organizationDraft.trim()) {
        setOrganizationDraftError(true);
        return;
      }
      setOrganizationDraftError(false);
      updateDeployFilter({ organizationId: undefined });
      return;
    }
    setOrganizationDraftError(false);
    setOrganizationDraft(normalized);
    if (normalized !== deployFilter.organizationId) {
      updateDeployFilter({ organizationId: normalized });
    }
  };

  const handleOrganizationSelect = (value: string) => {
    setOrganizationDraftError(false);
    setOrganizationDraft(value);
    updateDeployFilter({
      organizationId: isValidDeployOrganizationId(value) ? value : undefined,
    });
  };

  const clearDeployFilters = () => {
    setOrganizationDraft("");
    setOrganizationDraftError(false);
    setDeployPage(1);
    setSearchParams(
      (current) => writeDeployAppListFilter(current, DEFAULT_DEPLOY_APP_LIST_FILTER),
      { replace: true },
    );
  };

  const handleSearchChange = (value: string) => {
    setQuery(value);
    // The search is a server facet for both the deploy list and the App Store
    // catalogue, so each re-queries from its first page/window instead of
    // trimming the rows already on screen.
    setDeployPage(1);
    setAppStoreCursorStack([undefined]);
    setAppStoreSelectedRowIds([]);
  };

  /**
   * Page-size change restarts the cursor walk.
   *
   * Cursor pages are relative to the page size they were minted with, so a
   * resized page cannot reuse the visited cursors: the stack collapses back to
   * the first page and the footer re-renders the new window.
   */
  const handleAppStorePageSizeChange = (nextPageSize: number) => {
    if (!Number.isFinite(nextPageSize) || nextPageSize < 1 || nextPageSize === appStorePageSize) {
      return;
    }
    setAppStorePageSize(Math.floor(nextPageSize));
    setAppStoreCursorStack([undefined]);
    setAppStoreSelectedRowIds([]);
  };

  const handleAppStorePreviousPage = () => {
    if (appStoreCursorStack.length <= 1) {
      return;
    }
    setAppStoreCursorStack((current) => current.slice(0, -1));
    setAppStoreSelectedRowIds([]);
  };

  const handleAppStoreNextPage = () => {
    const nextCursor = activeState?.pageInfo?.nextCursor;
    if (!nextCursor || !activeState?.pageInfo?.hasMore) {
      return;
    }
    setAppStoreCursorStack((current) => [...current, nextCursor]);
    setAppStoreSelectedRowIds([]);
  };

  const handleDeployPageChange = (nextPage: number) => {
    setDeployPage(Math.max(1, nextPage));
  };

  const handleDeployPageSizeChange = (nextPageSize: number) => {
    setDeployPageSize(Math.max(1, nextPageSize));
    setDeployPage(1);
  };

  const loadAccessToken = async (application: ApplicationRecord) => {
    if (!context) {
      return;
    }
    setTokenRevealed(false);
    setTokenCopied(false);
    setTokenState({ status: "loading" });
    try {
      const value = await (issueTokenRef.current ?? issueApplicationAccessToken)(context, application);
      setTokenState({ status: "ready", value });
    } catch (error) {
      setTokenState({ error, status: "error" });
    }
  };

  // Draft endpoint-kind correction. The deploy API is the authority: it accepts
  // the field only for a DRAFT application without platform targets or releases
  // and re-provisions the IAM installation type; the page only opens the dialog
  // for a draft row, and a 409 is shown as the precise refusal.
  const openKindCorrection = (application: ApplicationRecord) => {
    if (!canCorrectKind) {
      return;
    }
    setKindTarget(application);
    const current = application.kind as DeployAppKind | undefined;
    setKindDraft(
      current && (KIND_CORRECTION_OPTIONS as readonly string[]).includes(current)
        ? (current as KindCorrectionKind)
        : "H5_WEB",
    );
    setKindError(undefined);
  };

  const submitKindCorrection = async () => {
    if (!kindTarget || kindBusy) {
      return;
    }
    setKindBusy(true);
    setKindError(undefined);
    try {
      await (correctKind ?? correctDeployApplicationKind)(kindTarget.id, kindDraft);
      setKindNotice(template(messages.kindCorrection.success, {
        kind: messages.kindCorrection.options[kindDraft],
      }));
      setKindTarget(undefined);
      setReloadToken((token) => token + 1);
    } catch (error) {
      setKindError(error);
    } finally {
      setKindBusy(false);
    }
  };

  const retryIdentity = async (application: ApplicationRecord) => {
    if (!canProvisionIdentity || identityBusyId !== null) {
      return;
    }    setIdentityBusyId(application.id);
    setIdentityNotice(null);
    try {
      const result = await createApplicationIdentityService().provision(application.id);
      setIdentityNotice({
        text: result.deployApplicationId
          ? messages.identity.successWithId
            .replace("{status}", result.status)
            .replace("{id}", result.deployApplicationId)
          : messages.identity.success.replace("{status}", result.status),
        tone: "success",
      });
      setReloadToken((token) => token + 1);
    } catch {
      setIdentityNotice({ text: messages.identity.failed, tone: "danger" });
    } finally {
      setIdentityBusyId(null);
    }
  };

  const retryAllIdentities = async () => {
    if (!canProvisionIdentity || identityBulkBusy || identityBusyId !== null) {
      return;
    }
    const candidates = identityRepairCandidates;
    if (candidates.length === 0) {
      return;
    }
    setIdentityBulkBusy(true);
    setIdentityNotice(null);
    const service = createApplicationIdentityService();
    let repaired = 0;
    try {
      for (const application of candidates) {
        await service.provision(application.id);
        repaired += 1;
      }
      setIdentityNotice({
        text: messages.identity.retryAllSuccess.replace("{count}", String(repaired)),
        tone: "success",
      });
      setReloadToken((token) => token + 1);
    } catch {
      setIdentityNotice({
        text: messages.identity.retryAllFailed,
        tone: "danger",
      });
      if (repaired > 0) {
        setReloadToken((token) => token + 1);
      }
    } finally {
      setIdentityBulkBusy(false);
    }
  };

  const openAccessToken = (application: ApplicationRecord) => {
    setTokenTarget(application);
    void loadAccessToken(application);
  };

  const copyAccessToken = () => {
    if (tokenState.status !== "ready") {
      return;
    }
    const value = tokenState.value.accessToken;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value)
        .then(() => {
          setTokenCopied(true);
          window.setTimeout(() => setTokenCopied(false), 2000);
        })
        .catch(() => undefined);
    }
  };

  // Both paginated groups search on the server: the returned window is already
  // the matching set, and re-filtering it locally would hide rows the backend
  // matched on a field the local predicate does not evaluate — and would
  // disagree with the server total/cursor the footer prints.
  const filteredItems = useMemo(() => {
    const items = activeState?.items ?? [];
    if (activeGroup?.id === "deploy" || activeGroup?.id === "app-store") {
      return items;
    }
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) {
      return items;
    }
    return items.filter((item) =>
      [item.name, item.reference, item.domain, item.kind, item.status]
        .some((value) => value?.toLowerCase().includes(normalizedQuery)));
  }, [activeGroup?.id, activeState?.items, query]);

  const [integrationSummaries, setIntegrationSummaries] = useState<
    ReadonlyMap<string, ApplicationIntegrationSummary>
  >(new Map());
  // Bindings live in `deploy_application_resource_link`, not in the app metadata,
  // so the list-row chips are resolved with one bounded fan-out per visible
  // page. Beyond the cap the chips stay absent rather than turning a large
  // tenant list into hundreds of requests.
  useEffect(() => {
    const items = activeState?.items ?? [];
    if (items.length === 0) {
      setIntegrationSummaries(new Map());
      return;
    }
    const service = integrationsRef.current ?? getApplicationIntegrationService();
    const loadBindings = service.loadBindings;
    const linkedToDeploy = new Map<string, ApplicationRecord>();
    const rowToDeploy = new Map<string, string>();
    for (const item of items) {
      const deployApplication = resolveDeployApplicationForRecord(item, deployApplications);
      if (!deployApplication) {
        continue;
      }
      linkedToDeploy.set(deployApplication.id, deployApplication);
      rowToDeploy.set(rowKey(item), deployApplication.id);
    }
    if (!loadBindings) {
      // Test doubles without the authority transport keep the legacy document
      // summary; the drawer still explains the migration state.
      const fallback = new Map<string, ApplicationIntegrationSummary>();
      for (const item of items) {
        const deployApplication = resolveDeployApplicationForRecord(item, deployApplications);
        if (!deployApplication) {
          continue;
        }
        const summary = summarizeApplicationIntegration(
          deployApplication.metadata,
          deployApplication.id,
          item.groupId !== "deploy",
          deployApplication.kind,
        );
        if (summary) {
          fallback.set(rowKey(item), summary);
        }
      }
      setIntegrationSummaries(fallback);
      return;
    }
    let cancelled = false;
    const targets = [...linkedToDeploy.values()].slice(0, INTEGRATION_SUMMARY_LIMIT);
    void (async () => {
      const byDeployApp = new Map<string, ApplicationIntegrationSummary>();
      for (let index = 0; index < targets.length; index += INTEGRATION_SUMMARY_CONCURRENCY) {
        const batch = targets.slice(index, index + INTEGRATION_SUMMARY_CONCURRENCY);
        await Promise.all(batch.map(async (deployApplication) => {
          try {
            const bindings = await loadBindings(deployApplication.id, deployApplication.metadata);
            const summary = summarizeApplicationIntegrationBindings(
              bindings,
              deployApplication.id,
              false,
              deployApplication.kind,
            );
            if (summary) {
              byDeployApp.set(deployApplication.id, summary);
            }
          } catch {
            // A failed summary must not break the application list.
          }
        }));
      }
      if (cancelled) {
        return;
      }
      const byRow = new Map<string, ApplicationIntegrationSummary>();
      for (const [row, deployAppId] of rowToDeploy) {
        const summary = byDeployApp.get(deployAppId);
        if (summary) {
          byRow.set(row, { ...summary, linked: !row.startsWith("deploy:") });
        }
      }
      setIntegrationSummaries(byRow);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeState?.items, deployApplications]);

  const openIntegration = (application: ApplicationRecord, kind: ApplicationIntegrationKind) => {
    setIntegrationTarget({ application, kind });
  };

  /**
   * Detail-page route for one list row, or `undefined` when the row has none.
   *
   * The detail page is an application-centric surface of the Deploy domain: it
   * reads the deploy application (uuid-keyed), its delivery history, and its
   * metered usage. An IAM installation or an App Store library entry is not a
   * deploy application, so it has no deployment detail page to open — the
   * command is not offered rather than opening a page that cannot answer.
   */
  const detailRouteFor = (application: ApplicationRecord): (() => void) | undefined => {
    if (application.groupId !== "deploy") {
      return undefined;
    }
    const appId = application.id;
    return () => navigate(`/admin/applications/deploy/${encodeURIComponent(appId)}`);
  };

  /**
   * Deployment history route for one deploy row.
   *
   * The ledger is a page of its own (`/admin/applications/deploy/:appId/history`)
   * because it is longer-lived than a drawer: an operator can filter it, expand
   * a record, refresh, and share the URL. Only a Deploy row has a ledger; an IAM
   * installation or an App Store library entry is not a deployment application.
   */
  const historyRouteFor = (application: ApplicationRecord): (() => void) | undefined => {
    if (application.groupId !== "deploy") {
      return undefined;
    }
    const appId = application.id;
    return () => navigate(
      `/admin/applications/deploy/${encodeURIComponent(appId)}/history`,
      { state: { from: `${location.pathname}${location.search}` } },
    );
  };

  /**
   * Per-application configuration route for one deploy row.
   *
   * The path carries the IAM deploy-application anchor (`deployApplicationId`,
   * the value credential entry resolves and the login policy is keyed by);
   * the Deployments application id rides along as the `app` query parameter
   * because the download catalog links by that id. The list action lands on
   * the runtime section so operators can reach the application's feature
   * switches (including membership commerce) without hunting through sections.
   * A row without the anchor has no IAM configuration to open, so the command
   * is not offered.
   */
  const configurationRouteFor = (application: ApplicationRecord): (() => void) | undefined => {
    if (application.groupId !== "deploy" || !application.deployApplicationId) {
      return undefined;
    }
    const anchor = application.deployApplicationId;
    const deployAppId = application.id;
    return () => navigate(
      `/admin/applications/${encodeURIComponent(anchor)}/configuration/runtime?app=${encodeURIComponent(deployAppId)}`,
    );
  };

  /**
   * Direct entry to the login-verification section of the same per-application
   * configuration page. The generic configuration action lands on runtime
   * settings, which makes the personal/enterprise login policy easy to miss
   * from the deployment application list.
   */
  const loginVerificationRouteFor = (application: ApplicationRecord): (() => void) | undefined => {
    if (application.groupId !== "deploy" || !application.deployApplicationId) {
      return undefined;
    }
    const anchor = application.deployApplicationId;
    const deployAppId = application.id;
    return () => navigate(
      `/admin/applications/${encodeURIComponent(anchor)}/configuration/login-verification?app=${encodeURIComponent(deployAppId)}`,
    );
  };

  const handleIntegrationSaved = (result: ApplicationIntegrationSaveResult) => {
    const updatedMetadata = new Map<string, Record<string, unknown>>([
      [result.deployAppId, result.metadata],
      ...(result.previousDeployApp
        ? [[result.previousDeployApp.deployAppId, result.previousDeployApp.metadata] as const]
        : []),
    ]);
    setGroupStates((current) => ({
      ...current,
      deploy: {
        ...current.deploy,
        items: current.deploy.items.map((application) => {
          const metadata = updatedMetadata.get(application.id);
          if (!metadata) {
            return application;
          }
          return {
            ...application,
            metadata,
            ...(application.id === result.deployAppId && result.updatedAt !== undefined
              ? { updatedAt: result.updatedAt }
              : {}),
          };
        }),
      },
    }));
  };

  const columns = useMemo<DataTableColumn<ApplicationRecord>[]>(() => {
    const identity: DataTableColumn<ApplicationRecord> = {
      cell: (item) => {
        const summary = integrationSummaries.get(rowKey(item));
        return (
          <div className="flex min-w-0 items-center gap-2.5">
            {item.groupId === "app-store" ? (
              <StoreListingIcon
                iconMediaResourceId={item.iconMediaResourceId}
                name={item.name}
              />
            ) : null}
            <div className="min-w-0">
              <div className="truncate font-medium text-[var(--sdk-color-text-primary)]">{item.name}</div>
              {item.reference ? (
                <div className="truncate text-xs text-[var(--sdk-color-text-muted)]">{item.reference}</div>
              ) : null}
              {summary ? <IntegrationSummaryChips messages={messages} summary={summary} /> : null}
            </div>
          </div>
        );
      },
      header: messages.columns.application,
      id: "application",
    };
    // The snowflake id (`deploy_app.id`, the IAM installation anchor) is the
    // value operators quote to support and paste into commands. It must be
    // printed exactly as the wire carried it: a decimal string, never through
    // `Number`, because a snowflake is past 2^53 and rounding it would name a
    // neighbouring application.
    const applicationId: DataTableColumn<ApplicationRecord> = {
      cell: (item) => item.deployApplicationId ? (
        <span
          className="block select-all truncate font-mono text-xs tabular-nums text-[var(--sdk-color-text-secondary)]"
          title={item.deployApplicationId}
        >
          {item.deployApplicationId}
        </span>
      ) : "-",
      header: messages.columns.applicationId,
      id: "applicationId",
    };
    const kind: DataTableColumn<ApplicationRecord> = {
      cell: (item) => item.kind || "-",
      header: messages.columns.type,
      id: "type",
    };
    const environment: DataTableColumn<ApplicationRecord> = {
      cell: (item) => item.environment || "-",
      header: messages.columns.environment,
      id: "environment",
    };
    const status: DataTableColumn<ApplicationRecord> = {
      cell: (item) => (
        <div className="flex flex-col gap-1">
          {item.status ? (
            <StatusBadge
              label={statusLabel(messages, item.status)}
              showIcon
              status={normalizeStatus(item.status)}
              variant={statusVariant(item.status)}
            />
          ) : (
            <span>-</span>
          )}
          {item.groupId === "deploy" && item.identityStatus && item.identityStatus !== "active" ? (
            <span className="text-[11px] text-[var(--sdk-color-text-muted)]">
              {messages.identity.notReady}
            </span>
          ) : null}
        </div>
      ),
      header: messages.columns.status,
      id: "status",
    };
    const updatedAt: DataTableColumn<ApplicationRecord> = {
      cell: (item) => item.updatedAt ? formatDateTime(item.updatedAt) : "-",
      header: messages.columns.updatedAt,
      id: "updatedAt",
    };

    if (!activeGroup || activeGroup.id === "iam") {
      return [
        identity,
        kind,
        environment,
        status,
        { cell: (item) => item.domain || "-", header: messages.columns.domain, id: "domain" },
        updatedAt,
      ];
    }
    if (activeGroup.id === "deploy") {
      return [
        identity,
        applicationId,
        {
          cell: (item) => <DeployAppKindBadge kind={item.kind} messages={messages} />,
          header: messages.columns.type,
          id: "type",
        },
        environment,
        status,
        {
          cell: (item) => <DeployOwnershipBadge item={item} messages={messages} />,
          header: messages.columns.scope,
          id: "scope",
        },
        updatedAt,
      ];
    }
    return [
      identity,
      {
        cell: (item) => (
          item.categories && item.categories.length > 0 ? (
            <div className="flex flex-wrap gap-1" data-listing-categories>
              {item.categories.map((category) => (
                <Badge
                  key={category.categoryId}
                  title={category.categoryCode ?? category.categoryId}
                  variant={category.isPrimary ? "secondary" : "outline"}
                >
                  {category.displayName}
                </Badge>
              ))}
            </div>
          ) : (
            <span className="text-[var(--sdk-color-text-muted)]">-</span>
          )
        ),
        header: messages.columns.categories,
        id: "categories",
        width: "w-56",
      },
      { cell: (item) => item.kind || "-", header: messages.columns.platform, id: "platform" },
      status,
      { cell: (item) => item.version || "-", header: messages.columns.version, id: "version" },
      updatedAt,
    ];
  }, [activeGroup?.id, integrationSummaries, messages]);

  const scopeName = context?.organizationName ?? context?.tenantName;
  const subtitle = context
    ? template(
      context.organizationId ? messages.subtitleOrganizationTemplate : messages.subtitleTenantTemplate,
      { name: scopeName ?? context.organizationId ?? context.tenantId },
    )
    : "";
  const activeCopy = activeGroup ? messages.groups[activeGroup.messageKey] : undefined;
  const busy = APPLICATION_GROUPS.some((group) => groupStates[group.id].status === "loading");
  const deployQueryInvalid = activeGroup?.id === "deploy"
    && isDeployAppListQueryInvalid(activeState?.error);
  const listNarrowed = deployFiltersActive || query.trim().length > 0;
  const deployGroupActive = activeGroup?.id === "deploy";
  const appStoreGroupActive = activeGroup?.id === "app-store";
  const appStoreRows = activeState?.items ?? [];
  // The App Store list is a multi-row table: the selection drives one batch
  // command (delist), while the per-listing commands (detail, visibility, and
  // the delist/reinstate toggle) still need exactly one checked row.
  const selectedAppStoreRows = appStoreGroupActive
    ? appStoreRows.filter((item) => appStoreSelectedRowIds.includes(rowKey(item)))
    : [];
  const selectedListing = selectedAppStoreRows.length === 1 ? selectedAppStoreRows[0] : undefined;
  // A second delist of an already delisted listing is refused by the backend,
  // so the batch command acts on the delistable subset and reports the rest as
  // skipped instead of spending a round trip on each of them.
  const delistableListings = selectedAppStoreRows.filter(
    (item) => normalizeStatus(item.status ?? "") !== "delisted",
  );
  const skippedDelistedCount = selectedAppStoreRows.length - delistableListings.length;
  const selectedListingDelisted = selectedListing
    ? normalizeStatus(selectedListing.status ?? "") === "delisted"
    : false;
  const appStorePageInfo = groupStates["app-store"].pageInfo;
  const appStorePage = appStoreCursorStack.length;
  const appStoreTotalItems = appStorePageInfo?.totalItems;
  const appStoreSummaryText = appStoreTotalItems !== undefined
    ? template(messages.countTemplate, { count: String(appStoreTotalItems) })
    : template(messages.pagination.loadedTemplate, { count: String(appStoreRows.length) });

  // A selection belongs to the window that produced it; leaving the App Store
  // group (or narrowing its rows) must not leave commands armed for an unseen
  // row. The page/move handlers clear it as well.
  useEffect(() => {
    if (!appStoreGroupActive) {
      setAppStoreSelectedRowIds([]);
    }
  }, [appStoreGroupActive]);
  const updateDialogApp = useMemo<AppUpdateDialogApp | undefined>(() => {
    if (!updateTarget) {
      return undefined;
    }
    const kindKey = deployAppKindMessageKey(updateTarget.kind);
    return {
      id: updateTarget.id,
      name: updateTarget.name,
      ...(kindKey
        ? { kind: messages.deployFilters.kinds[kindKey] }
        : updateTarget.kind
          ? { kind: updateTarget.kind }
          : {}),
    };
  }, [messages, updateTarget]);
  const releasesDrawerApp = useMemo<AppUpdateReleaseDrawerApp | undefined>(
    () => (releasesTarget
      ? { id: releasesTarget.id, name: releasesTarget.name }
      : undefined),
    [releasesTarget],
  );
  const deployPagination = resolveDeployAppPagination({
    itemCount: groupStates.deploy.items.length,
    page: deployPage,
    pageInfo: groupStates.deploy.pageInfo,
    pageSize: deployPageSize,
  });
  // The list total is a server figure for the paginated Deploy group and the
  // size of the bounded collection for the others; both are printed by the
  // footer, never above the table.
  const listTotalCount = deployGroupActive
    ? deployPagination.totalItems
    : filteredItems.length;
  const listCountText = template(messages.countTemplate, { count: String(listTotalCount) });

  // A deleted row or a narrower result set can leave the current page past the
  // last one; follow the clamped page instead of showing an empty window.
  useEffect(() => {
    if (deployGroupActive && deployPagination.page !== deployPage) {
      setDeployPage(deployPagination.page);
    }
  }, [deployGroupActive, deployPage, deployPagination.page]);

  const handleOrganizationDraftChange = (value: string) => {
    setOrganizationDraft(value);
    if (organizationDraftError) {
      setOrganizationDraftError(false);
    }
  };

  /**
   * Batch selection readout for the App Store list.
   *
   * It rides in the command cluster rather than in a bar of its own so the page
   * keeps one header row: the checked count, the way to drop it, and the
   * commands that act on it stay together.
   */
  const selectionReadout = appStoreGroupActive && selectedAppStoreRows.length > 0 ? (
    <>
      <span
        className="rounded-full bg-[var(--sdk-color-surface-panel-muted)] px-2.5 py-1 text-xs font-medium tabular-nums text-[var(--sdk-color-text-primary)]"
        data-application-selection-count
      >
        {template(messages.listings.selectionCount, {
          count: String(selectedAppStoreRows.length),
        })}
      </span>
      <Button
        data-application-selection-clear
        onClick={() => setAppStoreSelectedRowIds([])}
        size="sm"
        type="button"
        variant="ghost"
      >
        {messages.listings.clearSelection}
      </Button>
    </>
  ) : null;

  /**
   * The list's command cluster.
   *
   * One node, so the App Center routes can render it in the same row as the
   * filters while the entity drill-downs keep it beside their own title.
   */
  const listCommandCluster = (
    <div
      className="flex shrink-0 flex-wrap items-center gap-2"
      data-application-center-header-actions
    >
      {selectionReadout}
      {appStoreGroupActive ? (
        <>
          <Button
            disabled={!selectedListing || busy}
            onClick={() => {
              if (!selectedListing) {
                return;
              }
              setListingNotice(undefined);
              setListingDetailTarget(selectedListing);
            }}
            title={selectedListing ? undefined : messages.listings.selectOneHint}
            type="button"
            variant="outline"
          >
            <FileSearch className="h-4 w-4" />
            {messages.listings.detailAction}
          </Button>
          {canManageListing ? (
            <>
              <Button
                disabled={!selectedListing || busy}
                onClick={() => {
                  if (!selectedListing) {
                    return;
                  }
                  setListingNotice(undefined);
                  setListingVisibilityTarget(selectedListing);
                }}
                title={selectedListing ? undefined : messages.listings.selectOneHint}
                type="button"
                variant="outline"
              >
                <Eye className="h-4 w-4" />
                {messages.listings.visibilityAction}
              </Button>
              <Button
                disabled={!selectedListing || busy}
                onClick={() => {
                  if (!selectedListing) {
                    return;
                  }
                  setListingNotice(undefined);
                  setListingStatusTarget({
                    action: selectedListingDelisted ? "REINSTATE" : "DELIST",
                    application: selectedListing,
                  });
                }}
                title={selectedListing ? undefined : messages.listings.selectOneHint}
                type="button"
                variant="outline"
              >
                {selectedListingDelisted
                  ? <RotateCcw className="h-4 w-4" />
                  : <Trash2 className="h-4 w-4" />}
                {selectedListingDelisted
                  ? messages.listings.reinstateAction
                  : messages.listings.delistAction}
              </Button>
              <Button
                data-application-batch-delist
                disabled={delistableListings.length === 0 || busy}
                onClick={() => {
                  if (delistableListings.length === 0) {
                    return;
                  }
                  setListingNotice(undefined);
                  setBatchDelistTargets({
                    listings: delistableListings,
                    skipped: skippedDelistedCount,
                  });
                }}
                title={delistableListings.length === 0
                  ? messages.listings.batchSelectHint
                  : undefined}
                type="button"
                variant="outline"
              >
                <Trash2 className="h-4 w-4" />
                {messages.listings.batchDelistAction}
              </Button>
            </>
          ) : null}
        </>
      ) : null}
      {canProvisionIdentity && identityRepairCandidates.length > 0 ? (
        <Button
          disabled={busy || identityBulkBusy || identityBusyId !== null}
          onClick={() => { void retryAllIdentities(); }}
          type="button"
          variant="outline"
        >
          <ShieldCheck className={`h-4 w-4 ${identityBulkBusy ? "animate-pulse" : ""}`} />
          {identityBulkBusy ? messages.identity.retryAllBusy : messages.identity.retryAll}
        </Button>
      ) : null}
      <Button disabled={busy} onClick={() => setReloadToken((token) => token + 1)} type="button" variant="outline">
        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
        {messages.refresh}
      </Button>
    </div>
  );

  /**
   * The active list's filter controls.
   *
   * One node, so the single-row App Center header and the drill-down header
   * render exactly the same query controls: the keyword facet every list has,
   * plus the deploy ownership filters when the deploy group is active.
   */
  const listFilterControls = (
    <>
      <label className="relative w-full min-w-0 sm:w-64">
        <span className="sr-only">{messages.searchPlaceholder}</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sdk-color-text-muted)]" />
        <Input
          aria-label={messages.searchPlaceholder}
          className="pl-9"
          onChange={(event) => handleSearchChange(event.target.value)}
          placeholder={messages.searchPlaceholder}
          value={query}
        />
      </label>
      {deployGroupActive ? (
        <DeployApplicationHeaderFilters
          filter={deployFilter}
          filtersActive={deployFiltersActive}
          lookup={organizationLookup}
          messages={messages}
          onClear={clearDeployFilters}
          onOrganizationCommit={commitOrganizationDraft}
          onOrganizationDraftChange={handleOrganizationDraftChange}
          onOrganizationSelect={handleOrganizationSelect}
          onOwnershipChange={handleOwnershipChange}
          organizationDraft={organizationDraft}
          organizationError={organizationDraftError}
          showOwnership={!context?.organizationId}
        />
      ) : null}
    </>
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {activeView === "categories" || !showViewNav ? null : (
      // One line: the title and its scope sit with the action cluster. The App
      // Center views are shell-sidebar routes, so they carry no back command;
      // only an entity drill-down (which keeps its own view switcher) does.
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button aria-label={messages.back} onClick={() => navigate(backTo)} size="sm" type="button" variant="ghost">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="shrink-0 text-xl font-semibold text-[var(--sdk-color-text-primary)]">{messages.title}</h1>
          {subtitle ? (
            <p className="min-w-0 truncate text-sm text-[var(--sdk-color-text-muted)]">{subtitle}</p>
          ) : null}
        </div>
        {listCommandCluster}
      </header>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        {showViewNav ? (
        <nav
          aria-label={messages.title}
          className="flex w-full shrink-0 flex-row gap-1 overflow-x-auto rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-2 lg:w-64 lg:flex-col lg:overflow-visible"
        >
          {APPLICATION_GROUPS.map((group) => {
            const copy = messages.groups[group.messageKey];
            const state = groupStates[group.id];
            const active = group.id === activeView;
            const Icon = group.icon;
            return (
              <button
                aria-current={active ? "page" : undefined}
                data-application-group={group.id}
                className={[
                  "flex min-w-0 items-center gap-3 rounded-[var(--sdk-radius-control)] px-3 py-2 text-left transition-colors",
                  active
                    ? "bg-[var(--sdk-color-brand-primary-soft)] text-[var(--sdk-color-brand-primary)]"
                    : "text-[var(--sdk-color-text-secondary)] hover:bg-[var(--sdk-color-surface-panel-muted)]",
                ].join(" ")}
                key={group.id}
                onClick={() => setInternalView(group.id)}
                type="button"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{copy.label}</span>
                <span className="shrink-0 rounded-full bg-[var(--sdk-color-surface-panel-muted)] px-2 py-0.5 text-xs tabular-nums text-[var(--sdk-color-text-muted)]">
                  {state.status === "loading"
                    ? "…"
                    : state.status === "error"
                      ? "!"
                      : state.pageInfo?.totalItems ?? state.items.length}
                </span>
              </button>
            );
          })}
          <div
            aria-hidden="true"
            className="my-1 hidden border-t border-[var(--sdk-color-border-default)] lg:block"
          />
          <button
            aria-current={activeView === "categories" ? "page" : undefined}
            data-application-group="categories"
            className={[
              "flex min-w-0 items-center gap-3 rounded-[var(--sdk-radius-control)] px-3 py-2 text-left transition-colors",
              activeView === "categories"
                ? "bg-[var(--sdk-color-brand-primary-soft)] text-[var(--sdk-color-brand-primary)]"
                : "text-[var(--sdk-color-text-secondary)] hover:bg-[var(--sdk-color-surface-panel-muted)]",
            ].join(" ")}
            onClick={() => setInternalView("categories")}
            type="button"
          >
            <FolderTree className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {messages.categories.navLabel}
            </span>
          </button>
        </nav>
        ) : null}

        {deployGroupActive ? (
          <DeployApplicationCategoryRail
            filter={deployFilter}
            messages={messages}
            onCategoryChange={handleCategoryChange}
          />
        ) : null}

        {activeView === "categories" ? (
          <AppStoreCategoryPanel
            key={reloadToken}
            messages={messages}
            service={categoryService}
          />
        ) : (
        <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          {/*
            One header row, never two.

            The App Center views are shell-sidebar routes: the sidebar already
            names the current view, so the page repeats no title, subtitle, or
            description — the row carries the query controls and the commands
            only. An entity drill-down keeps its title block because the shell
            cannot name a tenant or organization scope it does not own.
          */}
          {showViewNav ? (
            <AppCenterListHeader
              description={activeCopy?.description}
              title={activeCopy?.label}
              toolbar={listFilterControls}
            />
          ) : (
            <header
              className="flex flex-wrap items-center justify-between gap-3"
              data-application-center-list-header
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                {listFilterControls}
              </div>
              {listCommandCluster}
            </header>
          )}

          {context?.organizationId && activeGroup?.id === "app-store" ? (
            <StatusNotice tone="warning">{messages.organizationAppStoreNotice}</StatusNotice>
          ) : null}

          {activeState?.status === "error" ? (
            <StatusNotice tone="danger">
              <span className="flex flex-wrap items-center gap-3">
                <span>
                  {deployQueryInvalid
                    ? messages.deployFilters.invalidQuery
                    : isApplicationSourceUnavailable(activeState?.error)
                      ? messages.unavailable
                      : messages.loadError}
                </span>
                <Button
                  onClick={deployQueryInvalid
                    ? clearDeployFilters
                    : () => setReloadToken((token) => token + 1)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {deployQueryInvalid ? messages.deployFilters.clear : messages.retry}
                </Button>
              </span>
            </StatusNotice>
          ) : null}

          {identityNotice ? (
            <StatusNotice tone={identityNotice.tone}>{identityNotice.text}</StatusNotice>
          ) : null}

          {kindNotice ? (
            <StatusNotice tone="success">{kindNotice}</StatusNotice>
          ) : null}

          {listingNotice ? (
            <StatusNotice tone={listingNotice.tone}>{listingNotice.text}</StatusNotice>
          ) : null}

          <DataTable
            className="min-h-0 flex-1"
            columns={columns}
            emptyDescription={listNarrowed ? messages.deployFilters.emptyDescription : messages.emptyDescription}
            emptyTitle={listNarrowed ? messages.deployFilters.emptyTitle : messages.emptyTitle}
            footer={deployGroupActive ? (
              <BottomPagination
                className="w-full"
                disabled={activeState?.status === "loading"}
                hasNextPage={deployPagination.hasNextPage}
                itemCount={activeState?.items.length ?? 0}
                nextLabel={messages.pagination.next}
                onNextPage={() => handleDeployPageChange(deployPagination.page + 1)}
                onPageSizeChange={handleDeployPageSizeChange}
                onPreviousPage={() => handleDeployPageChange(deployPagination.page - 1)}
                page={deployPagination.page}
                pageLabel={template(messages.pagination.pageOfTemplate, {
                  page: String(deployPagination.page),
                  total: String(deployPagination.totalPages),
                })}
                pageSize={deployPagination.pageSize}
                pageSizeLabel={messages.pagination.pageSizeLabel}
                pageSizeOptions={[...DEPLOY_APP_PAGE_SIZE_OPTIONS]}
                previousLabel={messages.pagination.previous}
                showingLabel={messages.pagination.showing}
                summary={<AppCenterCountLabel text={listCountText} />}
              />
            ) : appStoreGroupActive ? (
              // The App Store catalogue is cursor-paginated, so the bar shows
              // the visited page ordinal and the page size, and drives
              // Previous/Next from the backend's `nextCursor`/`hasMore`. It is
              // the same `BottomPagination` the offset Deploy list uses, so
              // both admin tables end in one canonical footer.
              <BottomPagination
                className="w-full"
                disabled={activeState?.status === "loading"}
                hasNextPage={Boolean(activeState?.pageInfo?.hasMore && activeState?.pageInfo?.nextCursor)}
                itemCount={activeState?.items.length ?? 0}
                nextLabel={messages.pagination.next}
                onNextPage={handleAppStoreNextPage}
                onPageSizeChange={handleAppStorePageSizeChange}
                onPreviousPage={handleAppStorePreviousPage}
                page={appStorePage}
                pageLabel={template(messages.pagination.pageTemplate, {
                  page: String(appStorePage),
                })}
                pageSize={appStorePageSize}
                pageSizeLabel={messages.pagination.pageSizeLabel}
                pageSizeOptions={[...APP_STORE_PAGE_SIZE_OPTIONS]}
                previousLabel={messages.pagination.previous}
                showingLabel={messages.pagination.showing}
                summary={<AppCenterCountLabel text={appStoreSummaryText} />}
              />
            ) : (
              <AppCenterSummaryFooter countText={listCountText} />
            )}
            getRowId={(item) => `${item.groupId}:${item.id}`}
            getRowSelectionLabel={(item) => item.name}
            loading={activeState?.status === "loading"}
            onSelectedRowIdsChange={(rowIds) => setAppStoreSelectedRowIds(rowIds.map(String))}
            rowActions={(item) => {
              const deployApplication = resolveDeployApplicationForRecord(item, deployApplications);
              const ssoApplicationId =
                item.deployApplicationId ?? deployApplication?.deployApplicationId;
              const ssoEnvironment = item.environment ?? deployApplication?.environment;
              const openHistory = historyRouteFor(item);
              return (
                <div className="flex items-center justify-end gap-2 whitespace-nowrap" data-application-row-actions>
                  {openHistory ? (
                    <Button
                      data-application-history-action="open"
                      onClick={openHistory}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <History className="h-3.5 w-3.5" />
                      {messages.deploymentHistory.action}
                    </Button>
                  ) : null}
                  {item.groupId === "deploy" ? (
                    <Button
                      aria-label={`${messages.appUpdate.actions.updates} ${item.name}`}
                      data-application-updates-action="open"
                      onClick={() => setUpdateTarget(item)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      {messages.appUpdate.actions.updatesShort}
                    </Button>
                  ) : null}
                  <ApplicationRowActionsMenu
                    appKind={item.groupId === "deploy" ? item.kind : deployApplication?.kind}
                    canCorrectKind={item.groupId === "deploy"
                      && canCorrectKind
                      && String(item.status ?? "").toUpperCase() === "DRAFT"}
                    canProvisionIdentity={item.groupId === "deploy" && canProvisionIdentity}
                    canReadSource={item.groupId === "deploy" && canReadSource}
                    identityStatus={item.identityStatus}
                    messages={messages}
                    onAccessToken={() => openAccessToken(item)}
                    onConfiguration={configurationRouteFor(item)}
                    onCorrectKind={() => openKindCorrection(item)}
                    onDetail={detailRouteFor(item)}
                    onDownloadSettings={item.groupId === "app-store" && item.appId
                      ? () => setDownloadSettingsTarget(item)
                      : undefined}
                    onIntegration={(kind) => openIntegration(item, kind)}
                    onLoginVerification={loginVerificationRouteFor(item)}
                    onReleases={item.groupId === "deploy"
                      ? () => setReleasesTarget(item)
                      : undefined}
                    onSsoSettings={item.groupId === "deploy"
                      && ssoApplicationId
                      && ssoEnvironment
                      ? () => setSsoSettingsTarget({
                          ...item,
                          deployApplicationId: ssoApplicationId,
                          environment: ssoEnvironment,
                        })
                      : undefined}
                    onRetryIdentity={() => void retryIdentity(item)}
                    onSource={() => setSourceTarget(item)}
                  />
                </div>
              );
            }}
            rowActionsLabel={messages.columns.actions}
            rows={[...filteredItems]}
            selectable={appStoreGroupActive}
            selectedRowIds={appStoreGroupActive ? [...appStoreSelectedRowIds] : []}
            slotProps={appCenterTableSlots()}
            stickyHeader
          />
        </section>
        )}
      </div>

      <Drawer
        onOpenChange={(open) => {
          if (!open) {
            setTokenTarget(undefined);
          }
        }}
        open={Boolean(tokenTarget)}
      >
        <DrawerContent size="md">
          <DrawerHeader>
            <DrawerTitle>{messages.accessToken.title}</DrawerTitle>
            <DrawerDescription>{messages.accessToken.description}</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="space-y-4">
            {tokenTarget ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-[var(--sdk-color-text-muted)]">{messages.accessToken.app}</dt>
                <dd className="min-w-0 truncate font-medium text-[var(--sdk-color-text-primary)]">{tokenTarget.name}</dd>
                <dt className="text-[var(--sdk-color-text-muted)]">{messages.accessToken.reference}</dt>
                <dd className="min-w-0 truncate">{tokenTarget.reference || "-"}</dd>
                {tokenTarget.deployApplicationId ? (
                  <>
                    <dt className="text-[var(--sdk-color-text-muted)]">{messages.columns.applicationId}</dt>
                    <dd className="min-w-0 select-all truncate font-mono text-xs" title={tokenTarget.deployApplicationId}>
                      {tokenTarget.deployApplicationId}
                    </dd>
                  </>
                ) : null}
                <dt className="text-[var(--sdk-color-text-muted)]">{messages.accessToken.group}</dt>
                <dd>{messages.groups[groupMessageKey(tokenTarget.groupId)].label}</dd>
                <dt className="text-[var(--sdk-color-text-muted)]">{messages.accessToken.scope}</dt>
                <dd>{tokenTarget.organizationId ? messages.scopes.organization : messages.scopes.tenant}</dd>
              </dl>
            ) : null}

            {tokenState.status === "loading" ? (
              <p className="text-sm text-[var(--sdk-color-text-muted)]" role="status">
                {messages.accessToken.loading}
              </p>
            ) : null}

            {tokenState.status === "error" ? (
              <StatusNotice tone="danger">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    {isApplicationTokenForbidden(tokenState.error)
                      ? messages.accessToken.forbidden
                      : isApplicationTokenUnavailable(tokenState.error)
                        ? messages.accessToken.unavailable
                        : messages.accessToken.error}
                  </span>
                  <Button
                    onClick={() => {
                      if (tokenTarget) void loadAccessToken(tokenTarget);
                    }}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {messages.accessToken.regenerate}
                  </Button>
                </div>
              </StatusNotice>
            ) : null}

            {tokenState.status === "ready" ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--sdk-color-text-primary)]">
                      {messages.accessToken.tokenLabel}
                    </span>
                    <span className="flex items-center gap-1">
                      <Button
                        aria-label={tokenRevealed ? messages.accessToken.hide : messages.accessToken.reveal}
                        onClick={() => setTokenRevealed((revealed) => !revealed)}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        {tokenRevealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                      <Button onClick={copyAccessToken} size="sm" type="button" variant="outline">
                        <Copy className="h-3.5 w-3.5" />
                        {tokenCopied ? messages.accessToken.copied : messages.accessToken.copy}
                      </Button>
                    </span>
                  </div>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel-muted)] p-3 text-xs text-[var(--sdk-color-text-primary)]">
                    {tokenRevealed ? tokenState.value.accessToken : maskToken(tokenState.value.accessToken)}
                  </pre>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
                  <dt className="text-[var(--sdk-color-text-muted)]">{messages.accessToken.expiresAt}</dt>
                  <dd>{tokenState.value.expiresAt ? formatDateTime(tokenState.value.expiresAt) : "-"}</dd>
                  <dt className="text-[var(--sdk-color-text-muted)]">{messages.accessToken.appId}</dt>
                  <dd className="break-all">{tokenState.value.appId || "-"}</dd>
                  <dt className="text-[var(--sdk-color-text-muted)]">{messages.accessToken.installationId}</dt>
                  <dd className="break-all">{tokenState.value.installationId || "-"}</dd>
                  <dt className="text-[var(--sdk-color-text-muted)]">{messages.accessToken.sessionId}</dt>
                  <dd className="break-all">{tokenState.value.sessionId || "-"}</dd>
                </dl>
                <p className="text-xs leading-5 text-[var(--sdk-color-text-muted)]">
                  {messages.accessToken.securityNote}
                </p>
              </div>
            ) : null}
          </DrawerBody>
          <DrawerFooter>
            <Button onClick={() => setTokenTarget(undefined)} type="button" variant="secondary">
              {messages.accessToken.close}
            </Button>
            <Button
              disabled={tokenState.status === "loading"}
              onClick={() => {
                if (tokenTarget) void loadAccessToken(tokenTarget);
              }}
              type="button"
              variant="outline"
            >
              {messages.accessToken.regenerate}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Drawer
        onOpenChange={(open) => {
          if (!open) {
            setKindTarget(undefined);
            setKindError(undefined);
          }
        }}
        open={Boolean(kindTarget)}
      >
        <DrawerContent size="md">
          <DrawerHeader>
            <DrawerTitle>{messages.kindCorrection.title}</DrawerTitle>
            <DrawerDescription>{messages.kindCorrection.description}</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="space-y-4">
            {kindTarget ? (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-[var(--sdk-color-text-muted)]">{messages.columns.application}</dt>
                <dd className="min-w-0 truncate font-medium text-[var(--sdk-color-text-primary)]">
                  {kindTarget.name}
                </dd>
                <dt className="text-[var(--sdk-color-text-muted)]">{messages.columns.applicationId}</dt>
                <dd className="min-w-0 select-all truncate font-mono text-xs">
                  {kindTarget.deployApplicationId ?? kindTarget.id}
                </dd>
                <dt className="text-[var(--sdk-color-text-muted)]">{messages.kindCorrection.current}</dt>
                <dd>{kindCorrectionLabel(messages, kindTarget.kind)}</dd>
              </dl>
            ) : null}
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-[var(--sdk-color-text-primary)]">
                {messages.kindCorrection.label}
              </span>
              <select
                className="w-full rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] px-3 py-2 text-sm text-[var(--sdk-color-text-primary)]"
                onChange={(event) => setKindDraft(event.target.value as KindCorrectionKind)}
                value={kindDraft}
              >
                {KIND_CORRECTION_OPTIONS.map((kind) => (
                  <option key={kind} value={kind}>
                    {messages.kindCorrection.options[kind]}
                  </option>
                ))}
              </select>
            </label>
            {kindError ? (
              <StatusNotice tone="danger">
                {isApplicationKindCorrectionConflict(kindError)
                  ? messages.kindCorrection.conflict
                  : isApplicationTokenForbidden(kindError)
                    ? messages.kindCorrection.forbidden
                    : isApplicationSourceUnavailable(kindError)
                      ? messages.kindCorrection.unavailable
                      : messages.kindCorrection.error}
              </StatusNotice>
            ) : null}
          </DrawerBody>
          <DrawerFooter>
            <Button
              onClick={() => {
                setKindTarget(undefined);
                setKindError(undefined);
              }}
              type="button"
              variant="secondary"
            >
              {messages.kindCorrection.close}
            </Button>
            <Button
              disabled={kindBusy || kindTarget?.kind === kindDraft}
              onClick={() => void submitKindCorrection()}
              type="button"
            >
              {kindBusy ? messages.kindCorrection.busy : messages.kindCorrection.submit}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {integrationTarget ? (
        <ApplicationIntegrationDrawer
          application={integrationTarget.application}
          deployApplications={deployApplications}
          kind={integrationTarget.kind}
          messages={messages}
          onClose={() => setIntegrationTarget(undefined)}
          onSaved={handleIntegrationSaved}
          service={integrationsRef.current ?? getApplicationIntegrationService()}
        />
      ) : null}

      {sourceTarget ? (
        <AppSourceRemixDrawer
          application={sourceTarget}
          canRead={canReadSource}
          canWrite={canWriteSource}
          messages={messages}
          onClose={() => setSourceTarget(undefined)}
          {...(sourceServiceRef.current ? { service: sourceServiceRef.current } : {})}
        />
      ) : null}

      {/*
        Update & distribution is a per-application command: the dialog is
        mounted for the row the operator acted on, and it reads that
        application's own update targets.
      */}
      <ApplicationUpdateDialog
        app={updateDialogApp ?? EMPTY_UPDATE_DIALOG_APP}
        messages={messages.appUpdate}
        onClose={() => setUpdateTarget(undefined)}
        onOpenReleases={() => setReleasesTarget(updateTarget)}
        open={updateDialogApp !== undefined}
        service={appUpdateServiceRef.current}
      />

      <ApplicationUpdateReleasesDrawer
        app={releasesDrawerApp ?? EMPTY_RELEASES_DRAWER_APP}
        messages={messages.appUpdate}
        onClose={() => setReleasesTarget(undefined)}
        open={releasesDrawerApp !== undefined}
        service={appUpdateServiceRef.current}
      />

      {listingDetailTarget ? (
        <AppListingDetailDrawer
          listing={toStoreListing(listingDetailTarget)}
          messages={messages}
          onClose={() => setListingDetailTarget(undefined)}
          service={listingServiceRef.current ?? getAppStoreListingService()}
        />
      ) : null}

      {listingVisibilityTarget ? (
        <AppListingVisibilityDrawer
          listing={toStoreListing(listingVisibilityTarget)}
          messages={messages}
          onClose={() => setListingVisibilityTarget(undefined)}
          onSaved={() => {
            setListingNotice({
              text: messages.listings.dialog.success,
              tone: "success",
            });
            setReloadToken((token) => token + 1);
          }}
          service={listingServiceRef.current ?? getAppStoreListingService()}
        />
      ) : null}

      {downloadSettingsTarget?.appId ? (
        <AppDownloadSettingsDrawer
          appId={downloadSettingsTarget.appId}
          appName={downloadSettingsTarget.name}
          messages={messages}
          onClose={() => setDownloadSettingsTarget(undefined)}
          onSaved={() => {
            setListingNotice({
              text: messages.downloadSettings.notices.saved,
              tone: "success",
            });
          }}
          service={downloadProfileService}
        />
      ) : null}

      {ssoSettingsTarget?.deployApplicationId && ssoSettingsTarget.environment ? (
        <ApplicationSsoSettingsDrawer
          applicationId={ssoSettingsTarget.deployApplicationId}
          appName={ssoSettingsTarget.name}
          environment={ssoSettingsTarget.environment}
          onClose={() => setSsoSettingsTarget(undefined)}
          onSaved={() => {
            setSsoSettingsTarget(undefined);
          }}
        />
      ) : null}

      {listingStatusTarget ? (
        <AppListingStatusDialog
          action={listingStatusTarget.action}
          listing={toStoreListing(listingStatusTarget.application)}
          messages={messages}
          onClose={() => setListingStatusTarget(undefined)}
          onSaved={() => {
            setListingNotice({
              text: listingStatusTarget.action === "DELIST"
                ? messages.listings.lifecycle.delistSuccess
                : messages.listings.lifecycle.reinstateSuccess,
              tone: "success",
            });
            setListingStatusTarget(undefined);
            setReloadToken((token) => token + 1);
          }}
          service={listingServiceRef.current ?? getAppStoreListingService()}
        />
      ) : null}

      {/*
        Batch delist: one reason applied to every checked listing. The command
        never aborts on the first refusal, so a partial run still reports the
        exact split and leaves the selection cleared for a targeted retry.
      */}
      {batchDelistTargets && batchDelistTargets.listings.length > 0 ? (
        <AppListingBatchDelistDialog
          listings={batchDelistTargets.listings.map(toStoreListing)}
          messages={messages}
          onClose={() => setBatchDelistTargets(undefined)}
          onCompleted={({ failed, succeeded }) => {
            const skipped = batchDelistTargets.skipped;
            setBatchDelistTargets(undefined);
            setAppStoreSelectedRowIds([]);
            setListingNotice({
              text: batchDelistNoticeText(messages, { failed, skipped, succeeded }),
              tone: failed > 0 && succeeded === 0 ? "danger" : "success",
            });
            if (succeeded > 0) {
              setReloadToken((token) => token + 1);
            }
          }}
          service={listingServiceRef.current ?? getAppStoreListingService()}
        />
      ) : null}
    </div>
  );
}

export const CloudRouterInstallationsPage: ComponentType = function CloudRouterInstallationsPageEntry() {
  const { tenantId } = useParams<{ tenantId: string }>();
  if (!tenantId) {
    return null;
  }
  return <ApplicationManagementPage backTo="/admin/iam/tenants" tenantId={tenantId} />;
};

/**
 * Application Center: the current tenant's deployment applications and store
 * listings.
 *
 * Unlike the two entity-scoped pages above, this one is its own admin module
 * (`appCenter`): the header entry opens the tenant-wide catalog so an operator
 * can review every application the current tenant owns and issue delegated
 * access tokens without going through the IAM tenant drill-down first.
 *
 * The module's views are shell-sidebar routes (`/admin/applications/deploy`,
 * `/app-store`, `/categories`), so this page renders no second navigation: the
 * admin shell sidebar is the single left menu.
 */
export const CloudRouterApplicationCenterPage: ComponentType = function CloudRouterApplicationCenterPageEntry() {
  const location = useLocation();
  return (
    <ApplicationManagementPage
      activeView={resolveApplicationCatalogView(location.pathname)}
      backTo="/admin/dashboard"
      showViewNav={false}
    />
  );
};

export const CloudRouterOrganizationApplicationsPage: ComponentType = function CloudRouterOrganizationApplicationsPageEntry() {
  const { organizationId } = useParams<{ organizationId: string }>();
  if (!organizationId) {
    return null;
  }
  return <ApplicationManagementPage backTo="/admin/iam/organizations" organizationId={organizationId} />;
};

function rowKey(application: ApplicationRecord): string {
  return `${application.groupId}:${application.id}`;
}

/**
 * Project one catalog row back into the listing vocabulary the store drawers
 * render.
 *
 * The App Store group lists listing rows, so the shared listing detail /
 * visibility / lifecycle surfaces can act on them directly — the page never
 * forks a second listing model, and the row's publisher and storefront fields
 * survive in `metadata`.
 */
function toStoreListing(application: ApplicationRecord): AppStoreListing {
  const metadata = application.metadata ?? {};
  const publisherName = typeof metadata.publisherName === "string"
    ? metadata.publisherName
    : undefined;
  const storefrontVisibility = typeof metadata.storefrontVisibility === "string"
    ? metadata.storefrontVisibility
    : undefined;
  return {
    listingId: application.id,
    displayName: application.name,
    listingStatus: (application.status ?? "UNKNOWN").toUpperCase(),
    ...(application.reference ? { listingCode: application.reference } : {}),
    ...(publisherName ? { publisherName } : {}),
    ...(storefrontVisibility ? { storefrontVisibility } : {}),
    ...(application.kind ? { platform: application.kind } : {}),
    ...(application.version ? { latestReleaseVersion: application.version } : {}),
    ...(application.updatedAt ? { updatedAt: application.updatedAt } : {}),
  };
}

/**
 * Outcome text for one batch delist run.
 *
 * The operator needs the split rather than a pass/fail: how many listings were
 * delisted, how many were already delisted and skipped, and how many still need
 * a retry. A run where nothing succeeded is a failure, not a success with a
 * caveat.
 */
function batchDelistNoticeText(
  messages: ApplicationCatalogMessages,
  result: { failed: number; skipped: number; succeeded: number },
): string {
  const copy = messages.listings.batchDelist;
  const parts: string[] = [];
  if (result.failed === 0) {
    parts.push(template(copy.successTemplate, { count: String(result.succeeded) }));
  } else if (result.succeeded === 0) {
    parts.push(copy.failure);
  } else {
    parts.push(template(copy.partialTemplate, {
      done: String(result.succeeded),
      failed: String(result.failed),
    }));
  }
  if (result.skipped > 0) {
    parts.push(template(copy.skippedTemplate, { count: String(result.skipped) }));
  }
  return parts.join(" ");
}

/**
 * Split a loader answer into rows and optional page metadata.
 *
 * A bounded group answers with its whole collection; the paginated Deploy group
 * answers with one server page. One seam accepts both so a host loader and a
 * test double can each answer in its natural shape.
 */
function normalizeCatalogLoaderResult(
  result: ApplicationCatalogLoaderResult,
): Pick<ApplicationGroupState, "items" | "pageInfo"> {
  // `Array.isArray` cannot narrow a `readonly T[]` union member, so the page
  // branch names its shape explicitly instead of relying on the guard.
  if (Array.isArray(result)) {
    return { items: result as readonly ApplicationRecord[] };
  }
  const page = result as ApplicationCatalogPage;
  return { items: page.items, pageInfo: page.pageInfo };
}

function IntegrationSummaryChips({
  messages,
  summary,
}: {
  messages: ApplicationCatalogMessages;
  summary: ApplicationIntegrationSummary;
}) {
  const copy = messages.integrations.summary;
  return (
    <div
      className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]"
      data-application-integration-summary={summary.deployAppId}
    >
      {summary.paymentAccountCount > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sdk-color-border-default)] px-2 py-0.5 text-[var(--sdk-color-text-secondary)]">
          <CreditCard className="h-3 w-3" />
          {template(copy.paymentCount, { count: String(summary.paymentAccountCount) })}
        </span>
      ) : null}
      {summary.officialAccountCount > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sdk-color-border-default)] px-2 py-0.5 text-[var(--sdk-color-text-secondary)]">
          <MessageCircle className="h-3 w-3" />
          {copy.officialAccount}
        </span>
      ) : null}
      {summary.miniProgramCount > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sdk-color-border-default)] px-2 py-0.5 text-[var(--sdk-color-text-secondary)]">
          <Smartphone className="h-3 w-3" />
          {copy.miniProgram}
        </span>
      ) : null}
      {summary.readiness?.autoLogin === "incomplete" ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sdk-color-status-warning)] px-2 py-0.5 text-[var(--sdk-color-status-warning)]">
          <AlertTriangle className="h-3 w-3" />
          {copy.autoLoginPending}
        </span>
      ) : null}
      {summary.readiness?.checkout === "incomplete" && summary.paymentAccountCount > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sdk-color-status-warning)] px-2 py-0.5 text-[var(--sdk-color-status-warning)]">
          <AlertTriangle className="h-3 w-3" />
          {copy.checkoutPending}
        </span>
      ) : null}
    </div>
  );
}

function DeployAppKindBadge({
  kind,
  messages,
}: {
  kind?: string;
  messages: ApplicationCatalogMessages;
}) {
  const messageKey = deployAppKindMessageKey(kind);
  const label = messageKey ? messages.deployFilters.kinds[messageKey] : kind;
  if (!label) {
    return <>-</>;
  }
  return (
    <Badge data-deploy-kind={kind ?? "unknown"} variant="outline">
      {label}
    </Badge>
  );
}

function DeployOwnershipBadge({
  item,
  messages,
}: {
  item: ApplicationRecord;
  messages: ApplicationCatalogMessages;
}) {
  const scope = item.ownershipScope;
  const label = scope === "ORGANIZATION"
    ? messages.scopes.organization
    : scope === "TENANT"
      ? messages.scopes.tenant
      : scope === "USER"
        ? messages.deployFilters.ownerships.user
        : scope === "PLATFORM"
          ? messages.deployFilters.ownerships.platform
          : item.organizationId && item.organizationId !== "0"
            ? messages.scopes.organization
            : messages.scopes.tenant;
  // `0` is the tenant encoding of owner_organization_id, so only a positive id
  // is worth showing next to the ownership badge.
  const organizationId = normalizeDeployOrganizationId(item.organizationId);
  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      data-deploy-ownership={scope ?? "UNKNOWN"}
    >
      <Badge variant="secondary">{label}</Badge>
      {organizationId ? (
        <span
          className="text-xs text-[var(--sdk-color-text-muted)]"
          data-deploy-organization-id={organizationId}
        >
          {template(messages.deployFilters.organizationIdTemplate, { id: organizationId })}
        </span>
      ) : null}
    </div>
  );
}

function groupMessageKey(groupId: ApplicationGroupId): "appStore" | "deploy" | "iam" {
  if (groupId === "iam") {
    return "iam";
  }
  return groupId === "deploy" ? "deploy" : "appStore";
}

function maskToken(token: string): string {
  if (token.length <= 16) {
    return "*".repeat(16);
  }
  return `${token.slice(0, 8)}${"*".repeat(8)}${token.slice(-6)}`;
}

function normalizeStatus(status: string): string {
  return status.trim().toLowerCase();
}

function statusVariant(status: string): StatusBadgeVariant {
  switch (normalizeStatus(status)) {
    case "active":
    case "enabled":
    case "installed":
      return "success";
    case "paused":
    case "pending_config":
      return "warning";
    case "terminated":
      return "danger";
    case "archived":
    case "disabled":
      return "secondary";
    default:
      return "default";
  }
}

function statusLabel(messages: ApplicationCatalogMessages, status: string): string {
  const normalized = normalizeStatus(status);
  const statuses = messages.statuses as Record<string, string>;
  return statuses[normalized] ?? status;
}

function formatDateTime(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(parsed);
}

function template(value: string, replacements: Record<string, string>): string {
  return Object.entries(replacements).reduce(
    (result, [key, replacement]) => result.replace(`{${key}}`, replacement),
    value,
  );
}
