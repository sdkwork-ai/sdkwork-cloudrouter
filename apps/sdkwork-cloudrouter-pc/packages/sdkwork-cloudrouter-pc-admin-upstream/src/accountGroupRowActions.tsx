import {
  Calculator,
  CircleDollarSign,
  Copy,
  Cpu,
  Edit3,
  Layers,
  Loader2,
  Power,
  PowerOff,
  Search,
  ShieldOff,
  Star,
  Tags,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UpstreamAccountGroup } from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import {
  ROW_ACTION_BUTTON_CLASS,
  RowActionsOverflow,
  type RowActionsMenuItem,
} from './rowActionsMenu';

export interface AccountGroupRowActionsProps {
  group: UpstreamAccountGroup;
  /** Disables every command while any row mutation is in flight. */
  disabled?: boolean;
  /** Shows the lifecycle toggle spinner for this row while its update runs. */
  statusPending?: boolean;
  onEdit: () => void;
  onToggleStatus: () => void;
  onSetDefault: () => void;
  onResources: () => void;
  onSupportedModels: () => void;
  onPrices: () => void;
  onBillingTest: () => void;
  onExplain: () => void;
  onModelBlacklist: () => void;
  onTags: () => void;
  onCopy: () => void;
  onDelete: () => void;
}

/**
 * Row commands for an account group.
 *
 * Only edit and the enable/disable lifecycle toggle stay visible; the other
 * eight configuration and maintenance commands live in the overflow menu.
 */
export function AccountGroupRowActions({
  group,
  disabled = false,
  statusPending = false,
  onEdit,
  onToggleStatus,
  onSetDefault,
  onResources,
  onSupportedModels,
  onPrices,
  onBillingTest,
  onExplain,
  onModelBlacklist,
  onTags,
  onCopy,
  onDelete,
}: AccountGroupRowActionsProps) {
  const { t } = useTranslation();
  const enabled = group.status === 1;
  const moreLabel = t('admin.upstream.accountGroup.actions.more');
  const items: RowActionsMenuItem[] = [
    ...(!group.isDefault
      ? [{
        key: 'set-default',
        label: t('admin.upstream.accountGroup.actions.setDefault'),
        icon: <Star className="h-4 w-4" />,
        disabled,
        onSelect: onSetDefault,
      }]
      : []),
    {
      key: 'resources',
      label: t('admin.upstream.accountGroup.actions.resources'),
      icon: <Layers className="h-4 w-4" />,
      disabled,
      onSelect: onResources,
    },
    {
      key: 'prices',
      label: t('admin.upstream.accountGroup.actions.prices'),
      icon: <CircleDollarSign className="h-4 w-4" />,
      disabled,
      onSelect: onPrices,
    },
    {
      key: 'supported-models',
      label: t('admin.upstream.accountGroup.actions.supportedModels'),
      icon: <Cpu className="h-4 w-4" />,
      disabled,
      onSelect: onSupportedModels,
    },
    {
      key: 'billing-test',
      label: t('admin.upstream.accountGroup.actions.billingTest'),
      icon: <Calculator className="h-4 w-4" />,
      disabled,
      onSelect: onBillingTest,
    },
    {
      key: 'explain',
      label: t('admin.upstream.accountGroup.actions.explain'),
      icon: <Search className="h-4 w-4" />,
      disabled,
      onSelect: onExplain,
    },
    {
      key: 'model-blacklist',
      label: t('admin.upstream.accountGroup.actions.modelBlacklist'),
      icon: <ShieldOff className="h-4 w-4" />,
      disabled,
      onSelect: onModelBlacklist,
    },
    {
      key: 'tags',
      label: t('admin.upstream.accountGroup.actions.tags'),
      icon: <Tags className="h-4 w-4" />,
      disabled,
      onSelect: onTags,
    },
    {
      key: 'copy',
      label: t('admin.upstream.accountGroup.actions.copy'),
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
          ? t('admin.upstream.accountGroup.actions.disable')
          : t('admin.upstream.accountGroup.actions.enable')}
      </button>
      <RowActionsOverflow
        label={moreLabel}
        items={items}
        disabled={disabled}
        testId="account-group"
      />
    </div>
  );
}
