import {
  ensureSdkworkApiSuccess,
  getCloudRouterBackendSdkClient,
  isRecord,
  optionalBoundedPositiveInteger,
  optionalPositiveInteger,
  pruneUndefinedQueryParams,
  readApiRecord,
  readRequiredApiItems,
  readDecimalString,
  readRequiredNonNegativeInt64String,
  readRequiredString,
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

const MAX_RECORD_LOG_PAGE_SIZE = 200;
const MAX_RECORD_LOG_FILTER_LENGTH = 128;
const MAX_RECORD_ATTRIBUTION_FILTER_LENGTH = 64;
const MAX_RECORD_LOG_CURSOR_LENGTH = 512;
const MAX_SEAT_SUMMARY_BATCH_IDS = 100;

type RecordLogFilters = Record<string, unknown>;
type LogRecordStatus = 'success' | 'error';
type LogHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';

export interface LogRecord {
  id: string;
  user: string;
  gatewayRequestId: string;
  time: string;
  tokenName: string;
  group: string;
  type: string;
  model: string;
  providerNativeModel: string;
  requestedModelCatalogKey: string;
  regionCode: string;
  status: LogRecordStatus;
  httpStatus: number;
  httpMethod: LogHttpMethod;
  errorCode: string;
  errorType: string;
  errorMessage: string;
  totalTime: string;
  ttft: string;
  isStream: boolean;
  inputTokens: string;
  cacheReadTokens: string;
  outputTokens: string;
  cost: string;
  currency: string;
  points: string;
  originalCurrencyAmount: string;
  originalCurrencyCode: string;
  multiplier: string;
  baseInputPrice: string;
  baseOutputPrice: string;
  cacheReadPrice: string;
  unitSize: string;
  /** Configured Token Bank points per major unit of the record's currency. */
  pointsPerUnit?: string;
  path: string;
  reasoningEffort: string;
  ip: string;
  userAgent: string;
  membershipSubscriptionId: string;
  membershipSeatAssignmentId: string;
  membershipSeatNo: string;
  membershipSubscriptionStatus: string;
  organizationMemberId: string;
}

export interface SeatRecordCost {
  currency: string;
  amount: string;
}

export interface SeatRecordSummary {
  seatId: string;
  enterpriseOrderId?: string;
  requestCount: string;
  inputTokens: string;
  cacheReadTokens: string;
  outputTokens: string;
  totalTokens: string;
  points: string;
  costs: SeatRecordCost[];
  firstRequestAt?: string;
  lastRequestAt?: string;
  resolvedSeatRequestCount: string;
  unresolvedSeatRequestCount: string;
}

export interface SeatRecordSummaryFilters {
  readonly seatId?: unknown;
  readonly membershipSeatAssignmentId?: unknown;
  readonly enterpriseOrderId?: unknown;
  readonly user?: unknown;
  readonly organizationMemberId?: unknown;
}

export interface SeatRecordSummaryBatchFilters {
  readonly membershipSeatAssignmentIds: readonly unknown[];
  readonly enterpriseOrderId?: unknown;
}

export class RecordService {
  static async fetchLogs(
    filters: RecordLogFilters = {},
  ): Promise<{ logs: LogRecord[]; hasMore: boolean; nextCursor?: string }> {
    const result = await getCloudRouterBackendSdkClient().system.records.list(toRecordLogQueryParams(filters));
    ensureSdkworkApiSuccess(result, 'Failed to fetch backend logs');
    const data = readApiRecord(result);
    const logs = readRequiredApiItems(result, 'Failed to fetch backend logs', ['logs', 'items', 'records', 'list'])
      .map(normalizeLogRecord);
    const pageInfo = readRequiredRecord(data.pageInfo, 'Backend log pageInfo is required');
    const nextCursor = typeof pageInfo.nextCursor === 'string' && pageInfo.nextCursor ? pageInfo.nextCursor : undefined;
    return {
      logs,
      hasMore: pageInfo.hasMore === true,
      nextCursor,
    };
  }

  static async fetchSeatSummary(filters: SeatRecordSummaryFilters = {}): Promise<SeatRecordSummary> {
    const params = buildSeatRecordSummaryParams(filters);
    const result = await getCloudRouterBackendSdkClient().system.records.summary.retrieve(params);
    ensureSdkworkApiSuccess(result, 'Failed to fetch seat record summary');
    return normalizeSeatRecordSummary(readApiRecord(result));
  }

  static async fetchSeatSummaries(
    filters: SeatRecordSummaryBatchFilters,
  ): Promise<SeatRecordSummary[]> {
    const params = buildSeatRecordSummaryBatchParams(filters);
    const result = await getCloudRouterBackendSdkClient().system.records.seatSummaries.list(params);
    ensureSdkworkApiSuccess(result, 'Failed to fetch seat record summaries');
    const data = readApiRecord(result);
    if (!Array.isArray(data.items)) {
      throw new Error('Seat record summary items are required');
    }
    const summaries = data.items.map((value) => normalizeSeatRecordSummary(
      readRequiredRecord(value, 'Seat record summary is required'),
    ));
    const requested = new Set(params.membershipSeatAssignmentIds);
    if (
      summaries.length !== requested.size
      || summaries.some((summary) => !requested.has(summary.seatId))
    ) {
      throw new Error('Seat record summary batch does not match the requested seats');
    }
    return summaries;
  }
}

export function buildSeatRecordSummaryBatchParams(filters: SeatRecordSummaryBatchFilters): {
  membershipSeatAssignmentIds: string[];
  enterpriseOrderId?: string;
} {
  if (!Array.isArray(filters.membershipSeatAssignmentIds)) {
    throw new Error('membershipSeatAssignmentIds must be an array');
  }
  const membershipSeatAssignmentIds: string[] = [];
  for (const raw of filters.membershipSeatAssignmentIds) {
    const id = optionalAttributionId(raw, 'membershipSeatAssignmentIds');
    if (id === undefined) {
      throw new Error('membershipSeatAssignmentIds must contain non-empty seat assignment ids');
    }
    if (!/^[\x21-\x7E]+$/.test(id)) {
      throw new Error('membershipSeatAssignmentIds values must be visible ASCII and at most 64 characters');
    }
    if (!membershipSeatAssignmentIds.includes(id)) {
      membershipSeatAssignmentIds.push(id);
    }
  }
  if (membershipSeatAssignmentIds.length === 0) {
    throw new Error('membershipSeatAssignmentIds is required');
  }
  if (membershipSeatAssignmentIds.length > MAX_SEAT_SUMMARY_BATCH_IDS) {
    throw new Error(`membershipSeatAssignmentIds accepts at most ${MAX_SEAT_SUMMARY_BATCH_IDS} ids`);
  }
  const enterpriseOrderId = optionalAttributionId(filters.enterpriseOrderId, 'enterpriseOrderId');
  return {
    membershipSeatAssignmentIds,
    ...(enterpriseOrderId === undefined ? {} : { enterpriseOrderId }),
  };
}

export function buildSeatRecordSummaryParams(filters: SeatRecordSummaryFilters): {
  seatId?: string;
  membershipSeatAssignmentId?: string;
  user?: string;
  enterpriseOrderId?: string;
  organizationMemberId?: string;
} {
  const seatId = optionalAttributionId(filters.seatId, 'seatId');
  const membershipSeatAssignmentId = optionalAttributionId(
    filters.membershipSeatAssignmentId,
    'membershipSeatAssignmentId',
  );
  if (!seatId && !membershipSeatAssignmentId) {
    throw new Error('seatId or membershipSeatAssignmentId is required');
  }
  const user = optionalVisibleAsciiText(filters.user, 'user');
  const enterpriseOrderId = optionalAttributionId(filters.enterpriseOrderId, 'enterpriseOrderId');
  const organizationMemberId = optionalAttributionId(
    filters.organizationMemberId,
    'organizationMemberId',
  );
  return {
    ...(seatId === undefined ? {} : { seatId }),
    ...(membershipSeatAssignmentId === undefined ? {} : { membershipSeatAssignmentId }),
    ...(user === undefined ? {} : { user }),
    ...(enterpriseOrderId === undefined ? {} : { enterpriseOrderId }),
    ...(organizationMemberId === undefined ? {} : { organizationMemberId }),
  };
}

function toRecordLogQueryParams(filters: RecordLogFilters = {}): Record<string, string | number> {
  const pageSize = optionalBoundedPositiveInteger(filters.pageSize, 'pageSize', MAX_RECORD_LOG_PAGE_SIZE);

  return pruneUndefinedQueryParams({
    cursor: optionalCursor(filters.cursor),
    pageSize,
    user: optionalVisibleAsciiText(filters.user, 'user'),
    token: optionalVisibleAsciiText(filters.token, 'token'),
    model: optionalVisibleAsciiText(filters.model, 'model'),
    seatId: optionalAttributionId(filters.seatId, 'seatId'),
    enterpriseOrderId: optionalAttributionId(filters.enterpriseOrderId, 'enterpriseOrderId'),
    membershipSeatAssignmentId: optionalAttributionId(filters.membershipSeatAssignmentId, 'membershipSeatAssignmentId'),
    organizationMemberId: optionalAttributionId(filters.organizationMemberId, 'organizationMemberId'),
  });
}

function optionalCursor(value: unknown): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new Error('cursor must be a string');
  }
  const normalized = value.trim();
  if (!normalized) {
    return undefined;
  }
  if (normalized.length > MAX_RECORD_LOG_CURSOR_LENGTH) {
    throw new Error(`cursor must be at most ${MAX_RECORD_LOG_CURSOR_LENGTH} characters`);
  }
  return normalized;
}

