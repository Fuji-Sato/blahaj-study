import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Flame, Trophy, X } from 'lucide-react';
import { PlushBlahaj, SpeechBubble } from './BlahajMascot';
import FishIcon from './FishIcon';
import MathText from './MathText';
import { voice } from '../utils/voice';
import { cx, shuffle } from '../utils/helpers';

const MIN_CARDS = 3;
const MAX_OPTIONS = 4;
const FISH_COLORS = [
  ['#F4A29E', '#E8857F'],
  ['#F7C873', '#EBA94A'],
  ['#9CCBD9', '#6FAFC2'],
  ['#B8A9E3', '#9584CF'],
];

const norm = (s) => s.trim().toLowerCase();

/** Build a multiple-choice question from the deck, avoiding an immediate repeat. */
function makeQuestion(cards, lastId) {
  const pool = cards.length > 1 ? cards.filter((c) => c.id !== lastId) : cards;
  // Slightly favour cards that aren't mastered yet.
  const weighted = pool.flatMap((c) => (c.mastered ? [c] : [c, c]));
  const card = weighted[Math.floor(Math.random() * weighted.length)];

  const seen = new Set([norm(card.back)]);
  const distractors = [];
  for (const c of shuffle(cards)) {
    if (distractors.length >= MAX_OPTIONS - 1) break;
    if (c.id === card.id || seen.has(norm(c.back))) continue;
    seen.add(norm(c.back));
    distractors.push(c.back);
  }
  const options = shuffle([
    { text: card.back, correct: true },
    ...distractors.map((text) => ({ text, correct: false })),
  ]);
  return { card, options };
}

