import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  GitBranch,
  KeyRound,
  Palette,
  Plug,
  RefreshCw,
  Rocket,
  Server,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  Badge,
  Button,
  Label,
  LoadingBlock,
  StatusNotice,
  Switch,
} from "@sdkwork/ui-pc-react";

import { useApplicationCatalogMessages } from "../i18n";
import { DownloadManagementPage } from "./DownloadManagementPage";
import { ApplicationRuntimeConfigSection } from "./ApplicationRuntimeConfigSection";
import {
  AccessTokenConfigSection,
  DeploymentConfigSection,
  IntegrationsConfigSection,
  SourceRemixConfigSection,
  UpdatesConfigSection,
  type ApplicationConfigRecordContext,
} from "./ApplicationConfigRecordSections";
import {
  loadDeployApplicationPage,
  resolveApplicationCatalogContext,
} from "../services/application-catalog";
import type { ApplicationIntegrationService } from "../types/application-integrations";
import type { ApplicationRuntimeService } from "../services/application-runtime";
import {
  getApplicationLoginPolicyService,
  isApplicationLoginPolicyConflict,
  isApplicationLoginPolicyForbidden,
  isApplicationLoginPolicyUnavailable,
  isRegistrationFullyClosed,
  validateLoginPolicyDraft,
  type ApplicationLoginPolicyService,
} from "../services/application-login-policy";
import {
  getDownloadCatalogAdminService,
  type DownloadCatalogAdminService,
} from "../services/download-catalog-admin";
import {
  APPLICATION_CONFIG_GROUPS,
  isApplicationConfigSectionId,
  type ApplicationConfigGroupId,
  type ApplicationConfigSectionId,
  type ApplicationLoginPolicyDraft,
  type ApplicationLoginPolicyRecord,
} from "../types/application-config";
import type {
  ApplicationAccessTokenIssuer,
  ApplicationRecord,
} from "../types/application-catalog";
import type { DownloadCatalogSummaryRecord } from "../types/download-catalog";

/** Route pattern the host mount registers for this page. */
export const APPLICATION_CONFIGURATION_ROUTE = "/admin/applications/:appId/configuration/:section?";
/** Query parameter carrying the Deployments application id (catalog link key). */
export const APPLICATION_CONFIGURATION_DEPLOY_APP_QUERY = "app";

const SECTION_ICONS: Record<ApplicationConfigSectionId, typeof KeyRound> = {
  "access-token": ShieldCheck,
  deployment: Server,
  downloads: Download,
  integrations: Plug,
  "login-verification": KeyRound,
  runtime: Palette,
  "source-remix": GitBranch,
  updates: Rocket,
};

const RECORD_SECTION_IDS: ReadonlySet<ApplicationConfigSectionId> = new Set([
  "access-token",
  "deployment",
  "integrations",
  "source-remix",
  "updates",
]);

export type ApplicationConfigRecordLoader = (
  applicationId: string,
  deployAppId?: string,
) => Promise<ApplicationConfigRecordContext | undefined>;

/**
 * Per-application configuration page.
 *
 * The shell is a left sidebar of configuration sections grouped by capability
 * area (`APPLICATION_CONFIG_GROUPS`) so new sections join one registry entry
 * and render here without touching the row entry point or the host route.
 *
 * - **Login verification** edits the IAM-owned channel switches
 *   (`iam_application_login_policy`) through the application-login-policy
 *   service — the same table the IAM login entry enforces.
 * - **Downloads** embeds the Deployments download catalog editor, preselected
 *   to the catalog linked to this application when one exists.
 * - **Record-driven sections** (access token, channel integrations, updates,
 *   deployment, source & remix) resolve the deploy application record once
 *   and embed the same drawers/dialogs the application list opens.
 *
 * `applicationId` is the IAM deploy-application anchor (what credential entry
 * resolves); `deployAppId` is the Deployments application id the download
 * catalog links to. The row entry carries both (anchor in the path, deploy id
 * in the `app` query parameter) because the two platforms key applications
 * differently.
 */
