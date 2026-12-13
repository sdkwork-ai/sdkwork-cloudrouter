import type {
  AdminAuthSettingsUpdateRequest,
  AdminAuthVerificationPolicy,
  AdminAuthWechatSettings,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  AUTH_SETTINGS_FORM_SECTIONS,
  DEFAULT_AUTH_SETTINGS_FORM,
  DEFAULT_MINI_PROGRAM_PATH,
  DEFAULT_SESSION_TTL_DAYS,
  LOGIN_METHOD_OPTIONS,
  MAX_SESSION_TTL_DAYS,
  MIN_SESSION_TTL_DAYS,
  RECOVERY_METHOD_OPTIONS,
  REGISTER_METHOD_OPTIONS,
  type AccountScopePolicyForm,
  type AuthSettingsForm,
  type AuthSettingsFormSection,
  type InviteCodePolicyForm,
  type LeftRailMode,
  type LoginMethod,
  type OAuthRegion,
  type QrLoginType,
  type RecoveryMethod,
  type RegisterMethod,
  type WechatEnv,
  type WechatSettingsForm,
} from './authSettingsModel';

/** A local pre-save guard rendered through the page's translation binder. */
export type AuthSettingsSectionIssue = {
  key: string;
  options?: Record<string, string | number>;
};

/**
 * Reads the stored settings snapshot into the editable form model.
 *
 * Every field is normalized through the same readers the request builder uses,
 * so a response the backend accepts always round-trips into a valid form.
 */
export function toAuthSettingsForm(record: Record<string, unknown>): AuthSettingsForm {
  return {
    accountScopePolicy: readAccountScopePolicy(record.accountScopePolicy),
    leftRailMode: readLeftRailMode(record.leftRailMode),
    loginMethods: loginMethods(record.loginMethods),
    oauthLoginEnabled: readBooleanSetting(record.oauthLoginEnabled, DEFAULT_AUTH_SETTINGS_FORM.oauthLoginEnabled, 'oauthLoginEnabled'),
    oauthProviders: normalizeOAuthProviders(Array.isArray(record.oauthProviders) ? record.oauthProviders : DEFAULT_AUTH_SETTINGS_FORM.oauthProviders),
    oauthRegion: readOAuthRegion(record.oauthRegion),
    qrLoginEnabled: readBooleanSetting(record.qrLoginEnabled, DEFAULT_AUTH_SETTINGS_FORM.qrLoginEnabled, 'qrLoginEnabled'),
    qrLoginType: readQrLoginType(record.qrLoginType),
    sessionTtlDays: readSessionTtlDays(record.sessionTtlDays),
    sessionTtlDaysMax: readSessionTtlDaysMax(record.sessionTtlDaysMax),
    recoveryMethods: recoveryMethods(record.recoveryMethods),
    registerMethods: registerMethods(record.registerMethods),
    verificationPolicy: readVerificationPolicy(record.verificationPolicy),
    inviteCodePolicy: readInviteCodePolicy(record.inviteCodePolicy),
    wechat: readWechatSettings(record.wechat),
  };
}

/** Full settings payload: every section the page owns. */
export function toAuthSettingsRequest(form: AuthSettingsForm): AdminAuthSettingsUpdateRequest {
  return buildAuthSettingsUpdateRequest(form, AUTH_SETTINGS_FORM_SECTIONS);
}

/**
 * Tab-scoped payload.
 *
 * The backend endpoint is a PATCH that merges the supplied fields into the
 * stored snapshot, so a tab save only sends the areas that changed. That keeps
 * one tab's in-progress edits from failing a save that does not touch them.
 */
export function toAuthSettingsSectionRequest(
  form: AuthSettingsForm,
  sections: readonly AuthSettingsFormSection[],
): AdminAuthSettingsUpdateRequest {
  return buildAuthSettingsUpdateRequest(form, sections);
}

/**
 * Cheap pre-save guards translated next to the form.
 *
 * Only the sections being saved are checked: an unrelated invalid edit on
 * another tab must not block this tab's save, and the backend still validates
 * the merged snapshot as the final authority.
 */
