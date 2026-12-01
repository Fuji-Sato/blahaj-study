import { BellRing, CalendarDays, CalendarPlus, ChevronRight, Coffee } from 'lucide-react';
import { formatTime } from '../hooks/useSchedule';
import { cx } from '../utils/helpers';

const inWords = (min) => (min < 60 ? `${min}m` : `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ''}`);

/** Small "class badge" used next to Blåhaj and in the header. */
export function ClassBadge({ schedule, className }) {
  const { active, activeLeft, next, nextIn } = schedule;
  if (active)
    return (
      <span className={cx('inline-flex items-center gap-1 rounded-full bg-haj-coral px-2 py-0.5 text-[10px] font-extrabold text-white shadow-soft', className)}>
        <BellRing size={10} /> {active.subject} · now
      </span>
    );
  if (next && nextIn <= 30)
    return (
      <span className={cx('inline-flex items-center gap-1 rounded-full bg-haj px-2 py-0.5 text-[10px] font-extrabold text-white shadow-soft', className)}>
        <BellRing size={10} className="animate-pulse" /> {next.subject} · {inWords(nextIn)}
      </span>
    );
  return null;
}

/** Today's class status + entry point to the schedule. */
export default function TodayCard({ schedule, onOpen, className }) {
  const { classes, today, active, activeLeft, next, nextIn } = schedule;
  const soon = next && nextIn <= 30;

  let icon = CalendarDays;
  let title;
  let sub;
  if (!classes.length) {
    icon = CalendarPlus;
    title = 'Add your class schedule';
    sub = 'Upload a screenshot or type it in~';
  } else if (active) {
    icon = BellRing;
    title = active.subject;
    sub = `in class now · ${inWords(activeLeft)} left${active.room ? ` · ${active.room}` : ''}`;
  } else if (next) {
    icon = soon ? BellRing : CalendarDays;
    title = next.subject;
    sub = `${formatTime(next.start)} · in ${inWords(nextIn)}${next.room ? ` · ${next.room}` : ''}`;
  } else if (today.length) {
    icon = Coffee;
    title = 'Classes done for today';
    sub = 'you did it~ ♡';
  } else {
    icon = Coffee;
    title = 'No classes today';
    sub = 'study at your own pace ( ˘ᵕ˘ )';
  }
  const Icon = icon;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cx(
        'card flex w-full items-center gap-3 p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-lift',
        'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-haj-coral/40',
        className,
      )}
      aria-label={`Class schedule. ${title}. ${sub}`}
      data-guide="schedule"
    >
      <span
        className={cx(
          'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl',
          active ? 'bg-haj-coral text-white' : soon ? 'bg-haj text-white' : 'bg-haj-mist text-haj',
        )}
      >
        <Icon size={18} />
        {(active || soon) && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full border-2 border-white bg-haj-coral" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-extrabold uppercase tracking-wider text-haj-muted">
          {active ? 'Now' : next ? 'Up next' : 'Today'}
        </span>
        <span className="block truncate text-sm font-black text-haj-deep">{title}</span>
        <span className="block truncate text-[11px] font-bold text-haj-muted">{sub}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-haj-muted" />
    </button>
  );
}
