import { MARKETING_EMPTY_VALUE } from '../marketingService';
import { useUserDisplayName } from '../useUserDirectory';
import { MarketingIdentityCell } from './MarketingIdentityCell';

/**
 * 用户列：用户名称在上、用户 ID 在下。
 * 用户目录不可用（未授权/不可达）时退回只显示用户 ID，不阻塞列表。
 */
export function UserIdentityCell({ userId }: { userId: string }) {
  const identifier = String(userId ?? '').trim();
  const displayName = useUserDisplayName(identifier);
  if (!identifier) {
    return <>{MARKETING_EMPTY_VALUE}</>;
  }
  return <MarketingIdentityCell primary={displayName} secondary={identifier} />;
}
