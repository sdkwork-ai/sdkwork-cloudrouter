import type { SdkworkConsoleLocale } from './locale.js';
import { ordersMessages as zhCnOrdersMessages } from './i18n/zh-CN/cloudrouter/commerce/orders.js';
import { ordersMessages as enUsOrdersMessages } from './i18n/en-US/cloudrouter/commerce/orders.js';

/**
 * Order/cashier-only message catalog.
 *
 * The order surfaces and the standalone cashier entry only render `orders.*`
 * copy. Importing the full console registry would pull every console capability
 * fragment and both locales into the cashier bundle, so the focused entry uses
 * this fragment-only view instead.
 */
export const CLOUDROUTER_ORDER_MESSAGES = {
  'zh-CN': zhCnOrdersMessages,
  'en-US': enUsOrdersMessages,
} as const satisfies Record<SdkworkConsoleLocale, Record<string, string>>;

export function resolveCloudRouterOrderMessages(
  locale: SdkworkConsoleLocale,
): Record<string, string> {
  return CLOUDROUTER_ORDER_MESSAGES[locale] ?? CLOUDROUTER_ORDER_MESSAGES['zh-CN'];
}
