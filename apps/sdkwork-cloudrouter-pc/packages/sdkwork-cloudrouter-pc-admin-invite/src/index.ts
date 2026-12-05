/**
 * `@sdkwork/cloudrouter-pc-admin-invite`
 *
 * The Cloud Router administration console for the IAM invite program: program
 * policy, issued invite codes, incentive rules, and the reward grant ledger.
 *
 * The invite program is an IAM capability. Cloud Router renders it and never owns
 * a second copy of the data: every read and write in `inviteAdminService` goes to
 * the IAM Backend API, so the console and the IAM console cannot disagree.
 */

export {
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
  type CloudRouterInvitePage,
  type CloudRouterInviteRewardGrant,
  type CloudRouterInviteRewardRule,
  type CloudRouterInviteRewardRuleWrite,
  type CloudRouterInviteSettings,
  type CloudRouterInviteSettingsUpdate,
} from './inviteAdminService';

export {
  CloudRouterInviteAdminPanel,
  type CloudRouterInviteAdminPanelProps,
} from './pages/CloudRouterInviteAdminPanel';

export {
  cloudRouterInviteAdminMessages,
  type CloudRouterInviteAdminMessageKey,
} from './i18n';
