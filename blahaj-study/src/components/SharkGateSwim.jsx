import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, Pause, Play, Trophy } from 'lucide-react';
import { PlushBlahaj, SpeechBubble } from './BlahajMascot';
import FishIcon from './FishIcon';
import MathText from './MathText';
import { voice } from '../utils/voice';
import { cx, shuffle } from '../utils/helpers';

/*
  Shark Gate Swim
  ───────────────
  A definition appears at the top. A row of gates (labelled with terms) drifts
  down toward Blåhaj. Pick a lane before the gates arrive:
    • touch: tap a lane, or swipe left / right
    • keyboard: ← → or A / D (1–3 jump straight to a lane), Space = pause
  Right gate → snack + streak. Wrong gate → the answer is shown gently, no penalty.
  Gate speed eases up slowly with the streak and is capped so it stays calm.
  The animation runs in requestAnimationFrame and writes straight to the DOM (no re-render per frame).
*/

const norm = (s) => s.trim().toLowerCase();
const BASE_SECONDS = 7.5;
const MIN_SECONDS = 4.2;
const ROW_H = 76;
const SHARK_W = 78;

function makeRound(cards, lastId) {
  const pool = cards.length > 1 ? cards.filter((c) => c.id !== lastId) : cards;
  const card = pool[Math.floor(Math.random() * pool.length)];
  const seen = new Set([norm(card.front)]);
  const others = [];
  for (const c of shuffle(cards)) {
    if (others.length >= 2) break;
    if (c.id === card.id || seen.has(norm(c.front))) continue;
    seen.add(norm(c.front));
    others.push(c.front);
  }
  return { card, options: shuffle([{ text: card.front, correct: true }, ...others.map((text) => ({ text, correct: false }))]) };
}

