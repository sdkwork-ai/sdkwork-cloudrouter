import { useEffect, useRef, useState, type ReactNode } from "react";
import { FileArchive, Upload } from "lucide-react";
import {
  formatCloudRouterUploadBytes,
  useCloudRouterUpload,
} from "@sdkwork/cloudroutes-pc-commons/runtime";
import {
  Button,
  Input,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  StatusNotice,
} from "@sdkwork/ui-pc-react";

import type { DownloadCatalogMessages } from "../types/download-catalog-messages";
import type {
  DownloadAppOption,
  DownloadCardDraft,
  DownloadCardRecord,
  DownloadCatalogDraft,
  DownloadCatalogIssue,
  DownloadChannelOption,
  DownloadItemDraft,
  DownloadItemRecord,
  DownloadSourceKind,
  DownloadSurfaceKind,
  DownloadUpdateDraft,
} from "../types/download-catalog";
import {
  DOWNLOAD_ARCHITECTURES,
  DOWNLOAD_CHANNELS,
  DOWNLOAD_PLATFORMS,
  DOWNLOAD_PRIMARY_STRATEGIES,
  DOWNLOAD_SURFACE_PRESETS,
  DOWNLOAD_UPDATE_PROVIDERS,
  downloadSurfaceSupportsPlatform,
} from "../types/download-catalog";
import {
  emptyCardDraft,
  emptyCatalogDraft,
  emptyItemDraft,
  emptyUpdateDraft,
  validateCardDraft,
  validateCatalogDraft,
  validateItemDraft,
  validateUpdateDraft,
} from "../services/download-catalog-admin";
import { templateMessage } from "../services/message-template";

const INSTALLER_EXTENSIONS = [
  ".exe",
  ".msi",
  ".msix",
  ".dmg",
  ".pkg",
  ".deb",
  ".rpm",
  ".appimage",
  ".snap",
  ".tar",
  ".tar.gz",
  ".tgz",
  ".zip",
  ".apk",
  ".aab",
  ".ipa",
  ".hap",
];

const INSTALLER_ACCEPT = INSTALLER_EXTENSIONS.join(",");

const selectClassName = [
  "h-9 w-full rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)]",
  "bg-[var(--sdk-color-surface-panel)] px-3 text-sm text-[var(--sdk-color-text-primary)]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)]",
].join(" ");

const textareaClassName = [
  "min-h-20 w-full rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)]",
  "bg-[var(--sdk-color-surface-panel)] px-3 py-2 text-sm text-[var(--sdk-color-text-primary)]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)]",
].join(" ");

interface DialogBaseProps {
  busy: boolean;
  error?: string | undefined;
  messages: DownloadCatalogMessages;
  onClose: () => void;
}

function ValidationNotice({
  issues,
  messages,
}: {
  issues: readonly DownloadCatalogIssue[];
  messages: DownloadCatalogMessages;
}) {
  if (issues.length === 0) {
    return null;
  }
  return (
    <StatusNotice tone="danger">
      <ul className="list-disc space-y-1 pl-4">
        {issues.map((issue, index) => (
          <li key={`${issue.code}-${issue.field}-${index}`}>
            {messages.validation[issue.code]}
          </li>
        ))}
      </ul>
    </StatusNotice>
  );
}

function DialogField({
  children,
  hint,
  label,
  required = false,
}: {
  children: ReactNode;
  hint?: string;
  label: string;
  required?: boolean;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-[var(--sdk-color-text-primary)]">
        {label}
        {required ? <span className="ml-0.5 text-[var(--sdk-color-state-danger)]">*</span> : null}
      </span>
      {children}
      {hint ? (
        <span className="block text-[11px] leading-4 text-[var(--sdk-color-text-muted)]">{hint}</span>
      ) : null}
    </label>
  );
}

function CheckField({
  checked,
  disabled = false,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={[
        "inline-flex items-center gap-2 text-xs text-[var(--sdk-color-text-secondary)]",
        disabled ? "opacity-60" : "",
      ].join(" ")}
    >
      <input
        checked={checked}
        className="h-4 w-4 rounded border-[var(--sdk-color-border-default)]"
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      {label}
    </label>
  );
}

