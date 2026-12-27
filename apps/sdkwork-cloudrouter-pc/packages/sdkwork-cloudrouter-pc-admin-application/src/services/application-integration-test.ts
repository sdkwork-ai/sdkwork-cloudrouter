/**
 * One-click application integration tests.
 *
 * The test runs as the application, not as the signed-in operator: it first
 * exchanges the Deploy application's identity for a short-lived dual-token
 * credential through IAM `appAccessTokens.create`
 * (`APP_ACCESS_TOKEN_SPEC.md` §8), then uses that isolated pair to call the
 * owning services through their generated SDKs. The generated clients attach
 * `Authorization: Bearer <auth_token>` and `Access-Token: <access_token>`
 * themselves, so no raw HTTP or manual credential header is built here.
 *
 * Steps:
 * 1. `access-token`  — issue and validate the application dual-token pair.
 * 2. `validation`    — complete local validation of the linked application and
 *                      its official-account / mini-program bindings.
 * 3. `official-account` / `mini-program` — provider probes recorded by IAM
 *                      (`verifications.create` / `miniProgramLoginChecks.create`).
 * 4. `payment`       — registered payment application identity, confirmed
 *                      merchant bindings, environment/product checks and a
 *                      provider account connectivity test for every binding.
 *
 * Raw token values never enter the returned report; only safe issuance metadata
 * is surfaced to the UI.
 */

import { createIdempotencyParams } from "@sdkwork/cloudroutes-pc-commons/idempotency";
import {
  createCloudRouterDualTokenManager,
  createSdkworkAppbaseBackendSdkClient,
  createSdkworkPaymentBackendSdkClient,
} from "@sdkwork/cloudroutes-pc-commons/runtime";

import type { ApplicationAccessToken, ApplicationRecord } from "../types/application-catalog";
import type {
  ApplicationChannelLoginCheck,
  ApplicationChannelAccountBinding,
  ApplicationEnvironmentIntegration,
  ApplicationIntegrationTestInput,
  ApplicationIntegrationTestReport,
  ApplicationIntegrationTestStep,
  ApplicationIntegrationTestStepKey,
  ApplicationPaymentIntegrationTestInput,
  ChannelAccountKind,
} from "../types/application-integrations";
import { issueApplicationAccessTokenForApplication } from "./application-catalog";
import { validateApplicationIntegration, resolvePaymentEnvironment } from "./application-integration-document";
import { resolveApplicationIntegrationSurface } from "./application-integration-requirements";

/** The dual-token pair returned by the application access-token exchange. */
export interface ApplicationDualTokens {
  accessToken: string;
  authToken: string;
}

interface PaymentAppRecord {
  id: string;
  providerCode: string;
  providerAppId: string;
  status?: string;
  sourceKind?: string;
  sourceId?: string;
}

interface MerchantBindingRecord {
  id: string;
  paymentAppId?: string;
  providerCode?: string;
  providerAccountId?: string;
  merchantNo?: string;
  status?: string;
  confirmationStatus?: string;
  merchantStatus?: string;
  environment?: string;
  products?: readonly { productCode?: string; status?: string }[];
}

interface ProviderAccountTestResultLike {
  ok: boolean;
  diagnostic?: string;
  testedAt?: string;
}

/**
 * Injectable test transport.
 *
 * Production uses the generated SDK defaults; tests can replace each boundary
 * to assert ordering and failure composition without network I/O.
 */
export interface ApplicationIntegrationTestDependencies {
  issueAccessToken?: (application: ApplicationRecord) => Promise<ApplicationAccessToken>;
  checkOfficialAccount?: (
    channelAccountId: string,
    tokens: ApplicationDualTokens,
  ) => Promise<ApplicationChannelLoginCheck>;
  checkMiniProgramLogin?: (
    channelAccountId: string,
    tokens: ApplicationDualTokens,
  ) => Promise<ApplicationChannelLoginCheck>;
  listPaymentApps?: (
    sourceKind: "deploy_application" | "iam_resource_account",
    sourceId: string,
    tokens: ApplicationDualTokens,
  ) => Promise<readonly PaymentAppRecord[]>;
  listMerchantBindings?: (
    paymentAppId: string,
    tokens: ApplicationDualTokens,
  ) => Promise<readonly MerchantBindingRecord[]>;
  testProviderAccount?: (
    providerAccountId: string,
    environment: string | undefined,
    tokens: ApplicationDualTokens,
  ) => Promise<ProviderAccountTestResultLike>;
  now?: () => Date;
}

