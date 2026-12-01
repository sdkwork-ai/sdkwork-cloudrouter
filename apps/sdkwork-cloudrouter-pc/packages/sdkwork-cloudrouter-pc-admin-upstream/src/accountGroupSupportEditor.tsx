import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UpstreamAccountGroupModelListEntry } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { previewUpstreamAccountGroupInitialization } from './upstreamService';

/**
 * Declares what an account group serves: a set of vendors and, per vendor, the
 * models it stocks.
 *
 * The distinction this component has to make visible is that this is a
 * **supply declaration**, not a ban. Leaving everything empty does not mean
 * "serves nothing" — it means "not constrained", and routing keeps every group.
 * The model blacklist below still decides rejection, so the copy here says
 * "supports" and the blacklist says "forbidden".
 */
export function AccountGroupSupportEditor({
  vendors,
  entries,
  onVendorsChange,
  onEntriesChange,
}: {
  vendors: string[];
  entries: UpstreamAccountGroupModelListEntry[];
  onVendorsChange: (vendors: string[]) => void;
  onEntriesChange: (entries: UpstreamAccountGroupModelListEntry[]) => void;
}) {
  const { t } = useTranslation();
  const [available, setAvailable] = useState<{ vendorCode: string; label: string }[]>([]);
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import('./upstreamService')
      .then((service) => service.fetchUpstreamResourceCatalog())
      .then((catalog) => {
        if (cancelled || !catalog || !Array.isArray(catalog.resources)) return;
        const labels = new Map<string, string>();
        for (const resource of catalog.resources) {
          if (resource.resourceType !== 'vendor' || !resource.vendorCode) continue;
          labels.set(resource.vendorCode, `${resource.displayName} (${resource.vendorCode})`);
        }
        // Vendors already declared but absent from the catalog must stay
        // selectable, otherwise a stale declaration becomes impossible to clear.
        for (const vendor of vendors) {
          if (!labels.has(vendor)) labels.set(vendor, vendor);
        }
        setAvailable([...labels.entries()].map(([vendorCode, label]) => ({ vendorCode, label })));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // The vendor list only needs the catalog once; declared vendors are merged
    // on every render from `vendors` below instead of re-fetching.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = useMemo(() => {
    const known = new Set(available.map((option) => option.vendorCode));
    const extras = vendors.filter((vendor) => !known.has(vendor)).map((vendor) => ({ vendorCode: vendor, label: vendor }));
    return [...available, ...extras];
  }, [available, vendors]);

  /** Selecting a vendor fills in its catalog models without erasing edits. */
  const toggleVendor = useCallback(
    async (vendorCode: string) => {
      const selected = vendors.includes(vendorCode);
      if (selected) {
        onVendorsChange(vendors.filter((vendor) => vendor !== vendorCode));
        onEntriesChange(entries.filter((entry) => entry.vendorCode !== vendorCode));
        return;
      }
      const nextVendors = [...vendors, vendorCode];
      onVendorsChange(nextVendors);
      if (entries.some((entry) => entry.vendorCode === vendorCode)) return;
      setPreviewing(vendorCode);
      setError(null);
      try {
        const preview = await previewUpstreamAccountGroupInitialization({
          vendorCodes: [...nextVendors],
          existingModels: entries,
        });
        onEntriesChange(preview.models);
      } catch {
        setError(t('admin.upstream.accountGroup.support.initializeFailed'));
      } finally {
        setPreviewing(null);
      }
    },
    [entries, onEntriesChange, onVendorsChange, t, vendors],
  );

  const setModels = useCallback(
    (vendorCode: string, models: string[]) => {
      const next = entries.filter((entry) => entry.vendorCode !== vendorCode);
      next.push({ vendorCode, models });
      onEntriesChange(next);
    },
    [entries, onEntriesChange],
  );

  return (
    <div className="rounded-lg border border-slate-200 p-3 dark:border-white/10">
      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
        {t('admin.upstream.accountGroup.support.title')}
      </h4>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        {t('admin.upstream.accountGroup.support.hint')}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.length === 0 ? (
          <span className="text-xs text-slate-400">{t('admin.upstream.accountGroup.support.empty')}</span>
        ) : (
          options.map((option) => {
            const active = vendors.includes(option.vendorCode);
            return (
              <button
                key={option.vendorCode}
                type="button"
                disabled={previewing !== null}
                className={`rounded-full border px-2.5 py-1 text-xs transition ${
                  active
                    ? 'border-lobster-500 bg-lobster-50 text-lobster-700 dark:bg-lobster-500/10 dark:text-lobster-300'
                    : 'border-slate-300 text-slate-600 hover:border-lobster-400 dark:border-white/10 dark:text-slate-300'
                } ${previewing === option.vendorCode ? 'opacity-60' : ''}`}
                onClick={() => void toggleVendor(option.vendorCode)}
              >
                {option.label}
              </button>
            );
          })
        )}
      </div>
      {error ? <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{error}</p> : null}
      <div className="mt-3 space-y-2">
        {entries.map((entry) => (
          <div key={entry.vendorCode} className="rounded-md bg-slate-50 p-2 dark:bg-white/5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">{entry.vendorCode}</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {entry.models.length === 0
                  ? t('admin.upstream.accountGroup.support.entireVendor')
                  : t('admin.upstream.accountGroup.support.modelCount', { count: entry.models.length })}
              </span>
            </div>
            <input
              type="text"
              className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-black dark:text-white"
              value={entry.models.join(', ')}
              placeholder={t('admin.upstream.accountGroup.support.modelsPlaceholder')}
              onChange={(event) =>
                setModels(
                  entry.vendorCode,
                  event.currentTarget.value
                    .split(',')
                    .map((model) => model.trim())
                    .filter((model) => model.length > 0),
                )
              }
            />
          </div>
        ))}
      </div>
      {entries.some((entry) => entry.models.length === 0) ? (
        <p className="mt-2 text-[11px] text-amber-600 dark:text-amber-400">
          {t('admin.upstream.accountGroup.support.entireVendorHint')}
        </p>
      ) : null}
    </div>
  );
}