/* ------------------------------- catalog form ------------------------------ */

export function DownloadCatalogEditorDialog({
  apps,
  busy,
  currentCatalogKey,
  error,
  existingCatalogKeys,
  initial,
  messages,
  mode,
  onClose,
  onSubmit,
  open,
}: DialogBaseProps & {
  apps: readonly DownloadAppOption[];
  currentCatalogKey?: string;
  existingCatalogKeys?: readonly string[];
  initial?: DownloadCatalogDraft | undefined;
  mode: "create" | "edit";
  onSubmit: (draft: DownloadCatalogDraft) => void;
  open: boolean;
}) {
  const copy = messages;
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [draft, setDraft] = useState<DownloadCatalogDraft>(emptyCatalogDraft);
  const [issues, setIssues] = useState<DownloadCatalogIssue[]>([]);

  useEffect(() => {
    if (open) {
      setDraft(initialRef.current ?? emptyCatalogDraft());
      setIssues([]);
    }
  }, [open]);

  const patch = (value: Partial<DownloadCatalogDraft>) =>
    setDraft((current) => ({ ...current, ...value }));

  const submit = () => {
    const nextIssues = validateCatalogDraft(draft, {
      ...(currentCatalogKey ? { currentCatalogKey } : {}),
      ...(existingCatalogKeys ? { existingCatalogKeys } : {}),
    });
    setIssues(nextIssues);
    if (nextIssues.length === 0) {
      onSubmit(draft);
    }
  };

  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="md">
        <ModalHeader>
          <ModalTitle>
            {mode === "create" ? copy.dialogs.createCatalog : copy.dialogs.editCatalog}
          </ModalTitle>
          <ModalDescription>
            {mode === "create" ? copy.descriptions.createCatalog : copy.descriptions.editCatalog}
          </ModalDescription>
        </ModalHeader>
        <ModalBody className="space-y-4">
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <ValidationNotice issues={issues} messages={copy} />
          <div className="grid gap-3 sm:grid-cols-2">
            <DialogField label={copy.fields.catalogKey} required>
              <Input
                disabled={mode === "edit" || busy}
                onChange={(event) => patch({ catalogKey: event.target.value })}
                placeholder="birdcoder-desktop"
                value={draft.catalogKey}
              />
            </DialogField>
            <DialogField label={copy.fields.defaultChannel}>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => patch({
                  defaultChannelKey: event.target.value as DownloadCatalogDraft["defaultChannelKey"],
                })}
                value={draft.defaultChannelKey}
              >
                {DOWNLOAD_CHANNELS.map((channel) => (
                  <option key={channel} value={channel}>{copy.channels[channel]}</option>
                ))}
              </select>
            </DialogField>
            <DialogField label={copy.fields.productKey} required>
              <Input
                disabled={busy}
                onChange={(event) => patch({ productKey: event.target.value })}
                placeholder="birdcoder"
                value={draft.productKey}
              />
            </DialogField>
            <DialogField label={copy.fields.productName} required>
              <Input
                disabled={busy}
                onChange={(event) => patch({ productName: event.target.value })}
                placeholder="BirdCoder"
                value={draft.productName}
              />
            </DialogField>
            <DialogField label={copy.fields.productVersion} required>
              <Input
                disabled={busy}
                onChange={(event) => patch({ productVersion: event.target.value })}
                placeholder="1.4.0"
                value={draft.productVersion}
              />
            </DialogField>
            <DialogField
              hint={mode === "edit" && draft.appId
                ? copy.fields.linkedAppLocked
                : copy.fields.linkedAppHint}
              label={copy.fields.linkedApp}
            >
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => patch({ appId: event.target.value })}
                value={draft.appId}
              >
                <option value="">{copy.fields.linkedAppPlaceholder}</option>
                {apps.map((app) => (
                  <option key={app.id} value={app.id}>
                    {app.name}{app.slug ? ` · ${app.slug}` : ""}
                  </option>
                ))}
                {draft.appId && !apps.some((app) => app.id === draft.appId) ? (
                  <option value={draft.appId}>{draft.appId}</option>
                ) : null}
              </select>
            </DialogField>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button disabled={busy} onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button disabled={busy} onClick={submit} type="button">
            {busy ? copy.actions.saving : copy.actions.save}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* -------------------------------- card form -------------------------------- */

