import assert from 'node:assert/strict';
import test, { afterEach, beforeEach } from 'node:test';

import {
  clearAppSdkSessionTokens,
  persistAppSdkSessionTokens,
  readAccountScopedItem,
  readAppSdkSessionTokens,
  resetAgentsAccountScopeForTests,
  writeAccountScopedItem,
} from '@sdkwork/agents-pc-core/session';
import {
  installPlaygroundAgentsSessionBridge,
  resetPlaygroundAgentsSessionBridgeForTests,
  resolvePlaygroundAgentsSessionScopeKey,
  syncPlaygroundAgentsSession,
} from './packages/sdkwork-cloudrouter-pc-playground/src/playgroundAgentsSessionBridge.ts';
import {
  clearStoredAppSessionToken as clearPortalSessionToken,
  storeAppSessionFromResult,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
let values = new Map<string, string>();

function installLocalStorage(): void {
  values = new Map<string, string>();
  const storage = {
    get length() {
      return values.size;
    },
    clear() {
      values.clear();
    },
    getItem(key: string) {
      return values.has(key) ? values.get(key)! : null;
    },
    key(index: number) {
      return [...values.keys()][index] ?? null;
    },
    removeItem(key: string) {
      values.delete(key);
    },
    setItem(key: string, value: string) {
      values.set(key, String(value));
    },
  } as Storage;
  const windowLike = {
    localStorage: storage,
    sessionStorage: storage,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => true,
  };
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    enumerable: true,
    value: storage,
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    enumerable: true,
    value: windowLike,
  });
}

function portalSession(options: {
  accessToken: string;
  authToken: string;
  tenantId: string;
  userId: string;
  organizationId?: string;
  loginScope?: 'TENANT' | 'ORGANIZATION';
  permissionScope?: string[];
  standardRoleCodes?: string[];
  dataScope?: string[];
}) {
  return {
    accessToken: options.accessToken,
    authToken: options.authToken,
    sessionId: `session-${options.userId}`,
    context: {
      appId: 'sdkwork-cloudrouter',
      tenantId: options.tenantId,
      userId: options.userId,
      sessionId: `session-${options.userId}`,
      ...(options.organizationId ? { organizationId: options.organizationId } : {}),
      ...(options.loginScope ? { loginScope: options.loginScope } : {}),
      ...(options.permissionScope ? { permissionScope: options.permissionScope } : {}),
      ...(options.standardRoleCodes ? { standardRoleCodes: options.standardRoleCodes } : {}),
      ...(options.dataScope ? { dataScope: options.dataScope } : {}),
    },
  };
}

beforeEach(() => {
  installLocalStorage();
  resetAgentsAccountScopeForTests();
  resetPlaygroundAgentsSessionBridgeForTests();
  clearPortalSessionToken();
  clearAppSdkSessionTokens();
  values.clear();
});

afterEach(() => {
  clearPortalSessionToken();
  clearAppSdkSessionTokens();
  resetAgentsAccountScopeForTests();
  resetPlaygroundAgentsSessionBridgeForTests();
  if (originalWindow) {
    Object.defineProperty(globalThis, 'window', originalWindow);
  } else {
    delete (globalThis as { window?: Window }).window;
  }
});

test('the bridge mirrors the portal session and scopes workbench storage to the account', () => {
  storeAppSessionFromResult(portalSession({
    accessToken: 'access-a',
    authToken: 'auth-a',
    tenantId: 'tenant-a',
    userId: 'user-1',
    permissionScope: ['ai.agents.use', 'ai.agents.read'],
  }));

  syncPlaygroundAgentsSession();

  const agentsSession = readAppSdkSessionTokens();
  assert.equal(agentsSession?.accessToken, 'access-a');
  assert.equal(agentsSession?.authToken, 'auth-a');
  assert.equal(agentsSession?.context?.tenantId, 'tenant-a');
  assert.equal(agentsSession?.context?.userId, 'user-1');
  assert.equal(agentsSession?.context?.appId, 'sdkwork-cloudrouter');
  assert.deepEqual(
    agentsSession?.context?.permissionScope,
    ['ai.agents.use', 'ai.agents.read'],
  );

  writeAccountScopedItem('creative_input_draft', 'draft-a');
  assert.equal(readAccountScopedItem('creative_input_draft'), 'draft-a');
  assert.equal(values.get('creative_input_draft::tenant-a:user-1'), 'draft-a');
  assert.equal(values.has('creative_input_draft::anonymous'), false);
});

