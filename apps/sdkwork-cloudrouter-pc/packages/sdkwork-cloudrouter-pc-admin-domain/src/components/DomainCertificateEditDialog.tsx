/**
 * Editing the settings that can change after a certificate is issued.
 *
 * Four settings are editable and each has a reason to be here rather than in the
 * issuance form: an operator adds automatic renewal after the fact, widens the
 * renewal window once they know how slowly their DNS propagates, moves a
 * certificate to the staging CA while debugging, or switches the key algorithm
 * before the next renewal picks it up.
 *
 * Everything else is deliberately absent. The identifiers and the certificate
 * name are what listeners and the drive archive refer to, and the presentation
 * mode decides how the challenge is proven; changing either turns the
 * certificate into a different request. Both are what "issue a new certificate"
 * is for, so they are shown read-only with that sentence rather than offered as
 * controls the service would then refuse.
 *
 * The command is a PATCH: every field is optional, so this dialog sends the
 * whole editable set and lets the contract merge it over the stored row.
 */

import { useState } from 'react';
import { Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import { domainCenterService, DomainSdkCapabilityError } from '../domainService';
import { certificateHasManualAuthorization } from '../domainCertificateIssuance';
import type { DomainCertificate, UpdateDomainCertificateInput } from '../domainTypes';
import { DomainCertificateTxtAuthorization } from './DomainCertificateTxtAuthorization';
import {
  DomainFormDialog,
  DomainInlineNotice,
  DomainPrimaryButton,
  DomainSecondaryButton,
  DomainSelect,
  DomainTextInput,
} from './domainUi';

/** The renewal window the control plane accepts, mirrored for the client check. */
export const RENEW_BEFORE_DAYS_MIN = 7;
export const RENEW_BEFORE_DAYS_MAX = 90;

type EditableSettings = {
  autoRenew: boolean;
  renewBeforeDays: string;
  caProfile: string;
  preferredKeyAlgorithm: string;
};

function settingsOf(certificate: DomainCertificate): EditableSettings {
  return {
    autoRenew: certificate.autoRenew ?? true,
    renewBeforeDays: String(certificate.renewBeforeDays ?? 30),
    caProfile: certificate.caProfile,
    preferredKeyAlgorithm: certificate.preferredKeyAlgorithm,
  };
}

/**
 * Whether the form is worth submitting.
 *
 * Only the day count can be invalid: it is the one free-text field, and the
 * service rejects a value outside its range with a 422 the operator would only
 * see after a round trip.
 */
export function validateCertificateSettings(
  settings: EditableSettings,
): 'renewBeforeRange' | undefined {
  const days = Number(settings.renewBeforeDays);
  if (!Number.isInteger(days) || days < RENEW_BEFORE_DAYS_MIN || days > RENEW_BEFORE_DAYS_MAX) {
    return 'renewBeforeRange';
  }
  return undefined;
}

/** The PATCH body, omitting nothing: the editable set *is* the four fields. */
export function toUpdateCertificateInput(
  settings: EditableSettings,
): UpdateDomainCertificateInput {
  return {
    autoRenew: settings.autoRenew,
    renewBeforeDays: Number(settings.renewBeforeDays),
    caProfile: settings.caProfile as UpdateDomainCertificateInput['caProfile'],
    preferredKeyAlgorithm:
      settings.preferredKeyAlgorithm as UpdateDomainCertificateInput['preferredKeyAlgorithm'],
  };
}

export interface DomainCertificateEditDialogProps {
  certificate: DomainCertificate;
  onSaved: (certificate: DomainCertificate) => void;
  onClose: () => void;
}

export function DomainCertificateEditDialog({
  certificate,
  onSaved,
  onClose,
}: DomainCertificateEditDialogProps) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<EditableSettings>(() => settingsOf(certificate));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invalid = validateCertificateSettings(settings);

  const save = async () => {
    if (invalid !== undefined) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSaved(await domainCenterService.updateCertificate(certificate.id, toUpdateCertificateInput(settings)));
    } catch (cause) {
      setError(
        resolveProblemMessage(
          cause,
          t,
          cause instanceof DomainSdkCapabilityError
            ? t(
                'admin.domainCenter.certificates.edit.errors.unsupported',
                'This API version cannot change certificate settings. Update the control plane first.',
              )
            : t(
                'admin.domainCenter.certificates.edit.errors.save',
                'Certificate settings could not be saved',
              ),
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <DomainFormDialog
      busy={busy}
      onClose={onClose}
      title={t('admin.domainCenter.certificates.edit.title', 'Edit {{name}}', {
        name: certificate.certName,
      })}
      description={t(
        'admin.domainCenter.certificates.edit.description',
        'These settings change how the certificate is renewed. They take effect from the next renewal; the current version stays valid until then.',
      )}
      footer={
        <>
          <DomainSecondaryButton onClick={onClose} disabled={busy}>
            {t('common.actions.cancel', 'Cancel')}
          </DomainSecondaryButton>
          <DomainPrimaryButton onClick={() => void save()} disabled={busy || invalid !== undefined}>
            <Save className="h-4 w-4" />
            {busy
              ? t('admin.domainCenter.certificates.edit.saving', 'Saving…')
              : t('common.actions.save', 'Save')}
          </DomainPrimaryButton>
        </>
      }
    >
      <dl className="grid gap-x-3 gap-y-1 text-[11px] md:grid-cols-[8rem_1fr]">
        <dt className="text-slate-500 dark:text-slate-400">
          {t('admin.domainCenter.columns.identifiers', 'Identifiers')}
        </dt>
        <dd className="break-all font-mono text-slate-800 dark:text-slate-100">
          {certificate.identifiers.join(', ')}
        </dd>
        <dt className="text-slate-500 dark:text-slate-400">
          {t('admin.domainCenter.columns.presentationMode', 'Verification mode')}
        </dt>
        <dd className="text-slate-800 dark:text-slate-100">{certificate.presentationMode}</dd>
      </dl>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {t(
          'admin.domainCenter.certificates.edit.immutable',
          'The domain and its verification mode cannot be changed: listeners and the drive archive refer to them. Issue a new certificate for a different set of names.',
        )}
      </p>

      {certificateHasManualAuthorization({
        status: certificate.status,
        presentationMode: certificate.presentationMode,
      }) ? (
        <DomainCertificateTxtAuthorization certificate={certificate} onSettled={onSaved} />
      ) : null}

      {error ? <DomainInlineNotice tone="danger" title={error} /> : null}

      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span>{t('admin.domainCenter.certificates.fields.caProfile', 'Certificate authority')}</span>
          <DomainSelect
            value={settings.caProfile}
            disabled={busy}
            onChange={(value) => setSettings((current) => ({ ...current, caProfile: value }))}
            options={[
              { value: 'LETS_ENCRYPT_PRODUCTION', label: t('admin.domainCenter.status.caProduction', "Let's Encrypt") },
              { value: 'LETS_ENCRYPT_STAGING', label: t('admin.domainCenter.status.caStaging', "Let's Encrypt staging") },
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span>{t('admin.domainCenter.certificates.fields.keyAlgorithm', 'Key algorithm')}</span>
          <DomainSelect
            value={settings.preferredKeyAlgorithm}
            disabled={busy}
            onChange={(value) => setSettings((current) => ({ ...current, preferredKeyAlgorithm: value }))}
            options={[
              { value: 'RSA', label: 'RSA 2048' },
              { value: 'ECDSA', label: 'ECDSA P-256' },
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span>{t('admin.domainCenter.certificates.fields.renewBeforeDays', 'Renew before expiry (days)')}</span>
          <DomainTextInput
            mono
            inputMode="numeric"
            disabled={busy}
            value={settings.renewBeforeDays}
            onChange={(value) => setSettings((current) => ({ ...current, renewBeforeDays: value }))}
            placeholder="30"
          />
          <span
            className={`text-[11px] font-normal ${
              invalid === 'renewBeforeRange'
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {invalid === 'renewBeforeRange'
              ? t(
                  'admin.domainCenter.certificates.edit.renewBeforeRange',
                  'Enter a whole number between 7 and 90.',
                )
              : t(
                  'admin.domainCenter.certificates.fields.renewBeforeHint',
                  '7–90; floored at one third of the lifetime',
                )}
          </span>
        </label>
        <div className="flex items-end">
          <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.autoRenew}
              disabled={busy}
              onChange={(event) => setSettings((current) => ({ ...current, autoRenew: event.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500"
            />
            <span className="leading-5">
              {t(
                'admin.domainCenter.certificates.fields.autoRenew',
                'Keep this certificate renewed automatically (recommended)',
              )}
            </span>
          </label>
        </div>
      </div>
    </DomainFormDialog>
  );
}
