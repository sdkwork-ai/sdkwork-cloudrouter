import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

/**
 * Cross-boundary contract: the auth runtime configuration that drives every
 * registration, login and password-recovery option the operator sets in
 * `/admin/site/auth`.
 *
 * The three sides must agree, and a mismatch is invisible at runtime because
 * the auth surface silently falls back to permissive defaults:
 *
 *   1. route declaration  — how the gateway classifies `GET /app/v3/api/iam/auth/runtime`
 *   2. generated SDK      — whether the client sends credentials for it
 *   3. Cloud Router page  — which fields it reads out of the response
 */

const repoRoot = path.resolve(import.meta.dirname, '../../../../..');

function read(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

const ROUTE_MANIFEST = 'crates/sdkwork-routes-cloudrouter-app-api/src/http_route_manifest.rs';
const APP_SDK_IAM = 'sdks/cloudrouter-app-sdk/cloudrouter-app-sdk-typescript/generated/server-openapi/src/api/iam.ts';
const RUNTIME_RESPONSE = 'sdks/cloudrouter-app-sdk/cloudrouter-app-sdk-rust/generated/server-openapi/src/models/app_auth_runtime_settings_response.rs';
const AUTH_CONFIG = 'apps/sdkwork-cloudrouter-pc/src/auth/cloudRouterAuthConfig.ts';

test('auth runtime route is declared public in the app-api route manifest', () => {
  const source = read(ROUTE_MANIFEST);
  const declaration = source.slice(0, source.indexOf('"/app/v3/api/iam/auth/runtime"'));
  assert.ok(declaration.length > 0, 'auth.runtime route must be declared in the manifest');

  const nearestDeclaration = declaration.lastIndexOf('HttpRoute::');
  const constructor = declaration.slice(nearestDeclaration, nearestDeclaration + 40).trim();
  assert.match(
    constructor,
    /^HttpRoute::public\(/u,
    'auth.runtime supplies the login/registration options a signed-out visitor needs, '
      + `so it must stay HttpRoute::public; found: ${constructor}`,
  );
});

/**
 * Regression anchor for the configuration deadlock found in production:
 * the generated client sends NO credentials (`skipAuth: true`) because the route
 * is public, so a gateway that still demands authentication answers 401 and the
 * whole auth page silently renders platform defaults instead of the operator's
 * settings.
 */
test('generated app SDK requests auth runtime without credentials', () => {
  const source = read(APP_SDK_IAM);
  const runtimeCall = source
    .split('\n')
    .find((line) => line.includes('/iam/auth/runtime'));
  assert.ok(runtimeCall, 'the generated app SDK must expose the auth runtime request');
  assert.match(
    runtimeCall,
    /skipAuth:\s*true/u,
    'an anonymous route must never send Access-Token; the gateway rejects that combination '
      + 'with 40001 "anonymous routes must not receive credential header access-token"',
  );
});

test('runtime response carries every configurable auth option', () => {
  const source = read(RUNTIME_RESPONSE);
  const requiredFields = [
    'invite_code_policy',
    'left_rail_mode',
    'login_methods',
    'oauth_login_enabled',
    'oauth_providers',
    'oauth_region',
    'qr_login_enabled',
    'qr_login_type',
    'recovery_methods',
    'register_methods',
    'verification_policy',
  ];
  for (const field of requiredFields) {
    assert.match(
      source,
      new RegExp(`pub ${field}:`, 'u'),
      `auth runtime response must expose "${field}" so the admin setting reaches the auth surface`,
    );
  }
});

test('the auth surface reads the runtime fields the response provides', () => {
  const source = read(AUTH_CONFIG);
  const consumed = [
    ['leftRailMode', 'leftRailMode'],
    ['loginMethods', 'loginMethods'],
    ['registerMethods', 'registerMethods'],
    ['recoveryMethods', 'recoveryMethods'],
    ['oauthLoginEnabled', 'oauthLoginEnabled'],
    ['oauthProviders', 'oauthProviders'],
    ['oauthRegion', 'oauthRegion'],
    ['qrLoginEnabled', 'qrLoginEnabled'],
    ['qrLoginType', 'qrLoginType'],
    ['verificationPolicy', 'verificationPolicy'],
  ];
  for (const [wireField, reader] of consumed) {
    // The reader call may be formatted inline or spread over several lines, and
    // the nested policy object is parsed by a dedicated `readVerificationPolicy`
    // helper rather than through a generic field reader, so accept both shapes.
    const readThroughHelper = new RegExp(
      `read(?:Required|Optional)[A-Za-z]*\\([\\s\\S]{0,160}?["']${wireField}["']`,
      'u',
    );
    const readDirectly = new RegExp(`record\\.${wireField}\\b`, 'u');
    assert.ok(
      readThroughHelper.test(source) || readDirectly.test(source),
      `the auth surface must read the "${wireField}" field the runtime response provides (reader: ${reader})`,
    );
  }
});

/**
 * A configuration that cannot be loaded must not widen access. Falling back to
 * "username + email + phone registration, no verification" silently re-enables
 * flows the operator may have switched off.
 */
test('configuration failure falls back to a closed, not an open, auth surface', () => {
  const source = read(AUTH_CONFIG);
  const defaults = source.slice(
    source.indexOf('DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG'),
    source.indexOf('};', source.indexOf('DEFAULT_CLOUD_ROUTER_AUTH_RUNTIME_CONFIG')),
  );
  assert.ok(defaults.length > 0, 'a runtime default must be declared');

  assert.match(
    defaults,
    /registerMethods:\s*\[\s*\]/u,
    'an unreadable configuration must not advertise registration channels; '
      + 'render none rather than all three',
  );
  assert.match(
    defaults,
    /loginMethods:\s*\[/u,
    'password login must remain available so the operator can recover access',
  );
});
