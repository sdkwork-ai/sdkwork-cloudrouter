import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Pencil, Plus, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UpstreamAccountGroupModelListEntry } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { parseModelNames } from './components';
import {
  initializeUpstreamAccountGroupVendorModels,
  previewUpstreamAccountGroupInitialization,
} from './upstreamService';
import {
  filterCandidateModels,
  missingCandidateModels,
  modelsOutsideCatalog,
  modelKey,
  normalizeSupportedModelEntries,
  prependModelNames,
  removeModelName,
  renameModel,
} from './modelSupport';

type Translate = ReturnType<typeof useTranslation>['t'];

const GROUP_TYPES = ['mixed', 'llm', 'image', 'video', 'audio', 'music', 'other'] as const;
type GroupType = (typeof GROUP_TYPES)[number];

function asGroupType(value: string): GroupType {
  return (GROUP_TYPES as readonly string[]).includes(value) ? (value as GroupType) : 'mixed';
}

function candidateCacheKey(groupType: GroupType, vendorCode: string): string {
  return `${groupType}:${vendorCode.trim().toLowerCase()}`;
}

type VendorInitializationState =
  | { status: 'initializing' }
  | { status: 'done'; modelCount: number }
  | { status: 'failed' };

const SUPPORTED_MODELS_KEY_PREFIX = 'admin.upstream.accountGroup.supportedModels';

/**
 * 账号分组支持模型的模型选择器（分组只中转这里配置支持的模型）。
 *
 * 交互目标：
 * - 从目录添加供应商后自动带出该供应商在当前分组类型下的**全部**模型；
 * - 模型以独立 item 展示（不是逗号分隔的输入框），每条可删除，也可从目录
 *   下拉或直接输入名称新增；
 * - 所有候选都渲染出来（换行而不是截断），并保留「空列表 = 该供应商全部
 *   模型」的历史语义：清空后卡片会明确显示为「全部模型」，而不是看起来像
 *   没配置。
 *
 * 候选目录按 `分组类型 + vendor` 缓存在组件内部，账号分组弹窗只负责持有
 * 条目本身；黑名单与供应商抽屉仍使用旧的紧凑编辑器。
 */
