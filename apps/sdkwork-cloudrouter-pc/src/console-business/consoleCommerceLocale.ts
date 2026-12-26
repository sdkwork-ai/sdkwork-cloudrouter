/**
 * Locale normalization for the console commerce host.
 *
 * The hosted commerce packages all resolve two locales (`zh-CN` and `en-US`)
 * with the same rule. Keeping the normalizers local avoids importing the
 * whole wallet/membership/subscription/order/coupon package barrels from the
 * console business host mount, which is part of the portal entry graph.
 */
export function normalizeSdkworkWalletLocale(locale?: string | null): 'zh-CN' | 'en-US' {
  return String(locale || '').trim().toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US';
}

export function normalizeSdkworkMembershipLocale(locale?: string | null): 'zh-CN' | 'en-US' {
  return String(locale || '').trim().toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US';
}

export function normalizeSdkworkSubscriptionLocale(locale?: string | null): 'zh-CN' | 'en-US' {
  return String(locale || '').trim().toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US';
}

export function normalizeSdkworkOrderLocale(locale?: string | null): 'zh-CN' | 'en-US' {
  return String(locale || '').trim().toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US';
}

export function normalizeSdkworkCouponLocale(locale?: string | null): 'zh-CN' | 'en-US' {
  return String(locale || '').trim().toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US';
}

export function resolveConsoleCommerceLocale(language: string | undefined): string {
  return language ?? 'en';
}

export function resolveConsoleWalletLocale(language: string | undefined): string {
  return normalizeSdkworkWalletLocale(language);
}

export function resolveConsoleMembershipLocale(language: string | undefined): string {
  return normalizeSdkworkMembershipLocale(language);
}

export function resolveConsoleSubscriptionLocale(language: string | undefined): string {
  return normalizeSdkworkSubscriptionLocale(language);
}

export function resolveConsoleOrderLocale(language: string | undefined): string {
  return normalizeSdkworkOrderLocale(language);
}

export function resolveConsoleCouponLocale(language: string | undefined): string {
  return normalizeSdkworkCouponLocale(language);
}
