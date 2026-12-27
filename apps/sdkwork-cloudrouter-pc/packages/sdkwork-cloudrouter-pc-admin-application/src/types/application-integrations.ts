/**
 * Application integration bindings.
 *
 * The application center presents three application systems (IAM, Deploy, App
 * Store), but a usable application integration always hangs off one Deploy
 * application: that is the aggregate that owns environments, publishing and
 * the application identity. This module defines the binding document stored on
 * that Deploy application and the account catalogs the operator picks from.
 *
 * The document is environment-scoped on purpose. Channel credentials (WeChat
 * AppID / AppSecret) and merchant accounts are issued per environment, so a
 * production app must never inherit a development official account or a
 * sandbox merchant account.
 */

import type { ApplicationGroupId, ApplicationRecord } from "./application-catalog";

/** Stable document marker; a future format change gets a new version value. */
export const APPLICATION_INTEGRATION_SCHEMA = "sdkwork.application.integrations/v1";

/**
 * Deploy application `metadata` key that carries the cross-system anchor.
 *
 * Account bindings are **not** read from or written to this document any more:
 * `deploy_application_resource_link` owns them (see
 * `docs/architecture/tech/TECH-application-resource-bindings.md` in the Deploy
 * repository). The document remains the system of record only for
 * `linkedApplications` (the IAM / App Store anchor) and the pre-migration
 * binding rows, which this console reads once as a migration seed and never
 * rewrites.
 */
export const APPLICATION_INTEGRATION_METADATA_KEY = "integrations";

/**
 * The lifecycle environment keys `deploy_application_resource_link.env_key`
 * accepts. Deploy may register extra app environments with arbitrary keys, but
 * a binding is only addressable on one of these five values.
 */
export const BINDABLE_APPLICATION_ENVIRONMENTS = [
  "development",
  "test",
  "staging",
  "demo",
  "production",
] as const;

export type BindableApplicationEnvironment = (typeof BINDABLE_APPLICATION_ENVIRONMENTS)[number];

/** Payment provider account environment as defined by the payment contract. */
export type PaymentAccountEnvironment = "development" | "sandbox" | "production";

/** The two WeChat-style channel account kinds the application center binds. */
export type ChannelAccountKind = "official-account" | "mini-program";

/**
 * Ownership scope an integration account belongs to.
 *
 * The platform exposes three catalog levels: the operator's own accounts, an
 * organization-verified catalog, and the tenant-wide catalog. A picker may show
 * all three; an account is always rendered under exactly one scope.
 */
export type IntegrationAccountScope = "personal" | "organization" | "tenant";

/** One cursor page of integration account options. */
export interface IntegrationAccountPage<T> {
  items: readonly T[];
  hasMore: boolean;
  nextCursor?: string;
}

/** Server-side query the scope picker sends to a catalog. */
export interface IntegrationAccountQuery {
  search: string;
  cursor?: string;
  pageSize: number;
}

/** The three row actions the application list exposes. */
export type ApplicationIntegrationKind = "payment" | ChannelAccountKind;

/** WeChat official-account web-authorization scope. */
export type OfficialAccountLoginScope = "base" | "userinfo";

/** Channel used to associate an inbound OAuth identity with an existing account. */
export type OfficialAccountAssociationChannel = "email" | "phone";

/**
 * Login authorization policy of one application's official-account binding.
 *
 * Stored in `deploy_application_resource_link.metadata.loginAuthorization` for
 * the application + lifecycle environment that owns the binding. Two
 * applications may bind the same official account and still choose different
 * scopes or account-association rules, so this is deliberately not tenant-wide.
 */
export interface ApplicationOfficialAccountLoginConfig {
  /** Whether this application exposes official-account login at all. */
  enabled: boolean;
  /** `base` is silent (`snsapi_base`); `userinfo` asks for consent. */
  scope: OfficialAccountLoginScope;
  /** Existing-account association rules. */
  accountAssociation: {
    enabled: boolean;
    channel: OfficialAccountAssociationChannel;
    autoLinkVerifiedContact: boolean;
    requireContactBinding: boolean;
  };
  /** Whether an unknown external identity may create an account. */
  autoRegistrationEnabled: boolean;
}

/** Policy used when an operator first enables login on a binding. */
export const DEFAULT_OFFICIAL_ACCOUNT_LOGIN_CONFIG: ApplicationOfficialAccountLoginConfig = {
  // A binding created before the App Center exposed this setting keeps the
  // tenant policy until the operator explicitly turns the application entry on.
  enabled: false,
  scope: "base",
  accountAssociation: {
    enabled: false,
    channel: "phone",
    autoLinkVerifiedContact: true,
    requireContactBinding: false,
  },
  autoRegistrationEnabled: true,
};

