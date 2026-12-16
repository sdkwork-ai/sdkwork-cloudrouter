import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  CheckCircle2,
  CircleDot,
  Globe2,
  ImageIcon,
  Landmark,
  Link2,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
  StatusNotice,
  Switch,
  Textarea,
} from "@sdkwork/ui-pc-react";

import { useApplicationCatalogMessages } from "../i18n";
import type { ApplicationConfigMessages } from "../types/application-config";
import {
  DEFAULT_APPLICATION_RUNTIME,
  getApplicationRuntimeService,
  validateApplicationRuntimeForm,
  type ApplicationRuntimeField,
  type ApplicationRuntimeForm,
  type ApplicationRuntimeService,
} from "../services/application-runtime";

type RuntimeCopy = ApplicationConfigMessages["runtime"];

/**
 * Application runtime settings section.
 *
 * Edits the public runtime document `GET /app/v3/api/system/app/runtime`
 * serves for the current application deployment: name, logo/icon/favicon,
 * brand colors, ICP/public-security filing information, SEO metadata and
 * support/legal links, plus optional feature switches such as membership
 * commerce. The switches live in the same public runtime document so clients
 * can hide navigation and stop offering a disabled feature without a second
 * configuration request.
 *
 * The section is composed as a product-grade settings workspace:
 * - a live brand preview (page mark, browser tab, footer filing) driven by
 *   the unsaved draft so the operator sees the result before saving;
 * - grouped cards for identity, filing, SEO and legal links;
 * - inline validation on the offending field, anchored by `aria-describedby`;
 * - a sticky action bar with dirty state, discard, reload and save (Ctrl/⌘+S).
 *
 * The section consumes an injected service in tests; production resolves the
 * shared backend-SDK-backed `application-runtime` service. It never builds an
 * SDK client or a raw HTTP request itself.
 */
