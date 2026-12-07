import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { getLoadErrorMessage } from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  CircleAlert,
  LoaderCircle,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  providerDisplayName,
  type StorageProviderAdminService,
  type StorageProviderBucketListItemView,
  type StorageProviderView,
} from 'sdkwork-drive-pc-admin-storage-providers';
import { BucketObjectManagerDialog } from 'sdkwork-drive-pc-admin-storage-buckets';
import { BucketCorsDialog } from './BucketCorsDialog';
import { BucketInventoryPanel } from './BucketInventoryPanel';

/**
 * Cloud Router 存储中心的「存储桶管理」区段。
 *
 * 数据与语义完全来自 drive 属主的存储管理面（provider → 账号级桶清单 →
 * 当前配置桶 → 对象浏览），与 drive 自己的 `StorageBucketsAdminPage` 同源：
 *
 * - `listBuckets`：账号级桶清单（跨地域），标出当前配置桶；
 * - `updateProvider({ bucket })`：把某个桶设为该服务商配置的桶；
 * - `initializeBucket`：幂等确保配置桶在厂商侧存在（不存在则创建）；
 * - `headBucket` / `deleteBucket`：校验与移除配置桶；
 * - `StorageObjectBrowser`：桶内对象的增删改查/上传。
 *
 * 这里不重复实现驱动器页面，也不另建一份桶模型：cloudrouter 只提供宿主外壳
 * （区段标题、i18n、跨区段跳转），从而与 drive 的单一实现保持一致。
 */
export interface BucketManagerSectionProps {
  service: StorageProviderAdminService;
  /** 跳转到服务商配置（端点/区域/凭据在那边编辑）。 */
  onManageProviders?: () => void;
  /** 测试接缝；生产渲染 drive 的对象浏览器。 */
  renderObjectBrowser?: (provider: StorageProviderView, service: StorageProviderAdminService) => ReactNode;
  initialProviderId?: string;
}

type BusyAction = 'refresh' | 'use' | 'initialize' | 'delete' | 'verify';

type Notice = { readonly kind: 'success' | 'error'; readonly text: string };

const CARD_CLASS =
  'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]';
const PRIMARY_BUTTON_CLASS =
  'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-lobster-500 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-lobster-600 disabled:cursor-not-allowed disabled:opacity-50';
const SECONDARY_BUTTON_CLASS =
  'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10';
const SELECT_CLASS =
  'h-9 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700 shadow-sm outline-none transition-colors focus:border-lobster-500 dark:border-white/10 dark:bg-[#1e1e1e] dark:text-slate-200';

/**
 * Localized headline plus the backend's actionable detail.
 *
 * Initialization failures are the one place where the server knows something
 * the UI cannot derive: for Tencent COS it names the account APPID the bucket
 * must carry, or the CAM action the key pair is missing. Dropping that detail
 * (`getLoadErrorMessage` with a translation function would collapse it into the
 * generic `errors.result.<code>` sentence) turns a fixable 422 into a dead end,
 * so the raw detail is appended to the translated headline.
 */
function withErrorDetail(error: unknown, message: string): string {
  const detail = getLoadErrorMessage(error, '').trim();
  if (!detail || detail === message) {
    return message;
  }
  return `${message} ${detail}`;
}