export function findAuthSettingsSectionIssue(
  form: AuthSettingsForm,
  sections: readonly AuthSettingsFormSection[],
): AuthSettingsSectionIssue | null {
  if (
    sections.includes('login')
    && !isSessionTtlDaysWithin(form.sessionTtlDays, form.sessionTtlDaysMax)
  ) {
    return {
      key: 'admin.authSettings.errors.sessionTtlRange',
      options: { max: form.sessionTtlDaysMax },
    };
  }
  if (
    sections.includes('accountTypes')
    && !form.accountScopePolicy.personalLoginEnabled
    && !form.accountScopePolicy.enterpriseLoginEnabled
  ) {
    return { key: 'admin.authSettings.errors.accountTypesLoginRequired' };
  }
  if (sections.includes('qrLogin')) {
    const key = qrChannelIssueKey(form);
    if (key) {
      return { key };
    }
  }
  return null;
}

function buildAuthSettingsUpdateRequest(
  form: AuthSettingsForm,
  sections: readonly AuthSettingsFormSection[],
): AdminAuthSettingsUpdateRequest {
  const requested = new Set(sections);
  const request: AdminAuthSettingsUpdateRequest = {};
  const qrLoginEnabled = form.leftRailMode === 'qr-only' ? true : form.qrLoginEnabled;
  const effectiveLeftRailMode = qrLoginEnabled
    ? form.leftRailMode
    : form.leftRailMode === 'qr-only' ? 'highlights-only' : form.leftRailMode;

  if (requested.has('login')) {
    request.leftRailMode = effectiveLeftRailMode;
    request.loginMethods = effectiveLoginMethods(form);
    request.sessionTtlDays = normalizeSessionTtlDays(form.sessionTtlDays, form.sessionTtlDaysMax);
    request.recoveryMethods = [...form.recoveryMethods];
    request.registerMethods = [...form.registerMethods];
    request.verificationPolicy = { ...form.verificationPolicy };
    // Picking the QR-only left rail implies the QR surface, so the login section
    // carries the flag that keeps the merged snapshot consistent.
    request.qrLoginEnabled = qrLoginEnabled;
  }

  if (requested.has('accountTypes')) {
    if (!form.accountScopePolicy.personalLoginEnabled && !form.accountScopePolicy.enterpriseLoginEnabled) {
      throw new Error('accountScopePolicy must enable at least one login channel');
    }
    request.accountScopePolicy = { ...form.accountScopePolicy };
  }

  if (requested.has('qrLogin')) {
    const qrLoginType = readQrLoginType(form.qrLoginType);
    const wechat = normalizeWechatSettings(form.wechat);
    validateQrLoginChannelAssociation(qrLoginEnabled, qrLoginType, wechat);
    request.leftRailMode = effectiveLeftRailMode;
    request.qrLoginEnabled = qrLoginEnabled;
    request.qrLoginType = qrLoginType;
    request.wechat = wechat;
  }

  if (requested.has('oauthLogin')) {
    request.oauthLoginEnabled = form.oauthLoginEnabled;
    request.oauthProviders = normalizeOAuthProviders(form.oauthProviders);
    request.oauthRegion = readRequiredOAuthRegion(form.oauthRegion);
  }

  if (requested.has('invite')) {
    request.inviteCodePolicy = { ...form.inviteCodePolicy };
  }

  return request;
}

function effectiveLoginMethods(form: AuthSettingsForm): LoginMethod[] {
  const selected = new Set(form.loginMethods);
  if (form.verificationPolicy.emailCodeLoginEnabled) {
    selected.add('emailCode');
  } else {
    selected.delete('emailCode');
  }
  if (form.verificationPolicy.phoneCodeLoginEnabled) {
    selected.add('phoneCode');
  } else {
    selected.delete('phoneCode');
  }
  if (selected.size === 0) {
    selected.add('password');
  }
  return LOGIN_METHOD_OPTIONS
    .map((option) => option.value)
    .filter((value) => selected.has(value));
}

export function formatOAuthProviders(values: readonly string[]): string {
  return normalizeOAuthProviders(values).join(', ');
}

export function parseOAuthProviderText(value: string): string[] {
  return normalizeOAuthProviders(value.split(/[\s,]+/u));
}

