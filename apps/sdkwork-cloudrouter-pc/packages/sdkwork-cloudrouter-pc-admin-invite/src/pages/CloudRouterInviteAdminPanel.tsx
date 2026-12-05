/**
 * The invite program administration panel.
 *
 * Four surfaces over one IAM capability:
 *
 * * **Policy** — the master switch and every rule that gates registration and
 *   login. This is deliberately separated from the rest of the auth settings: an
 *   operator who turns on `loginRequired` locks the tenant's front door, so the
 *   panel states the consequence next to the switch.
 * * **Codes** — issued codes, their remaining uses, and the enable/disable/revoke
 *   actions.
 * * **Reward rules** — the incentive configuration that drives the reward SPI.
 * * **Grants** — the ledger, with hold and reverse for support staff.
 *
 * The component owns only presentation state; every read and write goes through
 * `inviteAdminService`, which talks to the IAM Backend API.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  changeCloudRouterInviteCodeStatus,
  createCloudRouterInviteRewardRule,
  deleteCloudRouterInviteRewardRule,
  fetchCloudRouterInviteSettings,
  holdCloudRouterInviteRewardGrant,
  issueCloudRouterInviteCode,
  listCloudRouterInviteCodes,
  listCloudRouterInviteRewardGrants,
  listCloudRouterInviteRewardRules,
  reverseCloudRouterInviteRewardGrant,
  updateCloudRouterInviteRewardRule,
  updateCloudRouterInviteSettings,
  type CloudRouterInviteCode,
  type CloudRouterInviteRewardGrant,
  type CloudRouterInviteRewardRule,
  type CloudRouterInviteSettings,
  type CloudRouterInviteSettingsUpdate,
} from '../inviteAdminService';

/** Tabs the operator can open. */
type InviteTab = 'policy' | 'codes' | 'rules' | 'grants';

const TABS: readonly InviteTab[] = ['policy', 'codes', 'rules', 'grants'];

const CODE_STATUSES = ['active', 'disabled', 'revoked'] as const;
const GRANT_STATUSES = [
  'pending',
  'processing',
  'settled',
  'held',
  'failed',
  'reversed',
] as const;
const RULE_STATUSES = ['active', 'disabled', 'draft'] as const;
const REWARD_TARGETS = ['inviter', 'invitee', 'both'] as const;
const REWARD_TRIGGERS = ['registration', 'verification', 'first_order', 'usage_milestone'] as const;

/** Props for {@link CloudRouterInviteAdminPanel}. */
export interface CloudRouterInviteAdminPanelProps {
  /** Whether the caller may write. Read-only callers still see every surface. */
  readonly canManage: boolean;
  /** Optional callback fired after a successful policy write. */
  readonly onPolicySaved?: (settings: CloudRouterInviteSettings) => void;
}

/** A field error the panel renders next to its control. */
type PanelError = string | null;

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message.length > 0
    ? error.message
    : 'unexpected error';
}

