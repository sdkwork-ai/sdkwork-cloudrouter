import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  GitBranch,
  KeyRound,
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
  section: ApplicationConfigSectionId;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig;
  const navigate = useNavigate();

  const sectionLabel = (id: ApplicationConfigSectionId): string => {
    switch (id) {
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

  return (
    <div className="space-y-4" data-application-config-page>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          onClick={() => navigate("/admin/applications")}
          size="sm"
          type="button"
          variant="outline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {copy.backToApplications}
        </Button>
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-base font-semibold text-[var(--sdk-color-text-primary)]">
            <SlidersHorizontal className="h-4 w-4" />
            {copy.title}
          </h1>
          <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.description}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--sdk-color-text-muted)]">
        <span>{copy.applicationIdLabel}</span>
        <code className="select-all font-mono text-[var(--sdk-color-text-primary)]">
          {applicationId}
        </code>
        {deployAppId ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{copy.deployAppIdLabel}</span>
            <code className="select-all font-mono text-[var(--sdk-color-text-primary)]">
              {deployAppId}
            </code>
          </>
        ) : null}
      </div>

      <div className="flex items-start gap-4">
        <nav
          aria-label={copy.title}
          className="w-52 shrink-0 rounded-lg border border-[var(--sdk-color-border)] p-2"
          data-application-config-sections
        >
          {APPLICATION_CONFIG_GROUPS.map((group) => (
            <div className="mb-3 last:mb-0" data-application-config-group={group.id} key={group.id}>
              <p className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--sdk-color-text-muted)]">
                {groupLabel(group.id)}
              </p>
              <ul className="space-y-1">
                {group.sectionIds.map((id) => {
                  const Icon = SECTION_ICONS[id];
                  const active = id === section;
                  return (
                    <li key={id}>
                      <Button
                        aria-current={active ? "page" : undefined}
                        className="w-full justify-start"
                        data-application-config-section={id}
                        onClick={() => onSelectSection?.(id)}
                        size="sm"
                        type="button"
                        variant={active ? "secondary" : "ghost"}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {sectionLabel(id)}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <main className="min-w-0 flex-1">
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
        </main>
      </div>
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
  section,
}: {
  applicationId: string;
  deployAppId?: string;
  integrationService?: ApplicationIntegrationService;
  issuer?: ApplicationAccessTokenIssuer;
  loadRecord?: ApplicationConfigRecordLoader;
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

      <div className="divide-y divide-[var(--sdk-color-border)] rounded-lg border border-[var(--sdk-color-border)]">
        <ChannelRow
          checked={draft.personalLoginEnabled}
          disabled={saving}
          hint={copy.personalLoginHint}
          id="application-config-personal-login"
          label={copy.personalLogin}
          onChange={(value) => toggle({ personalLoginEnabled: value })}
        />
        <ChannelRow
          checked={draft.enterpriseLoginEnabled}
          disabled={saving}
          hint={copy.enterpriseLoginHint}
          id="application-config-enterprise-login"
          label={copy.enterpriseLogin}
          onChange={(value) => toggle({ enterpriseLoginEnabled: value })}
        />
        <ChannelRow
          checked={draft.personalRegistrationEnabled}
          disabled={saving}
          hint={copy.personalRegistrationHint}
          id="application-config-personal-registration"
          label={copy.personalRegistration}
          onChange={(value) => toggle({ personalRegistrationEnabled: value })}
        />
        <ChannelRow
          checked={draft.enterpriseRegistrationEnabled}
          disabled={saving}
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
    <div>
      <h2 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">{title}</h2>
      <p className="text-sm text-[var(--sdk-color-text-muted)]">{description}</p>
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
  const [linkedKey, setLinkedKey] = useState<string | null>(null);
  const [linkedResolved, setLinkedResolved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void resolveService()
      .listCatalogs()
      .then((catalogs) => {
        if (cancelled) {
          return;
        }
        const linked = deployAppId
          ? catalogs.find((catalog) => catalog.appId === deployAppId)
          : undefined;
        setLinkedKey(linked?.catalogKey ?? null);
        if (linked) {
          setSelectedKey(linked.catalogKey);
        }
        setLinkedResolved(true);
      })
      .catch(() => {
        if (!cancelled) {
          setLinkedResolved(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deployAppId, resolveService]);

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
      {linkedResolved && !linkedKey ? (
        <StatusNotice tone="warning">{copy.noCatalogLinked}</StatusNotice>
      ) : null}
      <DownloadManagementPage
        initialCatalogKey={selectedKey}
        onSelectCatalog={setSelectedKey}
        service={service}
      />
    </section>
  );
}