/**
 * A cross-system link from a Deploy application to one row of another group.
 *
 * It is stored on the Deploy application so an IAM or App Store row can find
 * its Deploy anchor deterministically instead of matching by display name.
 */
export interface LinkedApplicationRef {
  groupId: ApplicationGroupId;
  id: string;
  reference?: string;
  name?: string;
}

/**
 * One bound official account or mini program.
 *
 * A display snapshot is stored next to the id: the binding drawer can then name
 * the account even when the IAM catalog is temporarily unavailable, and a later
 * rename in IAM does not silently change what the operator approved.
 */
export interface ApplicationChannelAccountBinding {
  id: string;
  /** Provider-side AppID (the WeChat AppID for official/mini accounts). */
  appId: string;
  displayName: string;
  providerCode: string;
  accountType?: string;
  resourceAccountKind: ChannelAccountKind;
  enabled: boolean;
  status?: string;
  authorizationStatus?: string;
  /** Official-account web domain verification (`domain_verify_status`). */
  domainVerifyStatus?: string;
  /**
   * Official-account login authorization policy. Absent preserves the tenant
   * policy for bindings created before the App Center exposed this setting.
   */
  loginAuthorization?: ApplicationOfficialAccountLoginConfig;
}

/**
 * Result of one channel configuration probe.
 *
 * IAM records a diagnostic run for both official-account verifications
 * (`verifications.create`) and mini-program login checks
 * (`miniProgramLoginChecks.create`). A failed probe is still a successful HTTP
 * call, so the UI must read `status` instead of treating the request as the
 * verdict.
 */
export interface ApplicationChannelLoginCheck {
  status: "failed" | "succeeded";
  /** Provider- or IAM-supplied explanation of the probe outcome. */
  summary?: string;
  /** When IAM finished the probe, ISO-8601. */
  checkedAt?: string;
}

/** Result of one mini program login probe. */
export interface ApplicationMiniProgramLoginCheck extends ApplicationChannelLoginCheck {}

/** Result of one official account configuration probe. */
export interface ApplicationOfficialAccountCheck extends ApplicationChannelLoginCheck {}

/** Stable keys of the one-click application integration test report. */
export type ApplicationIntegrationTestStepKey =
  | "access-token"
  | "validation"
  | "official-account"
  | "mini-program"
  | "payment";

export interface ApplicationIntegrationTestStep {
  key: ApplicationIntegrationTestStepKey;
  status: "failed" | "passed" | "skipped";
  summary?: string;
  checkedAt?: string;
  /** Per-provider or per-merchant detail lines for operators. */
  details?: readonly string[];
}

/** Safe metadata of the application access token used by the test run. */
export interface ApplicationIntegrationTokenSummary {
  appId?: string;
  installationId?: string;
  organizationId?: string;
  ownershipScope?: string;
  environment?: string;
  expiresAt?: string;
  sessionId?: string;
}

/** Result of one one-click application integration test. */
export interface ApplicationIntegrationTestReport {
  deployAppId: string;
  environment: string;
  status: "failed" | "passed";
  startedAt: string;
  finishedAt: string;
  /** Metadata only; raw tokens never enter a report. */
  token?: ApplicationIntegrationTokenSummary;
  steps: readonly ApplicationIntegrationTestStep[];
}

/**
 * Input of the one-click test for one application environment.
 *
 * The current draft is tested before it is saved: the local validation uses
 * the draft, while remote checks address the bound resource account ids.
 */
export interface ApplicationIntegrationTestInput {
  /** Deploy API application uuid (public route identity). */
  deployAppId: string;
  /** Decimal Deploy application anchor (IAM installation / payment source). */
  deployApplicationId: string;
  /** Application record used to exchange an application access token. */
  application?: ApplicationRecord;
  environment: string;
  environmentLevel?: string;
  integration: ApplicationEnvironmentIntegration;
  channelAccounts?: readonly ApplicationChannelAccountOption[];
  iamApplicationType?: string;
}

/** Input of the one-click payment binding test for an application. */
export interface ApplicationPaymentIntegrationTestInput {
  deployAppId: string;
  /** Decimal Deploy application anchor used as the payment source id. */
  deployApplicationId: string;
  application?: ApplicationRecord;
  environment?: string;
  environmentLevel?: string;
}

/** The integration configuration of one Deploy application environment. */
export interface ApplicationEnvironmentIntegration {
  /** At most one official account per environment. */
  officialAccount?: ApplicationChannelAccountBinding;
  /** At most one mini program per environment. */
  miniProgram?: ApplicationChannelAccountBinding;
}

