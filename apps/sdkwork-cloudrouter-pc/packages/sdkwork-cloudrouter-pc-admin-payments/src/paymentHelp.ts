import type { AdminResourceHelpContent } from '@sdkwork/cloudroutes-pc-commons';
import type { PaymentTranslate } from './paymentFormat';

/**
 * Builds a help panel from the `admin.commerce.payments.help.<prefix>.*` keys.
 *
 * Shared by the payment resource tabs and the standalone payment-settings
 * pages so every payment page exposes the same "How to use" affordance.
 */
export function sectionHelp(
  t: PaymentTranslate,
  prefix: string,
  stepCount: number,
  noteCount: number,
): AdminResourceHelpContent {
  return {
    title: t(`admin.commerce.payments.help.${prefix}.title`),
    description: t(`admin.commerce.payments.help.${prefix}.desc`),
    steps: Array.from({ length: stepCount }, (_, index) => t(`admin.commerce.payments.help.${prefix}.step${index + 1}`)),
    notes: Array.from({ length: noteCount }, (_, index) => t(`admin.commerce.payments.help.${prefix}.note${index + 1}`)),
  };
}
