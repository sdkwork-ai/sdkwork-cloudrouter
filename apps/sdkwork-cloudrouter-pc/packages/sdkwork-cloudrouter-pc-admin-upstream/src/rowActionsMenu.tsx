import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { MoreHorizontal } from 'lucide-react';

export const ROW_ACTION_BUTTON_CLASS =
  'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10';

export const ROW_ACTION_ICON_BUTTON_CLASS =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10';

/**
 * One command inside a table row's overflow menu.
 *
 * Admin tables keep only the two commands an operator runs on almost every
 * row as permanent buttons — edit, and the lifecycle enable/disable toggle —
 * and move everything else behind one trigger. Ten outlined icon buttons
 * crowded the action cell and made the table harder to scan; one trigger keeps
 * the column narrow and every command discoverable in a stable order.
 */
export interface RowActionsMenuItem {
  /** Stable identity, used as the React key and for the row test hook. */
  key: string;
  /** Localized command label. */
  label: string;
  /** Optional leading glyph for quick recognition; hidden from assistive tech. */
  icon?: ReactNode;
  /** `danger` paints a destructive command (delete) in the alert tone. */
  tone?: 'default' | 'danger';
  /** Disabled while the row's own command is in flight. */
  disabled?: boolean;
  /** Adds a divider above this command when it is not the first item. */
  dividerBefore?: boolean;
  /** Runs the command; the menu closes before it is invoked. */
  onSelect: () => void;
}

export interface RowActionsMenuProps {
  /** Localized trigger label, e.g. “More actions”. */
  label: string;
  /** Commands that would otherwise render as extra buttons in the action cell. */
  items: readonly RowActionsMenuItem[];
  /** Trigger class; defaults to the host console's secondary button. */
  triggerClassName?: string;
  /**
   * Custom trigger content for callers that need an icon-only button.
   *
   * The callback receives the expanded state, toggle handler and menu id so
   * the trigger can own its visual look while keeping the menu relationship
   * accessible.
   */
  trigger?: (state: { open: boolean; toggle: () => void; menuId: string }) => ReactNode;
  /** Disables the trigger while a row command is running. */
  disabled?: boolean;
  /** Value rendered as `data-admin-row-menu`, for tests and e2e hooks. */
  testId?: string;
}

const PANEL_CLASS =
  'fixed z-40 flex min-w-48 max-w-64 flex-col gap-0.5 rounded-lg border border-slate-200 bg-white p-1 shadow-xl dark:border-zinc-800 dark:bg-zinc-900';

const ITEM_CLASS =
  'flex w-full items-center gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-200 dark:hover:bg-zinc-800';

const DANGER_ITEM_CLASS =
  'flex w-full items-center gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-sm text-rose-600 transition-colors hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/40';

const DEFAULT_TRIGGER_CLASS = 'admin-button admin-button--secondary';

/**
 * Overflow menu for one account-group row.
 *
 * Rendered inline (no portal) because every composing host already renders its
 * drawers and confirm dialogs that way through `position: fixed`, and no admin
 * surface wraps a list in a transformed container that would turn this panel
 * into a child of the row. Opening it measures the trigger, so the panel flips
 * above a row that sits near the bottom of the viewport instead of being cut
 * off, and any scroll or viewport resize closes it rather than leaving a
 * detached panel behind.
 */
