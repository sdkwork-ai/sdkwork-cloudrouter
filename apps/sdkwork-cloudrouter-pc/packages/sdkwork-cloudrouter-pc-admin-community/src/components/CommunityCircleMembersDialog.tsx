import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import {
  SdkworkIamUserPickerDialog,
  type SdkworkIamUserPickerCopy,
  type SdkworkIamUserPickerOutcome,
  type SdkworkIamUserPickerQuery,
  type SdkworkIamUserPickerUser,
} from '@sdkwork/iam-pc-admin-core';

import { fetchCommunityMemberCandidateUsers } from '../communityMemberDirectory';
import {
  addCommunityAdminMember,
  fetchCommunityAdminMembers,
  removeCommunityAdminMember,
  updateCommunityAdminMember,
  type CommunityAdminMemberItem,
  type CommunityAdminMemberPatchInput,
  type CommunityAdminMemberRole,
  type CommunityAdminMemberStatus,
} from '../communityService';
import { formatCommunityDateTime } from '../communityFormat';
import {
  communityRoleLabel,
  communityStatusLabel,
} from './CommunityStatusBadge';
import { confirmCommunityAction } from './CommunityPageControls';

export interface CommunityCircleMembersDialogProps {
  /** 圈子 id：成员列表、添加与改删都限定在这个圈子内。 */
  circleId: string;
  /** 圈子名称，仅用于弹窗标题与移除确认文案。 */
  circleTitle: string;
  onClose: () => void;
}

type TranslateFn = (key: string, fallback: string, options?: Record<string, unknown>) => string;

/** 弹窗内每页成员数：70% 视窗高度大约能完整展示 8 行而不滚动。 */
const MEMBERS_PAGE_SIZE = 8;

const ROLE_OPTIONS: CommunityAdminMemberRole[] = ['owner', 'admin', 'member'];
const STATUS_OPTIONS: CommunityAdminMemberStatus[] = ['active', 'muted', 'banned'];

const ROLE_SELECT_CLASS: Record<string, string> = {
  owner: 'text-violet-700 dark:text-violet-300',
  admin: 'text-sky-700 dark:text-sky-300',
  member: 'text-slate-600 dark:text-slate-300',
};

const STATUS_SELECT_CLASS: Record<string, string> = {
  active: 'text-emerald-700 dark:text-emerald-300',
  muted: 'text-amber-700 dark:text-amber-300',
  banned: 'text-red-600 dark:text-red-400',
};

/**
 * 圈子成员管理弹窗（圈子列表操作列「成员管理」）。
 *
 * 弹窗占 70% 视窗，内部完成成员搜索过滤、分页浏览、角色/状态调整、移除，以及
 * 通过 IAM 用户选择器批量添加成员——选择器直接复用
 * `@sdkwork/iam-pc-admin-core` 的 `SdkworkIamUserPickerDialog`（标准化的
 * 单选/多选属性与宿主注入的分页搜索契约），候选人来自 IAM 用户目录。
 */