export function ApplicationConfigPage({
  accessTokenIssuer,
  applicationId,
  deployAppId,
  downloadService,
  integrationService,
  loadRecord,
  loginPolicyService,
  onOpenDownloadsPage,
  onSelectSection,
  runtimeService,
  section,
}: {
  accessTokenIssuer?: ApplicationAccessTokenIssuer;
  applicationId: string;
  deployAppId?: string;
  downloadService?: DownloadCatalogAdminService;
  integrationService?: ApplicationIntegrationService;
  /** Test/extension seam for resolving the deploy record behind record-driven sections. */
  loadRecord?: ApplicationConfigRecordLoader;
  loginPolicyService?: ApplicationLoginPolicyService;
  /** Open the standalone downloads route for the linked catalog, when known. */
  onOpenDownloadsPage?: (catalogKey?: string) => void;
  onSelectSection?: (section: ApplicationConfigSectionId) => void;
  /** Test/extension seam for the runtime settings section's SDK service. */
  runtimeService?: ApplicationRuntimeService;
  section: ApplicationConfigSectionId;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig;
  const navigate = useNavigate();
  const [runtimeDirty, setRuntimeDirty] = useState(false);
  const handleRuntimeDirtyChange = useCallback((dirty: boolean) => {
    setRuntimeDirty(dirty);
  }, []);

  /**
   * Guards the two navigation exits that would discard an unsaved runtime
   * draft: leaving the page and switching to another section. `window.confirm`
   * is the platform's synchronous unsaved-changes gate; a missing confirm
   * implementation (SSR / minimal DOM) must not block navigation.
   */
  const confirmLeaveRuntime = useCallback(() => {
    if (!runtimeDirty) {
      return true;
    }
    if (typeof window === "undefined" || typeof window.confirm !== "function") {
      return true;
    }
    return window.confirm(copy.runtime.unsavedLeaveConfirm);
  }, [copy.runtime.unsavedLeaveConfirm, runtimeDirty]);

  const selectSection = useCallback(
    (id: ApplicationConfigSectionId) => {
      if (id === section) {
        return;
      }
      if (section === "runtime" && !confirmLeaveRuntime()) {
        return;
      }
      onSelectSection?.(id);
    },
    [confirmLeaveRuntime, onSelectSection, section],
  );

  const sectionLabel = (id: ApplicationConfigSectionId): string => {
    switch (id) {
      case "runtime":
        return copy.sections.runtime;
      case "access-token":
        return copy.sections.accessToken;
      case "deployment":
        return copy.sections.deployment;
      case "downloads":
        return copy.sections.downloads;
      case "integrations":
        return copy.sections.integrations;
      case "login-verification":
        return copy.sections.loginVerification;
      case "source-remix":
        return copy.sections.sourceRemix;
      case "updates":
        return copy.sections.updates;
    }
  };

  const groupLabel = (id: ApplicationConfigGroupId): string => {
    switch (id) {
      case "application":
        return copy.groups.application;
      case "channels":
        return copy.groups.channels;
      case "deployment":
        return copy.groups.deployment;
      case "distribution":
        return copy.groups.distribution;
      case "identity-access":
        return copy.groups.identityAccess;
      case "source":
        return copy.groups.source;
    }
  };

  const activeGroup = APPLICATION_CONFIG_GROUPS.find((group) =>
    group.sectionIds.includes(section),
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 pb-6" data-application-config-page>
      <header className="relative overflow-hidden rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] shadow-[var(--sdk-shadow-sm)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 92% 0%, color-mix(in srgb, var(--sdk-color-brand-primary) 16%, transparent), transparent 46%), radial-gradient(circle at 4% 100%, color-mix(in srgb, var(--sdk-color-brand-accent) 10%, transparent), transparent 40%)",
          }}
        />
        <div className="relative flex flex-col gap-5 p-5 sm:p-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <Button
              aria-label={copy.backToApplications}
              className="shrink-0"
              onClick={() => {
                if (confirmLeaveRuntime()) {
                  navigate("/admin/applications");
                }
              }}
              size="icon"
              title={copy.backToApplications}
              type="button"
              variant="outline"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0 space-y-1.5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--sdk-color-text-muted)]">
                <SlidersHorizontal className="h-3 w-3" />
                {copy.eyebrow}
              </p>
              <h1 className="truncate text-xl font-semibold tracking-tight text-[var(--sdk-color-text-primary)] sm:text-2xl">
                {copy.title}
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-[var(--sdk-color-text-secondary)]">
                {copy.description}
              </p>
            </div>
          </div>
          <dl className="flex max-w-full flex-wrap gap-2 xl:max-w-[460px] xl:justify-end">
            <IdentifierChip
              copiedLabel={copy.copiedId}
              copyLabel={copy.copyId}
              label={copy.applicationIdLabel}
              value={applicationId}
            />
            {deployAppId ? (
              <IdentifierChip
                copiedLabel={copy.copiedId}
                copyLabel={copy.copyId}
                label={copy.deployAppIdLabel}
                value={deployAppId}
              />
            ) : null}
          </dl>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[252px_minmax(0,1fr)]">
        <nav
          aria-label={copy.title}
          className="min-w-0 rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-2 shadow-[var(--sdk-shadow-sm)] lg:sticky lg:top-4"
          data-application-config-sections
        >
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-0 lg:overflow-visible lg:pb-0">
            {APPLICATION_CONFIG_GROUPS.map((group, index) => (
              <div
                className={
                  index > 0
                    ? "shrink-0 lg:mt-2 lg:border-t lg:border-[var(--sdk-color-border-subtle)] lg:pt-2"
                    : "shrink-0"
                }
                data-application-config-group={group.id}
                key={group.id}
              >
                <p className="hidden px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sdk-color-text-muted)] lg:block">
                  {groupLabel(group.id)}
                </p>
                <ul className="flex gap-1 lg:flex-col lg:gap-0.5">
                  {group.sectionIds.map((id) => {
                    const Icon = SECTION_ICONS[id];
                    const active = id === section;
                    return (
                      <li key={id}>
                        <Button
                          aria-current={active ? "page" : undefined}
                          className={
                            active
                              ? "relative h-9 w-full justify-start whitespace-nowrap bg-[var(--sdk-color-brand-primary-soft)] px-3 text-[13px] font-semibold text-[var(--sdk-color-text-primary)] hover:bg-[var(--sdk-color-brand-primary-soft)]"
                              : "relative h-9 w-full justify-start whitespace-nowrap px-3 text-[13px] font-medium text-[var(--sdk-color-text-secondary)] hover:text-[var(--sdk-color-text-primary)]"
                          }
                          data-application-config-section={id}
                          onClick={() => selectSection(id)}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          {active ? (
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-[var(--sdk-color-brand-primary)]"
                            />
                          ) : null}
                          <Icon
                            className={
                              active
                                ? "h-4 w-4 shrink-0 text-[var(--sdk-color-brand-primary)]"
                                : "h-4 w-4 shrink-0 text-[var(--sdk-color-text-muted)]"
                            }
                          />
                          {sectionLabel(id)}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <main className="min-w-0" data-application-config-active-group={activeGroup?.id}>
          {section === "runtime" ? (
            <RecordConfigSectionGate
              applicationId={applicationId}
              deployAppId={deployAppId}
              loadRecord={loadRecord}
              onRuntimeDirtyChange={handleRuntimeDirtyChange}
              runtimeService={runtimeService}
              section="runtime"
            />
          ) : (
            <div
              className="rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-5 shadow-[var(--sdk-shadow-sm)] sm:p-6"
              data-application-config-surface
            >
              {section === "login-verification" ? (
                <LoginVerificationSection
                  applicationId={applicationId}
                  service={loginPolicyService}
                />
              ) : section === "downloads" ? (
                <DownloadsSection
                  deployAppId={deployAppId}
                  onOpenDownloadsPage={onOpenDownloadsPage}
                  service={downloadService}
                />
              ) : RECORD_SECTION_IDS.has(section) ? (
                <RecordConfigSectionGate
                  applicationId={applicationId}
                  deployAppId={deployAppId}
                  integrationService={integrationService}
                  issuer={accessTokenIssuer}
                  loadRecord={loadRecord}
                  section={section}
                />
              ) : null}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

/**
 * Copyable identifier chip in the page header.
 *
 * Identifier values are snowflakes past 2^53 and are copied verbatim — never
 * parsed through `Number`; operators paste them into support threads and CLI
 * commands, so a one-click copy with a temporary confirmation is the useful
 * interaction. The clipboard API is optional (jsdom / non-secure contexts), and
 * a copy attempt without it is a no-op instead of an error.
 */
function IdentifierChip({
  copiedLabel,
  copyLabel,
  label,
  value,
}: {
  copiedLabel: string;
  copyLabel: string;
  label: string;
  value: string;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      if (timerRef.current !== undefined) {
        clearTimeout(timerRef.current);
      }
    },
    [],
  );

  const handleCopy = useCallback(() => {
    const clipboard = typeof navigator === "undefined" ? undefined : navigator.clipboard;
    if (!clipboard || !value) {
      return;
    }
    void clipboard.writeText(value).then(
      () => {
        setCopied(true);
        if (timerRef.current !== undefined) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => setCopied(false), 1500);
      },
      () => undefined,
    );
  }, [value]);

  const actionLabel = copied ? copiedLabel : `${copyLabel} ${label}`;

  return (
    <div className="flex min-w-0 max-w-full items-center gap-2 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-subtle)] bg-[var(--sdk-color-surface-panel-muted)] px-2.5 py-1.5">
      <dt className="shrink-0 text-[11px] font-medium text-[var(--sdk-color-text-muted)]">{label}</dt>
      <dd className="m-0 min-w-0">
        <code
          className="block max-w-[260px] select-all truncate font-mono text-[11px] tabular-nums text-[var(--sdk-color-text-primary)]"
          title={value}
        >
          {value}
        </code>
      </dd>
      <Button
        aria-label={actionLabel}
        className="h-6 w-6 shrink-0"
        onClick={handleCopy}
        size="icon"
        title={actionLabel}
        type="button"
        variant="ghost"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </Button>
    </div>
  );
}

/** Host entry for the `/admin/applications/:appId/configuration` routes. */
export function CloudRouterApplicationConfigPage() {
  const { appId, section } = useParams<{ appId: string; section?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const deployAppId = searchParams.get(APPLICATION_CONFIGURATION_DEPLOY_APP_QUERY) ?? undefined;
  const activeSection: ApplicationConfigSectionId = isApplicationConfigSectionId(section)
    ? section
    : "login-verification";

  const selectSection = useCallback(
    (next: ApplicationConfigSectionId) => {
      const query = deployAppId
        ? `?${APPLICATION_CONFIGURATION_DEPLOY_APP_QUERY}=${encodeURIComponent(deployAppId)}`
        : "";
      navigate(`/admin/applications/${encodeURIComponent(appId ?? "")}/configuration/${next}${query}`);
    },
    [appId, deployAppId, navigate],
  );

  const openDownloadsPage = useCallback(
    (catalogKey?: string) => {
      navigate(
        catalogKey
          ? `/admin/applications/downloads/${encodeURIComponent(catalogKey)}`
          : "/admin/applications/downloads",
      );
    },
    [navigate],
  );

  return (
    <ApplicationConfigPage
      applicationId={appId ?? ""}
      deployAppId={deployAppId}
      onOpenDownloadsPage={openDownloadsPage}
      onSelectSection={selectSection}
      section={activeSection}
    />
  );
}

/* --------------------------- record-driven gate --------------------------- */

type RecordLoadState =
  | { status: "loading" }
  | { error: unknown; status: "error" }
  | { status: "not-found" }
  | { value: ApplicationConfigRecordContext; status: "ready" };

/**
 * Resolves the deploy record once for the record-driven sections. The record
 * is keyed by the IAM anchor in the path; the Deployments id (when carried)
 * is the preferred search keyword because the deploy list indexes it.
 */
function RecordConfigSectionGate({
  applicationId,
  deployAppId,
  integrationService,
  issuer,
  loadRecord,
  onRuntimeDirtyChange,
  runtimeService,
  section,
}: {
  applicationId: string;
  deployAppId?: string;
  integrationService?: ApplicationIntegrationService;
  issuer?: ApplicationAccessTokenIssuer;
  loadRecord?: ApplicationConfigRecordLoader;
  onRuntimeDirtyChange?: (dirty: boolean) => void;
  runtimeService?: ApplicationRuntimeService;
  section: ApplicationConfigSectionId;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig;
  const [state, setState] = useState<RecordLoadState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const loaderRef = useRef(loadRecord);
  loaderRef.current = loadRecord;

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    const run = loaderRef.current
      ?? ((anchor: string, deployId?: string) =>
        loadApplicationRecordForConfig(anchor, deployId));
    void run(applicationId, deployAppId)
      .then((value) => {
        if (!cancelled) {
          setState(value ? { status: "ready", value } : { status: "not-found" });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({ error, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [applicationId, deployAppId, reloadToken]);

  if (state.status === "loading") {
    return <LoadingBlock />;
  }

  if (state.status !== "ready") {
    return (
      <section className="space-y-3">
        <StatusNotice tone="danger">
          {state.status === "error" ? copy.recordLoadError : copy.recordNotFound}
        </StatusNotice>
        <Button
          onClick={() => setReloadToken((token) => token + 1)}
          size="sm"
          type="button"
          variant="outline"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {copy.login.reload}
        </Button>
      </section>
    );
  }

  const { context, record } = state.value;
  const applyMetadata = (metadata: Record<string, unknown>) => {
    setState({
      status: "ready",
      value: { context, record: { ...record, metadata } },
    });
  };

  switch (section) {
    case "runtime":
      return (
        <ApplicationRuntimeConfigSection
          appId={runtimeAppIdForRecord(record)}
          onDirtyChange={onRuntimeDirtyChange}
          service={runtimeService}
        />
      );
    case "access-token":
      return <AccessTokenConfigSection context={context} issuer={issuer} record={record} />;
    case "deployment":
      return <DeploymentConfigSection record={record} />;
    case "integrations":
      return (
        <IntegrationsConfigSection
          onRecordSaved={applyMetadata}
          record={record}
          service={integrationService}
        />
      );
    case "source-remix":
      return <SourceRemixConfigSection record={record} />;
    case "updates":
      return <UpdatesConfigSection record={record} />;
    default:
      return null;
  }
}

/**
 * Resolve the product application key used by the per-application runtime
 * document. The deployment slug is the product app key that clients send as
 * `app_id`; metadata may carry an explicit key for older or imported records,
 * and the deploy id is only a last-resort identity for unusual hosts.
 */
function runtimeAppIdForRecord(record: ApplicationRecord): string {
  const metadata = record.metadata;
  for (const key of ["appKey", "app_key", "slug"]) {
    const value = metadata?.[key];
    if (typeof value === "string" && value.trim() !== "") {
      return value.trim();
    }
  }
  return record.reference?.trim() || record.id;
}

async function loadApplicationRecordForConfig(
  applicationId: string,
  deployAppId?: string,
): Promise<ApplicationConfigRecordContext | undefined> {
  const context = await resolveApplicationCatalogContext({});
  const keywords = [...new Set([deployAppId, applicationId].filter(Boolean) as string[])];
  for (const keyword of keywords) {
    const page = await loadDeployApplicationPage(context, { keyword, page: 1, pageSize: 20 });
    const record: ApplicationRecord | undefined =
      page.items.find((item) => item.deployApplicationId === applicationId)
      ?? (deployAppId
        ? page.items.find((item) => item.id === deployAppId)
        : undefined);
    if (record) {
      return { context, record };
    }
  }
  return undefined;
}

/* ------------------------- login verification section ------------------------ */

type LoginLoadState =
  | { status: "loading" }
  | { error: unknown; status: "error" }
  | { record: ApplicationLoginPolicyRecord; status: "ready" };

interface LoginNotice {
  tone: "success" | "danger" | "warning";
  text: string;
}

function LoginVerificationSection({
  applicationId,
  service,
}: {
  applicationId: string;
  service?: ApplicationLoginPolicyService;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.login;
  const serviceRef = useRef(service);
  serviceRef.current = service;
  const resolveService = useCallback(
    () => serviceRef.current ?? getApplicationLoginPolicyService(),
    [],
  );

  const [loadState, setLoadState] = useState<LoginLoadState>({ status: "loading" });
  const [draft, setDraft] = useState<ApplicationLoginPolicyDraft | null>(null);
  const [notice, setNotice] = useState<LoginNotice>();
  const [saving, setSaving] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadState({ status: "loading" });
    void resolveService()
      .retrieve(applicationId)
      .then((record) => {
        if (cancelled) {
          return;
        }
        setLoadState({ record, status: "ready" });
        setDraft(draftFromRecord(record));
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadState({ error, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [applicationId, reloadToken, resolveService]);

  const record = loadState.status === "ready" ? loadState.record : undefined;
  const issue = draft ? validateLoginPolicyDraft(draft) : null;
  const registrationClosed = draft ? isRegistrationFullyClosed(draft) : false;
  const dirty = record && draft
    ? JSON.stringify(draft) !== JSON.stringify(draftFromRecord(record))
    : false;

  const applySaved = useCallback((saved: ApplicationLoginPolicyRecord, text: string) => {
    setLoadState({ record: saved, status: "ready" });
    setDraft(draftFromRecord(saved));
    setNotice({ text, tone: "success" });
  }, []);

  const handleSave = useCallback(async () => {
    if (!record || !draft || issue) {
      return;
    }
    setSaving(true);
    setNotice(undefined);
    try {
      const saved = await resolveService().save(applicationId, draft, record.revision);
      applySaved(saved, copy.saved);
    } catch (error) {
      if (isApplicationLoginPolicyConflict(error)) {
        setReloadToken((token) => token + 1);
        setNotice({ text: copy.conflict, tone: "warning" });
      } else if (isApplicationLoginPolicyForbidden(error)) {
        setNotice({ text: copy.saveErrorForbidden, tone: "danger" });
      } else {
        setNotice({ text: copy.saveError, tone: "danger" });
      }
    } finally {
      setSaving(false);
    }
  }, [applicationId, applySaved, copy, draft, issue, record, resolveService]);

  const handleResetDefaults = useCallback(async () => {
    if (!record) {
      return;
    }
    setSaving(true);
    setNotice(undefined);
    try {
      const saved = await resolveService().resetToDefaults(applicationId, record.revision);
      applySaved(saved, copy.saved);
    } catch (error) {
      if (isApplicationLoginPolicyConflict(error)) {
        setReloadToken((token) => token + 1);
        setNotice({ text: copy.conflict, tone: "warning" });
      } else if (isApplicationLoginPolicyForbidden(error)) {
        setNotice({ text: copy.saveErrorForbidden, tone: "danger" });
      } else {
        setNotice({ text: copy.saveError, tone: "danger" });
      }
    } finally {
      setSaving(false);
    }
  }, [applicationId, applySaved, copy, record, resolveService]);

  if (loadState.status === "loading") {
    return <LoadingBlock />;
  }

  if (loadState.status === "error") {
    const text = isApplicationLoginPolicyForbidden(loadState.error)
      ? copy.loadErrorForbidden
      : isApplicationLoginPolicyUnavailable(loadState.error)
        ? copy.loadErrorUnavailable
        : copy.loadError;
    return (
      <section className="space-y-3" data-application-config-login>
        <SectionHeading description={copy.description} title={copy.title} />
        <StatusNotice tone="danger">
          <span>{text}</span>
        </StatusNotice>
        <Button
          onClick={() => setReloadToken((token) => token + 1)}
          size="sm"
          type="button"
          variant="outline"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {copy.reload}
        </Button>
      </section>
    );
  }

  if (!draft) {
    return <LoadingBlock />;
  }

  const toggle = (patch: Partial<ApplicationLoginPolicyDraft>) => {
    setDraft((current) => (current ? { ...current, ...patch } : current));
    setNotice(undefined);
  };

  return (
    <section className="space-y-4" data-application-config-login>
      <div className="flex flex-wrap items-center gap-2">
        <SectionHeading description={copy.description} title={copy.title} />
        <Badge>{record?.configured ? copy.configuredBadge : copy.defaultBadge}</Badge>
        <span className="text-xs text-[var(--sdk-color-text-muted)]">
          {copy.revisionLabel} r{record?.revision ?? 0}
        </span>
        {record?.configured && record.updatedAt ? (
          <span className="text-xs text-[var(--sdk-color-text-muted)]">
            {copy.updatedLabel}: {record.updatedAt}
            {record.updatedBy ? ` · ${record.updatedBy}` : ""}
          </span>
        ) : null}
      </div>

      {notice ? <StatusNotice tone={notice.tone}>{notice.text}</StatusNotice> : null}
      {issue === "login-channel-required" ? (
        <StatusNotice tone="danger">{copy.channelWarning}</StatusNotice>
      ) : null}
      {registrationClosed ? (
        <StatusNotice tone="warning">{copy.registrationClosedWarning}</StatusNotice>
      ) : null}

      <div className="divide-y divide-[var(--sdk-color-border-default)] rounded-lg border border-[var(--sdk-color-border-default)]">
        <ChannelRow
          checked={draft.personalLoginEnabled}
          disabled={saving}
          hint={copy.personalLoginHint}
          id="application-config-personal-login"
          label={copy.personalLogin}
          onChange={(value) => toggle(
            value
              ? { personalLoginEnabled: true }
              : { personalLoginEnabled: false, personalRegistrationEnabled: false },
          )}
        />
        <ChannelRow
          checked={draft.enterpriseLoginEnabled}
          disabled={saving}
          hint={copy.enterpriseLoginHint}
          id="application-config-enterprise-login"
          label={copy.enterpriseLogin}
          onChange={(value) => toggle(
            value
              ? { enterpriseLoginEnabled: true }
              : { enterpriseLoginEnabled: false, enterpriseRegistrationEnabled: false },
          )}
        />
        <ChannelRow
          checked={draft.personalRegistrationEnabled}
          disabled={saving || !draft.personalLoginEnabled}
          hint={copy.personalRegistrationHint}
          id="application-config-personal-registration"
          label={copy.personalRegistration}
          onChange={(value) => toggle({ personalRegistrationEnabled: value })}
        />
        <ChannelRow
          checked={draft.enterpriseRegistrationEnabled}
          disabled={saving || !draft.enterpriseLoginEnabled}
          hint={copy.enterpriseRegistrationHint}
          id="application-config-enterprise-registration"
          label={copy.enterpriseRegistration}
          onChange={(value) => toggle({ enterpriseRegistrationEnabled: value })}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={saving || !!issue || !dirty}
          onClick={() => void handleSave()}
          size="sm"
          type="button"
        >
          {saving ? copy.saving : copy.save}
        </Button>
        <Button
          disabled={saving || !record?.configured}
          onClick={() => void handleResetDefaults()}
          size="sm"
          type="button"
          variant="outline"
        >
          {copy.resetDefaults}
        </Button>
        <Button
          disabled={saving}
          onClick={() => setReloadToken((token) => token + 1)}
          size="sm"
          type="button"
          variant="ghost"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {copy.reload}
        </Button>
      </div>
    </section>
  );
}

function ChannelRow({
  checked,
  disabled,
  hint,
  id,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  hint: string;
  id: string;
  label: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <Label htmlFor={id}>{label}</Label>
        <p className="text-xs text-[var(--sdk-color-text-muted)]">{hint}</p>
      </div>
      <Switch
        checked={checked}
        disabled={disabled}
        id={id}
        onCheckedChange={onChange}
      />
    </div>
  );
}

function SectionHeading({ description, title }: { description: string; title: string }) {
  return (
    <div className="space-y-1">
      <h2 className="text-base font-semibold tracking-tight text-[var(--sdk-color-text-primary)]">
        {title}
      </h2>
      <p className="text-sm leading-6 text-[var(--sdk-color-text-secondary)]">{description}</p>
    </div>
  );
}

function draftFromRecord(record: ApplicationLoginPolicyRecord): ApplicationLoginPolicyDraft {
  return {
    enterpriseLoginEnabled: record.enterpriseLoginEnabled,
    enterpriseRegistrationEnabled: record.enterpriseRegistrationEnabled,
    personalLoginEnabled: record.personalLoginEnabled,
    personalRegistrationEnabled: record.personalRegistrationEnabled,
  };
}

/* ------------------------------ downloads section ----------------------------- */

function DownloadsSection({
  deployAppId,
  onOpenDownloadsPage,
  service,
}: {
  deployAppId?: string;
  onOpenDownloadsPage?: (catalogKey?: string) => void;
  service?: DownloadCatalogAdminService;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.downloads;
  const serviceRef = useRef(service);
  serviceRef.current = service;
  const resolveService = useCallback(
    () => serviceRef.current ?? getDownloadCatalogAdminService(),
    [],
  );

  const [selectedKey, setSelectedKey] = useState<string | undefined>(undefined);
  const [catalogs, setCatalogs] = useState<readonly DownloadCatalogSummaryRecord[]>([]);
  const [catalogsResolved, setCatalogsResolved] = useState(false);

  // Re-list when the embedded editor reports a new selection (for example after
  // creating and linking a catalog here) so the linked state below reflects the
  // server instead of the mount-time snapshot.
  useEffect(() => {
    let cancelled = false;
    void resolveService()
      .listCatalogs()
      .then((rows) => {
        if (cancelled) {
          return;
        }
        setCatalogs(rows);
        setCatalogsResolved(true);
        const linked = deployAppId
          ? rows.find((catalog) => catalog.appId === deployAppId)
          : undefined;
        if (linked) {
          setSelectedKey((current) => current ?? linked.catalogKey);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCatalogsResolved(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deployAppId, resolveService, selectedKey]);

  const linkedKey = deployAppId
    ? catalogs.find((catalog) => catalog.appId === deployAppId)?.catalogKey ?? null
    : null;

  return (
    <section className="space-y-4" data-application-config-downloads>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <SectionHeading description={copy.description} title={copy.title} />
        {onOpenDownloadsPage ? (
          <Button
            onClick={() => onOpenDownloadsPage(selectedKey ?? linkedKey ?? undefined)}
            size="sm"
            type="button"
            variant="outline"
          >
            {copy.openFullPage}
          </Button>
        ) : null}
      </div>
      {catalogsResolved && !linkedKey ? (
        <StatusNotice tone="warning">{copy.noCatalogLinked}</StatusNotice>
      ) : null}
      <DownloadManagementPage
        initialAppId={deployAppId}
        initialCatalogKey={selectedKey}
        onSelectCatalog={setSelectedKey}
        service={service}
      />
    </section>
  );
}
