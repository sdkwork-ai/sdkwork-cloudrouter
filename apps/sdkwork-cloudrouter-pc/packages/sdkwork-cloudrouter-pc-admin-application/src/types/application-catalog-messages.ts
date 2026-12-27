import type {
  DeployAppCategoryId,
  DeployAppKind,
  DeployKindMessageKey,
  DeployOwnershipMessageKey,
} from "./application-catalog";
import type { DeploymentHistoryMessages } from "./deployment-history-messages";
import type { DownloadCatalogMessages } from "./download-catalog-messages";
import type { AppDownloadSettingsMessages } from "./app-download-profile";
import type { AppUpdateMessages } from "./app-update-target-messages";
import type { ApplicationConfigMessages } from "./application-config";
import type {
  DeployAppSourceIssueCode,
  DeployAppSourceReadinessReason,
} from "./deploy-app-source";

export interface ApplicationCatalogMessages {
  accessToken: {
    action: string;
    app: string;
    appId: string;
    close: string;
    copied: string;
    copy: string;
    description: string;
    error: string;
    expiresAt: string;
    forbidden: string;
    generate: string;
    group: string;
    hide: string;
    loading: string;
    reference: string;
    regenerate: string;
    reveal: string;
    scope: string;
    securityNote: string;
    sessionId: string;
    installationId: string;
    title: string;
    tokenLabel: string;
    unavailable: string;
  };
  back: string;
  /** Operator release inventory, installers, retirement, and rollout copy. */
  appStoreReleases: {
    title: string;
    description: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    retry: string;
    refresh: string;
    loading: string;
    loadMore: string;
    filterStatus: string;
    filterStatusAll: string;
    search: string;
    searchPlaceholder: string;
    emptyTitle: string;
    emptyDescription: string;
    columns: {
      version: string;
      versionCode: string;
      status: string;
      listing: string;
      updatedAt: string;
      actions: string;
    };
    statuses: {
      draft: string;
      submitted: string;
      approved: string;
      published: string;
      retired: string;
      unknown: string;
    };
    actions: {
      artifacts: string;
      retire: string;
      rollout: string;
    };
    rolloutSummary: {
      none: string;
      template: string;
    };
    artifacts: {
      title: string;
      description: string;
      empty: string;
      download: string;
      downloading: string;
      issued: string;
      failed: string;
      close: string;
      columns: {
        platform: string;
        format: string;
        size: string;
        status: string;
        checksum: string;
      };
    };
    retire: {
      title: string;
      description: string;
      reasonCode: string;
      reasonCodePlaceholder: string;
      reasonDetail: string;
      reasonDetailPlaceholder: string;
      submit: string;
      submitting: string;
      success: string;
      cancel: string;
      reasonRequired: string;
    };
    rollout: {
      title: string;
      description: string;
      strategy: string;
      full: string;
      staged: string;
      pause: string;
      targetPercentage: string;
      reasonCode: string;
      reasonCodePlaceholder: string;
      reasonDetail: string;
      reasonDetailPlaceholder: string;
      submit: string;
      submitting: string;
      success: string;
      cancel: string;
      pauseReasonRequired: string;
    };
  };
  /** Operator download-grant inventory and revocation copy. */
  appStoreDownloadGrants: {
    title: string;
    description: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    retry: string;
    refresh: string;
    loading: string;
    loadMore: string;
    filterStatus: string;
    filterStatusAll: string;
    filterListing: string;
    filterRelease: string;
    emptyTitle: string;
    emptyDescription: string;
    columns: {
      grantNo: string;
      listing: string;
      release: string;
      user: string;
      status: string;
      usage: string;
      expiresAt: string;
      actions: string;
    };
    statuses: {
      active: string;
      consumed: string;
      expired: string;
      revoked: string;
      unknown: string;
    };
    revoke: {
      action: string;
      title: string;
      description: string;
      reasonCode: string;
      reasonCodePlaceholder: string;
      reasonDetail: string;
      reasonDetailPlaceholder: string;
      submit: string;
      submitting: string;
      success: string;
      cancel: string;
      reasonRequired: string;
    };
  };
  categories: {
    actions: {
      activate: string;
      applying: string;
      deactivate: string;
      delete: string;
      edit: string;
      error: string;
    };
    columns: {
      actions: string;
      category: string;
      parent: string;
      sortOrder: string;
      status: string;
      updatedAt: string;
    };
    cascade: {
      level1: string;
      level2: string;
      level3: string;
      level4: string;
      level5: string;
      empty: string;
      emptyColumn: string;
      selectHint: string;
      addRoot: string;
      addChild: string;
      moreActions: string;
      moveUp: string;
      moveDown: string;
      dragHint: string;
      locatePlaceholder: string;
      locateAction: string;
      locateEmpty: string;
      depthHint: string;
      loading: string;
    };
    countTemplate: string;
    exportAction: string;
    importAction: string;
    importTitle: string;
    importDescription: string;
    importConfirm: string;
    importing: string;
    importSuccess: string;
    importFailed: string;
    importInvalid: string;
    importErrors: {
      "invalid-document": string;
      "invalid-category": string;
      "duplicate-code": string;
      "existing-code": string;
      "depth-exceeded": string;
    };
    create: string;
    delete: {
      blockedChildren: string;
      cancel: string;
      confirm: string;
      conflict: string;
      deleting: string;
      description: string;
      error: string;
      title: string;
    };
    description: string;
    emptyDescription: string;
    emptyTitle: string;
    filterAll: string;
    forbidden: string;
    form: {
      addLocale: string;
      removeLocale: string;
      cancel: string;
      close: string;
      code: string;
      codeAutoHint: string;
      codeHint: string;
      codeImmutable: string;
      codePlaceholder: string;
      createDescription: string;
      createTitle: string;
      description: string;
      descriptionPlaceholder: string;
      editDescription: string;
      editTitle: string;
      icon: string;
      iconHint: string;
      iconPlaceholder: string;
      level: string;
      localeDescriptionHint: string;
      localeEn: string;
      localeHint: string;
      localeZh: string;
      name: string;
      namePlaceholder: string;
      parent: string;
      parentHint: string;
      parentLockedHint: string;
      parentNone: string;
      save: string;
      saveError: string;
      saved: string;
      saving: string;
      sortOrder: string;
      sortOrderHint: string;
      status: string;
      statusHint: string;
      validation: {
        "code-duplicate": string;
        "code-invalid": string;
        "code-required": string;
        "description-too-long": string;
        "name-required": string;
        "name-too-long": string;
        "parent-cycle": string;
        "parent-level-invalid": string;
        "parent-missing": string;
        "sort-order-invalid": string;
      };
    };
    loadError: string;
    loadMore: string;
    loadingMore: string;
    navDescription: string;
    navLabel: string;
    notFound: string;
    refresh: string;
    retry: string;
    rootParent: string;
    searchPlaceholder: string;
    statuses: {
      active: string;
      deleted: string;
      inactive: string;
      unknown: string;
    };
    title: string;
    unavailable: string;
  };
  columns: {
    actions: string;
    application: string;
    /** Catalogue categories an App Store listing is filed under. */
    categories: string;
    /**
     * Header of the column that prints a Deploy application's snowflake id
     * (`deployApplicationId`) as the decimal string the wire carried.
     */
    applicationId: string;
    domain: string;
    environment: string;
    platform: string;
    scope: string;
    status: string;
    type: string;
    updatedAt: string;
    version: string;
  };
  /** Deploy list filters: endpoint kind tabs, ownership, and their states. */
  deployFilters: {
    allOrganizations: string;
    /** Header category tab labels (all / desktop / mobile / PAD / mini program / H5 / PC / API / Docker). */
    categories: Record<DeployAppCategoryId, string>;
    clear: string;
    emptyDescription: string;
    emptyTitle: string;
    invalidQuery: string;
    kindLabel: string;
    kinds: Record<DeployKindMessageKey, string>;
    organizationHint: string;
    organizationIdTemplate: string;
    organizationInvalid: string;
    organizationLabel: string;
    organizationLoading: string;
    organizationPlaceholder: string;
    organizationUnavailable: string;
    ownershipLabel: string;
    ownerships: Record<DeployOwnershipMessageKey, string>;
  };
  countTemplate: string;
  /**
   * Row action label of the deployment application detail page.
   *
   * The detail page is a route (`/admin/applications/deploy/:appId`), so the
   * list offers it as a command that navigates instead of a drawer.
   */
  detailAction: string;
  /**
   * Deployment history surface: the row command that opens it and the copy the
   * ledger page renders.
   */
  deploymentHistory: DeploymentHistoryMessages;
  /** Update & download management copy. */
  downloadCatalog: DownloadCatalogMessages;
  /**
   * Per-application download settings of the App Store detail page: the mobile
   * app and mini-program scan targets the storefront encodes into codes.
   */
  downloadSettings: AppDownloadSettingsMessages;
  /**
   * Per-application configuration page copy: the extensible sidebar shell and
   * the login-verification section it hosts.
   */
  applicationConfig: ApplicationConfigMessages;
  /**
   * Application update & distribution workbench copy.
   *
   * Owns the per-application update dialog opened from a deploy row's update
   * command: its platform matrix, release ledger and coverage copy.
   */
  appUpdate: AppUpdateMessages;
  emptyDescription: string;
  emptyTitle: string;
  groups: {
    appStore: { description: string; label: string };
    deploy: { description: string; label: string };
    iam: { description: string; label: string };
  };
  identity: {
    notReady: string;
    retryAction: string;
    retrying: string;
    retryAll: string;
    retryAllBusy: string;
    retryAllSuccess: string;
    retryAllFailed: string;
    success: string;
    /** Success notice that also names the application anchor IAM now reports. */
    successWithId: string;
    failed: string;
  };
  /**
   * Draft endpoint-kind correction (`apps.update` with `appKind`).
   *
   * The deploy API refuses it once the application has platform targets or
   * releases, so the dialog is offered for drafts and the conflict copy explains
   * the refusal instead of hiding the action.
   */
  kindCorrection: {
    action: string;
    busy: string;
    close: string;
    conflict: string;
    current: string;
    description: string;
    error: string;
    forbidden: string;
    label: string;
    options: Record<Exclude<DeployAppKind, "SPA_WEB">, string>;
    submit: string;
    success: string;
    title: string;
    unavailable: string;
  };
  integrations: {
    actions: {
      config: string;
      miniProgram: string;
      officialAccount: string;
      payment: string;
    };
    loginConfig: {
      title: string;
      description: string;
      inheritedHint: string;
      useTenantDefault: string;
      enabled: string;
      scopeLabel: string;
      scopeBase: string;
      scopeUserinfo: string;
      scopeBaseHint: string;
      scopeUserinfoHint: string;
      associationEnabled: string;
      associationChannelLabel: string;
      associationChannelPhone: string;
      associationChannelEmail: string;
      autoLink: string;
      requireBinding: string;
      autoRegistration: string;
    };
    appKinds: {
      "android": string;
      "api": string;
      "desktop": string;
      "douyin-mini-program": string;
      "flutter": string;
      "harmonyos": string;
      "h5": string;
      "ios": string;
      "pc": string;
      "unknown": string;
      "wechat-mini-program": string;
      "web-legacy": string;
    };
    channel: {
      accountType: string;
      /** Localized `provider_account_type` values. */
      accountTypes: {
        enterprise: string;
        government: string;
        media: string;
        organization: string;
        personal: string;
        test: string;
      };
      appId: string;
      /** Localized `authorization_status` values. */
      authorizationStatuses: {
        authorized: string;
        expired: string;
        revoked: string;
        unauthorized: string;
      };
      authStatus: string;
      availableTitle: string;
      bindingsTitle: string;
      clear: string;
      currentTitle: string;
      disabled: string;
      domainStatus: string;
      emptyAvailable: string;
      emptyCurrent: string;
      enabled: string;
      loginCheckAction: string;
      loginCheckAt: string;
      loginCheckError: string;
      loginCheckFailed: string;
      loginCheckForbidden: string;
      loginCheckNotFound: string;
      loginCheckPassed: string;
      loginChecking: string;
      officialCheckAction: string;
      officialCheckAt: string;
      officialCheckError: string;
      officialCheckFailed: string;
      officialCheckForbidden: string;
      officialCheckNotFound: string;
      officialCheckPassed: string;
      officialCheckChecking: string;
      provider: string;
      searchPlaceholder: string;
      select: string;
      selected: string;
      status: string;
      unauthorized: string;
      unsaved: string;
    };
    drawer: {
      anchor: {
        conflict: string;
        description: string;
        linked: string;
        noDeployApps: string;
        placeholder: string;
        required: string;
        title: string;
      };
      application: string;
      bindingsLoadError: string;
      close: string;
      deployAnchor: string;
      descriptions: {
        miniProgram: string;
        officialAccount: string;
        payment: string;
      };
      environment: {
        description: string;
        empty: string;
        label: string;
        notBindable: string;
      };
      errors: string;
      forbidden: string;
      legacySeed: string;
      loadError: string;
      loading: string;
      noChanges: string;
      retry: string;
      save: string;
      saveError: string;
      saved: string;
      saving: string;
      titles: {
        miniProgram: string;
        officialAccount: string;
        payment: string;
      };
      unavailable: string;
      warnings: string;
    };
    payment: {
      accountName: string;
      accountNo: string;
      add: string;
      availableTitle: string;
      boundTitle: string;
      country: string;
      currency: string;
      defaultBadge: string;
      directMode: string;
      emptyAvailable: string;
      emptyBound: string;
      environment: string;
      incompatible: string;
      makeDefault: string;
      mode: string;
      noPayCapability: string;
      partnerMode: string;
      provider: string;
      remove: string;
      searchPlaceholder: string;
      status: string;
      summary: string;
    };
    paymentEnvironments: {
      development: string;
      production: string;
      sandbox: string;
    };
    paymentStatuses: {
      active: string;
      deprecated: string;
      inactive: string;
      suspended: string;
      unknown: string;
    };
    picker: {
      channelOpen: string;
      paymentOpen: string;
      changeChannel: string;
      title: { miniProgram: string; officialAccount: string; payment: string };
      description: { miniProgram: string; officialAccount: string; payment: string };
      scopes: { personal: string; organization: string; tenant: string };
      scopeDescriptions: { personal: string; organization: string; tenant: string };
      searchPlaceholder: string;
      empty: string;
      emptySearch: string;
      loading: string;
      error: string;
      retry: string;
      cancel: string;
      confirm: string;
      loadMore: string;
      scopeLabel: string;
      listLabel: string;
      close: string;
      selectedCount: string;
    };
    readiness: {
      title: string;
      description: string;
      appKind: string;
      requirements: string;
      required: string;
      recommended: string;
      labels: {
        autoLogin: string;
        channel: string;
        checkout: string;
        payment: string;
      };
      statuses: {
        incomplete: string;
        "not-applicable": string;
        ready: string;
      };
    };
    requirements: {
      "official-account": string;
      "mini-program": string;
      "payment-account": string;
    };
    summary: {
      autoLoginPending: string;
      checkoutPending: string;
      miniProgram: string;
      officialAccount: string;
      paymentCount: string;
    };
    test: {
      action: string;
      running: string;
      passed: string;
      failed: string;
      error: string;
      forbidden: string;
      tokenIssued: string;
      tokenMissing: string;
      stepLabels: {
        "access-token": string;
        validation: string;
        "official-account": string;
        "mini-program": string;
        payment: string;
      };
      statuses: {
        passed: string;
        failed: string;
        skipped: string;
      };
    };
    validation: {
      "account-not-used-by-app-kind": string;
      "application-type-mismatch": string;
      "auto-login-not-configured": string;
      "channel-app-id-mismatch": string;
      "channel-app-id-missing": string;
      "channel-disabled": string;
      "channel-domain-unverified": string;
      "channel-not-found": string;
      "channel-provider-mismatch": string;
      "channel-unauthorized": string;
      "checkout-not-ready": string;
      "environment-not-bindable": string;
      "official-account-login-channel-invalid": string;
      "official-account-login-scope-invalid": string;
      "payment-capability-missing": string;
      "payment-default-duplicate": string;
      "payment-default-missing": string;
      "payment-duplicate": string;
      "payment-environment-mismatch": string;
      "payment-inactive": string;
      "payment-not-found": string;
      "payment-not-used-by-app-kind": string;
      "payment-partner-sub-merchant-missing": string;
      "payment-provider-incompatible": string;
      "required-integration-missing": string;
      "wechat-app-id-mismatch": string;
      "wechat-channel-missing": string;
      "wechat-payment-missing": string;
    };
  };
  moderation: {
    title: string;
    description: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    retry: string;
    refresh: string;
    filters: { status: string; all: string };
    statuses: {
      APPROVED: string;
      CHANGES_REQUESTED: string;
      IN_REVIEW: string;
      PENDING: string;
      REJECTED: string;
      unknown: string;
    };
    submissionTypes: {
      METADATA: string;
      RELEASE: string;
      unknown: string;
    };
    columns: {
      listing: string;
      submissionType: string;
      status: string;
      assignee: string;
      submittedAt: string;
      actions: string;
    };
    emptyTitle: string;
    emptyDescription: string;
    loadMore: string;
    loading: string;
    reviewAction: string;
    detailAction: string;
    detail: {
      title: string;
      description: string;
      loading: string;
      error: string;
      attributes: string;
      emptyAttributes: string;
      close: string;
    };
    decision: {
      title: string;
      description: string;
      type: string;
      approve: string;
      reject: string;
      requestChanges: string;
      reasonCode: string;
      reasonCodePlaceholder: string;
      reasonDetail: string;
      reasonDetailPlaceholder: string;
      reasonRequired: string;
      submit: string;
      submitting: string;
      cancel: string;
      success: string;
      error: string;
      forbidden: string;
      assignToMe: string;
      assigned: string;
      assignError: string;
    };
  };
  appeals: {
    title: string;
    description: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    retry: string;
    refresh: string;
    filters: { status: string; all: string };
    statuses: { APPROVED: string; PENDING: string; REJECTED: string; UNKNOWN: string };
    columns: {
      appeal: string;
      review: string;
      reason: string;
      status: string;
      submittedAt: string;
      decidedAt: string;
      actions: string;
    };
    emptyTitle: string;
    emptyDescription: string;
    loading: string;
    loadMore: string;
    decideAction: string;
    dialog: {
      title: string;
      description: string;
      decision: string;
      approve: string;
      reject: string;
      note: string;
      notePlaceholder: string;
      noteRequired: string;
      submit: string;
      submitting: string;
      cancel: string;
      success: string;
      error: string;
      forbidden: string;
    };
  };
  publishers: {
    title: string;
    description: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    retry: string;
    refresh: string;
    statuses: { ACTIVE: string; DRAFT: string; INACTIVE: string; SUSPENDED: string; UNKNOWN: string };
    verificationStatuses: {
      APPROVED: string;
      NOT_SUBMITTED: string;
      PENDING: string;
      REJECTED: string;
      UNKNOWN: string;
      VERIFIED: string;
    };
    columns: {
      publisher: string;
      type: string;
      status: string;
      verification: string;
      contact: string;
      createdAt: string;
      actions: string;
    };
    emptyTitle: string;
    emptyDescription: string;
    loading: string;
    loadMore: string;
    verifyAction: string;
    dialog: {
      title: string;
      description: string;
      verificationType: string;
      decision: string;
      approve: string;
      reject: string;
      requestMoreInfo: string;
      submit: string;
      submitting: string;
      cancel: string;
      success: string;
      error: string;
      forbidden: string;
      verificationTypes: {
        BUSINESS: string;
        IDENTITY: string;
        PAYOUT: string;
        TAX: string;
      };
    };
  };
  featured: {
    title: string;
    description: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    retry: string;
    refresh: string;
    columns: {
      slot: string;
      listing: string;
      status: string;
      window: string;
      audience: string;
      platform: string;
      actions: string;
    };
    emptyTitle: string;
    emptyDescription: string;
    loading: string;
    editAction: string;
    createAction: string;
    dialog: {
      title: string;
      createTitle: string;
      createDescription: string;
      slotCode: string;
      slotCodePlaceholder: string;
      description: string;
      listingId: string;
      listingIdPlaceholder: string;
      startsAt: string;
      endsAt: string;
      slotStatus: string;
      statuses: { ACTIVE: string; ENDED: string; SCHEDULED: string };
      /** Explains that the window is evaluated in the operator's time zone. */
      windowHint: string;
      submit: string;
      submitting: string;
      cancel: string;
      success: string;
      error: string;
      forbidden: string;
      invalidWindow: string;
      invalidSlot: string;
      invalidListing: string;
    };
  };
  collections: {
    title: string;
    description: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    retry: string;
    refresh: string;
    createAction: string;
    columns: {
      collection: string;
      type: string;
      audience: string;
      status: string;
      items: string;
      sortOrder: string;
      actions: string;
    };
    emptyTitle: string;
    emptyDescription: string;
    loading: string;
    loadMore: string;
    editAction: string;
    itemsAction: string;
    statuses: { ACTIVE: string; ARCHIVED: string; DRAFT: string; unknown: string };
    types: {
      CATEGORY: string;
      CHART: string;
      EDITORIAL: string;
      PERSONALIZED: string;
      SEASONAL: string;
      unknown: string;
    };
    audiences: { INTERNAL: string; PUBLIC: string; TENANT: string; unknown: string };
    create: {
      title: string;
      description: string;
      code: string;
      codePlaceholder: string;
      type: string;
      audience: string;
      submit: string;
      submitting: string;
      cancel: string;
      success: string;
      error: string;
      invalidCode: string;
    };
    edit: {
      title: string;
      description: string;
      status: string;
      sortOrder: string;
      /** Guidance under the order field (range and unit). */
      sortOrderHint: string;
      submit: string;
      submitting: string;
      cancel: string;
      success: string;
      error: string;
      /** Rejected sort-order input: it must be a non-negative integer. */
      invalidSortOrder: string;
    };
    items: {
      title: string;
      description: string;
      listingIds: string;
      listingIdsPlaceholder: string;
      listingIdsHint: string;
      /** Live count of the listing ids the save will write, e.g. "{count} listings". */
      parsedTemplate: string;
      submit: string;
      submitting: string;
      cancel: string;
      success: string;
      error: string;
    };
  };
  listings: {
    title: string;
    description: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    retry: string;
    refresh: string;
    columns: {
      listing: string;
      publisher: string;
      status: string;
      visibility: string;
      category: string;
      platform: string;
      version: string;
      updatedAt: string;
      actions: string;
    };
    emptyTitle: string;
    emptyDescription: string;
    loading: string;
    loadMore: string;
    visibilityAction: string;
    detailAction: string;
    /** Delist the selected listing (operator soft delete). */
    delistAction: string;
    /** Reinstate the selected delisted listing. */
    reinstateAction: string;
    /** Hint shown on the header commands while no row is selected. */
    selectOneHint: string;
    /** Hint shown on the batch command while the selection is empty. */
    batchSelectHint: string;
    /** Batch selection count printed beside the header commands, e.g. "{count} selected". */
    selectionCount: string;
    /** Drop the current batch selection. */
    clearSelection: string;
    /** Delist every selected listing in one command. */
    batchDelistAction: string;
    /**
     * Batch delist confirmation surface.
     *
     * One reason is captured once and applied to every selected listing in
     * order; the run reports the exact success and failure split.
     */
    batchDelist: {
      title: string;
      description: string;
      /** Names the selection, e.g. "{names} and {count} listings". */
      subjectTemplate: string;
      reason: string;
      reasonPlaceholder: string;
      reasonRequired: string;
      /** Confirm label, e.g. "Delist {count} listings". */
      confirm: string;
      submitting: string;
      /** In-flight progress, e.g. "Delisting {done}/{total}…". */
      progressTemplate: string;
      cancel: string;
      /** Completed run, e.g. "{count} listings were delisted.". */
      successTemplate: string;
      /** Partially completed run, e.g. "{done} delisted, {failed} failed.". */
      partialTemplate: string;
      /** Rows already delisted that the command skipped, e.g. "{count} were skipped.". */
      skippedTemplate: string;
      failure: string;
    };
    /**
     * Delist / reinstate command surface.
     *
     * Delisting is the soft delete the operator action ledger records; the
     * reason is mandatory for it, while a reinstatement only clears the marker.
     */
    lifecycle: {
      delistTitle: string;
      delistDescription: string;
      reinstateTitle: string;
      reinstateDescription: string;
      reason: string;
      reasonPlaceholder: string;
      reasonRequired: string;
      confirmDelist: string;
      confirmReinstate: string;
      submitting: string;
      cancel: string;
      delistSuccess: string;
      reinstateSuccess: string;
      error: string;
      forbidden: string;
      conflict: string;
      notFound: string;
    };
    detail: {
      title: string;
      description: string;
      loading: string;
      error: string;
      attributes: string;
      emptyAttributes: string;
      close: string;
    };
    statuses: {
      ACTIVE: string;
      ARCHIVED: string;
      DELISTED: string;
      DRAFT: string;
      PUBLISHED: string;
      SUSPENDED: string;
      UNKNOWN: string;
    };
    visibility: {
      VISIBLE: string;
      HIDDEN: string;
      DELISTED: string;
      REGION_RESTRICTED: string;
      unknown: string;
    };
    dialog: {
      title: string;
      description: string;
      state: string;
      reason: string;
      reasonPlaceholder: string;
      submit: string;
      submitting: string;
      cancel: string;
      success: string;
      error: string;
      forbidden: string;
    };
  };
  analytics: {
    title: string;
    description: string;
    refresh: string;
    loading: string;
    loadError: string;
    inaccessible: string;
    /** Rendered when the backend did not report a count. */
    unknownValue: string;
    kpi: {
      listings: string;
      publishers: string;
      pendingReviews: string;
      scaffoldsPending: string;
      scaffoldsTotal: string;
      scaffoldCategories: string;
    };
    storeTitle: string;
    scaffoldsTitle: string;
    searchTitle: string;
    searchDescription: string;
    searchEmpty: string;
    trendingTitle: string;
    trendingEmpty: string;
    recentTitle: string;
    recentEmpty: string;
    searchColumns: {
      term: string;
      rank: string;
      score: string;
      locale: string;
      query: string;
      results: string;
      searchedAt: string;
    };
    structureTitle: string;
    quickTitle: string;
    failureSource: {
      dashboard: string;
      search: string;
      scaffolds: string;
      scaffoldCategories: string;
    };
  };
  loadError: string;
  organizationAppStoreNotice: string;
  /** Footer pagination copy: the window and total the list footer renders. */
  pagination: {
    /** Page ordinal with the known page count, e.g. "Page {page} / {total}". */
    pageOfTemplate: string;
    /** Page ordinal of a cursor list whose page count is unknown, e.g. "Page {page}". */
    pageTemplate: string;
    pageSizeLabel: string;
    previous: string;
    next: string;
    showing: string;
    /** Cursor list footer without a server total, e.g. "Loaded {count}". */
    loadedTemplate: string;
    /** Cursor list footer with a server total, e.g. "Loaded {loaded} of {total}". */
    loadedOfTotalTemplate: string;
    /** Complete-list footer, e.g. "{count} items". */
    totalTemplate: string;
    /** Busy label on the cursor footer's "load more" command. */
    loadingMore: string;
  };
  refresh: string;
  retry: string;
  scopes: { organization: string; tenant: string };
  searchPlaceholder: string;
  sourceRemix: {
    action: string;
    title: string;
    description: string;
    application: string;
    close: string;
    loading: string;
    retry: string;
    readiness: {
      title: string;
      ready: string;
      missing: string;
      reasonLabel: string;
      reasons: Record<DeployAppSourceReadinessReason, string>;
    };
    kind: {
      label: string;
      git: string;
      archive: string;
      hint: string;
    };
    git: {
      provider: string;
      providerHint: string;
      repoUrl: string;
      repoUrlPlaceholder: string;
      repoRef: string;
      repoRefPlaceholder: string;
      subPath: string;
      subPathPlaceholder: string;
      credentialSecretRef: string;
      credentialSecretRefPlaceholder: string;
      cloneMode: string;
      cloneModeFull: string;
      cloneModeShallow: string;
      repoStatusTemplate: string;
    };
    archive: {
      current: string;
      currentEmpty: string;
      artifactId: string;
      artifactIdPlaceholder: string;
      picker: string;
      pickerPlaceholder: string;
      pickerEmpty: string;
      uploadHint: string;
    };
    remix: {
      title: string;
      description: string;
      label: string;
      enabled: string;
      disabled: string;
      /** Explains why the switch is off; `{reason}` is the readiness sentence. */
      blockedTemplate: string;
      /** Explains a refused enable; `{reason}` is the readiness sentence. */
      conflictTemplate: string;
    };
    save: string;
    saving: string;
    saved: string;
    delete: {
      action: string;
      title: string;
      description: string;
      confirm: string;
      cancel: string;
      deleting: string;
    };
    errors: {
      unauthorized: string;
      forbidden: string;
      notFound: string;
      conflict: string;
      conflictTemplate: string;
      validation: string;
      unavailable: string;
      network: string;
      unknown: string;
      writeDenied: string;
    };
    validation: Record<DeployAppSourceIssueCode, string>;
  };
  statuses: {
    active: string;
    archived: string;
    delisted: string;
    disabled: string;
    draft: string;
    enabled: string;
    installed: string;
    paused: string;
    pending_config: string;
    published: string;
    suspended: string;
    terminated: string;
    unknown: string;
  };
  subtitleOrganizationTemplate: string;
  subtitleTenantTemplate: string;
  title: string;
  unavailable: string;
  overview: {
    title: string;
    description: string;
    loadError: string;
    unavailable: string;
    kpi: {
      deployments: string;
      storeListings: string;
      scaffolds: string;
      pendingReviews: string;
    };
    kpiHint: {
      deployments: string;
      storeListings: string;
      scaffolds: string;
      pendingReviews: string;
    };
    /** Rendered when the backend did not report a count. */
    unknownValue: string;
    quickTitle: string;
    quickDescription: string;
    quick: {
      applications: string;
      moderation: string;
      storeCategories: string;
      scaffolds: string;
      scaffoldCategories: string;
    };
    recentTitle: string;
    recentEmpty: string;
    recentError: string;
    pendingTitle: string;
    pendingEmpty: string;
    pending: { scaffolds: string; moderation: string };
    viewAll: string;
  };
  scaffolds: {
    title: string;
    description: string;
    create: string;
    searchPlaceholder: string;
    statusFilter: string;
    statusAll: string;
    countTemplate: string;
    emptyTitle: string;
    emptyDescription: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    featuredBadge: string;
    statuses: Record<"DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "REJECTED" | "DISABLED", string>;
    visibility: Record<"PUBLIC" | "PRIVATE", string>;
    pricing: Record<"FREE" | "PAID", string>;
    types: Record<"APP" | "PPT" | "VIDEO", string>;
    columns: {
      scaffold: string;
      type: string;
      status: string;
      visibility: string;
      pricing: string;
      installs: string;
      updatedAt: string;
      actions: string;
    };
    installDrawer: {
      title: string;
      description: string;
      defaultName: string;
      sourceHint: string;
      name: string;
      namePlaceholder: string;
      nameRequired: string;
      slug: string;
      slugPlaceholder: string;
      slugHint: string;
      create: string;
      creating: string;
      cancel: string;
      error: string;
      forbidden: string;
      unavailable: string;
    };
    actions: {
      edit: string;
      versions: string;
      install: string;
      installing: string;
      installSucceeded: string;
      /** Success notice that also names the created application's snowflake id. */
      installSucceededWithId: string;
      installError: string;
      submit: string;
      submitting: string;
      submitted: string;
      submitTitle: string;
      submitDescription: string;
      submitError: string;
      delete: string;
      deleting: string;
      deleteTitle: string;
      deleteDescription: string;
      deleteError: string;
    };
    form: {
      createTitle: string;
      createDescription: string;
      editTitle: string;
      editDescription: string;
      app: string;
      appPlaceholder: string;
      appHint: string;
      category: string;
      categoryPlaceholder: string;
      categoryHint: string;
      scaffoldKey: string;
      scaffoldKeyPlaceholder: string;
      scaffoldKeyHint: string;
      displayName: string;
      displayNamePlaceholder: string;
      summary: string;
      summaryPlaceholder: string;
      description: string;
      descriptionPlaceholder: string;
      visibility: string;
      pricingModel: string;
      priceMinor: string;
      priceMinorPlaceholder: string;
      currency: string;
      currencyPlaceholder: string;
      iconMediaRef: string;
      iconMediaRefPlaceholder: string;
      coverMediaRef: string;
      coverMediaRefPlaceholder: string;
      screenshots: string;
      screenshotsPlaceholder: string;
      screenshotsHint: string;
      save: string;
      saving: string;
      cancel: string;
      saved: string;
      saveError: string;
      forbidden: string;
      unavailable: string;
      validation: Record<
        | "app-required"
        | "category-required"
        | "scaffold-key-required"
        | "scaffold-key-invalid"
        | "display-name-required"
        | "display-name-too-long"
        | "summary-required"
        | "summary-too-long"
        | "description-too-long"
        | "price-required"
        | "price-invalid"
        | "currency-required"
        | "currency-invalid",
        string
      >;
    };
    review: {
      action: string;
      title: string;
      description: string;
      status: string;
      note: string;
      notePlaceholder: string;
      /** Says when the note is mandatory (a rejection needs a reason). */
      noteHint: string;
      /** Rejection without a note. */
      noteRequired: string;
      featured: string;
      /** Explains what featuring a scaffold does. */
      featuredHint: string;
      submit: string;
      submitting: string;
      cancel: string;
      success: string;
      error: string;
      forbidden: string;
      unavailable: string;
    };
    reviewQueue: {
      title: string;
      description: string;
    };
    versions: {
      title: string;
      description: string;
      loading: string;
      empty: string;
      loadError: string;
      createTitle: string;
      version: string;
      versionPlaceholder: string;
      changelog: string;
      changelogPlaceholder: string;
      create: string;
      creating: string;
      created: string;
      createError: string;
      close: string;
      columns: { version: string; status: string; changelog: string; createdAt: string };
      validation: {
        "version-required": string;
        "version-invalid": string;
        "changelog-too-long": string;
      };
    };
  };
  scaffoldCategories: {
    title: string;
    description: string;
    countTemplate: string;
    emptyTitle: string;
    emptyDescription: string;
    loadError: string;
    forbidden: string;
    unavailable: string;
    readonlyNotice: string;
    rootParent: string;
    create: string;
    editAction: string;
    deleteAction: string;
    statuses: Record<"ACTIVE" | "DISABLED" | "UNKNOWN", string>;
    columns: {
      category: string;
      key: string;
      parent: string;
      status: string;
      sortOrder: string;
      actions: string;
    };
    form: {
      createTitle: string;
      createDescription: string;
      editTitle: string;
      editDescription: string;
      key: string;
      keyPlaceholder: string;
      keyHint: string;
      displayName: string;
      displayNamePlaceholder: string;
      description: string;
      descriptionPlaceholder: string;
      parent: string;
      parentPlaceholder: string;
      parentHint: string;
      sortOrder: string;
      /** Guidance under the order field (range and unit). */
      sortOrderHint: string;
      status: string;
      save: string;
      saving: string;
      cancel: string;
      saved: string;
      saveError: string;
      forbidden: string;
      unavailable: string;
      validation: {
        "key-required": string;
        "key-invalid": string;
        "display-name-required": string;
        "sort-order-invalid": string;
      };
    };
    delete: {
      title: string;
      description: string;
      confirm: string;
      cancel: string;
      deleting: string;
      error: string;
      forbidden: string;
      blockedChildren: string;
    };
  };
}