function optionalVisibleAsciiText(value: unknown, fieldName: string): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new Error(`${fieldName} must be a string`);
  }
  const normalized = value.trim();
  if (!normalized) {
    return undefined;
  }
  if (
    normalized.length > MAX_RECORD_LOG_FILTER_LENGTH ||
    !Array.from(normalized).every((character) => {
      const code = character.charCodeAt(0);
      return code >= 0x20 && code <= 0x7e;
    })
  ) {
    throw new Error(`${fieldName} must be visible ASCII and at most ${MAX_RECORD_LOG_FILTER_LENGTH} characters`);
  }
  return normalized;
}

function normalizeLogRecord(value: unknown): LogRecord {
  const item = readRequiredRecord(value, 'Log record is required');
  const model = readRequiredString(item, 'model', 'Log model is required');
  const httpStatus = readOptionalNonNegativeNumber(item, 'httpStatus');
  const errorCode = readOptionalString(item, 'errorCode');
  const errorType = readOptionalString(item, 'errorType');
  const errorMessage = readOptionalString(item, 'errorMessage');
  const inputTokens = readRequiredNonNegativeInt64String(item, 'inputTokens', 'Log input tokens are required');
  const cacheReadTokens = readRequiredNonNegativeInt64String(
    item,
    'cacheReadTokens',
    'Log cache read tokens are required',
  );
  const outputTokens = readRequiredNonNegativeInt64String(item, 'outputTokens', 'Log output tokens are required');
  return {
    id: readRequiredString(item, 'id', 'Log record id is required'),
    user: readRequiredString(item, 'user', 'Log user is required'),
    gatewayRequestId: readRequiredString(
      item,
      'gatewayRequestId',
      'Log gateway request id is required',
    ),
    time: readRequiredString(item, 'time', 'Log time is required'),
    tokenName: readRequiredString(item, 'tokenName', 'Log token name is required'),
    group: readRequiredString(item, 'group', 'Log group is required'),
    type: readRequiredString(item, 'type', 'Log type is required'),
    model,
    providerNativeModel: readOptionalString(item, 'providerNativeModel') || model,
    requestedModelCatalogKey: readOptionalString(item, 'requestedModelCatalogKey'),
    regionCode: readOptionalString(item, 'regionCode'),
    status: readOptionalLogRecordStatus(item, 'status')
      ?? ((httpStatus >= 400 || errorCode || errorType || errorMessage) ? 'error' : 'success'),
    httpStatus,
    httpMethod: readHttpMethod(item, 'httpMethod'),
    errorCode,
    errorType,
    errorMessage,
    totalTime: readRequiredString(item, 'totalTime', 'Log total time is required'),
    ttft: readRequiredString(item, 'ttft', 'Log TTFT is required'),
    isStream: readRequiredBoolean(item, 'isStream', 'Log stream flag is required'),
    inputTokens,
    cacheReadTokens,
    outputTokens,
    cost: readRequiredDecimalString(item, 'cost', 'Log cost is required', 'Log cost must be a decimal string'),
    currency: readOptionalString(item, 'currency'),
    points: readUnsignedInt64String(item, 'points', 'Log points are required'),
    originalCurrencyAmount: readOptionalString(item, 'originalCurrencyAmount'),
    originalCurrencyCode: readOptionalString(item, 'originalCurrencyCode'),
    multiplier: readRequiredDecimalString(
      item,
      'multiplier',
      'Log multiplier is required',
      'Log multiplier must be a decimal string',
    ),
    baseInputPrice: readRequiredDecimalString(
      item,
      'baseInputPrice',
      'Log base input price is required',
      'Log base input price must be a decimal string',
    ),
    baseOutputPrice: readRequiredDecimalString(
      item,
      'baseOutputPrice',
      'Log base output price is required',
      'Log base output price must be a decimal string',
    ),
    cacheReadPrice: readRequiredDecimalString(
      item,
      'cacheReadPrice',
      'Log cache read price is required',
      'Log cache read price must be a decimal string',
    ),
    unitSize: readRequiredDecimalString(
      item,
      'unitSize',
      'Log unit size is required',
      'Log unit size must be a decimal string',
    ),
    pointsPerUnit: readOptionalString(item, 'pointsPerUnit'),
    path: readRequiredString(item, 'path', 'Log path is required'),
    reasoningEffort: readRequiredString(item, 'reasoningEffort', 'Log reasoning effort is required'),
    ip: readRequiredString(item, 'ip', 'Log ip is required'),
    userAgent: readOptionalString(item, 'userAgent'),
    membershipSubscriptionId: readOptionalString(item, 'membershipSubscriptionId'),
    membershipSeatAssignmentId: readOptionalString(item, 'membershipSeatAssignmentId'),
    membershipSeatNo: readOptionalString(item, 'membershipSeatNo'),
    membershipSubscriptionStatus: readOptionalString(item, 'membershipSubscriptionStatus'),
    organizationMemberId: readOptionalString(item, 'organizationMemberId'),
  };
}