export default function SharkGateSwim({ topic, cards, onUpdateTopic, react, mood, bubble, active }) {
  const [phase, setPhase] = useState('ready'); // ready | running | paused | hit | miss
  const [round, setRound] = useState(() => makeRound(cards));
  const [lane, setLane] = useState(1);
  const [streak, setStreak] = useState(0);
  const [fed, setFed] = useState(0);
  const [snackKey, setSnackKey] = useState(0);

  const fieldRef = useRef(null);
  const rowRef = useRef(null);
  const rafRef = useRef(0);
  const progressRef = useRef(0);
  const laneRef = useRef(1);
  const phaseRef = useRef(phase);
  const roundRef = useRef(round);
  const streakRef = useRef(0);
  const swipeRef = useRef(null);
  const nextTimer = useRef(null);
  phaseRef.current = phase;
  roundRef.current = round;
  laneRef.current = lane;
  streakRef.current = streak;

  const lanes = round.options.length;
  const best = topic.gate_best_streak ?? 0;

  const placeRow = useCallback(() => {
    const field = fieldRef.current;
    const row = rowRef.current;
    if (!field || !row) return;
    const travel = field.clientHeight - ROW_H - 118; // stop just above the shark
    row.style.transform = `translateY(${(-ROW_H + progressRef.current * (travel + ROW_H)).toFixed(1)}px)`;
  }, []);

  const resolve = useCallback(() => {
    const r = roundRef.current;
    const choice = r.options[laneRef.current];
    if (choice?.correct) {
      const s = streakRef.current + 1;
      setStreak(s);
      setFed((f) => f + 1);
      setSnackKey((k) => k + 1);
      setPhase('hit');
      onUpdateTopic(topic.id, {
        fish_fed: (topic.fish_fed ?? 0) + 1,
        gate_best_streak: Math.max(topic.gate_best_streak ?? 0, s),
      });
      react('happy', s > 1 && s % 5 === 0 ? voice('streak', { n: s }) : voice('gateHit'), 1500);
      nextTimer.current = setTimeout(() => {
        progressRef.current = 0;
        setRound((cur) => makeRound(cards, cur.card.id));
        setPhase('running');
      }, 900);
    } else {
      setStreak(0);
      setPhase('miss');
      react(null, voice('gateMiss'), 2600);
    }
  }, [cards, onUpdateTopic, react, topic]);

  // main loop
  useEffect(() => {
    if (phase !== 'running') return undefined;
    let last = performance.now();
    const seconds = Math.max(MIN_SECONDS, BASE_SECONDS - streakRef.current * 0.25);
    const tick = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      progressRef.current += dt / seconds;
      if (progressRef.current >= 1) {
        progressRef.current = 1;
        placeRow();
        resolve();
        return;
      }
      placeRow();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, placeRow, resolve]);

  useEffect(() => {
    placeRow();
  }, [round, placeRow]);

  // reset when the subject changes
  useEffect(() => {
    clearTimeout(nextTimer.current);
    progressRef.current = 0;
    setRound(makeRound(cards));
    setPhase('ready');
    setStreak(0);
    setFed(0);
    setLane(1);
  }, [topic.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimeout(nextTimer.current), []);

  // auto-pause when the tab is hidden
  useEffect(() => {
    const onVis = () => document.hidden && phaseRef.current === 'running' && setPhase('paused');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const start = () => {
    clearTimeout(nextTimer.current);
    if (phase === 'ready' || phase === 'miss') {
      progressRef.current = 0;
      if (phase === 'miss') setRound((cur) => makeRound(cards, cur.card.id));
    }
    setPhase('running');
  };
  const togglePause = () => {
    if (phase === 'running') setPhase('paused');
    else if (phase === 'paused' || phase === 'ready' || phase === 'miss') start();
  };
  const moveTo = (l) => {
    if (phase === 'hit' || phase === 'miss') return;
    setLane(Math.max(0, Math.min(lanes - 1, l)));
  };

  // keyboard
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        moveTo(laneRef.current - 1);
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        moveTo(laneRef.current + 1);
      } else if (['1', '2', '3'].includes(k)) moveTo(Number(k) - 1);
      else if (k === ' ') {
        e.preventDefault();
        togglePause();
      } else if (k === 'enter' && tag !== 'BUTTON' && phaseRef.current !== 'running') start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // touch / mouse on the water: tap a lane or swipe
  const onPointerDown = (e) => {
    swipeRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
  };
  const onPointerUp = (e) => {
    const s = swipeRef.current;
    swipeRef.current = null;
    if (!s) return;
    if (phase === 'ready' || phase === 'paused') return start();
    if (phase === 'miss') return start();
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) moveTo(laneRef.current + (dx > 0 ? 1 : -1));
    else if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
      const r = fieldRef.current.getBoundingClientRect();
      moveTo(Math.floor(((e.clientX - r.left) / r.width) * lanes));
    }
  };

  const laneCenter = `${((lane + 0.5) / lanes) * 100}%`;
  const correctIdx = round.options.findIndex((o) => o.correct);

  return (
    <div className="card overflow-hidden">
      {/* prompt */}
      <div className="flex items-start gap-3 border-b border-haj-line p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-haj-muted">Swim through the gate that matches</p>
          <MathText key={round.card.id} as="p" text={round.card.back} className="mt-1 block animate-card-in text-[15px] font-extrabold leading-snug text-haj-deep sm:text-base" />
        </div>
        <button type="button" className="icon-btn shrink-0" onClick={togglePause} aria-label={phase === 'running' ? 'Pause' : 'Play'}>
          {phase === 'running' ? <Pause size={18} /> : <Play size={18} />}
        </button>
      </div>

      {/* water */}
      <div
        ref={fieldRef}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        className="relative h-[21rem] select-none overflow-hidden sm:h-[23rem]"
        style={{
          touchAction: 'pan-y',
          background: 'linear-gradient(180deg, #E4EFF7 0%, #CFE0EE 100%)',
        }}
        aria-label="Swim lanes. Tap a lane or swipe left and right."
        role="application"
      >
        {/* moving ripples */}
        <div
          className={cx('pointer-events-none absolute inset-0 opacity-60', phase === 'running' && 'animate-water')}
          style={{
            backgroundImage:
              'radial-gradient(ellipse 18px 3px at 30% 20%, rgba(255,255,255,.9) 60%, transparent 62%), radial-gradient(ellipse 12px 2px at 75% 60%, rgba(255,255,255,.8) 60%, transparent 62%)',
            backgroundSize: '120px 72px',
          }}
        />
        {/* lane dividers */}
        {Array.from({ length: lanes - 1 }).map((_, i) => (
          <div
            key={i}
            className="pointer-events-none absolute inset-y-0 w-0 border-l-2 border-dashed border-white/70"
            style={{ left: `${((i + 1) / lanes) * 100}%` }}
          />
        ))}
        {/* active lane glow */}
        <div
          className="pointer-events-none absolute inset-y-0 bg-white/30 transition-[left] duration-200 ease-out"
          style={{ left: `${(lane / lanes) * 100}%`, width: `${100 / lanes}%` }}
        />

        {/* gate row */}
        <div ref={rowRef} className="pointer-events-none absolute inset-x-0 top-0 flex will-change-transform" style={{ height: ROW_H }}>
          {round.options.map((o, i) => {
            const reveal = phase === 'hit' || phase === 'miss';
            const chosen = i === lane;
            return (
              <div key={`${round.card.id}-${i}`} className="relative flex flex-1 items-start justify-center px-1.5 pt-2">
                {/* posts */}
                <span className="absolute bottom-0 left-2 top-1 w-1.5 rounded-full bg-haj-coral/80" />
                <span className="absolute bottom-0 right-2 top-1 w-1.5 rounded-full bg-haj-coral/80" />
                <span
                  className={cx(
                    'relative z-10 line-clamp-3 w-full rounded-xl border-2 px-2 py-1.5 text-center text-[11px] font-extrabold leading-tight shadow-soft transition sm:text-xs',
                    !reveal && 'border-haj-line bg-white text-haj-ink',
                    reveal && o.correct && 'border-haj bg-haj text-white',
                    reveal && !o.correct && chosen && 'animate-shake border-haj-coral bg-haj-coral/20 text-haj-ink',
                    reveal && !o.correct && !chosen && 'border-haj-line bg-white/70 text-haj-muted',
                  )}
                >
                  <MathText text={o.text} />
                </span>
              </div>
            );
          })}
        </div>

        {/* Blåhaj (nose up) */}
        <div
          className="pointer-events-none absolute bottom-5 transition-[left] duration-200 ease-out"
          style={{ left: laneCenter, width: SHARK_W, marginLeft: -SHARK_W / 2 }}
        >
          <div style={{ transform: 'rotate(90deg)' }}>
            <PlushBlahaj mood={phase === 'hit' ? 'happy' : mood === 'sleepy' ? 'idle' : mood} swimming={phase === 'running'} interactive={false} />
          </div>
          {phase === 'hit' && (
            <div key={snackKey} className="absolute left-1/2 top-0 animate-snack-pop">
              <FishIcon className="h-6 w-9" />
            </div>
          )}
        </div>

        {/* overlays */}
        {(phase === 'ready' || phase === 'paused') && (
          <div className="absolute inset-0 flex animate-fade-in flex-col items-center justify-center gap-3 bg-white/55 p-6 text-center backdrop-blur-[1px]">
            <p className="text-lg font-black text-haj-deep">{phase === 'ready' ? 'Ready to swim?' : 'Paused~'}</p>
            <p className="max-w-xs text-sm font-bold text-haj-muted">
              Tap a lane or swipe ←/→. On a keyboard: ← → or A / D.
            </p>
            <button type="button" className="btn-primary" onClick={start} onPointerUp={(e) => e.stopPropagation()}>
              <Play size={16} /> {phase === 'ready' ? 'Start' : 'Keep swimming'}
            </button>
          </div>
        )}
        {phase === 'miss' && (
          <div className="absolute inset-x-3 bottom-3 animate-pop-in rounded-2xl bg-white/95 p-3 shadow-lift sm:inset-x-6" onPointerUp={(e) => e.stopPropagation()}>
            <p className="text-sm font-extrabold text-haj-ink">Not that gate, but now you know~ ♡</p>
            <p className="mt-0.5 text-sm text-haj-muted">
              Answer: <b className="text-haj-deep"><MathText text={round.options[correctIdx]?.text} /></b>
            </p>
            <button type="button" className="btn-primary mt-2 w-full !py-2" onClick={start} autoFocus>
              <Play size={14} /> Next gate
            </button>
          </div>
        )}
        {bubble && (phase === 'ready' || phase === 'paused' || phase === 'hit') && (
          <div className="pointer-events-none absolute right-3 top-[5.5rem] max-w-[13rem] sm:max-w-[16rem]">
            <SpeechBubble text={bubble.text} kind={bubble.kind} tail="bottom-right" compact />
          </div>
        )}
      </div>

      {/* controls + stats */}
      <div className="flex items-center gap-2 p-3 sm:p-4">
        <button type="button" className="btn-soft !px-3" onClick={() => moveTo(lane - 1)} aria-label="Move left" disabled={lane === 0}>
          <ChevronLeft size={20} />
        </button>
        <div className="grid flex-1 grid-cols-3 gap-1 text-center">
          <div>
            <p className="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-haj-muted">
              <Flame size={11} className="text-haj-coral-deep" /> Streak
            </p>
            <p key={streak} className="animate-pop-in text-lg font-black text-haj-deep">{streak}</p>
          </div>
          <div>
            <p className="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-haj-muted">
              <Trophy size={11} /> Best
            </p>
            <p className="text-lg font-black text-haj-deep">{best}</p>
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-haj-muted">Snacks</p>
            <p className="text-lg font-black text-haj-deep">{fed}</p>
          </div>
        </div>
        <button type="button" className="btn-soft !px-3" onClick={() => moveTo(lane + 1)} aria-label="Move right" disabled={lane === lanes - 1}>
          <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
}
