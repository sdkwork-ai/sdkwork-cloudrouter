import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getLoadErrorMessage } from '@sdkwork/cloudroutes-pc-commons/runtime';
import { CircleAlert, LoaderCircle, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import type {
  StorageProviderAdminService,
  StorageProviderBucketCorsRuleView,
  StorageProviderBucketListItemView,
  StorageProviderView,
} from 'sdkwork-drive-pc-admin-storage-providers';

/**
 * CORS editor for one bucket.
 *
 * The failing request is a browser-direct upload: the page sends a presigned
 * multipart `PUT` straight to the vendor, so the vendor evaluates the bucket's
 * CORS policy on the preflight and the browser refuses the upload when no rule
 * matches (`No 'Access-Control-Allow-Origin' header`). The policy lives on the
 * bucket, not in the application, so it can only be fixed through the vendor
 * API — which is why this dialog exists in the bucket action column.
 */
export interface BucketCorsDialogProps {
  service: StorageProviderAdminService;
  provider: StorageProviderView;
  bucket: StorageProviderBucketListItemView;
  /**
   * Vendor-documented rule ceiling.
   *
   * Aliyun OSS allows 20 rules while S3/COS/OBS/TOS/BOS allow 100, so the
   * editor stops at the vendor's number instead of failing the save with a
   * vendor error code.
   */
  maxRules: number;
  onClose: () => void;
  /** Called after a successful save so the host can refresh dependent data. */
  onSaved?: () => void;
}

/** Methods a browser preflight may name; the server enforces the same set. */
const CORS_METHODS = ['GET', 'PUT', 'POST', 'DELETE', 'HEAD'] as const;

/**
 * Editable rule.
 *
 * List fields are kept as the operator's raw text instead of arrays: parsing on
 * every keystroke would rewrite `a, ` back to `a` and make the comma
 * impossible to type.
 */
interface EditableRule {
  id: string;
  origins: string;
  methods: string[];
  allowedHeaders: string;
  exposeHeaders: string;
  maxAge: string;
}

const DIALOG_CLASS =
  'flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#171717]';
const INPUT_CLASS =
  'h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none transition-colors focus:border-lobster-500 dark:border-white/10 dark:bg-[#1e1e1e] dark:text-slate-100';
const PRIMARY_BUTTON_CLASS =
  'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-lobster-500 px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-lobster-600 disabled:cursor-not-allowed disabled:opacity-50';
const SECONDARY_BUTTON_CLASS =
  'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10';
const DANGER_ICON_BUTTON_CLASS =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-300';

function createEditableRule(origins: string): EditableRule {
  return {
    id: '',
    origins,
    // A presigned upload is a PUT (or a POST for multipart initiate) plus a
    // HEAD/GET to verify the object; those are the methods the upload path uses.
    methods: ['PUT', 'POST', 'GET', 'HEAD'],
    allowedHeaders: '*',
    exposeHeaders: 'ETag',
    maxAge: '3600',
  };
}

function ruleToEditable(rule: StorageProviderBucketCorsRuleView): EditableRule {
  return {
    id: rule.id ?? '',
    origins: rule.allowedOrigins.join(', '),
    methods: rule.allowedMethods.length > 0 ? [...rule.allowedMethods] : ['PUT'],
    allowedHeaders: rule.allowedHeaders.join(', '),
    exposeHeaders: rule.exposeHeaders.join(', '),
    maxAge: rule.maxAgeSeconds === undefined ? '' : String(rule.maxAgeSeconds),
  };
}

function splitValues(text: string): string[] {
  const seen = new Set<string>();
  const values: string[] = [];
  for (const part of text.split(/[,\n]/u)) {
    const value = part.trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    values.push(value);
  }
  return values;
}

function ruleToView(rule: EditableRule): StorageProviderBucketCorsRuleView {
  const maxAge = Number.parseInt(rule.maxAge, 10);
  return {
    id: rule.id.trim() || undefined,
    allowedOrigins: splitValues(rule.origins),
    allowedMethods: rule.methods,
    allowedHeaders: splitValues(rule.allowedHeaders),
    exposeHeaders: splitValues(rule.exposeHeaders),
    maxAgeSeconds: Number.isFinite(maxAge) && maxAge >= 0 ? maxAge : undefined,
  };
}

/**
 * Failure carried by the dialog.
 *
 * The headline is localized at render time, not captured inside the fetch
 * effect: a translated string belongs to the current language, and resolving it
 * in the loader would either pin the language of the first render or force the
 * effect to depend on `t` and refetch on every render.
 */
interface DialogFailure {
  kind: 'load' | 'save' | 'validation';
  detail: string;
}

export function BucketCorsDialog({
  service,
  provider,
  bucket,
  maxRules,
  onClose,
  onSaved,
}: BucketCorsDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [rules, setRules] = useState<EditableRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<DialogFailure | null>(null);
  const [notice, setNotice] = useState('');
  // Bumping this re-runs the read, so a transient vendor error can be retried
  // without closing and reopening the dialog.
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailure(null);
    service
      .getBucketCors(provider.id, { bucket: bucket.bucket, region: bucket.region })
      .then((view) => {
        if (!cancelled) setRules(view.rules.map(ruleToEditable));
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setFailure({
            kind: 'load',
            detail: getLoadErrorMessage(loadError, '').trim(),
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bucket.bucket, bucket.region, provider.id, reloadToken, service]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  function patchRule(index: number, patch: Partial<EditableRule>) {
    setRules((current) => current.map((rule, ruleIndex) => (
      ruleIndex === index ? { ...rule, ...patch } : rule
    )));
    setFailure(null);
    setNotice('');
  }

  function toggleMethod(index: number, method: string) {
    setRules((current) => current.map((rule, ruleIndex) => {
      if (ruleIndex !== index) return rule;
      const selected = rule.methods.includes(method)
        ? rule.methods.filter((value) => value !== method)
        : [...rule.methods, method];
      return { ...rule, methods: selected };
    }));
    setFailure(null);
    setNotice('');
  }

  async function save() {
    // A configuration that could not be read must never be replaced: PUT is a
    // whole-document write, so saving on top of an unknown policy could drop
    // rules the operator cannot see.
    if (failure?.kind === 'load') return;
    const parsed = rules.map(ruleToView);
    if (parsed.some((rule) => rule.allowedOrigins.length === 0)) {
      setNotice('');
      setFailure({
        kind: 'validation',
        detail: t(
          'admin.storage.bucketsAdmin.corsOriginRequired',
          'Every rule needs at least one allowed origin.',
        ),
      });
      return;
    }
    if (parsed.some((rule) => rule.allowedMethods.length === 0)) {
      setNotice('');
      setFailure({
        kind: 'validation',
        detail: t(
          'admin.storage.bucketsAdmin.corsMethodRequired',
          'Every rule needs at least one allowed method.',
        ),
      });
      return;
    }
    setSaving(true);
    setFailure(null);
    setNotice('');
    try {
      const saved = await service.setBucketCors(provider.id, {
        bucket: bucket.bucket,
        region: bucket.region,
        rules: parsed,
      });
      setRules(saved.rules.map(ruleToEditable));
      setNotice(
        t(
          'admin.storage.bucketsAdmin.corsSaved',
          'CORS settings saved. Browser uploads to this bucket can pass the preflight.',
        ),
      );
      onSaved?.();
    } catch (saveError) {
      setFailure({
        kind: 'save',
        detail: getLoadErrorMessage(saveError, '').trim(),
      });
    } finally {
      setSaving(false);
    }
  }

  const busy = loading || saving;
  const loadFailed = failure?.kind === 'load';
  const atRuleLimit = rules.length >= maxRules;
  const failureHeadline = failure?.kind === 'load'
    ? t('admin.storage.bucketsAdmin.corsLoadError', 'CORS settings could not be loaded.')
    : failure?.kind === 'save'
      ? t('admin.storage.bucketsAdmin.corsSaveError', 'CORS settings could not be saved.')
      : '';
  const failureText = failure
    ? [failureHeadline, failure.detail].filter(Boolean).join(' ')
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div
        aria-labelledby={titleId}
        aria-modal="true"
        className={DIALOG_CLASS}
        role="dialog"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white" id={titleId}>
              {t('admin.storage.bucketsAdmin.corsTitle', 'CORS settings · {{bucket}}', {
                bucket: bucket.bucket,
              })}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t(
                'admin.storage.bucketsAdmin.corsDesc',
                'The rule set the cloud vendor checks before a browser uploads a file directly to this bucket. A bucket without a matching rule fails the preflight and the browser blocks the upload before sending any byte.',
              )}
            </p>
          </div>
          <button
            aria-label={t('admin.storage.dialog.close', 'Close')}
            className={DANGER_ICON_BUTTON_CLASS}
            disabled={saving}
            type="button"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-5 py-4 custom-scrollbar">
          {failure && !loadFailed ? (
            <div
              className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              role="alert"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="break-words">{failureText}</span>
            </div>
          ) : null}
          {notice ? (
            <div
              className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
              role="status"
            >
              {notice}
            </div>
          ) : null}

          {loadFailed ? (
            // The current policy is unknown, so the editor (and its replace-all
            // save) stays closed until a read succeeds.
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3">
              <div
                className="flex max-w-xl items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-left text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                role="alert"
              >
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="break-words">{failureText}</span>
              </div>
              <button
                className={SECONDARY_BUTTON_CLASS}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setFailure(null);
                  setNotice('');
                  setReloadToken((token) => token + 1);
                }}
              >
                <RefreshCw className="h-4 w-4" />
                {t('admin.storage.bucketsAdmin.corsRetry', 'Retry')}
              </button>
            </div>
          ) : loading ? (
            <div className="flex min-h-[200px] items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              {t('admin.storage.bucketsAdmin.corsLoading', 'Loading CORS rules...')}
            </div>
          ) : rules.length === 0 ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 text-center text-sm text-slate-500 dark:text-slate-400">
              <p>
                {t(
                  'admin.storage.bucketsAdmin.corsEmpty',
                  'This bucket has no CORS rule yet, so browser uploads are blocked by the preflight.',
                )}
              </p>
              <button
                className={SECONDARY_BUTTON_CLASS}
                disabled={maxRules < 1}
                type="button"
                onClick={() => setRules([createEditableRule('*')])}
              >
                <Plus className="h-4 w-4" />
                {t('admin.storage.bucketsAdmin.corsQuickDefault', 'Add the recommended rule')}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {rules.map((rule, index) => (
                <fieldset
                  key={index}
                  className="rounded-xl border border-slate-200 p-4 dark:border-white/10"
                >
                  <legend className="flex items-center gap-2 px-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {t('admin.storage.bucketsAdmin.corsRule', 'Rule {{index}}', {
                      index: index + 1,
                    })}
                    <button
                      aria-label={t('admin.storage.bucketsAdmin.corsRemoveRule', 'Remove rule')}
                      className={DANGER_ICON_BUTTON_CLASS}
                      disabled={saving}
                      type="button"
                      onClick={() => {
                        setRules((current) => current.filter((_, ruleIndex) => ruleIndex !== index));
                        setFailure(null);
                        setNotice('');
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </legend>

                  <div className="mt-2 grid gap-3">
                    <label className="grid gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {t('admin.storage.bucketsAdmin.corsRuleId', 'Rule ID (optional)')}
                      <input
                        className={INPUT_CLASS}
                        disabled={saving}
                        type="text"
                        value={rule.id}
                        onChange={(event) => patchRule(index, { id: event.target.value })}
                      />
                    </label>

                    <label className="grid gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {t('admin.storage.bucketsAdmin.corsOrigins', 'Allowed origins')}
                      <input
                        className={INPUT_CLASS}
                        disabled={saving}
                        placeholder="https://admin.example.com, dsh-app://app, *"
                        type="text"
                        value={rule.origins}
                        onChange={(event) => patchRule(index, { origins: event.target.value })}
                      />
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        {t(
                          'admin.storage.bucketsAdmin.corsOriginsHint',
                          'Comma separated. Use * for any origin, or exact origins such as https://admin.example.com or dsh-app://app for a desktop shell.',
                        )}
                      </span>
                    </label>

                    <div className="grid gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                      <span>{t('admin.storage.bucketsAdmin.corsMethods', 'Allowed methods')}</span>
                      <div className="flex flex-wrap gap-3 pt-1">
                        {CORS_METHODS.map((method) => (
                          <label
                            key={method}
                            className="flex items-center gap-1.5 font-normal text-slate-600 dark:text-slate-300"
                          >
                            <input
                              checked={rule.methods.includes(method)}
                              disabled={saving}
                              type="checkbox"
                              onChange={() => toggleMethod(index, method)}
                            />
                            {method}
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <label className="grid gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                        {t('admin.storage.bucketsAdmin.corsHeaders', 'Allowed request headers')}
                        <input
                          className={INPUT_CLASS}
                          disabled={saving}
                          placeholder="*"
                          type="text"
                          value={rule.allowedHeaders}
                          onChange={(event) => patchRule(index, { allowedHeaders: event.target.value })}
                        />
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {t(
                            'admin.storage.bucketsAdmin.corsHeadersHint',
                            'Comma separated. * allows every request header.',
                          )}
                        </span>
                      </label>
                      <label className="grid gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                        {t('admin.storage.bucketsAdmin.corsExposeHeaders', 'Exposed response headers')}
                        <input
                          className={INPUT_CLASS}
                          disabled={saving}
                          placeholder="ETag"
                          type="text"
                          value={rule.exposeHeaders}
                          onChange={(event) => patchRule(index, { exposeHeaders: event.target.value })}
                        />
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {t(
                            'admin.storage.bucketsAdmin.corsExposeHeadersHint',
                            'Comma separated. ETag is enough for uploads.',
                          )}
                        </span>
                      </label>
                    </div>

                    <label className="grid max-w-[12rem] gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {t('admin.storage.bucketsAdmin.corsMaxAge', 'Preflight cache (seconds)')}
                      <input
                        className={INPUT_CLASS}
                        disabled={saving}
                        min={0}
                        type="number"
                        value={rule.maxAge}
                        onChange={(event) => patchRule(index, { maxAge: event.target.value })}
                      />
                    </label>
                  </div>
                </fieldset>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    className={SECONDARY_BUTTON_CLASS}
                    disabled={saving || atRuleLimit}
                    type="button"
                    onClick={() => setRules((current) => [...current, createEditableRule('')])}
                  >
                    <Plus className="h-4 w-4" />
                    {t('admin.storage.bucketsAdmin.corsAddRule', 'Add rule')}
                  </button>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {t(
                      'admin.storage.bucketsAdmin.corsRuleLimit',
                      'This vendor allows at most {{max}} rules; {{count}} used.',
                      { max: maxRules, count: rules.length },
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'admin.storage.bucketsAdmin.corsRemoveAllHint',
                    'Removing every rule deletes the bucket CORS configuration, and browser uploads will be blocked again.',
                  )}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-white/10">
          <button
            className={SECONDARY_BUTTON_CLASS}
            disabled={saving}
            type="button"
            onClick={onClose}
          >
            {t('admin.storage.dialog.close', 'Close')}
          </button>
          <button
            className={PRIMARY_BUTTON_CLASS}
            disabled={busy || loadFailed}
            type="button"
            onClick={() => void save()}
          >
            {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
            {t('admin.storage.bucketsAdmin.corsSave', 'Save CORS settings')}
          </button>
        </div>
      </div>
    </div>
  );
}
