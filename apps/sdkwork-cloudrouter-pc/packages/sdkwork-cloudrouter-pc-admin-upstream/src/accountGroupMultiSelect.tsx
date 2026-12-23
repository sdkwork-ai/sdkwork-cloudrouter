import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDecimalDisplay } from '@sdkwork/cloudroutes-pc-commons/runtime';
import type { UpstreamAccountGroup } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { resolveGroupDisplayName } from './components';
import {
  MAX_INITIAL_ACCOUNT_GROUPS,
  toggleAccountGroupId,
} from './accountGroupSelection';

const MAX_VISIBLE_SELECTED_GROUPS = 3;

/**
 * Searchable checkbox dropdown for the create/copy account form.
 *
 * The dropdown both shows the preselected default group(s) and lets the
 * operator tick additional groups. Selected ids stay controlled by the form so
 * validation and the create request use exactly what is displayed.
 */
export function AccountGroupMultiSelect({
  groups,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyText,
  invalid = false,
  disabled = false,
}: {
  groups: readonly UpstreamAccountGroup[];
  value: readonly string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const selected = useMemo(
    () => value
      .map((id) => groups.find((group) => group.id === id))
      .filter((group): group is UpstreamAccountGroup => Boolean(group)),
    [groups, value],
  );
  const normalizedQuery = query.trim().toLowerCase();
  const visible = useMemo(() => groups.filter((group) => {
    if (normalizedQuery === '') return true;
    return resolveGroupDisplayName(group, i18n.language).toLowerCase().includes(normalizedQuery)
      || group.groupCode.toLowerCase().includes(normalizedQuery)
      || (group.tags ?? []).some((tag) => tag.toLowerCase().includes(normalizedQuery));
  }), [groups, i18n.language, normalizedQuery]);
  const limitReached = value.length >= MAX_INITIAL_ACCOUNT_GROUPS;

  const toggle = (groupId: string) => {
    if (disabled) return;
    if (!value.includes(groupId) && limitReached) return;
    onChange(toggleAccountGroupId(groups, value, groupId));
  };

  return (
    <div
      ref={rootRef}
      className="relative min-w-0"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        className={`flex min-h-9 w-full min-w-0 items-center gap-1.5 rounded-md border bg-white px-2.5 py-1 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white/5 ${
          invalid
            ? 'border-red-400 ring-2 ring-red-400/15'
            : open
              ? 'border-lobster-500 ring-2 ring-lobster-500/15'
              : 'border-slate-300 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/20'
        }`}
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? panelId : undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
      >
        {selected.length > 0 ? (
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            {selected.slice(0, MAX_VISIBLE_SELECTED_GROUPS).map((group) => (
              <span
                key={group.id}
                className="inline-flex max-w-full items-center rounded-full bg-lobster-50 px-2 py-0.5 text-xs font-medium text-lobster-700 dark:bg-lobster-500/10 dark:text-lobster-200"
              >
                <span className="min-w-0 truncate">{resolveGroupDisplayName(group, i18n.language)}</span>
              </span>
            ))}
            {selected.length > MAX_VISIBLE_SELECTED_GROUPS ? (
              <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
                +{selected.length - MAX_VISIBLE_SELECTED_GROUPS}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="min-w-0 flex-1 truncate text-slate-400 dark:text-slate-500">{placeholder}</span>
        )}
        <span className="shrink-0 text-xs tabular-nums text-slate-400">
          {t('admin.upstream.account.groups.selectedCount', { count: selected.length })}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label={placeholder}
          className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#171717]"
        >
          <div className="relative border-b border-slate-100 p-2 dark:border-white/10">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-8 w-full rounded-md border border-slate-200 bg-white pl-8 pr-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-lobster-500 focus:ring-2 focus:ring-lobster-500/15 dark:border-white/10 dark:bg-white/5 dark:text-white"
            />
          </div>
          <div className="max-h-64 overflow-y-auto p-1" role="group" aria-label={placeholder}>
            {visible.length === 0 ? (
              <p className="px-3 py-5 text-center text-sm text-slate-500 dark:text-slate-400">{emptyText}</p>
            ) : visible.map((group) => {
              const checked = value.includes(group.id);
              const blocked = !checked && limitReached;
              return (
                <label
                  key={group.id}
                  className={`flex cursor-pointer items-start gap-2 rounded-md px-2 py-2 text-sm transition-colors ${
                    checked
                      ? 'bg-lobster-50 text-lobster-700 dark:bg-lobster-500/10 dark:text-lobster-200'
                      : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5'
                  } ${blocked ? 'cursor-not-allowed opacity-50' : ''}`}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-lobster-600"
                    checked={checked}
                    disabled={blocked}
                    onChange={() => toggle(group.id)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="min-w-0 truncate font-medium">{resolveGroupDisplayName(group, i18n.language)}</span>
                      {group.isDefault ? (
                        <span className="shrink-0 rounded-full bg-lobster-100 px-1.5 py-0.5 text-[10px] font-semibold text-lobster-700 dark:bg-lobster-500/15 dark:text-lobster-300">
                          {t('admin.upstream.accountGroup.table.default')}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5">
                      <span className="min-w-0 truncate font-mono text-[10px] text-slate-400">{group.groupCode}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">×{formatDecimalDisplay(group.saleMultiplier)}</span>
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
            <span>{t('admin.upstream.account.form.groupMultiHint')}</span>
            {value.length > 0 ? (
              <button
                type="button"
                className="inline-flex shrink-0 items-center gap-1 font-medium text-lobster-600 hover:underline dark:text-lobster-400"
                onClick={() => onChange([])}
              >
                <X className="h-3 w-3" />
                {t('common.actions.clear')}
              </button>
            ) : null}
          </div>
          {limitReached ? (
            <p className="border-t border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
              {t('admin.upstream.account.form.groupMaxReached', { max: MAX_INITIAL_ACCOUNT_GROUPS })}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
