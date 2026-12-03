import { useEffect, useState } from 'react';
import { backendUserDisplayName, readCachedUserDisplayName } from './userDirectoryService';

/**
 * 行级用户展示名：命中原有缓存立即返回，未命中时向用户目录请求一次。
 * 目录不可用或缺少权限时返回 `null`，由调用方回退展示用户 ID。
 */
export function useUserDisplayName(userId: string): string | null {
  const normalized = userId.trim();
  const [displayName, setDisplayName] = useState<string | null>(() => readCachedUserDisplayName(normalized));

  useEffect(() => {
    if (!normalized) {
      setDisplayName(null);
      return;
    }
    const cached = readCachedUserDisplayName(normalized);
    if (cached !== null) {
      setDisplayName(cached);
      return;
    }
    let cancelled = false;
    setDisplayName(null);
    void backendUserDisplayName(normalized).then((resolved) => {
      if (!cancelled) {
        setDisplayName(resolved);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [normalized]);

  return displayName;
}
