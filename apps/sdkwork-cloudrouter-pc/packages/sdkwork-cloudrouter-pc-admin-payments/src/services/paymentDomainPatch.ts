import type { NotifyDomain } from '@sdkwork/cloudrouter-pc-admin-core/sdk';

/** The only fields the callback-domain row actions change. */
export interface NotifyDomainRowPatch {
  isDefault?: boolean;
  status?: 'active' | 'inactive';
}

/**
 * Builds the body for the callback-domain PATCH.
 *
 * The backend treats PATCH as a full-row upsert: every omitted field falls back
 * to a default (protocol `https`, hostname `""`, status `active`). A half body
 * such as `{ isDefault: true }` therefore blanks the hostname and is rejected,
 * so the whole current row is sent with only the requested change applied.
 */
export function buildNotifyDomainUpdateRequest(
  domain: NotifyDomain,
  patch: NotifyDomainRowPatch,
): {
  protocol: NotifyDomain['protocol'];
  hostname: string;
  port: number | null;
  isDefault: boolean;
  status: NotifyDomain['status'];
  sortOrder: number;
} {
  return {
    protocol: domain.protocol,
    hostname: domain.hostname,
    port: domain.port ?? null,
    isDefault: patch.isDefault ?? domain.isDefault,
    status: patch.status ?? domain.status,
    sortOrder: domain.sortOrder ?? 0,
  };
}
