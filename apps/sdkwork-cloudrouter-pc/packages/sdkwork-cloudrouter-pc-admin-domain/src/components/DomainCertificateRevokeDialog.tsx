/**
 * Confirms a certificate revocation.
 *
 * Deliberately not a plain "are you sure": revocation is irreversible at the
 * authority, and the operator's real choice is *which* reason the CA records. The
 * dialog makes that choice explicit, because a defaulted reason would tell the CA
 * something nobody picked — and the reason is forwarded verbatim.
 */

import { useState } from 'react';
import { ShieldOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import {
  domainCenterService,
  DomainSdkCapabilityError,
} from '../domainService';
import type { DomainCertificate, DomainCertificateRevocationInput } from '../domainTypes';
import {
  DomainFormDialog,
  DomainInlineNotice,
  DomainPrimaryButton,
  DomainSecondaryButton,
  DomainSelect,
} from './domainUi';

/**
 * The reasons this platform records, mirroring the authority's reason codes.
 *
 * No `UNSPECIFIED`: the issuing engine has no such variant, so accepting it would
 * store a reason the CA call cannot map — a revocation that never completes.
 */
export const REVOCATION_REASONS = [
  { value: 'KEY_COMPROMISE', labelKey: 'admin.domainCenter.certificates.revoke.reason.keyCompromise' },
  { value: 'AFFILIATION_CHANGED', labelKey: 'admin.domainCenter.certificates.revoke.reason.affiliationChanged' },
  { value: 'SUPERSEDED', labelKey: 'admin.domainCenter.certificates.revoke.reason.superseded' },
  { value: 'CESSATION_OF_OPERATION', labelKey: 'admin.domainCenter.certificates.revoke.reason.cessation' },
  { value: 'PRIVILEGE_WITHDRAWN', labelKey: 'admin.domainCenter.certificates.revoke.reason.privilegeWithdrawn' },
] as const;

export interface DomainCertificateRevokeDialogProps {
  certificate: DomainCertificate;
  onRevoked: (certificate: DomainCertificate) => void;
  onClose: () => void;
}

export function DomainCertificateRevokeDialog({
  certificate,
  onRevoked,
  onClose,
}: DomainCertificateRevokeDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<string>(REVOCATION_REASONS[0].value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const revoked = await domainCenterService.revokeCertificate(
        certificate.id,
        reason as DomainCertificateRevocationInput['reason'],
      );
      onRevoked(revoked);
    } catch (cause) {
      // A refusal means the authority was not told, so the certificate still serves.
      // Saying that is what stops the operator assuming it was revoked.
      setError(
        cause instanceof DomainSdkCapabilityError
          ? t(
              'admin.domainCenter.certificates.revoke.errors.unsupported',
              'This API version cannot revoke certificates. Update the control plane first.',
            )
          : resolveProblemMessage(
              cause,
              t,
              t(
                'admin.domainCenter.certificates.revoke.errors.failed',
                'The authority refused the revocation; the certificate is still in service',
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
      title={t('admin.domainCenter.certificates.revoke.title', 'Revoke this certificate?')}
      description={t(
        'admin.domainCenter.certificates.revoke.description',
        'The authority is asked first. If it refuses, nothing changes and the certificate keeps serving. Once revoked, the name is withdrawn from the edge and the record stays for audit.',
      )}
      footer={
        <>
          <DomainSecondaryButton onClick={onClose} disabled={busy}>
            {t('common.actions.cancel', 'Cancel')}
          </DomainSecondaryButton>
          <DomainPrimaryButton onClick={() => void submit()} disabled={busy}>
            <ShieldOff className="h-4 w-4" />
            {busy
              ? t('admin.domainCenter.certificates.revoke.submitting', 'Revoking…')
              : t('admin.domainCenter.certificates.revoke.submit', 'Revoke')}
          </DomainPrimaryButton>
        </>
      }
    >
      {error ? <DomainInlineNotice tone="danger" title={error} /> : null}
      <p className="break-all font-mono text-xs text-slate-600 dark:text-slate-300">
        {certificate.certName}
      </p>
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
        <span>{t('admin.domainCenter.certificates.revoke.reason.label', 'Reason recorded at the authority')}</span>
        <DomainSelect
          value={reason}
          disabled={busy}
          onChange={(value) => setReason(value)}
          options={REVOCATION_REASONS.map((candidate) => ({
            value: candidate.value,
            label: t(candidate.labelKey, candidate.value),
          }))}
        />
      </label>
    </DomainFormDialog>
  );
}
