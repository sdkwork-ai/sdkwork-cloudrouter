/**
 * Reads the edge-injected cashier bootstrap payload.
 *
 * Phase 3 of the cashier performance work renders the first cashier view into
 * the HTML document on the edge (amount, subject, allowed methods, deadline)
 * and embeds the same whitelisted view as JSON in an inert `<template>`. The
 * client consumes it before the first React render so the initial API round
 * trip is skipped. The payload is validated field-by-field so malformed or
 * foreign markup degrades to the normal client fetch instead of injecting
 * unexpected state.
 */
import type { StandaloneCashierView as AnonymousCashierView } from '@sdkwork/cloudrouter-h5-orders/standalone';

export const CASHIER_BOOTSTRAP_ELEMENT_ID = 'sdkwork-cashier-bootstrap';

export interface CashierBootstrapPayload {
  readonly view: AnonymousCashierView;
}

const ALLOWED_VIEW_FIELDS = [
  'orderId',
  'orderSn',
  'subject',
  'amount',
  'currencyCode',
  'expireTime',
  'status',
  'payable',
  'allowedMethods',
  'scene',
  'capabilityExpiresAt',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function parseView(value: unknown): AnonymousCashierView | null {
  if (!isRecord(value)) {
    return null;
  }
  if (typeof value.payable !== 'boolean' || typeof value.status !== 'string') {
    return null;
  }
  const allowedMethods = Array.isArray(value.allowedMethods)
    ? value.allowedMethods.filter((method): method is string => typeof method === 'string')
    : [];
  const view: Record<string, unknown> = {};
  for (const field of ALLOWED_VIEW_FIELDS) {
    if (!(field in value)) {
      continue;
    }
    const raw = value[field];
    if (field === 'allowedMethods') {
      view[field] = allowedMethods;
    } else if (field === 'payable') {
      view[field] = value.payable;
    } else if (typeof raw === 'string' || typeof raw === 'boolean') {
      view[field] = raw;
    }
  }
  // Fields optional in the wire contract stay optional; required keys are
  // filled with harmless defaults only when the server sent them as strings.
  return {
    ...view,
    orderId: optionalString(view.orderId) ?? '',
    orderSn: optionalString(view.orderSn) ?? '',
    status: value.status,
    payable: value.payable,
    allowedMethods,
  } as AnonymousCashierView;
}

export function parseCashierBootstrap(raw: string | null | undefined): CashierBootstrapPayload | null {
  const text = String(raw ?? '').trim();
  if (!text) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) {
    return null;
  }
  const view = parseView(parsed.view);
  return view ? { view } : null;
}

export function readCashierBootstrap(
  doc: Document | undefined = typeof document === 'undefined' ? undefined : document,
): CashierBootstrapPayload | null {
  if (!doc) {
    return null;
  }
  const element = doc.getElementById(CASHIER_BOOTSTRAP_ELEMENT_ID);
  return parseCashierBootstrap(element?.textContent);
}