test('sign-out clears the Agents session and account-scoped workbench data', () => {
  const unsubscribe = installPlaygroundAgentsSessionBridge();
  storeAppSessionFromResult(portalSession({
    accessToken: 'access-a',
    authToken: 'auth-a',
    tenantId: 'tenant-a',
    userId: 'user-1',
  }));
  writeAccountScopedItem('creative_session_title:conversation-1', 'Launch plan');
  writeAccountScopedItem('creative_input_draft', 'secret draft');
  writeAccountScopedItem('creative_record_prompts', '{"gen-1":{"prompt":"secret"}}');
  writeAccountScopedItem('sdkwork-agents-openai-settings', '{"temperature":0.7}');
  values.set('chat_input_draft::anonymous', 'anonymous draft');
  values.set('sdkwork_creative_model_catalog_remote_v4', '{"entries":{}}');
  values.set('sdkwork_creative_selected_models_v1', '{"image":"x"}');

  clearPortalSessionToken();

  assert.equal(readAppSdkSessionTokens(), null);
  assert.equal(readAccountScopedItem('creative_session_title:conversation-1'), null);
  assert.equal(readAccountScopedItem('creative_input_draft'), null);
  assert.equal(
    values.has('creative_session_title:conversation-1::tenant-a:user-1'),
    false,
  );
  assert.equal(
    [...values.keys()].some((key) => key.endsWith('::tenant-a:user-1')),
    false,
    'every account-scoped key of the signed-out account is removed',
  );
  assert.equal(
    values.has('chat_input_draft::anonymous'),
    false,
  );
  assert.equal(values.has('sdkwork_creative_model_catalog_remote_v4'), false);
  assert.equal(values.has('sdkwork_creative_selected_models_v1'), false);
  unsubscribe();
});

test('switching directly to another account clears the previous account workbench data', () => {
  storeAppSessionFromResult(portalSession({
    accessToken: 'access-a',
    authToken: 'auth-a',
    tenantId: 'tenant-a',
    userId: 'user-1',
  }));
  syncPlaygroundAgentsSession();
  writeAccountScopedItem('creative_record_prompts', '{"gen-1":{"prompt":"account a secret"}}');
  writeAccountScopedItem('creative_input_draft', 'account a draft');

  storeAppSessionFromResult(portalSession({
    accessToken: 'access-b',
    authToken: 'auth-b',
    tenantId: 'tenant-b',
    userId: 'user-2',
  }));
  syncPlaygroundAgentsSession();

  assert.equal(readAppSdkSessionTokens()?.context?.tenantId, 'tenant-b');
  assert.equal(readAppSdkSessionTokens()?.context?.userId, 'user-2');
  assert.equal(
    [...values.keys()].some((key) => key.endsWith('::tenant-a:user-1')),
    false,
    'the previous account scoped keys are removed on a direct account switch',
  );
  assert.equal(readAccountScopedItem('creative_input_draft'), null);
});