export function normalizeOAuthProviders(values: readonly unknown[]): string[] {
  if (values.length > 16) {
    throw new Error('oauthProviders must include at most 16 items');
  }
  const normalized: string[] = [];
  for (const item of values) {
    if (typeof item !== 'string') {
      throw new Error('oauthProviders items must be 64 characters or fewer and use letters, digits, underscore, or hyphen');
    }
    const value = item.trim();
    if (!value) {
      continue;
    }
    if (value.length > 64 || !/^[A-Za-z0-9_-]+$/.test(value)) {
      throw new Error('oauthProviders items must be 64 characters or fewer and use letters, digits, underscore, or hyphen');
    }
    if (!normalized.includes(value)) {
      normalized.push(value);
    }
  }
  return normalized;
}

function readSessionTtlDays(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  return isSessionTtlDays(parsed) ? parsed : DEFAULT_SESSION_TTL_DAYS;
}

function readSessionTtlDaysMax(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  return Number.isInteger(parsed) && parsed >= MIN_SESSION_TTL_DAYS && parsed <= MAX_SESSION_TTL_DAYS
    ? parsed
    : DEFAULT_SESSION_TTL_DAYS;
}

function isSessionTtlDays(value: number): boolean {
  return isSessionTtlDaysWithin(value, MAX_SESSION_TTL_DAYS);
}

function isSessionTtlDaysWithin(value: number, max: number): boolean {
  return Number.isInteger(value) && value >= MIN_SESSION_TTL_DAYS && value <= max;
}

function normalizeSessionTtlDays(value: number, max: number): number {
  if (!isSessionTtlDaysWithin(value, max)) {
    throw new Error(
      `sessionTtlDays must be between ${MIN_SESSION_TTL_DAYS} and ${max}`,
    );
  }
  return value;
}

function loginMethods(value: unknown): LoginMethod[] {
  return filteredOptions(value, LOGIN_METHOD_OPTIONS.map((option) => option.value), DEFAULT_AUTH_SETTINGS_FORM.loginMethods);
}

function registerMethods(value: unknown): RegisterMethod[] {
  return filteredOptions(
    value,
    REGISTER_METHOD_OPTIONS.map((option) => option.value),
    DEFAULT_AUTH_SETTINGS_FORM.registerMethods,
    true,
  );
}

function recoveryMethods(value: unknown): RecoveryMethod[] {
  return filteredOptions(
    value,
    RECOVERY_METHOD_OPTIONS.map((option) => option.value),
    DEFAULT_AUTH_SETTINGS_FORM.recoveryMethods,
    true,
  );
}

function filteredOptions<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T[],
  allowEmpty = false,
): T[] {
  if (!Array.isArray(value)) {
    return [...fallback];
  }
  const allowedSet = new Set<string>(allowed);
  const filtered = value.filter((item): item is T => typeof item === 'string' && allowedSet.has(item));
  return filtered.length > 0 || allowEmpty ? filtered : [...fallback];
}

function readWechatSettings(value: unknown): WechatSettingsForm {
  if (!isRecord(value)) {
    return { ...DEFAULT_AUTH_SETTINGS_FORM.wechat };
  }
  return {
    webLoginOrigin: readTrimmedString(value.webLoginOrigin),
    officialAccount: readOfficialAccount(value.officialAccount),
    miniProgram: readMiniProgram(value.miniProgram),
  };
}

function readOfficialAccount(value: unknown): AdminAuthWechatSettings['officialAccount'] {
  if (!isRecord(value)) {
    return null;
  }
  const accountId = readTrimmedString(value.accountId);
  if (!accountId) {
    return null;
  }
  const appId = readTrimmedString(value.appId);
  const displayName = readTrimmedString(value.displayName) || appId || accountId;
  const originalId = readTrimmedString(value.originalId);
  const scene = readTrimmedString(value.scene);
  return {
    accountId,
    displayName,
    appId,
    ...(originalId ? { originalId } : {}),
    ...(scene ? { scene } : {}),
  };
}

