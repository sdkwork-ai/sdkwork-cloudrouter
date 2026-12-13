import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CloudRouterIamAccountBindingSettings } from '@sdkwork/cloudrouter-pc-admin-iam/account-binding-settings';
import { SettingsCard } from '../AuthSettingsPrimitives';

/**
 * OAuth account-association policy.
 *
 * The policy is owned by SDKWork IAM and the embedded workspace saves itself,
 * so this panel is independent of the auth-settings form and its tab-scoped
 * save.
 */
export function AccountBindingSection() {
  const { t } = useTranslation();
  return (
    <SettingsCard
      description={t('admin.authSettings.descriptions.accountBinding')}
      icon={<ShieldCheck className="h-5 w-5 text-lobster-500" />}
      title={t('admin.authSettings.sections.accountBinding')}
    >
      <CloudRouterIamAccountBindingSettings />
    </SettingsCard>
  );
}