/** Complete binding document stored under `deploy_app.metadata.integrations`. */
export interface ApplicationIntegrationDocument {
  schema: typeof APPLICATION_INTEGRATION_SCHEMA;
  linkedApplications: LinkedApplicationRef[];
  environments: Record<string, ApplicationEnvironmentIntegration>;
  /**
   * Legacy environment keys the console has already migrated to the
   * authoritative resource-link table.
   *
   * Without this ledger a cleared environment would be re-seeded from the
   * untouched legacy document on the next open, resurrecting a binding the
   * operator intentionally removed.
   */
  migratedEnvironments?: readonly string[];
}

/** One environment of a Deploy application, as the environment picker shows it. */
export interface ApplicationEnvironmentOption {
  key: string;
  name?: string;
  level?: string;
}

/** Normalized IAM OAuth resource account option. */
export interface ApplicationChannelAccountOption {
  id: string;
  kind: ChannelAccountKind;
  /** Provider-side AppID. */
  appId: string;
  displayName: string;
  providerCode: string;
  accountType?: string;
  enabled: boolean;
  status?: string;
  authorizationStatus?: string;
  /** Official-account web domain verification (`domain_verify_status`). */
  domainVerifyStatus?: string;
  /** Ownership scope; absent legacy rows resolve to `tenant`. */
  scope?: IntegrationAccountScope;
  organizationId?: string;
  ownerUserId?: string;
}

/** Compact row summary derived from a binding document. */
export interface ApplicationIntegrationSummary {
  deployAppId: string;
  /** `true` when the row reached its Deploy anchor through an explicit link. */
  linked: boolean;
  environmentCount: number;
  officialAccountCount: number;
  miniProgramCount: number;
  /**
   * Auto-login and cashier readiness of the first configured environment.
   *
   * Present only when the caller knows the application kind; absent for an
   * unknown kind or a summary built without one.
   */
  readiness?: {
    autoLogin: "incomplete" | "not-applicable" | "ready";
    checkout: "incomplete" | "not-applicable" | "ready";
  };
}

/**
 * One normalized `deploy_application_resource_link` row.
 *
 * `resourceRef` is the provider-side identity (WeChat AppID for a channel
 * account, merchant account number for a payment account). The catalog account
 * id the operator picked is kept in `metadata.accountId`, because the binding
 * row id is not the catalog id.
 */
export interface ApplicationResourceLinkRecord {
  id: string;
  environment: string;
  resourceKind: ApplicationIntegrationKindWire;
  resourceRef: string;
  providerCode?: string;
  isDefault: boolean;
  bindingStatus: string;
  metadata: Readonly<Record<string, unknown>>;
  updatedAt?: string;
}

/** Wire spelling of a resource link kind (`deploy_application_resource_link`). */
export type ApplicationIntegrationKindWire = "official_account" | "mini_program";

/**
 * Bindings loaded for one Deploy application.
 *
 * `legacySeed` is `true` only when the authoritative table returned no rows and
 * the drawer seeded the editable view from the pre-migration document. Saving
 * migrates those rows through the resource-link API; the document itself is
 * left untouched as migration evidence.
 */
export interface ApplicationIntegrationBindings {
  environments: Record<string, ApplicationEnvironmentIntegration>;
  links: readonly ApplicationResourceLinkRecord[];
  legacySeed: boolean;
}

/** One environment's pending edits, sent in a single metadata update. */
export interface ApplicationIntegrationEnvironmentUpdate {
  key: string;
  integration: ApplicationEnvironmentIntegration;
}

/** Input of one binding save; all environment edits land in one metadata write. */
export interface ApplicationIntegrationSaveInput {
  deployAppId: string;
  /** Present when a non-Deploy row pins (or re-pins) its Deploy anchor. */
  linkedApplication?: LinkedApplicationRef;
  /**
   * The anchor the row resolved before this edit. When it differs from
   * `deployAppId`, the transport removes the stale cross-system link from the
   * previous Deploy application so one row never resolves to two anchors.
   */
  previousDeployAppId?: string;
  environments: readonly ApplicationIntegrationEnvironmentUpdate[];
}

/** Result of a binding save. */
export interface ApplicationIntegrationSaveResult {
  deployAppId: string;
  metadata: Record<string, unknown>;
  updatedAt?: string;
  /** Metadata of the previous anchor after a successful link migration. */
  previousDeployApp?: {
    deployAppId: string;
    metadata: Record<string, unknown>;
  };
}

/**
 * The transport port the page consumes.
 *
 * The page never creates an HTTP client for these operations: the default
 * implementation composes the generated Deploy app SDK, the IAM service and the
 * generated payment backend SDK. Tests and hosts may inject their own.
 */
