/**
 * Invite program administration i18n registry (thin boundary).
 *
 * Authored copy lives in the locale fragments:
 *   en-US/iam/admin/invite.ts, zh-CN/iam/admin/invite.ts
 * The host i18n catalog merges this bundle; en/zh key parity is enforced by that
 * merge. Missing optional locales fall back to English at runtime.
 */
import { en } from './en-US/iam/admin/invite';
import { zh } from './zh-CN/iam/admin/invite';

export const cloudRouterInviteAdminMessages = { en, zh };

/** Message key of the invite administration console. */
export type CloudRouterInviteAdminMessageKey = keyof typeof zh;
