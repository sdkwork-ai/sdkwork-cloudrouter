import type { CreateTestPaymentCommand } from '@sdkwork/cloudrouter-pc-admin-core/sdk';

/**
 * One cent expressed in integer minor units. The command contract requires a
 * non-negative integer minor-unit string (`^[0-9]+$`); sending `"0.01"` is
 * rejected before any provider call, so every test payment failed.
 */
export const ONE_CENT_MINOR_UNITS = '1';

export interface CreateTestPaymentInput {
  methodKey: string;
  currencyCode: string;
  /** UI field names: `openid` / `client_ip` / `buyer_id`. */
  payerIdentity?: Record<string, string | undefined>;
}

/**
 * Builds the one-cent test-payment command from the dialog state.
 *
 * Payer inputs are mapped to the wire names (`clientIp`, `buyerId`) and empty
 * values are dropped so the backend does not receive blank identity fields.
 */
export function buildCreateTestPaymentCommand(
  input: CreateTestPaymentInput,
): CreateTestPaymentCommand {
  const identity = input.payerIdentity ?? {};
  const payerIdentity = {
    openid: identity.openid?.trim() || undefined,
    clientIp: identity.client_ip?.trim() || undefined,
    buyerId: identity.buyer_id?.trim() || undefined,
  };
  const hasPayerIdentity = Object.values(payerIdentity).some(Boolean);
  return {
    methodKey: input.methodKey,
    amount: ONE_CENT_MINOR_UNITS,
    currencyCode: input.currencyCode,
    ...(hasPayerIdentity ? { payerIdentity } : {}),
  };
}