export interface ApplicationIntegrationService {
  loadChannelAccounts(kind: ChannelAccountKind): Promise<readonly ApplicationChannelAccountOption[]>;
  /**
   * Cursor-paged scope-aware catalog used by the generic picker.
   *
   * Optional so existing test doubles remain valid; the drawer falls back to
   * filtering the full catalog when a host does not implement it.
   */
  loadChannelAccountPage?(
    kind: ChannelAccountKind,
    scope: IntegrationAccountScope,
    query: IntegrationAccountQuery,
  ): Promise<IntegrationAccountPage<ApplicationChannelAccountOption>>;
  /**
   * Probes one linked mini program's sign-in configuration through IAM.
   *
   * Optional: older hosts and test doubles keep working without it, and the
   * drawer only offers the action when the transport implements it. A probe
   * failure (including a provider-side rejection) resolves with
   * `status: "failed"`; only a transport/permission failure rejects.
   */
  checkMiniProgramLogin?(channelAccountId: string): Promise<ApplicationMiniProgramLoginCheck>;
  /**
   * Probes one linked official account through IAM `verifications.create`.
   *
   * Optional for the same compatibility reason as the mini-program probe.
   */
  checkOfficialAccount?(channelAccountId: string): Promise<ApplicationOfficialAccountCheck>;
  /**
   * Runs the complete one-click integration test for one application
   * environment: local binding validation, application access-token exchange,
   * channel probes and payment binding provider checks.
   *
   * Optional so existing test doubles keep working; the drawer only offers the
   * action when the transport implements it.
   */
  testApplicationIntegration?(
    input: ApplicationIntegrationTestInput,
  ): Promise<ApplicationIntegrationTestReport>;
  /**
   * Tests only the payment identities and merchant bindings of one application
   * (used by the payment configuration drawer).
   */
  testPaymentIntegration?(
    input: ApplicationPaymentIntegrationTestInput,
  ): Promise<ApplicationIntegrationTestReport>;
  loadEnvironments(deployAppId: string, fallbackEnvironment?: string): Promise<readonly ApplicationEnvironmentOption[]>;
  /**
   * Loads one application's account bindings from the authoritative
   * `deploy_application_resource_link` table.
   *
   * Optional so older test doubles keep working; when a host omits it the
   * drawer reads the legacy document read-only, which is the migration path.
   */
  loadBindings?(
    deployAppId: string,
    legacyMetadata?: Record<string, unknown>,
  ): Promise<ApplicationIntegrationBindings>;
  /**
   * Resolves the IAM tenant-application `applicationType` anchored on this
   * Deploy application.
   *
   * The first argument is the **decimal** `deploy_application_id` the IAM API
   * documents; the optional second is the public uuid used by operational
   * tooling. Either identity selects the same installation, so callers pass
   * both and the transport matches whichever the tenant row stores.
   * Optional and non-blocking: the drawer uses it for a cross-plane governance
   * warning, never to gate a binding write.
   */
  loadIamApplicationType?(
    deployApplicationId: string,
    deployApplicationUuid?: string,
  ): Promise<string | undefined>;
  save(input: ApplicationIntegrationSaveInput): Promise<ApplicationIntegrationSaveResult>;
}

/** Machine-readable validation issue; the page localizes it. */
export type ApplicationIntegrationIssueCode =
  | "account-not-used-by-app-kind"
  | "application-type-mismatch"
  | "auto-login-not-configured"
  | "channel-app-id-mismatch"
  | "channel-app-id-missing"
  | "channel-disabled"
  | "channel-domain-unverified"
  | "channel-not-found"
  | "channel-provider-mismatch"
  | "channel-unauthorized"
  | "checkout-not-ready"
  | "environment-not-bindable"
  | "official-account-login-channel-invalid"
  | "official-account-login-scope-invalid"
  | "payment-capability-missing"
  | "payment-default-duplicate"
  | "payment-default-missing"
  | "payment-duplicate"
  | "payment-environment-mismatch"
  | "payment-inactive"
  | "payment-not-found"
  | "payment-not-used-by-app-kind"
  | "payment-partner-sub-merchant-missing"
  | "payment-provider-incompatible"
  | "required-integration-missing"
  | "wechat-app-id-mismatch"
  | "wechat-channel-missing"
  | "wechat-payment-missing";

/** One validation finding. Warnings do not block saving; errors do. */
export interface ApplicationIntegrationIssue {
  code: ApplicationIntegrationIssueCode;
  severity: "error" | "warning";
  params?: Readonly<Record<string, string>>;
}

/** Everything validation needs to reason about one environment. */
export interface ApplicationIntegrationValidationInput {
  /** Deploy application kind (`appKind`), e.g. `WECHAT_MINIPROGRAM`. */
  appKind?: string;
  /**
   * IAM tenant-application `applicationType` of the same Deploy app, when the
   * caller could resolve it through `deploy_application_id`. A difference is a
   * governance warning, not a binding error.
   */
  iamApplicationType?: string;
  environment: string;
  environmentLevel?: string;
  integration: ApplicationEnvironmentIntegration;
  channelAccounts: readonly ApplicationChannelAccountOption[];
}
