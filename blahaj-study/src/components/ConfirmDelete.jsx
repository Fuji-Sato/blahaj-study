import { useEffect, useState } from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { cx } from '../utils/helpers';

/**
 * Inline two-step delete (no browser confirm() popups, which are blocked in
 * some embedded contexts). Click the trash → "Delete?" ✓ ✕.
 */
export default function ConfirmDelete({ onConfirm, label = 'Delete', className, size = 16 }) {
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!asking) return undefined;
    const t = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(t);
  }, [asking]);

  if (!asking) {
    return (
      <button
        type="button"
        className={cx('icon-btn hover:!bg-haj-coral/15 hover:!text-haj-coral-deep', className)}
        onClick={(e) => {
          e.stopPropagation();
          setAsking(true);
        }}
        aria-label={label}
        title={label}
      >
        <Trash2 size={size} />
      </button>
    );
  }

  return (
    <span
      className="inline-flex animate-pop-in items-center gap-1 rounded-xl bg-white py-0.5 pl-2 pr-0.5 text-xs font-extrabold text-haj-coral-deep shadow-soft ring-1 ring-haj-coral/40"
      onClick={(e) => e.stopPropagation()}
    >
      Delete?
      <button
        type="button"
        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-haj-coral text-white hover:bg-haj-coral-deep"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
        aria-label={`Confirm ${label.toLowerCase()}`}
      >
        <Check size={14} />
      </button>
      <button
        type="button"
        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-haj-muted hover:bg-haj-mist"
        onClick={() => setAsking(false)}
        aria-label="Cancel"
      >
        <X size={14} />
      </button>
    </span>
  );
}
