/**
 * The commands a certificate list row can invoke.
 *
 * A row offers four actions — download the archive, plan a renewal, re-arm the
 * archive, delete — and every one of them is the same shape: one busy id, one
 * re-read afterwards, and one failure that is reported with the server's own
 * message when it has one. That shape lives here instead of in the page, so the
 * page renders state and this module owns the conversation with the service.
 */

import { useCallback, useState } from 'react';

import { useTranslation } from 'react-i18next';

import {
  resolveProblemMessage,
  type ProblemMessageTranslate,
} from '@sdkwork/cloudroutes-pc-commons';

import {
  certificateArtifactDownloadUrl,
  certificateArtifactErrorKey,
  downloadCertificateArtifact,
} from '../domainCertificateArtifact';
import { certificateMayAwaitPresentation } from '../domainCertificateIssuance';
import { domainCenterService, DomainSdkCapabilityError } from '../domainService';
import type { DomainCertificate } from '../domainTypes';

/**
 * The message for a failed archive download.
 *
 * Three families of failure arrive here and each needs its own sentence: a
 * client-side refusal (`CertificateArtifactError`), an API that does not
 * package archives at all (an outdated SDK), and a normal problem detail.
 */
export function resolveCertificateArtifactMessage(
  cause: unknown,
  t: ProblemMessageTranslate,
): string {
  const fallback = t('admin.domainCenter.certificates.artifact.errors.download', {
    defaultValue: 'Certificate ZIP could not be downloaded',
  });
  const errorKey = certificateArtifactErrorKey(cause);
  if (errorKey) {
    return t(errorKey, { defaultValue: fallback });
  }
  if (cause instanceof DomainSdkCapabilityError) {
    return t('admin.domainCenter.certificates.artifact.errors.unavailable', {
      defaultValue: 'This API version cannot package the certificate archive.',
    });
  }
  if (typeof cause !== 'object' || cause === null || !('problem' in cause)) {
    return fallback;
  }
  return resolveProblemMessage(cause, t, fallback);
}

export interface CertificateListActions {
  /** The row whose command is running, or `null`. */
  busyId: string | null;
  /** The row whose archive is downloading, or `null`. */
  downloadingId: string | null;
  error: string | null;
  notice: string | null;
  clearMessages: () => void;
  downloadArchive: (certificateId: string) => Promise<void>;
  renew: (certificate: DomainCertificate) => Promise<void>;
  retryArchive: (certificateId: string) => Promise<void>;
  remove: (certificateId: string) => Promise<boolean>;
  /** Turns the certificate's name resolution on or off. */
  setActivation: (certificate: DomainCertificate, enabled: boolean) => Promise<void>;
}

export interface CertificateListActionsOptions {
  /** Re-reads the list after a command that changes it. */
  onMutated: () => void;
  /** Re-reads one certificate's archive state after a retry was queued. */
  onArchiveRetried: () => void;
  /**
   * Opens the renewal relay for a certificate whose order needs an operator.
   *
   * A DNS-01 renewal is finished by publishing a TXT record, so planning it and
   * reporting "planned" leaves the operator with a renewal that cannot progress
   * and no record to publish. The relay is where the record is shown.
   */
  onRenewRequested?: (certificate: DomainCertificate) => void;
}

