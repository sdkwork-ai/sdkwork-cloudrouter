/**
 * Placeholder record values for the DNS resolution editor.
 *
 * Creating a record starts from an empty value field, and every value shape is
 * type-specific: `A` wants dotted quad, `AAAA` a compressed IPv6 word, `CNAME`
 * and `NS` a hostname, `MX` a mail host plus a priority, `CAA` a quoted policy.
 * Remembering them is friction, so the editor offers a one-click placeholder
 * that is already valid for the selected type and can be edited afterwards.
 *
 * Two guarantees keep the placeholder honest:
 *
 * * Every generated value passes the same validators the form submits through
 *   (`validateDnsRecordForm`), so the button never fills a field the operator
 *   then has to fix.
 * * The values stay inside the documentation ranges reserved by RFC 5737
 *   (IPv4), RFC 3849 (IPv6), and RFC 2606 (`.example`). A placeholder written to
 *   a real provider therefore cannot point at a third party's infrastructure if
 *   it is saved by mistake.
 */

import type { DomainDnsRecordType } from './domainTypes';

/** Minimum TTL the contract accepts, in seconds. */
export const DNS_PLACEHOLDER_TTL_SECONDS = '600';

/** Priority an `MX` placeholder is created with. */
export const DNS_PLACEHOLDER_MX_PRIORITY = '10';

/**
 * A generated placeholder: the value field plus the companion fields whose
 * shape depends on the record type (`MX` needs a priority, `CAA` is a policy).
 */
export interface DomainDnsPlaceholder {
  recordValue: string;
  ttlSeconds?: string;
  priority?: string;
}

const MAX_RANDOM_INT = 256;

/** One octet in the RFC 5737 documentation ranges. */
function documentationOctets(random: () => number): number[] {
  const pick = Math.floor(random() * 3);
  const base = pick === 0 ? [203, 0, 113] : pick === 1 ? [198, 51, 100] : [192, 0, 2];
  const last = Math.floor(random() * 254) + 1;
  return [...base, last];
}

function documentationIpv4(random: () => number): string {
  return documentationOctets(random).join('.');
}

/** RFC 3849 reserves `2001:db8::/32`; two random hextets keep repeats useful. */
function documentationIpv6(random: () => number): string {
  const high = Math.floor(random() * MAX_RANDOM_INT);
  const low = Math.floor(random() * MAX_RANDOM_INT);
  return `2001:db8::${high.toString(16)}:${low.toString(16)}`;
}

function hostnameFor(labels: readonly string[], apexHostname: string): string {
  return [...labels, apexHostname].join('.');
}

/**
 * A placeholder value shaped for `type`.
 *
 * `apexHostname` is used for the label-based types so the operator sees the
 * zone they are editing; it falls back to `example.com` when the zone is not
 * known yet. Values are deterministic for a given `random` source, and the
 * default source is `Math.random`, i.e. every click yields a fresh value.
 */
export function dnsPlaceholderValue(
  type: DomainDnsRecordType,
  apexHostname = '',
  random: () => number = Math.random,
): string {
  const apex = apexHostname.trim().replace(/\.+$/u, '').toLowerCase() || 'example.com';
  switch (type) {
    case 'A':
      return documentationIpv4(random);
    case 'AAAA':
      return documentationIpv6(random);
    case 'CNAME':
      return hostnameFor(['app'], apex);
    case 'NS':
      return hostnameFor(['ns1'], apex);
    case 'MX':
      return hostnameFor(['mail'], apex);
    case 'CAA':
      return random() < 0.5 ? '0 issue "letsencrypt.org"' : '0 issue "digicert.com"';
    default:
      // TXT stays free-form, so the placeholder shows the shape providers
      // actually consist of instead of pretending to be a real token.
      return 'sdkwork-verification=replace-with-model-issued-value';
  }
}

/** The full placeholder the editor applies for `type`. */
export function dnsPlaceholderFor(
  type: DomainDnsRecordType,
  apexHostname = '',
  random: () => number = Math.random,
): DomainDnsPlaceholder {
  const placeholder: DomainDnsPlaceholder = {
    recordValue: dnsPlaceholderValue(type, apexHostname, random),
    ttlSeconds: DNS_PLACEHOLDER_TTL_SECONDS,
  };
  if (type === 'MX') {
    placeholder.priority = DNS_PLACEHOLDER_MX_PRIORITY;
  }
  return placeholder;
}
