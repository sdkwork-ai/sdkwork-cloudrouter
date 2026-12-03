import { useEffect, useRef, useState, type ReactNode } from "react";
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

import type { AppUpdateMessages } from "../types/app-update-target-messages";
import type {
  AppUpdateChannel,
  AppUpdateDeliveryKind,
  AppUpdateIssue,
  AppUpdatePlatform,
  AppUpdatePublishDraft,
  AppUpdateRolloutDraft,
  AppUpdateTargetDraft,
} from "../types/app-update-target";
import {
  APP_UPDATE_CHANNELS,
  APP_UPDATE_DELIVERY_KINDS,
  APP_UPDATE_PROVIDERS,
  APP_UPDATE_ROLLOUT_STATES,
  appUpdateStandardsFor,
} from "../types/app-update-target";
import {
  emptyTargetDraft,
  validatePublishDraft,
  validateRolloutDraft,
  validateTargetDraft,
} from "../services/app-update-target";

const selectClassName = [
  "h-9 w-full rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)]",
  "bg-[var(--sdk-color-surface-panel)] px-3 text-sm text-[var(--sdk-color-text-primary)]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)]",
].join(" ");

const textareaClassName = [
  "min-h-24 w-full rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)]",
  "bg-[var(--sdk-color-surface-panel)] px-3 py-2 text-sm text-[var(--sdk-color-text-primary)]",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)]",
].join(" ");

interface DialogBaseProps {
  busy: boolean;
  error?: string | undefined;
  messages: AppUpdateMessages;
  onClose: () => void;
}