export function DownloadCardEditorDialog({
  busy,
  currentCardKey,
  error,
  existingCards,
  initial,
  messages,
  mode,
  onClose,
  onSubmit,
  open,
}: DialogBaseProps & {
  currentCardKey?: string;
  existingCards: readonly DownloadCardRecord[];
  initial?: DownloadCardDraft | undefined;
  mode: "create" | "edit";
  onSubmit: (draft: DownloadCardDraft) => void;
  open: boolean;
}) {
  const copy = messages;
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [draft, setDraft] = useState<DownloadCardDraft>(() => emptyCardDraft());
  const [issues, setIssues] = useState<DownloadCatalogIssue[]>([]);

  useEffect(() => {
    if (open) {
      setDraft(initialRef.current ?? emptyCardDraft());
      setIssues([]);
    }
  }, [open]);

  const patch = (value: Partial<DownloadCardDraft>) =>
    setDraft((current) => ({ ...current, ...value }));

  const submit = () => {
    const nextIssues = validateCardDraft(draft, {
      existingCards,
      ...(currentCardKey ? { currentCardKey } : {}),
    });
    setIssues(nextIssues);
    if (nextIssues.length === 0) {
      onSubmit(draft);
    }
  };

  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="md">
        <ModalHeader>
          <ModalTitle>{mode === "create" ? copy.dialogs.addCard : copy.dialogs.editCard}</ModalTitle>
          <ModalDescription>{copy.cards.description}</ModalDescription>
        </ModalHeader>
        <ModalBody className="space-y-4">
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <ValidationNotice issues={issues} messages={copy} />
          <div className="grid gap-3 sm:grid-cols-2">
            <DialogField label={copy.fields.cardKey} required>
              <Input
                disabled={mode === "edit" || busy}
                onChange={(event) => patch({ cardKey: event.target.value })}
                placeholder="desktop"
                value={draft.cardKey}
              />
            </DialogField>
            <DialogField label={copy.fields.cardTitle} required>
              <Input
                disabled={busy}
                onChange={(event) => patch({ title: event.target.value })}
                placeholder="Desktop"
                value={draft.title}
              />
            </DialogField>
            <DialogField label={copy.fields.surfaceKind}>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => patch({ kind: event.target.value })}
                value={draft.kind}
              >
                {DOWNLOAD_SURFACE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {copy.surfaceKinds[preset.id]}
                  </option>
                ))}
                {draft.kind && !DOWNLOAD_SURFACE_PRESETS.some((preset) => preset.id === draft.kind) ? (
                  <option value={draft.kind}>{draft.kind}</option>
                ) : null}
              </select>
            </DialogField>
            <DialogField label={copy.fields.primaryStrategy}>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => patch({
                  primaryStrategy: event.target.value as DownloadCardDraft["primaryStrategy"],
                })}
                value={draft.primaryStrategy}
              >
                {DOWNLOAD_PRIMARY_STRATEGIES.map((strategy) => (
                  <option key={strategy} value={strategy}>
                    {copy.primaryStrategies[strategy]}
                  </option>
                ))}
              </select>
            </DialogField>
            <DialogField label={copy.fields.badge}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ badge: event.target.value })}
                placeholder="Recommended"
                value={draft.badge}
              />
            </DialogField>
            <DialogField label={copy.fields.sortOrder}>
              <Input
                disabled={busy}
                inputMode="numeric"
                onChange={(event) => patch({ sortOrder: event.target.value })}
                value={draft.sortOrder}
              />
            </DialogField>
            <DialogField label={copy.fields.icon}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ icon: event.target.value })}
                placeholder="monitor"
                value={draft.icon}
              />
            </DialogField>
            <DialogField label={copy.fields.tone}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ tone: event.target.value })}
                placeholder="brand"
                value={draft.tone}
              />
            </DialogField>
          </div>
          <DialogField label={copy.fields.cardDescription}>
            <textarea
              className={textareaClassName}
              disabled={busy}
              onChange={(event) => patch({ description: event.target.value })}
              value={draft.description}
            />
          </DialogField>
          <CheckField
            checked={draft.hidden}
            label={copy.fields.hidden}
            onChange={(hidden) => patch({ hidden })}
          />
        </ModalBody>
        <ModalFooter>
          <Button disabled={busy} onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button disabled={busy} onClick={submit} type="button">
            {busy ? copy.actions.saving : copy.actions.save}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* -------------------------------- item form -------------------------------- */