export function useCertificateListActions(options: CertificateListActionsOptions): CertificateListActions {
  const { t } = useTranslation();
  const { onMutated, onArchiveRetried, onRenewRequested } = options;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const clearMessages = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  const downloadArchive = useCallback(
    async (certificateId: string) => {
      setDownloadingId(certificateId);
      setError(null);
      setNotice(null);
      try {
        const artifact = await domainCenterService.retrieveCertificateArtifact(certificateId);
        await downloadCertificateArtifact(artifact);
        // Which of the two shapes arrived changes what is on disk: a
        // server-packaged archive keeps the library's own folder structure,
        // an inlined one is flat.
        setNotice(
          certificateArtifactDownloadUrl(artifact) !== undefined
            ? t(
                'admin.domainCenter.certificates.artifact.downloadedPacked',
                'Certificate ZIP downloaded — packed on the server from the certificate library folder.',
              )
            : t('admin.domainCenter.certificates.artifact.downloaded', 'Certificate ZIP downloaded.'),
        );
      } catch (cause) {
        setError(resolveCertificateArtifactMessage(cause, t));
      } finally {
        setDownloadingId(null);
      }
    },
    [t],
  );

  const retryArchive = useCallback(
    async (certificateId: string) => {
      setBusyId(certificateId);
      setError(null);
      setNotice(null);
      try {
        await domainCenterService.retryCertificateArchive(certificateId);
        setNotice(t('admin.domainCenter.certificates.archive.retryQueued', 'Archive retry queued.'));
        onArchiveRetried();
      } catch (cause) {
        setError(
          resolveProblemMessage(
            cause,
            t,
            cause instanceof DomainSdkCapabilityError
              ? t(
                  'admin.domainCenter.certificates.archive.unknown',
                  'Archive state is not reported by this API version.',
                )
              : t('admin.domainCenter.certificates.archive.errors.retry', 'Archive retry could not be queued'),
          ),
        );
      } finally {
        setBusyId(null);
      }
    },
    [onArchiveRetried, t],
  );

  const renew = useCallback(
    async (certificate: DomainCertificate) => {
      // The relay owns the whole conversation for a certificate it may have to
      // park, including planning the renewal, so no order is opened twice.
      if (onRenewRequested && certificateMayAwaitPresentation(certificate)) {
        onRenewRequested(certificate);
        return;
      }
      setBusyId(certificate.id);
      setError(null);
      setNotice(null);
      try {
        await domainCenterService.renewCertificate(certificate.id);
        setNotice(
          t('admin.domainCenter.certificates.renewRequested', 'Renewal planned for {{name}}.', {
            name: certificate.certName,
          }),
        );
        onMutated();
      } catch (cause) {
        setError(
          resolveProblemMessage(
            cause,
            t,
            t('admin.domainCenter.certificates.errors.renew', 'Renewal could not be planned'),
          ),
        );
      } finally {
        setBusyId(null);
      }
    },
    [onMutated, onRenewRequested, t],
  );

  /**
   * Switches a certificate in or out of name resolution.
   *
   * The row is re-read afterwards rather than patched locally: the switch lives
   * in Drive and the value the edge obeys is what the server stored, so showing
   * the requested value would be a claim about state nobody confirmed.
   */
  const setActivation = useCallback(
    async (certificate: DomainCertificate, enabled: boolean) => {
      setBusyId(certificate.id);
      setError(null);
      setNotice(null);
      try {
        const activation = await domainCenterService.updateCertificateActivation(
          certificate.id,
          enabled,
        );
        setNotice(
          activation.enabled
            ? t(
                'admin.domainCenter.certificates.activation.enabled',
                '{{name}} now answers its names. The edge picks this up on its next refresh.',
                { name: certificate.certName },
              )
            : t(
                'admin.domainCenter.certificates.activation.disabled',
                '{{name}} no longer answers its names. If another enabled certificate covers them, that one takes over.',
                { name: certificate.certName },
              ),
        );
        onMutated();
      } catch (cause) {
        setError(
          resolveProblemMessage(
            cause,
            t,
            cause instanceof DomainSdkCapabilityError
              ? t(
                  'admin.domainCenter.certificates.activation.unsupported',
                  'This API version cannot switch certificate resolution. Update the control plane first.',
                )
              : t(
                  'admin.domainCenter.certificates.activation.error',
                  'Certificate resolution could not be changed',
                ),
          ),
        );
      } finally {
        setBusyId(null);
      }
    },
    [onMutated, t],
  );

  /** Answers `true` when the certificate was removed, so the caller can close its confirmation. */
  const remove = useCallback(
    async (certificateId: string) => {
      setBusyId(certificateId);
      setError(null);
      try {
        await domainCenterService.deleteCertificate(certificateId);
        onMutated();
        return true;
      } catch (cause) {
        setError(
          resolveProblemMessage(
            cause,
            t,
            t('admin.domainCenter.certificates.errors.delete', 'Certificate could not be removed'),
          ),
        );
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [onMutated, t],
  );

  return {
    busyId,
    downloadingId,
    error,
    notice,
    clearMessages,
    downloadArchive,
    renew,
    retryArchive,
    remove,
    setActivation,
  };
}
