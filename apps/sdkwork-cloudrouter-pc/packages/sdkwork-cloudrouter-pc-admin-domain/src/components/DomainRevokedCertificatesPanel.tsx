/**
 * The tenant's revoked certificates.
 *
 * Collapsed by default and kept out of the main table on purpose: the main table
 * answers "what do we serve", and these rows are what it does not serve. Presenting
 * them there would make every ordinary visit carry retired records.
 *
 * What it exists for is the audit question a customer actually asks — "when and why
 * was this revoked" — which previously had no answer in the product at all.
 */

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, ShieldOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';

import { domainCenterService, DomainSdkCapabilityError } from '../domainService';
import { formatDomainDateTime } from '../domainFormat';
import type { DomainCertificate } from '../domainTypes';

/**
 * A human label for a stored revocation reason.
 *
 * The raw code is shown when nothing matches, rather than a placeholder: an unknown
 * reason is information, and hiding it behind "unknown" would erase the only clue.
 */
export function describeRevocationReason(
  reason: string | undefined,
  t: (key: string, fallback: string) => string,
): string {
  switch (reason) {
    case 'KEY_COMPROMISE':
      return t('admin.domainCenter.certificates.revoke.reason.keyCompromise', 'Key compromise');
    case 'AFFILIATION_CHANGED':
      return t('admin.domainCenter.certificates.revoke.reason.affiliationChanged', 'Affiliation changed');
    case 'SUPERSEDED':
      return t('admin.domainCenter.certificates.revoke.reason.superseded', 'Superseded');
    case 'CESSATION_OF_OPERATION':
      return t('admin.domainCenter.certificates.revoke.reason.cessation', 'Cessation of operation');
    case 'PRIVILEGE_WITHDRAWN':
      return t('admin.domainCenter.certificates.revoke.reason.privilegeWithdrawn', 'Privilege withdrawn');
    default:
      return reason ?? '';
  }
}

export function DomainRevokedCertificatesPanel() {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? 'en-US';
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<readonly DomainCertificate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await domainCenterService.listRevokedCertificates({ page: 1, pageSize: 50 });
      setItems(page.items);
      setLoaded(true);
    } catch (cause) {
      setItems([]);
      setError(
        cause instanceof DomainSdkCapabilityError
          ? t(
              'admin.domainCenter.certificates.revoked.errors.unsupported',
              'This API version cannot list revoked certificates. Update the control plane first.',
            )
          : resolveProblemMessage(
              cause,
              t,
              t(
                'admin.domainCenter.certificates.revoked.errors.load',
                'Revoked certificates could not be read',
              ),
            ),
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  // Loaded on first open: a page visit that never asks about revocations should not
  // pay for the query.
  useEffect(() => {
    if (open && !loaded) {
      void load();
    }
  }, [open, loaded, load]);

  return (
    <section className="rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5">
      <button
        type="button"
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-slate-700 dark:text-slate-200"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        <ShieldOff className="h-4 w-4" />
        {t('admin.domainCenter.certificates.revoked.title', 'Revoked certificates')}
        {loaded ? (
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
            {t('admin.domainCenter.certificates.revoked.count', '{{count}} record(s)', {
              count: items.length,
            })}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="flex flex-col gap-2 border-t border-slate-200 px-3 py-2 dark:border-white/10">
          {error ? (
            <p className="text-[11px] text-rose-600 dark:text-rose-400">{error}</p>
          ) : null}
          {loading ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('admin.domainCenter.acmeAccounts.loading', 'Loading…')}
            </p>
          ) : null}
          {!loading && !error && loaded && items.length === 0 ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                'admin.domainCenter.certificates.revoked.empty',
                'No certificate has been revoked on this tenant.',
              )}
            </p>
          ) : null}
          {items.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {items.map((certificate) => (
                <li
                  key={certificate.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-2.5 py-2 dark:border-white/10"
                >
                  <span className="break-all font-mono text-[11px] text-slate-700 dark:text-slate-200">
                    {certificate.certName}
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {describeRevocationReason(certificate.revocationReason, t)}
                    </span>
                    <span>
                      {certificate.revokedAt !== undefined
                        ? formatDomainDateTime(certificate.revokedAt, locale)
                        : t('admin.domainCenter.certificates.revoked.timeUnknown', 'time not recorded')}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
