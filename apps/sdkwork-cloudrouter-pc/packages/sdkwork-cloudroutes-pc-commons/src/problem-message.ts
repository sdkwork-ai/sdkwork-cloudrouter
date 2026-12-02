import { isBlank, trim } from './sdkwork-utils.ts';

/**
 * Backend `ProblemDetail` shape as carried by SDK errors (`error.problem`),
 * including the sanitized interpolation `params` extension
 * (`I18N_SPEC.md` §9).
 */
export type SdkProblemDetailWithParams = {
  i18nKey?: string;
  code?: number | string;
  locale?: string;
  detail?: string;
  errors?: Array<{
    field?: string;
    i18nKey?: string;
    message?: string;
    params?: Record<string, string | number | boolean>;
  }>;
  params?: Record<string, string | number | boolean | string[]>;
  [key: string]: unknown;
};

/**
 * Minimal translation-function contract (`i18next.t`). Kept structural so this
 * package does not depend on an i18n runtime directly.
 */
export type ProblemMessageTranslate = (
  key: string,
  options?: { defaultValue?: string } & Record<string, unknown>,
) => string;

function readProblem(error: unknown): SdkProblemDetailWithParams | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  // The generated SDK throws `SdkError`, which exposes `problem`, `code` (its
  // own enum such as `CONFLICT`) and `httpStatus` side by side. Only `problem`
  // is authoritative; reading the wrapper's `code` would translate `CONFLICT`
  // into a nonexistent `errors.result.CONFLICT` key.
  const candidate = (error as { problem?: unknown }).problem;
  if (!candidate || typeof candidate !== 'object') {
    return undefined;
  }
  return candidate as SdkProblemDetailWithParams;
}

/**
 * A `ProblemDetail` flattened onto an `Error` by a host adapter.
 *
 * The generated SDK throws `SdkError` and preserves the whole payload in
 * `error.problem`, but the IAM SDK adapter (`unwrapIamSdkResponse`) collapses it
 * into `new Error(detail)` and drops every structured field. The numeric
 * platform `code` and `i18nKey` are what let a registration failure be named
 * precisely, so a host bridge re-attaches exactly those fields first.
 */
export type SdkErrorProblemFields = Pick<SdkProblemDetailWithParams, 'code' | 'i18nKey'> & {
  detail?: string;
};

const PROJECTED_PROBLEM_FIELDS = [
  'code',
  'i18nKey',
  'locale',
  'detail',
  'traceId',
  'operationId',
  'errors',
  'params',
] as const;

type ProjectedProblemField = (typeof PROJECTED_PROBLEM_FIELDS)[number];

/**
 * Attaches an original `ProblemDetail` to a rethrown error without disturbing
 * whatever the error already carries: an existing `problem` wins, and fields
 * the adapter already preserved are kept.
 */
export function attachSdkProblem<E extends Error>(
  error: E,
  problem: SdkProblemDetailWithParams | undefined,
): E {
  if (!problem) {
    return error;
  }
  const target = error as E & { problem?: SdkProblemDetailWithParams };
  if (target.problem) {
    return error;
  }
  const projected: Record<string, unknown> = {};
  for (const field of PROJECTED_PROBLEM_FIELDS) {
    const value = (problem as Record<string, unknown>)[field];
    if (value !== undefined && value !== null && value !== '') {
      projected[field] = value;
    }
  }
  if (Object.keys(projected).length > 0) {
    target.problem = projected as SdkProblemDetailWithParams;
  }
  return error;
}

function readProblemFromErrorFields(error: unknown): SdkProblemDetailWithParams | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const record = error as Record<string, unknown>;
  let problem: SdkProblemDetailWithParams | undefined;
  for (const field of PROJECTED_PROBLEM_FIELDS) {
    const value = record[field];
    if (value === undefined || value === null || value === '') {
      continue;
    }
    if (!isProjectedProblemField(field, value)) {
      continue;
    }
    problem ??= {};
    (problem as Record<string, unknown>)[field] = value;
  }
  return problem && Object.keys(problem).length > 0 ? problem : undefined;
}

function isProjectedProblemField(field: ProjectedProblemField, value: unknown): boolean {
  if (field === 'code') {
    // Only a real platform error code counts; a Node system error carries a
    // string `code` ("ECONNREFUSED") that must not be shown as `errors.result.*`.
    return typeof value === 'number'
      ? Number.isInteger(value) && value > 0
      : typeof value === 'string' && /^\d+$/.test(value.trim());
  }
  if (field === 'i18nKey' || field === 'detail' || field === 'traceId' || field === 'operationId' || field === 'locale') {
    return typeof value === 'string' && value.trim() !== '';
  }
  return typeof value === 'object';
}

export function readSdkProblem(error: unknown): SdkProblemDetailWithParams | undefined {
  return readProblem(error) ?? readProblemFromErrorFields(error);
}

function readErrorText(error: unknown): string {
  if (error instanceof Error) {
    return trim(error.message);
  }
  if (error && typeof error === 'object') {
    const candidate = (error as { message?: unknown }).message;
    if (typeof candidate === 'string') {
      return trim(candidate);
    }
  }
  return '';
}

function readParams(problem: SdkProblemDetailWithParams): Record<string, unknown> {
  if (!problem.params || typeof problem.params !== 'object') {
    return {};
  }
  return problem.params as Record<string, unknown>;
}

/**
 * Resolves the user-facing message for a backend problem
 * (`I18N_SPEC.md` §7): translate by `ProblemDetail.i18nKey` in the active
 * locale, fall back to the `errors.result.<code>` platform key, then to the
 * raw backend detail / error message as the safe display fallback.
 *
 * Interpolation `params` from the problem payload are passed to the key
 * template (`{{field}}`, `{{maxLength}}`, …).
 */
export function resolveProblemMessage(
  error: unknown,
  t: ProblemMessageTranslate,
  fallback: string,
): string {
  const problem = readSdkProblem(error);
  const errorText = readErrorText(error);
  const problemDetail = problem?.detail ? trim(problem.detail) : '';
  const rawMessage = !isBlank(problemDetail) ? problemDetail : errorText;
  const safeFallback = !isBlank(rawMessage) ? rawMessage : fallback;

  if (problem) {
    const params = readParams(problem);
    if (problem.i18nKey && !isBlank(problem.i18nKey)) {
      return t(problem.i18nKey, { defaultValue: safeFallback, ...params });
    }
    if (typeof problem.code === 'number' && Number.isInteger(problem.code)) {
      const platformKey = `errors.result.${problem.code}`;
      return t(platformKey, { defaultValue: safeFallback });
    }
    if (typeof problem.code === 'string' && !isBlank(problem.code)) {
      const platformKey = `errors.result.${problem.code}`;
      return t(platformKey, { defaultValue: safeFallback });
    }
  }

  // Legacy convention: backend messages that are themselves i18n keys
  // (e.g. `console.gateway.states.*`) are translated when the catalog knows
  // them, otherwise the raw text is shown.
  if (rawMessage.includes('.') && /^[a-z][a-z0-9.-]*$/i.test(rawMessage)) {
    const translated = t(rawMessage, { defaultValue: safeFallback });
    if (translated !== rawMessage) {
      return translated;
    }
  }
  return safeFallback;
}

/**
 * Resolves a message when only an error object is available and the caller
 * supplies its own translation function — convenience for error boundaries
 * that already hold a `t` instance.
 */
export function getLoadErrorMessageI18n(
  error: unknown,
  fallback: string,
  t: ProblemMessageTranslate,
): string {
  return resolveProblemMessage(error, t, fallback);
}
