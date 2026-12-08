// 圈子成员管理弹窗契约：列表加载、搜索过滤、角色调整、移除与 IAM 选人添加。
// 运行：pnpm --filter @sdkwork/cloudrouter-pc-admin-community test
// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CommunityCircleMembersDialog } from './CommunityCircleMembersDialog';
import type { CommunityAdminMemberItem } from '../communityService';

const fetchMembersMock = vi.fn();
const updateMemberMock = vi.fn();
const removeMemberMock = vi.fn();
const addMemberMock = vi.fn();

vi.mock('../communityService', () => ({
  fetchCommunityAdminMembers: (...args: unknown[]) => fetchMembersMock(...args),
  updateCommunityAdminMember: (...args: unknown[]) => updateMemberMock(...args),
  removeCommunityAdminMember: (...args: unknown[]) => removeMemberMock(...args),
  addCommunityAdminMember: (...args: unknown[]) => addMemberMock(...args),
}));

vi.mock('../communityMemberDirectory', () => ({
  fetchCommunityMemberCandidateUsers: vi.fn(async () => ({ items: [], pageInfo: undefined })),
}));

/**
 * 用户选择器替换为最小桩：真实选择器属于 sdkwork-iam 的独立契约（另有其自己的
 * 测试），这里只验证本弹窗把选择结果交给添加流程，并用同样的 `selectionMode`
 * 属性和 `outcome` 回填契约驱动重试。
 */
vi.mock('@sdkwork/iam-pc-admin-core', async () => {
  const { createElement } = await import('react');
  return {
    SdkworkIamUserPickerDialog: ({
      open,
      onConfirm,
      selectionMode,
    }: {
      open: boolean;
      selectionMode?: string;
      onConfirm: (users: readonly { id: string; displayName: string }[]) => void;
    }) => (open
      ? createElement(
        'div',
        { 'data-testid': 'iam-picker', 'data-mode': selectionMode },
        createElement('span', null, 'Add circle members'),
        createElement(
          'button',
          {
            type: 'button',
            onClick: () => onConfirm([{ id: 'user-9', displayName: 'New Person' }]),
          },
          'pick-confirm',
        ),
      )
      : null),
  };
});

vi.mock('react-i18next', () => {
  const translate = (key: string, fallback?: string, options?: Record<string, unknown>): string => {
    const template = typeof fallback === 'string' ? fallback : key;
    return Object.entries(options ?? {}).reduce(
      (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
      template,
    );
  };
  return { useTranslation: () => ({ t: translate, i18n: { language: 'zh-CN' } }) };
});

const members: CommunityAdminMemberItem[] = [
  {
    id: 'member-1',
    userId: 'user-1',
    userName: 'Alice',
    role: 'owner',
    status: 'active',
    joinedAt: '2026-01-02T03:04:05Z',
  },
  {
    id: 'member-2',
    userId: 'user-2',
    userName: 'Bob',
    role: 'member',
    status: 'muted',
    tierName: 'VIP',
    joinedAt: '2026-02-03T04:05:06Z',
  },
];

function renderDialog(onClose = vi.fn()) {
  render(
    <CommunityCircleMembersDialog
      circleId="circle-1"
      circleTitle="AI 开发者圈子"
      onClose={onClose}
    />,
  );
  return onClose;
}

describe('CommunityCircleMembersDialog', () => {
  beforeEach(() => {
    fetchMembersMock.mockReset();
    fetchMembersMock.mockResolvedValue(members);
    updateMemberMock.mockReset();
    removeMemberMock.mockReset();
    addMemberMock.mockReset();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads the circle members and renders the count and rows', async () => {
    renderDialog();

    expect(await screen.findByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(fetchMembersMock).toHaveBeenCalledWith('circle-1');
    expect(screen.getByText(/AI 开发者圈子 · 2 members/)).toBeInTheDocument();
  });

  it('filters rows by the search keyword', async () => {
    renderDialog();
    await screen.findByText('Alice');

    fireEvent.change(screen.getByPlaceholderText('Search by name or user ID'), {
      target: { value: 'bob' },
    });

    await waitFor(() => expect(screen.queryByText('Alice')).not.toBeInTheDocument());
    expect(screen.getByText('Bob')).toBeInTheDocument();
  });

  it('updates the member role through the backend', async () => {
    updateMemberMock.mockResolvedValue({ ...members[1], role: 'admin' });
    renderDialog();
    await screen.findByText('Bob');

    fireEvent.change(screen.getByLabelText('Role of Bob'), { target: { value: 'admin' } });

    await waitFor(() => expect(updateMemberMock).toHaveBeenCalledWith(
      'circle-1',
      'member-2',
      { role: 'admin' },
    ));
    expect(screen.getByLabelText('Role of Bob')).toHaveValue('admin');
  });

  it('removes a member after confirmation', async () => {
    removeMemberMock.mockResolvedValue(undefined);
    renderDialog();
    await screen.findByText('Bob');

    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[1]);

    await waitFor(() => expect(removeMemberMock).toHaveBeenCalledWith('circle-1', 'member-2'));
    expect(window.confirm).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText('Bob')).not.toBeInTheDocument());
  });

  it('adds the picked IAM users to the circle and reloads the list', async () => {
    addMemberMock.mockResolvedValue({ ...members[1], id: 'member-9', userId: 'user-9', userName: 'New Person' });
    renderDialog();
    await screen.findByText('Alice');

    fireEvent.click(screen.getByRole('button', { name: /Add members/ }));
    const picker = await screen.findByTestId('iam-picker');
    expect(picker).toHaveAttribute('data-mode', 'multiple');

    fireEvent.click(screen.getByText('pick-confirm'));

    await waitFor(() => expect(addMemberMock).toHaveBeenCalledWith('circle-1', {
      userId: 'user-9',
      userName: 'New Person',
    }));
    await waitFor(() => expect(fetchMembersMock).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/Added 1 members/)).toBeInTheDocument();
  });
});
