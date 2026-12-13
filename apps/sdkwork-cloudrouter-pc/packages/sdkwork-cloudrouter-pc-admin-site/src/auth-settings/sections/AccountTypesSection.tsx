import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AuthSettingsForm, AuthSettingsFormUpdate } from '../authSettingsModel';
import { SettingsCard, ToggleRow } from '../AuthSettingsPrimitives';

/** Personal / enterprise sign-in and self-service registration switches. */
export function AccountTypesSection({
  form,
  updateForm,
}: {
  form: AuthSettingsForm;
  updateForm: AuthSettingsFormUpdate;
}) {
  const { t } = useTranslation();
  const toggle = (key: keyof AuthSettingsForm['accountScopePolicy']) => {
    updateForm('accountTypes', (current) => ({
      ...current,
      accountScopePolicy: {
        ...current.accountScopePolicy,
        [key]: !current.accountScopePolicy[key],
      },
    }));
  };

  return (
    <SettingsCard
      description={t('admin.authSettings.descriptions.accountTypes')}
      icon={<ShieldCheck className="h-5 w-5 text-lobster-500" />}
      title={t('admin.authSettings.sections.accountTypes')}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ToggleRow
          label={t('admin.authSettings.fields.personalLogin')}
          checked={form.accountScopePolicy.personalLoginEnabled}
          onChange={() => toggle('personalLoginEnabled')}
        />
        <ToggleRow
          label={t('admin.authSettings.fields.enterpriseLogin')}
          checked={form.accountScopePolicy.enterpriseLoginEnabled}
          onChange={() => toggle('enterpriseLoginEnabled')}
        />
        <ToggleRow
          label={t('admin.authSettings.fields.personalRegistration')}
          checked={form.accountScopePolicy.personalRegistrationEnabled}
          onChange={() => toggle('personalRegistrationEnabled')}
        />
        <ToggleRow
          label={t('admin.authSettings.fields.enterpriseRegistration')}
          checked={form.accountScopePolicy.enterpriseRegistrationEnabled}
          onChange={() => toggle('enterpriseRegistrationEnabled')}
        />
      </div>
    </SettingsCard>
  );
}