function ValidationNotice({
  issues,
  messages,
}: {
  issues: readonly AppUpdateIssue[];
  messages: AppUpdateMessages;
}) {
  if (issues.length === 0) {
    return null;
  }
  return (
    <StatusNotice tone="danger">
      <ul className="list-disc space-y-1 pl-4">
        {issues.map((issue, index) => (
          <li key={`${issue.code}-${issue.field}-${index}`}>{messages.validation[issue.code]}</li>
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
      {/*
        The required marker is drawn with CSS content so it stays out of the
        label's text node: a screen reader announces the field's own name, and
        `getByLabelText` in tests matches the field rather than "name*".
      */}
      <span
        className={[
          "block text-xs font-medium text-[var(--sdk-color-text-primary)]",
          required
            ? "after:ml-0.5 after:text-[var(--sdk-color-state-danger)] after:content-['*']"
            : "",
        ].join(" ")}
      >
        {label}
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
  hint,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  hint?: string;
}) {
  return (
    <label
      className={[
        "flex items-start gap-2 text-xs text-[var(--sdk-color-text-secondary)]",
        disabled ? "opacity-60" : "",
      ].join(" ")}
    >
      <input
        checked={checked}
        className="mt-0.5 h-4 w-4 rounded border-[var(--sdk-color-border-default)]"
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      <span className="min-w-0">
        <span className="block">{label}</span>
        {hint ? (
          <span className="block text-[11px] text-[var(--sdk-color-text-muted)]">{hint}</span>
        ) : null}
      </span>
    </label>
  );
}

function DialogSection({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section className="space-y-3 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] p-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--sdk-color-text-muted)]">
        {title}
      </h3>
      {children}
    </section>
  );
}

/* --------------------------- update configuration -------------------------- */

/**
 * Manual update configuration of one target.
 *
 * The dialog writes the facts a client resolves before checking for updates:
 * delivery route, vendor protocol, manifest provider, channel policy, package
 * facts and the rollout/floor policy. Delivery kind drives the offered
 * protocols, and switching it never leaves an incompatible protocol selected.
 */
export function AppUpdateTargetDialog({
  architecture,
  busy,
  error,
  initial,
  messages,
  onClose,
  onSubmit,
  open,
  platform,
}: DialogBaseProps & {
  architecture: string;
  initial?: AppUpdateTargetDraft | undefined;
  onSubmit: (draft: AppUpdateTargetDraft) => void;
  open: boolean;
  platform: AppUpdatePlatform;
}) {
  const copy = messages;
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [draft, setDraft] = useState<AppUpdateTargetDraft>(() => emptyTargetDraft(platform));
  const [issues, setIssues] = useState<AppUpdateIssue[]>([]);

  useEffect(() => {
    if (open) {
      setDraft(initialRef.current ?? emptyTargetDraft(platform));
      setIssues([]);
    }
  }, [open, platform]);

  const patch = (value: Partial<AppUpdateTargetDraft>) =>
    setDraft((current) => ({ ...current, ...value }));

  const standards = appUpdateStandardsFor(platform, draft.deliveryKind);

  const changeDeliveryKind = (deliveryKind: AppUpdateDeliveryKind) => {
    const nextStandards = appUpdateStandardsFor(platform, deliveryKind);
    patch({
      deliveryKind,
      // Keep the operator's protocol when it is still publishable; otherwise
      // move to the pairing's first protocol instead of letting an impossible
      // combination reach the server.
      // Leaving a store delivery also restores the Deploy-generated provider:
      // "store" only means something while the store owns the update.
      provider: deliveryKind === "store"
        ? "store"
        : (draft.provider === "store" ? "deployments" : draft.provider),
      updateStandard: nextStandards.some((standard) => standard === draft.updateStandard)
        ? draft.updateStandard
        : (nextStandards[0] ?? ""),
    });
  };

  const toggleChannel = (channel: AppUpdateChannel) => {
    if (channel === draft.channel) {
      return;
    }
    const allowed = draft.allowedChannels.includes(channel)
      ? draft.allowedChannels.filter((entry) => entry !== channel)
      : [...draft.allowedChannels, channel];
    patch({ allowedChannels: allowed });
  };

  const submit = () => {
    const nextIssues = validateTargetDraft(draft, platform);
    setIssues(nextIssues);
    if (nextIssues.length === 0) {
      onSubmit(draft);
    }
  };

  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="lg">
        <ModalHeader>
          <ModalTitle>{copy.dialogs.configure}</ModalTitle>
          <ModalDescription>
            {copy.platforms[platform]} · {architecture}
          </ModalDescription>
        </ModalHeader>
        {/*
          The modal content is a grid capped at min(88vh, 56rem); the body is the
          only row that may scroll. Subtracting the header and footer keeps the
          footer on screen instead of being clipped by the container.
        */}
        <ModalBody className="max-h-[calc(min(88vh,56rem)-11rem)] space-y-4 overflow-y-auto">
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <ValidationNotice issues={issues} messages={copy} />

          <DialogSection title={copy.fields.status}>
            <div className="grid gap-3 sm:grid-cols-3">
              <DialogField label={copy.fields.label}>
                <Input
                  disabled={busy}
                  maxLength={120}
                  onChange={(event) => patch({ label: event.target.value })}
                  placeholder={`${copy.platforms[platform]} · ${architecture}`}
                  value={draft.label}
                />
              </DialogField>
              <div className="flex items-end pb-1">
                <CheckField
                  checked={draft.supported}
                  hint={copy.overview.missingPlatformsHint}
                  label={copy.fields.supported}
                  onChange={(supported) => patch({ supported })}
                />
              </div>
              <div className="flex items-end pb-1">
                <CheckField
                  checked={draft.enabled}
                  label={copy.fields.enabled}
                  onChange={(enabled) => patch({ enabled })}
                />
              </div>
            </div>
            <div className="space-y-2 rounded-[var(--sdk-radius-control)] bg-[var(--sdk-color-surface-panel-muted)] p-3">
              <CheckField
                checked={draft.comingSoon}
                hint={copy.hints.comingSoon}
                label={copy.fields.comingSoon}
                onChange={(comingSoon) => patch({ comingSoon })}
              />
              {draft.comingSoon ? (
                <DialogField hint={copy.hints.comingSoonNote} label={copy.fields.comingSoonNote}>
                  <Input
                    disabled={busy}
                    maxLength={160}
                    onChange={(event) => patch({ comingSoonNote: event.target.value })}
                    placeholder={copy.hints.comingSoonNote}
                    value={draft.comingSoonNote}
                  />
                </DialogField>
              ) : null}
            </div>
          </DialogSection>

          <DialogSection title={copy.overview.distributionTitle}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DialogField label={copy.fields.deliveryKind}>
                <select
                  className={selectClassName}
                  disabled={busy}
                  onChange={(event) => changeDeliveryKind(event.target.value as AppUpdateDeliveryKind)}
                  value={draft.deliveryKind}
                >
                  {APP_UPDATE_DELIVERY_KINDS.filter(
                    (kind) => kind === "unclassified" || appUpdateStandardsFor(platform, kind).length > 0,
                  ).map((kind) => (
                    <option key={kind} value={kind}>{copy.deliveryKinds[kind]}</option>
                  ))}
                </select>
              </DialogField>
              <DialogField label={copy.fields.updateStandard} required>
                <select
                  className={selectClassName}
                  disabled={busy || standards.length === 0}
                  onChange={(event) => patch({
                    updateStandard: event.target.value as AppUpdateTargetDraft["updateStandard"],
                  })}
                  value={draft.updateStandard}
                >
                  {standards.length === 0 ? <option value="">—</option> : null}
                  {standards.map((standard) => (
                    <option key={standard} value={standard}>{copy.standards[standard]}</option>
                  ))}
                </select>
              </DialogField>
              <DialogField label={copy.fields.provider}>
                <select
                  className={selectClassName}
                  disabled={busy}
                  onChange={(event) => patch({
                    provider: event.target.value as AppUpdateTargetDraft["provider"],
                  })}
                  value={draft.provider}
                >
                  {APP_UPDATE_PROVIDERS.map((provider) => (
                    <option key={provider} value={provider}>{copy.providers[provider]}</option>
                  ))}
                </select>
              </DialogField>
              <DialogField label={copy.fields.channel}>
                <select
                  className={selectClassName}
                  disabled={busy}
                  onChange={(event) => {
                    const channel = event.target.value as AppUpdateChannel;
                    patch({
                      allowedChannels: draft.allowedChannels.includes(channel)
                        ? draft.allowedChannels
                        : [...draft.allowedChannels, channel],
                      channel,
                    });
                  }}
                  value={draft.channel}
                >
                  {APP_UPDATE_CHANNELS.map((channel) => (
                    <option key={channel} value={channel}>{copy.channels[channel]}</option>
                  ))}
                </select>
              </DialogField>
              <DialogField label={copy.fields.checkInterval} required>
                <Input
                  disabled={busy}
                  inputMode="numeric"
                  onChange={(event) => patch({ checkIntervalMinutes: event.target.value })}
                  value={draft.checkIntervalMinutes}
                />
              </DialogField>
              <DialogField label={copy.fields.rollout} required>
                <Input
                  disabled={busy}
                  inputMode="numeric"
                  onChange={(event) => patch({ rolloutPercentage: event.target.value })}
                  value={draft.rolloutPercentage}
                />
              </DialogField>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--sdk-color-text-primary)]">
                {copy.fields.allowedChannels}
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {APP_UPDATE_CHANNELS.map((channel) => (
                  <CheckField
                    checked={draft.allowedChannels.includes(channel)}
                    disabled={channel === draft.channel}
                    key={channel}
                    label={copy.channels[channel]}
                    onChange={() => toggleChannel(channel)}
                  />
                ))}
              </div>
            </div>

            {draft.provider === "external" ? (
              <DialogField
                hint={copy.hints.externalProvider}
                label={copy.fields.manifestUrl}
                required
              >
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ manifestUrl: event.target.value })}
                  placeholder="https://updates.example.com/latest.yml"
                  value={draft.manifestUrl}
                />
              </DialogField>
            ) : null}
          </DialogSection>

          <DialogSection title={copy.columns.releaseDownload}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DialogField label={copy.fields.currentVersion}>
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ currentVersion: event.target.value })}
                  placeholder="1.4.0"
                  value={draft.currentVersion}
                />
              </DialogField>
              <DialogField label={copy.fields.versionCode}>
                <Input
                  disabled={busy}
                  inputMode="numeric"
                  onChange={(event) => patch({ versionCode: event.target.value })}
                  placeholder="10400"
                  value={draft.versionCode}
                />
              </DialogField>
              <DialogField label={copy.fields.minOsVersion}>
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ minOsVersion: event.target.value })}
                  placeholder="10.0 / 14.0"
                  value={draft.minOsVersion}
                />
              </DialogField>
              <DialogField label={copy.fields.sizeBytes}>
                <Input
                  disabled={busy}
                  inputMode="numeric"
                  onChange={(event) => patch({ sizeBytes: event.target.value })}
                  value={draft.sizeBytes}
                />
              </DialogField>
              <DialogField label={copy.fields.sha256}>
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ sha256: event.target.value })}
                  value={draft.sha256}
                />
              </DialogField>
              <DialogField label={copy.fields.sha512}>
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ sha512: event.target.value })}
                  value={draft.sha512}
                />
              </DialogField>
            </div>
            <DialogField
              hint={draft.deliveryKind === "store" ? copy.hints.storeDelivery : copy.hints.download}
              label={copy.fields.downloadUrl}
            >
              <Input
                disabled={busy}
                onChange={(event) => patch({ downloadUrl: event.target.value })}
                placeholder="https://cdn.example.com/app/App-1.4.0.exe"
                value={draft.downloadUrl}
              />
            </DialogField>
            {draft.deliveryKind === "store" ? (
              <DialogField label={copy.fields.storeUrl} required>
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ storeUrl: event.target.value })}
                  placeholder="https://play.google.com/store/apps/details?id=…"
                  value={draft.storeUrl}
                />
              </DialogField>
            ) : null}
          </DialogSection>

          <DialogSection title={copy.columns.policy}>
            <div className="grid gap-3 sm:grid-cols-2">
              <CheckField
                checked={draft.forceUpdate}
                hint={copy.hints.forceUpdate}
                label={copy.fields.forceUpdate}
                onChange={(forceUpdate) => patch({ forceUpdate })}
              />
              <CheckField
                checked={draft.requireSignature}
                label={copy.fields.requireSignature}
                onChange={(requireSignature) => patch({ requireSignature })}
              />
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
            <div className="grid gap-3 sm:grid-cols-2">
              <DialogField label={copy.fields.minimumSupportedVersion}>
                <Input
                  disabled={busy}
                  onChange={(event) => patch({ minimumSupportedVersion: event.target.value })}
                  placeholder="1.0.0"
                  value={draft.minimumSupportedVersion}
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
          </DialogSection>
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

