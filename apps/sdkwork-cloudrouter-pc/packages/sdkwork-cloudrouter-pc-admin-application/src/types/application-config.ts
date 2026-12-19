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
 * | 应用 | `runtime` | CloudRouter app runtime settings |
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
  "runtime",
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
  | "application"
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
  { id: "application", sectionIds: ["runtime"] },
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

/** Environment-scoped application SSO switch and trusted SSO login origin. */
export interface ApplicationSsoLoginPolicyRecord {
  applicationId: string;
  environment: string;
  ssoLoginEnabled: boolean;
  ssoLoginOrigin: string | null;
  ssoAuthorityId: string | null;
  ssoAuthorityRevision: string | null;
  revision: string;
  configured: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

/** Editable SSO login draft. */
export interface ApplicationSsoLoginPolicyDraft {
  ssoLoginEnabled: boolean;
  ssoLoginOrigin: string;
}

/** All messaging for the configuration page and its row entry point. */
export interface ApplicationConfigMessages {
  /** Row-menu entry label. */
  action: string;
  /** Small context label rendered above the page title. */
  eyebrow: string;
  title: string;
  description: string;
  backToApplications: string;
  applicationIdLabel: string;
  deployAppIdLabel: string;
  /** Accessible label of the copy control beside an identifier. */
  copyId: string;
  copiedId: string;
  groups: {
    application: string;
    identityAccess: string;
    channels: string;
    distribution: string;
    deployment: string;
    source: string;
  };
  sections: {
    runtime: string;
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
  sso: {
    action: string;
    title: string;
    /** Tab label of the SSO view on the deployment application detail page. */
    tabLabel: string;
    description: string;
    enabledLabel: string;
    enabledHint: string;
    originLabel: string;
    originPlaceholder: string;
    originHint: string;
    configuredBadge: string;
    defaultBadge: string;
    revisionLabel: string;
    updatedLabel: string;
    authorityLabel: string;
    save: string;
    saving: string;
    saved: string;
    reload: string;
    loading: string;
    loadError: string;
    loadErrorForbidden: string;
    loadErrorUnavailable: string;
    saveError: string;
    saveErrorForbidden: string;
    conflict: string;
    originRequired: string;
    localDefaultNote: string;
    noRevokeNote: string;
    close: string;
  };
  downloads: {
    title: string;
    description: string;
    noCatalogLinked: string;
    openFullPage: string;
  };
  runtime: {
    title: string;
    description: string;
    /** Where the values take effect. */
    scopeNote: string;
    identityHeading: string;
    identityDescription: string;
    appName: string;
    appNamePlaceholder: string;
    shortName: string;
    descriptionField: string;
    descriptionPlaceholder: string;
    logoUrl: string;
    iconUrl: string;
    faviconUrl: string;
    mediaUrlPlaceholder: string;
    mediaHint: string;
    preview: string;
    previewLive: string;
    previewBrowser: string;
    previewFooter: string;
    previewNoDescription: string;
    previewNoFiling: string;
    previewNoName: string;
    brandColor: string;
    accentColor: string;
    colorHint: string;
    filingHeading: string;
    filingDescription: string;
    icpRecordNumber: string;
    icpRecordNumberPlaceholder: string;
    icpRecordUrl: string;
    icpRecordUrlPlaceholder: string;
    policeRecordNumber: string;
    policeRecordNumberPlaceholder: string;
    policeRecordUrl: string;
    policeRecordUrlPlaceholder: string;
    seoHeading: string;
    seoTitle: string;
    seoDescription: string;
    linksHeading: string;
    footerCopyright: string;
    supportUrl: string;
    docsUrl: string;
    privacyUrl: string;
    termsUrl: string;
    featuresHeading: string;
    featuresDescription: string;
    membershipEnabled: string;
    membershipEnabledHint: string;
    save: string;
    saving: string;
    saved: string;
    saveShortcut: string;
    unsavedChanges: string;
    unsavedLeaveConfirm: string;
    discard: string;
    clearMedia: string;
    colorPicker: string;
    loading: string;
    reload: string;
    loadError: string;
    saveError: string;
    unchanged: string;
    validation: {
      required: string;
      length: string;
      color: string;
      url: string;
      control: string;
    };
  };
}
