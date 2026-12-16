import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, GitBranch, KeyRound, MessageCircle, Rocket, Server, Smartphone } from "lucide-react";
import { Button, StatusNotice } from "@sdkwork/ui-pc-react";

import { AppSourceRemixDrawer } from "../components/AppSourceRemixDrawer";
import { ApplicationIntegrationDrawer } from "../components/ApplicationIntegrationDrawer";
import { ApplicationUpdateDialog } from "../components/ApplicationUpdateDialog";
import { ApplicationUpdateReleasesDrawer } from "../components/ApplicationUpdateReleasesDrawer";
import { useApplicationCatalogMessages } from "../i18n";
import {
  issueApplicationAccessToken,
  isApplicationTokenForbidden,
  isApplicationTokenUnavailable,
} from "../services/application-catalog";
import { getApplicationIntegrationService } from "../services/application-integrations";
import { resolveApplicationIntegrationSurface } from "../services/application-integration-requirements";
import type {
  ApplicationAccessToken,
  ApplicationAccessTokenIssuer,
  ApplicationCatalogContext,
  ApplicationRecord,
} from "../types/application-catalog";
import type {
  ApplicationIntegrationKind,
  ApplicationIntegrationService,
} from "../types/application-integrations";

/**
 * Record-driven configuration sections.
 *
 * These sections edit Deploy/IAM state that hangs off the whole application
 * record (channel bindings, update ledger, source, delegated tokens), so the
 * configuration shell resolves the record once and hands it down. The
 * drawers/dialogs are the very components the application list opens from its
 * row menu — the configuration page unifies *entry*, it does not fork their
 * editing logic.
 */

export interface ApplicationConfigRecordContext {
  context: ApplicationCatalogContext;
  record: ApplicationRecord;
}

/** Loads the deploy record (and catalog context) for the configured application. */
export type ApplicationConfigRecordLoader = () => Promise<ApplicationConfigRecordContext | undefined>;

/* ------------------------------ access token ------------------------------ */

