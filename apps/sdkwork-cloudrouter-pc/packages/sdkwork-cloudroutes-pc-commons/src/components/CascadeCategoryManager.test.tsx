// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  CascadeCategoryManager,
  type CascadeCategoryNode,
  type CascadeCategoryManagerLabels,
} from './CascadeCategoryManager';

const labels: CascadeCategoryManagerLabels = {
  columnTitles: ['L1', 'L2', 'L3', 'L4', 'L5'],
  loading: 'Loading',
  empty: 'No categories',
  emptyColumn: 'No children',
  selectHint: 'Select a parent first',
};

function node(id: string, parentId: string | undefined, displayName: string): CascadeCategoryNode {
  return { id, ...(parentId ? { parentId } : {}), displayName };
}

const items: CascadeCategoryNode[] = [
  node('l1', undefined, 'Level one'),
  node('l2', 'l1', 'Level two'),
  node('l3', 'l2', 'Level three'),
  node('l4', 'l3', 'Level four'),
  node('l5', 'l4', 'Level five'),
];

afterEach(cleanup);

describe('CascadeCategoryManager', () => {
  it('renders five cascade columns and drills through five levels', () => {
    const onSelect = vi.fn();
    render(
      <CascadeCategoryManager
        actions={{ node: (item) => <button type="button">{`edit ${item.id}`}</button> }}
        items={items}
        labels={labels}
        onSelect={onSelect}
      />,
    );

    expect(screen.getAllByRole('listbox')).toHaveLength(5);
    expect(screen.getByText('Level one')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Level one'));
    expect(screen.getByText('Level two')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Level two'));
    fireEvent.click(screen.getByText('Level three'));
    fireEvent.click(screen.getByText('Level four'));
    expect(screen.getByText('Level five')).toBeInTheDocument();
    expect(onSelect).toHaveBeenCalledTimes(4);

    // Level 5 has no deeper column action and its node is selectable.
    expect(screen.getByRole('button', { name: 'edit l5' })).toBeInTheDocument();
  });

  it('renders column-level create slots and respects maxDepth', () => {
    render(
      <CascadeCategoryManager
        actions={{ create: (level) => <button type="button">{`create L${level}`}</button> }}
        items={items}
        labels={labels}
        maxDepth={3}
      />,
    );

    expect(screen.getAllByRole('listbox')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'create L1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'create L3' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'create L4' })).toBeNull();
  });

  it('keeps the selected path when the item list is refreshed', () => {
    const { rerender } = render(
      <CascadeCategoryManager items={items} labels={labels} />,
    );
    fireEvent.click(screen.getByText('Level one'));
    fireEvent.click(screen.getByText('Level two'));
    expect(screen.getByText('Level three')).toBeInTheDocument();

    rerender(
      <CascadeCategoryManager
        items={items.map((item) => ({ ...item, displayName: `${item.displayName}!` }))}
        labels={labels}
      />,
    );

    expect(screen.getByText('Level one!')).toBeInTheDocument();
    expect(screen.getByText('Level two!')).toBeInTheDocument();
    expect(screen.getByText('Level three!')).toBeInTheDocument();
  });

  it('follows a selected node when it is re-parented under another root', () => {
    const roots: CascadeCategoryNode[] = [
      node('a', undefined, 'Root A'),
      node('b', undefined, 'Root B'),
      node('child', 'a', 'Child'),
    ];
    const { rerender } = render(<CascadeCategoryManager items={roots} labels={labels} />);
    fireEvent.click(screen.getByText('Root A'));
    fireEvent.click(screen.getByText('Child'));

    rerender(
      <CascadeCategoryManager
        items={roots.map((item) => item.id === 'child' ? { ...item, parentId: 'b' } : item)}
        labels={labels}
      />,
    );

    // The cached path ids still start at Root A; resolving by the selected
    // node's current parent chain keeps it visible under Root B.
    expect(screen.getByText('Child')).toBeInTheDocument();
    const selectedRoot = screen.getByRole('option', { name: /Root B/u });
    expect(selectedRoot).toHaveAttribute('aria-selected', 'true');
  });

  it('reports drag-and-drop reordering among siblings', () => {
    const reorder = vi.fn();
    const roots: CascadeCategoryNode[] = [
      node('a', undefined, 'Root A'),
      node('b', undefined, 'Root B'),
    ];
    render(
      <CascadeCategoryManager
        actions={{ reorder }}
        items={roots}
        labels={{ ...labels, dragHint: 'Drag to reorder' }}
      />,
    );

    const dataTransfer = {
      dropEffect: 'move',
      effectAllowed: 'move',
      setData: vi.fn(),
    };
    const rowA = screen.getByText('Root A').closest('[draggable="true"]') as HTMLElement;
    const rowB = screen.getByText('Root B').closest('[draggable="true"]') as HTMLElement;
    fireEvent.dragStart(rowA, { dataTransfer });
    fireEvent.dragOver(rowB, { clientY: 10, dataTransfer });
    fireEvent.drop(rowB, { dataTransfer });

    expect(reorder).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a' }),
      expect.objectContaining({ id: 'b' }),
      'after',
    );
  });

  it('applies an initial path that arrives after the tree loads', () => {
    const { rerender } = render(
      <CascadeCategoryManager initialPathIds={['l1', 'l2']} items={[]} labels={labels} />,
    );
    rerender(
      <CascadeCategoryManager initialPathIds={['l1', 'l2']} items={items} labels={labels} />,
    );

    expect(screen.getByText('Level two')).toBeInTheDocument();
    expect(screen.getByText('Level three')).toBeInTheDocument();
  });

  it('does not clear the selection during a transient empty reload', () => {
    const { rerender } = render(
      <CascadeCategoryManager items={items} labels={labels} />,
    );
    fireEvent.click(screen.getByText('Level one'));
    expect(screen.getByText('Level two')).toBeInTheDocument();

    rerender(<CascadeCategoryManager items={[]} labels={labels} />);
    rerender(<CascadeCategoryManager items={items} labels={labels} />);

    expect(screen.getByText('Level one')).toBeInTheDocument();
    expect(screen.getByText('Level two')).toBeInTheDocument();
  });

  it('applies a deep-link path that changes after mount instead of ignoring it', () => {
    const { rerender } = render(
      <CascadeCategoryManager initialPathIds={['l1']} items={items} labels={labels} />,
    );
    // l1 selected: column 2 lists its children but nothing below is selected.
    expect(screen.getByText('Level two')).toBeInTheDocument();
    expect(screen.queryByText('Level three')).toBeNull();

    rerender(
      <CascadeCategoryManager initialPathIds={['l1', 'l2']} items={items} labels={labels} />,
    );

    expect(screen.getByText('Level three')).toBeInTheDocument();
  });

  it('gives each level its own bounded vertical scroll viewport', () => {
    render(<CascadeCategoryManager items={items} labels={labels} />);

    const manager = document.querySelector('[data-cascade-category-manager]');
    expect(manager?.className).toContain('flex-1');
    expect(manager?.className).toContain('min-h-0');

    const listboxes = screen.getAllByRole('listbox');
    expect(listboxes).toHaveLength(5);
    for (const listbox of listboxes) {
      // `overflow-y-auto` only scrolls when the column is height-bounded; the
      // `min-h-0` + `h-full` chain is what lets a long level stay inside the
      // page instead of being clipped by the shell.
      expect(listbox.className).toContain('overflow-y-auto');
      expect(listbox.className).toContain('min-h-0');
      const column = listbox.closest('[data-cascade-column]') as HTMLElement | null;
      expect(column?.className).toContain('h-full');
      expect(column?.className).toContain('min-h-0');
    }
  });

  it('requests the next page when a column is scrolled to the bottom', () => {
    const onLoadMore = vi.fn();
    render(
      <CascadeCategoryManager
        items={items}
        labels={labels}
        pagination={{
          hasMore: (_parent, level) => level === 0,
          loading: () => false,
          loadMore: 'Load more',
          loadingLabel: 'Loading more',
          retry: 'Retry',
          onLoadMore,
        }}
      />,
    );

    const rootListbox = screen.getAllByRole('listbox')[0] as HTMLElement;
    fireEvent.scroll(rootListbox);

    expect(onLoadMore).toHaveBeenCalledWith(undefined, 0);
  });

  it('renders one load-more control per paginated column and blocks a second request', () => {
    const onLoadMore = vi.fn();
    const { rerender } = render(
      <CascadeCategoryManager
        items={items}
        labels={labels}
        pagination={{
          hasMore: (_parent, level) => level === 0,
          loading: () => false,
          loadMore: 'Load more',
          loadingLabel: 'Loading more',
          retry: 'Retry',
          onLoadMore,
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    rerender(
      <CascadeCategoryManager
        items={items}
        labels={labels}
        pagination={{
          hasMore: (_parent, level) => level === 0,
          loading: (_parent, level) => level === 0,
          loadMore: 'Load more',
          loadingLabel: 'Loading more',
          retry: 'Retry',
          onLoadMore,
        }}
      />,
    );

    const busy = screen.getByRole('button', { name: /Loading more/u });
    expect(busy).toBeDisabled();
  });

  it('shows a column pagination failure with a retry action', () => {
    const onRetry = vi.fn();
    render(
      <CascadeCategoryManager
        items={items}
        labels={labels}
        pagination={{
          error: (_parent, level) => (level === 0 ? 'Page failed' : undefined),
          hasMore: () => false,
          loading: () => false,
          loadMore: 'Load more',
          loadingLabel: 'Loading more',
          retry: 'Retry',
          onLoadMore: () => undefined,
          onRetry,
        }}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Page failed');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledWith(undefined, 0);
  });
});
