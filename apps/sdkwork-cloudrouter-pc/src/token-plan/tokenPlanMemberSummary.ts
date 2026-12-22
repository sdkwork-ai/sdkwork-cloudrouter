import { useEffect, useMemo, useState } from "react";
import {
  useSdkworkMembershipController,
  useSdkworkMembershipControllerState,
  type SdkworkMembershipSummary,
} from "@sdkwork/membership-pc-membership";
import {
  useSdkworkWalletController,
  useSdkworkWalletControllerState,
} from "@sdkwork/account-pc-wallet";

import { usePortalIamSession } from "../auth/usePortalIamSession.ts";
import { resolveTokenPlanMembershipTierKey } from "./tokenPlanMemberSummaryModel.ts";

export function resolveMembershipTierKeyFromSummary(summary: SdkworkMembershipSummary): string {
  return resolveTokenPlanMembershipTierKey(summary, null);
}

export function useTokenPlanMemberSummary() {
  const controller = useSdkworkMembershipController();
  const state = useSdkworkMembershipControllerState(controller);
  const walletController = useSdkworkWalletController();
  const walletState = useSdkworkWalletControllerState(walletController);
  const [tierOverride, setTierOverride] = useState<string | null>(null);
  const isAuthenticated = usePortalIamSession();

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    if (!state.isBootstrapped && !state.isLoading && !state.lastError) {
      void controller.bootstrap().catch(() => undefined);
    }
  }, [controller, isAuthenticated, state.isBootstrapped, state.isLoading, state.lastError]);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    if (!walletState.isBootstrapped && !walletState.isLoading && !walletState.lastError) {
      void walletController.bootstrap().catch(() => undefined);
    }
  }, [isAuthenticated, walletController, walletState.isBootstrapped, walletState.isLoading, walletState.lastError]);

  useEffect(() => {
    function handleWindowFocus() {
      if (!isAuthenticated) {
        return;
      }

      void controller.refresh().then(
        () => setTierOverride(null),
        () => undefined,
      );
    }

    window.addEventListener("focus", handleWindowFocus);
    return () => window.removeEventListener("focus", handleWindowFocus);
  }, [controller, isAuthenticated]);

  const memberSummary = useMemo(() => {
    if (!isAuthenticated) {
      return null;
    }

    // A purchase can optimistically choose a tier before the membership
    // controller catches up. Never let that hint outlive the actual member
    // state: after expiry (or a sign-out/sign-in on the same page) the cards
    // must fall back to "none" and show purchase, not renew/current plan.
    const membershipTierKey = resolveTokenPlanMembershipTierKey(
      state.dashboard.summary,
      tierOverride,
    );
    return {
      membershipTierKey,
      // The concrete rank distinguishes plans that share a display tier key
      // (ranks 2 and 3 are both "peak") so the plan cards can offer renew for
      // the current rank, upgrade for a higher rank, and block a downgrade.
      planRank: state.dashboard.summary.isMember
        ? state.dashboard.summary.currentLevelValue
        : null,
      // The subscription host retains this compatibility field name, but Cloud Router supplies Token Bank balance.
      pointBalance: walletState.overview.account.tokenBankAvailable,
    };
  }, [isAuthenticated, state.dashboard.summary, tierOverride, walletState.overview.account.tokenBankAvailable]);

  return {
    memberSummary,
    setMembershipTierKey: setTierOverride,
    refreshMembership: async () => {
      await Promise.all([controller.refresh(), walletController.refresh()]);
      setTierOverride(null);
    },
  };
}
