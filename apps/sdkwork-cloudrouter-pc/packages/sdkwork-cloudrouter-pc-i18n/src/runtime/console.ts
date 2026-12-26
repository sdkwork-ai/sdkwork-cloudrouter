import { sdkworkSubscriptionCheckoutI18nBundle } from '@sdkwork/membership-pc-subscription/catalog';
import { hardwareConsoleMessages } from '@sdkwork/cloudrouter-pc-console-hardware/i18n';
import { vmInstancesConsoleMessages } from '@sdkwork/cloudrouter-pc-console-vm-instances/i18n';
import { consoleAccountMessages } from '../resources/console/account.ts';
import { consoleApiKeysMessages } from '../resources/console/api-keys.ts';
import { consoleBillingMessages } from '../resources/console/billing.ts';
import { cloudRouterCashierMessages } from '../resources/console/cashier.ts';
import { consoleCoreMessages } from '../resources/console/core.ts';
import { consoleDashboardMessages } from '../resources/console/dashboard.ts';
import { consoleGatewayMessages } from '../resources/console/gateway.ts';
import { consoleMembershipsMessages } from '../resources/console/memberships.ts';
import { consoleMessagesMessages } from '../resources/console/messages.ts';
import { consoleOrderSubjectMessages } from '../resources/console/order-subjects.ts';
import { consoleRechargeMessages } from '../resources/console/recharge.ts';
import { consoleSettingsMessages } from '../resources/console/settings.ts';
import { consoleSettlementsMessages } from '../resources/console/settlements.ts';
import { consoleTokenPlanTeamMessages } from '../resources/console/token-plan-team.ts';
import { consoleUsageMessages } from '../resources/console/usage.ts';

/** User-console, cashier and token-plan copy; loaded only on those routes. */
export const consoleI18nBundles = [
  hardwareConsoleMessages,
  vmInstancesConsoleMessages,
  consoleAccountMessages,
  consoleApiKeysMessages,
  consoleBillingMessages,
  cloudRouterCashierMessages,
  consoleCoreMessages,
  consoleDashboardMessages,
  consoleGatewayMessages,
  consoleMembershipsMessages,
  consoleMessagesMessages,
  consoleOrderSubjectMessages,
  consoleRechargeMessages,
  consoleSettingsMessages,
  consoleSettlementsMessages,
  consoleTokenPlanTeamMessages,
  consoleUsageMessages,
  sdkworkSubscriptionCheckoutI18nBundle,
] as const;
