import { Suspense, lazy } from 'react';
import { Ticket } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AuthSettingsForm, AuthSettingsFormUpdate } from '../authSettingsModel';
import { SettingsCard, ToggleRow } from '../AuthSettingsPrimitives';

/**
 * The invite program console is its own package, so the auth settings page keeps
 * only the two legacy switches it owns and loads the rest on demand.
 */
const LazyInviteProgramPanel = lazy(async () => {
  const module = await import('@sdkwork/cloudrouter-pc-admin-invite');
  return { default: module.CloudRouterInviteAdminPanel };
});

/** Shown while the invite console chunk loads. */
function InviteProgramPanelFallback() {
  const { t } = useTranslation();
  return (
    <p role="status" className="text-sm text-slate-500 dark:text-slate-400">
      {t('admin.authSettings.invitePanel.loading')}
    </p>
  );
}

/** Invite-code gates plus the full invite program console. */
export function InvitePolicySection({
  canManage,
  form,
  updateForm,
}: {
  canManage: boolean;
  form: AuthSettingsForm;
  updateForm: AuthSettingsFormUpdate;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-5">
      <SettingsCard
        description={t('admin.authSettings.descriptions.inviteCodePolicy')}
        icon={<Ticket className="h-5 w-5 text-lobster-500" />}
        title={t('admin.authSettings.sections.inviteCodePolicy')}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ToggleRow
            label={t('admin.authSettings.fields.inviteCodeRegisterRequired')}
            checked={form.inviteCodePolicy.registerRequired}
            onChange={() => updateForm('invite', (current) => ({
              ...current,
              inviteCodePolicy: {
                ...current.inviteCodePolicy,
                registerRequired: !current.inviteCodePolicy.registerRequired,
              },
            }))}
          />
          <ToggleRow
            label={t('admin.authSettings.fields.inviteCodeLoginRequired')}
            checked={form.inviteCodePolicy.loginRequired}
            onChange={() => updateForm('invite', (current) => ({
              ...current,
              inviteCodePolicy: {
                ...current.inviteCodePolicy,
                loginRequired: !current.inviteCodePolicy.loginRequired,
              },
            }))}
          />
        </div>
      </SettingsCard>

      {/*
        The full invite program console: policy, issued codes, incentive rules,
        and the reward ledger. The two switches above are the legacy projection
        Cloud Router itself reads; they and this console write the same IAM
        policy row, so an operator sees one authority, not two.
      */}
      <section
        data-admin-auth-settings-invite
        className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]"
      >
        <Suspense fallback={<InviteProgramPanelFallback />}>
          <LazyInviteProgramPanel canManage={canManage} />
        </Suspense>
      </section>
    </div>
  );
}
