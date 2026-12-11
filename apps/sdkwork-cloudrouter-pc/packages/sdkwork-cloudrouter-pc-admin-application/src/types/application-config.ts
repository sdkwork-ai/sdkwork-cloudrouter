/**
 * Per-application configuration domain vocabulary.
 *
 * The configuration page is an extensible shell: a left sidebar lists
 * configuration *sections*, and each section edits one backend-owned policy
 * for the selected application. Two sections ship today:
 *
 * | Section | Owner | Storage |
 * | --- | --- | --- |
 * | `login-verification` | IAM (`iam_application_login_policy`) | IAM backend-api `applicationLoginPolicies` |
 * | `downloads` | Deployments download catalog | Deploy backend `downloads.downloadCatalog` |
 *
 * A future section is one registry entry plus one section component; the
 * shell, routing, and row entry point do not change. Section components never
 * construct SDK clients — they consume the services under `src/services/`.
 */

/** Configuration sections the page can render, in sidebar order. */
export const APPLICATION_CONFIG_SECTION_IDS = ["login-verification", "downloads"] as const;

export type ApplicationConfigSectionId = (typeof APPLICATION_CONFIG_SECTION_IDS)[number];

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
  sections: {
    loginVerification: string;
    downloads: string;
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
