import { Settings2, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  LOGIN_METHOD_OPTIONS,
  MIN_SESSION_TTL_DAYS,
  RECOVERY_METHOD_OPTIONS,
  REGISTER_METHOD_OPTIONS,
  type AuthSettingsForm,
  type AuthSettingsFormUpdate,
  type LoginMethod,
} from '../authSettingsModel';
import {
  CheckboxGroup,
  NumberField,
  SegmentedControl,
  SettingsCard,
  ToggleRow,
} from '../AuthSettingsPrimitives';

/** Login, registration, recovery, credential lifetime, and verification policy. */
export function LoginAccessSection({
  form,
  updateForm,
}: {
  form: AuthSettingsForm;
  updateForm: AuthSettingsFormUpdate;
}) {
  const { t } = useTranslation();

  return (
    <>
      <SettingsCard
        icon={<Settings2 className="h-5 w-5 text-lobster-500" />}
        title={t('admin.authSettings.sections.runtime')}
      >
        <div className="space-y-6">
          <SegmentedControl
            label={t('admin.authSettings.fields.leftRail')}
            value={form.leftRailMode}
            options={[
              { label: t('admin.authSettings.options.leftRail.auto'), value: 'auto' },
              { label: t('admin.authSettings.options.leftRail.highlights'), value: 'highlights-only' },
              { label: t('admin.authSettings.options.leftRail.qrOnly'), value: 'qr-only' },
            ]}
            onChange={(leftRailMode) => updateForm(
              'login',
              (current) => ({
                ...current,
                leftRailMode,
                qrLoginEnabled: leftRailMode === 'qr-only' ? true : current.qrLoginEnabled,
              }),
              // The QR tab changes only when this selection force-enables the
              // QR surface; an already-enabled channel keeps its own state.
              leftRailMode === 'qr-only' && !form.qrLoginEnabled ? ['qrLogin'] : [],
            )}
          />
          <CheckboxGroup
            label={t('admin.authSettings.fields.loginMethods')}
            hint={t('admin.authSettings.hints.loginMethods')}
            options={LOGIN_METHOD_OPTIONS.map((option) => ({ ...option, label: t(option.labelKey) }))}
            values={form.loginMethods}
            onChange={(loginMethods) => updateForm('login', (current) => withLoginMethods(current, loginMethods))}
          />
          <NumberField
            label={t('admin.authSettings.fields.sessionTtlDays')}
            hint={t('admin.authSettings.hints.sessionTtlDays', { max: form.sessionTtlDaysMax })}
            min={MIN_SESSION_TTL_DAYS}
            max={form.sessionTtlDaysMax}
            value={form.sessionTtlDays}
            onChange={(sessionTtlDays) => updateForm('login', (current) => ({ ...current, sessionTtlDays }))}
          />
          <CheckboxGroup
            label={t('admin.authSettings.fields.registrationMethods')}
            hint={t('admin.authSettings.hints.registrationMethods')}
            options={REGISTER_METHOD_OPTIONS.map((option) => ({ ...option, label: t(option.labelKey) }))}
            values={form.registerMethods}
            onChange={(registerMethods) => updateForm('login', (current) => ({
              ...current,
              registerMethods,
            }))}
          />
          <CheckboxGroup
            label={t('admin.authSettings.fields.recoveryMethods')}
            hint={t('admin.authSettings.hints.recoveryMethods')}
            options={RECOVERY_METHOD_OPTIONS.map((option) => ({ ...option, label: t(option.labelKey) }))}
            values={form.recoveryMethods}
            onChange={(recoveryMethods) => updateForm('login', (current) => ({
              ...current,
              recoveryMethods,
            }))}
          />
        </div>
      </SettingsCard>

      <SettingsCard
        icon={<ShieldCheck className="h-5 w-5 text-lobster-500" />}
        title={t('admin.authSettings.sections.verificationPolicy')}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ToggleRow
            label={t('admin.authSettings.fields.emailCodeLogin')}
            checked={form.verificationPolicy.emailCodeLoginEnabled}
            onChange={() => updateForm('login', (current) => applyVerificationToggle(
              current,
              'emailCodeLoginEnabled',
              !current.verificationPolicy.emailCodeLoginEnabled,
            ))}
          />
          <ToggleRow
            label={t('admin.authSettings.fields.phoneCodeLogin')}
            checked={form.verificationPolicy.phoneCodeLoginEnabled}
            onChange={() => updateForm('login', (current) => applyVerificationToggle(
              current,
              'phoneCodeLoginEnabled',
              !current.verificationPolicy.phoneCodeLoginEnabled,
            ))}
          />
          <ToggleRow
            label={t('admin.authSettings.fields.emailRegistrationVerification')}
            checked={form.verificationPolicy.emailRegistrationVerificationRequired}
            onChange={() => updateForm('login', (current) => applyVerificationToggle(
              current,
              'emailRegistrationVerificationRequired',
              !current.verificationPolicy.emailRegistrationVerificationRequired,
            ))}
          />
          <ToggleRow
            label={t('admin.authSettings.fields.phoneRegistrationVerification')}
            checked={form.verificationPolicy.phoneRegistrationVerificationRequired}
            onChange={() => updateForm('login', (current) => applyVerificationToggle(
              current,
              'phoneRegistrationVerificationRequired',
              !current.verificationPolicy.phoneRegistrationVerificationRequired,
            ))}
          />
        </div>
      </SettingsCard>
    </>
  );
}

function withLoginMethods(current: AuthSettingsForm, loginMethods: LoginMethod[]): AuthSettingsForm {
  const nextLoginMethods: LoginMethod[] = loginMethods.length > 0 ? loginMethods : ['password'];
  return {
    ...current,
    loginMethods: nextLoginMethods,
    verificationPolicy: {
      ...current.verificationPolicy,
      emailCodeLoginEnabled: nextLoginMethods.includes('emailCode'),
      phoneCodeLoginEnabled: nextLoginMethods.includes('phoneCode'),
    },
  };
}

/**
 * Toggles one verification switch and keeps the login-method selection aligned.
 *
 * Code-based login methods and their verification switches describe the same
 * capability, so the form never persists one without the other.
 */
function applyVerificationToggle(
  current: AuthSettingsForm,
  key: keyof AuthSettingsForm['verificationPolicy'],
  value: boolean,
): AuthSettingsForm {
  return {
    ...current,
    loginMethods: nextLoginMethodsForVerificationPolicy(current, key, value),
    verificationPolicy: {
      ...current.verificationPolicy,
      [key]: value,
    },
  };
}

function nextLoginMethodsForVerificationPolicy(
  current: AuthSettingsForm,
  key: keyof AuthSettingsForm['verificationPolicy'],
  value: boolean,
): LoginMethod[] {
  if (key !== 'emailCodeLoginEnabled' && key !== 'phoneCodeLoginEnabled') {
    return current.loginMethods;
  }
  const selected = new Set(current.loginMethods);
  const method: LoginMethod = key === 'emailCodeLoginEnabled' ? 'emailCode' : 'phoneCode';
  if (value) {
    selected.add(method);
  } else {
    selected.delete(method);
  }
  if (selected.size === 0) {
    selected.add('password');
  }
  return LOGIN_METHOD_OPTIONS
    .map((option) => option.value)
    .filter((item) => selected.has(item));
}
