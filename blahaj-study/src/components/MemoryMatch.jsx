import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Plus, RotateCcw, Timer, TimerOff, Trophy } from 'lucide-react';
import { PlushBlahaj, SpeechBubble } from './BlahajMascot';
import FishIcon from './FishIcon';
import MathText from './MathText';
import { voice } from '../utils/voice';
import { cx, shuffle } from '../utils/helpers';

const MAX_PAIRS = 6;
const SECONDS_PER_PAIR = 15; // gentle: plenty of time to read definitions
const norm = (s) => s.trim().toLowerCase();

/** Choose up to 6 cards with distinct fronts and backs (so every pair is unambiguous). */
function buildRound(cards) {
  const seenF = new Set();
  const seenB = new Set();
  const picked = [];
  for (const c of shuffle(cards)) {
    if (picked.length >= MAX_PAIRS) break;
    if (seenF.has(norm(c.front)) || seenB.has(norm(c.back))) continue;
    seenF.add(norm(c.front));
    seenB.add(norm(c.back));
    picked.push(c);
  }
  return {
    pairs: picked,
    terms: shuffle(picked.map((c) => c.id)),
    defs: shuffle(picked.map((c) => c.id)),
    total: picked.length * SECONDS_PER_PAIR,
  };
}

const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.max(0, Math.floor(sec % 60))).padStart(2, '0')}`;

export default function MemoryMatch({ topic, cards, onUpdateTopic, react, mood, bubble, onDismiss, onPet }) {
  const [round, setRound] = useState(() => buildRound(cards));
  const [selTerm, setSelTerm] = useState(null);
  const [selDef, setSelDef] = useState(null);
  const [matched, setMatched] = useState(() => new Set());
  const [wrong, setWrong] = useState(null); // { term, def, key }
  const [mistakes, setMistakes] = useState(0);
  const [elapsed, setElapsed] = useState(0); // seconds
  const [bonus, setBonus] = useState(0);
  const [timed, setTimed] = useState(true);
  const [timeUp, setTimeUp] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const startRef = useRef(Date.now());
  const celebrateTimer = useRef(null);

  const byId = useMemo(() => Object.fromEntries(round.pairs.map((c) => [c.id, c])), [round]);
  const done = round.pairs.length > 0 && matched.size === round.pairs.length;
  const timeLeft = round.total + bonus - elapsed;

  const newRound = useCallback(() => {
    setRound(buildRound(cards));
    setSelTerm(null);
    setSelDef(null);
    setMatched(new Set());
    setWrong(null);
    setMistakes(0);
    setElapsed(0);
    setBonus(0);
    setTimed(true);
    setTimeUp(false);
    startRef.current = Date.now();
  }, [cards]);

  useEffect(() => {
    newRound();
  }, [topic.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(celebrateTimer.current), []);

  // clock
  useEffect(() => {
    if (done) return undefined;
    const id = setInterval(() => setElapsed((Date.now() - startRef.current) / 1000), 250);
    return () => clearInterval(id);
  }, [done, round]);

  // gentle time-up: no penalty, just an offer
  useEffect(() => {
    if (timed && !done && !timeUp && timeLeft <= 0) {
      setTimeUp(true);
      react(null, voice('timeUp'), 3500);
    }
  }, [timeLeft, timed, done, timeUp, react]);

  // round finished
  useEffect(() => {
    if (!done) return;
    const ms = Math.round(elapsed * 1000);
    const best = topic.match_best_ms ?? null;
    const isBest = timed && !timeUp && (best === null || ms < best);
    if (isBest) onUpdateTopic(topic.id, { match_best_ms: ms });
    react(
      'proud',
      isBest
        ? voice('matchBest', { time: fmt(elapsed) })
        : voice('matchDone', { n: round.pairs.length }),
      3800,
    );
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  // check a pair once both sides are chosen
  useEffect(() => {
    if (!selTerm || !selDef) return undefined;
    if (selTerm === selDef) {
      setMatched((m) => new Set(m).add(selTerm));
      setSelTerm(null);
      setSelDef(null);
      onUpdateTopic(topic.id, { fish_fed: (topic.fish_fed ?? 0) + 1 });
      clearTimeout(celebrateTimer.current);
      setCelebrate(true);
      celebrateTimer.current = setTimeout(() => setCelebrate(false), 1100);
      if (matched.size + 1 < round.pairs.length) react('happy', voice('matchPair'), 1600);
      return undefined;
    }
    setWrong({ term: selTerm, def: selDef, key: Date.now() });
    setMistakes((m) => m + 1);
    const t = setTimeout(() => {
      setWrong(null);
      setSelTerm(null);
      setSelDef(null);
    }, 650);
    return () => clearTimeout(t);
  }, [selTerm, selDef]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickTerm = (id) => {
    if (matched.has(id) || wrong) return;
    setSelTerm((cur) => (cur === id ? null : id));
  };
  const pickDef = (id) => {
    if (matched.has(id) || wrong) return;
    setSelDef((cur) => (cur === id ? null : id));
  };

  const pct = timed ? Math.max(0, Math.min(100, (timeLeft / (round.total + bonus)) * 100)) : 100;
  const best = topic.match_best_ms;

  const tile = (id, side) => {
    const isMatched = matched.has(id);
    const isSel = side === 'term' ? selTerm === id : selDef === id;
    const isWrong = wrong && (side === 'term' ? wrong.term === id : wrong.def === id);
    const card = byId[id];
    return (
      <li key={`${side}-${id}`}>
        <button
          type="button"
          onClick={() => (side === 'term' ? pickTerm(id) : pickDef(id))}
          disabled={isMatched}
          aria-pressed={isSel}
          className={cx(
            'flex h-full min-h-[3.5rem] w-full items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-left transition duration-200',
            side === 'term' ? 'text-sm font-extrabold' : 'text-xs font-semibold leading-snug sm:text-[13px]',
            isMatched && 'border-haj bg-haj text-white opacity-90',
            !isMatched && isWrong && 'animate-shake border-haj-coral bg-haj-coral/10',
            !isMatched && !isWrong && isSel && '-translate-y-0.5 border-haj bg-haj-mist shadow-soft',
            !isMatched && !isWrong && !isSel && 'border-haj-line bg-white hover:border-haj/60 hover:bg-haj-ice',
          )}
          key={isWrong ? wrong.key : 'tile'}
        >
          {isMatched && <Check size={14} className="shrink-0" />}
          <MathText text={side === 'term' ? card.front : card.back} className="min-w-0" />
        </button>
      </li>
    );
  };

  return (
    <div className="space-y-4">
      {/* header: tank shark + timer */}
      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <PlushBlahaj mood={celebrate ? 'happy' : mood} onPet={onPet} className="w-24 shrink-0 sm:w-28" />
          <div className="min-w-0 flex-1">
            {bubble ? (
              <SpeechBubble text={bubble.text} kind={bubble.kind} onDismiss={onDismiss} compact />
            ) : (
              <p className="text-sm font-bold text-haj-muted">
                Tap a <b className="text-haj-deep">term</b>, then its <b className="text-haj-deep">definition</b>.
              </p>
            )}
          </div>
        </div>

        <div className="w-full shrink-0 sm:w-64">
          <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold">
            <span className="flex items-center gap-1 text-haj-deep">
              <Clock size={13} /> {timed ? (timeUp ? 'Untimed now' : `${fmt(Math.max(0, timeLeft))} left`) : `${fmt(elapsed)} · relaxed`}
            </span>
            <span className="text-haj-muted">
              {matched.size}/{round.pairs.length} pairs
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-haj-mist" aria-hidden="true">
            <div
              className={cx('h-full rounded-full transition-[width] duration-300', pct < 25 && timed ? 'bg-haj-coral' : 'bg-haj')}
              style={{ width: `${timed && !timeUp ? pct : 100}%`, opacity: timed && !timeUp ? 1 : 0.35 }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-bold text-haj-muted">
            <span className="flex items-center gap-1">
              <Trophy size={12} /> Best: {best ? fmt(best / 1000) : '—'}
            </span>
            <span>Misses: {mistakes}</span>
            <button
              type="button"
              onClick={() => setTimed((t) => !t)}
              className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-haj-mist hover:text-haj-deep"
              aria-pressed={!timed}
              title={timed ? 'Turn the timer off' : 'Turn the timer on'}
            >
              {timed ? <TimerOff size={12} /> : <Timer size={12} />} {timed ? 'Relax' : 'Timed'}
            </button>
          </div>
        </div>
      </div>

      {timeUp && !done && timed && (
        <div className="flex animate-pop-in flex-col gap-2 rounded-2xl bg-haj-coral/10 p-4 text-sm sm:flex-row sm:items-center">
          <p className="flex-1 font-bold text-haj-ink">Time’s up! No penalty. Keep going whenever you’re ready. 💙</p>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-soft !py-2"
              onClick={() => {
                setBonus((b) => b + 30);
                setTimeUp(false);
              }}
            >
              <Plus size={14} /> 30s
            </button>
            <button type="button" className="btn-soft !py-2" onClick={() => setTimed(false)}>
              <TimerOff size={14} /> Untimed
            </button>
          </div>
        </div>
      )}

      {done ? (
        <div className="card flex animate-card-in flex-col items-center gap-3 p-8 text-center">
          <div className="flex gap-1" aria-hidden="true">
            {round.pairs.map((c, i) => (
              <FishIcon key={c.id} className="h-5 w-7 animate-pop-in" body={['#F4A29E', '#F7C873', '#9CCBD9', '#B8A9E3'][i % 4]} fin={['#E8857F', '#EBA94A', '#6FAFC2', '#9584CF'][i % 4]} />
            ))}
          </div>
          <p className="text-xl font-black text-haj-deep">All matched! 🎉</p>
          <p className="text-sm text-haj-muted">
            {round.pairs.length} pairs in <b className="text-haj-deep">{fmt(elapsed)}</b> with {mistakes} miss{mistakes === 1 ? '' : 'es'}.
            Blåhaj ate {round.pairs.length} fish.
          </p>
          <button type="button" className="btn-primary" onClick={newRound} autoFocus>
            <RotateCcw size={16} /> Play again
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2.5 sm:gap-3">
          <div>
            <p className="mb-2 px-1 text-[11px] font-extrabold uppercase tracking-wider text-haj-muted">Terms</p>
            <ul className="grid gap-2">{round.terms.map((id) => tile(id, 'term'))}</ul>
          </div>
          <div>
            <p className="mb-2 px-1 text-[11px] font-extrabold uppercase tracking-wider text-haj-muted">Definitions</p>
            <ul className="grid gap-2">{round.defs.map((id) => tile(id, 'def'))}</ul>
          </div>
        </div>
      )}

      {!done && (
        <div className="flex justify-center">
          <button type="button" className="btn-soft !py-2 text-xs" onClick={newRound}>
            <RotateCcw size={14} /> Shuffle a new round
          </button>
        </div>
      )}
    </div>
  );
}