/** The invite program administration panel. */
export function CloudRouterInviteAdminPanel({
  canManage,
  onPolicySaved,
}: CloudRouterInviteAdminPanelProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<InviteTab>('policy');
  const [settings, setSettings] = useState<CloudRouterInviteSettings | null>(null);
  const [policyDraft, setPolicyDraft] = useState<CloudRouterInviteSettingsUpdate>({});
  const [codes, setCodes] = useState<readonly CloudRouterInviteCode[]>([]);
  const [rules, setRules] = useState<readonly CloudRouterInviteRewardRule[]>([]);
  const [grants, setGrants] = useState<readonly CloudRouterInviteRewardGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PanelError>(null);
  const [notice, setNotice] = useState<PanelError>(null);
  const [codeFilter, setCodeFilter] = useState('');
  const [documentNumber, setDocumentNumber] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextSettings, nextCodes, nextRules, nextGrants] = await Promise.all([
        fetchCloudRouterInviteSettings(),
        listCloudRouterInviteCodes({ pageSize: 50 }),
        listCloudRouterInviteRewardRules({ pageSize: 50 }),
        listCloudRouterInviteRewardGrants({ pageSize: 50 }),
      ]);
      setSettings(nextSettings);
      setPolicyDraft({});
      setCodes(nextCodes.items);
      setRules(nextRules.items);
      setGrants(nextGrants.items);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const mergedPolicy = useMemo<CloudRouterInviteSettings | null>(
    () => (settings === null ? null : { ...settings, ...policyDraft }),
    [settings, policyDraft],
  );

  const savePolicy = useCallback(async () => {
    if (!canManage || Object.keys(policyDraft).length === 0) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateCloudRouterInviteSettings(policyDraft);
      setSettings(updated);
      setPolicyDraft({});
      setNotice(t('admin.invitePolicy.messages.saved'));
      onPolicySaved?.(updated);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setBusy(false);
    }
  }, [canManage, onPolicySaved, policyDraft, t]);

  const toggle = useCallback(
    (key: keyof CloudRouterInviteSettingsUpdate) => {
      if (mergedPolicy === null || !canManage) {
        return;
      }
      const current = mergedPolicy[key as keyof CloudRouterInviteSettings];
      if (typeof current !== 'boolean') {
        return;
      }
      setPolicyDraft((draft) => ({ ...draft, [key]: !current }));
    },
    [canManage, mergedPolicy],
  );

  const issueCode = useCallback(async () => {
    const ownerUserId = documentNumber.trim();
    if (ownerUserId.length === 0 || !canManage) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await issueCloudRouterInviteCode({ ownerUserId });
      setDocumentNumber('');
      setCodes((await listCloudRouterInviteCodes({ pageSize: 50 })).items);
      setNotice(t('admin.invitePolicy.messages.codeIssued'));
    } catch (issueError) {
      setError(errorMessage(issueError));
    } finally {
      setBusy(false);
    }
  }, [canManage, documentNumber, t]);

  const changeCodeStatus = useCallback(
    async (inviteCodeId: string, action: 'enable' | 'disable' | 'revoke') => {
      if (!canManage) {
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await changeCloudRouterInviteCodeStatus(inviteCodeId, action);
        setCodes((await listCloudRouterInviteCodes({ pageSize: 50 })).items);
      } catch (statusError) {
        setError(errorMessage(statusError));
      } finally {
        setBusy(false);
      }
    },
    [canManage],
  );

  const filteredCodes = useMemo(() => {
    const needle = codeFilter.trim().toUpperCase();
    if (needle.length === 0) {
      return codes;
    }
    return codes.filter(
      (code) =>
        code.inviteCode.toUpperCase().includes(needle) ||
        code.ownerUserId.includes(needle) ||
        code.label.toUpperCase().includes(needle),
    );
  }, [codeFilter, codes]);

  const toggleRuleStatus = useCallback(
    async (rule: CloudRouterInviteRewardRule) => {
      if (!canManage) {
        return;
      }
      setBusy(true);
      setError(null);
      try {
        // Draft and disabled flip to active; active flips to disabled. Deleting is
        // a separate, explicit action because already-granted rewards survive it.
        const nextStatus = rule.status === 'active' ? 'disabled' : 'active';
        await updateCloudRouterInviteRewardRule(rule.rewardRuleId, { status: nextStatus });
        setRules((await listCloudRouterInviteRewardRules({ pageSize: 50 })).items);
      } catch (ruleError) {
        setError(errorMessage(ruleError));
      } finally {
        setBusy(false);
      }
    },
    [canManage],
  );

  const createStarterRule = useCallback(async () => {
    if (!canManage) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createCloudRouterInviteRewardRule({
        name: t('admin.invitePolicy.rules.starterName'),
        rewardType: 'credit',
        amount: '10',
        target: 'both',
        trigger: 'registration',
        status: 'draft',
      });
      setRules((await listCloudRouterInviteRewardRules({ pageSize: 50 })).items);
    } catch (ruleError) {
      setError(errorMessage(ruleError));
    } finally {
      setBusy(false);
    }
  }, [canManage, t]);

  const removeRule = useCallback(
    async (rule: CloudRouterInviteRewardRule) => {
      if (!canManage) {
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await deleteCloudRouterInviteRewardRule(rule.rewardRuleId);
        setRules((await listCloudRouterInviteRewardRules({ pageSize: 50 })).items);
      } catch (ruleError) {
        setError(errorMessage(ruleError));
      } finally {
        setBusy(false);
      }
    },
    [canManage],
  );

  const holdGrant = useCallback(
    async (grant: CloudRouterInviteRewardGrant) => {
      if (!canManage) {
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await holdCloudRouterInviteRewardGrant(grant.rewardGrantId, 'held by operator');
        setGrants((await listCloudRouterInviteRewardGrants({ pageSize: 50 })).items);
      } catch (grantError) {
        setError(errorMessage(grantError));
      } finally {
        setBusy(false);
      }
    },
    [canManage],
  );

  const reverseGrant = useCallback(
    async (grant: CloudRouterInviteRewardGrant) => {
      if (!canManage) {
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await reverseCloudRouterInviteRewardGrant(grant.rewardGrantId);
        setGrants((await listCloudRouterInviteRewardGrants({ pageSize: 50 })).items);
      } catch (grantError) {
        setError(errorMessage(grantError));
      } finally {
        setBusy(false);
      }
    },
    [canManage],
  );

  if (loading) {
    return (
      <div role="status" data-sdkwork-cloudrouter-invite="loading">
        {t('admin.invitePolicy.loading')}
      </div>
    );
  }

  return (
    <section data-sdkwork-cloudrouter-invite="panel">
      <header>
        <h3>{t('admin.invitePolicy.title')}</h3>
        <p>{t('admin.invitePolicy.description')}</p>
      </header>

      {error === null ? null : (
        <p role="alert" data-sdkwork-cloudrouter-invite-error>
          {error}
        </p>
      )}
      {notice === null ? null : <p role="status">{notice}</p>}

      <nav aria-label={t('admin.invitePolicy.title')}>
        {TABS.map((entry) => (
          <button
            key={entry}
            type="button"
            aria-current={tab === entry ? 'page' : undefined}
            onClick={() => setTab(entry)}
          >
            {t(`admin.invitePolicy.tabs.${entry}`)}
          </button>
        ))}
      </nav>

      {tab === 'policy' && mergedPolicy !== null ? (
        <div data-sdkwork-cloudrouter-invite="policy">
          {(
            [
              ['enabled', 'enable'],
              ['registerRequired', 'registerRequired'],
              ['loginRequired', 'loginRequired'],
              ['oauthSignupRequired', 'oauthSignupRequired'],
              ['rejectInvalidSuppliedCode', 'rejectInvalidSuppliedCode'],
              ['selfServiceCodes', 'selfServiceCodes'],
              ['bindInvitee', 'bindInvitee'],
              ['rewardsEnabled', 'rewardsEnabled'],
            ] as const
          ).map(([key, i18nKey]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={mergedPolicy[key]}
                disabled={!canManage || busy}
                onChange={() => toggle(key)}
              />
              <span>{t(`admin.invitePolicy.fields.${i18nKey}`)}</span>
              <small>{t(`admin.invitePolicy.hints.${i18nKey}`)}</small>
            </label>
          ))}

          <label>
            <span>{t('admin.invitePolicy.fields.maxActiveCodesPerUser')}</span>
            <input
              type="number"
              min={0}
              value={mergedPolicy.maxActiveCodesPerUser}
              disabled={!canManage || busy}
              onChange={(event) =>
                setPolicyDraft((draft) => ({
                  ...draft,
                  maxActiveCodesPerUser: Number(event.target.value),
                }))
              }
            />
            <small>{t('admin.invitePolicy.hints.maxActiveCodesPerUser')}</small>
          </label>

          <label>
            <span>{t('admin.invitePolicy.fields.defaultCodeMaxUses')}</span>
            <input
              type="number"
              min={0}
              value={mergedPolicy.defaultCodeMaxUses}
              disabled={!canManage || busy}
              onChange={(event) =>
                setPolicyDraft((draft) => ({
                  ...draft,
                  defaultCodeMaxUses: Number(event.target.value),
                }))
              }
            />
            <small>{t('admin.invitePolicy.hints.defaultCodeMaxUses')}</small>
          </label>

          <button
            type="button"
            disabled={!canManage || busy || Object.keys(policyDraft).length === 0}
            onClick={() => void savePolicy()}
          >
            {t('admin.invitePolicy.actions.save')}
          </button>
        </div>
      ) : null}

      {tab === 'codes' ? (
        <div data-sdkwork-cloudrouter-invite="codes">
          <label>
            <span>{t('admin.invitePolicy.codes.filter')}</span>
            <input
              type="search"
              value={codeFilter}
              onChange={(event) => setCodeFilter(event.target.value)}
            />
          </label>
          {canManage ? (
            <div>
              <label>
                <span>{t('admin.invitePolicy.codes.ownerUserId')}</span>
                <input
                  type="text"
                  value={documentNumber}
                  onChange={(event) => setDocumentNumber(event.target.value)}
                />
              </label>
              <button
                type="button"
                disabled={busy || documentNumber.trim().length === 0}
                onClick={() => void issueCode()}
              >
                {t('admin.invitePolicy.codes.issue')}
              </button>
            </div>
          ) : null}
          <table>
            <thead>
              <tr>
                <th>{t('admin.invitePolicy.codes.code')}</th>
                <th>{t('admin.invitePolicy.codes.owner')}</th>
                <th>{t('admin.invitePolicy.codes.status')}</th>
                <th>{t('admin.invitePolicy.codes.usage')}</th>
                <th>{t('admin.invitePolicy.codes.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredCodes.map((code) => (
                <tr key={code.inviteCodeId}>
                  <td>{code.inviteCode}</td>
                  <td>{code.ownerUserId}</td>
                  <td>{t(`admin.invitePolicy.codeStatus.${code.status}`)}</td>
                  <td>
                    {code.remainingUses === null
                      ? t('admin.invitePolicy.codes.unlimited')
                      : `${code.usedCount} / ${code.maxUses}`}
                  </td>
                  <td>
                    <button
                      type="button"
                      disabled={!canManage || busy || !CODE_STATUSES.includes(
                        code.status as (typeof CODE_STATUSES)[number],
                      )}
                      onClick={() =>
                        void changeCodeStatus(
                          code.inviteCodeId,
                          code.status === 'active' ? 'disable' : 'enable',
                        )
                      }
                    >
                      {code.status === 'active'
                        ? t('admin.invitePolicy.codeActions.disable')
                        : t('admin.invitePolicy.codeActions.enable')}
                    </button>
                    <button
                      type="button"
                      disabled={!canManage || busy || code.status === 'revoked'}
                      onClick={() => void changeCodeStatus(code.inviteCodeId, 'revoke')}
                    >
                      {t('admin.invitePolicy.codeActions.revoke')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'rules' ? (
        <div data-sdkwork-cloudrouter-invite="rules">
          <p>{t('admin.invitePolicy.rules.description')}</p>
          {canManage ? (
            <button type="button" disabled={busy} onClick={() => void createStarterRule()}>
              {t('admin.invitePolicy.rules.create')}
            </button>
          ) : null}
          <table>
            <thead>
              <tr>
                <th>{t('admin.invitePolicy.rules.name')}</th>
                <th>{t('admin.invitePolicy.rules.reward')}</th>
                <th>{t('admin.invitePolicy.rules.target')}</th>
                <th>{t('admin.invitePolicy.rules.trigger')}</th>
                <th>{t('admin.invitePolicy.rules.status')}</th>
                <th>{t('admin.invitePolicy.rules.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.rewardRuleId}>
                  <td>{rule.name}</td>
                  <td>
                    {rule.amount} {rule.rewardType}
                  </td>
                  <td>{t(`admin.invitePolicy.targets.${rule.target}`)}</td>
                  <td>{t(`admin.invitePolicy.triggers.${rule.trigger}`)}</td>
                  <td>
                    {RULE_STATUSES.includes(rule.status as (typeof RULE_STATUSES)[number])
                      ? t(`admin.invitePolicy.ruleStatus.${rule.status}`)
                      : rule.status}
                  </td>
                  <td>
                    <button
                      type="button"
                      disabled={!canManage || busy}
                      onClick={() => void toggleRuleStatus(rule)}
                    >
                      {rule.status === 'active'
                        ? t('admin.invitePolicy.ruleActions.disable')
                        : t('admin.invitePolicy.ruleActions.activate')}
                    </button>
                    <button
                      type="button"
                      disabled={!canManage || busy}
                      onClick={() => void removeRule(rule)}
                    >
                      {t('admin.invitePolicy.ruleActions.delete')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            {t('admin.invitePolicy.rules.supportedTargets')}: {REWARD_TARGETS.join(', ')} ·{' '}
            {t('admin.invitePolicy.rules.supportedTriggers')}: {REWARD_TRIGGERS.join(', ')}
          </p>
        </div>
      ) : null}

      {tab === 'grants' ? (
        <div data-sdkwork-cloudrouter-invite="grants">
          <table>
            <thead>
              <tr>
                <th>{t('admin.invitePolicy.grants.beneficiary')}</th>
                <th>{t('admin.invitePolicy.grants.reward')}</th>
                <th>{t('admin.invitePolicy.grants.status')}</th>
                <th>{t('admin.invitePolicy.grants.attempts')}</th>
                <th>{t('admin.invitePolicy.grants.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {grants.map((grant) => (
                <tr key={grant.rewardGrantId}>
                  <td>{grant.beneficiaryUserId}</td>
                  <td>
                    {grant.amount} {grant.rewardType}
                  </td>
                  <td>
                    {GRANT_STATUSES.includes(grant.status as (typeof GRANT_STATUSES)[number])
                      ? t(`admin.invitePolicy.grantStatus.${grant.status}`)
                      : grant.status}
                  </td>
                  <td>{grant.attemptCount}</td>
                  <td>
                    <button
                      type="button"
                      disabled={
                        !canManage ||
                        busy ||
                        grant.status === 'settled' ||
                        grant.status === 'reversed' ||
                        grant.status === 'held'
                      }
                      onClick={() => void holdGrant(grant)}
                    >
                      {t('admin.invitePolicy.grantActions.hold')}
                    </button>
                    <button
                      type="button"
                      disabled={!canManage || busy || grant.status !== 'settled'}
                      onClick={() => void reverseGrant(grant)}
                    >
                      {t('admin.invitePolicy.grantActions.reverse')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
