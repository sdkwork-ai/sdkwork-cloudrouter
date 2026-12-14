import { useEffect, useMemo, useState } from "react";
import { Download, Link2, RefreshCw } from "lucide-react";
import {
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusNotice,
} from "@sdkwork/ui-pc-react";

import type { ApplicationCatalogMessages } from "../i18n";
import { formatDateTime } from "../services/format";
import {
  getAppDownloadProfileService,
  isAppDownloadProfileForbidden,
  isAppDownloadProfileUnavailable,
  type AppDownloadProfileService,
} from "../services/app-download-profile";
import {
  MINIPROGRAM_PLATFORM_CODES,
  validateAppDownloadProfileInput,
  type AppDownloadProfile,
  type AppDownloadProfileInput,
  type AppDownloadProfileIssue,
  type MiniProgramPlatformCode,
} from "../types/app-download-profile";

/** Radix Select cannot carry an empty-string value, so "unnamed" gets a token. */
const PLATFORM_NONE = "__none__";

type LoadState =
  | { status: "loading" }
  | { error: unknown; status: "error" }
  | { profile: AppDownloadProfile; status: "ready" };

export interface AppDownloadSettingsDrawerProps {
  appId: string;
  appName: string;
  messages: ApplicationCatalogMessages;
  onClose: () => void;
  /** Called after a successful save so the host list can announce it. */
  onSaved?: (profile: AppDownloadProfile) => void;
  /** Test/extension seam; the generated appstore backend client is the default. */
  service?: AppDownloadProfileService;
}

/**
 * Download settings of one App Store application.
 *
 * The two scan targets here are what the storefront download detail page
 * (`/app/{appId}`) encodes into the mobile-app and mini-program codes. They are
 * operator input owned by appstore: the console reads and replaces them through
 * the generated App Store backend client and never persists a local copy.
 */