export function DownloadItemEditorDialog({
  busy,
  currentItemKey,
  error,
  existingItems,
  initial,
  messages,
  mode,
  onClose,
  onSubmit,
  open,
  surface,
}: DialogBaseProps & {
  currentItemKey?: string;
  existingItems: readonly DownloadItemRecord[];
  initial?: DownloadItemDraft | undefined;
  mode: "create" | "edit";
  onSubmit: (draft: DownloadItemDraft) => void;
  open: boolean;
  surface: DownloadSurfaceKind;
}) {
  const copy = messages;
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [draft, setDraft] = useState<DownloadItemDraft>(() => emptyItemDraft(surface));
  const [issues, setIssues] = useState<DownloadCatalogIssue[]>([]);
  const [uploadError, setUploadError] = useState<string>();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const upload = useCloudRouterUpload({ slot: "site-download-installer" });
  const sourceKindRef = useRef<DownloadSourceKind>("url");
  sourceKindRef.current = draft.sourceKind;
  const uploadRequestRef = useRef(0);

  // Switching the modal's contents or closing it invalidates progress/stalled work
  // from that old form. The upload port is shared with the form's other inputs.
  useEffect(() => {
    uploadRequestRef.current += 1;
    return () => { uploadRequestRef.current += 1; };
  }, [open, surface, draft.sourceKind]);


  useEffect(() => {
    if (open) {
      const initialDraft = initialRef.current ?? emptyItemDraft(surface);
      sourceKindRef.current = initialDraft.sourceKind;
      setDraft(initialDraft);
      setIssues([]);
      setUploadError(undefined);
      upload.reset();
    }
  }, [open, surface]);

  const patch = (value: Partial<DownloadItemDraft>) =>
    setDraft((current) => ({ ...current, ...value }));

  const preset = DOWNLOAD_SURFACE_PRESETS.find((entry) => entry.id === surface)
    ?? DOWNLOAD_SURFACE_PRESETS[DOWNLOAD_SURFACE_PRESETS.length - 1]!;
  const platformOptions = DOWNLOAD_PLATFORMS.filter((platform) =>
    preset.platforms.includes(platform.id)
    || platform.id === draft.platform);
  const platformDefinition = DOWNLOAD_PLATFORMS.find((platform) => platform.id === draft.platform);
  const architectureOptions = platformDefinition?.architectures ?? DOWNLOAD_ARCHITECTURES;
  const resolvedArchitectureOptions = architectureOptions.includes(draft.architecture)
    ? architectureOptions
    : [draft.architecture, ...architectureOptions];

  const changePlatform = (platform: DownloadItemDraft["platform"]) => {
    const definition = DOWNLOAD_PLATFORMS.find((entry) => entry.id === platform);
    const architecture = definition?.architectures.includes(draft.architecture)
      ? draft.architecture
      : definition?.architectures[0] ?? "universal";
    patch({ architecture, platform });
  };

  const uploadInstaller = async (file: File | undefined) => {
    if (!file || busy) {
      return;
    }
    setUploadError(undefined);
    const requestId = ++uploadRequestRef.current;
    if (sourceKindRef.current !== "drive") {
      return;
    }
    const fileName = file.name.toLowerCase();
    if (!INSTALLER_EXTENSIONS.some((extension) => fileName.endsWith(extension))) {
      setUploadError(copy.fields.uploadInvalidType);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }
    let uploaded: Awaited<ReturnType<typeof upload.upload>> | undefined;
    try {
      uploaded = await upload.upload(file);
    } catch {
      // The shared upload hook may reject or expose the failure through its own state.
      // In either case a modal/source change detaches this old result, and its error
      // must neither go unhandled nor leak into the form the operator is editing.
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (requestId !== uploadRequestRef.current || sourceKindRef.current !== "drive") {
      fileInputRef.current?.focus();
      return;
    }
    if (!uploaded) {
      setUploadError(upload.error ?? copy.fields.uploadError);
      return;
    }
    setDraft((current) => ({
      ...current,
      driveNodeId: uploaded.drive.nodeId,
      driveShareToken: uploaded.drive.shareToken ?? "",
      driveSpaceId: uploaded.drive.spaceId,
      fileName: uploaded.file.name,
      ...(current.label.trim() ? {} : { label: uploaded.file.name }),
      sizeBytes: String(uploaded.file.sizeBytes),
      sourceKind: "drive",
    }));
  };

  const changeSourceKind = (kind: DownloadSourceKind) => {
    sourceKindRef.current = kind;
    patch({ sourceKind: kind });
    setUploadError(undefined);
    upload.reset();
    fileInputRef.current?.focus();
  };

  const clearUpload = () => {
    upload.reset();
    setUploadError(undefined);
    patch({
      driveNodeId: "",
      driveShareToken: "",
      driveSpaceId: "",
    });
  };

  const submit = () => {
    const nextIssues = validateItemDraft(draft, {
      existingItems,
      surface,
      ...(currentItemKey ? { currentItemKey } : {}),
    });
    setIssues(nextIssues);
    if (nextIssues.length === 0) {
      onSubmit(draft);
    }
  };

  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="lg">
        <ModalHeader>
          <ModalTitle>{mode === "create" ? copy.dialogs.addItem : copy.dialogs.editItem}</ModalTitle>
          <ModalDescription>
            {mode === "create" ? copy.descriptions.addItem : copy.descriptions.editItem}
          </ModalDescription>
        </ModalHeader>
        <ModalBody className="space-y-4">
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <ValidationNotice issues={issues} messages={copy} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <DialogField label={copy.fields.itemKey} required>
              <Input
                disabled={mode === "edit" || busy}
                onChange={(event) => patch({ itemKey: event.target.value })}
                placeholder="windows-x64"
                value={draft.itemKey}
              />
            </DialogField>
            <DialogField label={copy.fields.platform} required>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => changePlatform(
                  event.target.value as DownloadItemDraft["platform"],
                )}
                value={draft.platform}
              >
                {platformOptions.map((platform) => (
                  <option key={platform.id} value={platform.id}>
                    {copy.platforms[platform.id]}
                    {downloadSurfaceSupportsPlatform(surface, platform.id) ? "" : " ⚠"}
                  </option>
                ))}
              </select>
            </DialogField>
            <DialogField label={copy.fields.architecture} required>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => patch({
                  architecture: event.target.value as DownloadItemDraft["architecture"],
                })}
                value={draft.architecture}
              >
                {resolvedArchitectureOptions.map((architecture) => (
                  <option key={architecture} value={architecture}>
                    {copy.architectures[architecture]}
                  </option>
                ))}
              </select>
            </DialogField>
            <DialogField label={copy.fields.label} required>
              <Input
                disabled={busy}
                onChange={(event) => patch({ label: event.target.value })}
                placeholder="Windows 10/11 (x64)"
                value={draft.label}
              />
            </DialogField>
            <DialogField label={copy.fields.version} required>
              <Input
                disabled={busy}
                onChange={(event) => patch({ version: event.target.value })}
                placeholder="1.4.0"
                value={draft.version}
              />
            </DialogField>
            <DialogField label={copy.fields.releaseTag}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ releaseTag: event.target.value })}
                placeholder="v1.4.0"
                value={draft.releaseTag}
              />
            </DialogField>
            <DialogField label={copy.fields.fileName}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ fileName: event.target.value })}
                placeholder="birdcoder-1.4.0-x64.msi"
                value={draft.fileName}
              />
            </DialogField>
            <DialogField label={copy.fields.sizeBytes}>
              <Input
                disabled={busy}
                inputMode="numeric"
                onChange={(event) => patch({ sizeBytes: event.target.value })}
                placeholder="104857600"
                value={draft.sizeBytes}
              />
            </DialogField>
            <DialogField label={copy.fields.sortOrder}>
              <Input
                disabled={busy}
                inputMode="numeric"
                onChange={(event) => patch({ sortOrder: event.target.value })}
                value={draft.sortOrder}
              />
            </DialogField>
            <DialogField label={copy.fields.checksum}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ checksumSha256: event.target.value })}
                placeholder="64 hex characters"
                value={draft.checksumSha256}
              />
            </DialogField>
            <DialogField label={copy.fields.packageId}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ packageId: event.target.value })}
                value={draft.packageId}
              />
            </DialogField>
            <DialogField label={copy.fields.artifactId}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ artifactId: event.target.value })}
                value={draft.artifactId}
              />
            </DialogField>
          </div>

          <div className="space-y-3 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel-muted)] p-3">
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--sdk-color-text-muted)]">
              {copy.fields.sourceKind}
            </div>
            <div className="flex flex-wrap gap-4">
              {(["url", "drive"] as const).map((sourceKind) => (
                <label
                  className="inline-flex items-center gap-2 text-sm text-[var(--sdk-color-text-primary)]"
                  key={sourceKind}
                >
                  <input
                    checked={draft.sourceKind === sourceKind}
                    disabled={busy}
                    name="download-source-kind"
                    onChange={() => changeSourceKind(sourceKind)}
                    type="radio"
                  />
                  {copy.sourceKinds[sourceKind]}
                </label>
              ))}
            </div>
            {draft.sourceKind === "url" ? (
              <DialogField label={copy.fields.sourceUrl} required={!draft.disabled}>
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ href: event.target.value })}
                  placeholder="https://downloads.example.com/birdcoder-1.4.0-x64.msi"
                  value={draft.href}
                />
              </DialogField>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    disabled={busy || upload.isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {draft.driveNodeId ? copy.fields.uploadReplace : copy.fields.upload}
                  </Button>
                  {draft.driveNodeId ? (
                    <>
                      <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-[var(--sdk-color-text-secondary)]">
                        <FileArchive className="h-3.5 w-3.5 shrink-0" />
                        <span className="max-w-64 truncate font-mono">
                          {draft.fileName || draft.driveNodeId}
                        </span>
                        {draft.sizeBytes ? (
                          <span>
                            · {formatCloudRouterUploadBytes(Number(draft.sizeBytes))}
                          </span>
                        ) : null}
                      </span>
                      <Button
                        disabled={busy || upload.isUploading}
                        onClick={clearUpload}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        {copy.fields.uploadClear}
                      </Button>
                    </>
                  ) : null}
                  <input
                    accept={INSTALLER_ACCEPT}
                    className="hidden"
                    disabled={busy}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      void uploadInstaller(file);
                    }}
                    ref={fileInputRef}
                    type="file"
                  />
                </div>
                <p className="text-[11px] leading-4 text-[var(--sdk-color-text-muted)]">
                  {copy.fields.uploadHint}
                </p>
                {upload.isUploading ? (
                  <p className="text-xs text-[var(--sdk-color-text-muted)]" role="status">
                    {templateMessage(copy.fields.uploading, {
                      percent: String(upload.progress?.percent ?? 0),
                    })}
                  </p>
                ) : null}
                {uploadError || upload.error ? (
                  <p className="text-xs text-[var(--sdk-color-state-danger)]" role="alert">
                    {uploadError ?? upload.error}
                  </p>
                ) : null}
                <div className="grid gap-3 sm:grid-cols-3">
                  <DialogField label={copy.fields.driveSpaceId}>
                    <Input
                      disabled={busy}
                      onChange={(event) => patch({ driveSpaceId: event.target.value })}
                      value={draft.driveSpaceId}
                    />
                  </DialogField>
                  <DialogField label={copy.fields.driveNodeId} required={!draft.disabled}>
                    <Input
                      disabled={busy}
                      onChange={(event) => patch({ driveNodeId: event.target.value })}
                      value={draft.driveNodeId}
                    />
                  </DialogField>
                  <DialogField label={copy.fields.driveShareToken}>
                    <Input
                      disabled={busy}
                      onChange={(event) => patch({ driveShareToken: event.target.value })}
                      value={draft.driveShareToken}
                    />
                  </DialogField>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <CheckField
              checked={draft.primaryAction}
              label={copy.fields.primaryAction}
              onChange={(primaryAction) => patch({ primaryAction })}
            />
            <CheckField
              checked={draft.disabled}
              label={copy.fields.disabled}
              onChange={(disabled) => patch({ disabled })}
            />
            <DialogField label={copy.fields.unavailableLabel}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ unavailableLabel: event.target.value })}
                placeholder="Coming soon"
                value={draft.unavailableLabel}
              />
            </DialogField>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button disabled={busy} onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button disabled={busy} onClick={submit} type="button">
            {busy ? copy.actions.saving : copy.actions.save}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ------------------------------- update form ------------------------------- */