/**
 * Runs the complete one-click integration test for one application environment.
 */
export async function runApplicationIntegrationTest(
  input: ApplicationIntegrationTestInput,
  dependencies: ApplicationIntegrationTestDependencies = {},
): Promise<ApplicationIntegrationTestReport> {
  const clock = dependencies.now ?? (() => new Date());
  const startedAt = clock().toISOString();
  const application = input.application ?? syntheticApplication(input);
  const surface = resolveApplicationIntegrationSurface(application.kind);
  const steps: ApplicationIntegrationTestStep[] = [];

  // Step 1: exchange the application identity for a short-lived dual-token pair.
  let tokens: ApplicationDualTokens | undefined;
  let issuedToken: ApplicationAccessToken | undefined;
  let tokenStep: ApplicationIntegrationTestStep;
  try {
    const issueToken = dependencies.issueAccessToken ?? issueApplicationAccessTokenForApplication;
    issuedToken = await issueToken(application);
    const accessToken = issuedToken.accessToken?.trim() ?? "";
    const authToken = issuedToken.authToken?.trim() ?? "";
    if (!accessToken || !authToken) {
      tokenStep = failedStep(
        "access-token",
        clock,
        "Application access token exchange returned an incomplete dual-token pair.",
      );
    } else {
      tokens = { accessToken, authToken };
      tokenStep = passedStep(
        "access-token",
        clock,
        "Application dual-token pair issued.",
      );
    }
  } catch (error) {
    tokenStep = failedStep("access-token", clock, safeErrorMessage(error));
  }
  steps.push(tokenStep);

  // Step 2: complete local validation of the application + channel bindings.
  const validationIssues = validateApplicationIntegration({
    ...(application.kind === undefined ? {} : { appKind: application.kind }),
    ...(input.iamApplicationType === undefined ? {} : { iamApplicationType: input.iamApplicationType }),
    environment: input.environment,
    ...(input.environmentLevel === undefined ? {} : { environmentLevel: input.environmentLevel }),
    integration: input.integration,
    channelAccounts: input.channelAccounts ?? [],
  });
  const validationErrors = validationIssues.filter((issue) => issue.severity === "error");
  steps.push({
    key: "validation",
    status: validationErrors.length === 0 ? "passed" : "failed",
    checkedAt: clock().toISOString(),
    summary: validationErrors.length === 0
      ? "Application and channel bindings passed validation."
      : `${validationErrors.length} binding validation error(s): ${validationErrors.map((issue) => issue.code).join(", ")}`,
  });

  const canRunRemoteChecks = tokens !== undefined && validationErrors.length === 0;

  // Step 3: official-account probe as the application.
  if (!input.integration.officialAccount) {
    steps.push(skippedStep("official-account", clock, "No official account is bound in this environment."));
  } else if (!canRunRemoteChecks) {
    steps.push(skippedStep("official-account", clock, "Skipped because the access token or binding validation failed."));
  } else {
    steps.push(await runChannelCheckStep(
      "official-account",
      input.integration.officialAccount,
      tokens as ApplicationDualTokens,
      dependencies,
      clock,
    ));
  }

  // Step 4: mini-program probe as the application.
  if (!input.integration.miniProgram) {
    steps.push(skippedStep("mini-program", clock, "No mini program is bound in this environment."));
  } else if (!canRunRemoteChecks) {
    steps.push(skippedStep("mini-program", clock, "Skipped because the access token or binding validation failed."));
  } else {
    steps.push(await runChannelCheckStep(
      "mini-program",
      input.integration.miniProgram,
      tokens as ApplicationDualTokens,
      dependencies,
      clock,
    ));
  }

  // Step 5: payment identities, merchant bindings and provider account checks.
  if (!surface.paymentApplies) {
    steps.push(skippedStep("payment", clock, "The application kind does not settle payments."));
  } else if (!canRunRemoteChecks) {
    steps.push(skippedStep("payment", clock, "Skipped because the access token or binding validation failed."));
  } else {
    steps.push(await runPaymentStep({
      deployApplicationId: input.deployApplicationId,
      environment: input.environment,
      ...(input.environmentLevel === undefined ? {} : { environmentLevel: input.environmentLevel }),
      integration: input.integration,
      tokens: tokens as ApplicationDualTokens,
      dependencies,
      clock,
    }));
  }

  return buildReport({
    clock,
    deployAppId: input.deployAppId,
    environment: input.environment,
    startedAt,
    steps,
    token: tokenMetadataFrom(issuedToken),
  });
}

