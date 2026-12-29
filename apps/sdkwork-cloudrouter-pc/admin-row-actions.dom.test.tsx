// @vitest-environment jsdom

/**
 * DOM-level regression for the shared admin row overflow menu.
 *
 * Every capability catalog (skills, connectors, plugins, experts) renders one
 * of these panels per row, so the contract that matters is behavioural: the
 * inline edit and lifecycle buttons must stay outside the panel, every
 * secondary command must be reachable from it, a page-owned command must close
 * the panel before it runs, and the panel must never trap focus or survive an
 * outside click. The three copies live in sibling repositories; this test rides
 * on the copy the Cloud Router host composes so a regression in the pattern is
 * caught here before it reaches the catalogs.
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AccountGroupRowActionsProps } from './packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountGroupRowActions';
import type { AccountRowActionsProps } from './packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountRowActions';
import type { SupplierRowActionsProps } from './packages/sdkwork-cloudrouter-pc-admin-upstream/src/supplierRowActions';

vi.mock('react-i18next', () => {
  const dictionary: Record<string, string> = {
    'common.actions.delete': 'Delete',
    'common.actions.edit': 'Edit',
    'admin.upstream.accountGroup.actions.more': 'More actions',
    'admin.upstream.accountGroup.actions.enable': 'Enable',
    'admin.upstream.accountGroup.actions.disable': 'Disable',
    'admin.upstream.accountGroup.actions.setDefault': 'Set default',
    'admin.upstream.accountGroup.actions.resources': 'Resource grants',
    'admin.upstream.accountGroup.actions.prices': 'Resource pricing',
    'admin.upstream.accountGroup.actions.supportedModels': 'Set supported models',
    'admin.upstream.accountGroup.actions.billingTest': 'Billing test',
    'admin.upstream.accountGroup.actions.explain': 'Route explain',
    'admin.upstream.accountGroup.actions.modelBlacklist': 'Model blacklist',
    'admin.upstream.accountGroup.actions.tags': 'Edit tags',
    'admin.upstream.accountGroup.actions.copy': 'Copy',
    'admin.upstream.supplier.actions.more': 'More actions',
    'admin.upstream.supplier.actions.enable': 'Enable',
    'admin.upstream.supplier.actions.disable': 'Disable',
    'admin.upstream.supplier.actions.endpoints': 'Endpoints',
    'admin.upstream.supplier.actions.authMethods': 'Auth methods',
    'admin.upstream.supplier.actions.resources': 'Resource grants',
    'admin.upstream.supplier.actions.modelPolicy': 'Model access policy',
    'admin.upstream.supplier.actions.copy': 'Duplicate',
    'admin.upstream.supplier.recharge.actions.recharge': 'Recharge',
    'admin.upstream.account.actions.more': 'More actions',
    'admin.upstream.account.actions.credentials': 'Credentials',
    'admin.upstream.account.actions.resources': 'Resource grants',
    'admin.upstream.account.actions.verify': 'Verify connection',
    'admin.upstream.account.actions.groups': 'Manage groups',
    'admin.upstream.account.actions.move': 'Move to',
    'admin.upstream.account.actions.copyTo': 'Copy to',
    'admin.upstream.account.actions.copy': 'Duplicate',
    'admin.upstream.account.actions.enable': 'Enable',
    'admin.upstream.account.actions.disable': 'Disable',
  };
  return {
    useTranslation: () => ({
      t: (key: string) => dictionary[key] ?? key,
      i18n: { language: 'en-US' },
    }),
  };
});

const { RowActionsMenu } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-plugin/src/components/RowActionsMenu.tsx'
);
const { AccountGroupRowActions } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountGroupRowActions.tsx'
);
const { SupplierRowActions } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-upstream/src/supplierRowActions.tsx'
);
const { AccountRowActions } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-upstream/src/accountRowActions.tsx'
);

afterEach(() => {
  cleanup();
});

function renderRow(overrides?: {
  onArchive?: () => void;
  onDelete?: () => void;
  withHostActions?: boolean;
}) {
  const onArchive = overrides?.onArchive ?? vi.fn();
  const onDelete = overrides?.onDelete ?? vi.fn();
  const withHostActions = overrides?.withHostActions ?? true;
  render(
    <table>
      <tbody>
        <tr>
          <td>
            <button type="button">Edit</button>
            <button type="button">Disable</button>
            <RowActionsMenu
              items={[
                { key: 'archive', label: 'Archive', onSelect: onArchive },
                { key: 'delete', label: 'Delete', onSelect: onDelete, tone: 'danger' },
              ]}
              label="More actions"
              testId="catalog"
            >
              {withHostActions ? (
                <button data-admin-row-action="set-featured" type="button">
                  Set featured
                </button>
              ) : null}
            </RowActionsMenu>
          </td>
        </tr>
      </tbody>
    </table>,
  );
  return { onArchive, onDelete };
}

async function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  return screen.findByRole('menu', { name: 'More actions' });
}

describe('admin row actions menu', () => {
  it('keeps edit and the lifecycle switch outside the overflow panel', async () => {
    renderRow();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Disable' })).toBeDefined();
    expect(screen.queryByRole('menu')).toBeNull();

    const menu = await openMenu();
    // The two permanent buttons stay in the row; only the secondary commands
    // and the host-owned placements live inside the panel.
    expect(within(menu).queryByRole('menuitem', { name: 'Edit' })).toBeNull();
    expect(within(menu).getByRole('menuitem', { name: 'Archive' })).toBeDefined();
    expect(within(menu).getByRole('menuitem', { name: 'Delete' })).toBeDefined();
    expect(within(menu).getByRole('button', { name: 'Set featured' })).toBeDefined();
  });

  it('runs a command and closes the panel', async () => {
    const { onArchive } = renderRow();
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Archive' }));
    expect(onArchive).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('marks the destructive command and keeps host actions above the divider', async () => {
    renderRow();
    const menu = await openMenu();
    const deleteItem = within(menu).getByRole('menuitem', { name: 'Delete' });
    expect(deleteItem.getAttribute('data-admin-row-menu-item')).toBe('delete');
    const children = Array.from(menu.children);
    const groupIndex = children.findIndex((element) => element.getAttribute('role') === 'group');
    const firstItemIndex = children.findIndex(
      (element) => element.getAttribute('role') === 'menuitem',
    );
    expect(groupIndex).toBe(0);
    expect(firstItemIndex).toBeGreaterThan(groupIndex);
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    renderRow();
    await openMenu();
    const trigger = screen.getByRole('button', { name: 'More actions' });
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  it('closes when the operator clicks outside the panel', async () => {
    renderRow();
    await openMenu();
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('renders no trigger when the row has no secondary command and no host action', () => {
    render(<RowActionsMenu items={[]} label="More actions" />);
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
  });
});

const baseAccountGroup: AccountGroupRowActionsProps['group'] = {
  billingSchedule: null,
  description: null,
  environment: 1,
  fallbackMode: 'none' as const,
  groupCode: 'group-test',
  groupName: 'Test group',
  groupNameI18n: null,
  groupType: 'llm' as const,
  id: 'group-1',
  isDefault: false,
  modelBlacklist: [],
  modelWhitelist: [],
  priority: 100,
  routingStrategy: 'least_cost' as const,
  saleMultiplier: '1',
  status: 1,
  supportedModels: [],
  supportedVendors: [],
  tags: [],
  version: '1',
};

function renderAccountGroupActions(
  groupOverrides: Partial<AccountGroupRowActionsProps['group']> = {},
  propOverrides: Partial<AccountGroupRowActionsProps> = {},
) {
  const callbacks = {
    onEdit: vi.fn(),
    onToggleStatus: vi.fn(),
    onSetDefault: vi.fn(),
    onResources: vi.fn(),
    onSupportedModels: vi.fn(),
    onPrices: vi.fn(),
    onBillingTest: vi.fn(),
    onExplain: vi.fn(),
    onModelBlacklist: vi.fn(),
    onTags: vi.fn(),
    onCopy: vi.fn(),
    onDelete: vi.fn(),
  };
  render(
    <AccountGroupRowActions
      group={{ ...baseAccountGroup, ...groupOverrides }}
      {...callbacks}
      {...propOverrides}
    />,
  );
  return callbacks;
}

async function openAccountGroupMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  return screen.findByRole('menu', { name: 'More actions' });
}

describe('account group row actions', () => {
  it('keeps edit and the lifecycle toggle outside the overflow menu', async () => {
    renderAccountGroupActions();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Disable' })).toBeDefined();
    expect(screen.queryByRole('menu')).toBeNull();

    const menu = await openAccountGroupMenu();
    expect(within(menu).queryByRole('menuitem', { name: 'Edit' })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: 'Disable' })).toBeNull();
    for (const label of [
      'Set default',
      'Resource grants',
      'Resource pricing',
      'Set supported models',
      'Billing test',
      'Route explain',
      'Model blacklist',
      'Edit tags',
      'Copy',
      'Delete',
    ]) {
      expect(within(menu).getByRole('menuitem', { name: label })).toBeDefined();
    }
  });

  it('derives the enable or disable label from the group status', () => {
    const activeCallbacks = renderAccountGroupActions({ status: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Disable' }));
    expect(activeCallbacks.onToggleStatus).toHaveBeenCalledTimes(1);

    cleanup();
    const disabledCallbacks = renderAccountGroupActions({ status: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Enable' }));
    expect(disabledCallbacks.onToggleStatus).toHaveBeenCalledTimes(1);
  });

  it('runs an overflow command and omits set-default for the default group', async () => {
    const callbacks = renderAccountGroupActions({ isDefault: true });
    const menu = await openAccountGroupMenu();
    expect(within(menu).queryByRole('menuitem', { name: 'Set default' })).toBeNull();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Resource pricing' }));
    expect(callbacks.onPrices).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });

  it('disables visible and overflow commands while a mutation is pending', () => {
    renderAccountGroupActions({}, { disabled: true });
    expect((screen.getByRole('button', { name: 'Edit' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Disable' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'More actions' }) as HTMLButtonElement).disabled).toBe(true);
  });
});

const baseSupplier: SupplierRowActionsProps['supplier'] = {
  adapterCode: 'openai',
  balanceAmount: null,
  balanceCurrency: null,
  balanceUpdatedAt: null,
  defaultBaseUrl: null,
  defaultVendorCode: 'openai',
  description: null,
  displayName: 'OpenAI',
  docsUrl: null,
  environment: 1,
  healthStatus: 1,
  id: 'supplier-1',
  modelBlacklist: [],
  modelWhitelist: [],
  protocolCode: 'openai_chat_completions',
  protocols: [{
    protocolCode: 'openai_chat_completions',
    baseUrl: 'https://api.openai.com/v1',
  }],
  regionCode: 'global',
  sortOrder: 100,
  status: 1,
  supplierCode: 'openai',
  supplierName: 'OpenAI',
  supplierType: 'official',
  updatedAt: '2026-12-20T00:00:00.000Z',
  uuid: '00000000-0000-0000-0000-000000000001',
  version: '1',
  websiteUrl: null,
};

function renderSupplierActions(
  supplierOverrides: Partial<SupplierRowActionsProps['supplier']> = {},
  propOverrides: Partial<SupplierRowActionsProps> = {},
) {
  const callbacks = {
    onEdit: vi.fn(),
    onToggleStatus: vi.fn(),
    onEndpoints: vi.fn(),
    onAuthMethods: vi.fn(),
    onResources: vi.fn(),
    onModelPolicy: vi.fn(),
    onCopy: vi.fn(),
    onRecharge: vi.fn(),
    onDelete: vi.fn(),
  };
  render(
    <SupplierRowActions
      supplier={{ ...baseSupplier, ...supplierOverrides }}
      {...callbacks}
      {...propOverrides}
    />,
  );
  return callbacks;
}

describe('supplier row actions', () => {
  it('keeps edit and the lifecycle toggle outside the overflow menu', async () => {
    renderSupplierActions();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Disable' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const menu = await screen.findByRole('menu', { name: 'More actions' });
    expect(within(menu).queryByRole('menuitem', { name: 'Edit' })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: 'Disable' })).toBeNull();
    for (const label of [
      'Endpoints',
      'Auth methods',
      'Resource grants',
      'Model access policy',
      'Duplicate',
      'Delete',
    ]) {
      expect(within(menu).getByRole('menuitem', { name: label })).toBeDefined();
    }
    expect(within(menu).queryByRole('menuitem', { name: 'Recharge' })).toBeNull();
  });

  it('shows recharge for relay suppliers and toggles the lifecycle label', async () => {
    const callbacks = renderSupplierActions({ supplierType: 'relay', status: 0 });
    expect(screen.getByRole('button', { name: 'Enable' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Enable' }));
    expect(callbacks.onToggleStatus).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const menu = await screen.findByRole('menu', { name: 'More actions' });
    expect(within(menu).getByRole('menuitem', { name: 'Recharge' })).toBeDefined();
  });
});

const baseAccount: AccountRowActionsProps['account'] = {
  accountCode: 'account-test',
  accountName: 'Test account',
  accountType: 'standard',
  authMethodCode: 'api-key',
  billingEnabled: true,
  billingMode: 'prepay',
  contractCostMultiplier: '1',
  defaultBaseUrl: null,
  environment: 1,
  externalAccountId: null,
  healthStatus: 1,
  id: 'account-1',
  mockEnabled: false,
  organizationId: '42',
  preferredEndpointId: null,
  protocols: [],
  quotaLimit: null,
  quotaUsed: null,
  regionCode: null,
  rpmLimit: null,
  status: 1,
  supplierCode: 'openai',
  supplierId: 'supplier-1',
  timeoutMs: 120000,
  updatedAt: '2026-12-20T00:00:00.000Z',
  upstreamBalanceAmount: null,
  upstreamBalanceCurrency: null,
  uuid: '00000000-0000-0000-0000-000000000002',
  version: '1',
};

function renderAccountActions(
  accountOverrides: Partial<AccountRowActionsProps['account']> = {},
  propOverrides: Partial<AccountRowActionsProps> = {},
) {
  const callbacks = {
    onEdit: vi.fn(),
    onToggleStatus: vi.fn(),
    onCredentials: vi.fn(),
    onResources: vi.fn(),
    onVerify: vi.fn(),
    onGroups: vi.fn(),
    onMove: vi.fn(),
    onCopyTo: vi.fn(),
    onCopy: vi.fn(),
    onDelete: vi.fn(),
  };
  render(
    <AccountRowActions
      account={{ ...baseAccount, ...accountOverrides }}
      {...callbacks}
      {...propOverrides}
    />,
  );
  return callbacks;
}

describe('account row actions', () => {
  it('keeps edit and the lifecycle toggle outside the overflow menu', async () => {
    renderAccountActions();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Disable' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const menu = await screen.findByRole('menu', { name: 'More actions' });
    expect(within(menu).queryByRole('menuitem', { name: 'Edit' })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: 'Disable' })).toBeNull();
    for (const label of [
      'Credentials',
      'Resource grants',
      'Verify connection',
      'Manage groups',
      'Move to',
      'Copy to',
      'Duplicate',
      'Delete',
    ]) {
      expect(within(menu).getByRole('menuitem', { name: label })).toBeDefined();
    }
  });

  it('runs the verification entry from the overflow menu', async () => {
    const callbacks = renderAccountActions({ status: 0 });
    expect(screen.getByRole('button', { name: 'Enable' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const menu = await screen.findByRole('menu', { name: 'More actions' });
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Verify connection' }));
    expect(callbacks.onVerify).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
});
