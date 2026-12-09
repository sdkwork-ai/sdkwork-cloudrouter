import type { AdminAuthInviteCodePolicy } from './admin-auth-invite-code-policy';
import type { JsonValue } from './json-value';

/** AdminAuthSettingsResponse contract. */
export interface AdminAuthSettingsResponse {
  /** accountScopePolicy field on AdminAuthSettingsResponse. */
  accountScopePolicy: { enterpriseLoginEnabled: boolean; enterpriseRegistrationEnabled: boolean; personalLoginEnabled: boolean; personalRegistrationEnabled: boolean; };
  /** inviteCodePolicy field on AdminAuthSettingsResponse. */
  inviteCodePolicy: AdminAuthInviteCodePolicy;
  /** leftRailMode field on AdminAuthSettingsResponse. */
  leftRailMode: 'auto' | 'highlights-only' | 'qr-only';
  /** loginMethods field on AdminAuthSettingsResponse. */
  loginMethods: ('password' | 'emailCode' | 'phoneCode' | 'sessionBridge')[];
  /** oauthLoginEnabled field on AdminAuthSettingsResponse. */
  oauthLoginEnabled: boolean;
  /** oauthProviders field on AdminAuthSettingsResponse. */
  oauthProviders: string[];
  /** oauthRegion field on AdminAuthSettingsResponse. */
  oauthRegion: 'mainland' | 'overseas';
  /** qrLoginEnabled field on AdminAuthSettingsResponse. */
  qrLoginEnabled: boolean;
  /** qrLoginType field on AdminAuthSettingsResponse. */
  qrLoginType: 'web' | 'official' | 'mini';
  /** recoveryMethods field on AdminAuthSettingsResponse. */
  recoveryMethods: ('email' | 'phone')[];
  /** registerMethods field on AdminAuthSettingsResponse. */
  registerMethods: ('username' | 'email' | 'phone')[];
  /** sessionTtlDays field on AdminAuthSettingsResponse. */
  sessionTtlDays: number;
  /** sessionTtlDaysMax field on AdminAuthSettingsResponse. */
  sessionTtlDaysMax: number;
  /** verificationPolicy field on AdminAuthSettingsResponse. */
  verificationPolicy: Record<string, JsonValue>;
  /** wechat field on AdminAuthSettingsResponse. */
  wechat: Record<string, JsonValue>;
}
