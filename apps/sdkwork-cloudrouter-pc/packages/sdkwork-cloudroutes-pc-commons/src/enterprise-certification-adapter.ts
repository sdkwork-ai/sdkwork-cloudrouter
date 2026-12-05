/**
 * Cloud Router implementation of the enterprise certification gateway.
 *
 * The only module that touches the IAM enterprise certification SDK. It adapts
 * the generated IAM app SDK onto `SdkworkEnterpriseCertificationGateway`, so the
 * shared component (`@sdkwork/iam-enterprise-certification-core` and its PC/H5
 * renderers) never builds a client, never composes a header, and never parses a
 * problem body by hand.
 *
 * The organization being certified is an explicit **target**: the caller states
 * which organization the certification is about, and the server authorizes that
 * statement against the caller's own active owner/admin membership there. This
 * module therefore never reads the session organization to fill the target in.
 */

import { getSdkworkAppbaseAppSdkClient } from '@sdkwork/cloudroutes-pc-commons/sdk-clients';
import {
  SdkworkEnterpriseCertificationError,
  type SdkworkEnterpriseCertificationErrorReason,
  type SdkworkEnterpriseCertificationGateway,
  type SdkworkEnterpriseCertificationProfile,
  type SdkworkEnterpriseCertificationState,
  type SdkworkEnterpriseCertificationSubmission,
  type SdkworkEnterpriseEvidenceDraft,
} from '@sdkwork/iam-enterprise-certification-core';

type IamApi = ReturnType<typeof getSdkworkAppbaseAppSdkClient>['iam'];

/** The slice of the generated client this module needs. */
interface EnterpriseCertificationApi {
  readonly enterpriseCertificationProfiles: {
    list(): Promise<{ readonly profiles: readonly SdkworkEnterpriseCertificationProfile[] }>;
  };
  readonly enterpriseCertifications: {
    readonly evidence: {
      create(
        query: { readonly organizationId: string },
        body: Record<string, unknown>,
      ): Promise<{ readonly item?: SdkworkEnterpriseEvidenceDraft } | undefined>;
    };
  };
  readonly organizations: {
    readonly enterpriseCertification: {
      create(organizationId: string, body: Record<string, unknown>): Promise<unknown>;
      retrieve(organizationId: string): Promise<SdkworkEnterpriseCertificationState>;
      resubmissions: {
        create(organizationId: string, body: Record<string, unknown>): Promise<unknown>;
      };
    };
  };
}

function certificationApi(): EnterpriseCertificationApi {
  // The generated IAM app SDK exposes the namespaces by their operation groups.
  return getSdkworkAppbaseAppSdkClient().iam as unknown as EnterpriseCertificationApi;
}

/** Reads the `field|reason|detail` triple the backend sends for a rejected field. */
function readRejection(detail: string): { field?: string; reason?: string } {
  const parts = detail.split('|');
  return parts.length >= 3 ? { field: parts[0], reason: parts[1] } : {};
}

/** Classifies a 409 by the message the backend sent. */
function conflictReason(detail: string): SdkworkEnterpriseCertificationErrorReason {
  if (detail.includes('registration identifier')) {
    return 'duplicate_subject';
  }
  if (detail.includes('already certified')) {
    return 'already_verified';
  }
  if (detail.includes('after a rejection or an expiry')) {
    return 'not_resubmittable';
  }
  return 'already_pending';
}

/**
 * Maps any thrown SDK failure onto the closed error vocabulary the component
 * renders.
 *
 * @param error - the value the generated client rejected with.
 * @returns the normalized failure.
 */
export function normalizeCloudRouterCertificationError(
  error: unknown,
): SdkworkEnterpriseCertificationError {
  if (error instanceof SdkworkEnterpriseCertificationError) {
    return error;
  }
  const candidate = error as {
    detail?: unknown;
    message?: unknown;
    problem?: { detail?: unknown; status?: unknown };
    status?: unknown;
  };
  const status =
    typeof candidate.problem?.status === 'number'
      ? candidate.problem.status
      : typeof candidate.status === 'number'
        ? candidate.status
        : undefined;
  const detail =
    typeof candidate.problem?.detail === 'string'
      ? candidate.problem.detail
      : typeof candidate.detail === 'string'
        ? candidate.detail
        : typeof candidate.message === 'string'
          ? candidate.message
          : '';
  const parsed = readRejection(detail);
  const reason: SdkworkEnterpriseCertificationErrorReason =
    status === 401
      ? 'unauthenticated'
      : status === 403
        ? 'forbidden'
        : status === 404
          ? 'not_found'
          : status === 409
            ? conflictReason(detail)
            : status === 422
              ? 'invalid'
              : status === 503
                ? 'unavailable'
                : 'unknown';
  return new SdkworkEnterpriseCertificationError(reason, detail, {
    ...(parsed.field === undefined ? {} : { field: parsed.field }),
    ...(status === undefined ? {} : { httpStatus: status }),
  });
}

