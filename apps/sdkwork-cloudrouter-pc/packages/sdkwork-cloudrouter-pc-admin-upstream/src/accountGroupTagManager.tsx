import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  dangerButtonClass,
  errorMessageI18n,
  Field,
  InlineError,
  inputClass,
  Modal,
  primaryButtonClass,
  resolveTagLabel,
  secondaryButtonClass,
  selectClass,
  TableState,
  tagOptionFromApi,
  type AccountGroupTagColor,
  type AccountGroupTagOption,
} from './components';
import { upstreamService, type AccountGroupTagRecord } from './upstreamService';

/**
 * Locales the label editor offers as one-click rows.
 *
 * The dictionary itself accepts any locale; these are the ones the console
 * ships, so an operator gets a filled form instead of remembering BCP-47 tags.
 */
const EDITOR_LOCALES: { locale: string; label: string }[] = [
  { locale: 'zh-CN', label: '简体中文' },
  { locale: 'en-US', label: 'English' },
  { locale: 'ja-JP', label: '日本語' },
  { locale: 'ko-KR', label: '한국어' },
];

/** Colour tokens the backend accepts; the badge styles live in `components`. */
const COLOR_TOKENS: AccountGroupTagColor[] = [
  'emerald', 'orange', 'indigo', 'red', 'sky',
  'amber', 'teal', 'blue', 'slate', 'purple',
];

const TAG_CODE_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;

type TagDraft = {
  /** `null` while creating. */
  existing: AccountGroupTagRecord | null;
  tagCode: string;
  labels: Record<string, string>;
  colorToken: AccountGroupTagColor;
  sortOrder: string;
  status: number;
};

const emptyDraft = (): TagDraft => ({
  existing: null,
  tagCode: '',
  labels: { 'zh-CN': '', 'en-US': '' },
  colorToken: 'slate',
  sortOrder: '100',
  status: 1,
});

const draftFromRecord = (record: AccountGroupTagRecord): TagDraft => ({
  existing: record,
  tagCode: record.tagCode,
  labels: parseLabels(record.labelI18n),
  colorToken: (record.colorToken as AccountGroupTagColor) ?? 'slate',
  sortOrder: String(record.sortOrder),
  status: record.status,
});

/** Parses the stored `labelI18n` JSON defensively; a bad payload yields `{}`. */
function parseLabels(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
    );
  } catch {
    return {};
  }
}

/**
 * Tag dictionary manager.
 *
 * The dictionary is the only place a tag's label and colour live, so this is the
 * only surface that can create an operator-specific tag: without it a custom tag
 * could only be added by calling the API directly.
 *
 * Built-in entries (`system`) can be relabelled, recoloured and disabled — a
 * retired label must stop being selectable — but not deleted, because historical
 * groups still reference their codes.
 */
