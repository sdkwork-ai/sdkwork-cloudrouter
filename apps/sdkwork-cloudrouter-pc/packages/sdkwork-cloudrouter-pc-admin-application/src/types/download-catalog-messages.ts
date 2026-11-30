import type {
  DownloadArchitecture,
  DownloadCatalogIssueCode,
  DownloadCatalogStatus,
  DownloadChannelKey,
  DownloadPlatform,
  DownloadPrimaryStrategy,
  DownloadSourceKind,
  DownloadSurfaceKind,
  DownloadUpdateProvider,
} from "./download-catalog";

/**
 * Copy for the update & download management surface.
 *
 * One catalog is a product, its cards are surfaces, and its installers are
 * platform/architecture pairs. The vocabulary is large enough that keeping it
 * out of the application-catalog interface makes both files readable.
 */
export interface DownloadCatalogMessages {
  title: string;
  subtitle: string;
  refresh: string;
  retry: string;
  loadError: string;
  loadErrorForbidden: string;
  loadErrorNotFound: string;
  loadErrorUnavailable: string;
  emptyTitle: string;
  emptyDescription: string;
  noCatalogSelected: string;
  catalogList: {
    title: string;
    searchPlaceholder: string;
    allStatuses: string;
    empty: string;
    catalogKey: string;
    product: string;
    status: string;
    version: string;
    cards: string;
    updatedAt: string;
  };
  tabs: {
    overview: string;
    downloads: string;
    updates: string;
    history: string;
  };
  actions: {
    createCatalog: string;
    save: string;
    saving: string;
    cancel: string;
    close: string;
    publish: string;
    publishing: string;
    edit: string;
    delete: string;
    deleting: string;
    addCard: string;
    addInstaller: string;
    configureUpdate: string;
    loadMore: string;
    loadingMore: string;
    linkApp: string;
  };
  dialogs: {
    createCatalog: string;
    editCatalog: string;
    addCard: string;
    editCard: string;
    addItem: string;
    editItem: string;
    configureUpdate: string;
    deleteCard: string;
    deleteItem: string;
    publishCatalog: string;
  };
  descriptions: {
    createCatalog: string;
    editCatalog: string;
    addItem: string;
    editItem: string;
    deleteCard: string;
    deleteItem: string;
    publishCatalog: string;
    configureUpdate: string;
  };
  notices: {
    saved: string;
    deleted: string;
    published: string;
    failed: string;
    publishNeedsContent: string;
    publishNeedsSource: string;
  };
  statuses: Record<DownloadCatalogStatus, string>;
  fields: {
    catalogKey: string;
    productKey: string;
    productName: string;
    productVersion: string;
    defaultChannel: string;
    linkedApp: string;
    linkedAppPlaceholder: string;
    linkedAppHint: string;
    linkedAppLocked: string;
    linkedAppLoadError: string;
    cardKey: string;
    cardTitle: string;
    cardDescription: string;
    surfaceKind: string;
    icon: string;
    tone: string;
    badge: string;
    primaryStrategy: string;
    hidden: string;
    sortOrder: string;
    itemKey: string;
    platform: string;
    architecture: string;
    label: string;
    version: string;
    releaseTag: string;
    fileName: string;
    packageId: string;
    artifactId: string;
    sourceKind: string;
    sourceUrl: string;
    driveSpaceId: string;
    driveNodeId: string;
    driveShareToken: string;
    upload: string;
    uploadReplace: string;
    uploadClear: string;
    uploading: string;
    uploadHint: string;
    uploadError: string;
    uploadInvalidType: string;
    sizeBytes: string;
    checksum: string;
    primaryAction: string;
    disabled: string;
    unavailableLabel: string;
    updateEnabled: string;
    provider: string;
    feedUrl: string;
    githubOwner: string;
    githubRepo: string;
    channelId: string;
    channelKey: string;
    channelFile: string;
    allowedChannels: string;
    allowPrerelease: string;
    allowDowngrade: string;
    minimumVersion: string;
    checkInterval: string;
    rollout: string;
    releaseNotesUrl: string;
  };
  columns: {
    product: string;
    catalogKey: string;
    status: string;
    version: string;
    revision: string;
    updatedAt: string;
    cards: string;
    installers: string;
    platforms: string;
    autoUpdates: string;
    card: string;
    platformArch: string;
    label: string;
    source: string;
    size: string;
    update: string;
    actions: string;
    releaseVersion: string;
    buildNumber: string;
    releaseTarget: string;
    releaseStatus: string;
    releaseCreatedAt: string;
  };
  overview: {
    summaryTitle: string;
    configTitle: string;
    configDescription: string;
    publishTitle: string;
    publishDescription: string;
    publishDraftHint: string;
    publishPublishedHint: string;
    publishArchivedHint: string;
    publishedAt: string;
    revision: string;
    createdAt: string;
    updatedAt: string;
  };
  cards: {
    title: string;
    description: string;
    emptyTitle: string;
    emptyDescription: string;
    installers: string;
    emptyInstallers: string;
    add: string;
  };
  updates: {
    title: string;
    description: string;
    emptyTitle: string;
    emptyDescription: string;
    enabled: string;
    disabled: string;
    notConfigured: string;
    coverageTemplate: string;
  };
  history: {
    title: string;
    description: string;
    currentMatrix: string;
    currentMatrixDescription: string;
    catalogRevision: string;
    revisionsDescription: string;
    releaseHistory: string;
    releaseHistoryDescription: string;
    releaseHistoryEmpty: string;
    releaseHistoryNoApp: string;
    releaseHistoryNoAppHint: string;
    loadMore: string;
    releasesLoadError: string;
  };
  validation: Record<DownloadCatalogIssueCode, string>;
  platforms: Record<DownloadPlatform, string>;
  architectures: Record<DownloadArchitecture, string>;
  channels: Record<DownloadChannelKey, string>;
  providers: Record<DownloadUpdateProvider, string>;
  surfaceKinds: Record<DownloadSurfaceKind, string>;
  primaryStrategies: Record<DownloadPrimaryStrategy, string>;
  sourceKinds: Record<DownloadSourceKind, string>;
  releaseStatuses: Record<string, string>;
}
