import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { Globe2 } from "lucide-react";
import {
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  Field,
  FieldLabel,
  Input,
  Label,
  StatusNotice,
  Switch,
} from "@sdkwork/ui-pc-react";

import { useApplicationCatalogMessages } from "../i18n";
import {
  getApplicationSsoLoginPolicyService,
  isApplicationSsoPolicyConflict,
  isApplicationSsoPolicyForbidden,
  isApplicationSsoPolicyUnavailable,
  type ApplicationSsoLoginPolicyService,
} from "../services/application-sso-login-policy";
import type {
  ApplicationSsoLoginPolicyDraft,
  ApplicationSsoLoginPolicyRecord,
} from "../types/application-config";

type LoadState =
  | { status: "loading" }
  | { error: unknown; status: "error" }
  | { record: ApplicationSsoLoginPolicyRecord; status: "ready" };

interface Notice {
  tone: "success" | "danger" | "warning";
  text: string;
}

function draftFromRecord(
  record: ApplicationSsoLoginPolicyRecord,
): ApplicationSsoLoginPolicyDraft {
  return {
    ssoLoginEnabled: record.ssoLoginEnabled,
    ssoLoginOrigin: record.ssoLoginOrigin ?? "",
  };
}

export interface ApplicationSsoLoginSettingsPanelProps {
  applicationId: string;
  environment: string;
  /** Suppress the panel heading when a Drawer already supplies it. */
  embedded?: boolean;
  onSaved?: (record: ApplicationSsoLoginPolicyRecord) => void;
  /** Test/extension seam; the generated IAM backend client is the default. */
  service?: ApplicationSsoLoginPolicyService;
}

/**
 * Environment-scoped SSO login switch and trusted SSO login origin.
 *
 * The panel is shared by the application list action (inside a Drawer) and the
 * Admin application detail page. Both read and write the same IAM resource.
 */
