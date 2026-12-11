import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Download, KeyRound, RefreshCw, SlidersHorizontal } from "lucide-react";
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
  APPLICATION_CONFIG_SECTION_IDS,
  isApplicationConfigSectionId,
  type ApplicationConfigSectionId,
  type ApplicationLoginPolicyDraft,
  type ApplicationLoginPolicyRecord,
} from "../types/application-config";

/** Route pattern the host mount registers for this page. */
export const APPLICATION_CONFIGURATION_ROUTE = "/admin/applications/:appId/configuration/:section?";
/** Query parameter carrying the Deployments application id (catalog link key). */
export const APPLICATION_CONFIGURATION_DEPLOY_APP_QUERY = "app";

const SECTION_ICONS: Record<ApplicationConfigSectionId, typeof KeyRound> = {
  "login-verification": KeyRound,
  downloads: Download,
};

/**
 * Per-application configuration page.
 *
 * The shell is a left sidebar of configuration sections so new sections join
 * `APPLICATION_CONFIG_SECTION_IDS` and render here without touching the row
 * entry point or the host route. Two sections ship today:
 *
 * - **Login verification** edits the IAM-owned channel switches
 *   (`iam_application_login_policy`) through the application-login-policy
 *   service — the same table the IAM login entry enforces.
 * - **Downloads** embeds the Deployments download catalog editor, preselected
 *   to the catalog linked to this application when one exists.
 *
 * `applicationId` is the IAM deploy-application anchor (what credential entry
 * resolves); `deployAppId` is the Deployments application id the download
 * catalog links to. The row entry carries both (anchor in the path, deploy id
 * in the `app` query parameter) because the two platforms key applications
 * differently.
 */
export function ApplicationConfigPage({
  applicationId,
  deployAppId,
  downloadService,
  loginPolicyService,
  onOpenDownloadsPage,
  onSelectSection,
  section,
}: {
  applicationId: string;
  deployAppId?: string;
  downloadService?: DownloadCatalogAdminService;
  loginPolicyService?: ApplicationLoginPolicyService;
  /** Open the standalone downloads route for the linked catalog, when known. */
  onOpenDownloadsPage?: (catalogKey?: string) => void;
  onSelectSection?: (section: ApplicationConfigSectionId) => void;
  section: ApplicationConfigSectionId;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig;
  const navigate = useNavigate();

  const sectionLabel = (id: ApplicationConfigSectionId): string =>
    id === "login-verification" ? copy.sections.loginVerification : copy.sections.downloads;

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
          <ul className="space-y-1">
            {APPLICATION_CONFIG_SECTION_IDS.map((id) => {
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
        </nav>

        <main className="min-w-0 flex-1">
          {section === "login-verification" ? (
            <LoginVerificationSection
              applicationId={applicationId}
              service={loginPolicyService}
            />
          ) : (
            <DownloadsSection
              deployAppId={deployAppId}
              onOpenDownloadsPage={onOpenDownloadsPage}
              service={downloadService}
            />
          )}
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
