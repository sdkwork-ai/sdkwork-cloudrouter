import type { DomainDnsRecord, DomainHostname } from './domainTypes';
import { verificationFileServedAt } from './domainVerificationPlatforms';
import type { DomainVerificationFilePlatform } from './domainTypes';

/** An exact owner in this zone, never a suffix or wildcard match. */
export function verificationOwner(apex: string, subdomain: string): string {
  const root = apex.trim().replace(/\.+$/u, '').toLowerCase();
  const suffix = `.${root}`;
  let local = subdomain.trim().replace(/\.+$/u, '').toLowerCase();
  if (!root) return local;
  if (local === root) return root;
  if (local.endsWith(suffix)) local = local.slice(0, -suffix.length);
  return local === '@' ? root : `${local}.${root}`;
}

/** Only valid, non-empty labels in the configured apex, no wildcard or nested apex. */
export function isZoneExactHostname(apex: string, hostname: string): boolean {
  const root = apex.trim().replace(/\.+$/u, '').toLowerCase();
  const normalized = hostname.trim().replace(/\.+$/u, '').toLowerCase();
  const local = normalized === root ? '' : normalized.endsWith(`.${root}`) ? normalized.slice(0, -root.length - 1) : normalized;
  return Boolean(root) && local.length > 0 && local.length <= 63 && local !== root
    && local !== '*' && !local.includes('*')
    && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(local);
}

export function txtProofMatches(record: DomainDnsRecord, proof: { hostname: string; name: string; value: string }): boolean {
  const name = record.recordName.toLowerCase().replace(/\.+$/u, '');
  const expected = proof.name.toLowerCase().replace(/\.+$/u, '');
  return expected.endsWith('.' + proof.hostname.toLowerCase()) && record.recordType === 'TXT'
    && record.recordStatus !== 'DISABLED' && name === expected && record.recordValue === proof.value;
}

export function verificationPublicUrlForScope(
  fileId: string,
  fileName: string,
  files: readonly { id: string; hostnameId?: string }[],
  hostnames: readonly Pick<DomainHostname, 'id' | 'hostname'>[],
  apex: string,
): string {
  const bound = hostnames.find(host => host.id === files.find(file => file.id === fileId)?.hostnameId);
  return verificationFileServedAt(bound?.hostname, apex, fileName);
}

export function ownsVerificationChallenge(platform: DomainVerificationFilePlatform): boolean {
  return platform === 'WECHAT_OFFICIAL_ACCOUNT' || platform === 'WECHAT_MINI_PROGRAM';
}
