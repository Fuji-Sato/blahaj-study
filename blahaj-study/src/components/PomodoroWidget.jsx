import { Coffee, Pause, Play, RotateCcw, SkipForward, Target } from 'lucide-react';
import { cx } from '../utils/helpers';

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function PomodoroWidget({ pomodoro, className }) {
  const { mode, remaining, total, running, sessions, toggle, reset, switchMode } = pomodoro;
  const r = 26;
  const circ = 2 * Math.PI * r;
  const progress = 1 - remaining / total;
  const isFocus = mode === 'focus';

  return (
    <section className={cx('card flex items-center gap-4 p-4', className)} aria-label="Pomodoro timer" data-guide="timer">
      {/* progress ring */}
      <div className="relative h-16 w-16 shrink-0">
        <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
          <circle cx="32" cy="32" r={r} fill="none" stroke="#EAF1F7" strokeWidth="6" />
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke={isFocus ? '#5B7C99' : '#F4A29E'}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - progress)}
            className="transition-[stroke-dashoffset] duration-300"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-haj">
          {isFocus ? <Target size={20} /> : <Coffee size={20} className="text-haj-coral-deep" />}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 inline-flex rounded-xl bg-haj-mist p-0.5 text-[11px] font-extrabold" role="tablist" aria-label="Timer mode">
          {[
            ['focus', 'Focus 25'],
            ['break', 'Break 5'],
          ].map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => mode !== m && switchMode(m)}
              className={cx(
                'whitespace-nowrap rounded-lg px-2.5 py-1 transition',
                mode === m ? 'bg-white text-haj-deep shadow-soft' : 'text-haj-muted hover:text-haj-deep',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="font-black tabular-nums leading-none text-haj-ink">
          <span className="text-3xl">{fmt(remaining)}</span>
        </p>
        <p className="mt-1 text-[11px] font-bold text-haj-muted">
          {sessions} session{sessions === 1 ? '' : 's'} done {sessions > 0 && '🐟'.repeat(Math.min(sessions, 4))}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button type="button" onClick={reset} className="icon-btn" aria-label="Reset timer" title="Reset">
          <RotateCcw size={16} />
        </button>
        <button
          type="button"
          onClick={toggle}
          className={cx('flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-soft transition active:scale-95', running ? 'bg-haj-coral hover:bg-haj-coral-deep' : 'bg-haj hover:bg-haj-deep')}
          aria-label={running ? 'Pause timer' : 'Start timer'}
        >
          {running ? <Pause size={20} /> : <Play size={20} className="translate-x-px" />}
        </button>
        <button
          type="button"
          onClick={() => switchMode(isFocus ? 'break' : 'focus')}
          className="icon-btn"
          aria-label="Skip to next phase"
          title="Skip"
        >
          <SkipForward size={16} />
        </button>
      </div>
    </section>
  );
}
