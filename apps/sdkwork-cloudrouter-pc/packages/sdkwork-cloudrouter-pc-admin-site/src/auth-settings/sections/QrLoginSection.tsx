import { QrCode } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CloudRouterIamScanLoginSettings } from '@sdkwork/cloudrouter-pc-admin-iam/scan-login-settings';
import type {
  AuthSettingsForm,
  AuthSettingsFormUpdate,
} from '../authSettingsModel';
import { SettingsCard, ToggleRow } from '../AuthSettingsPrimitives';

/**
 * QR login settings tab.
 *
 * The QR login modes, OAuth account bindings and mini-program launch settings
 * are owned by IAM (`iam.oauth.scanLoginSettings`) and rendered by the embedded
 * editor below. The only Cloud Router-local flag is the surface switch: when
 * this deployment disables its QR rail, the hosted login page hides QR login
 * even if the IAM tenant registry has enabled modes.
 *
 * Historical channel-specific fields (`qrLoginType`, `wechat`) are no longer
 * editable here because they do not drive the IAM device-authorization flow.
 */
export function QrLoginSection({
  form,
  updateForm,
}: {
  form: AuthSettingsForm;
  updateForm: AuthSettingsFormUpdate;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-5">
      <SettingsCard
      icon={<QrCode className="h-5 w-5 text-lobster-500" />}
      title={t('admin.authSettings.sections.qrLogin')}
    >
      <div className="space-y-5">
        <ToggleRow
          label={t('admin.authSettings.fields.qrLogin')}
          checked={form.qrLoginEnabled}
          onChange={() => updateForm(
            'qrLogin',
            (current) => ({
              ...current,
              leftRailMode: current.qrLoginEnabled && current.leftRailMode === 'qr-only'
                ? 'highlights-only'
                : current.leftRailMode,
              qrLoginEnabled: !current.qrLoginEnabled,
            }),
            form.leftRailMode === 'qr-only' ? ['login'] : [],
          )}
        />
      </div>
      </SettingsCard>
      {/*
        The authoritative QR login configuration lives in IAM
        (`iam.oauth.scanLoginSettings`). Embed it here so `/admin/iam/auth-settings`
        can configure every scan mode (H5 URL, app, deep link, official-account
        follow/OAuth, mini-program code/URL link) and associate an OAuth account
        through the shared account picker modal.
      */}
      <CloudRouterIamScanLoginSettings />
    </div>
  );
}
