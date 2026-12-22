import {
  Copy,
  CopyPlus,
  Edit3,
  KeyRound,
  Layers,
  Layers3,
  Loader2,
  MoveRight,
  Power,
  PowerOff,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UpstreamAccount } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  ROW_ACTION_BUTTON_CLASS,
  RowActionsOverflow,
  type RowActionsMenuItem,
} from './rowActionsMenu';

export interface AccountRowActionsProps {
  account: UpstreamAccount;
  /** Disables every command while any account mutation is in flight. */
  disabled?: boolean;
  /** Shows the lifecycle toggle spinner for this row while its update runs. */
  statusPending?: boolean;
  onEdit: () => void;
  onToggleStatus: () => void;
  onCredentials: () => void;
  onResources: () => void;
  onVerify: () => void;
  onGroups: () => void;
  onMove: () => void;
  onCopyTo: () => void;
  onCopy: () => void;
  onDelete: () => void;
}

/**
 * Row commands for an upstream account.
 *
 * Edit and the enable/disable switch stay visible; credential, resource,
 * verification, group-membership, copy and delete commands live in the overflow.
 */
export function AccountRowActions({
  account,
  disabled = false,
  statusPending = false,
  onEdit,
  onToggleStatus,
  onCredentials,
  onResources,
  onVerify,
  onGroups,
  onMove,
  onCopyTo,
  onCopy,
  onDelete,
}: AccountRowActionsProps) {
  const { t } = useTranslation();
  const enabled = account.status === 1;
  const items: RowActionsMenuItem[] = [
    {
      key: 'credentials',
      label: t('admin.upstream.account.actions.credentials'),
      icon: <KeyRound className="h-4 w-4" />,
      disabled,
      onSelect: onCredentials,
    },
    {
      key: 'resources',
      label: t('admin.upstream.account.actions.resources'),
      icon: <Layers className="h-4 w-4" />,
      disabled,
      onSelect: onResources,
    },
    {
      key: 'verify',
      label: t('admin.upstream.account.actions.verify'),
      icon: <ShieldCheck className="h-4 w-4" />,
      disabled,
      onSelect: onVerify,
    },
    {
      key: 'groups',
      label: t('admin.upstream.account.actions.groups'),
      icon: <Layers3 className="h-4 w-4" />,
      disabled,
      onSelect: onGroups,
    },
    {
      key: 'move',
      label: t('admin.upstream.account.actions.move'),
      icon: <MoveRight className="h-4 w-4" />,
      disabled,
      onSelect: onMove,
    },
    {
      key: 'copy-to',
      label: t('admin.upstream.account.actions.copyTo'),
      icon: <CopyPlus className="h-4 w-4" />,
      disabled,
      onSelect: onCopyTo,
    },
    {
      key: 'copy',
      label: t('admin.upstream.account.actions.copy'),
      icon: <Copy className="h-4 w-4" />,
      disabled,
      onSelect: onCopy,
    },
    {
      key: 'delete',
      label: t('common.actions.delete'),
      icon: <Trash2 className="h-4 w-4" />,
      tone: 'danger',
      dividerBefore: true,
      disabled,
      onSelect: onDelete,
    },
  ];

  return (
    <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
      <button
        type="button"
        className={ROW_ACTION_BUTTON_CLASS}
        disabled={disabled}
        onClick={onEdit}
      >
        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
        {t('common.actions.edit')}
      </button>
      <button
        type="button"
        className={ROW_ACTION_BUTTON_CLASS}
        disabled={disabled || statusPending}
        onClick={onToggleStatus}
      >
        {statusPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : enabled ? (
          <PowerOff className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Power className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {enabled
          ? t('admin.upstream.account.actions.disable')
          : t('admin.upstream.account.actions.enable')}
      </button>
      <RowActionsOverflow
        label={t('admin.upstream.account.actions.more')}
        items={items}
        disabled={disabled}
        testId="account"
      />
    </div>
  );
}
