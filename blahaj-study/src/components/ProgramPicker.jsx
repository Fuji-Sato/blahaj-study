import { useEffect, useState } from 'react';
import { Check, ChevronDown, Sparkles, X } from 'lucide-react';
import { PlushBlahaj } from './BlahajMascot';
import MathText from './MathText';
import { PROGRAMS, countStarter } from '../data/programs';
import { cx } from '../utils/helpers';

/** Compact pill showing the current program; opens the picker. */
export function ProgramPill({ program, onClick, className }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'inline-flex max-w-full items-center gap-1.5 rounded-xl bg-haj-mist px-2.5 py-1.5 text-xs font-extrabold text-haj-deep transition hover:bg-haj-line active:scale-95',
        'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-haj-coral/40',
        className,
      )}
      aria-label={`Program: ${program?.label ?? 'not set'}. Change program`}
    >
      <span>{program?.emoji ?? '🎓'}</span>
      <span className="min-w-0 flex-1 truncate text-left">{program?.label ?? 'Pick a program'}</span>
      <ChevronDown size={13} className="shrink-0 opacity-70" />
    </button>
  );
}

/**
 * Program / track picker. Doubles as first-run onboarding.
 * onConfirm({ programId, customLabel, addDeck })
 */
export default function ProgramPicker({ open, firstRun, currentId, currentCustom, currentNickname = '', hasTopics, onClose, onConfirm }) {
  const [selected, setSelected] = useState(currentId ?? 'general');
  const [custom, setCustom] = useState(currentCustom ?? '');
  const [addDeck, setAddDeck] = useState(!hasTopics);
  const [nickname, setNickname] = useState(currentNickname);

  useEffect(() => {
    if (!open) return;
    setSelected(currentId ?? 'general');
    setCustom(currentCustom ?? '');
    setAddDeck(!hasTopics || !currentId);
    setNickname(currentNickname);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || firstRun) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, firstRun, onClose]);

  if (!open) return null;

  const program = PROGRAMS.find((p) => p.id === selected);
  const canDeck = !!program?.courses?.length;
  const starter = countStarter(program);
  const valid = selected !== 'custom' || custom.trim().length > 0;

  const confirm = (e) => {
    e.preventDefault();
    if (!valid) return;
    onConfirm({ programId: selected, customLabel: custom.trim(), addDeck: canDeck && addDeck, nickname: nickname.trim().slice(0, 24) });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="program-title">
      <div className="absolute inset-0 animate-fade-in bg-haj-ink/35 backdrop-blur-[2px]" onClick={firstRun ? undefined : onClose} />
      <form
        onSubmit={confirm}
        className="scrollbar-thin relative max-h-[92vh] w-full max-w-xl animate-pop-in overflow-y-auto rounded-t-3xl bg-white p-5 shadow-lift sm:rounded-3xl sm:p-6"
      >
        {!firstRun && (
          <button type="button" className="icon-btn absolute right-3 top-3" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        )}

        <div className="mb-4 flex items-center gap-3 pr-8">
          <PlushBlahaj mood={firstRun ? 'happy' : 'proud'} className="w-20 shrink-0" />
          <div>
            <h2 id="program-title" className="text-xl font-black tracking-tight text-haj-deep">
              {firstRun ? 'hii~ what are you studying?' : 'Program / Track'}
            </h2>
            <p className="text-sm text-haj-muted">Pick one and I can make you a starter deck ( ˙꒳˙ )</p>
          </div>
        </div>

        {firstRun && (
          <div className="mb-4">
            <label className="label" htmlFor="onboard-name">What should I call you?</label>
            <input id="onboard-name" className="input" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={24} placeholder="Your name or nickname~" />
          </div>
        )}
        <p className="label">Program / Track</p>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Program">
          {PROGRAMS.map((p) => {
            const on = selected === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setSelected(p.id)}
                className={cx(
                  'flex items-start gap-3 rounded-2xl border-2 p-3 text-left transition',
                  on ? 'border-haj bg-haj-mist' : 'border-haj-line hover:border-haj/50 hover:bg-haj-ice',
                )}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-lg shadow-soft">{p.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-haj-ink">{p.label}</span>
                  <span className="block text-xs text-haj-muted">{p.blurb}</span>
                </span>
                {on && <Check size={16} className="mt-1 shrink-0 text-haj" />}
              </button>
            );
          })}
        </div>

        {selected === 'custom' && (
          <div className="mt-3 animate-pop-in">
            <label className="label" htmlFor="custom-program">Your program</label>
            <input
              id="custom-program"
              className="input"
              autoFocus
              maxLength={40}
              placeholder="e.g. BS Architecture, Accountancy, Psychology"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
          </div>
        )}

        {program && (
          <div className="mt-4 rounded-2xl bg-haj-ice p-3 text-xs">
            <p className="font-extrabold uppercase tracking-wider text-haj-muted">Flashcard example</p>
            <p className="mt-1 text-haj-ink">
              <b>{program.placeholder.front.replace(/^e\.g\.\s*/, '')}</b> → <MathText text={program.placeholder.back} />
            </p>
          </div>
        )}

        {canDeck && (
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border border-haj-line p-3 transition hover:bg-haj-ice">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-[#5B7C99]"
              checked={addDeck}
              onChange={(e) => setAddDeck(e.target.checked)}
            />
            <span className="text-sm">
              <span className="font-extrabold text-haj-ink">
                Add {starter.courses} starter course{starter.courses === 1 ? '' : 's'}: {program.courses.map((c) => c.name).join(', ')}
              </span>
              <span className="block text-xs text-haj-muted">
                {starter.cards} concept cards · {starter.formulas} formulas · {starter.problems} worked problems
              </span>
            </span>
          </label>
        )}

        <div className="sticky -bottom-5 -mx-5 mt-5 flex flex-col-reverse gap-2 border-t border-haj-line bg-white px-5 py-3 sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:p-0">
          {firstRun && (
            <button
              type="button"
              className="btn-soft"
              onClick={() => onConfirm({ programId: 'general', customLabel: '', addDeck: false, skipped: true, nickname: nickname.trim().slice(0, 24) })}
            >
              Skip for now
            </button>
          )}
          <button type="submit" className="btn-primary" disabled={!valid}>
            <Sparkles size={16} /> {firstRun ? 'Let’s swim!' : 'Save program'}
          </button>
        </div>
      </form>
    </div>
  );
}