export function CommunityCircleMembersDialog({
  circleId,
  circleTitle,
  onClose,
}: CommunityCircleMembersDialogProps) {
  const { t } = useTranslation();
  const [members, setMembers] = useState<CommunityAdminMemberItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | CommunityAdminMemberRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CommunityAdminMemberStatus>('all');
  const [page, setPage] = useState(1);
  const [savingMemberId, setSavingMemberId] = useState<string | null>(null);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerOutcome, setPickerOutcome] = useState<SdkworkIamUserPickerOutcome | undefined>();
  const [isAdding, setIsAdding] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const requestIdRef = useRef(0);

  const loadMembers = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setLoadError(null);
    try {
      const items = await fetchCommunityAdminMembers(circleId);
      if (requestId !== requestIdRef.current) {
        return;
      }
      setMembers(items);
    } catch (error) {
      if (requestId === requestIdRef.current) {
        setLoadError(
          resolveProblemMessage(
            error,
            t,
            t('admin.community.members.error', 'Community members could not be loaded'),
          ),
        );
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [circleId, t]);

  useEffect(() => {
    void loadMembers();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadMembers]);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPickerOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isPickerOpen, onClose]);

  const memberUserIds = useMemo(
    () => members.map((member) => member.userId).filter((userId) => userId.length > 0),
    [members],
  );

  const filteredMembers = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return members.filter((member) => {
      if (roleFilter !== 'all' && member.role !== roleFilter) {
        return false;
      }
      if (statusFilter !== 'all' && member.status !== statusFilter) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return [member.userName, member.userId, member.tierName ?? '', member.agentLevel ?? '']
        .some((field) => field.toLowerCase().includes(keyword));
    });
  }, [members, roleFilter, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / MEMBERS_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleMembers = filteredMembers.slice(
    (currentPage - 1) * MEMBERS_PAGE_SIZE,
    currentPage * MEMBERS_PAGE_SIZE,
  );
  const hasActiveFilters = search.trim().length > 0 || roleFilter !== 'all' || statusFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const handlePatchMember = async (
    member: CommunityAdminMemberItem,
    patch: CommunityAdminMemberPatchInput,
  ) => {
    if (patch.role === member.role && patch.status === member.status) {
      return;
    }
    setSavingMemberId(member.id);
    setActionError(null);
    setActionMessage(null);
    try {
      const updated = await updateCommunityAdminMember(circleId, member.id, patch);
      setMembers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setActionError(
        resolveProblemMessage(
          error,
          t,
          t('admin.community.circles.members.patchError', 'Member could not be updated'),
        ),
      );
    } finally {
      setSavingMemberId(null);
    }
  };

  const handleRemoveMember = async (member: CommunityAdminMemberItem) => {
    if (!confirmCommunityAction(
      t(
        'admin.community.members.removeConfirm',
        'Remove "{{name}}" from this circle?',
        { name: member.userName },
      ),
    )) {
      return;
    }
    setRemovingMemberId(member.id);
    setActionError(null);
    setActionMessage(null);
    try {
      await removeCommunityAdminMember(circleId, member.id);
      setMembers((current) => current.filter((item) => item.id !== member.id));
      setActionMessage(
        t('admin.community.circles.members.removeSuccess', 'Member removed'),
      );
    } catch (error) {
      setActionError(
        resolveProblemMessage(
          error,
          t,
          t('admin.community.circles.members.removeError', 'Member could not be removed'),
        ),
      );
    } finally {
      setRemovingMemberId(null);
    }
  };

  const loadCandidateUsers = useCallback(
    async ({ page: queryPage, pageSize, q }: SdkworkIamUserPickerQuery) => (
      fetchCommunityMemberCandidateUsers({ page: queryPage, pageSize, q })
    ),
    [],
  );

  const unavailableReasons = useMemo(() => {
    const reasons: Record<string, string> = {};
    const alreadyMember = t('admin.community.circles.members.alreadyMember', 'Already in this circle');
    for (const userId of memberUserIds) {
      reasons[userId] = alreadyMember;
    }
    return reasons;
  }, [memberUserIds, t]);

  const handleAddMembers = async (users: readonly SdkworkIamUserPickerUser[]) => {
    if (users.length === 0) {
      return;
    }
    setIsAdding(true);
    setActionError(null);
    setActionMessage(null);
    const added: SdkworkIamUserPickerUser[] = [];
    const failed: { user: SdkworkIamUserPickerUser; reason: string }[] = [];
    try {
      for (const user of users) {
        try {
          await addCommunityAdminMember(circleId, {
            userId: user.userId ?? user.id,
            userName: user.displayName || user.username || user.id,
          });
          added.push(user);
        } catch (error) {
          failed.push({
            user,
            reason: resolveProblemMessage(
              error,
              t,
              t('admin.community.circles.members.addError', 'This member could not be added'),
            ),
          });
        }
      }
      await loadMembers();
      if (failed.length > 0) {
        setPickerOutcome({ added, failed });
        setActionError(
          t(
            'admin.community.circles.members.addPartial',
            'Added {{added}} members; {{failed}} failed. The failed rows stay selected for a retry.',
            { added: added.length, failed: failed.length },
          ),
        );
        setIsPickerOpen(true);
      } else {
        setPickerOutcome(undefined);
        setActionMessage(
          t(
            'admin.community.circles.members.addSuccess',
            'Added {{count}} members',
            { count: added.length },
          ),
        );
      }
    } finally {
      setIsAdding(false);
    }
  };

  const pickerCopy = buildUserPickerCopy(t, circleTitle);

  const memberCountLabel = t(
    'admin.community.circles.members.total',
    '{{filtered}} of {{total}} members',
    { filtered: filteredMembers.length, total: members.length },
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="community-circle-members-title"
        aria-describedby="community-circle-members-description"
        className="flex h-[70vh] w-[70vw] max-h-[calc(100vh-2rem)] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-950"
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-white/10">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lobster-50 text-lobster-600 dark:bg-lobster-500/10 dark:text-lobster-300">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="community-circle-members-title"
                className="truncate text-base font-semibold text-slate-900 dark:text-white"
              >
                {t('admin.community.circles.members.title', 'Circle members')}
              </h2>
              <p
                id="community-circle-members-description"
                className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400"
              >
                {t(
                  'admin.community.circles.members.subtitle',
                  '{{name}} · {{count}} members',
                  { name: circleTitle, count: members.length },
                )}
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={t('common.actions.close', 'Close')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-100 px-6 py-3 dark:border-white/5">
          <label className="relative min-w-[220px] flex-1">
            <span className="sr-only">{t('admin.community.circles.members.searchLabel', 'Search members')}</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={t('admin.community.circles.members.searchPlaceholder', 'Search by name or user ID')}
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 focus:border-lobster-400 focus:outline-none focus:ring-2 focus:ring-lobster-500/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            />
          </label>
          <select
            aria-label={t('admin.community.circles.members.roleFilter', 'Role')}
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value as 'all' | CommunityAdminMemberRole);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
          >
            <option value="all">{t('admin.community.circles.members.roleAll', 'All roles')}</option>
            {ROLE_OPTIONS.map((role) => (
              <option key={role} value={role}>{communityRoleLabel(role, t)}</option>
            ))}
          </select>
          <select
            aria-label={t('admin.community.circles.members.statusFilter', 'Status')}
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as 'all' | CommunityAdminMemberStatus);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
          >
            <option value="all">{t('admin.community.circles.members.statusAll', 'All statuses')}</option>
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>{communityStatusLabel(status, t)}</option>
            ))}
          </select>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              {t('admin.community.circles.members.clearFilters', 'Clear filters')}
            </button>
          ) : null}
          <span className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadMembers()}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              {t('common.actions.refresh', 'Refresh')}
            </button>
            <button
              type="button"
              disabled={isAdding}
              onClick={() => {
                setPickerOutcome(undefined);
                setIsPickerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-lobster-600 px-3 py-2 text-xs font-medium text-white hover:bg-lobster-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isAdding
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                : <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />}
              {t('admin.community.circles.members.add', 'Add members')}
            </button>
          </span>
        </div>

        {actionError ? (
          <p
            role="alert"
            className="shrink-0 border-b border-red-100 bg-red-50 px-6 py-2 text-xs text-red-600 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
          >
            {actionError}
          </p>
        ) : null}
        {actionMessage ? (
          <p
            role="status"
            className="shrink-0 border-b border-emerald-100 bg-emerald-50 px-6 py-2 text-xs text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
          >
            {actionMessage}
          </p>
        ) : null}

        <div className="min-h-0 flex-1 overflow-auto">
          {isLoading && members.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              {t('admin.community.loading', 'Loading community records...')}
            </div>
          ) : loadError ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-sm text-red-600 dark:text-red-400">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadMembers()}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
              >
                {t('admin.community.circles.members.retry', 'Retry')}
              </button>
            </div>
          ) : visibleMembers.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
              <Users className="h-8 w-8 text-slate-300 dark:text-slate-600" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {hasActiveFilters
                  ? t('admin.community.circles.members.noResults', 'No members match the current filters')
                  : t('admin.community.circles.members.empty', 'No members yet')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {hasActiveFilters
                  ? t('admin.community.circles.members.noResultsHint', 'Clear the filters to see every member.')
                  : t('admin.community.circles.members.emptyHint', 'Add members from the IAM user directory.')}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                >
                  {t('admin.community.circles.members.clearFilters', 'Clear filters')}
                </button>
              ) : null}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_0_rgba(15,23,42,0.06)] dark:bg-slate-950 dark:shadow-[0_1px_0_0_rgba(255,255,255,0.08)]">
                <tr className="text-left">
                  <th className="px-6 py-2.5 font-medium text-slate-500">{t('admin.community.members.column.member', 'Member')}</th>
                  <th className="px-4 py-2.5 font-medium text-slate-500">{t('admin.community.members.column.role', 'Role')}</th>
                  <th className="px-4 py-2.5 font-medium text-slate-500">{t('admin.community.members.column.status', 'Status')}</th>
                  <th className="px-4 py-2.5 font-medium text-slate-500">{t('admin.community.members.column.tier', 'Tier')}</th>
                  <th className="px-4 py-2.5 font-medium text-slate-500">{t('admin.community.members.column.joined', 'Joined')}</th>
                  <th className="px-6 py-2.5 text-right font-medium text-slate-500">{t('admin.community.members.column.actions', 'Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {visibleMembers.map((member) => {
                  const isSaving = savingMemberId === member.id;
                  const isRemoving = removingMemberId === member.id;
                  const isBusy = isSaving || isRemoving;
                  return (
                    <tr
                      key={member.id}
                      className={`border-b border-slate-50 transition-colors hover:bg-slate-50/80 dark:border-white/5 dark:hover:bg-white/5 ${isBusy ? 'opacity-60' : ''}`}
                    >
                      <td className="px-6 py-2.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lobster-100 text-xs font-semibold text-lobster-700 dark:bg-lobster-500/10 dark:text-lobster-300">
                            {member.userName.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900 dark:text-white">{member.userName}</p>
                            <p className="truncate text-xs text-slate-400">{member.userId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          aria-label={t('admin.community.circles.members.roleOf', 'Role of {{name}}', { name: member.userName })}
                          value={member.role}
                          disabled={isBusy}
                          onChange={(event) => void handlePatchMember(member, {
                            role: event.target.value as CommunityAdminMemberRole,
                          })}
                          className={`rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs font-semibold hover:border-slate-200 disabled:cursor-not-allowed dark:hover:border-white/10 ${ROLE_SELECT_CLASS[member.role] ?? ROLE_SELECT_CLASS.member}`}
                        >
                          {ROLE_OPTIONS.map((role) => (
                            <option key={role} value={role}>{communityRoleLabel(role, t)}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          aria-label={t('admin.community.circles.members.statusOf', 'Status of {{name}}', { name: member.userName })}
                          value={member.status}
                          disabled={isBusy}
                          onChange={(event) => void handlePatchMember(member, {
                            status: event.target.value as CommunityAdminMemberStatus,
                          })}
                          className={`rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs font-semibold hover:border-slate-200 disabled:cursor-not-allowed dark:hover:border-white/10 ${STATUS_SELECT_CLASS[member.status] ?? STATUS_SELECT_CLASS.active}`}
                        >
                          {STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>{communityStatusLabel(status, t)}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                        {member.tierName ?? t('admin.community.members.noTier', 'None')}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">
                        {formatCommunityDateTime(member.joinedAt)}
                      </td>
                      <td className="px-6 py-2.5">
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRemoveMember(member)}
                            aria-label={t('common.actions.remove', 'Remove')}
                            title={t('common.actions.remove', 'Remove')}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-red-500/10"
                          >
                            {isRemoving
                              ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 px-6 py-3 dark:border-white/10">
          <p className="text-xs text-slate-500 dark:text-slate-400">{memberCountLabel}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              aria-label={t('admin.community.circles.members.previous', 'Previous page')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t('admin.community.circles.members.page', 'Page {{page}} / {{totalPages}}', {
                page: currentPage,
                totalPages,
              })}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              aria-label={t('admin.community.circles.members.next', 'Next page')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </footer>
      </section>

      <SdkworkIamUserPickerDialog
        open={isPickerOpen}
        onOpenChange={(open) => {
          setIsPickerOpen(open);
          if (!open) {
            setPickerOutcome(undefined);
          }
        }}
        copy={pickerCopy}
        loadUsers={loadCandidateUsers}
        onConfirm={(users) => void handleAddMembers(users)}
        selectionMode="multiple"
        unavailableReasons={unavailableReasons}
        outcome={pickerOutcome}
        confirmLoading={isAdding}
      />
    </div>
  );
}

/**
 * 用户选择器文案：选择器本体不持有 i18n，宿主注入自己的文案目录。
 *
 * 模板占位符遵循选择器的 `{count}` / `{total}` / `{name}` 契约（不是 i18n 的
 * `{{name}}`），因此这里显式拼字符串而不是复用带双花括号的翻译键。
 */
function buildUserPickerCopy(t: TranslateFn, circleTitle: string): SdkworkIamUserPickerCopy {
  return {
    title: t('admin.community.circles.members.picker.title', 'Add circle members'),
    description: t(
      'admin.community.circles.members.picker.description',
      'Pick IAM accounts to add to "{{name}}". Accounts already in the circle stay listed and cannot be picked.',
      { name: circleTitle },
    ),
    searchLabel: t('admin.community.circles.members.picker.searchLabel', 'Search users'),
    searchPlaceholder: t('admin.community.circles.members.picker.searchPlaceholder', 'Search by name, username, email, or phone'),
    searchAction: t('admin.community.circles.members.picker.searchAction', 'Search'),
    searchReset: t('admin.community.circles.members.picker.searchReset', 'Reset'),
    loadingLabel: t('admin.community.circles.members.picker.loading', 'Loading users...'),
    errorTitle: t('admin.community.circles.members.picker.errorTitle', 'Users could not be loaded'),
    emptyTitle: t('admin.community.circles.members.picker.emptyTitle', 'No users available'),
    emptyDescription: t('admin.community.circles.members.picker.emptyDescription', 'The IAM directory returned no users for this tenant.'),
    noSearchResultsTitle: t('admin.community.circles.members.picker.noResultsTitle', 'No users match the search'),
    noSearchResultsDescription: t('admin.community.circles.members.picker.noResultsDescription', 'Try a different name, username, email, or phone number.'),
    resultsSummary: t('admin.community.circles.members.picker.resultsSummary', '{total} users in total'),
    selectedSummary: t('admin.community.circles.members.picker.selectedSummary', '{count} selected'),
    noneSelected: t('admin.community.circles.members.picker.noneSelected', 'No one selected yet'),
    clear: t('admin.community.circles.members.picker.clear', 'Clear'),
    cancel: t('common.actions.cancel', 'Cancel'),
    confirm: t('admin.community.circles.members.picker.confirm', 'Add selected'),
    confirmCount: t('admin.community.circles.members.picker.confirmCount', 'Add {count} selected'),
    alreadySelected: t('admin.community.circles.members.picker.alreadySelected', 'Already in this circle'),
    selectedListTitle: t('admin.community.circles.members.picker.selectedListTitle', 'Selected ({count})'),
    removeSelection: t('admin.community.circles.members.picker.removeSelection', 'Remove {name} from the selection'),
    partialFailureTitle: t('admin.community.circles.members.picker.partialFailureTitle', '{count} rows could not be added'),
    unavailableDisabledUser: t('admin.community.circles.members.picker.unavailableDisabledUser', 'This account is not active'),
    hideUnavailable: t('admin.community.circles.members.picker.hideUnavailable', 'Hide unavailable rows ({count})'),
    allUnavailableTitle: t('admin.community.circles.members.picker.allUnavailableTitle', 'Everyone here is already in the circle'),
    allUnavailableDescription: t('admin.community.circles.members.picker.allUnavailableDescription', 'Search for a different account, or clear the search to browse the directory.'),
    create: t('admin.community.circles.members.picker.create', 'Create user'),
    createTitle: t('admin.community.circles.members.picker.createTitle', 'Create user'),
    createDescription: t('admin.community.circles.members.picker.createDescription', 'New accounts are created in the IAM directory and can sign in immediately.'),
    createSubmit: t('common.actions.create', 'Create'),
    createCancel: t('common.actions.cancel', 'Cancel'),
    requiredHint: t('admin.community.circles.members.picker.requiredHint', 'Fields marked * are required.'),
    createName: t('admin.community.circles.members.picker.createName', 'Display name'),
    createUsername: t('admin.community.circles.members.picker.createUsername', 'Username'),
    createEmail: t('admin.community.circles.members.picker.createEmail', 'Email'),
    createPhone: t('admin.community.circles.members.picker.createPhone', 'Phone'),
    createPassword: t('admin.community.circles.members.picker.createPassword', 'Initial password'),
    createPasswordConfirm: t('admin.community.circles.members.picker.createPasswordConfirm', 'Confirm password'),
    createPasswordHint: t('admin.community.circles.members.picker.createPasswordHint', '8-64 characters, or leave empty and provide an email or phone for code login.'),
    loginCapabilityRequired: t('admin.community.circles.members.picker.loginCapabilityRequired', 'A password or a code-login contact is required.'),
    passwordMismatch: t('admin.community.circles.members.picker.passwordMismatch', 'The two passwords do not match.'),
    passwordOutOfRange: t('admin.community.circles.members.picker.passwordOutOfRange', 'The password must be 8-64 characters.'),
    createNameRequired: t('admin.community.circles.members.picker.createNameRequired', 'A display name is required.'),
    createUsernameRequired: t('admin.community.circles.members.picker.createUsernameRequired', 'A username is required.'),
    usernameInvalid: t('admin.community.circles.members.picker.usernameInvalid', 'Use 3-64 letters, numbers, dots, dashes, or underscores.'),
    emailInvalid: t('admin.community.circles.members.picker.emailInvalid', 'Enter a valid email address.'),
    phoneInvalid: t('admin.community.circles.members.picker.phoneInvalid', 'Enter a valid phone number.'),
    usernameTaken: t('admin.community.circles.members.picker.usernameTaken', 'This username is already taken.'),
    emailTaken: t('admin.community.circles.members.picker.emailTaken', 'This email is already in use.'),
    phoneTaken: t('admin.community.circles.members.picker.phoneTaken', 'This phone number is already in use.'),
    identityChecking: t('admin.community.circles.members.picker.identityChecking', 'Checking availability...'),
    createFailed: t('admin.community.circles.members.picker.createFailed', 'The user could not be created.'),
    pagination: {
      next: t('admin.community.circles.members.picker.next', 'Next'),
      pageSize: t('admin.community.circles.members.picker.pageSize', 'Rows per page'),
      previous: t('admin.community.circles.members.picker.previous', 'Previous'),
      total: t('admin.community.circles.members.picker.total', 'Total {total} users'),
    },
  };
}