export function BucketManagerSection({
  service,
  onManageProviders,
  renderObjectBrowser,
  initialProviderId,
}: BucketManagerSectionProps) {
  const { t, i18n } = useTranslation();
  const [providers, setProviders] = useState<StorageProviderView[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState(initialProviderId ?? '');
  const [buckets, setBuckets] = useState<StorageProviderBucketListItemView[]>([]);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [loadingBuckets, setLoadingBuckets] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [loadErrorDetail, setLoadErrorDetail] = useState('');
  const [adoptAsDefault, setAdoptAsDefault] = useState(true);
  const [busy, setBusy] = useState<BusyAction | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [browsingProvider, setBrowsingProvider] = useState<StorageProviderView | null>(null);
  const [corsBucket, setCorsBucket] = useState<StorageProviderBucketListItemView | null>(null);
  /**
   * Vendor CORS capability for the selected provider.
   *
   * Vendors are not interchangeable: MinIO does not implement the S3 bucket
   * CORS API at all and Google Cloud Storage only accepts CORS through its JSON
   * API, so the action must not be offered there.
   */
  const [corsCapability, setCorsCapability] = useState<
    { providerId: string; supported: boolean; maxRules: number } | null
  >(null);

  const locale = i18n.resolvedLanguage ?? i18n.language ?? 'en-US';
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }),
    [locale],
  );

  const selectedProvider = providers.find((provider) => provider.id === selectedProviderId);

  const loadProviders = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingProviders(true);
      setLoadError(false);
      setLoadErrorDetail('');
      try {
        const [items, tenantBinding] = await Promise.all([
          service.listAllProviders({ status: 'active', signal }),
          // The tenant default is the provider the install is meant to run on
          // (Tencent COS for the seeded plane). Prefer it over the alphabetical
          // first row so the bucket page opens on the operator's target.
          service.getDefaultBinding(undefined, { signal }).catch(() => undefined),
        ]);
        if (signal?.aborted) return;
        setProviders(items);
        setSelectedProviderId((current) => {
          if (items.some((provider) => provider.id === current)) return current;
          const preferred = tenantBinding?.providerId;
          if (preferred && items.some((provider) => provider.id === preferred)) {
            return preferred;
          }
          return items[0]?.id ?? '';
        });
      } catch (error) {
        if (signal?.aborted) return;
        setLoadError(true);
        setLoadErrorDetail(getLoadErrorMessage(error, ''));
      } finally {
        if (!signal?.aborted) setLoadingProviders(false);
      }
    },
    [service],
  );

  const loadBuckets = useCallback(
    async (provider: StorageProviderView | undefined, signal?: AbortSignal) => {
      if (!provider) {
        setBuckets([]);
        return;
      }
      setLoadingBuckets(true);
      setLoadError(false);
      try {
        const items = await service.listBuckets(provider.id, { signal });
        if (signal?.aborted) return;
        setBuckets(items);
      } catch (error) {
        if (signal?.aborted) return;
        // Keep the configured bucket visible even when the vendor inventory is
        // unreachable (credentials not stored yet, endpoint offline). The error
        // banner explains the failure; the row gives the operator the concrete
        // initialization target instead of an empty page.
        setBuckets(
          provider.bucket
            ? [{
                bucket: provider.bucket,
                configured: true,
                exists: false,
                region: provider.region,
              }]
            : [],
        );
        setLoadError(true);
        setLoadErrorDetail(getLoadErrorMessage(error, ''));
      } finally {
        if (!signal?.aborted) setLoadingBuckets(false);
      }
    },
    [service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadProviders(controller.signal);
    return () => controller.abort();
  }, [loadProviders]);

  useEffect(() => {
    if (!selectedProviderId) {
      setBuckets([]);
      return undefined;
    }
    const provider = providers.find((item) => item.id === selectedProviderId);
    const controller = new AbortController();
    void loadBuckets(provider, controller.signal);
    return () => controller.abort();
  }, [loadBuckets, providers, selectedProviderId]);

  useEffect(() => {
    if (!selectedProviderId) {
      setCorsCapability(null);
      return undefined;
    }
    const controller = new AbortController();
    service
      .getCapabilities(selectedProviderId, { signal: controller.signal })
      .then((capabilities) => {
        if (controller.signal.aborted) return;
        setCorsCapability({
          providerId: selectedProviderId,
          supported: capabilities.supportsBucketCors,
          maxRules: capabilities.bucketCorsMaxRules,
        });
      })
      .catch(() => {
        // The capability answer is a UX hint, not the authority: the server
        // still refuses an unsupported vendor. Keep the action visible on a
        // failed read so a transient error does not hide a working feature.
        if (!controller.signal.aborted) setCorsCapability(null);
      });
    return () => controller.abort();
  }, [selectedProviderId, service]);

  const refresh = useCallback(async () => {
    setBusy('refresh');
    setNotice(null);
    await loadProviders();
    setBusy(null);
  }, [loadBuckets, loadProviders, selectedProvider]);

  async function useBucket(bucket: string) {
    if (!selectedProvider) return;
    const target = buckets.find((item) => item.bucket === bucket);
    // A provider's signing region is part of the access path. Selecting a
    // bucket from another region would make both the new bucket and every
    // existing object (whose stored locator lacks a region) unreachable.
    if (
      target?.region
      && selectedProvider.region
      && target.region !== selectedProvider.region
    ) {
      setNotice({
        kind: 'error',
        text: t(
          'admin.storage.bucketsAdmin.bucketRegionMismatch',
          'Bucket "{{bucket}}" is in {{bucketRegion}}, but this provider is configured for {{providerRegion}}. Use a provider configuration in the same region, or migrate the existing objects before switching.',
          {
            bucket,
            bucketRegion: target.region,
            providerRegion: selectedProvider.region,
          },
        ),
      });
      return;
    }
    setBusy('use');
    setNotice(null);
    try {
      await service.updateProvider(selectedProvider.id, { bucket });
      await loadProviders();
    } catch (error) {
      setNotice({
        kind: 'error',
        text: withErrorDetail(
          error,
          t('admin.storage.bucketsAdmin.useError', 'The bucket could not be selected.'),
        ),
      });
      setBusy(null);
      return;
    }
    try {
      // 切桶后立即幂等确保该桶存在：厂商侧已存在则 changed=false，不重复创建。
      await service.initializeBucket(selectedProvider.id);
      setNotice({ kind: 'success', text: t('admin.storage.bucketsAdmin.useSuccess', 'Bucket selected and verified.') });
    } catch (error) {
      // 选择已写入：此时再报「未能选择」会让用户重复一次已生效的切换。
      setNotice({
        kind: 'error',
        text: withErrorDetail(
          error,
          t(
            'admin.storage.bucketsAdmin.useSelectedButUnverified',
            'The bucket was selected, but it could not be verified on the vendor.',
          ),
        ),
      });
    } finally {
      setBusy(null);
    }
  }

  async function initializeProviderContent() {
    if (!selectedProvider) return;
    setBusy('initialize');
    setNotice(null);
    try {
      const result = await service.initializeProvider(selectedProvider.id, {
        adoptAsDefault,
      });
      await loadProviders();
      setNotice({
        kind: result.ready ? 'success' : 'error',
        text: result.ready
          ? `${t(
              'admin.storage.bucketsAdmin.initializeSuccess',
              'Storage is ready: bucket "{{bucket}}", {{logical}} logical buckets and {{business}} business bindings verified.',
              {
                bucket: result.bucket,
                logical: result.logicalBucketCount,
                business: result.businessBindingCount,
              },
            )}${
              result.routingSwitched
                ? ` ${t(
                    'admin.storage.bucketsAdmin.initializeAdopted',
                    'All business now routes to this provider.',
                  )}`
                : ''
            }`
          : t(
              'admin.storage.bucketsAdmin.initializeNotReady',
              'Provider initialized partially, but storage is not production-ready yet: {{detail}}',
              {
                detail: result.readinessError
                  ?? 'object write/read/delete or multipart upload verification failed.',
              },
            ),
      });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: withErrorDetail(
          error,
          t(
            'admin.storage.bucketsAdmin.initializeError',
            'Provider initialization failed. Check the cloud account credentials and bucket name, then retry.',
          ),
        ),
      });
    } finally {
      setBusy(null);
    }
  }

  async function verifyConfiguredBucket() {
    if (!selectedProvider) return;
    setBusy('verify');
    setNotice(null);
    try {
      const result = await service.headBucket(selectedProvider.id);
      setNotice({
        kind: result.exists ? 'success' : 'error',
        text: result.exists
          ? t('admin.storage.bucketsAdmin.verifyExists', 'The configured bucket exists.')
          : t('admin.storage.bucketsAdmin.verifyMissing', 'The configured bucket does not exist yet.'),
      });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: withErrorDetail(
          error,
          t('admin.storage.bucketsAdmin.verifyError', 'The bucket could not be verified.'),
        ),
      });
    } finally {
      setBusy(null);
    }
  }

  async function deleteConfiguredBucket() {
    if (!selectedProvider) return;
    setBusy('delete');
    setNotice(null);
    try {
      await service.deleteBucket(selectedProvider.id);
      setPendingDelete(false);
      // The deleted bucket is the one the browser may have open; leaving it
      // mounted would keep listing a bucket that no longer exists.
      setBrowsingProvider(null);
      await loadProviders();
      setNotice({ kind: 'success', text: t('admin.storage.bucketsAdmin.deleteSuccess', 'The configured bucket was removed.') });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: withErrorDetail(
          error,
          t(
            'admin.storage.bucketsAdmin.deleteError',
            'The configured bucket could not be removed.',
          ),
        ),
      });
    } finally {
      setBusy(null);
    }
  }

  const disabled = busy !== null || loadingProviders || loadingBuckets;
  const configuredBucket = selectedProvider?.bucket ?? '';
  /**
   * CORS is a policy on the vendor bucket, and vendors differ: a host
   * filesystem has no vendor policy, MinIO does not implement the S3 CORS API,
   * and Google Cloud Storage only accepts CORS through its JSON API. The
   * capability comes from the server (provider kind), with the historical local
   * check as the fallback while it loads or when the read fails.
   */
  const corsCapabilityForProvider =
    corsCapability?.providerId === selectedProviderId ? corsCapability : null;
  const corsSupported = corsCapabilityForProvider
    ? corsCapabilityForProvider.supported
    : Boolean(selectedProvider && selectedProvider.providerKind !== 'local_filesystem');
  const corsMaxRules = corsCapabilityForProvider?.maxRules ?? 100;
  const showCorsUnsupportedHint = Boolean(
    selectedProvider
      && corsCapabilityForProvider
      && !corsCapabilityForProvider.supported
      // Local storage has no vendor policy at all; a banner explaining a
      // missing vendor API would only confuse that deployment.
      && selectedProvider.providerKind !== 'local_filesystem',
  );

  return (
    <div className={`${CARD_CLASS} flex h-full min-h-0 w-full flex-col overflow-hidden`}>
      <div className="shrink-0 border-b border-slate-200 dark:border-white/10">
        <div className="flex flex-col gap-3 p-3 md:flex-row md:items-end md:justify-between">
          <div className="min-w-[16rem] flex-1">
            <select
              aria-label={t('admin.storage.bucketsAdmin.provider', 'Storage provider')}
              className={`${SELECT_CLASS} w-full`}
              disabled={loadingProviders || providers.length === 0}
              value={selectedProviderId}
              onChange={(event) => {
                setSelectedProviderId(event.target.value);
                setNotice(null);
                setBrowsingProvider(null);
              }}
            >
              {providers.length === 0 ? (
                <option value="">{t('admin.storage.bucketsAdmin.noProviders', 'No active storage provider yet.')}</option>
              ) : null}
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {providerDisplayName(t, provider)} · {provider.bucket}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className={SECONDARY_BUTTON_CLASS}
              disabled={disabled}
              type="button"
              onClick={() => void refresh()}
            >
              {busy === 'refresh' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {t('admin.storage.reload', 'Reload')}
            </button>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <input
                type="checkbox"
                checked={adoptAsDefault}
                disabled={disabled}
                onChange={(event) => setAdoptAsDefault(event.target.checked)}
              />
              {t('admin.storage.bucketsAdmin.initializeAdopt', 'Route default business to this provider')}
            </label>
            <button
              className={PRIMARY_BUTTON_CLASS}
              disabled={disabled || !selectedProvider}
              type="button"
              onClick={() => void initializeProviderContent()}
            >
              {busy === 'initialize' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {t('admin.storage.bucketsAdmin.initialize', 'Initialize provider')}
            </button>
            <button
              className={SECONDARY_BUTTON_CLASS}
              disabled={disabled || !selectedProvider}
              type="button"
              onClick={() => void verifyConfiguredBucket()}
            >
              {t('admin.storage.bucketsAdmin.verify', 'Verify')}
            </button>
            <button
              className={SECONDARY_BUTTON_CLASS}
              disabled={disabled || !selectedProvider}
              type="button"
              onClick={() => setPendingDelete(true)}
            >
              <Trash2 className="h-4 w-4" />
              {t('admin.storage.bucketsAdmin.deleteBucket', 'Delete bucket')}
            </button>
            {onManageProviders ? (
              <button className={SECONDARY_BUTTON_CLASS} type="button" onClick={onManageProviders}>
                <Settings2 className="h-4 w-4" />
                {t('admin.storage.bucketsAdmin.manageProviders', 'Provider settings')}
              </button>
            ) : null}
          </div>
        </div>
        {configuredBucket || notice || pendingDelete ? (
          <div className="border-t border-slate-200 dark:border-white/10">
            {configuredBucket ? (
              <div className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
                {t('admin.storage.bucketsAdmin.configuredBucket', 'Configured bucket')}: <span className="font-mono">{configuredBucket}</span>
              </div>
            ) : null}
            {notice ? (
              <div
                className={`flex items-start gap-2 border-t border-slate-200 px-3 py-2 text-sm first:border-t-0 dark:border-white/10 ${
                  notice.kind === 'success'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                }`}
                role={notice.kind === 'error' ? 'alert' : 'status'}
              >
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{notice.text}</span>
              </div>
            ) : null}
            {pendingDelete ? (
              <div className="border-t border-slate-200 p-3 dark:border-white/10">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  <p>{t('admin.storage.bucketsAdmin.deleteConfirm', 'Delete the configured bucket on the vendor? Objects inside it are not removed by this console.')}</p>
                  <div className="mt-2 flex gap-2">
                    <button
                      className={PRIMARY_BUTTON_CLASS}
                      disabled={busy !== null}
                      type="button"
                      onClick={() => void deleteConfiguredBucket()}
                    >
                      {t('admin.storage.dialog.save', 'Confirm')}
                    </button>
                    <button
                      className={SECONDARY_BUTTON_CLASS}
                      disabled={busy !== null}
                      type="button"
                      onClick={() => setPendingDelete(false)}
                    >
                      {t('admin.storage.dialog.cancel', 'Cancel')}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
        {showCorsUnsupportedHint ? (
          <div
            className="border-t border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200"
            role="note"
          >
            {t(
              'admin.storage.bucketsAdmin.corsUnsupported',
              'This storage vendor does not expose bucket CORS through the S3 API, so the action is hidden. Configure browser access in the vendor console instead.',
            )}
          </div>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <BucketInventoryPanel
          buckets={buckets}
          busy={busy !== null}
          configuredBucket={configuredBucket}
          corsSupported={corsSupported}
          dateFormatter={dateFormatter}
          loadError={loadError}
          loadErrorDetail={loadErrorDetail}
          loading={loadingBuckets}
          onBrowse={(bucket) => {
            setBrowsingProvider(
              selectedProvider
                ? {
                    ...selectedProvider,
                    bucket: bucket.bucket,
                    region: bucket.region ?? selectedProvider.region,
                  }
                : null,
            );
          }}
          onCors={(bucket) => setCorsBucket(bucket)}
          onPrimaryAction={(bucket) => {
            const isConfigured = bucket.configured || bucket.bucket === configuredBucket;
            const exists = bucket.exists !== false;
            if (isConfigured && !exists) {
              void initializeProviderContent();
              return;
            }
            void useBucket(bucket.bucket);
          }}
          t={t}
        />
      </div>

      {browsingProvider ? (
        renderObjectBrowser ? (
          renderObjectBrowser(browsingProvider, service)
        ) : (
          <BucketObjectManagerDialog
            key={`${browsingProvider.id}-${browsingProvider.bucket}`}
            bucket={browsingProvider.bucket}
            onOpenChange={(open) => {
              if (!open) {
                setBrowsingProvider(null);
              }
            }}
            open
            provider={browsingProvider}
            region={browsingProvider.region}
            service={service}
            size="fullscreen"
          />
        )
      ) : null}

      {corsBucket && selectedProvider ? (
        <BucketCorsDialog
          bucket={corsBucket}
          maxRules={corsMaxRules}
          provider={selectedProvider}
          service={service}
          onClose={() => setCorsBucket(null)}
        />
      ) : null}
    </div>
  );
}