/**
 * Runs only the payment binding test for one application.
 */
export async function runApplicationPaymentIntegrationTest(
  input: ApplicationPaymentIntegrationTestInput,
  dependencies: ApplicationIntegrationTestDependencies = {},
): Promise<ApplicationIntegrationTestReport> {
  const clock = dependencies.now ?? (() => new Date());
  const startedAt = clock().toISOString();
  const application = input.application ?? syntheticPaymentApplication(input);
  const steps: ApplicationIntegrationTestStep[] = [];
  let tokens: ApplicationDualTokens | undefined;
  let tokenStep: ApplicationIntegrationTestStep;
  let issuedToken: ApplicationAccessToken | undefined;
  try {
    const issueToken = dependencies.issueAccessToken ?? issueApplicationAccessTokenForApplication;
    issuedToken = await issueToken(application);
    const accessToken = issuedToken.accessToken?.trim() ?? "";
    const authToken = issuedToken.authToken?.trim() ?? "";
    if (!accessToken || !authToken) {
      tokenStep = failedStep(
        "access-token",
        clock,
        "Application access token exchange returned an incomplete dual-token pair.",
      );
    } else {
      tokens = { accessToken, authToken };
      tokenStep = passedStep("access-token", clock, "Application dual-token pair issued.");
    }
  } catch (error) {
    tokenStep = failedStep("access-token", clock, safeErrorMessage(error));
  }
  steps.push(tokenStep);

  if (!tokens) {
    steps.push(skippedStep("payment", clock, "Skipped because the access token could not be issued."));
  } else {
    steps.push(await runPaymentStep({
      deployApplicationId: input.deployApplicationId,
      ...(input.environment === undefined ? {} : { environment: input.environment }),
      ...(input.environmentLevel === undefined ? {} : { environmentLevel: input.environmentLevel }),
      integration: {},
      tokens,
      dependencies,
      clock,
    }));
  }

  return buildReport({
    clock,
    deployAppId: input.deployAppId,
    environment: input.environment ?? application.environment ?? "",
    startedAt,
    steps,
    token: tokenMetadataFrom(issuedToken),
  });
}

async function runChannelCheckStep(
  kind: ChannelAccountKind,
  binding: ApplicationChannelAccountBinding,
  tokens: ApplicationDualTokens,
  dependencies: ApplicationIntegrationTestDependencies,
  clock: () => Date,
): Promise<ApplicationIntegrationTestStep> {
  const key: ApplicationIntegrationTestStepKey = kind === "official-account" ? "official-account" : "mini-program";
  try {
    const probe = kind === "official-account"
      ? dependencies.checkOfficialAccount ?? defaultCheckOfficialAccount
      : dependencies.checkMiniProgramLogin ?? defaultCheckMiniProgramLogin;
    const result = await probe(binding.id, tokens);
    return {
      key,
      status: result.status === "succeeded" ? "passed" : "failed",
      checkedAt: result.checkedAt ?? clock().toISOString(),
      ...(result.summary === undefined ? {} : { summary: result.summary }),
    };
  } catch (error) {
    return failedStep(key, clock, safeErrorMessage(error));
  }
}