export function ModelSupportEditor({
  entries,
  vendors,
  groupType,
  className,
  onChange,
  onModelCountChange,
}: {
  entries: UpstreamAccountGroupModelListEntry[];
  vendors: { vendorCode: string; label: string }[];
  /** 分组类型决定候选模型范围（LLM 分组只列文本模型）。 */
  groupType: string;
  className?: string;
  onChange: (entries: UpstreamAccountGroupModelListEntry[]) => void;
  /** 「支持模型」页签的徽标使用实际可放行的模型数（全部模型按目录数量计）。 */
  onModelCountChange?: (count: number) => void;
}) {
  const { t } = useTranslation();
  const groupTypeRef = useRef(groupType);
  groupTypeRef.current = groupType;
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  /**
   * Apply a model-list change immediately to the ref as well as the parent
   * state, so async callbacks (auto initialization in particular) always merge
   * into the latest list even before React commits the intermediate render.
   */
  const commitEntries = useCallback((next: UpstreamAccountGroupModelListEntry[]) => {
    entriesRef.current = next;
    onChangeRef.current(next);
  }, []);

  /** 候选目录缓存：key = `${groupType}:${vendorCode}`；null = 目录不可用。 */
  const [candidateCache, setCandidateCache] = useState<Record<string, string[] | null>>({});
  const cacheRef = useRef<Record<string, string[] | null>>({});
  const pendingRef = useRef<Set<string>>(new Set());
  const requestVersionRef = useRef<Record<string, number>>({});
  const autoFillRef = useRef<Set<string>>(new Set());
  const initializeVendorModelsRef = useRef<(vendorCode: string) => void>(() => {});
  const [pendingCache, setPendingCache] = useState<Record<string, true>>({});
  const [initializationStates, setInitializationStates] = useState<Record<string, VendorInitializationState>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const pickerRef = useRef<HTMLDivElement | null>(null);

  const normalizedEntries = useMemo(() => normalizeSupportedModelEntries(entries), [entries]);
  const selectedVendorKeys = useMemo(
    () => new Set(normalizedEntries.map((entry) => entry.vendorCode.toLowerCase())),
    [normalizedEntries],
  );
  // 空模型列表表示「该 vendor 全部模型」，计数时用目录候选数；目录尚未返回
  // 时至少计 1，避免标题显示「0 个模型」而实际上允许全部。
  const effectiveModelCount = useMemo(
    () => normalizedEntries.reduce((sum, entry) => {
      if (entry.models.length > 0) return sum + entry.models.length;
      const cacheKey = candidateCacheKey(asGroupType(groupType), entry.vendorCode);
      const candidates = candidateCache[cacheKey];
      return sum + (candidates === null || candidates === undefined ? 1 : candidates.length);
    }, 0),
    [candidateCache, groupType, normalizedEntries],
  );

  useEffect(() => {
    onModelCountChange?.(effectiveModelCount);
  }, [effectiveModelCount, onModelCountChange]);

  const setPendingKey = useCallback((key: string, pending: boolean) => {
    setPendingCache((current) => {
      if (pending) {
        if (key in current) return current;
        return { ...current, [key]: true };
      }
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }, []);

  /**
   * Bounded concurrency：一个分组可以引用多个供应商，逐条串行太慢，全部并发
   * 又会把目录端点打成请求风暴。
   */
  const loadCandidates = useCallback((codes: string[], options: { force?: boolean } = {}) => {
    const type = asGroupType(groupTypeRef.current);
    const seen = new Set<string>();
    const queue: { vendorCode: string; cacheKey: string }[] = [];
    for (const rawCode of codes) {
      const vendorCode = rawCode.trim();
      if (vendorCode === '') continue;
      const cacheKey = candidateCacheKey(type, vendorCode);
      if (seen.has(cacheKey)) continue;
      seen.add(cacheKey);
      if (!options.force && (cacheKey in cacheRef.current || pendingRef.current.has(cacheKey))) continue;
      queue.push({ vendorCode, cacheKey });
    }
    if (queue.length === 0) return Promise.resolve();

    const versions = new Map<string, number>();
    for (const { cacheKey } of queue) {
      const version = (requestVersionRef.current[cacheKey] ?? 0) + 1;
      requestVersionRef.current[cacheKey] = version;
      versions.set(cacheKey, version);
      pendingRef.current.add(cacheKey);
      setPendingKey(cacheKey, true);
    }

    const worker = async (): Promise<void> => {
      for (;;) {
        const item = queue.shift();
        if (item === undefined) return;
        const { vendorCode, cacheKey } = item;
        const version = versions.get(cacheKey) ?? 0;
        try {
          const preview = await previewUpstreamAccountGroupInitialization({
            vendorCodes: [vendorCode],
            groupType: type,
          });
          // 初始化/刷新可能在同一 vendor 上发起新请求；晚到的旧响应不能覆盖新结果。
          if (requestVersionRef.current[cacheKey] !== version) continue;
          const models = preview.models
            .find((entry) => entry.vendorCode.toLowerCase() === vendorCode.toLowerCase())
            ?.models ?? [];
          cacheRef.current[cacheKey] = models;
          setCandidateCache({ ...cacheRef.current });
          // 首次从目录添加的 vendor：候选到达后补齐全集。只在该条目仍是空列表
          // 时补，避免覆盖运营已经手工输入的模型；分组类型已切换则放弃。
          if (type === asGroupType(groupTypeRef.current) && autoFillRef.current.has(cacheKey)) {
            autoFillRef.current.delete(cacheKey);
            if (models.length > 0) {
              const current = entriesRef.current;
              const target = current.find(
                (entry) => entry.vendorCode.toLowerCase() === vendorCode.toLowerCase(),
              );
              if (target !== undefined && target.models.length === 0) {
                commitEntries(current.map((entry) => (
                  entry.vendorCode.toLowerCase() === vendorCode.toLowerCase() ? { ...entry, models } : entry
                )));
              }
            }
          }
        } catch {
          if (requestVersionRef.current[cacheKey] !== version) continue;
          // 目录不可用时不隐藏供应商，也不把条目删掉：让运营仍可手工输入模型。
          cacheRef.current[cacheKey] = null;
          autoFillRef.current.delete(cacheKey);
          setCandidateCache({ ...cacheRef.current });
        } finally {
          if (requestVersionRef.current[cacheKey] === version) {
            pendingRef.current.delete(cacheKey);
            setPendingKey(cacheKey, false);
          }
        }
      }
    };
    return Promise.all(Array.from({ length: Math.min(3, queue.length) }, () => worker()))
      .then(() => undefined);
  }, [commitEntries, setPendingKey]);

  // 已保存的条目（编辑/复制）也要拉候选：否则卡片没法展示目录全量，也没法
  // 在下拉里补选。分组类型变化时按新类型重新拉一遍。
  const entryVendorsKey = normalizedEntries.map((entry) => entry.vendorCode).join('\u0000');
  useEffect(() => {
    if (entryVendorsKey === '') return;
    void loadCandidates(entryVendorsKey.split('\u0000'));
  }, [entryVendorsKey, groupType, loadCandidates]);

  // 供应商选择器：Esc / 点击外部关闭。
  useEffect(() => {
    if (!pickerOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPickerOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      const root = pickerRef.current;
      if (root !== null && event.target instanceof Node && !root.contains(event.target)) {
        setPickerOpen(false);
        setPickerQuery('');
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [pickerOpen]);

  const options = useMemo(() => {
    const byCode = new Map<string, { vendorCode: string; label: string }>();
    for (const vendor of vendors) {
      const code = vendor.vendorCode.trim();
      if (code === '') continue;
      byCode.set(code.toLowerCase(), { vendorCode: code, label: vendor.label || code });
    }
    // 已配置但目录中已下线的 vendor 仍要可见、可移除。
    for (const entry of normalizedEntries) {
      const key = entry.vendorCode.toLowerCase();
      if (!byCode.has(key)) byCode.set(key, { vendorCode: entry.vendorCode, label: entry.vendorCode });
    }
    return [...byCode.values()].sort((left, right) => left.label.localeCompare(right.label));
  }, [vendors, normalizedEntries]);

  const addableVendors = useMemo(() => {
    const keyword = pickerQuery.trim().toLowerCase();
    return options.filter((option) => {
      if (selectedVendorKeys.has(option.vendorCode.toLowerCase())) return false;
      if (keyword === '') return true;
      return option.label.toLowerCase().includes(keyword)
        || option.vendorCode.toLowerCase().includes(keyword);
    });
  }, [options, pickerQuery, selectedVendorKeys]);

  const clearInitializationState = useCallback((vendorCode: string) => {
    const cacheKey = candidateCacheKey(asGroupType(groupTypeRef.current), vendorCode);
    setInitializationStates((current) => {
      if (!(cacheKey in current)) return current;
      const next = { ...current };
      delete next[cacheKey];
      return next;
    });
  }, []);

  const addVendor = useCallback((vendorCode: string) => {
    const code = vendorCode.trim();
    if (code === '') return;
    const current = entriesRef.current;
    if (current.some((entry) => entry.vendorCode.toLowerCase() === code.toLowerCase())) return;
    const type = asGroupType(groupTypeRef.current);
    const cacheKey = candidateCacheKey(type, code);
    const cached = cacheRef.current[cacheKey];
    clearInitializationState(code);
    commitEntries([...current, { vendorCode: code, models: cached ?? [] }]);
    if (cached === undefined) {
      // 候选还没拉过：先读取目录，目录为空或不可用时自动调用 sdkwork-models 初始化。
      autoFillRef.current.add(cacheKey);
      void loadCandidates([code]).then(() => {
        const candidates = cacheRef.current[cacheKey];
        if (candidates === null || candidates === undefined || candidates.length === 0) {
          initializeVendorModelsRef.current(code);
        }
      });
      return;
    }
    // 目录已有且为空（历史缓存或上次拉取失败）时，新增供应商同样自动初始化并回填。
    if (cached === null || cached.length === 0) {
      initializeVendorModelsRef.current(code);
    }
  }, [clearInitializationState, commitEntries, loadCandidates]);

  const removeVendor = useCallback((vendorCode: string) => {
    clearInitializationState(vendorCode);
    commitEntries(entriesRef.current.filter((entry) => entry.vendorCode !== vendorCode));
  }, [clearInitializationState, commitEntries]);

  const setVendorModels = useCallback((vendorCode: string, models: string[]) => {
    clearInitializationState(vendorCode);
    commitEntries(entriesRef.current.map((entry) => (
      entry.vendorCode === vendorCode ? { ...entry, models } : entry
    )));
  }, [clearInitializationState, commitEntries]);

  /**
   * 显式初始化一个 vendor 的模型列表：
   * 1. 调用 sdkwork-models 的后端 SDK，仅刷新该 vendor 的目录；
   * 2. 重新读取当前分组类型的候选模型；
   * 3. 把候选并入已有配置（不覆盖运营手工添加/保留的模型）。
   */
  const initializeVendorModels = useCallback(async (vendorCode: string) => {
    const code = vendorCode.trim();
    if (code === '') return;
    const type = asGroupType(groupTypeRef.current);
    const cacheKey = candidateCacheKey(type, code);
    setInitializationStates((current) => ({
      ...current,
      [cacheKey]: { status: 'initializing' },
    }));
    try {
      await initializeUpstreamAccountGroupVendorModels(code);
      await loadCandidates([code], { force: true });
      const candidates = cacheRef.current[cacheKey];
      if (candidates === null || candidates === undefined) {
        setInitializationStates((current) => ({
          ...current,
          [cacheKey]: { status: 'failed' },
        }));
        return;
      }
      if (candidates.length > 0 && type === asGroupType(groupTypeRef.current)) {
        const currentEntries = entriesRef.current;
        const target = currentEntries.find(
          (entry) => entry.vendorCode.toLowerCase() === code.toLowerCase(),
        );
        if (target !== undefined) {
          const nextModels = prependModelNames(target.models, candidates);
          if (nextModels.length !== target.models.length) {
            commitEntries(currentEntries.map((entry) => (
              entry.vendorCode.toLowerCase() === code.toLowerCase()
                ? { ...entry, models: nextModels }
                : entry
            )));
          }
        }
      }
      setInitializationStates((current) => ({
        ...current,
        [cacheKey]: { status: 'done', modelCount: candidates.length },
      }));
    } catch {
      setInitializationStates((current) => ({
        ...current,
        [cacheKey]: { status: 'failed' },
      }));
    }
  }, [commitEntries, loadCandidates]);
  initializeVendorModelsRef.current = (vendorCode: string) => {
    void initializeVendorModels(vendorCode);
  };

  const label = (suffix: string) => `${SUPPORTED_MODELS_KEY_PREFIX}.${suffix}`;

  return (
    <div className={`grid gap-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/5 ${className ?? ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 truncate text-xs font-semibold text-emerald-800 dark:text-emerald-200">{t(label('title'))}</span>
            {normalizedEntries.length > 0 ? (
              <span className="shrink-0 rounded-full bg-white/80 px-2 py-px text-[10px] font-semibold tabular-nums text-emerald-700 dark:bg-black/30 dark:text-emerald-300">
                {t(label('summary'), { vendors: normalizedEntries.length, models: effectiveModelCount })}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{t(label('hint'))}</p>
        </div>

        <div ref={pickerRef} className="relative shrink-0">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={pickerOpen}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500/30 dark:bg-white/5 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
            onClick={() => setPickerOpen((open) => !open)}
          >
            <Plus className="h-3.5 w-3.5" />
            {t(label('addVendor'))}
            <ChevronDown className={`h-3 w-3 transition ${pickerOpen ? 'rotate-180' : ''}`} />
          </button>

          {pickerOpen ? (
            <div
              role="listbox"
              aria-label={t(label('addVendor'))}
              className="absolute right-0 top-full z-30 mt-1.5 w-80 max-w-[calc(100vw-4rem)] rounded-lg border border-slate-200 bg-white p-2 shadow-2xl dark:border-white/10 dark:bg-[#1f1f1f]"
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  // 打开选择器后直接可输入，供应商多时不用再点一次搜索框。
                  autoFocus
                  type="text"
                  value={pickerQuery}
                  placeholder={t(label('vendorSearch'))}
                  className="h-8 w-full rounded-md border border-slate-200 bg-white pl-7 pr-2 text-xs text-slate-900 outline-none transition focus:border-emerald-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
                  onChange={(event) => setPickerQuery(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setPickerOpen(false);
                  }}
                />
              </div>
              <div className="mt-1.5 max-h-64 overflow-y-auto">
                {addableVendors.length === 0 ? (
                  <p className="px-2 py-4 text-center text-xs text-slate-400">
                    {options.length === 0
                      ? t(label('noVendors'))
                      : pickerQuery.trim() !== ''
                        ? t(label('noVendorMatch'))
                        : t(label('allVendorsSelected'))}
                  </p>
                ) : (
                  addableVendors.map((option) => (
                    <button
                      key={option.vendorCode}
                      type="button"
                      role="option"
                      aria-selected={false}
                      title={option.label}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs text-slate-700 transition hover:bg-emerald-50 dark:text-slate-200 dark:hover:bg-emerald-500/10"
                      onClick={() => {
                        addVendor(option.vendorCode);
                        setPickerOpen(false);
                        setPickerQuery('');
                      }}
                    >
                      <span className="min-w-0 truncate">{option.label}</span>
                      <Plus className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  ))
                )}
              </div>
              <p className="border-t border-slate-100 px-1 pt-1.5 text-[10px] leading-relaxed text-slate-400 dark:border-white/10">
                {t(label('pickerHint'))}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {normalizedEntries.length === 0 ? (
        <div className="rounded-lg border border-dashed border-emerald-300/80 bg-white/60 px-3 py-5 text-center dark:border-emerald-500/25 dark:bg-white/[0.02]">
          <ShieldCheck className="mx-auto h-5 w-5 text-emerald-500/80" />
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{t(label('empty'))}</p>
          <button
            type="button"
            className="mt-2 inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
            onClick={() => setPickerOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            {t(label('addVendor'))}
          </button>
        </div>
      ) : (
        <div className="grid gap-2">
          {normalizedEntries.map((entry) => {
            const cacheKey = candidateCacheKey(asGroupType(groupType), entry.vendorCode);
            const initializationState = initializationStates[cacheKey];
            return (
              <VendorModelCard
                key={entry.vendorCode.toLowerCase()}
                vendorCode={entry.vendorCode}
                label={options.find((option) => option.vendorCode.toLowerCase() === entry.vendorCode.toLowerCase())?.label ?? entry.vendorCode}
                models={entry.models}
                candidates={candidateCache[cacheKey]}
                loading={cacheKey in pendingCache || candidateCache[cacheKey] === undefined}
                onChangeModels={(models) => setVendorModels(entry.vendorCode, models)}
                onRemoveVendor={() => removeVendor(entry.vendorCode)}
                initializing={initializationState?.status === 'initializing'}
                initializationState={initializationState}
                onInitializeModels={() => {
                  void initializeVendorModels(entry.vendorCode);
                }}
                t={t}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function VendorModelCard({
  vendorCode,
  label,
  models,
  candidates,
  loading,
  initializing,
  initializationState,
  onChangeModels,
  onRemoveVendor,
  onInitializeModels,
  t,
}: {
  vendorCode: string;
  label: string;
  models: string[];
  /** undefined = 正在加载；null = 目录不可用；string[] = 目录候选。 */
  candidates: string[] | null | undefined;
  loading: boolean;
  initializing: boolean;
  initializationState?: VendorInitializationState;
  onChangeModels: (models: string[]) => void;
  onRemoveVendor: () => void;
  onInitializeModels: () => void;
  t: Translate;
}) {
  const keyPrefix = SUPPORTED_MODELS_KEY_PREFIX;
  const listId = useId();
  const [draft, setDraft] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const [editingModelKey, setEditingModelKey] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [editingError, setEditingError] = useState<'empty' | 'duplicate' | null>(null);

  const catalog = candidates ?? undefined;
  const remaining = useMemo(
    () => (catalog === undefined ? [] : missingCandidateModels(models, catalog)),
    [catalog, models],
  );
  const outsideCatalog = useMemo(
    () => new Set(catalog === undefined ? [] : modelsOutsideCatalog(models, catalog).map(modelKey)),
    [catalog, models],
  );
  const filtered = useMemo(
    () => (catalog === undefined
      ? { matches: [] as string[], total: 0 }
      : filterCandidateModels(catalog, models, draft)),
    [catalog, draft, models],
  );
  const allModelsMode = models.length === 0 && !loading;

  const addNames = (names: string[]) => {
    const next = prependModelNames(models, names);
    if (next.length !== models.length) {
      onChangeModels(next);
      tableScrollRef.current?.scrollTo({ top: 0 });
    }
  };

  const commitDraft = (value: string) => {
    const names = parseModelNames(value);
    if (names.length > 0) addNames(names);
    setDraft('');
    setHighlight(0);
  };

  const beginEditModel = (model: string) => {
    setEditingModelKey(modelKey(model));
    setEditingName(model);
    setEditingError(null);
    setDraft('');
    setSuggestOpen(false);
  };

  const cancelEditModel = () => {
    setEditingModelKey(null);
    setEditingName('');
    setEditingError(null);
  };

  const saveEditModel = () => {
    if (editingModelKey === null) return;
    const current = models.find((model) => modelKey(model) === editingModelKey);
    if (current === undefined) {
      cancelEditModel();
      return;
    }
    const result = renameModel(models, current, editingName);
    if (!result.ok) {
      setEditingError(result.reason);
      return;
    }
    onChangeModels(result.models);
    cancelEditModel();
  };

  const labelOf = (suffix: string) => `${keyPrefix}.${suffix}`;

  return (
    <div className="rounded-lg border border-emerald-200/80 bg-white/85 p-2.5 shadow-sm dark:border-emerald-500/20 dark:bg-white/[0.03]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-100" title={label}>{label}</span>
          {label.toLowerCase().includes(vendorCode.toLowerCase()) ? null : (
            <span className="font-mono text-[10px] text-slate-400">{vendorCode}</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm ${
            allModelsMode
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
              : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
          }`}>
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
            {loading
              ? t(labelOf('loadingShort'))
              : allModelsMode
                ? t(labelOf('allModels'))
                : t(labelOf('modelCount'), { count: models.length })}
          </span>
          <button
            type="button"
            title={t(labelOf('removeVendor'), { vendor: label })}
            aria-label={t(labelOf('removeVendor'), { vendor: label })}
            className="rounded-md p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
            onClick={onRemoveVendor}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={initializing}
          aria-busy={initializing}
          aria-label={t(labelOf('initializeVendor'), { vendor: label })}
          title={t(labelOf('initializeHint'))}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50/70 px-2 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-wait disabled:opacity-70 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
          onClick={onInitializeModels}
        >
          {initializing
            ? <Loader2 className="h-3 w-3 animate-spin" />
            : <RefreshCw className="h-3 w-3" />}
          {initializing ? t(labelOf('initializing')) : t(labelOf('initialize'))}
        </button>
        <div
          className="relative flex min-w-[240px] flex-1 items-center gap-1.5"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setSuggestOpen(false);
          }}
        >
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              role="combobox"
              aria-label={t(labelOf('addModelForVendor'), { vendor: label })}
              aria-expanded={suggestOpen}
              aria-controls={listId}
              aria-autocomplete="list"
              value={draft}
              placeholder={t(labelOf('addModelPlaceholder'))}
              className="h-7 w-full rounded-md border border-emerald-200 bg-white pl-7 pr-2 text-[11px] text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 dark:border-emerald-500/20 dark:bg-black/20 dark:text-white"
              onChange={(event) => {
                setDraft(event.currentTarget.value);
                setSuggestOpen(true);
                setHighlight(0);
              }}
              onFocus={() => setSuggestOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setSuggestOpen(true);
                  setHighlight((current) => Math.min(current + 1, Math.max(0, filtered.matches.length - 1)));
                  return;
                }
                if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setSuggestOpen(true);
                  setHighlight((current) => Math.max(0, current - 1));
                  return;
                }
                if (event.key === 'Enter') {
                  event.preventDefault();
                  const picked = filtered.matches[highlight];
                  commitDraft(picked ?? draft);
                  return;
                }
                if (event.key === 'Escape') setSuggestOpen(false);
              }}
            />
            {suggestOpen && catalog !== undefined && (filtered.matches.length > 0 || draft.trim() !== '') ? (
              <div
                id={listId}
                role="listbox"
                aria-label={t(labelOf('addModel'))}
                className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-md border border-slate-200 bg-white p-1 shadow-2xl dark:border-white/10 dark:bg-[#1f1f1f]"
              >
                {filtered.matches.length === 0 ? (
                  <p className="px-2 py-2 text-center text-[11px] text-slate-400">{t(labelOf('noModelMatch'))}</p>
                ) : (
                  filtered.matches.map((model, index) => (
                    <button
                      key={modelKey(model)}
                      type="button"
                      role="option"
                      aria-selected={index === highlight}
                      title={model}
                      className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left font-mono text-[11px] ${
                        index === highlight
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200'
                          : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5'
                      }`}
                      onMouseEnter={() => setHighlight(index)}
                      onClick={() => commitDraft(model)}
                    >
                      <span className="min-w-0 break-all">{model}</span>
                      <Plus className="h-3 w-3 shrink-0 text-slate-400" />
                    </button>
                  ))
                )}
                {filtered.total > filtered.matches.length ? (
                  <p className="border-t border-slate-100 px-2 py-1 text-[10px] text-slate-400 dark:border-white/10">
                    {t(labelOf('moreModels'), { count: filtered.total - filtered.matches.length })}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            disabled={draft.trim() === ''}
            aria-label={t(labelOf('addModelButtonForVendor'), { vendor: label })}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => commitDraft(draft)}
          >
            <Plus className="h-3.5 w-3.5" />
            {t(labelOf('addModel'))}
          </button>
        </div>
      </div>

      {initializationState?.status === 'done' ? (
        <p
          role="status"
          className="mt-1.5 rounded-md border border-emerald-200/70 bg-emerald-50/70 px-2 py-1 text-[10px] leading-relaxed text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
        >
          {initializationState.modelCount > 0
            ? t(labelOf('initializeSucceeded'), { count: initializationState.modelCount })
            : t(labelOf('initializeEmpty'))}
        </p>
      ) : null}
      {initializationState?.status === 'failed' ? (
        <p
          role="alert"
          className="mt-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] leading-relaxed text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300"
        >
          {t(labelOf('initializeFailed'))}
        </p>
      ) : null}

      {loading && models.length === 0 ? (
        <p className="mt-2 flex items-center gap-1.5 rounded-md border border-dashed border-emerald-300/70 px-2.5 py-2 text-[11px] text-emerald-700 dark:border-emerald-500/25 dark:text-emerald-300">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          {t(labelOf('catalogLoading'))}
        </p>
      ) : null}

      {candidates === null ? (
        <p className="mt-2 rounded-md border border-amber-300/70 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200">
          {t(labelOf('catalogUnavailable'))}
        </p>
      ) : null}

      {candidates !== undefined && candidates !== null && candidates.length === 0 ? (
        <p className="mt-2 rounded-md border border-dashed border-slate-300 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-500 dark:border-white/15 dark:text-slate-400">
          {t(labelOf('catalogEmpty'))}
        </p>
      ) : null}

      {models.length > 0 ? (
        <div className="mt-2 overflow-hidden rounded-lg border border-slate-200/90 bg-white/80 shadow-sm dark:border-white/10 dark:bg-[#181a1d]/80">
          <div ref={tableScrollRef} className="max-h-44 overflow-y-auto">
            <table className="w-full table-fixed border-collapse text-left">
              <caption className="sr-only">
                {t(labelOf('table.caption'), { vendor: label })}
              </caption>
              <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur dark:bg-[#202327]/95">
                <tr className="border-b border-slate-200/80 dark:border-white/10">
                  <th scope="col" className="px-2.5 py-1.5 text-[10px] font-semibold text-slate-400">
                    {t(labelOf('table.model'))}
                  </th>
                  <th scope="col" className="w-20 px-2 py-1.5 text-[10px] font-semibold text-slate-400">
                    {t(labelOf('table.source'))}
                  </th>
                  <th scope="col" className="w-16 px-1.5 py-1.5">
                    <span className="sr-only">{t(labelOf('table.actions'))}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {models.map((model, index) => {
                  const currentKey = modelKey(model);
                  const isEditing = editingModelKey === currentKey;
                  const unmatched = outsideCatalog.has(currentKey);
                  return (
                    <tr
                      key={currentKey}
                      className={`${index > 0 ? 'border-t border-slate-100 dark:border-white/5' : ''} transition ${
                        isEditing
                          ? 'bg-emerald-50/50 dark:bg-emerald-500/[0.06]'
                          : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <td className="min-w-0 px-2.5 py-1.5">
                        {isEditing ? (
                          <>
                            <input
                              autoFocus
                              type="text"
                              value={editingName}
                              aria-label={t(labelOf('editModelInput'))}
                              aria-invalid={editingError !== null}
                              className={`h-6 w-full rounded-md border bg-white px-1.5 font-mono text-[11px] leading-5 text-slate-800 outline-none transition focus:ring-2 dark:bg-black/25 dark:text-white ${
                                editingError !== null
                                  ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/15 dark:border-rose-500/40'
                                  : 'border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/15 dark:border-emerald-500/40'
                              }`}
                              onChange={(event) => {
                                setEditingName(event.currentTarget.value);
                                setEditingError(null);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  saveEditModel();
                                } else if (event.key === 'Escape') {
                                  event.preventDefault();
                                  cancelEditModel();
                                }
                              }}
                            />
                            {editingError !== null ? (
                              <p role="alert" className="mt-1 text-[10px] leading-4 text-rose-600 dark:text-rose-300">
                                {t(labelOf(editingError === 'empty' ? 'renameEmpty' : 'renameDuplicate'))}
                              </p>
                            ) : null}
                          </>
                        ) : (
                          <span
                            className="block break-all font-mono text-[11px] leading-5 text-slate-700 dark:text-slate-200"
                            title={unmatched ? t(labelOf('notInCatalog')) : model}
                          >
                            {model}
                          </span>
                        )}
                      </td>
                      <td className={`whitespace-nowrap px-2 py-1.5 text-[10px] ${
                        unmatched
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}>
                        {unmatched ? t(labelOf('source.manual')) : t(labelOf('source.catalog'))}
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              title={t(labelOf('saveModel'))}
                              aria-label={t(labelOf('saveModel'))}
                              className="shrink-0 rounded p-0.5 text-emerald-600 transition hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-500/15"
                              onClick={saveEditModel}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title={t(labelOf('cancelEditModel'))}
                              aria-label={t(labelOf('cancelEditModel'))}
                              className="shrink-0 rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
                              onClick={cancelEditModel}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              title={t(labelOf('editModel'), { model })}
                              aria-label={t(labelOf('editModel'), { model })}
                              className="shrink-0 rounded p-0.5 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-300"
                              onClick={() => beginEditModel(model)}
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              // 最后一个模型不可直接删：条目清空即翻转为「该厂商全部模型」
                              // （空列表语义），与运营「删到没有=不允许」的直觉相反且无声
                              // 生效。要全量放行走卡片上的「允许全部」，要整体去掉走删 vendor。
                              disabled={models.length === 1}
                              title={t(labelOf('removeModel'), { model })}
                              aria-label={t(labelOf('removeModel'), { model })}
                              className="shrink-0 rounded p-0.5 text-slate-400 transition enabled:hover:bg-slate-100 enabled:hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30 dark:enabled:hover:bg-white/10"
                              onClick={() => {
                                if (models.length <= 1) return;
                                onChangeModels(removeModelName(models, model));
                              }}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {allModelsMode ? (
        <div className="mt-2 rounded-md border border-emerald-200/70 bg-emerald-100/50 px-2.5 py-2 dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-200">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{t(labelOf('allModelsHint'))}</span>
          </p>
          {candidates !== undefined && candidates !== null && candidates.length > 0 ? (
            <>
              <p className="mt-1 text-[10px] text-emerald-700/80 dark:text-emerald-300/80">
                {t(labelOf('catalogAllSupported'), { count: candidates.length })}
              </p>
              <button
                type="button"
                className="mt-1.5 inline-flex h-6 items-center rounded border border-emerald-300 bg-white/70 px-2 text-[10px] font-semibold text-emerald-700 transition hover:bg-white dark:border-emerald-500/30 dark:bg-white/5 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                onClick={() => {
                  setDraft('');
                  setSuggestOpen(false);
                  onChangeModels(candidates);
                }}
              >
                {t(labelOf('customizeModels'))}
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      {models.length > 0 && candidates !== undefined && candidates !== null ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400">
          <span className="tabular-nums">{t(labelOf('selectedOfCatalog'), { selected: models.length, total: candidates.length })}</span>
          <span className="ml-auto flex flex-wrap items-center gap-1">
            {remaining.length > 0 ? (
              <button
                type="button"
                className="rounded px-1.5 py-0.5 font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                onClick={() => addNames(remaining)}
              >
                {t(labelOf('selectAllRemaining'), { count: remaining.length })}
              </button>
            ) : null}
            <button
              type="button"
              className="rounded px-1.5 py-0.5 font-semibold text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
              onClick={() => {
                setDraft('');
                setSuggestOpen(false);
                onChangeModels([]);
              }}
            >
              {t(labelOf('supportAll'))}
            </button>
          </span>
        </div>
      ) : null}

      {allModelsMode ? (
        <p className="mt-1 text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">
          {t(labelOf('addSwitchesToCustom'))}
        </p>
      ) : null}
    </div>
  );
}
