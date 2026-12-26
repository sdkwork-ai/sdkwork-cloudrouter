import type { SdkworkConsoleLocale } from '@sdkwork/cloudrouter-h5-i18n/locale';
import { resolveCloudRouterOrderMessages } from '@sdkwork/cloudrouter-h5-i18n/orders';

export type StandaloneCashierTranslate = (
  key: string,
  defaultValue?: string,
  variables?: Record<string, string | number>,
) => string;

/**
 * Minimal translator over the order/cashier message fragment only.
 *
 * Interpolates `{{name}}` variables so the countdown copy matches the
 * react-i18next behavior without shipping i18next in the standalone entry.
 */
export function createStandaloneCashierTranslator(
  locale: SdkworkConsoleLocale,
): StandaloneCashierTranslate {
  const messages = resolveCloudRouterOrderMessages(locale);
  const fallback = resolveCloudRouterOrderMessages('zh-CN');
  return (key, defaultValue, variables) => {
    let message = messages[key] ?? fallback[key] ?? defaultValue ?? key;
    if (variables) {
      for (const [name, value] of Object.entries(variables)) {
        message = message.replaceAll(`{{${name}}}`, String(value));
      }
    }
    return message;
  };
}