/* -------------------------------- publish --------------------------------- */

/** Publish one version onto the target's channel. */
export function AppUpdatePublishDialog({
  busy,
  currentVersion,
  deliveryKind,
  allowedChannels,
  error,
  initial,
  messages,
  onClose,
  onSubmit,
  open,
}: DialogBaseProps & {
  allowedChannels: readonly AppUpdateChannel[];
  currentVersion?: string | undefined;
  deliveryKind: AppUpdateDeliveryKind;
  initial?: AppUpdatePublishDraft | undefined;
  onSubmit: (draft: AppUpdatePublishDraft) => void;
  open: boolean;
}) {
  const copy = messages;
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [draft, setDraft] = useState<AppUpdatePublishDraft>(() => seedPublishDraft());
  const [issues, setIssues] = useState<AppUpdateIssue[]>([]);

  useEffect(() => {
    if (open) {
      setDraft(initialRef.current ?? seedPublishDraft());
      setIssues([]);
    }
  }, [open]);

  const patch = (value: Partial<AppUpdatePublishDraft>) =>
    setDraft((current) => ({ ...current, ...value }));

  const submit = () => {
    const nextIssues = validatePublishDraft(draft, { allowedChannels, deliveryKind });
    setIssues(nextIssues);
    if (nextIssues.length === 0) {
      onSubmit(draft);
    }
  };

  const channelOptions = allowedChannels.length > 0 ? allowedChannels : APP_UPDATE_CHANNELS;

  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="lg">
        <ModalHeader>
          <ModalTitle>{copy.dialogs.publish}</ModalTitle>
          <ModalDescription>
            {currentVersion
              ? `${copy.fields.currentVersion}: ${currentVersion}`
              : copy.descriptions.publish}
          </ModalDescription>
        </ModalHeader>
        <ModalBody className="max-h-[calc(min(88vh,56rem)-11rem)] space-y-4 overflow-y-auto">
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <ValidationNotice issues={issues} messages={copy} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <DialogField label={copy.fields.version} required>
              <Input
                disabled={busy}
                onChange={(event) => patch({ version: event.target.value })}
                placeholder="1.4.0"
                value={draft.version}
              />
            </DialogField>
            <DialogField label={copy.fields.versionCode}>
              <Input
                disabled={busy}
                inputMode="numeric"
                onChange={(event) => patch({ versionCode: event.target.value })}
                value={draft.versionCode}
              />
            </DialogField>
            <DialogField label={copy.fields.channel} required>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => patch({ channel: event.target.value as AppUpdateChannel })}
                value={draft.channel}
              >
                {channelOptions.map((channel) => (
                  <option key={channel} value={channel}>{copy.channels[channel]}</option>
                ))}
              </select>
            </DialogField>
            <DialogField label={copy.fields.rollout} required>
              <Input
                disabled={busy}
                inputMode="numeric"
                onChange={(event) => patch({ rolloutPercentage: event.target.value })}
                value={draft.rolloutPercentage}
              />
            </DialogField>
            <DialogField hint={copy.hints.releaseFloor} label={copy.fields.minimumSupportedVersion}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ minimumSupportedVersion: event.target.value })}
                placeholder="1.0.0"
                value={draft.minimumSupportedVersion}
              />
            </DialogField>
            <div className="flex items-end pb-1">
              <CheckField
                checked={draft.mandatory}
                hint={copy.hints.forceUpdate}
                label={copy.fields.mandatory}
                onChange={(mandatory) => patch({ mandatory })}
              />
            </div>
          </div>

          <DialogField
            label={copy.fields.downloadUrl}
            required={deliveryKind === "installer" || deliveryKind === "in_app"}
          >
            <Input
              disabled={busy}
              onChange={(event) => patch({ downloadUrl: event.target.value })}
              placeholder="https://cdn.example.com/app/App-1.4.0.exe"
              value={draft.downloadUrl}
            />
          </DialogField>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <DialogField label={copy.fields.sizeBytes}>
              <Input
                disabled={busy}
                inputMode="numeric"
                onChange={(event) => patch({ sizeBytes: event.target.value })}
                value={draft.sizeBytes}
              />
            </DialogField>
            <DialogField label={copy.fields.sha256}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ sha256: event.target.value })}
                value={draft.sha256}
              />
            </DialogField>
            <DialogField label={copy.fields.sha512}>
              <Input
                disabled={busy}
                onChange={(event) => patch({ sha512: event.target.value })}
                value={draft.sha512}
              />
            </DialogField>
          </div>

          <DialogField label={copy.fields.releaseNotes}>
            <textarea
              className={textareaClassName}
              disabled={busy}
              maxLength={4000}
              onChange={(event) => patch({ releaseNotes: event.target.value })}
              value={draft.releaseNotes}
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
        </ModalBody>
        <ModalFooter>
          <Button disabled={busy} onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button disabled={busy} onClick={submit} type="button">
            {busy ? copy.actions.publishing : copy.actions.publish}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* --------------------------------- rollout -------------------------------- */

