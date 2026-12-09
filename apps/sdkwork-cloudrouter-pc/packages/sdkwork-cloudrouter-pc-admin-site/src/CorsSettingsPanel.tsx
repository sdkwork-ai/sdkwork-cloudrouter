import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Globe2, Loader2, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { formatOriginLines, parseEntryList, parseOriginLines } from './CorsOriginLines';
import { validateCorsForm } from './CorsFormValidation';
import { validateCorsOrigin } from './CorsPolicyMerge';
import {
  fetchCorsSettings,
  updateCorsSettings,
  type CorsMethod,
  type CorsSettings,
} from './CorsSettingsService';

/** Methods the browser preflight may name (RFC 9110 + CORS). */
const CORS_METHODS: readonly CorsMethod[] = [
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
];

function isCorsMethod(value: string): value is CorsMethod {
  return (CORS_METHODS as readonly string[]).includes(value);
}

/** RFC 9110 `tchar` token, i.e. a syntactically valid header name. */
const HEADER_TOKEN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/u;

/**
 * `/admin/cors` — the operator editor for the platform CORS policy.
 *
 * One stored policy per deployment (`stg_cors_policy`): the origins an operator
 * adds here are **unioned** onto the deployment's static allowlist by every edge
 * host; a save can only extend that floor, never remove it. A save publishes a
 * change notification, so the request after it already sees the new policy — the
 * page states that instead of asking the operator to wait for a cache window.
 */
