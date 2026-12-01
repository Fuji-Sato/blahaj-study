import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Layers,
  Plus,
  RotateCw,
  Shuffle,
  Flame,
  Sparkles,
  Sprout,
  Star,
} from 'lucide-react';
import MathText from './MathText';
import { voice } from '../utils/voice';
import ConfirmDelete from './ConfirmDelete';
import { cx, shuffle } from '../utils/helpers';

function AddCardForm({ onAdd, placeholder, onImport }) {
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const valid = front.trim() && back.trim();

  const submit = (e) => {
    e.preventDefault();
    if (!valid) return;
    onAdd(front, back);
    setFront('');
    setBack('');
  };

  return (
    <form onSubmit={submit} className="card space-y-3 p-4 sm:p-5" data-guide="add-card">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-black text-haj-deep">
          <Plus size={16} /> New flashcard
        </h3>
        {onImport && (
          <button type="button" onClick={onImport} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-extrabold text-haj hover:bg-haj-mist hover:text-haj-deep">
            <FileUp size={14} /> Import
          </button>
        )}
      </div>
      <div>
        <label className="label" htmlFor="card-front">Front · Term / Question</label>
        <input id="card-front" className="input" value={front} onChange={(e) => setFront(e.target.value)} placeholder={placeholder?.front ?? 'e.g. A key term'} />
      </div>
      <div>
        <label className="label" htmlFor="card-back">Back · Definition / Answer</label>
        <textarea
          id="card-back"
          className="input min-h-[5.5rem] resize-y"
          value={back}
          onChange={(e) => setBack(e.target.value)}
          placeholder={placeholder?.back ?? 'Its definition, in your own words.'}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
          }}
        />
      </div>
      {(front.includes('$') || back.includes('$')) && (
        <div className="rounded-2xl bg-haj-ice p-3 text-sm">
          <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-haj-muted">Preview</p>
          <MathText as="p" text={front} className="font-extrabold" />
          <MathText as="p" text={back} className="text-haj-muted" />
        </div>
      )}
      <p className="text-[11px] font-bold text-haj-muted">
        Math: wrap LaTeX in $…$, e.g. <code className="rounded bg-haj-mist px-1 font-mono">{'$\\sigma = \\frac{My}{I}$'}</code>
      </p>
      <button type="submit" className="btn-primary w-full" disabled={!valid}>
        <Plus size={16} /> Add card
      </button>
    </form>
  );
}

function FlipCard({ card, flipped, onFlip }) {
  return (
    <div
      className="perspective h-64 cursor-pointer select-none sm:h-72"
      onClick={onFlip}
      role="button"
      tabIndex={0}
      aria-label={flipped ? `Answer: ${card.back}. Click to show question.` : `Question: ${card.front}. Click to reveal answer.`}
      onKeyDown={(e) => e.key === 'Enter' && onFlip()}
    >
      <div className={cx('preserve-3d relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(.3,.8,.3,1)]', flipped && 'rotate-y-180')}>
        {/* front */}
        <div className="backface-hidden absolute inset-0 flex flex-col rounded-3xl border border-haj-line bg-white p-6 shadow-lift">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-lg bg-haj-mist px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-haj">Term</span>
            <span className="flex-1" />
            {card.pinned && <Star size={15} className="fill-haj-coral text-haj-coral" aria-label="Starred" />}
            {card.mastered && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-haj-coral/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-haj-coral-deep">
                <Sparkles size={11} /> Mastered
              </span>
            )}
          </div>
          <MathText as="p" text={card.front} className="flex flex-1 items-center justify-center text-center text-2xl font-black leading-snug text-haj-ink sm:text-3xl" />
          <p className="flex items-center justify-center gap-1 text-xs font-bold text-haj-muted">
            <RotateCw size={12} /> Tap to flip
          </p>
        </div>
        {/* back */}
        <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col rounded-3xl bg-haj p-6 text-white shadow-lift">
          <span className="self-start rounded-lg bg-white/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest">Definition</span>
          <div className="scrollbar-thin flex flex-1 items-center justify-center overflow-y-auto">
            <MathText as="p" text={card.back} className="text-center text-lg font-bold leading-relaxed sm:text-xl" />
          </div>
          <MathText as="p" text={card.front} className="text-center text-xs font-bold text-white/70" />
        </div>
      </div>
    </div>
  );
}