/** Change rollout percentage or state without publishing a version. */
export function AppUpdateRolloutDialog({
  busy,
  error,
  initial,
  messages,
  onClose,
  onSubmit,
  open,
}: DialogBaseProps & {
  initial?: AppUpdateRolloutDraft | undefined;
  onSubmit: (draft: AppUpdateRolloutDraft) => void;
  open: boolean;
}) {
  const copy = messages;
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [draft, setDraft] = useState<AppUpdateRolloutDraft>(() => ({
    rolloutPercentage: "100",
    state: "active",
  }));
  const [issues, setIssues] = useState<AppUpdateIssue[]>([]);

  useEffect(() => {
    if (open) {
      setDraft(initialRef.current ?? { rolloutPercentage: "100", state: "active" });
      setIssues([]);
    }
  }, [open]);

  const patch = (value: Partial<AppUpdateRolloutDraft>) =>
    setDraft((current) => ({ ...current, ...value }));

  const submit = () => {
    const nextIssues = validateRolloutDraft(draft);
    setIssues(nextIssues);
    if (nextIssues.length === 0) {
      onSubmit(draft);
    }
  };

  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="md">
        <ModalHeader>
          <ModalTitle>{copy.dialogs.rollout}</ModalTitle>
          <ModalDescription>{copy.descriptions.rollout}</ModalDescription>
        </ModalHeader>
        <ModalBody className="space-y-4">
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <ValidationNotice issues={issues} messages={copy} />
          <div className="grid gap-3 sm:grid-cols-2">
            <DialogField label={copy.fields.rollout} required>
              <Input
                disabled={busy}
                inputMode="numeric"
                onChange={(event) => patch({ rolloutPercentage: event.target.value })}
                value={draft.rolloutPercentage}
              />
            </DialogField>
            <DialogField label={copy.fields.rolloutState}>
              <select
                className={selectClassName}
                disabled={busy}
                onChange={(event) => patch({
                  state: event.target.value as AppUpdateRolloutDraft["state"],
                })}
                value={draft.state}
              >
                {APP_UPDATE_ROLLOUT_STATES.map((state) => (
                  <option key={state} value={state}>{copy.rolloutStates[state]}</option>
                ))}
              </select>
            </DialogField>
          </div>
          {draft.state === "paused" ? (
            <p className="text-xs text-[var(--sdk-color-text-muted)]">{copy.hints.rolloutPaused}</p>
          ) : null}
          {draft.state === "halted" ? (
            <p className="text-xs text-[var(--sdk-color-text-muted)]">{copy.hints.rolloutHalted}</p>
          ) : null}
        </ModalBody>
        <ModalFooter>
          <Button disabled={busy} onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button disabled={busy} onClick={submit} type="button">
            {busy ? copy.actions.working : copy.actions.rollout}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* --------------------------------- rollback -------------------------------- */

/** Republish an earlier version with the rollback flag set. */
export function AppUpdateRollbackDialog({
  busy,
  error,
  messages,
  onClose,
  onSubmit,
  open,
  version,
}: DialogBaseProps & {
  onSubmit: (releaseNotes: string) => void;
  open: boolean;
  version: string;
}) {
  const copy = messages;
  const [releaseNotes, setReleaseNotes] = useState("");

  useEffect(() => {
    if (open) {
      setReleaseNotes("");
    }
  }, [open]);

  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="md">
        <ModalHeader>
          <ModalTitle>{copy.dialogs.rollback}</ModalTitle>
          <ModalDescription>
            {version ? `${copy.fields.version}: ${version}` : copy.descriptions.rollback}
          </ModalDescription>
        </ModalHeader>
        <ModalBody className="space-y-3">
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <p className="text-sm text-[var(--sdk-color-text-secondary)]">
            {copy.descriptions.rollback}
          </p>
          <DialogField label={copy.fields.releaseNotes}>
            <textarea
              className={textareaClassName}
              disabled={busy}
              onChange={(event) => setReleaseNotes(event.target.value)}
              value={releaseNotes}
            />
          </DialogField>
        </ModalBody>
        <ModalFooter>
          <Button disabled={busy} onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button disabled={busy} onClick={() => onSubmit(releaseNotes)} type="button">
            {busy ? copy.actions.working : copy.actions.rollback}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* ------------------------------ delete target ------------------------------ */

/** Remove one update target after an explicit confirmation. */
export function AppUpdateDeleteTargetDialog({
  busy,
  error,
  messages,
  onClose,
  onConfirm,
  open,
  targetLabel,
}: {
  busy: boolean;
  error?: string | undefined;
  messages: AppUpdateMessages;
  onClose: () => void;
  onConfirm: () => void;
  open: boolean;
  targetLabel: string;
}) {
  const copy = messages;
  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="md">
        <ModalHeader>
          <ModalTitle>{copy.dialogs.deleteTarget}</ModalTitle>
          <ModalDescription>{targetLabel}</ModalDescription>
        </ModalHeader>
        <ModalBody className="space-y-3">
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          <p className="text-sm text-[var(--sdk-color-text-secondary)]">
            {copy.descriptions.deleteTarget}
          </p>
        </ModalBody>
        <ModalFooter>
          <Button disabled={busy} onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button disabled={busy} onClick={onConfirm} type="button" variant="danger">
            {busy ? copy.actions.working : copy.actions.deleteTarget}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* --------------------------------- helpers -------------------------------- */

function seedPublishDraft(): AppUpdatePublishDraft {
  return {
    channel: "stable",
    downloadUrl: "",
    mandatory: false,
    manifestUrl: "",
    minimumSupportedVersion: "",
    releaseNotes: "",
    releaseNotesUrl: "",
    rolloutPercentage: "100",
    sha256: "",
    sha512: "",
    sizeBytes: "",
    version: "",
    versionCode: "",
  };
}