export function AccountGroupTagManager({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { t, i18n } = useTranslation();
  const [records, setRecords] = useState<AccountGroupTagRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<TagDraft | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Always include disabled entries: this screen exists to manage them.
      setRecords(await upstreamService.accountGroupTags.list(true));
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { void load(); }, [load]);

  const options = useMemo(() => records.map((record) => tagOptionFromApi(record)), [records]);

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const labelI18n = pruneLabels(draft.labels);
      const payload = {
        tagCode: draft.tagCode.trim(),
        labelI18n,
        colorToken: draft.colorToken,
        sortOrder: Number(draft.sortOrder || '100'),
        status: draft.status,
      };
      if (draft.existing) {
        await upstreamService.accountGroupTags.update(draft.existing, payload);
      } else {
        await upstreamService.accountGroupTags.create(payload);
      }
      setDraft(null);
      await load();
      onSaved();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (record: AccountGroupTagRecord) => {
    setBusy(true);
    setError(null);
    try {
      await upstreamService.accountGroupTags.delete(record);
      await load();
      onSaved();
    } catch (cause) {
      // Built-in codes reject with a domain error; show it instead of guessing.
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  if (draft) {
    return (
      <Modal
        title={draft.existing ? t('admin.upstream.accountGroup.tagManager.editTitle') : t('admin.upstream.accountGroup.tagManager.createTitle')}
        description={t('admin.upstream.accountGroup.tagManager.formHint')}
        busy={busy}
        submitLabel={t('common.actions.saveChanges')}
        onSubmit={(event) => { event.preventDefault(); void save(); }}
        onClose={() => setDraft(null)}
      >
        <div className="grid gap-3">
          <InlineError message={error} />
          <Field label={t('admin.upstream.accountGroup.tagManager.code')} required hint={t('admin.upstream.accountGroup.tagManager.codeHint')}>
            <input
              className={inputClass}
              value={draft.tagCode}
              disabled={Boolean(draft.existing?.system)}
              onChange={(event) => setDraft({ ...draft, tagCode: event.currentTarget.value })}
            />
          </Field>
          {EDITOR_LOCALES.map(({ locale, label }) => (
            <Field key={locale} label={label}>
              <input
                className={inputClass}
                value={draft.labels[locale] ?? ''}
                placeholder={t('admin.upstream.accountGroup.tagManager.labelPlaceholder')}
                onChange={(event) => setDraft({ ...draft, labels: { ...draft.labels, [locale]: event.currentTarget.value } })}
              />
            </Field>
          ))}
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('admin.upstream.accountGroup.tagManager.color')}>
              <select
                className={selectClass}
                value={draft.colorToken}
                onChange={(event) => setDraft({ ...draft, colorToken: event.currentTarget.value as AccountGroupTagColor })}
              >
                {COLOR_TOKENS.map((token) => <option key={token} value={token}>{token}</option>)}
              </select>
            </Field>
            <Field label={t('admin.upstream.common.fields.priority')}>
              <input
                type="number"
                min="0"
                className={inputClass}
                value={draft.sortOrder}
                onChange={(event) => setDraft({ ...draft, sortOrder: event.currentTarget.value })}
              />
            </Field>
          </div>
          <Field label={t('admin.upstream.common.fields.status')}>
            <select
              className={selectClass}
              value={draft.status}
              onChange={(event) => setDraft({ ...draft, status: Number(event.currentTarget.value) })}
            >
              <option value="1">{t('common.status.active')}</option>
              <option value="0">{t('common.status.disabled')}</option>
            </select>
          </Field>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('admin.upstream.accountGroup.tagManager.preview')}</p>
          <div className="flex flex-wrap gap-1.5">
            {options.length === 0 ? null : <TagPreview draft={draft} />}
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={t('admin.upstream.accountGroup.tagManager.title')}
      description={t('admin.upstream.accountGroup.tagManager.description')}
      busy={busy}
      submitLabel={t('common.actions.close')}
      onSubmit={(event) => { event.preventDefault(); onClose(); }}
      onClose={onClose}
    >
      <div className="grid gap-3">
        <InlineError message={error} />
        <div className="flex justify-end">
          <button type="button" className={primaryButtonClass} onClick={() => setDraft(emptyDraft())}>
            <Plus className="h-4 w-4" />{t('admin.upstream.accountGroup.tagManager.createAction')}
          </button>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs text-slate-500 dark:border-white/10">
              <th className="py-2">{t('admin.upstream.accountGroup.tagManager.columnTag')}</th>
              <th className="py-2">{t('admin.upstream.accountGroup.tagManager.columnLabels')}</th>
              <th className="py-2">{t('admin.upstream.accountGroup.tagManager.columnStatus')}</th>
              <th className="py-2 text-right">{t('admin.upstream.accountGroup.tagManager.columnActions')}</th>
            </tr>
          </thead>
          <tbody>
            <TableState loading={loading} empty={t('admin.upstream.accountGroup.tagManager.empty')} colSpan={4} hasData={!loading && options.length > 0} />
            {loading ? null : options.map((option) => {
              const record = records.find((item) => item.tagCode === option.code);
              if (!record) return null;
              return (
                <tr key={record.id} className="border-b border-slate-100 dark:border-white/5">
                  <td className="py-2"><TagBadgeCell option={option} language={i18n.language} /></td>
                  <td className="py-2 font-mono text-xs text-slate-500">{Object.keys(option.labels).join(', ') || '—'}</td>
                  <td className="py-2 text-xs">
                    {option.status === 1
                      ? t('common.status.active')
                      : t('common.status.disabled')}
                    {option.system ? <span className="ml-1.5 text-slate-400">· {t('admin.upstream.accountGroup.tagManager.builtin')}</span> : null}
                  </td>
                  <td className="py-2">
                    <div className="flex justify-end gap-1">
                      <button type="button" className={secondaryButtonClass} onClick={() => setDraft(draftFromRecord(record))}>
                        <Pencil className="h-3.5 w-3.5" />{t('common.actions.edit')}
                      </button>
                      <button
                        type="button"
                        className={dangerButtonClass}
                        // A built-in code is referenced by historical groups: the
                        // backend rejects deleting it, so the button is disabled
                        // instead of offering an action that can only fail.
                        disabled={option.system}
                        title={option.system ? t('admin.upstream.accountGroup.tagManager.builtinHint') : undefined}
                        onClick={() => void remove(record)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

/** Drops blank translations so an unfilled locale never becomes `""`. */
function pruneLabels(labels: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(labels).filter(([, value]) => typeof value === 'string' && value.trim() !== ''),
  );
}

function TagBadgeCell({ option, language }: { option: AccountGroupTagOption; language: string | undefined }) {
  const { t } = useTranslation();
  // Reuse the shared resolver: a second locale fallback chain here would drift
  // from the badges rendered everywhere else.
  const label = resolveTagLabel(option, option.code, language, t);
  const style = COLOR_STYLES[option.color] ?? COLOR_STYLES.slate;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${style}`} title={option.code}>
      {label}
    </span>
  );
}

function TagPreview({ draft }: { draft: TagDraft }) {
  // Preview in the first locale that has text, so the operator sees a real
  // label instead of an empty badge while filling the form.
  const locale = EDITOR_LOCALES.find((entry) => (draft.labels[entry.locale] ?? '').trim())?.locale ?? 'zh-CN';
  const label = (draft.labels[locale] ?? '').trim() || draft.tagCode || '—';
  const style = COLOR_STYLES[draft.colorToken] ?? COLOR_STYLES.slate;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${style} ${draft.status === 1 ? '' : 'opacity-50'}`}>
      {label}
    </span>
  );
}

const COLOR_STYLES: Record<AccountGroupTagColor, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  orange: 'bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300',
  indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300',
  red: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  teal: 'bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-300',
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300',
  slate: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
  purple: 'bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-300',
};