export default function FeedTheShark({
  topic,
  cards,
  onUpdateTopic,
  react,
  active,
  onPet,
  mood = 'idle', // global mascot mood — in the Game tab, the tank shark *is* Blåhaj
  bubble,
  onDismiss,
}) {
  const [question, setQuestion] = useState(null);
  const [picked, setPicked] = useState(null);
  const [streak, setStreak] = useState(0);
  const [fed, setFed] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [flying, setFlying] = useState([]); // fish currently swimming to the shark
  const [chomp, setChomp] = useState(false);
  const chompTimer = useRef(null);
  const playable = cards.length >= MIN_CARDS;

  const next = useCallback(() => {
    setPicked(null);
    setQuestion((q) => makeQuestion(cards, q?.card.id));
  }, [cards]);

  // new session whenever the subject changes or the deck becomes playable
  useEffect(() => {
    setStreak(0);
    setFed(0);
    setAnswered(0);
    setPicked(null);
    setQuestion(playable ? makeQuestion(cards) : null);
  }, [topic.id, playable]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimeout(chompTimer.current), []);

  const answer = (i) => {
    if (picked !== null || !question) return;
    setPicked(i);
    setAnswered((a) => a + 1);
    const correct = question.options[i].correct;

    if (correct) {
      const newStreak = streak + 1;
      setStreak(newStreak);
      setFed((f) => f + 1);
      const [body, fin] = FISH_COLORS[Math.floor(Math.random() * FISH_COLORS.length)];
      const id = crypto.randomUUID();
      setFlying((f) => [...f, { id, body, fin }]);
      setTimeout(() => setFlying((f) => f.filter((x) => x.id !== id)), 1000);
      clearTimeout(chompTimer.current);
      setChomp(true);
      chompTimer.current = setTimeout(() => setChomp(false), 1800);

      onUpdateTopic(topic.id, {
        fish_fed: (topic.fish_fed ?? 0) + 1,
        best_streak: Math.max(topic.best_streak ?? 0, newStreak),
      });
      const msg =
        newStreak >= 5 && newStreak % 5 === 0
          ? voice('streak', { n: newStreak })
          : newStreak > (topic.best_streak ?? 0) && newStreak > 1
            ? voice('bestStreak', { n: newStreak })
            : voice('correct');
      react('happy', msg);
    } else {
      setStreak(0);
      react(null, voice('miss'), 3200);
    }
  };

  // keyboard: 1–4 to answer, Enter to continue
  useEffect(() => {
    if (!active || !question) return undefined;
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter' && tag === 'BUTTON') return; // the focused button handles it
      const n = Number(e.key);
      if (n >= 1 && n <= question.options.length) answer(n - 1);
      else if (e.key === 'Enter' && picked !== null) next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!question) return null;
  const accuracy = answered ? Math.round((fed / answered) * 100) : 0;
  const wasCorrect = picked !== null && question.options[picked].correct;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[19rem_minmax(0,1fr)]">
      {/* shark stage */}
      <div className="card relative min-w-0 p-5">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 rounded-b-3xl bg-gradient-to-t from-haj-mist to-transparent" />
        <div className="relative grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-haj-ice px-2 py-2">
            <p className="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-haj-muted">
              <Flame size={12} className="text-haj-coral-deep" /> Streak
            </p>
            <p key={streak} className="animate-pop-in text-2xl font-black text-haj-deep">{streak}</p>
          </div>
          <div className="rounded-2xl bg-haj-ice px-2 py-2">
            <p className="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-haj-muted">
              <Trophy size={12} className="text-haj" /> Best
            </p>
            <p className="text-2xl font-black text-haj-deep">{topic.best_streak ?? 0}</p>
          </div>
          <div className="rounded-2xl bg-haj-ice px-2 py-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-haj-muted">Accuracy</p>
            <p className="text-2xl font-black text-haj-deep">{accuracy}%</p>
          </div>
        </div>

        <div className="relative mt-4 flex min-h-[4.5rem] items-end justify-center">
          {bubble && (
            <SpeechBubble text={bubble.text} kind={bubble.kind} onDismiss={onDismiss} tail="bottom-left" compact className="max-w-full" />
          )}
        </div>
        <div className="relative mx-auto mt-3 w-52 sm:w-60">
          <PlushBlahaj mood={chomp ? 'happy' : mood} onPet={onPet} />
          {/* fish swimming into the mouth */}
          {flying.map((f) => (
            <div key={f.id} className="pointer-events-none absolute left-[2%] top-[50%] z-10 animate-fish-feed">
              <FishIcon body={f.body} fin={f.fin} className="h-6 w-9" />
            </div>
          ))}
        </div>

        <div className="relative mt-4">
          <p className="mb-1.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-haj-muted">
            Fish eaten this round · {fed}
          </p>
          <div className="flex min-h-[1.75rem] flex-wrap items-center justify-center gap-1">
            {fed === 0 && <span className="text-xs font-bold text-haj-muted/80">tummy is empty… (｡•́︿•̀｡)</span>}
            {Array.from({ length: Math.min(fed, 12) }).map((_, i) => {
              const [body, fin] = FISH_COLORS[i % FISH_COLORS.length];
              return <FishIcon key={i} body={body} fin={fin} className="h-4 w-6 animate-pop-in" />;
            })}
            {fed > 12 && <span className="text-xs font-black text-haj-deep">+{fed - 12}</span>}
          </div>
          <p className="mt-2 text-center text-[11px] font-bold text-haj-muted">
            All-time fish fed in {topic.name}: <b className="text-haj-coral-deep">{topic.fish_fed ?? 0}</b>
          </p>
        </div>
      </div>

      {/* question */}
      <div className="card flex flex-col p-5 sm:p-6">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-haj-muted">Which definition matches?</p>
        <h3 key={question.card.id + answered} className="mt-2 animate-card-in text-2xl font-black leading-snug text-haj-deep sm:text-3xl">
          <MathText text={question.card.front} />
        </h3>

        <ul className="mt-5 space-y-2.5">
          {question.options.map((opt, i) => {
            const isPicked = picked === i;
            const reveal = picked !== null;
            return (
              <li key={`${question.card.id}-${i}`}>
                <button
                  type="button"
                  disabled={reveal}
                  onClick={() => answer(i)}
                  className={cx(
                    'group flex w-full items-start gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm font-bold leading-relaxed transition duration-200',
                    !reveal && 'border-haj-line bg-white hover:-translate-y-0.5 hover:border-haj hover:shadow-soft active:translate-y-0',
                    reveal && opt.correct && 'border-haj bg-haj text-white shadow-soft',
                    reveal && isPicked && !opt.correct && 'border-haj-coral bg-haj-coral/10 text-haj-ink',
                    reveal && !isPicked && !opt.correct && 'border-haj-line bg-white opacity-50',
                  )}
                >
                  <span
                    className={cx(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-black',
                      reveal && opt.correct ? 'bg-white/20' : 'bg-haj-mist text-haj-deep',
                      reveal && isPicked && !opt.correct && '!bg-haj-coral !text-white',
                    )}
                  >
                    {reveal && opt.correct ? <Check size={14} /> : reveal && isPicked ? <X size={14} /> : i + 1}
                  </span>
                  <MathText text={opt.text} className="pt-0.5" />
                </button>
              </li>
            );
          })}
        </ul>

        {picked !== null && (
          <div
            className={cx(
              'mt-5 flex animate-pop-in flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center',
              wasCorrect ? 'bg-haj-mist' : 'bg-haj-coral/10',
            )}
          >
            <div className="flex-1 text-sm">
              {wasCorrect ? (
                <p className="font-extrabold text-haj-deep">chomp! that was yummy~ streak: {streak}</p>
              ) : (
                <>
                  <p className="font-extrabold text-haj-ink">Not quite, and that’s totally okay ♡</p>
                  <p className="mt-1 text-haj-muted">
                    <b className="text-haj-deep"><MathText text={question.card.front} /></b>: <MathText text={question.card.back} />
                  </p>
                </>
              )}
            </div>
            <button type="button" className="btn-primary shrink-0" onClick={next} autoFocus>
              Next question <ArrowRight size={16} />
            </button>
          </div>
        )}

        <p className="mt-auto hidden pt-5 text-center text-[11px] font-bold text-haj-muted sm:block">
          Press <kbd className="rounded bg-white px-1.5 py-0.5 ring-1 ring-haj-line">1</kbd>–
          <kbd className="rounded bg-white px-1.5 py-0.5 ring-1 ring-haj-line">{question.options.length}</kbd> to answer ·{' '}
          <kbd className="rounded bg-white px-1.5 py-0.5 ring-1 ring-haj-line">Enter</kbd> for next
        </p>
      </div>
    </div>
  );
}
