// Built-in "brain" for Chat with Blåhaj: no network, no API key.
// Understands: quizzes (cards → you name the term; formulas → recall then reveal),
// look-ups across notes / cards / formulas / problems, problem solutions,
// schedule, progress, greetings and study moods. Returns { text, state }.

import { voice, getVoiceName } from '../../utils/voice';
import { formatTime, DAYS_LONG } from '../../hooks/useSchedule';

const STOP = new Set(
  'a an the is are was were be been of in on at to for and or with by from what whats what’s who how why when where which explain define definition meaning means mean tell me about give show please can could you u i my me do does did this that it its formula formulas equation equations for of concept concepts card cards note notes problem problems solution solve solving step steps quiz again more some any blahaj hey hi hii'.split(' '),
);

const norm = (s = '') =>
  s
    .toLowerCase()
    .replace(/\\(text|mathrm|operatorname)\{([^}]*)\}/g, ' $2 ')
    .replace(/\\[a-z]+/g, ' ')
    .replace(/[$^_{}()[\],.:;!?'"’`~|\\/=+*<>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const tokens = (s) => norm(s).split(' ').filter((w) => w.length > 1 && !STOP.has(w));
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const name = () => getVoiceName() || 'friend';

function overlap(qt, text) {
  if (!qt.length) return 0;
  const tt = new Set(tokens(text));
  let hit = 0;
  for (const w of qt) if (tt.has(w) || [...tt].some((t) => t.length > 3 && (t.startsWith(w) || w.startsWith(t)))) hit++;
  return hit / qt.length;
}

/** Ranks every saved item against the question. */
function search(ctx, q) {
  const qt = tokens(q);
  if (!qt.length) return [];
  const hits = [];
  const add = (type, item, score) => score > 0.34 && hits.push({ type, item, score });
  for (const c of ctx.flashcards) add('card', c, overlap(qt, c.front) * 1.4 + overlap(qt, c.back) * 0.5);
  for (const f of ctx.formulas) add('formula', f, overlap(qt, f.title) * 1.5 + overlap(qt, `${f.variables} ${f.notes}`) * 0.4);
  for (const p of ctx.problems) add('problem', p, overlap(qt, p.title) * 1.2 + overlap(qt, p.prompt) * 0.5);
  for (const n of ctx.notes) add('note', n, overlap(qt, n.title) * 1.0 + overlap(qt, n.content) * 0.6);
  // favour the active course a little
  for (const h of hits) if (h.item.topic_id === ctx.activeTopicId) h.score += 0.15;
  return hits.sort((a, b) => b.score - a.score);
}

const courseName = (ctx, id) => ctx.topics.find((t) => t.id === id)?.name ?? '';

function explain(ctx, hit, wantsSolution) {
  const { type, item } = hit;
  const where = courseName(ctx, item.topic_id);
  if (type === 'card') return `**${item.front}** ${where ? `(${where})` : ''}\n${item.back}\n\nwant me to quiz you on it later? ( ˙꒳˙ )`;
  if (type === 'formula') {
    const vars = (item.variables || '')
      .split('\n')
      .filter(Boolean)
      .map((l) => {
        const i = l.indexOf(':');
        return i > 0 ? `• $${l.slice(0, i).trim()}$: ${l.slice(i + 1).trim()}` : `• ${l}`;
      })
      .join('\n');
    return `here’s **${item.title}**~\n$$${item.latex}$$${vars ? `\n${vars}` : ''}${item.notes ? `\n${item.notes}` : ''}`;
  }
  if (type === 'problem') {
    if (wantsSolution && item.solution)
      return `**${item.title}**, step by step~\n${item.solution
        .split('\n')
        .filter(Boolean)
        .map((l, i) => `${i + 1}. ${l}`)
        .join('\n')}${item.answer ? `\n**Answer:** ${item.answer}` : ''}`;
    return `**${item.title}**\n${item.given ? `${item.given}\n` : ''}${item.prompt}${item.hint ? `\nhint~ ${item.hint}` : ''}\n\nsay “solution for ${item.title.toLowerCase()}” when you want the steps ♡`;
  }
  // note: show the most relevant lines
  const qt = tokens(hit.query);
  const lines = item.content.split('\n').filter((l) => l.trim());
  const best = lines
    .map((l) => ({ l, s: overlap(qt, l) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .filter((x) => x.s > 0)
    .map((x) => x.l);
  return `from your note **${item.title || 'Untitled'}**${where ? ` (${where})` : ''}~\n${(best.length ? best : lines.slice(0, 3)).join('\n')}`;
}

// ---------- quizzes ----------
function startQuiz(ctx, wantFormulas) {
  const inCourse = (l) => {
    const own = l.filter((x) => x.topic_id === ctx.activeTopicId);
    return own.length ? own : l;
  };
  if (wantFormulas) {
    const pool = inCourse(ctx.formulas);
    if (!pool.length) return { text: 'no formulas in your vault yet~ add some in the Formulas tab and I’ll quiz you ♡' };
    const f = pickOne(pool);
    return {
      text: `formula time~ ( •̀ ω •́ )✧\nwrite down **${f.title}** on paper, then tell me “ready” (or type it!)`,
      state: { quiz: { kind: 'formula', id: f.id } },
    };
  }
  const cards = inCourse(ctx.flashcards);
  if (!cards.length) return { text: 'you don’t have any cards yet~ add a few and I’ll quiz you ♡' };
  const learning = cards.filter((c) => !c.mastered);
  const c = pickOne(learning.length ? learning : cards);
  return {
    text: `okay~ quiz time! ( ˙꒳˙ )\nwhich term matches this?\n“${c.back}”\n(type your answer, or “skip”)`,
    state: { quiz: { kind: 'card', id: c.id } },
  };
}

function lev(a, b) {
  const m = a.length;
  const n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}

function gradeQuiz(ctx, quiz, answer) {
  const giveUp = /^(idk|i don.?t know|skip|pass|reveal|give up|no idea|\?+)$/i.test(answer.trim());
  if (quiz.kind === 'formula') {
    const f = ctx.formulas.find((x) => x.id === quiz.id);
    if (!f) return { text: 'hmm, that formula swam away~ say “quiz me” again ♡' };
    return { text: `${giveUp ? 'no worries~ ' : 'let’s check!'}\n**${f.title}**\n$$${f.latex}$$\ndid you get it? say “quiz me on formulas” for another ✧` };
  }
  const c = ctx.flashcards.find((x) => x.id === quiz.id);
  if (!c) return { text: 'hmm, that card swam away~ say “quiz me” again ♡' };
  if (giveUp) return { text: `it was **${c.front}**~ ( ˘ᵕ˘ ) we’ll get it next time ♡\nsay “quiz me” for another!` };
  const a = norm(answer);
  const e = norm(c.front);
  const correct = a === e || (e.length > 3 && (a.includes(e) || lev(a, e) <= Math.max(1, Math.floor(e.length / 6)))) || overlap(tokens(c.front), answer) >= 0.75;
  return correct
    ? { text: `${voice('correct')}\nit’s **${c.front}**! say “quiz me” for another ✧`, correct: true }
    : { text: `${voice('miss')}\nthe answer was **${c.front}**.\nsay “quiz me” to try another~` };
}

// ---------- canned topics ----------
function scheduleReply(ctx) {
  const s = ctx.schedule;
  if (!s || !s.classes.length) return 'no classes saved yet~ add them in the schedule (tap the “Today” card) and I’ll remind you ♡';
  const room = (c) => (c.room ? ` · ${c.room}` : '');
  if (s.active) return `you’re in **${s.active.subject}**${room(s.active)} right now~ ${s.activeLeft} min left. good luck! ♡`;
  if (s.next) return `next up: **${s.next.subject}** at ${formatTime(s.next.start)}${room(s.next)}, in ${s.nextIn} min~ ( ˙꒳˙ )`;
  const today = s.today;
  if (today.length) return `you’re done with classes for today, ${name()}~ ♡ time to review?`;
  const nextDay = [1, 2, 3, 4, 5, 6, 7].map((k) => (new Date().getDay() + k) % 7).find((d) => s.classes.some((c) => c.day === d));
  const first = s.classes.filter((c) => c.day === nextDay).sort((a, b) => a.start.localeCompare(b.start))[0];
  return first ? `no classes today~ next is **${first.subject}** on ${DAYS_LONG[nextDay]} at ${formatTime(first.start)} ✧` : 'no classes coming up~ ♡';
}

function progressReply(ctx) {
  const cards = ctx.flashcards.length;
  const mastered = ctx.flashcards.filter((c) => c.mastered).length;
  const solved = ctx.problems.filter((p) => p.status === 'solved').length;
  const practice = ctx.problems.filter((p) => p.status === 'practice').length;
  return `here’s your progress, ${name()}~\n• ${mastered} / ${cards} cards mastered\n• ${ctx.formulas.length} formulas in the vault\n• ${solved} / ${ctx.problems.length} problems solved${practice ? ` (${practice} need practice)` : ''}\n• ${ctx.snacks ?? 0} snacks earned 🐟\n${mastered < cards ? 'try Exam Cram mode to drill what’s left ♡' : 'all cards mastered!! ٩(ˊᗜˋ)و'}`;
}

const HELP = `I can help with~\n• **quiz me**: on your cards (or “quiz me on formulas”)\n• **what is …** / **explain …**: I search your notes, cards & formulas\n• **formula for …**: shows the equation + variables\n• **solution for …**: steps for a saved problem\n• **next class?** · **my progress**\nask away! ( ˙꒳˙ )`;

export function localReply(message, ctx, state = {}) {
  const m = message.trim();
  const low = m.toLowerCase();

  if (state.quiz && !/^(quiz|help|stop|cancel)/i.test(low)) {
    if (/^(ready|done|ok|okay|got it)$/i.test(low) || state.quiz.kind === 'formula') return { ...gradeQuiz(ctx, state.quiz, m), state: {} };
    return { ...gradeQuiz(ctx, state.quiz, m), state: {} };
  }
  if (/^(stop|cancel)/i.test(low)) return { text: 'okay~ quiz stopped ♡', state: {} };
  if (/\b(quiz|test|drill|ask)\b.*\b(me|my)\b|^quiz/.test(low)) return startQuiz(ctx, /formula|equation/.test(low));
  if (/\b(next|today|upcoming)\b.*\bclass|\bschedule\b|\bclass(es)? today\b/.test(low)) return { text: scheduleReply(ctx) };
  if (/\bprogress\b|how am i doing|\bstats\b|how many/.test(low)) return { text: progressReply(ctx) };
  if (/^(help|what can you do|commands)/.test(low)) return { text: HELP };
  if (/^(thanks|thank you|ty|tysm)\b/.test(low)) return { text: pickOne(['anytime~ ♡', 'hehe you’re welcome~ rawr', 'happy to help, {n}! ( ˙꒳˙ )']).replace('{n}', name()) };
  if (/\b(tired|sleepy|exhausted|stressed|anxious|overwhelm|burn(ed|t)? out|sad|can.?t focus)\b/.test(low))
    return {
      text: `aww ${name()}~ (｡•́︿•̀｡) you’re doing more than you think.\ntry this: water, 5 deep breaths, then ONE tiny task (like 3 flashcards).\nor start a 25-min focus timer and I’ll keep you company ♡`,
    };
  if (/^(hi|hello|hey|hii+|yo|good (morning|afternoon|evening))\b/.test(low) && tokens(m).length === 0)
    return { text: `hii ${name()}~ ( ˙꒳˙ ) what are we studying? say “help” to see what I can do!` };

  const hits = search(ctx, m);
  if (hits.length) {
    const wantsSolution = /\b(solution|solve|steps?|answer)\b/.test(low);
    const wantsFormula = /\b(formula|equation)\b/.test(low);
    let best = hits[0];
    if (wantsSolution) best = hits.find((h) => h.type === 'problem') ?? best;
    else if (wantsFormula) best = hits.find((h) => h.type === 'formula') ?? best;
    const others = hits.slice(1, 3).filter((h) => h.item !== best.item).map((h) => h.item.front || h.item.title).filter(Boolean);
    return {
      text: explain(ctx, { ...best, query: m }, wantsSolution) + (others.length ? `\n\nalso related: ${others.join(' · ')}` : ''),
    };
  }
  return {
    text: `hmm~ I couldn’t find “${m.slice(0, 60)}” in your notes yet (｡•́︿•̀｡)\nadd it as a card or formula and I’ll remember it forever~ or say “help” ♡`,
  };
}
