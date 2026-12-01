import { useEffect, useState } from 'react';
import { AlertCircle, Check, Cloud, CloudOff, HardDrive, Loader2 } from 'lucide-react';
import { useSyncStatus } from '../services/syncStatus';
import { cx } from '../utils/helpers';

/** Tiny, non-intrusive save state: Saving… → Saved ♡ → (fades to) Synced. */
export default function SyncIndicator({ compact = false, className }) {
  const s = useSyncStatus();
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    if (!s.lastSaved) return undefined;
    setFresh(true);
    const t = setTimeout(() => setFresh(false), 2200);
    return () => clearTimeout(t);
  }, [s.lastSaved]);

  let Icon = Cloud;
  let text = 'Synced';
  let tone = 'text-haj-muted';
  if (s.mode === 'local') {
    Icon = HardDrive;
    text = 'On this device';
  } else if (s.error) {
    Icon = AlertCircle;
    text = 'Couldn’t save';
    tone = 'text-haj-coral-deep';
  } else if (s.offline) {
    Icon = CloudOff;
    text = s.pending ? `Offline · ${s.pending} to sync` : 'Offline';
    tone = 'text-haj-coral-deep';
  } else if (s.pending) {
    Icon = Loader2;
    text = 'Saving…';
    tone = 'text-haj';
  } else if (fresh) {
    Icon = Check;
    text = 'Saved ♡';
    tone = 'text-haj';
  }

  const title = s.error ?? (s.offline ? 'Changes are saved on this device and will sync when you’re back online.' : text);
  return (
    <span
      className={cx('inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-extrabold transition-colors', tone, className)}
      title={title}
      role="status"
      aria-live="polite"
    >
      <Icon size={compact ? 13 : 12} className={Icon === Loader2 ? 'animate-spin' : ''} />
      <span className={cx(compact && !(s.pending || fresh || s.offline || s.error) && 'sr-only')}>{text}</span>
    </span>
  );
}