test('a stale persisted Agents session is swept when the scope marker is missing', () => {
  persistAppSdkSessionTokens({
    accessToken: 'access-old',
    authToken: 'auth-old',
    context: {
      appId: 'sdkwork-cloudrouter',
      tenantId: 'tenant-old',
      userId: 'user-old',
      environment: 'dev',
      deploymentMode: 'private',
      authLevel: 'password',
      dataScope: [],
      permissionScope: [],
    },
  });
  writeAccountScopedItem('creative_record_prompts', '{"gen-old":{"prompt":"old secret"}}');
  writeAccountScopedItem('sdkwork-agents-openai-settings', '{"temperature":0.9}');
  values.delete('sdkwork.cloudRouter.playgroundAgentsOrgScope');

  storeAppSessionFromResult(portalSession({
    accessToken: 'access-new',
    authToken: 'auth-new',
    tenantId: 'tenant-new',
    userId: 'user-new',
  }));
  syncPlaygroundAgentsSession();

  assert.equal(
    [...values.keys()].some((key) => key.endsWith('::tenant-old:user-old')),
    false,
    'the stale persisted account keys are removed when no marker remembered the scope',
  );
  assert.equal(readAppSdkSessionTokens()?.context?.tenantId, 'tenant-new');
  assert.equal(readAccountScopedItem('creative_input_draft'), null);
});

test('tenant-global and organization scopes switch cleanly and keep the server-projected scope', () => {
  storeAppSessionFromResult(portalSession({
    accessToken: 'access-tenant',
    authToken: 'auth-tenant',
    tenantId: 'tenant-a',
    userId: 'user-1',
    organizationId: '0',
    loginScope: 'TENANT',
    permissionScope: ['ai.agents.use'],
    standardRoleCodes: ['member'],
    dataScope: ['tenant'],
  }));
  syncPlaygroundAgentsSession();
  assert.equal(readAppSdkSessionTokens()?.context?.organizationId, '0');
  assert.equal(readAppSdkSessionTokens()?.context?.loginScope, 'TENANT');
  assert.deepEqual(readAppSdkSessionTokens()?.context?.standardRoleCodes, ['member']);
  assert.deepEqual(readAppSdkSessionTokens()?.context?.dataScope, ['tenant']);
  const tenantScopeKey = resolvePlaygroundAgentsSessionScopeKey();
  writeAccountScopedItem('creative_input_draft', 'tenant-global draft');

  storeAppSessionFromResult(portalSession({
    accessToken: 'access-org',
    authToken: 'auth-org',
    tenantId: 'tenant-a',
    userId: 'user-1',
    organizationId: 'org-2',
    loginScope: 'ORGANIZATION',
    permissionScope: ['ai.agents.use'],
    standardRoleCodes: ['member'],
    dataScope: ['organization'],
  }));
  syncPlaygroundAgentsSession();
  assert.equal(readAppSdkSessionTokens()?.context?.organizationId, 'org-2');
  assert.equal(readAppSdkSessionTokens()?.context?.loginScope, 'ORGANIZATION');
  assert.deepEqual(readAppSdkSessionTokens()?.context?.standardRoleCodes, ['member']);
  assert.equal(readAccountScopedItem('creative_input_draft'), null);
  assert.notEqual(resolvePlaygroundAgentsSessionScopeKey(), tenantScopeKey);

  writeAccountScopedItem('creative_input_draft', 'organization draft');
  storeAppSessionFromResult(portalSession({
    accessToken: 'access-tenant-2',
    authToken: 'auth-tenant-2',
    tenantId: 'tenant-a',
    userId: 'user-1',
    organizationId: '0',
    loginScope: 'TENANT',
    dataScope: ['tenant'],
  }));
  syncPlaygroundAgentsSession();
  assert.equal(readAppSdkSessionTokens()?.context?.organizationId, '0');
  assert.equal(readAppSdkSessionTokens()?.context?.loginScope, 'TENANT');
  assert.equal(readAccountScopedItem('creative_input_draft'), null);
});

test('a token refresh inside one scope keeps the same workbench mount key', () => {
  storeAppSessionFromResult(portalSession({
    accessToken: 'access-org-1',
    authToken: 'auth-org-1',
    tenantId: 'tenant-a',
    userId: 'user-1',
    organizationId: 'org-1',
    loginScope: 'ORGANIZATION',
    permissionScope: ['ai.agents.use'],
    standardRoleCodes: ['member'],
    dataScope: ['organization'],
  }));
  syncPlaygroundAgentsSession();
  const firstKey = resolvePlaygroundAgentsSessionScopeKey();

  storeAppSessionFromResult(portalSession({
    accessToken: 'access-org-1-refreshed',
    authToken: 'auth-org-1-refreshed',
    tenantId: 'tenant-a',
    userId: 'user-1',
    organizationId: 'org-1',
    loginScope: 'ORGANIZATION',
    permissionScope: ['ai.agents.use'],
    standardRoleCodes: ['member'],
    dataScope: ['organization'],
  }));
  syncPlaygroundAgentsSession();
  assert.equal(resolvePlaygroundAgentsSessionScopeKey(), firstKey);
});

