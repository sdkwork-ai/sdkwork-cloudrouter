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

const { RowActionsMenu } = await import(
  './packages/sdkwork-cloudrouter-pc-admin-plugin/src/components/RowActionsMenu.tsx'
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