async function runPaymentStep(input: {
  deployApplicationId: string;
  environment?: string;
  environmentLevel?: string;
  integration: ApplicationEnvironmentIntegration;
  tokens: ApplicationDualTokens;
  dependencies: ApplicationIntegrationTestDependencies;
  clock: () => Date;
}): Promise<ApplicationIntegrationTestStep> {
  const {
    deployApplicationId,
    environment,
    environmentLevel,
    integration,
    tokens,
    dependencies,
    clock,
  } = input;
  const listPaymentApps = dependencies.listPaymentApps ?? defaultListPaymentApps;
  const listMerchantBindings = dependencies.listMerchantBindings ?? defaultListMerchantBindings;
  const testProviderAccount = dependencies.testProviderAccount ?? defaultTestProviderAccount;

  const sources: Array<{ kind: "deploy_application" | "iam_resource_account"; id: string }> = [];
  if (deployApplicationId.trim()) {
    sources.push({ kind: "deploy_application", id: deployApplicationId.trim() });
  }
  if (integration.officialAccount?.id) {
    sources.push({ kind: "iam_resource_account", id: integration.officialAccount.id });
  }
  if (integration.miniProgram?.id) {
    sources.push({ kind: "iam_resource_account", id: integration.miniProgram.id });
  }
  if (sources.length === 0) {
    return skippedStep("payment", clock, "No payment application source is available.");
  }

  try {
    const appsById = new Map<string, PaymentAppRecord>();
    for (const source of sources) {
      const apps = await listPaymentApps(source.kind, source.id, tokens);
      for (const app of apps) {
        if (app && typeof app.id === "string" && app.id.trim()) {
          appsById.set(app.id, app);
        }
      }
    }
    if (appsById.size === 0) {
      return skippedStep("payment", clock, "No payment application identity is registered for this application.");
    }

    const expectedEnvironment = environment?.trim()
      ? resolvePaymentEnvironment(environment, environmentLevel)
      : undefined;
    const details: string[] = [];
    let failed = false;
    const testedAccounts = new Map<string, { ok: boolean; detail: string }>();

    for (const app of appsById.values()) {
      const appStatus = app.status?.trim().toLowerCase();
      if (appStatus && appStatus !== "active") {
        failed = true;
        details.push(`Payment application ${app.id} (${app.providerCode}) is ${appStatus}.`);
        continue;
      }
      const bindings = await listMerchantBindings(app.id, tokens);
      if (bindings.length === 0) {
        failed = true;
        details.push(`Payment application ${app.id} (${app.providerCode}) has no merchant binding.`);
        continue;
      }
      for (const binding of bindings) {
        const bindingStatus = binding.status?.trim().toLowerCase();
        if (bindingStatus && bindingStatus !== "active") {
          failed = true;
          details.push(`Merchant binding ${binding.id} is ${bindingStatus}.`);
          continue;
        }
        const confirmation = binding.confirmationStatus?.trim().toLowerCase();
        if (confirmation && confirmation !== "confirmed") {
          failed = true;
          details.push(`Merchant binding ${binding.id} is not confirmed.`);
          continue;
        }
        const merchantStatus = binding.merchantStatus?.trim().toLowerCase();
        if (merchantStatus && merchantStatus !== "active") {
          failed = true;
          details.push(`Merchant ${binding.merchantNo ?? binding.id} is ${merchantStatus}.`);
          continue;
        }
        const bindingEnvironment = binding.environment?.trim().toLowerCase();
        if (expectedEnvironment && bindingEnvironment && bindingEnvironment !== expectedEnvironment) {
          failed = true;
          details.push(
            `Merchant binding ${binding.id} belongs to ${bindingEnvironment}, expected ${expectedEnvironment}.`,
          );
          continue;
        }
        const products = binding.products ?? [];
        if (products.length > 0 && !products.some((product) => (product.status ?? "active") === "active")) {
          failed = true;
          details.push(`Merchant binding ${binding.id} has no active payment product.`);
          continue;
        }
        const providerAccountId = binding.providerAccountId?.trim();
        if (!providerAccountId) {
          failed = true;
          details.push(`Merchant binding ${binding.id} has no provider account.`);
          continue;
        }
        const cacheKey = `${providerAccountId}:${binding.environment ?? ""}`;
        let tested = testedAccounts.get(cacheKey);
        if (!tested) {
          try {
            const result = await testProviderAccount(
              providerAccountId,
              binding.environment,
              tokens,
            );
            tested = {
              ok: result.ok === true,
              detail: result.diagnostic?.trim() || (result.ok ? "provider check passed" : "provider check failed"),
            };
          } catch (error) {
            tested = { ok: false, detail: safeErrorMessage(error) };
          }
          testedAccounts.set(cacheKey, tested);
        }
        if (!tested.ok) {
          failed = true;
          details.push(
            `Provider account ${providerAccountId} check failed: ${tested.detail}`,
          );
        } else {
          details.push(
            `Provider account ${providerAccountId} check passed (${binding.merchantNo ?? binding.id}).`,
          );
        }
      }
    }

    return {
      key: "payment",
      status: failed ? "failed" : "passed",
      checkedAt: clock().toISOString(),
      summary: failed
        ? "Payment binding check failed."
        : `Payment binding check passed (${testedAccounts.size} provider account(s) tested).`,
      ...(details.length === 0 ? {} : { details }),
    };
  } catch (error) {
    return failedStep("payment", clock, safeErrorMessage(error));
  }
}