function optionalAttributionId(value: unknown, fieldName: string): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new Error(`${fieldName} must be a string`);
  }
  const normalized = value.trim();
  if (!normalized) {
    return undefined;
  }
  if (
    normalized.length > MAX_RECORD_ATTRIBUTION_FILTER_LENGTH
    || !Array.from(normalized).every((character) => {
      const code = character.charCodeAt(0);
      return code >= 0x20 && code <= 0x7e;
    })
  ) {
    throw new Error(`${fieldName} must be visible ASCII and at most ${MAX_RECORD_ATTRIBUTION_FILTER_LENGTH} characters`);
  }
  return normalized;
}

export function normalizeSeatRecordSummary(record: ApiRecord): SeatRecordSummary {
  const rawCosts = record.costs;
  if (!Array.isArray(rawCosts)) {
    throw new Error('Seat record summary costs are required');
  }
  const costs = rawCosts.map((value) => {
    const cost = readRequiredRecord(value, 'Seat record cost is required');
    return {
      currency: readRequiredString(cost, 'currency', 'Seat record cost currency is required'),
      amount: readSeatDecimalString(cost, 'amount', 'Seat record cost amount is required'),
    };
  });
  const enterpriseOrderId = readOptionalString(record, 'enterpriseOrderId');
  const firstRequestAt = readOptionalString(record, 'firstRequestAt');
  const lastRequestAt = readOptionalString(record, 'lastRequestAt');
  const seatId = readRequiredString(record, 'seatId', 'Seat record summary seatId is required');
  const requestCount = readSeatCounter(record, 'requestCount', 'Seat record request count is required');
  const inputTokens = readSeatCounter(record, 'inputTokens', 'Seat record input tokens are required');
  const cacheReadTokens = readSeatCounter(record, 'cacheReadTokens', 'Seat record cache-read tokens are required');
  const outputTokens = readSeatCounter(record, 'outputTokens', 'Seat record output tokens are required');
  const totalTokens = readSeatCounter(record, 'totalTokens', 'Seat record total tokens are required');
  const resolvedSeatRequestCount = readSeatCounter(record, 'resolvedSeatRequestCount', 'Seat record resolved request count is required');
  const unresolvedSeatRequestCount = readSeatCounter(record, 'unresolvedSeatRequestCount', 'Seat record unresolved request count is required');
  if (BigInt(inputTokens) + BigInt(cacheReadTokens) + BigInt(outputTokens) !== BigInt(totalTokens)) {
    throw new Error('Seat record token totals are inconsistent');
  }
  if (BigInt(resolvedSeatRequestCount) + BigInt(unresolvedSeatRequestCount) !== BigInt(requestCount)) {
    throw new Error('Seat record request attribution totals are inconsistent');
  }
  return {
    seatId,
    ...(enterpriseOrderId ? { enterpriseOrderId } : {}),
    requestCount,
    inputTokens,
    cacheReadTokens,
    outputTokens,
    totalTokens,
    points: readSeatDecimalString(record, 'points', 'Seat record points are required'),
    costs,
    ...(firstRequestAt ? { firstRequestAt } : {}),
    ...(lastRequestAt ? { lastRequestAt } : {}),
    resolvedSeatRequestCount,
    unresolvedSeatRequestCount,
  };
}

