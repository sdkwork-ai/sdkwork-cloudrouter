import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Loader2, Plus, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UpstreamAccountGroupModelListEntry } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { parseModelNames } from './components';
import { fetchUpstreamResourceCatalog, previewUpstreamAccountGroupInitialization } from './upstreamService';

/**
 * Declares what an account group serves: a set of vendors and, per vendor, the
 * models it stocks.
 *
 * The distinction this component has to make visible is that this is a
 * **supply declaration**, not a ban. Leaving everything empty does not mean
 * "serves nothing" — it means "not constrained", and routing keeps every group.
 * The model whitelist decides narrowing, and the blacklist decides rejection,
 * so the copy here says "supports" and the blacklist says "forbidden".
 *
 * The vendor catalog can carry dozens of entries. Listing all of them as chips
 * made the form unreadable, so selection is now: chosen vendors stay visible as
 * removable chips, and the rest are reachable from a hover/focus popover with a
 * filter. Adding a vendor still asks the backend what models it initializes, so
 * the operator gets the catalog defaults without losing edits they already made.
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const pickerRef = useRef<HTMLDivElement | null>(null);
  // 预览请求回来时可能已经移除了这个 vendor，用 ref 读取最新选择避免把模型补回去。
  const vendorsRef = useRef(vendors);
  vendorsRef.current = vendors;

  useEffect(() => {
    let cancelled = false;
    void fetchUpstreamResourceCatalog()
      .then((catalog) => {
        if (cancelled || !catalog || !Array.isArray(catalog.resources)) return;
        const labels = new Map<string, string>();
        for (const resource of catalog.resources) {
          if (resource.resourceType !== 'vendor' || !resource.vendorCode) continue;
          labels.set(resource.vendorCode, `${resource.displayName} (${resource.vendorCode})`);
        }
        // Vendors already declared but absent from the catalog must stay
        // selectable, otherwise a stale declaration becomes impossible to clear.
        for (const vendor of vendorsRef.current) {
          if (!labels.has(vendor)) labels.set(vendor, vendor);
        }
        setAvailable([...labels.entries()].map(([vendorCode, label]) => ({ vendorCode, label })));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Esc 关闭、点击弹层外部关闭；弹层自身在 hover 区域内，移出即关闭。
  useEffect(() => {
    if (!pickerOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      const root = pickerRef.current;
      if (root && event.target instanceof Node && !root.contains(event.target)) setPickerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [pickerOpen]);

  const options = useMemo(() => {
    const known = new Set(available.map((option) => option.vendorCode));
    const extras = vendors.filter((vendor) => !known.has(vendor)).map((vendor) => ({ vendorCode: vendor, label: vendor }));
    return [...available, ...extras];
  }, [available, vendors]);

  const labels = useMemo(() => new Map(options.map((option) => [option.vendorCode, option.label])), [options]);

  /** 可添加的 vendor：排除已选，支持按名称/代码过滤。 */
  const addable = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return options.filter((option) => {
      if (vendors.includes(option.vendorCode)) return false;
      if (keyword === '') return true;
      return option.label.toLowerCase().includes(keyword) || option.vendorCode.includes(keyword);
    });
  }, [options, query, vendors]);

  /** Selecting a vendor fills in its catalog models without erasing edits. */
  const addVendor = useCallback(
    async (vendorCode: string) => {
      if (vendors.includes(vendorCode)) return;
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
        if (!vendorsRef.current.includes(vendorCode)) return;
        onEntriesChange(preview.models);
      } catch {
        setError(t('admin.upstream.accountGroup.support.initializeFailed'));
      } finally {
        setPreviewing(null);
      }
    },
    [entries, onEntriesChange, onVendorsChange, t, vendors],
  );

  const removeVendor = useCallback(
    (vendorCode: string) => {
      onVendorsChange(vendors.filter((vendor) => vendor !== vendorCode));
      onEntriesChange(entries.filter((entry) => entry.vendorCode !== vendorCode));
      setDrafts((current) => {
        if (!(vendorCode in current)) return current;
        const next = { ...current };
        delete next[vendorCode];
        return next;
      });
    },
    [entries, onEntriesChange, onVendorsChange, vendors],
  );

  const setModels = useCallback(
    (vendorCode: string, models: string[]) => {
      onEntriesChange([
        ...entries.filter((entry) => entry.vendorCode !== vendorCode),
        { vendorCode, models },
      ]);
    },
    [entries, onEntriesChange],
  );

  const commitDraft = useCallback(
    (vendorCode: string) => {
      const names = parseModelNames(drafts[vendorCode] ?? '');
      setDrafts((current) => (current[vendorCode] ? { ...current, [vendorCode]: '' } : current));
      if (names.length === 0) return;
      const currentModels = entries.find((entry) => entry.vendorCode === vendorCode)?.models ?? [];
      const next = [...currentModels];
      for (const name of names) {
        if (!next.includes(name)) next.push(name);
      }
      if (next.length !== currentModels.length) setModels(vendorCode, next);
    },
    [drafts, entries, setModels],
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/[0.02]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            {t('admin.upstream.accountGroup.support.title')}
          </h4>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {t('admin.upstream.accountGroup.support.hint')}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600 dark:bg-white/10 dark:text-slate-300">
          {t('admin.upstream.accountGroup.support.selectedVendors', { count: vendors.length })}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {vendors.map((vendorCode) => {
          const label = labels.get(vendorCode) ?? vendorCode;
          return (
            <span
              key={vendorCode}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-lobster-300 bg-lobster-50 py-0.5 pl-2.5 pr-1 text-xs font-medium text-lobster-700 dark:border-lobster-500/30 dark:bg-lobster-500/10 dark:text-lobster-300"
            >
              <span className="max-w-40 truncate" title={label}>{label}</span>
              <button
                type="button"
                aria-label={t('admin.upstream.accountGroup.support.removeVendor', { vendor: label })}
                className="rounded-full p-0.5 text-lobster-500 transition hover:bg-lobster-200/60 hover:text-lobster-700 dark:text-lobster-300 dark:hover:bg-lobster-500/20"
                onClick={() => removeVendor(vendorCode)}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          );
        })}

        <div
          ref={pickerRef}
          className="relative"
          onPointerEnter={() => setPickerOpen(true)}
          onPointerLeave={() => setPickerOpen(false)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPickerOpen(false);
          }}
        >
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={pickerOpen}
            className={`inline-flex h-7 items-center gap-1 rounded-full border border-dashed px-2.5 text-xs font-semibold transition ${
              pickerOpen
                ? 'border-lobster-500 bg-lobster-50 text-lobster-700 dark:border-lobster-500/50 dark:bg-lobster-500/10 dark:text-lobster-300'
                : 'border-slate-300 text-slate-600 hover:border-lobster-400 hover:text-lobster-700 dark:border-white/15 dark:text-slate-300 dark:hover:border-lobster-500/50 dark:hover:text-lobster-300'
            }`}
            onClick={() => setPickerOpen(true)}
            onFocus={() => setPickerOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('admin.upstream.accountGroup.support.addVendor')}
            <ChevronDown className={`h-3 w-3 transition ${pickerOpen ? 'rotate-180' : ''}`} />
          </button>

          {pickerOpen ? (
            <div
              role="listbox"
              aria-label={t('admin.upstream.accountGroup.support.addVendor')}
              className="absolute left-0 top-full z-30 mt-1.5 w-72 max-w-[calc(100vw-4rem)] rounded-lg border border-slate-200 bg-white p-2 shadow-2xl dark:border-white/10 dark:bg-[#1f1f1f]"
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  placeholder={t('admin.upstream.accountGroup.support.vendorSearch')}
                  className="h-8 w-full rounded-md border border-slate-200 bg-white pl-7 pr-2 text-xs text-slate-900 outline-none transition focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setPickerOpen(false);
                  }}
                />
              </div>
              <div className="mt-1.5 max-h-64 overflow-y-auto">
                {addable.length === 0 ? (
                  <p className="px-2 py-4 text-center text-xs text-slate-400">
                    {options.length === 0
                      ? t('admin.upstream.accountGroup.support.empty')
                      : query.trim() !== ''
                        ? t('admin.upstream.accountGroup.support.noVendorMatch')
                        : t('admin.upstream.accountGroup.support.allVendorsSelected')}
                  </p>
                ) : (
                  addable.map((option) => (
                    <button
                      key={option.vendorCode}
                      type="button"
                      role="option"
                      aria-selected={false}
                      title={option.label}
                      disabled={previewing !== null}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs text-slate-700 transition hover:bg-lobster-50 disabled:opacity-60 dark:text-slate-200 dark:hover:bg-lobster-500/10"
                      onClick={() => void addVendor(option.vendorCode)}
                    >
                      <span className="min-w-0 truncate">{option.label}</span>
                      {previewing === option.vendorCode
                        ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-lobster-500" />
                        : <Plus className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
                    </button>
                  ))
                )}
              </div>
              <p className="border-t border-slate-100 px-1 pt-1.5 text-[10px] text-slate-400 dark:border-white/10">
                {t('admin.upstream.accountGroup.support.pickerHint')}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {vendors.length === 0 ? (
        <p className="mt-3 rounded-md border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
          {t('admin.upstream.accountGroup.support.emptySelection')}
        </p>
      ) : (
        <div className="mt-3 grid gap-2">
          {vendors.map((vendorCode) => {
            const entry = entries.find((item) => item.vendorCode === vendorCode);
            const models = entry?.models ?? [];
            const busy = previewing === vendorCode;
            return (
              <div key={vendorCode} className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-100" title={labels.get(vendorCode) ?? vendorCode}>
                      {labels.get(vendorCode) ?? vendorCode}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{vendorCode}</span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 shadow-sm dark:bg-white/10 dark:text-slate-300">
                    {busy ? <Loader2 className="h-3 w-3 animate-spin text-lobster-500" /> : null}
                    {models.length === 0
                      ? t('admin.upstream.accountGroup.support.entireVendor')
                      : t('admin.upstream.accountGroup.support.modelCount', { count: models.length })}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {models.map((model) => (
                    <span
                      key={model}
                      className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white py-0.5 pl-1.5 pr-0.5 font-mono text-[10px] text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                    >
                      {model}
                      <button
                        type="button"
                        aria-label={t('admin.upstream.accountGroup.support.removeModel', { model })}
                        className="rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-white/10"
                        onClick={() => setModels(vendorCode, models.filter((item) => item !== model))}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
                  {models.length === 0 ? (
                    <span className="text-[11px] text-slate-400">
                      {t('admin.upstream.accountGroup.support.entireVendorHint')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="ml-1 text-[11px] font-medium text-slate-400 transition hover:text-lobster-600 hover:underline dark:hover:text-lobster-400"
                      onClick={() => setModels(vendorCode, [])}
                    >
                      {t('admin.upstream.accountGroup.support.clearModels')}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  className="mt-2 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none transition focus:border-lobster-500 dark:border-white/10 dark:bg-black/20 dark:text-white"
                  value={drafts[vendorCode] ?? ''}
                  placeholder={t('admin.upstream.accountGroup.support.addModelPlaceholder')}
                  onChange={(event) => setDrafts((current) => ({ ...current, [vendorCode]: event.currentTarget.value }))}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ',') {
                      event.preventDefault();
                      commitDraft(vendorCode);
                    }
                  }}
                  onBlur={() => commitDraft(vendorCode)}
                />
              </div>
            );
          })}
        </div>
      )}

      {error ? <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{error}</p> : null}
    </div>
  );
}