/** Serializes the core submission into the wire body. */
function toSubmissionBody(submission: SdkworkEnterpriseCertificationSubmission): Record<string, unknown> {
  return {
    entityType: submission.entityType,
    jurisdiction: submission.jurisdiction,
    legalName: submission.legalName,
    licenseEvidenceId: submission.licenseEvidenceId,
    representatives: submission.representatives.map((representative) => ({
      ...representative,
    })),
    subjectId: submission.subjectId,
    subjectIdType: submission.subjectIdType,
    supportingEvidenceIds: [...submission.supportingEvidenceIds],
    verificationMethod: submission.verificationMethod,
    ...(submission.registrationCountry ? { registrationCountry: submission.registrationCountry } : {}),
    ...(submission.taxId ? { taxId: submission.taxId } : {}),
    ...(submission.tradingName ? { tradingName: submission.tradingName } : {}),
    ...(submission.registeredAddress ? { registeredAddress: submission.registeredAddress } : {}),
  };
}

/**
 * Builds the certification gateway over the Cloud Router IAM app SDK.
 *
 * @returns the gateway the shared certification controller consumes.
 */
export function createCloudRouterEnterpriseCertificationGateway(): SdkworkEnterpriseCertificationGateway {
  return {
    async listProfiles() {
      try {
        const result = await certificationApi().enterpriseCertificationProfiles.list();
        return result.profiles;
      } catch (error) {
        throw normalizeCloudRouterCertificationError(error);
      }
    },

    async resubmit(submission) {
      try {
        await certificationApi().organizations.enterpriseCertification.resubmissions.create(
          submission.organizationId,
          toSubmissionBody(submission),
        );
      } catch (error) {
        throw normalizeCloudRouterCertificationError(error);
      }
    },

    async retrieveState(organizationId) {
      try {
        const state = await certificationApi().organizations.enterpriseCertification.retrieve(
          organizationId,
        );
        return {
          ...state,
          canResubmit: state.canResubmit === true,
          canSubmit: state.canSubmit === true,
          certification: state.certification ?? null,
          organizationId: state.organizationId || organizationId,
          requiredActions: state.requiredActions ?? [],
        };
      } catch (error) {
        throw normalizeCloudRouterCertificationError(error);
      }
    },

    async submit(submission) {
      try {
        await certificationApi().organizations.enterpriseCertification.create(
          submission.organizationId,
          toSubmissionBody(submission),
        );
      } catch (error) {
        throw normalizeCloudRouterCertificationError(error);
      }
    },

    async uploadEvidence(input) {
      try {
        const result = await certificationApi().enterpriseCertifications.evidence.create(
          { organizationId: input.organizationId },
          {
            contentBase64: input.contentBase64,
            contentType: input.contentType,
            evidenceKind: input.evidenceKind,
            fileName: input.fileName,
          },
        );
        const item = result?.item;
        if (!item?.evidenceId) {
          throw new SdkworkEnterpriseCertificationError(
            'evidence_upload_failed',
            'The evidence upload did not return an id.',
          );
        }
        return {
          byteSize: item.byteSize,
          evidenceId: item.evidenceId,
          evidenceKind: input.evidenceKind,
          fileName: input.fileName,
          mimeType: input.contentType,
        };
      } catch (error) {
        throw normalizeCloudRouterCertificationError(error);
      }
    },
  };
}

/**
 * Reads the organization the signed-in person administers.
 *
 * The user page renders the certification entry below the identity block, and it
 * needs one organization to offer. The IAM organization membership list is the
 * authority: the caller's own memberships name every organization and role, so
 * the entry prefers the organization where the caller is `owner` or `admin`
 * (which is exactly where they may submit) and falls back to the primary one.
 *
 * @returns the organization id to certify, or `undefined` when the account
 *   administers none.
 */
export async function resolveCertifiableOrganizationId(): Promise<string | undefined> {
  try {
    const memberships = await getSdkworkAppbaseAppSdkClient().iam.organizationMemberships.list({
      pageSize: 200,
    });
    const active = memberships.items.filter((membership) => {
      const status = String(membership.status ?? '').toLowerCase();
      return (status === '' || status === 'active')
        && String(membership.organizationId ?? '').trim().length > 0
        && String(membership.organizationId ?? '').trim() !== '0';
    });
    const administrable = active.find((membership) => {
      const kind = String(membership.membershipKind ?? '').toLowerCase();
      return kind === 'owner' || kind === 'admin';
    });
    // `primary` is the IAM wire name; `isPrimary` is the projection some
    // generated SDK versions expose. Accept either so a client regeneration
    // cannot silently drop the preference.
    const chosen =
      administrable
      ?? active.find((membership) => {
        const primary = (membership as { isPrimary?: boolean; primary?: boolean }).isPrimary
          ?? (membership as { primary?: boolean }).primary;
        return primary === true;
      }
      )
      ?? active[0];
    const organizationId = String(chosen?.organizationId ?? '').trim();
    return organizationId.length > 0 ? organizationId : undefined;
  } catch {
    // The page still renders: an account whose memberships cannot be read gets
    // the "certify a company" row without a target, which opens the flow that
    // creates one.
    return undefined;
  }
}