function readSeatCounter(record: ApiRecord, key: string, message: string): string {
  const value = readRequiredNonNegativeInt64String(record, key, message);
  if (BigInt(value) > 9_223_372_036_854_775_807n) {
    throw new Error(message);
  }
  return value;
}

function readSeatDecimalString(record: ApiRecord, key: string, message: string): string {
  const value = record[key];
  if (typeof value !== 'string' || !/^[0-9]+(?:\.[0-9]{1,12})?$/.test(value)) {
    throw new Error(message);
  }
  return value;
}

function readRequiredRecord(value: unknown, message: string): ApiRecord {
  if (!isRecord(value)) {
    throw new Error(message);
  }
  return value;
}

/**
 * Read the record's accumulated Token Bank points (integer micro-points) as an
 * unsigned int64 string. Mirrors the console usage-page reader so both surfaces
 * accept the same wire shape, but tolerates missing/blank values by defaulting
 * to `"0"` instead of throwing: an admin usage record must always display its
 * points (read from the persisted `debit_points`) even if a legacy row carries
 * an unusual representation.
 */
function readUnsignedInt64String(record: ApiRecord, key: string, message: string): string {
  const rawValue = record[key];
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return '0';
  }
  const value = String(rawValue).trim();
  if (value === '') {
    return '0';
  }
  if (!/^[0-9]+$/.test(value)) {
    throw new Error(message);
  }
  return value;
}