export function CorsSettingsPanel() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<CorsSettings | null>(null);
  const [originsText, setOriginsText] = useState('');
  const [allowAllOrigins, setAllowAllOrigins] = useState(false);
  const [allowCredentials, setAllowCredentials] = useState(true);
  const [methodsText, setMethodsText] = useState('');
  const [headersText, setHeadersText] = useState('');
  const [exposeText, setExposeText] = useState('');
  const [maxAgeText, setMaxAgeText] = useState('');
  const [allowPrivateNetwork, setAllowPrivateNetwork] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const applySettings = useCallback((next: CorsSettings) => {
    setSettings(next);
    setOriginsText(formatOriginLines(next.allowedOrigins));
    setAllowAllOrigins(next.allowAllOrigins);
    setAllowCredentials(next.allowCredentials);
    setMethodsText(next.allowedMethods.join(', '));
    setHeadersText(formatOriginLines(next.allowedHeaders));
    setExposeText(formatOriginLines(next.exposeHeaders));
    setMaxAgeText(next.maxAgeSeconds === undefined ? '' : String(next.maxAgeSeconds));
    setAllowPrivateNetwork(next.allowPrivateNetwork);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      applySettings(await fetchCorsSettings());
    } catch (loadError) {
      const message =
        loadError instanceof Error ? loadError.message : t('admin.corsPolicy.errors.load');
      // A standalone deployment that does not run the settings application
      // answers 404 for the policy endpoint. That is a deployment fact, not a
      // broken policy, so say so instead of printing a raw problem detail.
      const unreachable = /\b404\b|not found|ENOTFOUND|Failed to fetch/iu.test(message);
      setError(
        unreachable ? t('admin.corsPolicy.errors.unavailable') : message,
      );
    } finally {
      setLoading(false);
    }
  }, [applySettings, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const origins = useMemo(() => parseOriginLines(originsText), [originsText]);
  const methods = useMemo(
    () =>
      parseEntryList(methodsText)
        .map((method) => method.toUpperCase())
        .filter(isCorsMethod),
    [methodsText],
  );
  const allowedHeaders = useMemo(() => parseEntryList(headersText), [headersText]);
  const exposeHeaders = useMemo(() => parseEntryList(exposeText), [exposeText]);

  const invalidMethods = useMemo(
    () =>
      parseEntryList(methodsText)
        .map((method) => method.toUpperCase())
        .filter((method) => !isCorsMethod(method)),
    [methodsText],
  );
  const invalidHeaders = useMemo(
    () =>
      [...allowedHeaders, ...exposeHeaders].filter(
        (header) => header !== '*' && !HEADER_TOKEN.test(header),
      ),
    [allowedHeaders, exposeHeaders],
  );
  const maxAgeSeconds = useMemo(() => {
    const trimmed = maxAgeText.trim();
    if (!trimmed) {
      return undefined;
    }
    const value = Number.parseInt(trimmed, 10);
    return Number.isFinite(value) && value >= 0 && value <= 86_400 ? value : Number.NaN;
  }, [maxAgeText]);

  const invalidEntries = useMemo(() => {
    if (allowAllOrigins) {
      return [];
    }
    return origins.flatMap((origin) => {
      const reason = validateCorsOrigin(origin);
      return reason ? [{ origin, reason }] : [];
    });
  }, [allowAllOrigins, origins]);

  // Unknown environment (the policy could not be loaded) is treated as
  // production-like so the console never offers allow-all as a safe default.
  const productionLike = settings ? settings.productionLike : true;

  const save = useCallback(async () => {
    setError(null);
    setSuccess(null);
    const validation = validateCorsForm({
      allowAllOrigins,
      productionLike,
      origins,
      invalidEntries: invalidEntries.length,
      invalidMethods: invalidMethods.length,
      invalidHeaders: invalidHeaders.length,
      maxAgeSeconds,
    });
    if (validation) {
      setError(t(`admin.corsPolicy.errors.${validation}`));
      return;
    }
    setSaving(true);
    try {
      const next = await updateCorsSettings({
        allowAllOrigins,
        allowCredentials,
        // A wildcard policy makes an explicit list unreachable; the server
        // rejects the combination, so the console sends the one that is in force.
        allowedOrigins: allowAllOrigins ? [] : origins,
        allowedMethods: methods,
        allowedHeaders,
        exposeHeaders,
        maxAgeSeconds,
        allowPrivateNetwork,
        // Two administrators on different instances must not silently
        // overwrite each other; the server rejects a stale base version.
        expectedVersion: settings?.version,
      });
      applySettings(next);
      setSuccess(t('admin.corsPolicy.messages.saved'));
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : '';
      const conflict = /\b409\b|conflict/iu.test(message);
      const forbidden = /\b403\b|forbidden/iu.test(message);
      const unavailable = /\b404\b|not found|Failed to fetch/iu.test(message);
      setError(
        conflict
          ? t('admin.corsPolicy.errors.conflict')
          : forbidden
            ? t('admin.corsPolicy.errors.forbidden')
            : unavailable
              ? t('admin.corsPolicy.errors.unavailable')
          : message || t('admin.corsPolicy.errors.save'),
      );
    } finally {
      setSaving(false);
    }
  }, [
    allowAllOrigins,
    allowCredentials,
    allowPrivateNetwork,
    allowedHeaders,
    exposeHeaders,
    invalidEntries.length,
    invalidHeaders.length,
    invalidMethods.length,
    maxAgeSeconds,
    methods,
    origins,
    productionLike,
    settings,
    t,
  ]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-5 text-xs text-slate-500 dark:border-white/10 dark:bg-[#1a1a1a] dark:text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('admin.corsPolicy.loading')}
      </div>
    );
  }

  return (
    <div data-admin-cors-policy className="space-y-5">
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Globe2 className="mt-0.5 h-5 w-5 text-lobster-500" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {t('admin.corsPolicy.title')}
                </span>
                {settings ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    {settings.environment}
                  </span>
                ) : null}
                {productionLike ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    {t('admin.corsPolicy.productionBadge')}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t('admin.corsPolicy.description')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading || saving}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t('common.actions.reload')}
            </button>
            <button
              type="button"
              onClick={() => void save()}
              // Only the in-flight states disable the button. A failed load
              // must not dead-end the form: clicking Save surfaces the real
              // problem (validation, 403, 404) instead of a disabled control.
              disabled={saving || loading}
              className="inline-flex items-center gap-2 rounded-lg bg-lobster-500 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-lobster-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {t('common.actions.save')}
            </button>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 text-[11px] text-slate-500 dark:text-slate-400 sm:grid-cols-3">
          <div>
            <dt>{t('admin.corsPolicy.fields.version')}</dt>
            <dd className="font-mono text-slate-700 dark:text-slate-200">{settings?.version ?? '0'}</dd>
          </div>
          <div>
            <dt>{t('admin.corsPolicy.fields.effectiveCount')}</dt>
            <dd className="font-mono text-slate-700 dark:text-slate-200">{origins.length}</dd>
          </div>
          <div>
            <dt>{t('admin.corsPolicy.fields.appliedAt')}</dt>
            <dd className="truncate font-mono text-slate-700 dark:text-slate-200">
              {settings?.appliedAt ?? '—'}
            </dd>
          </div>
        </dl>

        {error ? (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
            {error}
          </div>
        ) : null}
        {!settings ? (
          <div role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
            {t('admin.corsPolicy.notice.loadFailed')}
          </div>
        ) : null}
        {success ? (
          <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">
            {success}
          </div>
        ) : null}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-lobster-500" />
          <div>
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {t('admin.corsPolicy.defaults.title')}
            </div>
            <p className="mt-1 max-w-3xl text-xs text-slate-500 dark:text-slate-400">
              {t('admin.corsPolicy.defaults.description')}
            </p>
          </div>
        </div>

        <label htmlFor="cors-allowed-origins" className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-300">
          {t('admin.corsPolicy.fields.allowedOrigins')}
        </label>
        <textarea
          id="cors-allowed-origins"
          value={originsText}
          onChange={(event) => setOriginsText(event.target.value)}
          rows={6}
          spellCheck={false}
          disabled={allowAllOrigins}
          className="mt-1.5 w-full resize-y rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs leading-relaxed text-slate-700 outline-none focus:border-lobster-500 disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
          placeholder={'https://mall.sdkwork.com\nhttps://*.sdkwork.com\nhttps://**.birdcoder.com'}
        />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          {t('admin.corsPolicy.fields.allowedOriginsHint')}
        </p>

        <div className="mt-3 flex flex-wrap gap-4">
          <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={allowCredentials}
              onChange={(event) => setAllowCredentials(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500"
            />
            <span>{t('admin.corsPolicy.fields.allowCredentials')}</span>
          </label>
          <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={allowAllOrigins}
              onChange={(event) => setAllowAllOrigins(event.target.checked)}
              disabled={productionLike}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500 disabled:opacity-50"
            />
            <span>{t('admin.corsPolicy.fields.allowAllOrigins')}</span>
          </label>
        </div>

        {invalidEntries.length > 0 ? (
          <div role="alert" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
            {t('admin.corsPolicy.errors.invalidEntries', { count: invalidEntries.length })}
            <ul className="mt-1 list-disc pl-4 font-mono">
              {invalidEntries.slice(0, 5).map((entry) => (
                <li key={`${entry.reason}:${entry.origin}`}>
                  {entry.origin} — {t(`admin.corsPolicy.errors.reasons.${entry.reason}`)}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="mt-4 flex items-start gap-2 rounded-md bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500 dark:bg-white/5 dark:text-slate-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {t('admin.corsPolicy.deployment.description')}
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
        <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {t('admin.corsPolicy.advanced.title')}
        </div>
        <p className="mt-1 max-w-3xl text-xs text-slate-500 dark:text-slate-400">
          {t('admin.corsPolicy.advanced.description')}
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="cors-allowed-methods" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('admin.corsPolicy.fields.allowedMethods')}
            </label>
            <input
              id="cors-allowed-methods"
              value={methodsText}
              onChange={(event) => setMethodsText(event.target.value)}
              spellCheck={false}
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
              placeholder="GET, POST, PUT, PATCH, DELETE, OPTIONS"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('admin.corsPolicy.fields.allowedMethodsHint')}
            </p>
            {invalidMethods.length > 0 ? (
              <p role="alert" className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                {t('admin.corsPolicy.errors.invalidMethods')}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="cors-max-age" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('admin.corsPolicy.fields.maxAge')}
            </label>
            <input
              id="cors-max-age"
              value={maxAgeText}
              onChange={(event) => setMaxAgeText(event.target.value)}
              inputMode="numeric"
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
              placeholder="600"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('admin.corsPolicy.fields.maxAgeHint')}
            </p>
            {Number.isNaN(maxAgeSeconds) ? (
              <p role="alert" className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                {t('admin.corsPolicy.errors.invalidMaxAge')}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="cors-allowed-headers" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('admin.corsPolicy.fields.allowedHeaders')}
            </label>
            <textarea
              id="cors-allowed-headers"
              value={headersText}
              onChange={(event) => setHeadersText(event.target.value)}
              rows={4}
              spellCheck={false}
              className="mt-1.5 w-full resize-y rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
              placeholder={'x-partner-trace\nx-sdkwork-account-group'}
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('admin.corsPolicy.fields.allowedHeadersHint')}
            </p>
            {invalidHeaders.length > 0 ? (
              <p role="alert" className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                {t('admin.corsPolicy.errors.invalidHeaders')}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="cors-expose-headers" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('admin.corsPolicy.fields.exposeHeaders')}
            </label>
            <textarea
              id="cors-expose-headers"
              value={exposeText}
              onChange={(event) => setExposeText(event.target.value)}
              rows={4}
              spellCheck={false}
              className="mt-1.5 w-full resize-y rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
              placeholder={'etag\nx-request-id'}
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('admin.corsPolicy.fields.exposeHeadersHint')}
            </p>
          </div>
        </div>

        <label className="mt-4 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={allowPrivateNetwork}
            onChange={(event) => setAllowPrivateNetwork(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500"
          />
          <span>{t('admin.corsPolicy.fields.allowPrivateNetwork')}</span>
        </label>
      </section>
    </div>
  );
}
