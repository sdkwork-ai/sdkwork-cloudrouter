/**
 * Account centre screens for the Cloud Router admin host.
 *
 * Each screen acquires the admin service when it renders, not when this module is
 * imported: `main.tsx` runs `configureCloudRouterAccountBackendSdkClient()` before
 * mounting the app, and a module-scope `getSdkworkAccountBackendService()` would run
 * earlier — during the import graph walk — and capture a client that has no token
 * manager yet. Deferring to render keeps the wiring order irrelevant.
 *
 * The host owns routing, permissions and layout; the account package owns the views
 * and their copy, so each screen only injects the service, the locale and the
 * navigation callbacks it cannot own (deep links between screens).
 */

import { useCallback, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import {
  SdkworkAccountsOverviewPage,
  SdkworkAccountsDirectoryPage,
  SdkworkLedgerPage,
  SdkworkAllowancesPage,
  SdkworkReservationsPage,
  SdkworkAdjustmentsPage,
  SdkworkPolicyPage,
  SdkworkAdmissionSimulatePage,
  SdkworkOperationsPage,
  accountsAdminMessages,
  createSdkworkAccountAdminService,
  resolveSdkworkAccountsAdminLocale,
  type SdkworkAccountAdminScope,
  type SdkworkAccountAdminService,
} from "@sdkwork/account-pc-admin-accounts";

import { getCloudRouterAccountAdminClient } from "./accountSdkHostWiring.ts";
import { resolveStoredPortalTenantId } from "@sdkwork/cloudroutes-pc-commons/runtime";

/**
 * Scope used before an operator narrows one.
 *
 * An empty scope means "the caller's own subject": the backend derives the tenant
 * from the access token and falls back to the operator for the wallet owner, so the
 * console never needs to guess an id to render its first screen.
 */
const DEFAULT_SCOPE: SdkworkAccountAdminScope = {};

/** Query parameter that carries a subject between account-centre screens. */
const OWNER_QUERY_PARAM = "owner";

/**
 * Tenant id the account commands are issued for.
 *
 * The account backend derives its own tenant from the access token and rejects a
 * mismatching `tenantId` on a write, so the console reads the same value the token
 * carries instead of inventing one. A deployment without a stored session yields
 * an empty string, and the write screens then state the requirement rather than
 * sending a value that would be refused.
 */
function readSessionTenantId(): string {
  try {
    return resolveStoredPortalTenantId()?.trim() ?? "";
  } catch {
    return "";
  }
}

/** Resolves the injected service and localized copy once per mounted screen. */
function useAccountAdminContext() {
  const { i18n } = useTranslation();
  const [service] = useState<SdkworkAccountAdminService>(() =>
    createSdkworkAccountAdminService(getCloudRouterAccountAdminClient()),
  );
  const [tenantId] = useState<string>(() => readSessionTenantId());
  const locale = resolveSdkworkAccountsAdminLocale(i18n.resolvedLanguage ?? i18n.language);
  return { service, locale, messages: accountsAdminMessages(locale), tenantId };
}

export function AccountOverviewAdminScreen() {
  const { service, locale, messages } = useAccountAdminContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const ownerParam = searchParams.get(OWNER_QUERY_PARAM) ?? undefined;
  const scope = ownerParam === undefined ? DEFAULT_SCOPE : { ownerUserId: ownerParam };

  const openOwner = useCallback((ownerUserId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(OWNER_QUERY_PARAM, ownerUserId);
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  return (
    <SdkworkAccountsOverviewPage
      copy={messages.overview}
      locale={locale}
      onOpenOwner={openOwner}
      scope={scope}
      service={service}
    />
  );
}

export function AccountDirectoryAdminScreen() {
  const { service, locale, messages } = useAccountAdminContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const ownerParam = searchParams.get(OWNER_QUERY_PARAM) ?? undefined;

  return (
    <SdkworkAccountsDirectoryPage
      copy={messages.directory}
      initialOwnerUserId={ownerParam}
      locale={locale}
      onOpenLedger={(ownerUserId) => navigate(`/admin/accounts/ledger?${OWNER_QUERY_PARAM}=${encodeURIComponent(ownerUserId)}`)}
      scope={DEFAULT_SCOPE}
      service={service}
    />
  );
}

export function AccountLedgerAdminScreen() {
  const { service, locale, messages } = useAccountAdminContext();
  const [searchParams] = useSearchParams();
  const ownerParam = searchParams.get(OWNER_QUERY_PARAM) ?? undefined;

  return (
    <SdkworkLedgerPage
      copy={messages.ledger}
      initialOwnerUserId={ownerParam}
      locale={locale}
      scope={DEFAULT_SCOPE}
      service={service}
    />
  );
}

export function AccountAllowancesAdminScreen() {
  const { service, locale, messages } = useAccountAdminContext();
  const [searchParams] = useSearchParams();
  const ownerParam = searchParams.get(OWNER_QUERY_PARAM) ?? undefined;

  return (
    <SdkworkAllowancesPage
      copy={messages.allowances}
      initialOwnerUserId={ownerParam}
      locale={locale}
      scope={DEFAULT_SCOPE}
      service={service}
    />
  );
}

export function AccountReservationsAdminScreen() {
  const { service, locale, messages, tenantId } = useAccountAdminContext();
  const [searchParams] = useSearchParams();
  const holdParam = searchParams.get("hold") ?? undefined;
  const ownerParam = searchParams.get(OWNER_QUERY_PARAM) ?? undefined;

  return (
    <SdkworkReservationsPage
      copy={messages.reservations}
      initialHoldId={holdParam}
      initialOwnerUserId={ownerParam}
      locale={locale}
      scope={DEFAULT_SCOPE}
      service={service}
      tenantId={tenantId}
    />
  );
}

export function AccountAdjustmentsAdminScreen() {
  const { service, locale, messages, tenantId } = useAccountAdminContext();
  const [searchParams] = useSearchParams();
  const ownerParam = searchParams.get(OWNER_QUERY_PARAM) ?? undefined;

  return (
    <SdkworkAdjustmentsPage
      copy={messages.adjustments}
      initialOwnerUserId={ownerParam}
      locale={locale}
      scope={DEFAULT_SCOPE}
      service={service}
      tenantId={tenantId}
    />
  );
}

export function AccountPolicyAdminScreen() {
  const { service, locale, messages } = useAccountAdminContext();
  return <SdkworkPolicyPage copy={messages.policy} locale={locale} scope={DEFAULT_SCOPE} service={service} />;
}

export function AccountSimulateAdminScreen() {
  const { service, locale, messages } = useAccountAdminContext();
  return (
    <SdkworkAdmissionSimulatePage
      copy={messages.simulate}
      defaultScope={DEFAULT_SCOPE}
      locale={locale}
      service={service}
    />
  );
}

export function AccountOperationsAdminScreen() {
  const { service, locale, messages, tenantId } = useAccountAdminContext();
  return (
    <SdkworkOperationsPage
      copy={messages.operations}
      locale={locale}
      service={service}
      tenantId={tenantId}
    />
  );
}

/** Screen key to element, mirroring `ACCOUNTS_ADMIN_ROUTE_RECORDS[].screen`. */
export const ACCOUNT_ADMIN_ROUTE_ELEMENTS = {
  overview: <AccountOverviewAdminScreen />,
  directory: <AccountDirectoryAdminScreen />,
  ledger: <AccountLedgerAdminScreen />,
  allowances: <AccountAllowancesAdminScreen />,
  reservations: <AccountReservationsAdminScreen />,
  adjustments: <AccountAdjustmentsAdminScreen />,
  policy: <AccountPolicyAdminScreen />,
  simulate: <AccountSimulateAdminScreen />,
  operations: <AccountOperationsAdminScreen />,
} as const;