export function ApplicationRuntimeConfigSection({
  appId,
  onDirtyChange,
  service,
}: {
  /** Product application key (the deploy application's slug) whose settings are edited. */
  appId: string;
  /** Reports whether the editor currently has unsaved changes to its host. */
  onDirtyChange?: (dirty: boolean) => void;
  service?: ApplicationRuntimeService;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.applicationConfig.runtime;
  const serviceRef = useRef(service);
  serviceRef.current = service;
  const resolveService = useCallback(
    () => serviceRef.current ?? getApplicationRuntimeService(),
    [],
  );

  const [form, setForm] = useState<ApplicationRuntimeForm | null>(null);
  const [saved, setSaved] = useState<ApplicationRuntimeForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "danger"; text: string }>();
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    void resolveService()
      .retrieve(appId)
      .then((loaded) => {
        if (cancelled) {
          return;
        }
        setForm(loaded);
        setSaved(loaded);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setLoadError(true);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [appId, reloadToken, resolveService]);

  const issue = form ? validateApplicationRuntimeForm(form) : null;
  const dirty = form !== null && saved !== null && JSON.stringify(form) !== JSON.stringify(saved);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(
    () => () => {
      onDirtyChange?.(false);
    },
    [onDirtyChange],
  );

  useEffect(() => {
    if (!dirty) {
      return undefined;
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const update = useCallback((patch: Partial<ApplicationRuntimeForm>) => {
    setForm((current) => (current ? { ...current, ...patch } : current));
    setNotice(undefined);
  }, []);

  const handleDiscard = useCallback(() => {
    if (!saved) {
      return;
    }
    setForm(saved);
    setNotice(undefined);
  }, [saved]);

  const handleSave = useCallback(async () => {
    if (!form || !saved || !dirty || issue) {
      return;
    }
    setSaving(true);
    setNotice(undefined);
    try {
      const next = await resolveService().save(appId, form, saved);
      setForm(next);
      setSaved(next);
      setNotice({ text: copy.saved, tone: "success" });
    } catch {
      setNotice({ text: copy.saveError, tone: "danger" });
    } finally {
      setSaving(false);
    }
  }, [appId, copy.saveError, copy.saved, dirty, form, issue, resolveService, saved]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "s") {
        return;
      }
      if (!form || !saved || !dirty || issue || saving) {
        return;
      }
      event.preventDefault();
      void handleSave();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dirty, form, handleSave, issue, saved, saving]);

  if (loading) {
    return <RuntimeSectionSkeleton label={copy.loading} />;
  }

  if (loadError || !form || !saved) {
    return (
      <section className="space-y-3" data-application-config-runtime>
        <SectionHeading description={copy.description} title={copy.title} />
        <StatusNotice tone="danger">{copy.loadError}</StatusNotice>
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

  const errorFor = (field: ApplicationRuntimeField): string | undefined =>
    issue?.field === field ? copy.validation[issue.reason] : undefined;

  return (
    <section aria-busy={saving} className="space-y-4" data-application-config-runtime>
      <SectionHeading description={copy.description} title={copy.title} />
      <div className="flex items-start gap-2 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-subtle)] bg-[var(--sdk-color-surface-panel)] px-3 py-2 text-xs leading-5 text-[var(--sdk-color-text-secondary)]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--sdk-color-state-info)]" />
        <span data-application-runtime-scope>{copy.scopeNote}</span>
      </div>

      <div aria-live="polite">
        {notice ? <StatusNotice tone={notice.tone}>{notice.text}</StatusNotice> : null}
      </div>

      <RuntimePreview copy={copy} form={form} />

      <RuntimeCard
        description={copy.identityDescription}
        icon={Palette}
        title={copy.identityHeading}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <ConfigField
            error={errorFor("siteName")}
            id="application-runtime-site-name"
            label={copy.appName}
            onChange={(value) => update({ siteName: value })}
            placeholder={copy.appNamePlaceholder}
            required
            value={form.siteName}
          />
          <ConfigField
            error={errorFor("shortName")}
            id="application-runtime-short-name"
            label={copy.shortName}
            onChange={(value) => update({ shortName: value })}
            value={form.shortName}
          />
          <div className="sm:col-span-2">
            <ConfigField
              error={errorFor("description")}
              hint={`${form.description.length} / 4096`}
              id="application-runtime-description"
              label={copy.descriptionField}
              multiline
              onChange={(value) => update({ description: value })}
              placeholder={copy.descriptionPlaceholder}
              rows={2}
              value={form.description}
            />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <MediaUrlField
            clearLabel={copy.clearMedia}
            error={errorFor("logoUrl")}
            id="application-runtime-logo-url"
            label={copy.logoUrl}
            onChange={(value) => update({ logoUrl: value })}
            placeholder={copy.mediaUrlPlaceholder}
            value={form.logoUrl}
          />
          <MediaUrlField
            clearLabel={copy.clearMedia}
            error={errorFor("iconUrl")}
            id="application-runtime-icon-url"
            label={copy.iconUrl}
            onChange={(value) => update({ iconUrl: value })}
            placeholder={copy.mediaUrlPlaceholder}
            value={form.iconUrl}
          />
          <MediaUrlField
            clearLabel={copy.clearMedia}
            error={errorFor("faviconUrl")}
            id="application-runtime-favicon-url"
            label={copy.faviconUrl}
            onChange={(value) => update({ faviconUrl: value })}
            placeholder={copy.mediaUrlPlaceholder}
            value={form.faviconUrl}
          />
        </div>
        <p className="text-xs leading-5 text-[var(--sdk-color-text-muted)]">{copy.mediaHint}</p>

        <div className="grid gap-3 sm:grid-cols-2">
          <ColorField
            error={errorFor("brandColor")}
            id="application-runtime-brand-color"
            label={copy.brandColor}
            onChange={(value) => update({ brandColor: value })}
            pickerLabel={copy.colorPicker}
            value={form.brandColor}
          />
          <ColorField
            error={errorFor("accentColor")}
            id="application-runtime-accent-color"
            label={copy.accentColor}
            onChange={(value) => update({ accentColor: value })}
            pickerLabel={copy.colorPicker}
            value={form.accentColor}
          />
        </div>
        <p className="text-xs leading-5 text-[var(--sdk-color-text-muted)]">{copy.colorHint}</p>
      </RuntimeCard>

      <RuntimeCard description={copy.filingDescription} icon={Landmark} title={copy.filingHeading}>
        <div className="grid gap-3 sm:grid-cols-2">
          <ConfigField
            error={errorFor("icpRecordNumber")}
            id="application-runtime-icp-number"
            label={copy.icpRecordNumber}
            onChange={(value) => update({ icpRecordNumber: value })}
            placeholder={copy.icpRecordNumberPlaceholder}
            value={form.icpRecordNumber}
          />
          <ConfigField
            error={errorFor("icpRecordUrl")}
            id="application-runtime-icp-url"
            label={copy.icpRecordUrl}
            onChange={(value) => update({ icpRecordUrl: value })}
            placeholder={copy.icpRecordUrlPlaceholder}
            value={form.icpRecordUrl}
          />
          <ConfigField
            error={errorFor("policeRecordNumber")}
            id="application-runtime-police-number"
            label={copy.policeRecordNumber}
            onChange={(value) => update({ policeRecordNumber: value })}
            placeholder={copy.policeRecordNumberPlaceholder}
            value={form.policeRecordNumber}
          />
          <ConfigField
            error={errorFor("policeRecordUrl")}
            id="application-runtime-police-url"
            label={copy.policeRecordUrl}
            onChange={(value) => update({ policeRecordUrl: value })}
            placeholder={copy.policeRecordUrlPlaceholder}
            value={form.policeRecordUrl}
          />
        </div>
      </RuntimeCard>

      <RuntimeCard icon={Search} title={copy.seoHeading}>
        <div className="grid gap-3 sm:grid-cols-2">
          <ConfigField
            error={errorFor("seoTitle")}
            hint={`${form.seoTitle.length} / 255`}
            id="application-runtime-seo-title"
            label={copy.seoTitle}
            onChange={(value) => update({ seoTitle: value })}
            value={form.seoTitle}
          />
          <div className="sm:col-span-2">
            <ConfigField
              error={errorFor("seoDescription")}
              hint={`${form.seoDescription.length} / 4096`}
              id="application-runtime-seo-description"
              label={copy.seoDescription}
              multiline
              onChange={(value) => update({ seoDescription: value })}
              rows={2}
              value={form.seoDescription}
            />
          </div>
        </div>
      </RuntimeCard>

      <RuntimeCard icon={Link2} title={copy.linksHeading}>
        <div className="grid gap-3 sm:grid-cols-2">
          <ConfigField
            error={errorFor("supportUrl")}
            id="application-runtime-support-url"
            label={copy.supportUrl}
            onChange={(value) => update({ supportUrl: value })}
            value={form.supportUrl}
          />
          <ConfigField
            error={errorFor("docsUrl")}
            id="application-runtime-docs-url"
            label={copy.docsUrl}
            onChange={(value) => update({ docsUrl: value })}
            value={form.docsUrl}
          />
          <ConfigField
            error={errorFor("privacyUrl")}
            id="application-runtime-privacy-url"
            label={copy.privacyUrl}
            onChange={(value) => update({ privacyUrl: value })}
            value={form.privacyUrl}
          />
          <ConfigField
            error={errorFor("termsUrl")}
            id="application-runtime-terms-url"
            label={copy.termsUrl}
            onChange={(value) => update({ termsUrl: value })}
            value={form.termsUrl}
          />
          <div className="sm:col-span-2">
            <ConfigField
              error={errorFor("footerCopyright")}
              id="application-runtime-copyright"
              label={copy.footerCopyright}
              onChange={(value) => update({ footerCopyright: value })}
              value={form.footerCopyright}
            />
          </div>
        </div>
      </RuntimeCard>

      <RuntimeCard
        description={copy.featuresDescription}
        icon={SlidersHorizontal}
        title={copy.featuresHeading}
      >
        <div className="flex items-start justify-between gap-4 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-subtle)] bg-[var(--sdk-color-surface-panel)] px-3 py-3">
          <div className="min-w-0 space-y-1">
            <label
              className="text-sm font-medium text-[var(--sdk-color-text-primary)]"
              htmlFor="application-runtime-membership-enabled"
            >
              {copy.membershipEnabled}
            </label>
            <p
              className="text-xs leading-5 text-[var(--sdk-color-text-muted)]"
              id="application-runtime-membership-enabled-hint"
            >
              {copy.membershipEnabledHint}
            </p>
          </div>
          <Switch
            aria-describedby="application-runtime-membership-enabled-hint"
            checked={form.membershipEnabled}
            id="application-runtime-membership-enabled"
            onCheckedChange={(checked) => update({ membershipEnabled: checked })}
          />
        </div>
      </RuntimeCard>

      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-elevated)] px-4 py-3 ${
          dirty || saving
            ? "sticky bottom-3 z-10 shadow-[var(--sdk-shadow-md)]"
            : "shadow-[var(--sdk-shadow-sm)]"
        }`}
        data-application-runtime-actions
      >
        <div aria-live="polite" className="flex min-w-0 items-center gap-2 text-xs">
          {dirty ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--sdk-color-state-warning)]">
              <CircleDot className="h-3.5 w-3.5" />
              {copy.unsavedChanges}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[var(--sdk-color-text-muted)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--sdk-color-state-success)]" />
              {copy.unchanged}
            </span>
          )}
          {issue ? (
            <span className="hidden truncate text-[var(--sdk-color-state-danger)] sm:inline">
              · {fieldLabel(issue.field, copy)}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            disabled={saving || !dirty}
            onClick={handleDiscard}
            size="sm"
            title={copy.discard}
            type="button"
            variant="ghost"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {copy.discard}
          </Button>
          <Button
            disabled={saving || dirty}
            onClick={() => setReloadToken((token) => token + 1)}
            size="sm"
            title={dirty ? copy.unsavedChanges : copy.reload}
            type="button"
            variant="outline"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {copy.reload}
          </Button>
          <Button
            disabled={saving || !!issue || !dirty}
            loading={saving}
            onClick={() => void handleSave()}
            size="sm"
            title={copy.saveShortcut}
            type="button"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? copy.saving : copy.save}
          </Button>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- primitives -------------------------------- */

function ConfigField({
  error,
  hint,
  id,
  label,
  multiline = false,
  onChange,
  placeholder,
  required = false,
  rows = 2,
  value,
}: {
  error?: string;
  hint?: string;
  id: string;
  label: string;
  multiline?: boolean;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  rows?: number;
  value: string;
}) {
  const describedBy =
    [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <Field invalid={Boolean(error)} required={required}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {multiline ? (
        <Textarea
          aria-describedby={describedBy}
          aria-invalid={Boolean(error)}
          id={id}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={rows}
          value={value}
        />
      ) : (
        <Input
          aria-describedby={describedBy}
          aria-invalid={Boolean(error)}
          id={id}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          value={value}
        />
      )}
      {hint ? (
        <p
          className="text-right text-[11px] tabular-nums text-[var(--sdk-color-text-muted)]"
          id={`${id}-hint`}
        >
          {hint}
        </p>
      ) : null}
      {error ? (
        <FieldError id={`${id}-error`} role="alert">
          {error}
        </FieldError>
      ) : null}
    </Field>
  );
}

function MediaUrlField({
  clearLabel,
  error,
  id,
  label,
  onChange,
  placeholder,
  value,
}: {
  clearLabel: string;
  error?: string;
  id: string;
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  const trimmed = value.trim();
  const clearActionLabel = `${clearLabel} ${label}`;
  return (
    <Field invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div
        className={
          error
            ? "flex items-center gap-1.5 rounded-[var(--sdk-radius-field)] border border-[var(--sdk-color-state-danger)] bg-[var(--sdk-color-surface-canvas)] px-2"
            : "flex items-center gap-1.5 rounded-[var(--sdk-radius-field)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-canvas)] px-2 transition-colors focus-within:border-[var(--sdk-color-border-focus)]"
        }
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[var(--sdk-radius-control)] bg-[var(--sdk-color-surface-panel-muted)]">
          {trimmed ? (
            <img alt="" className="h-full w-full object-contain" src={trimmed} />
          ) : (
            <ImageIcon className="h-3.5 w-3.5 text-[var(--sdk-color-text-muted)]" />
          )}
        </span>
        <Input
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={Boolean(error)}
          className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          id={id}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          value={value}
        />
        {trimmed ? (
          <Button
            aria-label={clearActionLabel}
            className="h-7 w-7 shrink-0"
            onClick={() => onChange("")}
            size="icon"
            title={clearActionLabel}
            type="button"
            variant="ghost"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        ) : null}
      </div>
      {error ? (
        <FieldError id={`${id}-error`} role="alert">
          {error}
        </FieldError>
      ) : null}
    </Field>
  );
}

function ColorField({
  error,
  id,
  label,
  onChange,
  pickerLabel,
  value,
}: {
  error?: string;
  id: string;
  label: string;
  onChange: (value: string) => void;
  pickerLabel: string;
  value: string;
}) {
  const trimmed = value.trim();
  const valid = /^#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?$/u.test(trimmed);
  const pickerValue = valid ? normalizeHexForPicker(trimmed) : normalizeHexForPicker(DEFAULT_APPLICATION_RUNTIME.brandColor);
  return (
    <Field invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <span
          className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)]"
          title={pickerLabel}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ background: valid ? trimmed : "transparent" }}
          />
          <input
            aria-label={`${label} · ${pickerLabel}`}
            className="h-full w-full cursor-pointer opacity-0"
            onChange={(event) => onChange(event.target.value)}
            type="color"
            value={pickerValue}
          />
        </span>
        <Input
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={Boolean(error)}
          className="font-mono"
          id={id}
          onChange={(event) => onChange(event.target.value)}
          value={value}
        />
      </div>
      {error ? (
        <FieldError id={`${id}-error`} role="alert">
          {error}
        </FieldError>
      ) : null}
    </Field>
  );
}

function RuntimeCard({
  children,
  description,
  icon: Icon,
  title,
}: {
  children: ReactNode;
  description?: string;
  icon: typeof Palette;
  title: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-3 space-y-0 p-5 pb-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--sdk-radius-control)] bg-[var(--sdk-color-brand-primary-soft)] text-[var(--sdk-color-brand-primary)]">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 space-y-0.5">
          <CardTitle className="text-sm">{title}</CardTitle>
          {description ? (
            <CardDescription className="text-xs leading-5">{description}</CardDescription>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-5 pt-2">{children}</CardContent>
    </Card>
  );
}

function RuntimePreview({ copy, form }: { copy: RuntimeCopy; form: ApplicationRuntimeForm }) {
  const brand = safeColor(form.brandColor, DEFAULT_APPLICATION_RUNTIME.brandColor);
  const accent = safeColor(form.accentColor, DEFAULT_APPLICATION_RUNTIME.accentColor);
  const name = form.siteName.trim() || copy.previewNoName;
  const description = form.description.trim() || copy.previewNoDescription;
  const shortName = form.shortName.trim();
  const logoSrc = [form.logoUrl, form.iconUrl, form.faviconUrl]
    .map((value) => value.trim())
    .find(Boolean);
  const faviconSrc = form.faviconUrl.trim() || form.iconUrl.trim();
  const title = form.seoTitle.trim() || name;
  const seoDescription = form.seoDescription.trim() || description;
  const icp = form.icpRecordNumber.trim();
  const police = form.policeRecordNumber.trim();

  return (
    <div
      className="relative overflow-hidden rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] p-5 shadow-[var(--sdk-shadow-sm)] sm:p-6"
      data-application-runtime-preview
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `radial-gradient(circle at 100% 0%, color-mix(in srgb, ${accent} 14%, transparent), transparent 42%), linear-gradient(135deg, color-mix(in srgb, ${brand} 7%, var(--sdk-color-surface-panel)), var(--sdk-color-surface-panel) 62%)`,
        }}
      />
      <div className="relative space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--sdk-color-text-muted)]">
            <Sparkles className="h-3 w-3" />
            {copy.preview}
          </p>
          <Badge className="border border-[var(--sdk-color-border-subtle)] bg-[var(--sdk-color-surface-panel)] text-[10px] font-medium text-[var(--sdk-color-text-secondary)]">
            {copy.previewLive}
          </Badge>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] shadow-[var(--sdk-shadow-sm)]">
            {logoSrc ? (
              <img alt="" className="h-full w-full object-contain p-1.5" src={logoSrc} />
            ) : (
              <span className="text-xl font-semibold" style={{ color: brand }}>
                {initialOf(name)}
              </span>
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <h3 className="truncate text-lg font-semibold tracking-tight text-[var(--sdk-color-text-primary)]">
              {name}
            </h3>
            <p className="line-clamp-2 text-sm text-[var(--sdk-color-text-secondary)]">{description}</p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {shortName ? <Badge>{shortName}</Badge> : null}
              <ColorValue color={brand} value={form.brandColor.trim() || brand} />
              <ColorValue color={accent} value={form.accentColor.trim() || accent} />
            </div>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-3 shadow-[var(--sdk-shadow-sm)]">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sdk-color-text-muted)]">
              <Globe2 className="h-3 w-3" />
              {copy.previewBrowser}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className="flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-[3px]"
                style={{ background: faviconSrc ? "transparent" : brand }}
              >
                {faviconSrc ? <img alt="" className="h-full w-full object-contain" src={faviconSrc} /> : null}
              </span>
              <p className="truncate text-xs font-medium text-[var(--sdk-color-text-primary)]">{title}</p>
            </div>
            <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 text-[var(--sdk-color-text-muted)]">
              {seoDescription}
            </p>
            <div className="mt-2 flex items-center gap-1.5 rounded-full border border-[var(--sdk-color-border-subtle)] bg-[var(--sdk-color-surface-panel-muted)] px-2.5 py-1 text-[10px] text-[var(--sdk-color-text-muted)]">
              <ShieldCheck className="h-3 w-3 shrink-0 text-[var(--sdk-color-state-success)]" />
              <span className="truncate">https://app.example.com</span>
            </div>
          </div>

          <div className="rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-3 shadow-[var(--sdk-shadow-sm)]">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--sdk-color-text-muted)]">
              <Landmark className="h-3 w-3" />
              {copy.previewFooter}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--sdk-color-text-secondary)]">
              {icp ? <span>{icp}</span> : null}
              {police ? <span>{police}</span> : null}
              {!icp && !police ? (
                <span className="text-[var(--sdk-color-text-muted)]">{copy.previewNoFiling}</span>
              ) : null}
            </div>
            <p className="mt-2 line-clamp-1 text-[10px] text-[var(--sdk-color-text-muted)]">
              {form.footerCopyright.trim()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ColorValue({ color, value }: { color: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--sdk-color-text-muted)]">
      <span
        aria-hidden="true"
        className="inline-block h-3 w-3 rounded-full border border-[var(--sdk-color-border-default)]"
        style={{ background: color }}
      />
      <span className="font-mono">{value}</span>
    </span>
  );
}

function RuntimeSectionSkeleton({ label }: { label: string }) {
  return (
    <section aria-busy="true" className="space-y-4" data-application-config-runtime>
      <span className="sr-only">{label}</span>
      <div className="space-y-2">
        <div className="h-4 w-44 animate-pulse rounded bg-[var(--sdk-color-surface-panel-muted)]" />
        <div className="h-3 w-96 max-w-full animate-pulse rounded bg-[var(--sdk-color-surface-panel-muted)]" />
      </div>
      <div className="h-48 animate-pulse rounded-[var(--sdk-radius-panel)] bg-[var(--sdk-color-surface-panel-muted)]" />
      {[0, 1, 2].map((index) => (
        <div
          className="h-40 animate-pulse rounded-[var(--sdk-radius-panel)] bg-[var(--sdk-color-surface-panel-muted)]"
          key={index}
        />
      ))}
    </section>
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

function initialOf(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toUpperCase() : "A";
}

/** A CSS color is only rendered when it matches the accepted hex grammar. */
function safeColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  return /^#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?$/u.test(trimmed) ? trimmed : fallback;
}

/** `<input type="color">` only accepts the six-digit `#rrggbb` form. */
function normalizeHexForPicker(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/u.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return /^#[0-9a-f]{6}$/u.test(trimmed) ? trimmed : DEFAULT_APPLICATION_RUNTIME.brandColor;
}

function fieldLabel(field: ApplicationRuntimeField, copy: RuntimeCopy): string {
  switch (field) {
    case "siteName":
      return copy.appName;
    case "shortName":
      return copy.shortName;
    case "description":
      return copy.descriptionField;
    case "logoUrl":
      return copy.logoUrl;
    case "iconUrl":
      return copy.iconUrl;
    case "faviconUrl":
      return copy.faviconUrl;
    case "brandColor":
      return copy.brandColor;
    case "accentColor":
      return copy.accentColor;
    case "icpRecordNumber":
      return copy.icpRecordNumber;
    case "icpRecordUrl":
      return copy.icpRecordUrl;
    case "policeRecordNumber":
      return copy.policeRecordNumber;
    case "policeRecordUrl":
      return copy.policeRecordUrl;
    case "seoTitle":
      return copy.seoTitle;
    case "seoDescription":
      return copy.seoDescription;
    case "supportUrl":
      return copy.supportUrl;
    case "docsUrl":
      return copy.docsUrl;
    case "privacyUrl":
      return copy.privacyUrl;
    case "termsUrl":
      return copy.termsUrl;
    case "footerCopyright":
      return copy.footerCopyright;
    case "membershipEnabled":
      return copy.membershipEnabled;
  }
}
