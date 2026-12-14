import type {
  AdminAuthSettingsUpdateRequest,
  AdminAuthWechatMiniProgram,
  AdminAuthWechatOfficialAccount,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import type { OauthQrResourceAccount } from '@sdkwork/cloudroutes-pc-commons/runtime';

export type LoginMethod = NonNullable<AdminAuthSettingsUpdateRequest['loginMethods']>[number];
export type RegisterMethod = NonNullable<AdminAuthSettingsUpdateRequest['registerMethods']>[number];
export type RecoveryMethod = NonNullable<AdminAuthSettingsUpdateRequest['recoveryMethods']>[number];
export type LeftRailMode = NonNullable<AdminAuthSettingsUpdateRequest['leftRailMode']>;
export type OAuthRegion = NonNullable<AdminAuthSettingsUpdateRequest['oauthRegion']>;
export type QrLoginType = NonNullable<AdminAuthSettingsUpdateRequest['qrLoginType']>;
export type WechatEnv = AdminAuthWechatMiniProgram['env'];

export type WechatSettingsForm = {
  webLoginOrigin: string;
  officialAccount: AdminAuthWechatOfficialAccount | null;
  miniProgram: AdminAuthWechatMiniProgram | null;
};

export type InviteCodePolicyForm = {
  registerRequired: boolean;
  loginRequired: boolean;
};

/** Personal / enterprise channel switches owned by the auth settings snapshot. */
export type AccountScopePolicyForm = {
  personalLoginEnabled: boolean;
  enterpriseLoginEnabled: boolean;
  personalRegistrationEnabled: boolean;
  enterpriseRegistrationEnabled: boolean;
};

export type AuthSettingsForm = Required<Pick<
  AdminAuthSettingsUpdateRequest,
  'leftRailMode'
  | 'loginMethods'
  | 'oauthLoginEnabled'
  | 'oauthProviders'
  | 'qrLoginEnabled'
  | 'qrLoginType'
  | 'sessionTtlDays'
  | 'recoveryMethods'
  | 'registerMethods'
  | 'verificationPolicy'
>> & {
  accountScopePolicy: AccountScopePolicyForm;
  oauthRegion: OAuthRegion;
  inviteCodePolicy: InviteCodePolicyForm;
  /** Verifier-bounded maximum the login issuer may sign for this deployment. */
  sessionTtlDaysMax: number;
  wechat: WechatSettingsForm;
};

/** OAuth-managed accounts a QR channel can associate, grouped by channel. */
export type QrAccountCatalogState = {
  status: 'loading' | 'ready' | 'error';
  officialAccounts: OauthQrResourceAccount[];
  miniPrograms: OauthQrResourceAccount[];
  error?: string;
};

/**
 * One configurable area of the authentication settings surface.
 *
 * `login` covers the runtime login/registration/recovery switches and the
 * verification policy that is coupled to them; `accountBinding` is an embedded
 * IAM policy that saves itself, so it carries no auth-settings payload.
 */
export type AuthSettingsTabId =
  | 'login'
  | 'accountTypes'
  | 'qrLogin'
  | 'oauthLogin'
  | 'invite'
  | 'accountBinding';

/** Tabs whose values are persisted by the auth-settings PATCH command. */
export type AuthSettingsFormSection =
  | 'login'
  | 'accountTypes'
  | 'qrLogin'
  | 'oauthLogin'
  | 'invite';

export const AUTH_SETTINGS_FORM_SECTIONS: readonly AuthSettingsFormSection[] = [
  'login',
  'accountTypes',
  'qrLogin',
  'oauthLogin',
  'invite',
];

export type AuthSettingsTabDefinition = {
  id: AuthSettingsTabId;
  /** Consumed with the settings label namespace, e.g. `admin.authSettings.tabs.login`. */
  labelKey: string;
};

/**
 * Applies an edit owned by one tab.
 *
 * `extraTabs` lists other tabs whose values the edit also rewrites, so their
 * save buttons and dirty badges stay truthful even when the coupling crosses
 * tab boundaries (the QR-only left rail is the only current case).
 */
export type AuthSettingsFormUpdate = (
  tab: AuthSettingsTabId,
  updater: (current: AuthSettingsForm) => AuthSettingsForm,
  extraTabs?: readonly AuthSettingsTabId[],
) => void;

/** Platform default login-credential lifetime, shared with the backend policy. */
export const DEFAULT_SESSION_TTL_DAYS = 30;
export const MIN_SESSION_TTL_DAYS = 1;
export const MAX_SESSION_TTL_DAYS = 30;

/** Default mini-program landing page used until the operator picks another. */
export const DEFAULT_MINI_PROGRAM_PATH = 'pages/login/index';

/** Where the operator maintains the OAuth accounts a QR channel associates. */
export const OAUTH_OFFICIAL_ACCOUNTS_PATH = '/admin/iam/oauth/official-accounts';
export const OAUTH_MINI_PROGRAMS_PATH = '/admin/iam/oauth/mini-programs';

export const LOGIN_METHOD_OPTIONS: Array<{ labelKey: string, value: LoginMethod }> = [
  { labelKey: 'admin.authSettings.options.login.password', value: 'password' },
  { labelKey: 'admin.authSettings.options.login.emailCode', value: 'emailCode' },
  { labelKey: 'admin.authSettings.options.login.phoneCode', value: 'phoneCode' },
  { labelKey: 'admin.authSettings.options.login.sessionBridge', value: 'sessionBridge' },
];

export const REGISTER_METHOD_OPTIONS: Array<{ labelKey: string, value: RegisterMethod }> = [
  { labelKey: 'admin.authSettings.options.contact.username', value: 'username' },
  { labelKey: 'admin.authSettings.options.contact.email', value: 'email' },
  { labelKey: 'admin.authSettings.options.contact.phone', value: 'phone' },
];

export const RECOVERY_METHOD_OPTIONS: Array<{ labelKey: string, value: RecoveryMethod }> = [
  { labelKey: 'admin.authSettings.options.contact.email', value: 'email' },
  { labelKey: 'admin.authSettings.options.contact.phone', value: 'phone' },
];

export const OAUTH_PROVIDER_OPTIONS = ['wechat', 'alipay', 'douyin', 'google', 'github'] as const;
export const QR_LOGIN_TYPE_OPTIONS: Array<{ descriptionKey: string, labelKey: string, value: QrLoginType }> = [
  {
    descriptionKey: 'admin.authSettings.descriptions.qrLoginType.web',
    labelKey: 'admin.authSettings.options.qrLoginType.web',
    value: 'web',
  },
  {
    descriptionKey: 'admin.authSettings.descriptions.qrLoginType.official',
    labelKey: 'admin.authSettings.options.qrLoginType.official',
    value: 'official',
  },
  {
    descriptionKey: 'admin.authSettings.descriptions.qrLoginType.mini',
    labelKey: 'admin.authSettings.options.qrLoginType.mini',
    value: 'mini',
  },
];
export const WECHAT_ENV_OPTIONS: Array<{ labelKey: string, value: WechatEnv }> = [
  { labelKey: 'admin.authSettings.options.wechatEnv.release', value: 'release' },
  { labelKey: 'admin.authSettings.options.wechatEnv.trial', value: 'trial' },
  { labelKey: 'admin.authSettings.options.wechatEnv.develop', value: 'develop' },
];

export const DEFAULT_AUTH_SETTINGS_FORM: AuthSettingsForm = {
  // Defaults follow the platform policy: both login channels are open and both
  // account types may self-register, so a deployment that never saved its own
  // policy still offers personal and enterprise registration on the sign-in
  // page. An operator can close either registration channel explicitly.
  accountScopePolicy: {
    personalLoginEnabled: true,
    enterpriseLoginEnabled: true,
    personalRegistrationEnabled: true,
    enterpriseRegistrationEnabled: true,
  },
  leftRailMode: 'highlights-only',
  loginMethods: ['password'],
  oauthLoginEnabled: false,
  oauthProviders: [],
  oauthRegion: 'mainland',
  qrLoginEnabled: true,
  qrLoginType: 'web',
  sessionTtlDays: DEFAULT_SESSION_TTL_DAYS,
  sessionTtlDaysMax: DEFAULT_SESSION_TTL_DAYS,
  recoveryMethods: ['email', 'phone'],
  registerMethods: ['username', 'email', 'phone'],
  verificationPolicy: {
    emailCodeLoginEnabled: false,
    emailRegistrationVerificationRequired: false,
    phoneCodeLoginEnabled: false,
    phoneRegistrationVerificationRequired: false,
  },
  inviteCodePolicy: {
    registerRequired: false,
    loginRequired: false,
  },
  wechat: {
    webLoginOrigin: '',
    officialAccount: null,
    miniProgram: null,
  },
};

export const EMPTY_QR_ACCOUNT_CATALOG: QrAccountCatalogState = {
  status: 'loading',
  officialAccounts: [],
  miniPrograms: [],
};
