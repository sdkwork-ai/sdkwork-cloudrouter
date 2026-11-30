import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Globe2, Layers, Loader2, RefreshCw, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  fetchCorsSettings,
  updateCorsSettings,
  type CorsSettings,
} from './CorsSettingsService';
import {
  flagToToggle,
  formatOriginLines,
  mergeCorsLayers,
  parseOriginLines,
  toLayerPayload,
  toggleToFlag,
  validateCorsOrigin,
  type CorsLayerSettings,
  type CorsOriginSource,
  type InheritToggle,
} from './CorsPolicyMerge';

const SOURCE_CLASS: Record<CorsOriginSource, string> = {
  deployment: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
  policyDefault: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  environment: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
};

const SOURCE_LABEL_KEY: Record<CorsOriginSource, string> = {
  deployment: 'admin.corsPolicy.sources.deployment',
  policyDefault: 'admin.corsPolicy.sources.policyDefault',
  environment: 'admin.corsPolicy.sources.environment',
};

/**
 * Platform CORS policy editor (`/admin/cors`, operations → CORS).
 *
 * Everything shown is derived from one document: the deployment floor is
 * read-only, the defaults apply to every environment, and the environment
 * override inherits from the defaults unless it declares a value. The preview
 * mirrors the server merge so the operator sees the effective policy before
 * saving.
 */