export default function FlashcardsTab({ topic, cards, onCreate, onUpdate, onDelete, react, active, placeholder, onImport }) {
  const [order, setOrder] = useState(() => cards.map((c) => c.id));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [filter, setFilter] = useState('all'); // 'all' | 'starred' | 'cram'
  const [showList, setShowList] = useState(false);

  // Reset deck when switching subjects.
  useEffect(() => {
    setOrder(cards.map((c) => c.id));
    setIndex(0);
    setFlipped(false);
    setFilter('all');
  }, [topic.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the order list in sync with added/removed cards (new cards go to the end).
  useEffect(() => {
    setOrder((prev) => {
      const ids = new Set(cards.map((c) => c.id));
      const kept = prev.filter((id) => ids.has(id));
      const added = cards.filter((c) => !kept.includes(c.id)).map((c) => c.id);
      return [...kept, ...added];
    });
  }, [cards]);

  const byId = useMemo(() => Object.fromEntries(cards.map((c) => [c.id, c])), [cards]);
  const deck = useMemo(
    () =>
      order
        .map((id) => byId[id])
        .filter((c) => c && (filter === 'all' || (filter === 'starred' ? c.pinned : !c.mastered))),
    [order, byId, filter],
  );

  const safeIndex = Math.min(index, Math.max(0, deck.length - 1));
  const current = deck[safeIndex];
  const masteredCount = cards.filter((c) => c.mastered).length;
  const pct = cards.length ? Math.round((masteredCount / cards.length) * 100) : 0;

  const go = useCallback(
    (delta) => {
      if (!deck.length) return;
      setFlipped(false);
      setIndex((i) => (Math.min(i, deck.length - 1) + delta + deck.length) % deck.length);
    },
    [deck.length],
  );

  const doShuffle = () => {
    setOrder((prev) => shuffle(prev));
    setIndex(0);
    setFlipped(false);
    react(null, voice('shuffle'));
  };

  const setMastered = (value) => {
    if (!current || current.mastered === value) return;
    onUpdate(current.id, { mastered: value });
    setFlipped(false);
    if (value) {
      const done = masteredCount + 1 === cards.length;
      react('happy', voice(done ? 'deckMastered' : 'mastered'));
    } else {
      react(null, voice('unmastered'));
    }
  };

  // keyboard shortcuts: ← → to navigate, space to flip, M/L to mark
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === ' ') {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, go]);

  const addCard = async (front, back) => {
    await onCreate(topic.id, front, back);
    react('happy', voice('newCard'));
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {/* study area */}
      <div className="space-y-4">
        {/* progress */}
        <div className="card p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-3 text-sm">
            <span className="font-black text-haj-deep">Mastery</span>
            <span className="font-bold text-haj-muted">
              <b className="text-haj-coral-deep">{masteredCount}</b> / {cards.length} cards · {pct}%
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-haj-mist" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Cards mastered">
            <div className="h-full rounded-full bg-haj-coral transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-haj-mist p-0.5 text-xs font-extrabold">
              {[
                ['all', 'All', Layers],
                ['starred', 'Starred', Star],
                ['cram', 'Exam Cram', Flame],
              ].map(([f, label, Icon]) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setFilter(f);
                    setIndex(0);
                    setFlipped(false);
                  }}
                  className={cx('flex items-center gap-1 rounded-lg px-2.5 py-1.5 transition', filter === f ? 'bg-white text-haj-deep shadow-soft' : 'text-haj-muted hover:text-haj-deep')}
                  aria-pressed={filter === f}
                  title={f === 'cram' ? 'Exam Cram: only cards you’re still learning' : undefined}
                >
                  <Icon size={12} className={f === 'cram' && filter === f ? 'text-haj-coral-deep' : ''} /> {label}
                </button>
              ))}
            </div>
            <button type="button" className="btn-soft !py-1.5 text-xs" onClick={doShuffle} disabled={deck.length < 2}>
              <Shuffle size={14} /> Shuffle
            </button>
          </div>
        </div>

        {current ? (
          <>
            <div key={current.id} className="animate-card-in" data-shark-anchor data-guide="cards">
              <FlipCard card={current} flipped={flipped} onFlip={() => setFlipped((f) => !f)} />
            </div>

            <div className="flex items-center justify-between gap-2">
              <button type="button" className="btn-soft !px-3" onClick={() => go(-1)} aria-label="Previous card">
                <ChevronLeft size={18} /> <span className="hidden sm:inline">Prev</span>
              </button>
              <span className="flex items-center gap-2 text-sm font-black tabular-nums text-haj-muted">
                {safeIndex + 1} / {deck.length}
                <button
                  type="button"
                  onClick={() => {
                    onUpdate(current.id, { pinned: !current.pinned });
                    if (!current.pinned) react(null, voice('starred'), 1800);
                  }}
                  className="icon-btn h-8 w-8"
                  aria-pressed={!!current.pinned}
                  aria-label={current.pinned ? 'Unstar card' : 'Star card'}
                >
                  <Star size={16} className={current.pinned ? 'fill-haj-coral text-haj-coral' : ''} />
                </button>
              </span>
              <button type="button" className="btn-soft !px-3" onClick={() => go(1)} aria-label="Next card">
                <span className="hidden sm:inline">Next</span> <ChevronRight size={18} />
              </button>
            </div>

            {/* mastered toggle */}
            <div className="grid grid-cols-2 gap-2 rounded-3xl bg-white p-1.5 shadow-soft ring-1 ring-haj-line" role="radiogroup" aria-label="Card status">
              <button
                type="button"
                role="radio"
                aria-checked={!current.mastered}
                onClick={() => setMastered(false)}
                className={cx('btn', !current.mastered ? 'bg-haj text-white shadow-soft' : 'text-haj-muted hover:bg-haj-mist')}
              >
                <Sprout size={16} /> Still Learning
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={current.mastered}
                onClick={() => setMastered(true)}
                className={cx('btn', current.mastered ? 'bg-haj-coral text-white shadow-soft' : 'text-haj-muted hover:bg-haj-coral/10 hover:text-haj-coral-deep')}
              >
                <BookOpenCheck size={16} /> Mastered
              </button>
            </div>
            <p className="hidden text-center text-[11px] font-bold text-haj-muted sm:block">
              Shortcuts: <kbd className="rounded bg-white px-1.5 py-0.5 ring-1 ring-haj-line">←</kbd>{' '}
              <kbd className="rounded bg-white px-1.5 py-0.5 ring-1 ring-haj-line">→</kbd> navigate ·{' '}
              <kbd className="rounded bg-white px-1.5 py-0.5 ring-1 ring-haj-line">Space</kbd> flip
            </p>
          </>
        ) : (
          <div className="card flex h-64 flex-col items-center justify-center gap-2 p-6 text-center sm:h-72" data-shark-anchor>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-haj-mist text-haj">
              {cards.length ? <Sparkles size={26} /> : <Layers size={26} />}
            </span>
            <p className="font-extrabold text-haj-deep">
              {!cards.length ? 'No flashcards yet' : filter === 'starred' ? 'No starred cards yet' : 'Everything here is mastered! 🎉'}
            </p>
            <p className="max-w-xs text-sm text-haj-muted">
              {!cards.length
                ? 'Add your first card or import slides. Blåhaj is hungry for knowledge~'
                : filter === 'starred'
                  ? 'Tap ★ on a card to keep it here for quick review.'
                  : 'Switch to “All” to review them again.'}
            </p>
          </div>
        )}
      </div>

      {/* add + manage */}
      <div className="space-y-4">
        <AddCardForm onAdd={addCard} placeholder={placeholder} onImport={onImport} />

        <div className="card p-2">
          <button
            type="button"
            onClick={() => setShowList((v) => !v)}
            className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-sm font-black text-haj-deep hover:bg-haj-ice"
            aria-expanded={showList}
          >
            <span className="flex items-center gap-2">
              <Layers size={16} /> All cards ({cards.length})
            </span>
            <ChevronDown size={16} className={cx('transition', showList && 'rotate-180')} />
          </button>
          {showList && (
            <ul className="scrollbar-thin max-h-80 space-y-1 overflow-y-auto px-1 pb-1">
              {cards.map((c) => (
                <li key={c.id} className="flex items-start gap-2 rounded-2xl px-2 py-2 hover:bg-haj-ice">
                  <button
                    type="button"
                    onClick={() => onUpdate(c.id, { mastered: !c.mastered })}
                    className={cx('mt-1 h-3 w-3 shrink-0 rounded-full ring-2 transition', c.mastered ? 'bg-haj-coral ring-haj-coral' : 'bg-white ring-haj-line')}
                    title={c.mastered ? 'Mastered — click to unmark' : 'Still learning — click to mark mastered'}
                    aria-label={`${c.front}: ${c.mastered ? 'mastered' : 'still learning'}`}
                  />
                  <div className="min-w-0 flex-1">
                    <MathText as="p" text={c.front} className="truncate text-sm font-extrabold" />
                    <MathText as="p" text={c.back} className="line-clamp-2 text-xs text-haj-muted" />
                  </div>
                  <button
                    type="button"
                    className="icon-btn h-8 w-8"
                    onClick={() => onUpdate(c.id, { pinned: !c.pinned })}
                    aria-label={c.pinned ? 'Unstar' : 'Star'}
                    aria-pressed={!!c.pinned}
                  >
                    <Star size={14} className={c.pinned ? 'fill-haj-coral text-haj-coral' : ''} />
                  </button>
                  <ConfirmDelete label="Delete card" size={14} onConfirm={() => onDelete(c.id)} className="h-8 w-8" />
                </li>
              ))}
              {cards.length === 0 && <li className="px-3 py-4 text-center text-sm text-haj-muted">Nothing here yet.</li>}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
