import { Loader2 } from 'lucide-react';

/** A live switch for catalog presentation, not a selling or entitlement toggle. */
export function MembershipVisibilitySwitch({ label, visible, busy, onToggle }: {
  label: string;
  visible: boolean;
  busy: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={visible}
      aria-label={label}
      aria-busy={busy}
      disabled={busy}
      onClick={() => onToggle(!visible)}
      className={`mp-visibility-switch inline-flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70 ${visible ? 'justify-end bg-indigo-600 dark:bg-indigo-500' : 'justify-start bg-slate-300 dark:bg-slate-600'}`}
    >
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-indigo-700 shadow-sm">
        {busy ? <Loader2 aria-hidden="true" className="h-3 w-3 animate-spin motion-reduce:animate-none" /> : null}
      </span>
    </button>
  );
}
