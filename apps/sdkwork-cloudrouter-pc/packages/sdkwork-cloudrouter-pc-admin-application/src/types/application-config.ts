/**
 * Per-application configuration domain vocabulary.
 *
 * The configuration page is an extensible shell: a left sidebar lists
 * configuration *sections* grouped by capability area, and each section edits
 * one backend-owned policy for the selected application. The page owns no
 * configuration storage of its own — every section drives the owning
 * platform's existing surface:
 *
 * | Group | Sections | Owner |
 * | --- | --- | --- |
 * | 身份与登录 | `login-verification`, `access-token` | IAM |
 * | 渠道与集成 | `integrations` | Deploy resource links + IAM/payment catalogs |
 * | 发布与分发 | `downloads`, `updates` | Deployments catalog & update ledger |
 * | 部署与域名 | `deployment` | Deployments application detail |
 * | 源码与供应链 | `source-remix` | Deployments source/remix |
 *
 * A future section is one registry entry (in exactly one group) plus one
 * section component; the shell, routing, and row entry point do not change.
 * Section components never construct SDK clients — they consume the services
 * under `src/services/`.
 */

/** Configuration sections the page can render, in sidebar order. */
export const APPLICATION_CONFIG_SECTION_IDS = [
  "login-verification",
  "access-token",
  "integrations",
  "downloads",
  "updates",
  "deployment",
  "source-remix",
] as const;

export type ApplicationConfigSectionId = (typeof APPLICATION_CONFIG_SECTION_IDS)[number];

export type ApplicationConfigGroupId =
  | "identity-access"
  | "channels"
  | "distribution"
  | "deployment"
  | "source";

export interface ApplicationConfigGroup {
  id: ApplicationConfigGroupId;
  sectionIds: readonly ApplicationConfigSectionId[];
}

/** Sidebar grouping: capability areas in display order. */
export const APPLICATION_CONFIG_GROUPS: readonly ApplicationConfigGroup[] = [
  { id: "identity-access", sectionIds: ["login-verification", "access-token"] },
  { id: "channels", sectionIds: ["integrations"] },
  { id: "distribution", sectionIds: ["downloads", "updates"] },
  { id: "deployment", sectionIds: ["deployment"] },
  { id: "source", sectionIds: ["source-remix"] },
];

export function isApplicationConfigSectionId(
  value: string | undefined,
): value is ApplicationConfigSectionId {
  return (
    value !== undefined
    && (APPLICATION_CONFIG_SECTION_IDS as readonly string[]).includes(value)
  );
}

/** The IAM channel switches for one deployed application, resolved. */
export interface ApplicationLoginPolicyRecord {
  /** Deploy application anchor (the IAM `deploy_application_id`). */
  applicationId: string;
  personalLoginEnabled: boolean;
  enterpriseLoginEnabled: boolean;
  personalRegistrationEnabled: boolean;
  enterpriseRegistrationEnabled: boolean;
  /** Reserved namespaced extensions; preserved verbatim by the server. */
  extensions: Record<string, unknown>;
  /** Optimistic-concurrency revision; 0 = deployment defaults, nothing saved. */
  revision: number;
  /** False when no row is saved and the values are the deployment defaults. */
  configured: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

/** Editable draft of the four channel switches. */
export interface ApplicationLoginPolicyDraft {
  personalLoginEnabled: boolean;
  enterpriseLoginEnabled: boolean;
  personalRegistrationEnabled: boolean;
  enterpriseRegistrationEnabled: boolean;
}

/** All messaging for the configuration page and its row entry point. */
export interface ApplicationConfigMessages {
  /** Row-menu entry label. */
  action: string;
  title: string;
  description: string;
  backToApplications: string;
  applicationIdLabel: string;
  deployAppIdLabel: string;
  groups: {
    identityAccess: string;
    channels: string;
    distribution: string;
    deployment: string;
    source: string;
  };
  sections: {
    loginVerification: string;
    accessToken: string;
    integrations: string;
    downloads: string;
    updates: string;
    deployment: string;
    sourceRemix: string;
  };
  recordLoadError: string;
  recordNotFound: string;
  accessTokenSection: {
    description: string;
    issue: string;
    issuing: string;
    tokenLabel: string;
    expiresAt: string;
    sessionId: string;
    copy: string;
    copied: string;
    hide: string;
    securityNote: string;
  };
  integrationsSection: {
    description: string;
    saved: string;
  };
  updatesSection: {
    description: string;
    openUpdates: string;
    openReleases: string;
  };
  deploymentSection: {
    description: string;
    openDetail: string;
    openHistory: string;
    fields: {
      name: string;
      kind: string;
      environment: string;
      status: string;
      organization: string;
      identityStatus: string;
      reference: string;
      applicationId: string;
      updatedAt: string;
    };
  };
  sourceSection: {
    description: string;
    openSource: string;
  };
  login: {
    title: string;
    description: string;
    personalLogin: string;
    personalLoginHint: string;
    enterpriseLogin: string;
    enterpriseLoginHint: string;
    personalRegistration: string;
    personalRegistrationHint: string;
    enterpriseRegistration: string;
    enterpriseRegistrationHint: string;
    channelWarning: string;
    registrationClosedWarning: string;
    configuredBadge: string;
    defaultBadge: string;
    revisionLabel: string;
    updatedLabel: string;
    save: string;
    saving: string;
    saved: string;
    resetDefaults: string;
    reload: string;
    loadError: string;
    loadErrorForbidden: string;
    loadErrorUnavailable: string;
    saveError: string;
    saveErrorForbidden: string;
    conflict: string;
  };
  downloads: {
    title: string;
    description: string;
    noCatalogLinked: string;
    openFullPage: string;
  };
}