export function RowActionsMenu({
  label,
  items,
  triggerClassName,
  trigger,
  disabled = false,
  testId,
}: RowActionsMenuProps) {
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const menuId = useId();

  const close = useCallback(() => {
    setOpen(false);
    setPosition(null);
  }, []);

  const toggle = useCallback(() => {
    setOpen((previous) => !previous);
  }, []);

  // A closed panel keeps no placement, so the next open re-measures instead of
  // flashing the previous row's coordinates.
  useEffect(() => {
    if (!open) setPosition(null);
  }, [open]);

  useEffect(() => {
    if (disabled && open) close();
  }, [close, disabled, open]);

  const focusTrigger = useCallback(() => {
    anchorRef.current?.querySelector<HTMLElement>('button')?.focus();
  }, []);

  // Measure after mount and before paint so the panel never appears at the
  // top-left corner of the viewport for one frame.
  useLayoutEffect(() => {
    if (!open) return;
    const anchorElement = anchorRef.current;
    const panelElement = panelRef.current;
    if (!anchorElement || !panelElement) return;
    const anchorRect = anchorElement.getBoundingClientRect();
    const panelRect = panelElement.getBoundingClientRect();
    const margin = 8;
    const gap = 4;
    const maxLeft = Math.max(margin, window.innerWidth - panelRect.width - margin);
    const left = Math.min(Math.max(margin, anchorRect.right - panelRect.width), maxLeft);
    const below = anchorRect.bottom + gap;
    const above = anchorRect.top - panelRect.height - gap;
    const fitsBelow = below + panelRect.height <= window.innerHeight - margin;
    const desiredTop = fitsBelow || above < margin ? below : above;
    const maxTop = Math.max(margin, window.innerHeight - panelRect.height - margin);
    const top = Math.min(Math.max(margin, desiredTop), maxTop);
    setPosition({ top, left });
  }, [open]);

  // Focus the first command once the panel is placed, so keyboard operators land
  // inside the menu instead of having to tab back into it.
  useEffect(() => {
    if (!open || position === null) return;
    panelRef.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
  }, [open, position]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target) === true) return;
      if (anchorRef.current?.contains(target) === true) return;
      close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      close();
      focusTrigger();
    };
    const handleViewportChange = () => close();
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, close, focusTrigger]);

  const handlePanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }
    const commands = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [],
    );
    if (commands.length === 0) return;
    event.preventDefault();
    if (event.key === 'Home') {
      commands[0]?.focus();
      return;
    }
    if (event.key === 'End') {
      commands[commands.length - 1]?.focus();
      return;
    }
    const currentIndex = commands.indexOf(document.activeElement as HTMLElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const nextIndex = (currentIndex + step + commands.length) % commands.length;
    commands[nextIndex]?.focus();
  };

  if (items.length === 0) return null;

  return (
    <span className="relative inline-flex" ref={anchorRef}>
      {trigger ? (
        trigger({ open, toggle, menuId })
      ) : (
        <button
          aria-controls={menuId}
          aria-expanded={open}
          aria-haspopup="menu"
          className={triggerClassName ?? DEFAULT_TRIGGER_CLASS}
          data-admin-row-menu={testId}
          disabled={disabled}
          onClick={toggle}
          type="button"
        >
          {label}
        </button>
      )}
      {open ? (
        <div
          aria-label={label}
          className={PANEL_CLASS}
          data-admin-row-menu-panel={testId}
          id={menuId}
          onKeyDown={handlePanelKeyDown}
          ref={panelRef}
          role="menu"
          style={{
            top: position?.top ?? 0,
            left: position?.left ?? 0,
            visibility: position === null ? 'hidden' : 'visible',
          }}
        >
          {items.map((item, index) => (
            <Fragment key={item.key}>
              {item.dividerBefore && index > 0 ? (
                <div className="my-0.5 h-px bg-slate-200 dark:bg-zinc-800" role="separator" />
              ) : null}
              <button
                className={item.tone === 'danger' ? DANGER_ITEM_CLASS : ITEM_CLASS}
                data-admin-row-menu-item={item.key}
                disabled={item.disabled === true}
                onClick={() => {
                  close();
                  item.onSelect();
                }}
                role="menuitem"
                type="button"
              >
                {item.icon ? (
                  <span aria-hidden="true" className="flex shrink-0 items-center">
                    {item.icon}
                  </span>
                ) : null}
                {item.label}
              </button>
            </Fragment>
          ))}
        </div>
      ) : null}
    </span>
  );
}

/**
 * Standard icon-only trigger for the row overflow menu.
 *
 * Keeps the trigger's accessibility relationship and measurement anchor in one
 * place so every admin table gets the same compact affordance.
 */
export function RowActionsOverflow({
  label,
  items,
  disabled = false,
  testId,
}: {
  label: string;
  items: readonly RowActionsMenuItem[];
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <RowActionsMenu
      label={label}
      items={items}
      disabled={disabled}
      testId={testId}
      trigger={({ open, toggle, menuId }) => (
        <button
          type="button"
          aria-controls={menuId}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={label}
          title={label}
          className={ROW_ACTION_ICON_BUTTON_CLASS}
          disabled={disabled}
          onClick={toggle}
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    />
  );
}
