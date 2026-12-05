/**
 * React bindings for the enterprise certification flow on the console side.
 *
 * The controller is created once per page mount and driven through React state,
 * so a component renders `state` and calls actions — the same shape the PC
 * renderer expects, and the same controller the H5 and mini-program surfaces use.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  createSdkworkEnterpriseCertificationController,
  type SdkworkEnterpriseCertificationController,
  type SdkworkEnterpriseCertificationViewState,
} from '@sdkwork/iam-enterprise-certification-core';
import {
  createCloudRouterEnterpriseCertificationGateway,
  resolveCertifiableOrganizationId,
} from '@sdkwork/cloudroutes-pc-commons/enterprise-certification';

/** One controller instance plus its live state. */
export interface CloudRouterEnterpriseCertificationBinding {
  readonly controller: SdkworkEnterpriseCertificationController;
  readonly state: SdkworkEnterpriseCertificationViewState;
}

/**
 * Creates a certification controller bound to the Cloud Router IAM app SDK.
 *
 * A fresh controller per mount is deliberate: its draft carries the applicant's
 * legal name, identity number, and uploaded evidence, and reusing a module-level
 * controller would hand the next visitor in the same tab the previous one's
 * answers.
 *
 * @returns the controller and its current view state.
 */
export function useCloudRouterEnterpriseCertification(): CloudRouterEnterpriseCertificationBinding {
  const controller = useMemo(
    () =>
      createSdkworkEnterpriseCertificationController({
        gateway: createCloudRouterEnterpriseCertificationGateway(),
      }),
    [],
  );
  const [state, setState] = useState<SdkworkEnterpriseCertificationViewState>(
    controller.getState(),
  );
  useEffect(() => controller.subscribe(setState), [controller]);
  return { controller, state };
}

/**
 * Resolves the organization the signed-in person should certify.
 *
 * @returns the organization id, `undefined` while loading, and `null` when the
 *   account administers none.
 */
export function useCertifiableOrganization(): {
  readonly organizationId: string | null | undefined;
  readonly reload: () => void;
} {
  const [organizationId, setOrganizationId] = useState<string | null | undefined>(undefined);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let active = true;
    void resolveCertifiableOrganizationId()
      .then((value) => {
        if (active) {
          setOrganizationId(value ?? null);
        }
      })
      .catch(() => {
        if (active) {
          setOrganizationId(null);
        }
      });
    return () => {
      active = false;
    };
  }, [nonce]);

  const reload = useCallback(() => {
    setOrganizationId(undefined);
    setNonce((current) => current + 1);
  }, []);

  return { organizationId, reload };
}
