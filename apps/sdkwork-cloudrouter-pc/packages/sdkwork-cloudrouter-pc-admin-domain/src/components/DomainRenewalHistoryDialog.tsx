/**
 * The renewal ledger of one certificate.
 *
 * A read-only view over `certificate.renewals.list`: it answers "what happened to
 * this certificate's coverage, and when" with the window handed over at every
 * attempt, which is what keeps an unattended renewal auditable.
 */

import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import { formatDomainDate, formatDomainDateTime } from '../domainFormat';
import { domainCenterService } from '../domainService';
import type { DomainCertificate, DomainCertificateRenewal } from '../domainTypes';
import {
  DomainFormDialog,
  DomainInlineNotice,
  DomainSecondaryButton,
  DomainStateRows,
  DomainStatusPill,
  DomainTableHead,
  type DomainTone,
} from './domainUi';

function renewalAttemptStatusLabel(
  t: (key: string, fallback: string) => string,
  status: DomainCertificateRenewal['status'],
): string {
  switch (status) {
    case 'SUCCEEDED':
      return t('admin.domainCenter.certificates.history.attemptSucceeded', 'Succeeded');
    case 'FAILED':
      return t('admin.domainCenter.certificates.history.attemptFailed', 'Failed');
    case 'CANCELLED':
      return t('admin.domainCenter.certificates.history.attemptCancelled', 'Cancelled');
    case 'SKIPPED':
      return t('admin.domainCenter.certificates.history.attemptSkipped', 'Skipped');
    case 'ORDERED':
      return t('admin.domainCenter.certificates.history.attemptOrdered', 'Ordered');
    default:
      return t('admin.domainCenter.certificates.history.attemptPlanned', 'Planned');
  }
}

function renewalAttemptStatusTone(status: DomainCertificateRenewal['status']): DomainTone {
  switch (status) {
    case 'SUCCEEDED':
      return 'success';
    case 'FAILED':
      return 'danger';
    case 'CANCELLED':
    case 'SKIPPED':
      return 'neutral';
    default:
      return 'info';
  }
}

export function DomainRenewalHistoryDialog({
  certificate,
  onClose,
}: {
  certificate: DomainCertificate;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en-US';
  const [renewals, setRenewals] = useState<DomainCertificateRenewal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    domainCenterService
      .listCertificateRenewals(certificate.id)
      .then((items) => {
        if (active) {
          setRenewals(items);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [certificate.id]);

  return (
    <DomainFormDialog
      wide
      onClose={onClose}
      title={t('admin.domainCenter.certificates.history.title', 'Renewal history')}
      description={t(
        'admin.domainCenter.certificates.history.description',
        'Every attempt to replace {{name}}, with the validity window handed over so continuous coverage stays auditable.',
        { name: certificate.certName },
      )}
      footer={
        <DomainSecondaryButton onClick={onClose}>
          {t('common.actions.close', 'Close')}
        </DomainSecondaryButton>
      }
    >
      {error ? (
        <DomainInlineNotice
          tone="danger"
          title={resolveProblemMessage(
            error,
            t,
            t('admin.domainCenter.certificates.history.loadError', 'Renewal history could not be loaded'),
          )}
        />
      ) : null}
      <div className="rounded-lg border border-slate-200 dark:border-white/10">
        <table className="w-full text-left text-xs">
          <DomainTableHead
            columns={[
              t('admin.domainCenter.certificates.history.attempt', 'Attempt'),
              t('admin.domainCenter.certificates.history.trigger', 'Trigger'),
              t('admin.domainCenter.certificates.history.status', 'Status'),
              t('admin.domainCenter.certificates.history.previousWindow', 'Previous window'),
              t('admin.domainCenter.certificates.history.newWindow', 'New window'),
              t('admin.domainCenter.certificates.history.finishedAt', 'Finished'),
            ]}
          />
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {loading ? (
              <DomainStateRows
                colSpan={6}
                kind="loading"
                title={t('admin.domainCenter.certificates.history.loading', 'Loading history...')}
              />
            ) : renewals.length === 0 ? (
              <DomainStateRows
                colSpan={6}
                kind="empty"
                title={t('admin.domainCenter.certificates.history.empty', 'No renewal attempted yet')}
                description={t(
                  'admin.domainCenter.certificates.history.emptyDesc',
                  'The first renewal creates an audited entry here.',
                )}
              />
            ) : (
              renewals.map((renewal) => (
                <tr key={renewal.id}>
                  <td className="px-3 py-2 tabular-nums">#{renewal.attemptNo}</td>
                  <td className="px-3 py-2">
                    {renewal.triggerKind === 'MANUAL'
                      ? t('admin.domainCenter.certificates.history.manual', 'Manual')
                      : t('admin.domainCenter.certificates.history.scheduled', 'Scheduled')}
                  </td>
                  <td className="px-3 py-2">
                    <DomainStatusPill
                      label={renewalAttemptStatusLabel(t, renewal.status)}
                      tone={renewalAttemptStatusTone(renewal.status)}
                    />
                  </td>
                  <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                    {formatDomainDate(renewal.previousNotBefore, locale)} →{' '}
                    {formatDomainDate(renewal.previousNotAfter, locale)}
                  </td>
                  <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                    {formatDomainDate(renewal.newNotBefore, locale)} → {formatDomainDate(renewal.newNotAfter, locale)}
                  </td>
                  <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                    {formatDomainDateTime(renewal.finishedAt ?? renewal.scheduledAt, locale)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </DomainFormDialog>
  );
}
