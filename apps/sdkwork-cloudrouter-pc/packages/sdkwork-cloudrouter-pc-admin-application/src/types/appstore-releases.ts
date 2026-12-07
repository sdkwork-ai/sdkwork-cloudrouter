import { getSdkworkAppstoreBackendSdkClient } from "@sdkwork/cloudroutes-pc-commons/runtime";

/** One release row of the operator inventory. */
export interface AppStoreRelease {
  releaseId: string;
  releaseNo: string;
  listingId: string;
  channelId: string;
  versionName: string;
  versionCode: string;
  buildNumber?: string;
  releaseStatus: string;
  minimumOsVersion?: string;
  publishedAt?: string;
  retiredAt?: string;
  updatedAt?: string;
  rollout?: AppStoreReleaseRollout;
}

/** Current delivery state of a release. */
export interface AppStoreReleaseRollout {
  releaseId: string;
  rolloutStrategy: string;
  rolloutStatus: string;
  targetPercentage: number;
  currentPercentage: number;
  startedAt?: string;
  pausedAt?: string;
  completedAt?: string;
}

/** One installer artifact of a release. */
export interface AppStoreReleaseArtifact {
  artifactId: string;
  artifactNo: string;
  platform: string;
  architecture: string;
  packageFormat: string;
  artifactStatus: string;
  fileSizeBytes: string;
  checksumSha256: string;
}

/** Cursor page of releases. */
export interface AppStoreReleasePage {
  items: readonly AppStoreRelease[];
  nextCursor?: string;
  hasMore: boolean;
}

export interface AppStoreReleaseQuery {
  q?: string;
  releaseStatus?: string;
  platform?: string;
  listingId?: string;
  cursor?: string;
  pageSize?: number;
}

/** Reason carried by a takedown; at least one field is required. */
export interface AppStoreOperatorReason {
  reasonCode?: string;
  reasonDetail?: string;
}

export interface AppStoreRolloutInput extends AppStoreOperatorReason {
  rolloutStrategy: "full" | "staged" | "pause";
  targetPercentage: number;
}

/** Server-minted installer delivery for one artifact. */
export interface AppStoreDownloadTicket {
  downloadUrl: string;
  downloadUrlExpiresAt: string;
  platform: string;
  architecture: string;
  packageFormat: string;
  fileSizeBytes: string;
  checksumSha256: string;
}

/** One minted download authorisation. */
export interface AppStoreDownloadGrant {
  grantId: string;
  grantNo: string;
  listingId: string;
  releaseId: string;
  artifactId: string;
  userId?: string;
  grantStatus: string;
  grantReason: string;
  expiresAt?: string;
  consumedAt?: string;
  downloadCount: number;
  maxDownloadCount: number;
  createdAt?: string;
}

export interface AppStoreDownloadGrantPage {
  items: readonly AppStoreDownloadGrant[];
  nextCursor?: string;
  hasMore: boolean;
}

export interface AppStoreDownloadGrantQuery {
  grantStatus?: string;
  listingId?: string;
  releaseId?: string;
  cursor?: string;
  pageSize?: number;
}

/** Backend-admin release operations consumed by the App Center. */
export interface AppStoreReleaseService {
  listReleases(query?: AppStoreReleaseQuery): Promise<AppStoreReleasePage>;
  getRelease(releaseId: string): Promise<AppStoreRelease | undefined>;
  listArtifacts(releaseId: string): Promise<readonly AppStoreReleaseArtifact[]>;
  retireRelease(releaseId: string, reason: AppStoreOperatorReason): Promise<void>;
  updateRollout(releaseId: string, input: AppStoreRolloutInput): Promise<void>;
  createDownloadTicket(artifactId: string): Promise<AppStoreDownloadTicket>;
}

/** Backend-admin download-grant operations consumed by the App Center. */
export interface AppStoreDownloadGrantService {
  listGrants(query?: AppStoreDownloadGrantQuery): Promise<AppStoreDownloadGrantPage>;
  revokeGrant(grantId: string, reason: AppStoreOperatorReason): Promise<void>;
}