function readMiniProgram(value: unknown): AdminAuthWechatSettings['miniProgram'] {
  if (!isRecord(value)) {
    return null;
  }
  const accountId = readTrimmedString(value.accountId);
  if (!accountId) {
    return null;
  }
  const appId = readTrimmedString(value.appId);
  const displayName = readTrimmedString(value.displayName) || appId || accountId;
  return {
    accountId,
    displayName,
    appId,
    path: readTrimmedString(value.path) || DEFAULT_MINI_PROGRAM_PATH,
    env: readWechatEnv(value.env),
  };
}

/** Normalizes the form half into the persisted association payload. */
function normalizeWechatSettings(value: WechatSettingsForm): AdminAuthWechatSettings {
  const webLoginOrigin = value.webLoginOrigin.trim().replace(/\/+$/u, '');
  if (webLoginOrigin) {
    validateHttpOrigin('wechat.webLoginOrigin', webLoginOrigin);
  }
  const miniPath = value.miniProgram?.path.trim() || DEFAULT_MINI_PROGRAM_PATH;
  if (value.miniProgram) {
    validateMiniProgramPath(miniPath);
  }
  return {
    webLoginOrigin,
    officialAccount: value.officialAccount
      ? {
        accountId: value.officialAccount.accountId.trim(),
        displayName: value.officialAccount.displayName.trim(),
        appId: value.officialAccount.appId.trim(),
        ...(value.officialAccount.originalId?.trim()
          ? { originalId: value.officialAccount.originalId.trim() }
          : {}),
        ...(value.officialAccount.scene?.trim()
          ? { scene: value.officialAccount.scene.trim() }
          : {}),
      }
      : null,
    miniProgram: value.miniProgram
      ? {
        accountId: value.miniProgram.accountId.trim(),
        displayName: value.miniProgram.displayName.trim(),
        appId: value.miniProgram.appId.trim(),
        path: miniPath,
        env: value.miniProgram.env,
      }
      : null,
  };
}

function validateQrLoginChannelAssociation(
  qrLoginEnabled: boolean,
  qrLoginType: QrLoginType,
  wechat: AdminAuthWechatSettings,
): void {
  if (!qrLoginEnabled) {
    return;
  }
  if (qrLoginType === 'official' && !wechat.officialAccount) {
    throw new Error('wechat.officialAccount is required when official QR login is enabled');
  }
  if (qrLoginType === 'mini' && !wechat.miniProgram) {
    throw new Error('wechat.miniProgram is required when mini QR login is enabled');
  }
}

/**
 * Pre-save guard so a missing association is reported next to the form
 * instead of as a raw backend problem detail.
 *
 * Returns an i18n key; the caller translates it with its own binder.
 */
function qrChannelIssueKey(form: AuthSettingsForm): string | null {
  const qrLoginEnabled = form.leftRailMode === 'qr-only' ? true : form.qrLoginEnabled;
  if (!qrLoginEnabled) {
    return null;
  }
  if (form.qrLoginType === 'official' && !form.wechat.officialAccount) {
    return 'admin.authSettings.errors.qrOfficialAccountRequired';
  }
  if (form.qrLoginType === 'mini' && !form.wechat.miniProgram) {
    return 'admin.authSettings.errors.qrMiniProgramRequired';
  }
  const webLoginOrigin = form.wechat.webLoginOrigin.trim();
  if (form.qrLoginType === 'web' && webLoginOrigin && !isHttpOrigin(webLoginOrigin)) {
    return 'admin.authSettings.errors.qrWebLoginOriginInvalid';
  }
  return null;
}

/** Scheme + authority only: the login path and query are system-owned. */
function isHttpOrigin(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:')
      && !parsed.username
      && !parsed.password
      && parsed.pathname === '/'
      && !parsed.search
      && !parsed.hash;
  } catch {
    return false;
  }
}

function validateHttpOrigin(field: string, value: string): void {
  if (!isHttpOrigin(value)) {
    throw new Error(`${field} must be an http(s) origin without a path, query, or fragment`);
  }
}

function validateMiniProgramPath(value: string): void {
  if (!value || value.startsWith('/') || value.includes('?') || value.includes('#')) {
    throw new Error('mini program path must not start with slash or contain query or fragment');
  }
}

function readTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readLeftRailMode(value: unknown): LeftRailMode {
  if (value === 'auto' || value === 'highlights-only' || value === 'qr-only') {
    return value;
  }
  throw new Error('leftRailMode must be one of auto, highlights-only, qr-only');
}

function readQrLoginType(value: unknown): QrLoginType {
  if (value === 'web' || value === 'official' || value === 'mini') {
    return value;
  }
  if (value === 'sdkwork_app' || value === 'sdkwork-app') {
    return 'web';
  }
  if (value === 'wechat_official_account' || value === 'wechat-official-account' || value === 'wechat-official') {
    return 'official';
  }
  if (value === 'wechat_mini_program' || value === 'wechat-mini-program' || value === 'miniapp') {
    return 'mini';
  }
  throw new Error('qrLoginType must be one of web, official, mini');
}

function readWechatEnv(value: unknown): WechatEnv {
  if (value === 'release' || value === 'trial' || value === 'develop') {
    return value;
  }
  return 'release';
}

function readOAuthRegion(value: unknown): OAuthRegion {
  if (value === undefined || value === null || value === '') {
    return 'mainland';
  }
  return readRequiredOAuthRegion(value);
}

function readRequiredOAuthRegion(value: unknown): OAuthRegion {
  if (value === 'mainland' || value === 'overseas') {
    return value;
  }
  throw new Error('oauthRegion must be one of mainland, overseas');
}

function readBooleanSetting(value: unknown, fallback: boolean, key: string): boolean {
  if (value === undefined || value === null) {
    return fallback;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  throw new Error(`${key} must be a boolean`);
}

function readVerificationPolicy(value: unknown): AdminAuthVerificationPolicy {
  if (!isRecord(value)) {
    return { ...DEFAULT_AUTH_SETTINGS_FORM.verificationPolicy };
  }
  return {
    emailCodeLoginEnabled: readBooleanSetting(value.emailCodeLoginEnabled, false, 'verificationPolicy.emailCodeLoginEnabled'),
    emailRegistrationVerificationRequired: readBooleanSetting(
      value.emailRegistrationVerificationRequired,
      false,
      'verificationPolicy.emailRegistrationVerificationRequired',
    ),
    phoneCodeLoginEnabled: readBooleanSetting(value.phoneCodeLoginEnabled, false, 'verificationPolicy.phoneCodeLoginEnabled'),
    phoneRegistrationVerificationRequired: readBooleanSetting(
      value.phoneRegistrationVerificationRequired,
      false,
      'verificationPolicy.phoneRegistrationVerificationRequired',
    ),
  };
}

function readInviteCodePolicy(value: unknown): InviteCodePolicyForm {
  if (!isRecord(value)) {
    return { ...DEFAULT_AUTH_SETTINGS_FORM.inviteCodePolicy };
  }
  return {
    registerRequired: readBooleanSetting(value.registerRequired, false, 'inviteCodePolicy.registerRequired'),
    loginRequired: readBooleanSetting(value.loginRequired, false, 'inviteCodePolicy.loginRequired'),
  };
}

function readAccountScopePolicy(value: unknown): AccountScopePolicyForm {
  const fallback = DEFAULT_AUTH_SETTINGS_FORM.accountScopePolicy;
  if (!isRecord(value)) {
    return { ...fallback };
  }
  return {
    personalLoginEnabled: readBooleanSetting(
      value.personalLoginEnabled,
      fallback.personalLoginEnabled,
      'accountScopePolicy.personalLoginEnabled',
    ),
    enterpriseLoginEnabled: readBooleanSetting(
      value.enterpriseLoginEnabled,
      fallback.enterpriseLoginEnabled,
      'accountScopePolicy.enterpriseLoginEnabled',
    ),
    personalRegistrationEnabled: readBooleanSetting(
      value.personalRegistrationEnabled,
      fallback.personalRegistrationEnabled,
      'accountScopePolicy.personalRegistrationEnabled',
    ),
    enterpriseRegistrationEnabled: readBooleanSetting(
      value.enterpriseRegistrationEnabled,
      fallback.enterpriseRegistrationEnabled,
      'accountScopePolicy.enterpriseRegistrationEnabled',
    ),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