test('a missing scope marker still clears the same account previous organization data', () => {
  storeAppSessionFromResult(portalSession({
    accessToken: 'access-org-1',
    authToken: 'auth-org-1',
    tenantId: 'tenant-a',
    userId: 'user-1',
    organizationId: 'org-1',
    loginScope: 'ORGANIZATION',
  }));
  syncPlaygroundAgentsSession();
  writeAccountScopedItem('creative_input_draft', 'org-1 draft');
  writeAccountScopedItem('creative_record_prompts', '{"gen-1":{"prompt":"org-1 secret"}}');
  values.set('creative_input_draft::anonymous', 'pre-sign-in draft');
  values.delete('sdkwork.cloudRouter.playgroundAgentsOrgScope');

  storeAppSessionFromResult(portalSession({
    accessToken: 'access-org-2',
    authToken: 'auth-org-2',
    tenantId: 'tenant-a',
    userId: 'user-1',
    organizationId: 'org-2',
    loginScope: 'ORGANIZATION',
  }));
  syncPlaygroundAgentsSession();

  assert.equal(readAppSdkSessionTokens()?.context?.organizationId, 'org-2');
  assert.equal(readAccountScopedItem('creative_input_draft'), null);
  assert.equal(readAccountScopedItem('creative_record_prompts'), null);
  assert.equal(
    values.get('creative_input_draft::anonymous'),
    'pre-sign-in draft',
    'a lost account marker must not discard the anonymous pre-sign-in bucket',
  );
});

test('switching organization clears the previous organization workbench data for the same account', () => {
  storeAppSessionFromResult(portalSession({
    accessToken: 'access-org-1',
    authToken: 'auth-org-1',
    tenantId: 'tenant-a',
    userId: 'user-1',
    organizationId: 'org-1',
  }));
  syncPlaygroundAgentsSession();
  writeAccountScopedItem('creative_input_draft', 'org-1 draft');
  writeAccountScopedItem('creative_record_prompts', '{"gen-1":{"prompt":"org-1 secret"}}');
  writeAccountScopedItem('sdkwork-agents-openai-settings', '{"temperature":0.7}');
  writeAccountScopedItem('creative_agent_llm_model', 'gemini-3.6-flash');
  values.set('sdkwork_creative_model_catalog_remote_v4', '{"entries":{}}');
  assert.equal(readAccountScopedItem('creative_input_draft'), 'org-1 draft');

  storeAppSessionFromResult(portalSession({
    accessToken: 'access-org-2',
    authToken: 'auth-org-2',
    tenantId: 'tenant-a',
    userId: 'user-1',
    organizationId: 'org-2',
  }));
  syncPlaygroundAgentsSession();

  assert.equal(readAppSdkSessionTokens()?.context?.organizationId, 'org-2');
  assert.equal(
    readAccountScopedItem('creative_input_draft'),
    null,
    'the previous organization draft must not leak into the new organization scope',
  );
  assert.equal(readAccountScopedItem('creative_record_prompts'), null);
  assert.equal(readAccountScopedItem('sdkwork-agents-openai-settings'), null);
  assert.equal(readAccountScopedItem('creative_agent_llm_model'), null);
  assert.equal(values.has('sdkwork_creative_model_catalog_remote_v4'), false);
  writeAccountScopedItem('creative_input_draft', 'org-2 draft');
  assert.equal(readAccountScopedItem('creative_input_draft'), 'org-2 draft');
});
