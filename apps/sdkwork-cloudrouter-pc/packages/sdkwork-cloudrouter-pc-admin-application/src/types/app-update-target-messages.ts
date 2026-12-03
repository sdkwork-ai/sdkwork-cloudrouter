import type {
  AppUpdateArchitecture,
  AppUpdateChannel,
  AppUpdateDeliveryKind,
  AppUpdateIssueCode,
  AppUpdatePlatform,
  AppUpdateProvider,
  AppUpdateReleaseStatus,
  AppUpdateRolloutState,
  AppUpdateStandard,
  AppUpdateSurface,
} from "./app-update-target";

/**
 * Copy for the application update & distribution workbench.
 *
 * One workbench is one application: its update targets are `(platform,
 * architecture)` pairs grouped into desktop / mobile / container / generic
 * surfaces, and each target owns an append-only release ledger. Keeping this
 * vocabulary out of the application-catalog interface keeps both files readable.
 */
export interface AppUpdateMessages {
  title: string;
  subtitle: string;
  description: string;
  refresh: string;
  retry: string;
  loadError: string;
  loadErrorForbidden: string;
  loadErrorNotFound: string;
  loadErrorUnavailable: string;
  emptyTitle: string;
  emptyDescription: string;
  tabs: {
    targets: string;
    releases: string;
    overview: string;
  };
  actions: {
    /** Row command that opens this workbench for one application. */
    updates: string;
    /** Compact row-button label of the same command. */
    updatesShort: string;
    /** Row command and dialog toolbar entry that open the release drawer. */
    releases: string;
    configure: string;
    publish: string;
    rollout: string;
    rollback: string;
    download: string;
    openStore: string;
    openReleaseNotes: string;
    addTarget: string;
    deleteTarget: string;
    cancel: string;
    save: string;
    saving: string;
    publishing: string;
    working: string;
    close: string;
    loadMore: string;
    loadingMore: string;
    selectTarget: string;
  };
  dialogs: {
    configure: string;
    publish: string;
    rollout: string;
    rollback: string;
    deleteTarget: string;
  };
  descriptions: {
    configure: string;
    publish: string;
    rollout: string;
    rollback: string;
    deleteTarget: string;
  };
  notices: {
    saved: string;
    published: string;
    rolloutUpdated: string;
    rolledBack: string;
    deleted: string;
    failed: string;
  };
  fields: {
    app: string;
    platform: string;
    architecture: string;
    label: string;
    supported: string;
    enabled: string;
    comingSoon: string;
    comingSoonNote: string;
    deliveryKind: string;
    updateStandard: string;
    provider: string;
    manifestUrl: string;
    channel: string;
    allowedChannels: string;
    currentVersion: string;
    versionCode: string;
    downloadUrl: string;
    storeUrl: string;
    minOsVersion: string;
    sha256: string;
    sha512: string;
    sizeBytes: string;
    minimumSupportedVersion: string;
    forceUpdate: string;
    allowPrerelease: string;
    allowDowngrade: string;
    requireSignature: string;
    checkInterval: string;
    rollout: string;
    rolloutState: string;
    releaseNotesUrl: string;
    version: string;
    releaseNotes: string;
    mandatory: string;
    publishedAt: string;
    updatedAt: string;
    status: string;
    target: string;
  };
  columns: {
    target: string;
    delivery: string;
    version: string;
    channel: string;
    rollout: string;
    policy: string;
    status: string;
    updatedAt: string;
    actions: string;
    releaseVersion: string;
    releaseChannel: string;
    releaseNotes: string;
    releaseDownload: string;
    releaseRollout: string;
    releaseStatus: string;
    releasePublishedAt: string;
  };
  overview: {
    coverageTitle: string;
    coverageDescription: string;
    targets: string;
    published: string;
    coverage: string;
    policyTitle: string;
    policyDescription: string;
    missingPlatforms: string;
    missingPlatformsHint: string;
    noMissingPlatforms: string;
    mandatoryPlatforms: string;
    distributionTitle: string;
    distributionDescription: string;
  };
  hints: {
    configure: string;
    externalProvider: string;
    storeDelivery: string;
    installerDelivery: string;
    containerDelivery: string;
    genericDelivery: string;
    rolloutPaused: string;
    rolloutHalted: string;
    forceUpdate: string;
    releaseFloor: string;
    download: string;
    downloadUnavailable: string;
    miniProgram: string;
    comingSoon: string;
    comingSoonNote: string;
  };
  /** Release-history drawer opened for one application. */
  releaseDrawer: {
    description: string;
    empty: string;
  };
  status: {
    published: string;
    draft: string;
    disabled: string;
    unsupported: string;
    comingSoon: string;
  };
  surfaces: Record<AppUpdateSurface, string>;
  platforms: Record<AppUpdatePlatform, string>;
  architectures: Record<AppUpdateArchitecture, string>;
  channels: Record<AppUpdateChannel, string>;
  deliveryKinds: Record<AppUpdateDeliveryKind, string>;
  standards: Record<AppUpdateStandard, string>;
  providers: Record<AppUpdateProvider, string>;
  rolloutStates: Record<AppUpdateRolloutState, string>;
  releaseStatuses: Record<AppUpdateReleaseStatus, string>;
  validation: Record<AppUpdateIssueCode, string>;
}
