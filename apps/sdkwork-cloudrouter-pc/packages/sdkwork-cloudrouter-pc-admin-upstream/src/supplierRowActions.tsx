import {
  Copy,
  Edit3,
  KeyRound,
  Layers,
  Link2,
  Loader2,
  Power,
  PowerOff,
  ShieldOff,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UpstreamSupplier } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  ROW_ACTION_BUTTON_CLASS,
  RowActionsOverflow,
  type RowActionsMenuItem,
} from './rowActionsMenu';

export interface SupplierRowActionsProps {
  supplier: UpstreamSupplier;
  /** Disables every command while any supplier mutation is in flight. */
  disabled?: boolean;
  /** Shows the lifecycle toggle spinner for this row while its update runs. */
  statusPending?: boolean;
  onEdit: () => void;
  onToggleStatus: () => void;
  onEndpoints: () => void;
  onAuthMethods: () => void;
  onResources: () => void;
  onModelPolicy: () => void;
  onCopy: () => void;
  onRecharge: () => void;
  onDelete: () => void;
}

/**
 * Row commands for an upstream supplier.
 *
 * Edit and the enable/disable switch stay visible; endpoint, auth, resource,
 * model-policy, copy, recharge and delete commands live in the overflow menu.
 */
export function SupplierRowActions({
  supplier,
  disabled = false,
  statusPending = false,
  onEdit,
  onToggleStatus,
  onEndpoints,
  onAuthMethods,
  onResources,
  onModelPolicy,
  onCopy,
  onRecharge,
  onDelete,
}: SupplierRowActionsProps) {
  const { t } = useTranslation();
  const enabled = supplier.status === 1;
  const items: RowActionsMenuItem[] = [
    {
      key: 'endpoints',
      label: t('admin.upstream.supplier.actions.endpoints'),
      icon: <Link2 className="h-4 w-4" />,
      disabled,
      onSelect: onEndpoints,
    },
    {
      key: 'auth-methods',
      label: t('admin.upstream.supplier.actions.authMethods'),
      icon: <KeyRound className="h-4 w-4" />,
      disabled,
      onSelect: onAuthMethods,
    },
    {
      key: 'resources',
      label: t('admin.upstream.supplier.actions.resources'),
      icon: <Layers className="h-4 w-4" />,
      disabled,
      onSelect: onResources,
    },
    {
      key: 'model-policy',
      label: t('admin.upstream.supplier.actions.modelPolicy'),
      icon: <ShieldOff className="h-4 w-4" />,
      disabled,
      onSelect: onModelPolicy,
    },
    {
      key: 'copy',
      label: t('admin.upstream.supplier.actions.copy'),
      icon: <Copy className="h-4 w-4" />,
      disabled,
      onSelect: onCopy,
    },
    ...(supplier.supplierType === 'relay'
      ? [{
        key: 'recharge',
        label: t('admin.upstream.supplier.recharge.actions.recharge'),
        icon: <Wallet className="h-4 w-4" />,
        disabled,
        onSelect: onRecharge,
      }]
      : []),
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
          ? t('admin.upstream.supplier.actions.disable')
          : t('admin.upstream.supplier.actions.enable')}
      </button>
      <RowActionsOverflow
        label={t('admin.upstream.supplier.actions.more')}
        items={items}
        disabled={disabled}
        testId="supplier"
      />
    </div>
  );
}