export function ApplicationSsoLoginSettingsPanel({
  applicationId,
  environment,
  embedded = false,
  onSaved,
  service,
}: ApplicationSsoLoginSettingsPanelProps) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.sso;
  const originInputId = useId();
  const switchId = useId();
  const resolveService = useMemo(
    () => service ?? getApplicationSsoLoginPolicyService(),
    [service],
  );
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
  const [draft, setDraft] = useState<ApplicationSsoLoginPolicyDraft | null>(null);
  const [notice, setNotice] = useState<Notice>();
  const [saving, setSaving] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadState({ status: "loading" });
    setNotice(undefined);
    void resolveService
      .retrieve(applicationId, environment)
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
  }, [applicationId, environment, reloadToken, resolveService]);

  const applySaved = useCallback(
    (saved: ApplicationSsoLoginPolicyRecord) => {
      setLoadState({ record: saved, status: "ready" });
      setDraft(draftFromRecord(saved));
      setNotice({ text: copy.saved, tone: "success" });
      onSaved?.(saved);
    },
    [copy.saved, onSaved],
  );

  const handleSave = useCallback(async () => {
    if (loadState.status !== "ready" || !draft) {
      return;
    }
    if (draft.ssoLoginEnabled && draft.ssoLoginOrigin.trim() === "") {
      setNotice({ text: copy.originRequired, tone: "danger" });
      return;
    }
    setSaving(true);
    setNotice(undefined);
    try {
      const saved = await resolveService.save(
        applicationId,
        environment,
        draft,
        loadState.record.revision,
      );
      applySaved(saved);
    } catch (error: unknown) {
      if (isApplicationSsoPolicyConflict(error)) {
        setReloadToken((token) => token + 1);
        setNotice({ text: copy.conflict, tone: "warning" });
      } else if (isApplicationSsoPolicyForbidden(error)) {
        setNotice({ text: copy.saveErrorForbidden, tone: "danger" });
      } else {
        setNotice({ text: copy.saveError, tone: "danger" });
      }
    } finally {
      setSaving(false);
    }
  }, [applicationId, applySaved, copy, draft, environment, loadState, resolveService]);

  const heading = embedded ? null : (
    <div className="space-y-1">
      <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--sdk-color-text-primary)]">
        <Globe2 className="h-4 w-4" />
        {copy.title}
      </h2>
      <p className="max-w-3xl text-sm leading-6 text-[var(--sdk-color-text-secondary)]">
        {copy.description}
      </p>
    </div>
  );

  if (loadState.status === "loading") {
    return (
      <section className="space-y-3" data-application-sso-settings>
        {heading}
        <p className="text-sm text-[var(--sdk-color-text-secondary)]">{copy.loading}</p>
      </section>
    );
  }

  if (loadState.status === "error") {
    const failure = isApplicationSsoPolicyForbidden(loadState.error)
      ? copy.loadErrorForbidden
      : isApplicationSsoPolicyUnavailable(loadState.error)
        ? copy.loadErrorUnavailable
        : copy.loadError;
    return (
      <section className="space-y-3" data-application-sso-settings>
        {heading}
        <StatusNotice tone="danger">{failure}</StatusNotice>
        <Button
          onClick={() => setReloadToken((token) => token + 1)}
          size="sm"
          type="button"
          variant="outline"
        >
          {copy.reload}
        </Button>
      </section>
    );
  }

  const record = loadState.record;
  const enabled = draft?.ssoLoginEnabled ?? record.ssoLoginEnabled;
  return (
    <section className="space-y-4" data-application-sso-settings>
      {heading}
      {notice ? <StatusNotice tone={notice.tone}>{notice.text}</StatusNotice> : null}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] p-4">
        <div className="space-y-1">
          <Label htmlFor={switchId}>{copy.enabledLabel}</Label>
          <p className="max-w-2xl text-xs leading-5 text-[var(--sdk-color-text-secondary)]">
            {copy.enabledHint}
          </p>
        </div>
        <Switch
          checked={enabled}
          disabled={saving}
          id={switchId}
          onCheckedChange={(checked) => {
            setDraft((current) => ({
              ssoLoginEnabled: checked,
              ssoLoginOrigin: current?.ssoLoginOrigin ?? record.ssoLoginOrigin ?? "",
            }));
            setNotice(undefined);
          }}
        />
      </div>
      <Field className="space-y-2">
        <FieldLabel htmlFor={originInputId}>{copy.originLabel}</FieldLabel>
        <Input
          autoComplete="off"
          disabled={saving}
          id={originInputId}
          inputMode="url"
          onChange={(event) => {
            const value = event.target.value;
            setDraft((current) => ({
              ssoLoginEnabled: current?.ssoLoginEnabled ?? record.ssoLoginEnabled,
              ssoLoginOrigin: value,
            }));
            setNotice(undefined);
          }}
          placeholder={copy.originPlaceholder}
          spellCheck={false}
          value={draft?.ssoLoginOrigin ?? record.ssoLoginOrigin ?? ""}
        />
        <p className="text-xs leading-5 text-[var(--sdk-color-text-secondary)]">
          {copy.originHint}
        </p>
      </Field>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--sdk-color-text-secondary)]">
        <span>{record.configured ? copy.configuredBadge : copy.defaultBadge}</span>
        <span>{copy.revisionLabel}: {record.revision}</span>
        {record.updatedAt ? <span>{copy.updatedLabel}: {record.updatedAt}</span> : null}
      </div>
      {record.ssoAuthorityId ? (
        <p className="text-xs leading-5 text-[var(--sdk-color-text-secondary)]">
          {copy.authorityLabel}: <span className="font-mono">{record.ssoAuthorityId}</span>
          {record.ssoAuthorityRevision
            ? ` · ${record.ssoAuthorityRevision}`
            : null}
        </p>
      ) : null}
      <div className="space-y-1 text-xs leading-5 text-[var(--sdk-color-text-secondary)]">
        <p>{copy.localDefaultNote}</p>
        <p>{copy.noRevokeNote}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={saving}
          onClick={() => void handleSave()}
          type="button"
        >
          {saving ? copy.saving : copy.save}
        </Button>
        <Button
          disabled={saving}
          onClick={() => setReloadToken((token) => token + 1)}
          type="button"
          variant="outline"
        >
          {copy.reload}
        </Button>
      </div>
    </section>
  );
}

export interface ApplicationSsoSettingsDrawerProps {
  applicationId: string;
  appName: string;
  environment: string;
  onClose: () => void;
  onSaved?: (record: ApplicationSsoLoginPolicyRecord) => void;
  service?: ApplicationSsoLoginPolicyService;
}

/** Row-action entry into the same SSO settings used by the detail page. */
export function ApplicationSsoSettingsDrawer({
  applicationId,
  appName,
  environment,
  onClose,
  onSaved,
  service,
}: ApplicationSsoSettingsDrawerProps) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.sso;
  return (
    <Drawer
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      open
    >
      <DrawerContent size="md">
        <DrawerHeader>
          <DrawerTitle className="flex items-center gap-2">
            <Globe2 className="h-4 w-4" />
            {copy.title}
          </DrawerTitle>
          <DrawerDescription>{appName}</DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-4">
          <ApplicationSsoLoginSettingsPanel
            applicationId={applicationId}
            embedded
            environment={environment}
            onSaved={onSaved}
            service={service}
          />
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
