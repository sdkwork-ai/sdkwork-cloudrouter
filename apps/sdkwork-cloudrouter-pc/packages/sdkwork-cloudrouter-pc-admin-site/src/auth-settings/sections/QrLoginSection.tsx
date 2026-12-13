import { QrCode } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  AuthSettingsForm,
  AuthSettingsFormUpdate,
  QrAccountCatalogState,
} from '../authSettingsModel';
import { SettingsCard, ToggleRow } from '../AuthSettingsPrimitives';
import {
  MiniProgramAssociation,
  OfficialAccountAssociation,
  QrChannelSelector,
  WebLoginOriginField,
} from '../QrLoginFields';

/** QR login switch, channel choice, and the channel-specific association. */
export function QrLoginSection({
  catalog,
  form,
  onReloadCatalog,
  updateForm,
}: {
  catalog: QrAccountCatalogState;
  form: AuthSettingsForm;
  onReloadCatalog: () => void;
  updateForm: AuthSettingsFormUpdate;
}) {
  const { t } = useTranslation();

  return (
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
        <fieldset className="space-y-5 disabled:opacity-60" disabled={!form.qrLoginEnabled}>
          <QrChannelSelector
            value={form.qrLoginType}
            onChange={(qrLoginType) => updateForm('qrLogin', (current) => ({ ...current, qrLoginType }))}
          />
          {form.qrLoginType === 'web' ? (
            <WebLoginOriginField
              value={form.wechat.webLoginOrigin}
              onChange={(webLoginOrigin) => updateForm('qrLogin', (current) => ({
                ...current,
                wechat: { ...current.wechat, webLoginOrigin },
              }))}
            />
          ) : null}
          {form.qrLoginType === 'official' ? (
            <OfficialAccountAssociation
              accounts={catalog.officialAccounts}
              association={form.wechat.officialAccount}
              catalogError={catalog.error}
              catalogStatus={catalog.status}
              onChange={(officialAccount) => updateForm('qrLogin', (current) => ({
                ...current,
                wechat: { ...current.wechat, officialAccount },
              }))}
              onReloadCatalog={onReloadCatalog}
            />
          ) : null}
          {form.qrLoginType === 'mini' ? (
            <MiniProgramAssociation
              accounts={catalog.miniPrograms}
              association={form.wechat.miniProgram}
              catalogError={catalog.error}
              catalogStatus={catalog.status}
              onChange={(miniProgram) => updateForm('qrLogin', (current) => ({
                ...current,
                wechat: { ...current.wechat, miniProgram },
              }))}
              onReloadCatalog={onReloadCatalog}
            />
          ) : null}
        </fieldset>
      </div>
    </SettingsCard>
  );
}