export function DownloadUpdateEditorDialog({
  busy,
  channels,
  error,
  initial,
  messages,
  onClose,
  onSubmit,
  open,
}: DialogBaseProps & {
  channels: readonly DownloadChannelOption[];
  initial?: DownloadUpdateDraft | undefined;
  onSubmit: (draft: DownloadUpdateDraft) => void;
  open: boolean;
}) {
  const copy = messages;
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [draft, setDraft] = useState<DownloadUpdateDraft>(() => emptyUpdateDraft());
  const [issues, setIssues] = useState<DownloadCatalogIssue[]>([]);

  useEffect(() => {
    if (open) {
      setDraft(initialRef.current ?? emptyUpdateDraft());
      setIssues([]);
    }
  }, [open]);

  const patch = (value: Partial<DownloadUpdateDraft>) =>
    setDraft((current) => ({ ...current, ...value }));

  const toggleChannel = (channel: DownloadUpdateDraft["allowedChannels"][number]) => {
    if (draft.enabled && channel === draft.channelKey) {
      return;
    }
    const allowed = draft.allowedChannels.includes(channel)
      ? draft.allowedChannels.filter((entry) => entry !== channel)
      : [...draft.allowedChannels, channel];
    patch({ allowedChannels: allowed });
  };

  const submit = () => {
    const nextIssues = validateUpdateDraft(draft);
    setIssues(nextIssues);
    if (nextIssues.length === 0) {
      onSubmit(draft);
    }
  };

  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="lg">
        <ModalHeader>
          <ModalTitle>{copy.dialogs.configureUpdate}</ModalTitle>
          <ModalDescription>{copy.descriptions.configureUpdate}</ModalDescription>
        </ModalHeader>
        <ModalBody className="space-y-4">
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <ValidationNotice issues={issues} messages={copy} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-end pb-1">
              <CheckField
                checked={draft.enabled}
                label={copy.fields.updateEnabled}
                onChange={(enabled) => patch({ enabled })}
              />
            </div>
            <DialogField label={copy.fields.provider}>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => patch({
                  provider: event.target.value as DownloadUpdateDraft["provider"],
                })}
                value={draft.provider}
              >
                {DOWNLOAD_UPDATE_PROVIDERS.map((provider) => (
                  <option key={provider} value={provider}>{copy.providers[provider]}</option>
                ))}
              </select>
            </DialogField>
            <DialogField label={copy.fields.channelKey}>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => {
                  const channelKey = event.target.value as DownloadUpdateDraft["channelKey"];
                  patch({
                    allowedChannels: draft.allowedChannels.includes(channelKey)
                      ? draft.allowedChannels
                      : [...draft.allowedChannels, channelKey],
                    channelKey,
                  });
                }}
                value={draft.channelKey}
              >
                {DOWNLOAD_CHANNELS.map((channel) => (
                  <option key={channel} value={channel}>{copy.channels[channel]}</option>
                ))}
              </select>
            </DialogField>
            <DialogField label={copy.fields.channelId}>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => patch({ channelId: event.target.value })}
                value={draft.channelId}
              >
                <option value="">—</option>
                {channels.map((channel) => (
                  <option key={channel.id} value={channel.id}>
                    {channel.channelKey}
                    {channel.currentReleaseVersion ? ` · ${channel.currentReleaseVersion}` : ""}
                  </option>
                ))}
                {draft.channelId && !channels.some((channel) => channel.id === draft.channelId) ? (
                  <option value={draft.channelId}>{draft.channelId}</option>
                ) : null}
              </select>
            </DialogField>
            <DialogField label={copy.fields.channelFile}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ channelFile: event.target.value })}
                placeholder="latest.json"
                value={draft.channelFile}
              />
            </DialogField>
            <DialogField label={copy.fields.minimumVersion}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ minimumSupportedVersion: event.target.value })}
                placeholder="1.0.0"
                value={draft.minimumSupportedVersion}
              />
            </DialogField>
            <DialogField label={copy.fields.checkInterval}>
              <Input
                disabled={busy}
                inputMode="numeric"
                onChange={(event) => patch({ checkIntervalMinutes: event.target.value })}
                value={draft.checkIntervalMinutes}
              />
            </DialogField>
            <DialogField label={copy.fields.rollout}>
              <Input
                disabled={busy}
                inputMode="numeric"
                onChange={(event) => patch({ rolloutPercentage: event.target.value })}
                value={draft.rolloutPercentage}
              />
            </DialogField>
            <DialogField label={copy.fields.releaseNotesUrl}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ releaseNotesUrl: event.target.value })}
                placeholder="https://example.com/releases/1.4.0"
                value={draft.releaseNotesUrl}
              />
            </DialogField>
          </div>

          {draft.provider === "generic" ? (
            <DialogField label={copy.fields.feedUrl} required>
              <Input
                disabled={busy}
                onChange={(event) => patch({ feedUrl: event.target.value })}
                placeholder="https://updates.example.com/latest.json"
                value={draft.feedUrl}
              />
            </DialogField>
          ) : null}
          {draft.provider === "github" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <DialogField label={copy.fields.githubOwner} required>
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ githubOwner: event.target.value })}
                  placeholder="sdkwork-ai"
                  value={draft.githubOwner}
                />
              </DialogField>
              <DialogField label={copy.fields.githubRepo} required>
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ githubRepo: event.target.value })}
                  placeholder="sdkwork-cloudrouter"
                  value={draft.githubRepo}
                />
              </DialogField>
            </div>
          ) : null}

          <div className="space-y-2">
            <div className="text-xs font-medium text-[var(--sdk-color-text-primary)]">
              {copy.fields.allowedChannels}
            </div>
            <div className="flex flex-wrap gap-4">
              {DOWNLOAD_CHANNELS.map((channel) => (
                <CheckField
                  checked={draft.allowedChannels.includes(channel)}
                  disabled={draft.enabled && channel === draft.channelKey}
                  key={channel}
                  label={copy.channels[channel]}
                  onChange={() => toggleChannel(channel)}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-5">
            <CheckField
              checked={draft.allowPrerelease}
              label={copy.fields.allowPrerelease}
              onChange={(allowPrerelease) => patch({ allowPrerelease })}
            />
            <CheckField
              checked={draft.allowDowngrade}
              label={copy.fields.allowDowngrade}
              onChange={(allowDowngrade) => patch({ allowDowngrade })}
            />
          </div>
        </ModalBody>
        <ModalFooter>
          <Button disabled={busy} onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button disabled={busy} onClick={submit} type="button">
            {busy ? copy.actions.saving : copy.actions.save}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
