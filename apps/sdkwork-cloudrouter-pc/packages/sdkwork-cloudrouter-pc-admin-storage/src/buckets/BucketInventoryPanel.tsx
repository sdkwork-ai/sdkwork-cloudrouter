import type { TFunction } from 'i18next';
import { CircleAlert, FolderOpen, Globe, LoaderCircle } from 'lucide-react';
import type { StorageProviderBucketListItemView } from 'sdkwork-drive-pc-admin-storage-providers';

const TABLE_SHELL_CLASS =
  'flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#171717]';
const BADGE_CLASS =
  'inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300';
const ROW_ACTION_CLASS =
  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10';
const ROW_ACTION_PRIMARY_CLASS =
  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-lobster-500 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-lobster-600 disabled:cursor-not-allowed disabled:opacity-50';

export interface BucketInventoryPanelProps {
  buckets: StorageProviderBucketListItemView[];
  configuredBucket: string;
  loading: boolean;
  loadError: boolean;
  loadErrorDetail: string | null;
  /** True while any provider-level mutation is in flight. */
  busy: boolean;
  corsSupported: boolean;
  dateFormatter: Intl.DateTimeFormat;
  t: TFunction;
  onBrowse: (bucket: StorageProviderBucketListItemView) => void;
  onPrimaryAction: (bucket: StorageProviderBucketListItemView) => void;
  onCors: (bucket: StorageProviderBucketListItemView) => void;
}

/**
 * Account bucket inventory table.
 *
 * Extracted from the section shell so the "list buckets → open one" surface is
 * a standalone component: the section keeps provider selection, mutation state,
 * notices and the object-browser modal, while this panel owns the row
 * projection and row actions. Opening a row always goes through `onBrowse`,
 * which mounts drive's `BucketObjectManagerDialog` fullscreen.
 */
export function BucketInventoryPanel({
  buckets,
  configuredBucket,
  loading,
  loadError,
  loadErrorDetail,
  busy,
  corsSupported,
  dateFormatter,
  t,
  onBrowse,
  onPrimaryAction,
  onCors,
}: BucketInventoryPanelProps) {
  return (
    <div className={`${TABLE_SHELL_CLASS} m-5 mt-4 flex-1`}>
      <div className="min-h-0 flex-1 overflow-auto custom-scrollbar">
        {loadError ? (
          <div
            className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
            role="alert"
          >
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {t(
                'admin.storage.bucketsAdmin.loadError',
                'Bucket data could not be loaded. Check the provider credentials and endpoint; the configured bucket stays listed so you can retry initialization.',
              )}
              {loadErrorDetail ? (
                <span className="mt-1 block break-words font-mono text-xs opacity-80">
                  {loadErrorDetail}
                </span>
              ) : null}
            </span>
          </div>
        ) : null}

        {loading ? (
          <div className="flex min-h-[320px] items-center justify-center gap-2 p-6 text-sm text-slate-500 dark:text-slate-400">
            <LoaderCircle className="h-4 w-4 animate-spin" />
            {t('admin.storage.form.bucketLoading', 'Loading buckets...')}
          </div>
        ) : buckets.length === 0 ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center gap-2 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            <FolderOpen className="h-5 w-5" />
            {t(
              'admin.storage.bucketsAdmin.empty',
              'No bucket is visible to this account yet. Configure the cloud account, then click “Initialize provider” to create the configured bucket and business routes.',
            )}
          </div>
        ) : (
          <table className="w-full min-w-[760px] text-left text-sm text-slate-600 dark:text-slate-400">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-white/10 dark:bg-[#121212] dark:text-slate-400">
              <tr>
                <th className="px-6 py-4 font-semibold">{t('admin.storage.col.bucket', 'Bucket')}</th>
                <th className="px-6 py-4 font-semibold">{t('admin.storage.col.region', 'Region')}</th>
                <th className="px-6 py-4 font-semibold">{t('admin.storage.bucketsAdmin.createdAt', 'Created')}</th>
                <th className="px-6 py-4 font-semibold">{t('admin.storage.col.status', 'Status')}</th>
                <th className="px-6 py-4 text-right font-semibold">{t('admin.storage.action', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/5">
              {buckets.map((bucket) => {
                const isConfigured = bucket.configured || bucket.bucket === configuredBucket;
                const exists = bucket.exists !== false;
                return (
                  <tr
                    key={bucket.bucket}
                    className="transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                  >
                    <td className="px-6 py-4 font-mono text-xs text-slate-900 dark:text-white">
                      {bucket.bucket}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                      {bucket.region || '-'}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                      {bucket.creationDateIso
                        ? dateFormatter.format(new Date(bucket.creationDateIso))
                        : '-'}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`${BADGE_CLASS} ${
                          isConfigured && !exists
                            ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300'
                            : ''
                        }`}
                      >
                        {isConfigured && !exists
                          ? t('admin.storage.bucketsAdmin.pendingInitialize', 'Pending initialization')
                          : isConfigured
                            ? t('admin.storage.bucketsAdmin.configured', 'Configured')
                            : t('admin.storage.bucketsAdmin.available', 'Available')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          className={ROW_ACTION_CLASS}
                          disabled={busy}
                          type="button"
                          onClick={() => onPrimaryAction(bucket)}
                        >
                          {isConfigured && !exists
                            ? t('admin.storage.bucketsAdmin.initialize', 'Initialize provider')
                            : isConfigured
                              ? t('admin.storage.bucketsAdmin.reuse', 'Re-verify')
                              : t('admin.storage.bucketsAdmin.useBucket', 'Use this bucket')}
                        </button>
                        {corsSupported ? (
                          <button
                            className={ROW_ACTION_CLASS}
                            disabled={!exists || busy}
                            type="button"
                            onClick={() => onCors(bucket)}
                          >
                            <Globe className="h-4 w-4" />
                            {t('admin.storage.bucketsAdmin.cors', 'CORS')}
                          </button>
                        ) : null}
                        <button
                          className={ROW_ACTION_PRIMARY_CLASS}
                          disabled={!isConfigured || !exists || busy}
                          type="button"
                          onClick={() => onBrowse(bucket)}
                        >
                          <FolderOpen className="h-4 w-4" />
                          {t('admin.storage.buckets.files', 'Browse files')}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