function buildReport(input: {
  clock: () => Date;
  deployAppId: string;
  environment: string;
  startedAt: string;
  steps: readonly ApplicationIntegrationTestStep[];
  token?: ApplicationIntegrationTestReport["token"];
}): ApplicationIntegrationTestReport {
  return {
    deployAppId: input.deployAppId,
    environment: input.environment,
    status: input.steps.some((step) => step.status === "failed") ? "failed" : "passed",
    startedAt: input.startedAt,
    finishedAt: input.clock().toISOString(),
    ...(input.token === undefined ? {} : { token: input.token }),
    steps: input.steps,
  };
}

function passedStep(
  key: ApplicationIntegrationTestStepKey,
  clock: () => Date,
  summary: string,
): ApplicationIntegrationTestStep {
  return { key, status: "passed", checkedAt: clock().toISOString(), summary };
}

function failedStep(
  key: ApplicationIntegrationTestStepKey,
  clock: () => Date,
  summary: string,
): ApplicationIntegrationTestStep {
  return { key, status: "failed", checkedAt: clock().toISOString(), summary };
}

function skippedStep(
  key: ApplicationIntegrationTestStepKey,
  clock: () => Date,
  summary: string,
): ApplicationIntegrationTestStep {
  return { key, status: "skipped", checkedAt: clock().toISOString(), summary };
}

function tokenMetadataFrom(
  token: ApplicationAccessToken | undefined,
): ApplicationIntegrationTestReport["token"] {
  if (!token) {
    return undefined;
  }
  return {
    ...(token.appId === undefined ? {} : { appId: token.appId }),
    ...(token.installationId === undefined ? {} : { installationId: token.installationId }),
    ...(token.organizationId === undefined ? {} : { organizationId: token.organizationId }),
    ...(token.ownershipScope === undefined ? {} : { ownershipScope: token.ownershipScope }),
    ...(token.environment === undefined ? {} : { environment: token.environment }),
    ...(token.expiresAt === undefined ? {} : { expiresAt: token.expiresAt }),
    ...(token.sessionId === undefined ? {} : { sessionId: token.sessionId }),
  };
}

function syntheticApplication(input: ApplicationIntegrationTestInput): ApplicationRecord {
  return {
    ...(input.application ?? {
      deployApplicationId: input.deployApplicationId,
      groupId: "deploy" as const,
      id: input.deployAppId,
      name: input.deployAppId,
    }),
    ...(input.application?.deployApplicationId === undefined
      ? { deployApplicationId: input.deployApplicationId }
      : {}),
    ...(input.environment ? { environment: input.environment } : {}),
  };
}

function syntheticPaymentApplication(input: ApplicationPaymentIntegrationTestInput): ApplicationRecord {
  return {
    ...(input.application ?? {
      deployApplicationId: input.deployApplicationId,
      groupId: "deploy" as const,
      id: input.deployAppId,
      name: input.deployAppId,
    }),
    ...(input.application?.deployApplicationId === undefined
      ? { deployApplicationId: input.deployApplicationId }
      : {}),
    ...(input.environment ? { environment: input.environment } : {}),
  };
}

function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error
    ? error.message
    : typeof error === "string"
      ? error
      : "integration check failed";
  const trimmed = message.trim();
  if (!trimmed) {
    return "integration check failed";
  }
  return trimmed.length > 300 ? `${trimmed.slice(0, 297)}...` : trimmed;
}

