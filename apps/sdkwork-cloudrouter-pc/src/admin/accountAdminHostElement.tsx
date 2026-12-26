import { lazy, type ComponentType } from 'react';

function lazyScreen(exportName: string): ComponentType {
  return lazy(async () => {
    const module = await import('./accountAdminScreens.tsx');
    return { default: module[exportName as keyof typeof module] as ComponentType };
  });
}

const AccountOverviewAdminScreen = lazyScreen('AccountOverviewAdminScreen');
const AccountDirectoryAdminScreen = lazyScreen('AccountDirectoryAdminScreen');
const AccountLedgerAdminScreen = lazyScreen('AccountLedgerAdminScreen');
const AccountAllowancesAdminScreen = lazyScreen('AccountAllowancesAdminScreen');
const AccountReservationsAdminScreen = lazyScreen('AccountReservationsAdminScreen');
const AccountAdjustmentsAdminScreen = lazyScreen('AccountAdjustmentsAdminScreen');
const AccountPolicyAdminScreen = lazyScreen('AccountPolicyAdminScreen');
const AccountSimulateAdminScreen = lazyScreen('AccountSimulateAdminScreen');
const AccountOperationsAdminScreen = lazyScreen('AccountOperationsAdminScreen');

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