function readOptionalString(record: ApiRecord, key: string): string {
  const value = record[key];
  if (value === undefined || value === null) {
    return '';
  }
  return String(value).trim();
}

function readOptionalNonNegativeNumber(record: ApiRecord, key: string): number {
  const value = record[key];
  if (value === undefined || value === null || value === '') {
    return 0;
  }
  const parsed = typeof value === 'number' ? value : Number(String(value).trim());
  if (Number.isFinite(parsed) && parsed >= 0) {
    return parsed;
  }
  throw new Error(`Log ${key} must be a non-negative number`);
}

function readOptionalLogRecordStatus(record: ApiRecord, key: string): LogRecordStatus | undefined {
  const value = readOptionalString(record, key).toLowerCase();
  if (!value) {
    return undefined;
  }
  if (value === 'success' || value === 'error') {
    return value;
  }
  throw new Error('Log status must be success or error');
}

function readHttpMethod(record: ApiRecord, key: string): LogHttpMethod {
  const value = readRequiredString(record, key, 'Log HTTP method is required').toUpperCase();
  if (
    value === 'GET'
    || value === 'POST'
    || value === 'PUT'
    || value === 'PATCH'
    || value === 'DELETE'
    || value === 'OPTIONS'
    || value === 'HEAD'
  ) {
    return value;
  }
  throw new Error('Log HTTP method is required');
}

function readRequiredBoolean(record: ApiRecord, key: string, message: string): boolean {
  const value = record[key];
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    if (value.toLowerCase() === 'true') {
      return true;
    }
    if (value.toLowerCase() === 'false') {
      return false;
    }
  }
  throw new Error(message);
}

function readRequiredDecimalString(
  record: ApiRecord,
  key: string,
  missingMessage: string,
  invalidMessage: string,
): string {
  const value = record[key];
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new Error(missingMessage);
  }
  const normalized = String(value).trim();
  if (!normalized) {
    throw new Error(missingMessage);
  }
  if (!/^-?\d+(?:\.\d{1,6})?$/.test(normalized)) {
    throw new Error(invalidMessage);
  }
  return readDecimalString(record, key);
}