export function AppDownloadSettingsDrawer({
  appId,
  appName,
  messages,
  onClose,
  onSaved,
  service,
}: AppDownloadSettingsDrawerProps) {
  const copy = messages.downloadSettings;
  const resolveService = useMemo(
    () => service ?? getAppDownloadProfileService(),
    [service],
  );
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [form, setForm] = useState<AppDownloadProfileInput>({
    mobileAppQrUrl: "",
    miniprogramQrUrl: "",
    miniprogramPlatformCode: "",
  });
  const [issues, setIssues] = useState<AppDownloadProfileIssue[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<unknown>();
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    setIssues([]);
    setSaveError(undefined);
    void resolveService
      .retrieve(appId)
      .then((profile) => {
        if (cancelled) {
          return;
        }
        setState({ profile, status: "ready" });
        setForm({
          mobileAppQrUrl: profile.mobileAppQrUrl ?? "",
          miniprogramQrUrl: profile.miniprogramQrUrl ?? "",
          miniprogramPlatformCode: profile.miniprogramPlatformCode ?? "",
        });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({ error, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appId, reloadToken, resolveService]);

  const submit = async () => {
    const nextIssues = validateAppDownloadProfileInput(form);
    setIssues(nextIssues);
    if (nextIssues.length > 0) {
      return;
    }
    setSubmitting(true);
    setSaveError(undefined);
    try {
      const profile = await resolveService.save(appId, form);
      onSaved?.(profile);
      onClose();
    } catch (error: unknown) {
      setSaveError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const issueFor = (field: keyof AppDownloadProfileInput): string | undefined => {
    const issue = issues.find((entry) => entry.field === field);
    return issue ? copy.issues[issue.code] : undefined;
  };
  const profile = state.status === "ready" ? state.profile : undefined;
  const statusText = !profile || profile.version === 0
    ? copy.status.neverConfigured
    : copy.status.updatedAtTemplate
      .replace("{updatedAt}", formatDateTime(profile.updatedAt))
      .replace("{updatedBy}", profile.updatedBy ?? "-");

  return (
    <Drawer
      onOpenChange={(open) => {
        if (!open && !submitting) {
          onClose();
        }
      }}
      open
    >
      <DrawerContent size="md">
        <DrawerHeader>
          <DrawerTitle className="flex items-center gap-2">
            <Download className="h-4 w-4" />
            {copy.title}
          </DrawerTitle>
          <DrawerDescription>
            {appName} · {copy.description}
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-4">
          <div className="rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel-muted)] p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--sdk-color-text-muted)]">
              {copy.detailPathLabel}
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-xs text-[var(--sdk-color-text-primary)]">
              <Link2 className="h-3.5 w-3.5 shrink-0" />
              {`/app/${appId}`}
            </p>
            <p className="mt-1 text-[11px] text-[var(--sdk-color-text-muted)]">{copy.detailPathHint}</p>
            <p className="mt-2 text-[11px] text-[var(--sdk-color-text-muted)]">{statusText}</p>
          </div>

          {state.status === "loading" ? (
            <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.actions.loading}</p>
          ) : state.status === "error" ? (
            <StatusNotice tone="danger">
              <span className="flex flex-wrap items-center gap-3">
                <span>
                  {isAppDownloadProfileForbidden(state.error)
                    ? copy.errors.forbidden
                    : isAppDownloadProfileUnavailable(state.error)
                      ? copy.errors.unavailable
                      : copy.errors.load}
                </span>
                <Button
                  onClick={() => setReloadToken((token) => token + 1)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {copy.actions.retry}
                </Button>
              </span>
            </StatusNotice>
          ) : (
            <>
              <Field>
                <FieldLabel htmlFor="download-mobile-app-qr">
                  {copy.fields.mobileAppQrUrl.label}
                </FieldLabel>
                <Input
                  aria-invalid={issueFor("mobileAppQrUrl") !== undefined}
                  id="download-mobile-app-qr"
                  onChange={(event) =>
                    setForm((current) => ({ ...current, mobileAppQrUrl: event.target.value }))
                  }
                  placeholder={copy.fields.mobileAppQrUrl.placeholder}
                  value={form.mobileAppQrUrl}
                />
                <p className="mt-1 text-[11px] text-[var(--sdk-color-text-muted)]">
                  {issueFor("mobileAppQrUrl") ?? copy.fields.mobileAppQrUrl.hint}
                </p>
              </Field>

              <Field>
                <FieldLabel htmlFor="download-miniprogram-qr">
                  {copy.fields.miniprogramQrUrl.label}
                </FieldLabel>
                <Input
                  aria-invalid={issueFor("miniprogramQrUrl") !== undefined}
                  id="download-miniprogram-qr"
                  onChange={(event) =>
                    setForm((current) => ({ ...current, miniprogramQrUrl: event.target.value }))
                  }
                  placeholder={copy.fields.miniprogramQrUrl.placeholder}
                  value={form.miniprogramQrUrl}
                />
                <p className="mt-1 text-[11px] text-[var(--sdk-color-text-muted)]">
                  {issueFor("miniprogramQrUrl") ?? copy.fields.miniprogramQrUrl.hint}
                </p>
              </Field>

              <Field>
                <FieldLabel>{copy.fields.miniprogramPlatformCode.label}</FieldLabel>
                <Select
                  onValueChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      miniprogramPlatformCode:
                        value === PLATFORM_NONE ? "" : (value as MiniProgramPlatformCode),
                    }))
                  }
                  value={form.miniprogramPlatformCode || PLATFORM_NONE}
                >
                  <SelectTrigger aria-label={copy.fields.miniprogramPlatformCode.label}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={PLATFORM_NONE}>
                      {copy.fields.miniprogramPlatformCode.none}
                    </SelectItem>
                    {MINIPROGRAM_PLATFORM_CODES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {copy.fields.miniprogramPlatformCode.options[code]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-1 text-[11px] text-[var(--sdk-color-text-muted)]">
                  {issueFor("miniprogramPlatformCode") ??
                    copy.fields.miniprogramPlatformCode.label}
                </p>
              </Field>
            </>
          )}

          {saveError ? (
            <StatusNotice tone="danger">
              {isAppDownloadProfileForbidden(saveError)
                ? copy.errors.forbidden
                : isAppDownloadProfileUnavailable(saveError)
                  ? copy.errors.unavailable
                  : copy.errors.save}
            </StatusNotice>
          ) : null}

        </DrawerBody>
        <DrawerFooter>
          <Button disabled={submitting} onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button
            disabled={submitting || state.status !== "ready"}
            onClick={() => void submit()}
            type="button"
          >
            {submitting ? copy.actions.saving : copy.actions.save}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
