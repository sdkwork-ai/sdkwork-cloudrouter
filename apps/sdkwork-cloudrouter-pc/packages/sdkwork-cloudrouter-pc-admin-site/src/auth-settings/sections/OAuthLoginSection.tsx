import { useEffect, useState } from 'react';
import { Link2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AuthSettingsForm, AuthSettingsFormUpdate } from '../authSettingsModel';
import { OAUTH_PROVIDER_OPTIONS } from '../authSettingsModel';
import { formatOAuthProviders, normalizeOAuthProviders, parseOAuthProviderText } from '../authSettingsForm';
import { SegmentedControl, SettingsCard, ToggleRow } from '../AuthSettingsPrimitives';

/** OAuth login switch, region, and the accepted provider codes. */
export function OAuthLoginSection({
  form,
  updateForm,
}: {
  form: AuthSettingsForm;
  updateForm: AuthSettingsFormUpdate;
}) {
  const { t } = useTranslation();

  return (
    <SettingsCard
      icon={<Link2 className="h-5 w-5 text-lobster-500" />}
      title={t('admin.authSettings.sections.oauthLogin')}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-5">
          <ToggleRow
            label={t('admin.authSettings.fields.oauthLogin')}
            checked={form.oauthLoginEnabled}
            onChange={() => updateForm('oauthLogin', (current) => ({
              ...current,
              oauthLoginEnabled: !current.oauthLoginEnabled,
            }))}
          />
          <SegmentedControl
            label={t('admin.authSettings.fields.oauthRegion')}
            value={form.oauthRegion}
            options={[
              { label: t('admin.authSettings.options.oauthRegion.mainland'), value: 'mainland' },
              { label: t('admin.authSettings.options.oauthRegion.overseas'), value: 'overseas' },
            ]}
            onChange={(oauthRegion) => updateForm('oauthLogin', (current) => ({ ...current, oauthRegion }))}
          />
        </div>
        <OAuthProviderEditor
          label={t('admin.authSettings.fields.oauthProviderCodes')}
          values={form.oauthProviders}
          onChange={(oauthProviders) => updateForm('oauthLogin', (current) => ({ ...current, oauthProviders }))}
        />
      </div>
    </SettingsCard>
  );
}

function OAuthProviderEditor({
  label,
  onChange,
  values,
}: {
  label: string;
  onChange: (values: string[]) => void;
  values: readonly string[];
}) {
  const { t } = useTranslation();
  const selected = new Set(values);
  const canonical = formatOAuthProviders(values);
  // Kept while the operator types: an intermediate entry may not be a valid
  // provider code yet, so the buffer never pushes unparsable text upstream.
  const [draft, setDraft] = useState(canonical);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) {
      setDraft(canonical);
    }
  }, [canonical, editing]);

  return (
    <div>
      <label htmlFor="oauth-provider-codes" className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </label>
      <textarea
        id="oauth-provider-codes"
        value={draft}
        onFocus={() => setEditing(true)}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          try {
            onChange(parseOAuthProviderText(next));
          } catch {
            // Keep the raw text; the next keystroke or the blur resets it.
          }
        }}
        onBlur={() => {
          setEditing(false);
          setDraft(formatOAuthProviders(values));
        }}
        rows={3}
        placeholder={t('admin.authSettings.placeholders.oauthProviderCodes')}
        className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-lobster-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 dark:placeholder:text-slate-500"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {OAUTH_PROVIDER_OPTIONS.map((value) => {
          const active = selected.has(value);
          return (
            <button
              key={value}
              type="button"
              onClick={() => {
                const next = active ? values.filter((item) => item !== value) : [...values, value];
                onChange(normalizeOAuthProviders(next));
              }}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${active
                ? 'border-lobster-500 bg-lobster-50 text-lobster-700 dark:border-lobster-400/70 dark:bg-lobster-500/10 dark:text-lobster-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
              }`}
            >
              {providerLabel(value)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function providerLabel(value: string): string {
  if (value === 'wechat') return 'WeChat';
  if (value === 'alipay') return 'Alipay';
  if (value === 'douyin') return 'Douyin';
  if (value === 'google') return 'Google';
  if (value === 'github') return 'GitHub';
  return value;
}
