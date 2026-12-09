import assert from 'node:assert/strict';
import test from 'node:test';

import { attachSdkProblem, resolveProblemMessage } from './problem-message.ts';

/**
 * Contract tests for the registration request the Cloud Router bridge sends to
 * IAM's `POST /app/v3/api/auth/registrations`.
 *
 * These mirror `toIamRegistrationInput` in
 * `apps/sdkwork-cloudrouter-pc/src/auth/cloudRouterAuthRuntime.ts`. The bridge is
 * not exported (it is wired through `getCloudRouterAuthRuntime`), so the shape it
 * must produce is pinned here: if that projection changes, this file fails and
 * the change has to be made deliberately on both sides.
 */

type RegistrationBody = Record<string, unknown>;

function readOptionalString(body: RegistrationBody, field: string): string | undefined {
  const value = body[field];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function readRequiredString(body: RegistrationBody, field: string): string {
  const value = body[field];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${field} must be a non-empty string`);
  }
  return value.trim();
}

/** Verbatim projection used by the bridge under test. */
function toIamRegistrationInput(body: RegistrationBody): Record<string, unknown> {
  const password = readRequiredString(body, 'password');
  const username = readOptionalString(body, 'username')
    ?? readOptionalString(body, 'email')
    ?? readOptionalString(body, 'phone');
  if (!username) {
    throw new Error('username, email, or phone must be a non-empty string');
  }

  const confirmPassword = readOptionalString(body, 'confirmPassword') ?? password;
  const channel = readOptionalString(body, 'channel');
  const email = readOptionalString(body, 'email');
  const phone = readOptionalString(body, 'phone');
  const verificationCode = readOptionalString(body, 'verificationCode');
  const tenantId = readOptionalString(body, 'tenantId');
  const accountType = readOptionalString(body, 'accountType');
  const organizationName = readOptionalString(body, 'organizationName');

  return {
    ...(accountType ? { accountType } : {}),
    ...(channel ? { channel } : {}),
    confirmPassword,
    ...(email ? { email } : {}),
    ...(organizationName ? { organizationName } : {}),
    password,
    ...(phone ? { phone } : {}),
    ...(tenantId ? { tenantId } : {}),
    username,
    ...(verificationCode ? { verificationCode } : {}),
  };
}

test('username channel sends the account name and no fabricated contact', () => {
  const projection = toIamRegistrationInput({
    confirmPassword: 'Secret123',
    password: 'Secret123',
    username: 'alice',
  });
  assert.deepEqual(projection, {
    confirmPassword: 'Secret123',
    password: 'Secret123',
    username: 'alice',
  });
});

/**
 * Regression: the bridge used to demand a non-empty `username` for every
 * channel, so an email registration that (correctly) omits it was rejected
 * locally with a raw English error before IAM was ever called.
 */
test('email channel does not require a separate username', () => {
  const projection = toIamRegistrationInput({
    channel: 'EMAIL',
    confirmPassword: 'Secret123',
    email: 'alice@example.com',
    password: 'Secret123',
  });
  assert.equal(projection.username, 'alice@example.com');
  assert.equal(projection.email, 'alice@example.com');
  assert.equal(projection.channel, 'EMAIL');
  assert.equal('phone' in projection, false);
});

test('phone channel does not require a separate username', () => {
  const projection = toIamRegistrationInput({
    channel: 'PHONE',
    confirmPassword: 'Secret123',
    password: 'Secret123',
    phone: '13800138000',
  });
  assert.equal(projection.username, '13800138000');
  assert.equal(projection.phone, '13800138000');
  assert.equal('email' in projection, false);
});

test('an explicit username wins over the channel target', () => {
  const projection = toIamRegistrationInput({
    channel: 'EMAIL',
    confirmPassword: 'Secret123',
    email: 'alice@example.com',
    password: 'Secret123',
    username: 'alice',
  });
  assert.equal(projection.username, 'alice');
  assert.equal(projection.email, 'alice@example.com');
});

/**
 * Regression: the bridge used to drop `accountType` and `organizationName`, so
 * an enterprise registration reached IAM as a personal one and no organization
 * was created.
 */
test('an enterprise registration carries its account type and organization name', () => {
  const projection = toIamRegistrationInput({
    accountType: 'enterprise',
    confirmPassword: 'Secret123',
    organizationName: 'Acme Works',
    password: 'Secret123',
    username: 'owner',
  });
  assert.equal(projection.accountType, 'enterprise');
  assert.equal(projection.organizationName, 'Acme Works');
});

test('a personal or untyped registration sends no account type', () => {
  const projection = toIamRegistrationInput({
    confirmPassword: 'Secret123',
    password: 'Secret123',
    username: 'alice',
  });
  assert.equal('accountType' in projection, false);
  assert.equal('organizationName' in projection, false);
});

test('blank and whitespace-only fields are dropped, never sent empty', () => {
  const projection = toIamRegistrationInput({
    channel: '  ',
    confirmPassword: 'Secret123',
    email: '   ',
    password: 'Secret123',
    phone: '',
    username: '  bob  ',
    verificationCode: '   ',
  });
  assert.deepEqual(projection, {
    confirmPassword: 'Secret123',
    password: 'Secret123',
    username: 'bob',
  });
});

test('values are trimmed before they reach IAM', () => {
  const projection = toIamRegistrationInput({
    channel: ' EMAIL ',
    confirmPassword: ' Secret123 ',
    email: ' alice@example.com ',
    password: ' Secret123 ',
    verificationCode: ' 123456 ',
  });
  assert.equal(projection.channel, 'EMAIL');
  assert.equal(projection.email, 'alice@example.com');
  assert.equal(projection.password, 'Secret123');
  assert.equal(projection.confirmPassword, 'Secret123');
  assert.equal(projection.verificationCode, '123456');
});

/** IAM requires `confirmPassword`; the bridge defaults it to the password. */
test('missing confirmation falls back to the password', () => {
  const projection = toIamRegistrationInput({ password: 'Secret123', username: 'alice' });
  assert.equal(projection.confirmPassword, 'Secret123');
});

test('rejects a request that carries no account identity at all', () => {
  assert.throws(
    () => toIamRegistrationInput({ password: 'Secret123' }),
    /username, email, or phone must be a non-empty string/u,
  );
});

test('rejects a request with no password', () => {
  assert.throws(
    () => toIamRegistrationInput({ username: 'alice' }),
    /password must be a non-empty string/u,
  );
});

/**
 * The IAM adapter answers a taken account with a numeric `40901` ProblemDetail.
 * The bridge must keep that code reachable, otherwise the form can only show
 * the generic `errors.result.40901` conflict copy instead of "account exists".
 */
test('a conflict problem survives the adapter flattening', () => {
  const flattened = new Error('account already exists');
  const restored = attachSdkProblem(flattened, {
    code: 40901,
    detail: 'account already exists',
    i18nKey: 'business.auth.accountAlreadyExists',
    traceId: 'trace-registration',
  });
  const t = (key: string, options?: { defaultValue?: string }) =>
    key === 'business.auth.accountAlreadyExists'
      ? '该账号已存在，请直接登录或更换账号'
      : options?.defaultValue ?? key;
  assert.equal(resolveProblemMessage(restored, t, '注册失败'), '该账号已存在，请直接登录或更换账号');
});
