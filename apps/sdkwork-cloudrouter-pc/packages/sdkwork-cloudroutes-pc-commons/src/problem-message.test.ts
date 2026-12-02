import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attachSdkProblem,
  resolveProblemMessage,
  type ProblemMessageTranslate,
} from './problem-message.ts';

/** Catalog stub mirroring i18next: known keys resolve, unknown keys return defaultValue. */
function createTranslate(catalog: Record<string, string>): ProblemMessageTranslate {
  return (key, options = {}) => {
    const template = catalog[key];
    if (template === undefined) {
      return options.defaultValue ?? key;
    }
    return template.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, name) => {
      const value = options[name];
      return value === undefined || value === null ? '' : String(value);
    });
  };
}

function problemError(problem: unknown): Error {
  return Object.assign(new Error('fallback raw message'), { problem });
}

test('translates by specific i18nKey with params', () => {
  const t = createTranslate({
    'validation.common.field.required': '{{field}} 为必填项',
  });
  const error = problemError({
    code: 40001,
    i18nKey: 'validation.common.field.required',
    params: { field: 'supplierName' },
    detail: 'supplierName is required',
  });
  assert.equal(resolveProblemMessage(error, t, 'fallback'), 'supplierName 为必填项');
});

test('falls back to errors.result.<code> when no specific key', () => {
  const t = createTranslate({
    'errors.result.40401': '请求的资源不存在',
  });
  const error = problemError({
    code: 40401,
    detail: 'The requested resource was not found',
  });
  assert.equal(resolveProblemMessage(error, t, 'fallback'), '请求的资源不存在');
});

test('falls back to raw backend detail when key unknown', () => {
  const t = createTranslate({});
  const error = problemError({
    code: 40003,
    i18nKey: 'validation.unknown.key',
    detail: 'page must be greater than or equal to 1',
  });
  assert.equal(resolveProblemMessage(error, t, 'fallback'), 'page must be greater than or equal to 1');
});

test('falls back to caller fallback when error has no message', () => {
  const t = createTranslate({});
  assert.equal(resolveProblemMessage(new Error(''), t, '本地回退'), '本地回退');
  assert.equal(resolveProblemMessage(undefined, t, '本地回退'), '本地回退');
});

test('translates legacy dotted message keys from the catalog', () => {
  const t = createTranslate({
    'console.gateway.states.loadErrorFallback': '网关追踪加载失败',
  });
  const error = new Error('console.gateway.states.loadErrorFallback');
  assert.equal(resolveProblemMessage(error, t, 'fallback'), '网关追踪加载失败');
});

test('keeps non-catalog dotted messages as-is', () => {
  const t = createTranslate({});
  const error = new Error('console.gateway.unknownKey');
  assert.equal(resolveProblemMessage(error, t, 'fallback'), 'console.gateway.unknownKey');
});

test('handles string codes', () => {
  const t = createTranslate({
    'errors.result.40001': '请求参数校验失败',
  });
  const error = problemError({ code: '40001', detail: 'invalid' });
  assert.equal(resolveProblemMessage(error, t, 'fallback'), '请求参数校验失败');
});

/**
 * A registration failure reaches the auth surface as an `Error` whose message is
 * the backend detail, with the ProblemDetail projected onto the error itself
 * (the IAM SDK adapter flattens the envelope). The numeric platform code must
 * still drive translation; otherwise a taken account name renders as the
 * generic `errors.result.40901` conflict copy in the screenshot under review.
 */
test('translates a projected numeric code carried on the error itself', () => {
  const t = createTranslate({
    'errors.result.40901': '请求与当前资源状态冲突',
  });
  const error = Object.assign(new Error('account already exists'), {
    code: 40901,
    i18nKey: 'errors.result.40901',
  });
  assert.equal(resolveProblemMessage(error, t, 'fallback'), '请求与当前资源状态冲突');
});

test('prefers a specific projected i18nKey over the platform code key', () => {
  const t = createTranslate({
    'iam.account.alreadyExists': '该账号已存在，请直接登录',
    'errors.result.40901': '请求与当前资源状态冲突',
  });
  const error = Object.assign(new Error('account already exists'), {
    code: 40901,
    i18nKey: 'iam.account.alreadyExists',
  });
  assert.equal(resolveProblemMessage(error, t, 'fallback'), '该账号已存在，请直接登录');
});

test('ignores a non-numeric system error code', () => {
  const t = createTranslate({ 'errors.result.ECONNREFUSED': '不该命中' });
  const error = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
  assert.equal(resolveProblemMessage(error, t, '本地回退'), 'connect ECONNREFUSED');
});

/**
 * `unwrapIamSdkResponse` rethrows `new Error(detail)`, discarding the
 * ProblemDetail the generated `SdkError` carried. The registration bridge
 * re-attaches it, and that is what makes the 40901 conflict copy specific.
 */
test('re-attached problem restores translation of an adapter-flattened error', () => {
  const t = createTranslate({
    'errors.result.40901': '该账号已存在，请直接登录',
  });
  const flattened = new Error('account already exists');
  const restored = attachSdkProblem(flattened, {
    code: 40901,
    detail: 'account already exists',
    i18nKey: 'errors.result.40901',
    traceId: 'trace-1',
  });
  assert.equal(restored, flattened, 'the original error instance is preserved');
  assert.equal(resolveProblemMessage(restored, t, 'fallback'), '该账号已存在，请直接登录');
});

test('does not overwrite a problem the error already carries', () => {
  const t = createTranslate({
    'errors.result.40901': '冲突',
    'errors.result.40001': '参数错误',
  });
  const error = Object.assign(new Error('invalid'), { problem: { code: 40001, detail: 'invalid' } });
  attachSdkProblem(error, { code: 40901, detail: 'account already exists' });
  assert.equal(resolveProblemMessage(error, t, 'fallback'), '参数错误');
});

test('leaves the error untouched when there is no problem to attach', () => {
  const error = new Error('connect ECONNREFUSED');
  assert.equal(attachSdkProblem(error, undefined), error);
  assert.equal((error as { problem?: unknown }).problem, undefined);
});
