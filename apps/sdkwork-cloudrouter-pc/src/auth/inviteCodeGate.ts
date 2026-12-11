import {
  ensureSdkworkApiSuccess,
  getSdkworkAppbaseAppSdkClient,
  isRecord,
  readApiRecord,
  readBoolean,
  readString,
} from '@sdkwork/cloudroutes-pc-commons/runtime';

// Invite policy/validate/claim are owned by the IAM app-api assembly
// (sdkwork-iam), not the cloudrouter base app surface: c9c2e39e5 dropped
// the duplicate base-manifest routes that made the composed cloudrouter
// SDK appear to own them. Call the IAM SDK client directly.
function inviteClient() {
  return getSdkworkAppbaseAppSdkClient().iam.invite;
}
export interface AppInvitePolicy {
  registerRequired: boolean;
  loginRequired: boolean;
}

export interface AppInviteValidation {
  valid: boolean;
  message: string;
}

export interface AppInviteCodeResult {
  inviteCode: string;
}

export async function fetchInvitePolicy(): Promise<AppInvitePolicy> {
  const result = await inviteClient().policy.retrieve();
  ensureSdkworkApiSuccess(result, 'Unable to load invite policy');
  const record = readApiRecord(result);
  return {
    registerRequired: readBoolean(record, 'registerRequired', false),
    loginRequired: readBoolean(record, 'loginRequired', false),
  };
}

export async function validateInviteCode(inviteCode: string): Promise<AppInviteValidation> {
  const result = await inviteClient().validate.create({ inviteCode });
  ensureSdkworkApiSuccess(result, 'Unable to validate invite code');
  const record = readApiRecord(result);
  return {
    valid: readBoolean(record, 'valid', false),
    message: readString(record, 'message', ''),
  };
}

export interface AppInviteClaimResult {
  rewardStatus: string;
  /**
   * Backend wire code of a rejected claim (e.g. "4001" invalid code, "4090"
   * already bound); empty on success. Lets the gate distinguish terminal
   * business rejections from transient network / server failures.
   */
  wireCode: string;
}

export async function claimInviteRelation(inviteCode: string): Promise<AppInviteClaimResult> {
  let result: unknown;
  try {
    result = await inviteClient().claim.create({ inviteCode });
  } catch (error) {
    // The IAM SDK throws ProblemDetail-shaped errors; recover the wire
    // code so the caller can classify terminal rejections (invalid code,
    // already bound) instead of retrying them as transient failures.
    const wireCode = readInviteWireCode(error);
    if (wireCode) {
      return { rewardStatus: '', wireCode };
    }
    throw error;
  }
  // Tolerate envelope-shaped results from either transport generation.
  const wireCode = isRecord(result) ? readString(result, 'code', '') : '';
  if (wireCode && wireCode !== '0') {
    return { rewardStatus: '', wireCode };
  }
  ensureSdkworkApiSuccess(result, 'Unable to claim invite relation');
  const record = readApiRecord(result);
  return {
    rewardStatus: readString(record, 'rewardStatus', ''),
    wireCode: '',
  };
}

function readInviteWireCode(error: unknown): string {
  if (!isRecord(error)) {
    return '';
  }
  const codeOf = (record: Record<string, unknown>): string => {
    const value = record.code;
    return typeof value === 'number' || typeof value === 'string' ? String(value) : '';
  };
  const direct = codeOf(error);
  if (direct) {
    return direct;
  }
  const body = error.body;
  return isRecord(body) ? codeOf(body) : '';
}

const TICKET_STORAGE_KEY = 'sdkwork-cloudrouter-invite-ticket';
const TICKET_TTL_MILLIS = 30 * 60 * 1000;

export interface InviteTicket {
  code: string;
  expiresAt: number;
}

export function readInviteTicket(): InviteTicket | null {
  try {
    const raw = window.sessionStorage.getItem(TICKET_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<InviteTicket>;
    if (typeof parsed.code !== 'string' || typeof parsed.expiresAt !== 'number') {
      return null;
    }
    if (parsed.expiresAt <= Date.now()) {
      window.sessionStorage.removeItem(TICKET_STORAGE_KEY);
      return null;
    }
    return { code: parsed.code, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function storeInviteTicket(code: string): InviteTicket {
  const ticket: InviteTicket = {
    code,
    expiresAt: Date.now() + TICKET_TTL_MILLIS,
  };
  window.sessionStorage.setItem(TICKET_STORAGE_KEY, JSON.stringify(ticket));
  return ticket;
}

export function clearInviteTicket(): void {
  window.sessionStorage.removeItem(TICKET_STORAGE_KEY);
}
