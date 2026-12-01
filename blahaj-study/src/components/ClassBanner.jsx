import { BellRing, MapPin, X } from 'lucide-react';
import { PlushBlahaj } from './BlahajMascot';
import { formatTime } from '../hooks/useSchedule';

/** Cute banner when a class is on now or starts within 30 minutes. */
export default function ClassBanner({ schedule, nickname, onOpen, onDismiss }) {
  const { active, activeLeft, next, nextIn } = schedule;
  const c = active ?? (next && nextIn <= 30 ? next : null);
  if (!c) return null;
  const now = !!active;
  return (
    <div className="flex animate-pop-in items-center gap-3 rounded-3xl border border-haj-coral/40 bg-gradient-to-r from-haj-coral/15 via-white to-white p-3 pr-2 shadow-soft" role="status" data-guide="class-banner">
      <PlushBlahaj mood={now ? 'proud' : 'happy'} interactive={false} className="w-16 shrink-0" />
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-haj-coral-deep">
          <BellRing size={11} className={now ? '' : 'animate-pulse'} /> {now ? 'Class now' : `In ${nextIn} min`}
        </p>
        <p className="truncate font-black text-haj-deep">{c.subject}</p>
        <p className="flex flex-wrap items-center gap-x-2 text-xs font-bold text-haj-muted">
          <span>
            {formatTime(c.start)} – {formatTime(c.end)}
          </span>
          {c.room && (
            <span className="flex items-center gap-0.5">
              <MapPin size={11} /> {c.room}
            </span>
          )}
          <span className="text-haj-coral-deep">{now ? `${activeLeft} min left~ good luck ♡` : `grab your stuff${nickname ? `, ${nickname}` : ''}~ rawr`}</span>
        </p>
      </button>
      <button type="button" className="icon-btn shrink-0" onClick={onDismiss} aria-label="Dismiss reminder">
        <X size={16} />
      </button>
    </div>
  );
}