function defaultTokenManager(tokens: ApplicationDualTokens) {
  return createCloudRouterDualTokenManager(tokens);
}

async function defaultCheckOfficialAccount(
  channelAccountId: string,
  tokens: ApplicationDualTokens,
): Promise<ApplicationChannelLoginCheck> {
  const client = createSdkworkAppbaseBackendSdkClient({
    tokenManager: defaultTokenManager(tokens),
  });
  const payload = await client.iamOauth.iam.oauth.resourceAccounts.verifications.create(
    channelAccountId,
    {},
  );
  return mapChannelProbe(payload);
}

async function defaultCheckMiniProgramLogin(
  channelAccountId: string,
  tokens: ApplicationDualTokens,
): Promise<ApplicationChannelLoginCheck> {
  const client = createSdkworkAppbaseBackendSdkClient({
    tokenManager: defaultTokenManager(tokens),
  });
  const payload = await client.iamOauth.iam.oauth.resourceAccounts.miniProgramLoginChecks.create(
    channelAccountId,
    {},
  );
  return mapChannelProbe(payload);
}

/** Normalizes one IAM diagnostic-run response into a probe verdict. */
export function mapChannelProbe(payload: unknown): ApplicationChannelLoginCheck {
  const record = readItem(payload);
  const status = (readString(record.status) ?? "").toLowerCase();
  const summary = readString(record.resultSummary ?? record.result_summary ?? record.summary);
  const checkedAt = readString(
    record.finishedAt ?? record.finished_at ?? record.createdAt ?? record.created_at,
  );
  return {
    status: status === "succeeded" || status === "passed" || status === "ok" ? "succeeded" : "failed",
    ...(summary === undefined ? {} : { summary }),
    ...(checkedAt === undefined ? {} : { checkedAt }),
  };
}

async function defaultListPaymentApps(
  sourceKind: "deploy_application" | "iam_resource_account",
  sourceId: string,
  tokens: ApplicationDualTokens,
): Promise<readonly PaymentAppRecord[]> {
  const client = createSdkworkPaymentBackendSdkClient({
    tokenManager: defaultTokenManager(tokens),
  });
  const page = await client.payments.paymentApps.list({
    page: 1,
    pageSize: 100,
    sourceKind,
    sourceId,
  });
  return (page.items ?? []) as PaymentAppRecord[];
}

async function defaultListMerchantBindings(
  paymentAppId: string,
  tokens: ApplicationDualTokens,
): Promise<readonly MerchantBindingRecord[]> {
  const client = createSdkworkPaymentBackendSdkClient({
    tokenManager: defaultTokenManager(tokens),
  });
  const page = await client.payments.merchantBindings.list({
    page: 1,
    pageSize: 100,
    paymentAppId,
  });
  return (page.items ?? []) as MerchantBindingRecord[];
}

async function defaultTestProviderAccount(
  providerAccountId: string,
  environment: string | undefined,
  tokens: ApplicationDualTokens,
): Promise<ProviderAccountTestResultLike> {
  const client = createSdkworkPaymentBackendSdkClient({
    tokenManager: defaultTokenManager(tokens),
  });
  const testEnvironment: "development" | "sandbox" | "production" | undefined =
    environment === "development" || environment === "sandbox" || environment === "production"
      ? environment
      : undefined;
  const body = testEnvironment === undefined ? undefined : { environment: testEnvironment };
  const result = await client.payments.providerAccounts.test(
    providerAccountId,
    createIdempotencyParams("application-integration-payment-test"),
    body,
  );
  return {
    ok: result.ok === true,
    ...(result.diagnostic === undefined ? {} : { diagnostic: result.diagnostic }),
    ...(result.testedAt === undefined ? {} : { testedAt: result.testedAt }),
  };
}

function readItem(payload: unknown): Record<string, unknown> {
  const record = asRecord(payload);
  const data = asRecord(record.data);
  const item = asRecord(data.item ?? record.item);
  if (Object.keys(item).length > 0) {
    return item;
  }
  return Object.keys(data).length > 0 ? data : record;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}