export function CorsSettingsPanel() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<CorsSettings | null>(null);
  const [defaultsOriginsText, setDefaultsOriginsText] = useState('');
  const [defaultsAllowAll, setDefaultsAllowAll] = useState(false);
  const [defaultsAllowCredentials, setDefaultsAllowCredentials] = useState(true);
  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [overrideOriginsText, setOverrideOriginsText] = useState('');
  const [overrideAllowAll, setOverrideAllowAll] = useState<InheritToggle>('inherit');
  const [overrideAllowCredentials, setOverrideAllowCredentials] =
    useState<InheritToggle>('inherit');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const applySettings = useCallback((next: CorsSettings) => {
    setSettings(next);
    setDefaultsOriginsText(formatOriginLines(next.defaults.allowedOrigins));
    setDefaultsAllowAll(next.defaults.allowAllOrigins === true);
    setDefaultsAllowCredentials(next.defaults.allowCredentials !== false);
    const override = next.environmentOverride;
    setOverrideEnabled(override !== undefined);
    setOverrideOriginsText(formatOriginLines(override?.allowedOrigins ?? []));
    setOverrideAllowAll(flagToToggle(override?.allowAllOrigins));
    setOverrideAllowCredentials(flagToToggle(override?.allowCredentials));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      applySettings(await fetchCorsSettings());
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : t('admin.corsPolicy.errors.load'),
      );
    } finally {
      setLoading(false);
    }
  }, [applySettings, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const defaultsOrigins = useMemo(
    () => parseOriginLines(defaultsOriginsText),
    [defaultsOriginsText],
  );
  /** The legacy platform edge answers a flat document without layer metadata. */
  const flatMode = settings?.mode === 'flat';
  const overrideOrigins = useMemo(
    () => parseOriginLines(overrideOriginsText),
    [overrideOriginsText],
  );
  const invalidEntries = useMemo(() => {
    const values = [...defaultsOrigins, ...(flatMode || !overrideEnabled ? [] : overrideOrigins)];
    return values.flatMap((origin) => {
      const reason = validateCorsOrigin(origin);
      return reason ? [{ origin, reason }] : [];
    });
  }, [defaultsOrigins, flatMode, overrideEnabled, overrideOrigins]);

  const defaultsLayer: CorsLayerSettings = useMemo(
    () => ({
      allowAllOrigins: defaultsAllowAll,
      allowCredentials: defaultsAllowCredentials,
      allowedOrigins: defaultsOrigins,
    }),
    [defaultsAllowAll, defaultsAllowCredentials, defaultsOrigins],
  );
  const overrideLayer: CorsLayerSettings | undefined = useMemo(() => {
    if (flatMode || !overrideEnabled) {
      return undefined;
    }
    const layer: CorsLayerSettings = { allowedOrigins: overrideOrigins };
    const allowAll = toggleToFlag(overrideAllowAll);
    const allowCredentials = toggleToFlag(overrideAllowCredentials);
    if (allowAll !== undefined) {
      layer.allowAllOrigins = allowAll;
    }
    if (allowCredentials !== undefined) {
      layer.allowCredentials = allowCredentials;
    }
    return layer;
  }, [flatMode, overrideEnabled, overrideOrigins, overrideAllowAll, overrideAllowCredentials]);

  const preview = useMemo(
    () =>
      mergeCorsLayers({
        deployment: settings?.deployment,
        defaults: defaultsLayer,
        environmentOverride: overrideLayer,
      }),
    [settings?.deployment, defaultsLayer, overrideLayer],
  );

  const save = useCallback(async () => {
    setError(null);
    setSuccess(null);
    if (!settings) {
      setError(t('admin.corsPolicy.errors.load'));
      return;
    }
    if (invalidEntries.length > 0) {
      setError(t('admin.corsPolicy.errors.invalidOrigins'));
      return;
    }
    if (defaultsAllowAll && settings?.productionLike) {
      setError(t('admin.corsPolicy.errors.productionAllowAll'));
      return;
    }
    if (!defaultsAllowAll && defaultsOrigins.length === 0) {
      setError(t('admin.corsPolicy.errors.originsRequired'));
      return;
    }
    setSaving(true);
    try {
      const next = await updateCorsSettings({
        mode: settings.mode,
        expectedVersion: settings.version,
        defaults: toLayerPayload(defaultsOrigins, defaultsAllowAll, defaultsAllowCredentials),
        ...(flatMode
          ? {}
          : overrideEnabled
            ? { environmentOverride: toLayerPayload(
                overrideOrigins,
                toggleToFlag(overrideAllowAll),
                toggleToFlag(overrideAllowCredentials),
              ) }
            : { clearEnvironmentOverride: true }),
      });
      applySettings(next);
      setSuccess(
        next.cacheTtlSeconds > 0
          ? t('admin.corsPolicy.messages.saved', { seconds: next.cacheTtlSeconds })
          : t('admin.corsPolicy.messages.savedFlat'),
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : t('admin.corsPolicy.errors.save'),
      );
    } finally {
      setSaving(false);
    }
  }, [
    defaultsAllowAll,
    defaultsAllowCredentials,
    defaultsOrigins,
    flatMode,
    invalidEntries.length,
    overrideAllowAll,
    overrideAllowCredentials,
    overrideEnabled,
    overrideOrigins,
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
                {flatMode ? (
                  <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                    {t('admin.corsPolicy.flat.badge')}
                  </span>
                ) : settings ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    {settings.environment}
                  </span>
                ) : null}
                {settings?.productionLike ? (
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
            <span className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
              {t('admin.corsPolicy.environmentLabel')}:{' '}
              {flatMode
                ? t('admin.corsPolicy.flat.environment')
                : settings
                  ? t(`admin.corsPolicy.environments.${settings.environment}`, settings.environment)
                  : '—'}
            </span>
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
              disabled={saving || loading || !settings || invalidEntries.length > 0}
              className="inline-flex items-center gap-2 rounded-lg bg-lobster-500 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-lobster-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {t('common.actions.save')}
            </button>
          </div>
        </div>

        <dl className={`mt-4 grid grid-cols-2 gap-3 text-[11px] text-slate-500 dark:text-slate-400 ${flatMode ? 'sm:grid-cols-2' : 'sm:grid-cols-4'}`}>
          <div>
            <dt>{t('admin.corsPolicy.fields.version')}</dt>
            <dd className="font-mono text-slate-700 dark:text-slate-200">{settings?.version ?? '0'}</dd>
          </div>
          <div>
            <dt>{t('admin.corsPolicy.fields.effectiveCount')}</dt>
            <dd className="font-mono text-slate-700 dark:text-slate-200">{preview.origins.length}</dd>
          </div>
          {flatMode ? null : (
            <>
              <div>
                <dt>{t('admin.corsPolicy.fields.cacheTtl')}</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-200">
                  {t('admin.corsPolicy.fields.cacheTtlValue', { seconds: settings?.cacheTtlSeconds ?? 15 })}
                </dd>
              </div>
              <div>
                <dt>{t('admin.corsPolicy.fields.appliedAt')}</dt>
                <dd className="truncate font-mono text-slate-700 dark:text-slate-200">
                  {settings?.appliedAt ?? '—'}
                </dd>
              </div>
            </>
          )}
        </dl>

        {flatMode ? (
          <div
            role="status"
            className="mt-4 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-relaxed text-sky-800 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-300"
          >
            {t('admin.corsPolicy.flat.notice')}
          </div>
        ) : null}

        {error ? (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
            {error}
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
              {t('admin.corsPolicy.effective.title')}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('admin.corsPolicy.effective.description')}
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-slate-200 px-3 py-2 text-xs dark:border-white/10">
            <div className="text-slate-500 dark:text-slate-400">{t('admin.corsPolicy.fields.allowAllOrigins')}</div>
            <div className="mt-1 font-medium text-slate-700 dark:text-slate-200">
              {preview.allowAllOrigins ? t('admin.corsPolicy.boolean.yes') : t('admin.corsPolicy.boolean.no')}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 px-3 py-2 text-xs dark:border-white/10">
            <div className="text-slate-500 dark:text-slate-400">{t('admin.corsPolicy.fields.allowCredentials')}</div>
            <div className="mt-1 font-medium text-slate-700 dark:text-slate-200">
              {preview.allowCredentials ? t('admin.corsPolicy.boolean.yes') : t('admin.corsPolicy.boolean.no')}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 px-3 py-2 text-xs dark:border-white/10">
            <div className="text-slate-500 dark:text-slate-400">{t('admin.corsPolicy.fields.origins')}</div>
            <div className="mt-1 font-medium text-slate-700 dark:text-slate-200">{preview.origins.length}</div>
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2">
          {preview.entries.map((entry) => (
            <li
              key={`${entry.source}:${entry.origin}`}
              className="inline-flex max-w-full items-center gap-2 rounded-md border border-slate-200 px-2 py-1 font-mono text-[11px] text-slate-700 dark:border-white/10 dark:text-slate-200"
            >
              <span className={`rounded px-1.5 py-0.5 text-[10px] ${SOURCE_CLASS[entry.source]}`}>
                {t(SOURCE_LABEL_KEY[entry.source])}
              </span>
              <span className="break-all">{entry.origin}</span>
            </li>
          ))}
        </ul>
        {preview.origins.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {t('admin.corsPolicy.effective.empty')}
          </p>
        ) : null}
      </section>

      {flatMode ? null : (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
          <div className="flex items-start gap-3">
            <Layers className="mt-0.5 h-5 w-5 text-lobster-500" />
            <div>
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t('admin.corsPolicy.deployment.title')}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t('admin.corsPolicy.deployment.description')}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(settings?.deployment.allowedOrigins ?? []).map((origin) => (
              <span
                key={origin}
                className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300"
              >
                {origin}
              </span>
            ))}
            {(settings?.deployment.allowedOrigins ?? []).length === 0 ? (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {t('admin.corsPolicy.deployment.empty')}
              </span>
            ) : null}
          </div>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
        <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {flatMode
            ? t('admin.corsPolicy.flat.policyTitle')
            : t('admin.corsPolicy.defaults.title')}
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {flatMode
            ? t('admin.corsPolicy.flat.policyDescription')
            : t('admin.corsPolicy.defaults.description')}
        </p>
        <label htmlFor="cors-default-origins" className="mt-4 block text-xs font-medium text-slate-600 dark:text-slate-300">
          {t('admin.corsPolicy.fields.allowedOrigins')}
        </label>
        <textarea
          id="cors-default-origins"
          value={defaultsOriginsText}
          onChange={(event) => setDefaultsOriginsText(event.target.value)}
          rows={6}
          spellCheck={false}
          className="mt-1.5 w-full resize-y rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs leading-relaxed text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
          placeholder={'https://mall.sdkwork.com\nhttps://*.sdkwork.com\nhttps://**.birdcoder.com'}
        />
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          {t('admin.corsPolicy.fields.allowedOriginsHint')}
        </p>
        <div className="mt-3 flex flex-wrap gap-4">
          <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={defaultsAllowCredentials}
              onChange={(event) => setDefaultsAllowCredentials(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500"
            />
            <span>{t('admin.corsPolicy.fields.allowCredentials')}</span>
          </label>
          <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={defaultsAllowAll}
              onChange={(event) => setDefaultsAllowAll(event.target.checked)}
              disabled={settings?.productionLike}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500 disabled:opacity-50"
            />
            <span>{t('admin.corsPolicy.fields.allowAllOrigins')}</span>
          </label>
        </div>
      </section>

      {flatMode ? null : (
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t('admin.corsPolicy.override.title', { environment: settings?.environment ?? '' })}
              </div>
            <p className="mt-1 max-w-2xl text-xs text-slate-500 dark:text-slate-400">
              {t('admin.corsPolicy.override.description')}
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={overrideEnabled}
              onChange={(event) => setOverrideEnabled(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-lobster-500 focus:ring-lobster-500"
            />
            {t('admin.corsPolicy.override.enabled')}
          </label>
        </div>

        {overrideEnabled ? (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-slate-600 dark:text-slate-300">
                <span className="mb-1 block">{t('admin.corsPolicy.fields.allowAllOrigins')}</span>
                <select
                  value={overrideAllowAll}
                  onChange={(event) => setOverrideAllowAll(event.target.value as InheritToggle)}
                  className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                >
                  <option value="inherit">{t('admin.corsPolicy.override.inherit')}</option>
                  <option value="on">{t('admin.corsPolicy.boolean.yes')}</option>
                  <option value="off">{t('admin.corsPolicy.boolean.no')}</option>
                </select>
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-300">
                <span className="mb-1 block">{t('admin.corsPolicy.fields.allowCredentials')}</span>
                <select
                  value={overrideAllowCredentials}
                  onChange={(event) =>
                    setOverrideAllowCredentials(event.target.value as InheritToggle)
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                >
                  <option value="inherit">{t('admin.corsPolicy.override.inherit')}</option>
                  <option value="on">{t('admin.corsPolicy.boolean.yes')}</option>
                  <option value="off">{t('admin.corsPolicy.boolean.no')}</option>
                </select>
              </label>
            </div>
            <div>
              <label htmlFor="cors-override-origins" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                {t('admin.corsPolicy.override.origins')}
              </label>
              <textarea
                id="cors-override-origins"
                value={overrideOriginsText}
                onChange={(event) => setOverrideOriginsText(event.target.value)}
                rows={5}
                spellCheck={false}
                className="w-full resize-y rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs leading-relaxed text-slate-700 outline-none focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100"
                placeholder={'https://staging.mall.sdkwork.com'}
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {t('admin.corsPolicy.override.originsHint')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOverrideEnabled(false)}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-500/20 dark:text-red-300 dark:hover:bg-red-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('admin.corsPolicy.override.clear')}
            </button>
          </div>
        ) : (
          <p className="mt-4 flex items-center gap-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-white/5 dark:text-slate-400">
            <AlertTriangle className="h-3.5 w-3.5" />
            {t('admin.corsPolicy.override.absent')}
          </p>
        )}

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
      </section>
      )}
    </div>
  );
}