export function AccessTokenConfigSection({
  context,
  issuer,
  record,
}: {
  context: ApplicationCatalogContext;
  issuer?: ApplicationAccessTokenIssuer;
  record: ApplicationRecord;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.accessTokenSection;
  const drawerCopy = messages.accessToken;
  const issuerRef = useRef(issuer);
  issuerRef.current = issuer;

  const [token, setToken] = useState<ApplicationAccessToken>();
  const [issuing, setIssuing] = useState(false);
  const [errorText, setErrorText] = useState<string>();
  const [copied, setCopied] = useState(false);

  const handleIssue = useCallback(async () => {
    setIssuing(true);
    setErrorText(undefined);
    setCopied(false);
    try {
      const issued = await (issuerRef.current ?? issueApplicationAccessToken)(context, record);
      setToken(issued);
    } catch (error) {
      setErrorText(
        isApplicationTokenForbidden(error)
          ? drawerCopy.forbidden
          : isApplicationTokenUnavailable(error)
            ? drawerCopy.unavailable
            : drawerCopy.error,
      );
    } finally {
      setIssuing(false);
    }
  }, [context, drawerCopy.error, drawerCopy.forbidden, drawerCopy.unavailable, record]);

  const handleCopy = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      await navigator.clipboard.writeText(token.accessToken);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }, [token]);

  return (
    <section className="space-y-4" data-application-config-access-token>
      <SectionHeading description={copy.description} title={messages.applicationConfig.sections.accessToken} />
      {errorText ? <StatusNotice tone="danger">{errorText}</StatusNotice> : null}

      {!token ? (
        <Button disabled={issuing} onClick={() => void handleIssue()} size="sm" type="button">
          <KeyRound className="h-3.5 w-3.5" />
          {issuing ? copy.issuing : copy.issue}
        </Button>
      ) : (
        <div className="space-y-3 rounded-lg border border-[var(--sdk-color-border-default)] p-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[var(--sdk-color-text-muted)]">{copy.tokenLabel}</p>
            <code className="block select-all break-all font-mono text-xs text-[var(--sdk-color-text-primary)]">
              {token.accessToken}
            </code>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs text-[var(--sdk-color-text-muted)]">
            {token.expiresAt ? (
              <>
                <dt>{copy.expiresAt}</dt>
                <dd>{token.expiresAt}</dd>
              </>
            ) : null}
            {token.sessionId ? (
              <>
                <dt>{copy.sessionId}</dt>
                <dd className="font-mono">{token.sessionId}</dd>
              </>
            ) : null}
            {token.appId ? (
              <>
                <dt>{messages.accessToken.appId}</dt>
                <dd className="font-mono">{token.appId}</dd>
              </>
            ) : null}
          </dl>
          <p className="text-xs text-[var(--sdk-color-text-muted)]">{copy.securityNote}</p>
          <div className="flex gap-2">
            <Button onClick={() => void handleCopy()} size="sm" type="button" variant="outline">
              {copied ? copy.copied : copy.copy}
            </Button>
            <Button onClick={() => setToken(undefined)} size="sm" type="button" variant="ghost">
              {copy.hide}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------- integrations ------------------------------ */

export function IntegrationsConfigSection({
  onRecordSaved,
  record,
  service,
}: {
  onRecordSaved?: (metadata: Record<string, unknown>) => void;
  record: ApplicationRecord;
  service?: ApplicationIntegrationService;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.integrationsSection;
  const serviceRef = useRef(service);
  serviceRef.current = service;

  const [openKind, setOpenKind] = useState<ApplicationIntegrationKind | null>(null);
  const [saved, setSaved] = useState(false);

  const surface = resolveApplicationIntegrationSurface(record.kind);
  const entries: Array<{
    icon: typeof MessageCircle;
    kind: ApplicationIntegrationKind;
    label: string;
  }> = [];
  if (surface.channelKinds.includes("official-account")) {
    entries.push({
      icon: MessageCircle,
      kind: "official-account",
      label: messages.integrations.actions.officialAccount,
    });
  }
  if (surface.channelKinds.includes("mini-program")) {
    entries.push({
      icon: Smartphone,
      kind: "mini-program",
      label: messages.integrations.actions.miniProgram,
    });
  }
  if (surface.paymentApplies) {
    entries.push({
      icon: CreditCard,
      kind: "payment",
      label: messages.integrations.actions.payment,
    });
  }

  return (
    <section className="space-y-4" data-application-config-integrations>
      <SectionHeading
        description={copy.description}
        title={messages.applicationConfig.sections.integrations}
      />
      {saved ? <StatusNotice tone="success">{copy.saved}</StatusNotice> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        {entries.map((entry) => {
          const Icon = entry.icon;
          return (
            <Button
              className="justify-start"
              data-application-config-integration={entry.kind}
              key={entry.kind}
              onClick={() => {
                setSaved(false);
                setOpenKind(entry.kind);
              }}
              type="button"
              variant="outline"
            >
              <Icon className="h-4 w-4" />
              {entry.label}
            </Button>
          );
        })}
      </div>
      {openKind ? (
        <ApplicationIntegrationDrawer
          application={record}
          deployApplications={[record]}
          kind={openKind}
          messages={messages}
          onClose={() => setOpenKind(null)}
          onSaved={(result) => {
            onRecordSaved?.(result.metadata);
            setOpenKind(null);
            setSaved(true);
          }}
          service={serviceRef.current ?? getApplicationIntegrationService()}
        />
      ) : null}
    </section>
  );
}

/* ---------------------------------- updates --------------------------------- */

export function UpdatesConfigSection({ record }: { record: ApplicationRecord }) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.updatesSection;
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [releasesOpen, setReleasesOpen] = useState(false);

  const dialogApp = { id: record.id, kind: record.kind, name: record.name };

  return (
    <section className="space-y-4" data-application-config-updates>
      <SectionHeading
        description={copy.description}
        title={messages.applicationConfig.sections.updates}
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setUpdatesOpen(true)} size="sm" type="button">
          <Rocket className="h-3.5 w-3.5" />
          {copy.openUpdates}
        </Button>
        <Button onClick={() => setReleasesOpen(true)} size="sm" type="button" variant="outline">
          {copy.openReleases}
        </Button>
      </div>
      <ApplicationUpdateDialog
        app={dialogApp}
        messages={messages.appUpdate}
        onClose={() => setUpdatesOpen(false)}
        onOpenReleases={() => {
          setUpdatesOpen(false);
          setReleasesOpen(true);
        }}
        open={updatesOpen}
      />
      <ApplicationUpdateReleasesDrawer
        app={dialogApp}
        messages={messages.appUpdate}
        onClose={() => setReleasesOpen(false)}
        open={releasesOpen}
      />
    </section>
  );
}

/* --------------------------------- deployment -------------------------------- */

export function DeploymentConfigSection({ record }: { record: ApplicationRecord }) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.deploymentSection;
  const navigate = useNavigate();

  const rows: Array<[string, string | undefined]> = [
    [copy.fields.name, record.name],
    [copy.fields.kind, record.kind],
    [copy.fields.environment, record.environment],
    [copy.fields.status, record.status],
    [copy.fields.organization, record.organizationId],
    [copy.fields.identityStatus, record.identityStatus],
    [copy.fields.reference, record.reference],
    [copy.fields.applicationId, record.deployApplicationId],
    [copy.fields.updatedAt, record.updatedAt],
  ];

  return (
    <section className="space-y-4" data-application-config-deployment>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <SectionHeading
          description={copy.description}
          title={messages.applicationConfig.sections.deployment}
        />
        <Server className="h-4 w-4 text-[var(--sdk-color-text-muted)]" />
      </div>
      <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 rounded-lg border border-[var(--sdk-color-border-default)] p-4 text-sm">
        {rows.map(([label, value]) => (
          <div className="contents" key={label}>
            <dt className="text-[var(--sdk-color-text-muted)]">{label}</dt>
            <dd className="min-w-0 truncate font-medium text-[var(--sdk-color-text-primary)]">
              {value || "-"}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => navigate(`/admin/applications/deploy/${encodeURIComponent(record.id)}`)}
          size="sm"
          type="button"
        >
          {copy.openDetail}
        </Button>
        <Button
          onClick={() =>
            navigate(`/admin/applications/deploy/${encodeURIComponent(record.id)}/history`)}
          size="sm"
          type="button"
          variant="outline"
        >
          {copy.openHistory}
        </Button>
      </div>
    </section>
  );
}

/* ------------------------------- source & remix ------------------------------ */

export function SourceRemixConfigSection({ record }: { record: ApplicationRecord }) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.sourceSection;
  const [open, setOpen] = useState(false);

  return (
    <section className="space-y-4" data-application-config-source>
      <SectionHeading
        description={copy.description}
        title={messages.applicationConfig.sections.sourceRemix}
      />
      <Button onClick={() => setOpen(true)} size="sm" type="button">
        <GitBranch className="h-3.5 w-3.5" />
        {copy.openSource}
      </Button>
      {open ? (
        <AppSourceRemixDrawer
          application={record}
          messages={messages}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </section>
  );
}

/* ---------------------------------- shared ---------------------------------- */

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
