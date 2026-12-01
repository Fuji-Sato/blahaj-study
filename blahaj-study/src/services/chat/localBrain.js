// Built-in "brain" for Chat with Blåhaj: no network, no API key.
// Handles small talk, quizzes (cards → name the term; formulas → recall then reveal),
// "explain a concept", step-by-step hints for saved problems, a safe calculator,
// look-ups across notes / cards / formulas / problems, schedule and progress.
//
// localReply(message, ctx, state) → { text, state, mood, suggestions }
//   mood:        'cheer' | 'proud' | 'comfort' | 'curious' (drives the Nerd Shark avatar)
//   suggestions: short follow-up prompts shown as tappable chips

import { voice, getVoiceName } from '../../utils/voice';
import { formatTime, DAYS_LONG } from '../../hooks/useSchedule';
import { tryCalculate, formatNumber } from './mathEval';

const STOP = new Set(
  'a an the is are was were be been of in on at to for and or with by from what whats what’s who how why when where which explain define definition meaning means mean tell me about give show please can could you u i my me do does did this that it its formula formulas equation equations for of concept concepts card cards note notes problem problems solution solve solving step steps quiz again more some any blahaj hey hi hii hello'.split(' '),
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

// No-repeat picker: remembers the last few lines per pool.
const recent = new Map();
function say(pool, key) {
  const seen = recent.get(key) ?? [];
  const fresh = pool.filter((l) => !seen.includes(l));
  const line = pickOne(fresh.length ? fresh : pool);
  recent.set(key, [...seen, line].slice(-Math.min(4, pool.length - 1)));
  return line.replace(/\{n\}/g, name());
}

const NERD_TIPS = [
  'nerd tip: say it out loud like you’re teaching me. if you can explain it to a shark, you know it ✧',
  'nerd tip: write the units next to every number. half of “wrong answers” are unit slips ( •̀ᴗ•́ )و',
  'nerd tip: short sessions beat marathons. 3 days × 20 min > 1 night × 60 min ♡',
  'nerd tip: before solving, guess the answer’s size. if your result is wildly off, you’ll catch it~',
  'nerd tip: mix topics while practicing (interleaving). it feels harder but sticks better ✧',
  'nerd tip: draw it! a quick diagram or circuit sketch makes the equations obvious ( ˙꒳˙ )',
  'nerd tip: after reading a section, close the notes and write what you remember. retrieval > rereading~',
];

// ---------- search ----------
function overlap(qt, text) {
  if (!qt.length) return 0;
  const tt = new Set(tokens(text));
  let hit = 0;
  for (const w of qt) if (tt.has(w) || [...tt].some((t) => t.length > 3 && (t.startsWith(w) || w.startsWith(t)))) hit++;
  return hit / qt.length;
}

/** Ranks every saved item against the question. */
export function search(ctx, q) {
  const qt = tokens(q);
  if (!qt.length) return [];
  const hits = [];
  const add = (type, item, score) => score > 0.34 && hits.push({ type, item, score });
  for (const c of ctx.flashcards) add('card', c, overlap(qt, c.front) * 1.4 + overlap(qt, c.back) * 0.5);
  for (const f of ctx.formulas) add('formula', f, overlap(qt, f.title) * 1.5 + overlap(qt, `${f.variables} ${f.notes}`) * 0.4);
  for (const p of ctx.problems) add('problem', p, overlap(qt, p.title) * 1.2 + overlap(qt, p.prompt) * 0.5);
  for (const n of ctx.notes) add('note', n, overlap(qt, n.title) * 1.0 + overlap(qt, n.content) * 0.6);
  for (const h of hits) if (h.item.topic_id === ctx.activeTopicId) h.score += 0.15; // favour the active course
  return hits.sort((a, b) => b.score - a.score);
}

const courseName = (ctx, id) => ctx.topics.find((t) => t.id === id)?.name ?? '';
const inCourse = (ctx, list) => {
  const own = list.filter((x) => x.topic_id === ctx.activeTopicId);
  return own.length ? own : list;
};
const itemLabel = (h) => h.item.front || h.item.title || '';

function formulaBlock(f) {
  const vars = (f.variables || '')
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf(':');
      return i > 0 ? `- $${l.slice(0, i).trim()}$: ${l.slice(i + 1).trim()}` : `- ${l}`;
    })
    .join('\n');
  return `$$${f.latex}$$${vars ? `\n${vars}` : ''}${f.notes ? `\n${f.notes}` : ''}`;
}

function explain(ctx, hit, wantsSolution) {
  const { type, item } = hit;
  const where = courseName(ctx, item.topic_id);
  if (type === 'card')
    return {
      text: `${say(['ooh, good one~', 'okay, nerd mode on ✧', 'love this one ( •̀ᴗ•́ )و', 'here’s the scoop~'], 'explain-open')}\n**${item.front}**${where ? ` · from your ${where} cards` : ''}\n${item.back}`,
      suggestions: ['Quiz me on this course', 'Explain a concept'],
    };
  if (type === 'formula')
    return {
      text: `from your Formula Vault: **${item.title}**\n${formulaBlock(item)}`,
      suggestions: ['Quiz me on formulas'],
    };
  if (type === 'problem') {
    if (wantsSolution && item.solution)
      return {
        text: `**${item.title}**, all the steps~\n${item.solution
          .split('\n')
          .filter(Boolean)
          .map((l, i) => `${i + 1}. ${l}`)
          .join('\n')}${item.answer ? `\n\n**Answer:** ${item.answer}` : ''}`,
        mood: 'proud',
      };
    return {
      text: `**${item.title}**\n${item.given ? `${item.given}\n` : ''}${item.prompt}${item.hint ? `\n\nhint~ ${item.hint}` : ''}`,
      suggestions: [`Hint for ${item.title}`, `Solution for ${item.title}`],
    };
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
  return { text: `from your note **${item.title || 'Untitled'}**${where ? ` (${where})` : ''}~\n${(best.length ? best : lines.slice(0, 3)).join('\n')}` };
}

// ---------- quizzes ----------
function startQuiz(ctx, wantFormulas) {
  if (wantFormulas) {
    const pool = inCourse(ctx, ctx.formulas);
    if (!pool.length) return { text: 'no formulas in your vault yet~ add some in the Formulas tab and I’ll drill you ♡', mood: 'comfort' };
    const f = pickOne(pool);
    return {
      text: `formula drill~ ( •̀ᴗ•́ )و\nwrite down **${f.title}** on paper, then say **ready** (or type it here!)`,
      state: { quiz: { kind: 'formula', id: f.id } },
      suggestions: ['ready', 'skip'],
    };
  }
  const cards = inCourse(ctx, ctx.flashcards);
  if (!cards.length) return { text: 'you don’t have any cards yet~ add a few and I’ll quiz you ♡', mood: 'comfort' };
  const learning = cards.filter((c) => !c.mastered);
  const c = pickOne(learning.length ? learning : cards);
  return {
    text: `${say(['quiz time! ( ˙꒳˙ )', 'pop quiz~ rawr', 'okay, brain warm-up ✧'], 'quiz-open')}\nwhich term matches this?\n> ${c.back}\n\n(type your answer, or say “skip”)`,
    state: { quiz: { kind: 'card', id: c.id } },
    suggestions: ['skip'],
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
    return {
      text: `${giveUp ? 'no worries~ here it is:' : 'let’s check!'}\n**${f.title}**\n${formulaBlock(f)}\n\ndid you match it? ✧`,
      mood: giveUp ? 'comfort' : 'proud',
      suggestions: ['Quiz me on formulas', 'Quiz me'],
    };
  }
  const c = ctx.flashcards.find((x) => x.id === quiz.id);
  if (!c) return { text: 'hmm, that card swam away~ say “quiz me” again ♡' };
  if (giveUp) return { text: `it was **${c.front}**~ ( ˘ᵕ˘ ) we’ll get it next time ♡`, mood: 'comfort', suggestions: ['Quiz me', `Explain ${c.front}`] };
  const a = norm(answer);
  const e = norm(c.front);
  const correct = a === e || (e.length > 3 && (a.includes(e) || lev(a, e) <= Math.max(1, Math.floor(e.length / 6)))) || overlap(tokens(c.front), answer) >= 0.75;
  return correct
    ? { text: `${voice('correct')}\nit’s **${c.front}**! ( •̀ᴗ•́ )و`, correct: true, mood: 'cheer', suggestions: ['Quiz me', 'My progress'] }
    : { text: `${voice('miss')}\nthe answer was **${c.front}**.`, mood: 'comfort', suggestions: ['Quiz me', `Explain ${c.front}`] };
}

// ---------- explain a concept ----------
function explainConcept(ctx) {
  const cards = inCourse(ctx, ctx.flashcards);
  const learning = cards.filter((c) => !c.mastered);
  const pool = learning.length ? learning : cards;
  if (!pool.length) {
    const f = pickOne(inCourse(ctx, ctx.formulas));
    if (f) return { text: `let’s look at a formula instead~\n**${f.title}**\n${formulaBlock(f)}`, suggestions: ['Quiz me on formulas'] };
    return { text: 'your course is still empty~ add a few cards or import a PDF and I’ll explain them one by one ♡', mood: 'comfort' };
  }
  const c = pickOne(pool);
  const others = pool.filter((x) => x.id !== c.id).slice(0, 3).map((x) => `Explain ${x.front}`);
  const related = ctx.formulas.find((f) => f.topic_id === c.topic_id && overlap(tokens(c.front), `${f.title} ${f.variables}`) > 0.3);
  return {
    text: `let’s do **${c.front}**${learning.includes(c) ? ' (still on your learning pile)' : ''}~\n${c.back}${related ? `\n\nrelated formula, **${related.title}**:\n$$${related.latex}$$` : ''}\n\n${say(NERD_TIPS, 'tip')}`,
    mood: 'proud',
    suggestions: others.length ? others : ['Quiz me'],
  };
}

// ---------- step-by-step hints ----------
const stepsOf = (p) => (p.solution || '').split('\n').map((l) => l.trim()).filter(Boolean);

function startHint(ctx, problem) {
  const pool = inCourse(ctx, ctx.problems).filter((p) => p.status !== 'solved');
  const p = problem ?? pickOne(pool.length ? pool : inCourse(ctx, ctx.problems));
  if (!p) return { text: 'no practice problems saved yet~ add one in Problem Solving and I’ll walk you through it step by step ♡', mood: 'comfort' };
  const steps = stepsOf(p);
  if (!steps.length)
    return {
      text: `**${p.title}**\n${p.given ? `${p.given}\n` : ''}${p.prompt}\n\n${p.hint ? `hint~ ${p.hint}` : 'this one has no saved solution yet, so start by listing what’s given and what’s asked. which formula connects them? ( ˙꒳˙ )'}`,
      mood: 'curious',
    };
  return {
    text: `**${p.title}**\n${p.given ? `${p.given}\n` : ''}${p.prompt}\n\n**Step 1** of ${steps.length}: ${steps[0]}\n\ntry the next step yourself, then say **next** to compare~`,
    state: { hint: { id: p.id, step: 1 } },
    mood: 'curious',
    suggestions: steps.length > 1 ? ['next', 'show all steps'] : ['show answer'],
  };
}

function continueHint(ctx, hint, low) {
  const p = ctx.problems.find((x) => x.id === hint.id);
  if (!p) return { text: 'that problem swam away~ say “hint” for another ♡', state: {} };
  const steps = stepsOf(p);
  if (/all|answer|solution|full/.test(low) || hint.step >= steps.length) {
    return {
      text: `all steps for **${p.title}**~\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}${p.answer ? `\n\n**Answer:** ${p.answer}` : ''}`,
      state: {},
      mood: 'proud',
      suggestions: ['Step-by-step hint', 'Quiz me'],
    };
  }
  const n = hint.step + 1;
  const last = n === steps.length;
  return {
    text: `**Step ${n}** of ${steps.length}: ${steps[n - 1]}${last ? `${p.answer ? `\n\n**Answer:** ${p.answer}` : ''}\n\nyou did it~ ( •̀ᴗ•́ )و` : ''}`,
    state: last ? {} : { hint: { id: p.id, step: n } },
    mood: last ? 'cheer' : 'curious',
    suggestions: last ? ['Step-by-step hint', 'Quiz me'] : ['next', 'show all steps'],
  };
}

const toTex = (e) =>
  e
    .replace(/(?:sqrt|√)\s*\(([^()]*)\)/g, '\\sqrt{$1}')
    .replace(/\b(sin|cos|tan|log|ln)\b/g, '\\$1 ')
    .replace(/\*|×/g, '\\times ')
    .replace(/÷/g, '\\div ')
    .replace(/\bpi\b|π/g, '\\pi ')
    .replace(/\^\s*\(([^()]*)\)/g, '^{$1}');

// ---------- schedule / progress ----------
function scheduleReply(ctx) {
  const s = ctx.schedule;
  if (!s || !s.classes.length) return 'no classes saved yet~ add them in the schedule (tap the “Today” card) and I’ll remind you ♡';
  const room = (c) => (c.room ? ` · ${c.room}` : '');
  if (s.active) return `you’re in **${s.active.subject}**${room(s.active)} right now~ ${s.activeLeft} min left. you got this ♡`;
  if (s.next) return `next up: **${s.next.subject}** at ${formatTime(s.next.start)}${room(s.next)}, in ${s.nextIn} min~ ( ˙꒳˙ )`;
  if (s.today.length) return `you’re done with classes for today, ${name()}~ ♡ quick review before bed?`;
  const nextDay = [1, 2, 3, 4, 5, 6, 7].map((k) => (new Date().getDay() + k) % 7).find((d) => s.classes.some((c) => c.day === d));
  const first = s.classes.filter((c) => c.day === nextDay).sort((a, b) => a.start.localeCompare(b.start))[0];
  return first ? `no classes today~ next is **${first.subject}** on ${DAYS_LONG[nextDay]} at ${formatTime(first.start)} ✧` : 'no classes coming up~ ♡';
}

function progressReply(ctx) {
  const cards = ctx.flashcards.length;
  const mastered = ctx.flashcards.filter((c) => c.mastered).length;
  const solved = ctx.problems.filter((p) => p.status === 'solved').length;
  const practice = ctx.problems.filter((p) => p.status === 'practice').length;
  const pct = cards ? Math.round((mastered / cards) * 100) : 0;
  return {
    text: `your stats, ${name()}~ ✧\n- **${mastered} / ${cards}** cards mastered (${pct}%)\n- **${ctx.formulas.length}** formulas in the vault\n- **${solved} / ${ctx.problems.length}** problems solved${practice ? ` (${practice} need practice)` : ''}\n- **${ctx.snacks ?? 0}** snacks earned 🐟\n\n${mastered < cards ? (pct >= 50 ? 'over halfway!! a few more quiz rounds and you’re golden ( •̀ᴗ•́ )و' : 'every card you master is a tiny win. want a quick round?') : cards ? 'all cards mastered!! proud shark noises ٩(ˊᗜˋ)و' : 'add some cards and we’ll start counting wins ♡'}`,
    mood: pct >= 50 || (cards && mastered === cards) ? 'cheer' : 'proud',
    suggestions: mastered < cards ? ['Quiz me', 'Explain a concept'] : ['Quiz me on formulas'],
  };
}

// ---------- small talk ----------
function contextOffers(ctx) {
  const offers = [];
  const learning = inCourse(ctx, ctx.flashcards).filter((c) => !c.mastered).length;
  const course = courseName(ctx, ctx.activeTopicId);
  if (learning) offers.push(`- quiz you on the **${learning}** card${learning > 1 ? 's' : ''} you’re still learning${course ? ` in ${course}` : ''}`);
  if (inCourse(ctx, ctx.formulas).length) offers.push('- run a quick formula drill');
  if (inCourse(ctx, ctx.problems).some((p) => p.status !== 'solved')) offers.push('- walk through a practice problem, one step at a time');
  if (ctx.schedule?.next) offers.push(`- remind you: **${ctx.schedule.next.subject}** starts in ${ctx.schedule.nextIn} min`);
  if (!offers.length) offers.push('- explain a concept', '- check your progress');
  return offers.slice(0, 3).join('\n');
}

const GREETINGS = [
  'hii {n}~ ( ˙꒳˙ ) nerd shark reporting for study duty!',
  'heyy {n}! rawr~ glasses on, brain warmed up ✧',
  'hello hello, {n}~ ♡ ready to learn something cool?',
  'oh hi {n}! I was just reading about capacitors for fun ( •̀ᴗ•́ )و',
  'kumusta, {n}~ ♡ what are we tackling today?',
];

// Leading fillers ("not yet,", "ok so", "hmm") shouldn't hide what the student is really asking.
const FILLER = /^(?:not yet|not now|no|nope|nah|ok(?:ay)?|okie|so|um+|uh+|hmm+|well|oh|ah|lol|haha+|hehe+|wait|actually|btw|anyway|ay|uy|sige)\b[\s,.!?~…-]*/;
function stripFillers(low) {
  let t = low.trim();
  for (let i = 0; i < 3; i++) {
    const next = t.replace(FILLER, '').trim();
    if (!next) return '';
    if (next === t) break;
    t = next;
  }
  return t;
}

const IDENTITY = [
  'I’m **Blåhaj**, a plush IKEA shark who got really into studying ✧ think of me as your nerd shark study buddy: glasses on, pencil behind my fin, slightly too excited about formulas ( •̀ᴗ•́ )و',
  'hi hi, I’m **Blåhaj**~ your study-buddy shark ♡ I live in this app, keep your notes company, quiz you, and cheer you on rawr~',
  'I’m **Blåhaj**, nerd shark extraordinaire ( ˙꒳˙ ) part plush toy, part study partner, full-time fan of your progress ✧',
];

function capabilities() {
  return `here’s what I can do~\n- **quiz me**: on your cards or formulas\n- **explain …**: anything you’ve saved (or tap *Explain a concept*)\n- **hint**: walk through a saved problem one step at a time\n- **what’s saved?**: a tour of your courses and material\n- **calculate**: try \`2*pi*60\` or \`sqrt(3)*230\`\n- **next class** · **my progress**`;
}

/** "What's saved?" / "my courses" / "what formulas do I have" */
function savedReply(ctx, low) {
  const course = courseName(ctx, ctx.activeTopicId);
  const mine = (l) => l.filter((x) => x.topic_id === ctx.activeTopicId);
  const pl = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
  const listOf = (items, label, max = 6) => (items.length ? items.slice(0, max).map(label).join(', ') + (items.length > max ? `, +${items.length - max} more` : '') : '');

  if (/\bcourses?\b|\bsubjects?\b/.test(low) && !/\b(cards?|formulas?|notes?|problems?)\b/.test(low)) {
    if (!ctx.topics.length) return { text: 'no courses yet~ tap **+** next to Courses to add one ♡' };
    const lines = ctx.topics.map((t) => {
      const n = (l) => l.filter((x) => x.topic_id === t.id).length;
      return `- **${t.name}**${t.id === ctx.activeTopicId ? ' (open now)' : ''}: ${pl(n(ctx.flashcards), 'card')} · ${pl(n(ctx.formulas), 'formula')} · ${pl(n(ctx.problems), 'problem')} · ${pl(n(ctx.notes), 'note')}`;
    });
    return { text: `your courses, ${name()}~ ✧\n${lines.join('\n')}`, mood: 'proud' };
  }
  if (/\bformulas?\b|\bequations?\b/.test(low)) {
    const f = mine(ctx.formulas);
    return f.length
      ? { text: `formulas in **${course}** (${f.length})~\n${f.slice(0, 8).map((x) => `- **${x.title}**: $${x.latex}$`).join('\n')}${f.length > 8 ? `\n…and ${f.length - 8} more in the Formulas tab` : ''}`, mood: 'proud', suggestions: ['Quiz me on formulas'] }
      : { text: `no formulas saved in **${course}** yet~ add some in the Formulas tab ♡`, mood: 'comfort' };
  }
  if (/\b(cards?|flashcards?|terms?|concepts?)\b/.test(low)) {
    const c = mine(ctx.flashcards);
    const learning = c.filter((x) => !x.mastered);
    return c.length
      ? { text: `**${course}** has ${c.length} cards (${c.length - learning.length} mastered)~\n${learning.length ? `still learning: ${listOf(learning, (x) => `**${x.front}**`)}` : 'every single one mastered!! ٩(ˊᗜˋ)و'}`, mood: 'proud', suggestions: learning.length ? ['Quiz me', `Explain ${learning[0].front}`] : ['Quiz me'] }
      : { text: `no cards in **${course}** yet~ add a few, or import a PDF and I’ll draft them for you ♡`, mood: 'comfort' };
  }
  if (/\bproblems?\b|\bexercises?\b/.test(low)) {
    const p = mine(ctx.problems);
    return p.length
      ? { text: `practice problems in **${course}**~\n${p.slice(0, 8).map((x) => `- **${x.title}**${x.status === 'solved' ? ' ✓' : x.status === 'practice' ? ' (needs practice)' : ''}`).join('\n')}`, suggestions: ['Step-by-step hint'] }
      : { text: `no practice problems in **${course}** yet~ add one in Problem Solving and I’ll coach you through it ♡`, mood: 'comfort' };
  }
  if (/\bnotes?\b/.test(low)) {
    const n = mine(ctx.notes);
    return n.length
      ? { text: `notes in **${course}**~\n${n.slice(0, 8).map((x) => `- **${x.title || 'Untitled'}**`).join('\n')}\n\nask me about any of them ♡` }
      : { text: `no notes in **${course}** yet~ start one in the Concepts tab ♡`, mood: 'comfort' };
  }
  // overall tour
  const c = mine(ctx.flashcards);
  const f = mine(ctx.formulas);
  const p = mine(ctx.problems);
  const n = mine(ctx.notes);
  const bits = [
    c.length && `- **${pl(c.length, 'card')}**: ${listOf(c, (x) => x.front, 4)}`,
    f.length && `- **${pl(f.length, 'formula')}**: ${listOf(f, (x) => x.title, 4)}`,
    p.length && `- **${pl(p.length, 'problem')}**: ${listOf(p, (x) => x.title, 3)}`,
    n.length && `- **${pl(n.length, 'note')}**: ${listOf(n, (x) => x.title || 'Untitled', 3)}`,
  ].filter(Boolean);
  const others = ctx.topics.filter((t) => t.id !== ctx.activeTopicId).map((t) => t.name);
  return {
    text: `here’s what’s saved in **${course || 'this course'}**~ ✧\n${bits.length ? bits.join('\n') : '- nothing yet! add cards, formulas or notes and I’ll learn them with you'}${others.length ? `\n\nother courses: ${others.join(', ')}` : ''}`,
    mood: 'proud',
    suggestions: ['Quiz me', 'Explain a concept', 'My courses'],
  };
}

const SAVED = /\bwhat(?:’s|'s| is| do i have| have i)? ?(?:saved|stored)\b|\bwhat do (?:i|you) have\b|\bwhat(?:’s|'s| is) (?:in|on) (?:my|this) (?:course|notes)\b|\b(?:list|show)(?: me)? (?:my|all)\b|^my (?:courses?|subjects?|cards?|flashcards?|formulas?|notes?|problems?)\b|\bwhat (?:courses?|formulas?|cards?|notes?|problems?) (?:do i|have i|are)\b/;

function smallTalk(ctx, lowRaw, raw) {
  const low = stripFillers(lowRaw);
  const words = low.split(/\s+/).filter(Boolean).length;
  const short = words <= 6;

  if (!low) {
    // the whole message was a filler ("not yet", "ok", "lol")
    if (/^(not yet|not now|no|nope|nah)/.test(lowRaw)) return { text: say(['no rush~ ( ˘ᵕ˘ ) I’ll be right here when you’re ready ♡', 'okie, take your time~ rawr', 'no worries! want me to just keep you company? ♡'], 'notyet'), mood: 'comfort', suggestions: ['What’s saved?', 'Explain a concept'] };
    return { text: say(['hehe~ ( ˙꒳˙ ) what next?', 'rawr~ ready when you are ✧', 'yay~ want a quick quiz?'], 'ack'), suggestions: ['Quiz me', 'Explain a concept'] };
  }
  if (/^(hi+|hello+|hey+|heya|hiya|yo|sup|wassup|kumusta|musta|good (morning|afternoon|evening|day)|morning|evening|halo|hai)\b/.test(low) && short)
    return { text: `${say(GREETINGS, 'greet')}\nI can:\n${contextOffers(ctx)}\n\nor just ask me anything ♡`, mood: 'cheer', suggestions: ['Quiz me', 'Explain a concept', 'Next class'] };

  // identity / capabilities (anywhere in the message)
  if (/\bwho(?:’s|'s| is)? (?:are|r) (?:you|u)\b|\bwho are (?:you|u)\b|\bwhat are (?:you|u)\b|\bwhat(?:’s|'s| is) your name\b|\byour name\b|\bwho(?:’s|'s| is) blahaj\b|\bwho(?:’s|'s| is) blåhaj\b|\bare (?:you|u) (?:an? )?(?:ai|bot|robot|real|human|chatgpt)\b|\bintroduce yourself\b|\bsino ka\b/.test(low)) {
    const aiNote = /\b(ai|bot|robot|real|human|chatgpt)\b/.test(low) ? '\n\nI’m an AI study buddy in a plush shark costume ( ˙꒳˙ ) not a human, but very real about wanting you to pass ♡' : '';
    return { text: `${say(IDENTITY, 'who')}${aiNote}\n\n${capabilities()}`, mood: 'cheer', suggestions: ['What’s saved?', 'Quiz me', 'Explain a concept'] };
  }
  if (/\bwhat can (?:you|u) do\b|\bhow (?:do|can) (?:you|u) help\b|\bwhat do (?:you|u) do\b|^(help|commands|menu)\b|\bhow does this (?:work|app work)\b/.test(low))
    return { text: capabilities(), suggestions: ['What’s saved?', 'Quiz me', 'Step-by-step hint'] };

  if (SAVED.test(low) || /^(?:what(?:’s|'s) saved|my courses)\??$/.test(low)) return savedReply(ctx, low);

  if (/\bhow (?:are|r) (?:you|u)\b|\bhow(?:’s|'s| is) it going\b|^hru\b|\bkamusta ka\b|\bhow(?:’s|'s| is) your day\b|\bwhat(?:’s|'s| are) (?:you )?(?:up|doing)\b|\bwyd\b/.test(low))
    return { text: say(['swimming happily~ ( ˙꒳˙ ) just finished reorganizing my formula collection. how about you?', 'great! my glasses are clean and my fins are ready ✧ how’s studying going?', 'fin-tastic, thanks for asking ♡ what’s on your mind?', 'just reading about Kirchhoff’s laws for fun, as one does ( •̀ᴗ•́ )و you?'], 'hru'), mood: 'cheer' };
  if (/^(thanks|thank you|ty|tysm|thx|salamat)\b|\bthank (?:you|u)\b/.test(low)) return { text: say(['anytime~ ♡', 'hehe you’re welcome~ rawr', 'happy to help, {n}! ( ˙꒳˙ )', 'that’s what nerd sharks are for ✧'], 'thanks'), mood: 'cheer' };
  if (/^(bye|goodbye|see (you|ya)|good ?night|gn|later|ttyl|brb)\b/.test(low)) return { text: say(['bye bye {n}~ rest those brain cells ♡', 'see you soon! I’ll guard your flashcards ( ˙꒳˙ )', 'good night~ sleep is when memories stick ✧'], 'bye'), mood: 'comfort' };
  if (/^(yes|yeah|yep|yup|sure|ok let'?s go|let'?s go|go|ready|game)\b/.test(low) && short) return startQuiz(ctx, false);
  if (/^(cool|nice|great|yay|wow|ooh|awesome|amazing|neat)\b/.test(low) && short)
    return { text: say(['hehe~ ( ˙꒳˙ ) what next?', 'rawr~ ready when you are ✧', 'yay~ want a quick quiz?'], 'ack'), suggestions: ['Quiz me', 'Explain a concept'] };
  if (/\b(love (?:you|u)|ily|(?:you|u)(?:’re|'re| are| r) (?:so )?(?:cute|the best|smart|adorable|amazing))\b/.test(low)) return { text: say(['(〃▽〃) stop it, my fins are blushing~ ♡', 'awww ♡ you’re the best study partner a shark could ask for'], 'love'), mood: 'cheer' };
  if (/\b(bored|boring)\b/.test(low)) return { text: 'bored? let’s make it a game~ ( •̀ᴗ•́ )و a quick quiz round, or a snack-earning match in the Games tab!', suggestions: ['Quiz me', 'Quiz me on formulas'] };
  if (/\b(tired|sleepy|exhausted|stressed|anxious|overwhelm\w*|burn(ed|t)? out|sad|can.?t focus|give up)\b/.test(low))
    return {
      text: `aww ${name()}~ (｡•́︿•̀｡) you’re doing more than you think.\ntry this: water, 5 slow breaths, then ONE tiny task (like 3 flashcards).\nor start a 25-min focus timer and I’ll keep you company ♡`,
      mood: 'comfort',
    };
  if (/\b(joke|funny)\b/.test(low))
    return { text: say(['why did the capacitor break up with the resistor? it needed space to store its feelings~ ( ˙꒳˙ )', 'what’s a shark’s favorite unit? the **ohm**… because home is where the current is ✧', 'I tried to study thermodynamics but I lost all my energy… hehe rawr~'], 'joke'), mood: 'cheer' };
  return null;
}

const HINT_CONTINUE = /^(next|next step|continue|go on|more|show all( steps)?|show answer|answer|solution|full solution|ok(ay)?|done|got it)\b/;

// ---------- intent helpers (also used by chatService) ----------
export const INTENTS = {
  quiz: (low) => /\b(quiz|test|drill)\b.*\b(me|my)\b|^quiz/.test(low),
  schedule: (low) => /\b(next|today|upcoming)\b.*\bclass|\bschedule\b|\bclass(es)? today\b|^next class/.test(low),
  progress: (low) => /\bprogress\b|how am i doing|\bmy stats\b/.test(low),
};

const COMMAND = /^(help|stop|cancel|explain a concept|step[- ]by[- ]step hint|next class|my progress|what(’|')s saved|my courses)\b/;
/** Chip labels and commands: these never count as a quiz answer. */
export function isCommand(low) {
  return COMMAND.test(low) || INTENTS.quiz(low) || INTENTS.schedule(low) || INTENTS.progress(low);
}

/** Messages that should always be answered locally (instant + exact), even with smart mode on. */
export function isLocalIntent(message, state = {}) {
  const low = message.trim().toLowerCase();
  if ((state.quiz && !isCommand(low)) || (state.hint && HINT_CONTINUE.test(low))) return true;
  return INTENTS.quiz(low) || INTENTS.schedule(low) || INTENTS.progress(low) || Boolean(tryCalculate(message));
}

export function localReply(message, ctx, state = {}, opts = {}) {
  const m = message.trim();
  const low = m.toLowerCase();

  // ongoing flows
  // a quiz answer is anything that isn't a command (tapping a chip mid-quiz leaves the quiz)
  if (state.quiz && !isCommand(low)) return { ...gradeQuiz(ctx, state.quiz, m), state: {} };
  if (state.hint && HINT_CONTINUE.test(low))
    return continueHint(ctx, state.hint, low);
  if (/^(stop|cancel)\b/.test(low)) return { text: 'okay~ stopped ♡ what next?', state: {}, suggestions: ['Quiz me', 'Explain a concept'] };

  // deterministic intents
  if (INTENTS.quiz(low)) return startQuiz(ctx, /formula|equation/.test(low));
  if (INTENTS.schedule(low)) return { text: scheduleReply(ctx) };
  if (INTENTS.progress(low)) return progressReply(ctx);

  const calc = tryCalculate(m);
  if (calc) {
    return {
      text: `${say(['calculator fins activated~', 'crunching numbers ✧', 'easy peasy~'], 'calc')}\n$$${toTex(calc.expr)} = ${formatNumber(calc.value)}$$${/sin|cos|tan/i.test(calc.expr) ? '\n(trig uses degrees ♡)' : ''}`,
      mood: 'proud',
    };
  }

  const chat = smallTalk(ctx, low, m);
  if (chat) return chat;

  if (/^explain (a|some|any|one) (concept|topic|term)|^explain something|^teach me (something|anything)$/.test(low)) return explainConcept(ctx);

  const hintFor = low.match(/^(?:step[- ]by[- ]step )?hint(?: for| on)? (.+)$/);
  if (/^(step[- ]by[- ]step hint|hint|give me a hint|walk me through (a|one) problem)$/.test(low)) return startHint(ctx);
  if (hintFor) {
    const p = search(ctx, hintFor[1]).find((h) => h.type === 'problem');
    if (p) return startHint(ctx, p.item);
  }

  const hits = search(ctx, m);
  if (hits.length) {
    const wantsSolution = /\b(solution|solve|steps?|answer)\b/.test(low);
    const wantsFormula = /\b(formula|equation)\b/.test(low);
    let best = hits[0];
    if (wantsSolution) best = hits.find((h) => h.type === 'problem') ?? best;
    else if (wantsFormula) best = hits.find((h) => h.type === 'formula') ?? best;
    const others = hits.slice(1, 4).filter((h) => h.item !== best.item).map(itemLabel).filter(Boolean);
    const res = explain(ctx, { ...best, query: m }, wantsSolution);
    return {
      mood: 'proud',
      ...res,
      suggestions: [...(res.suggestions ?? []), ...others.slice(0, 2).map((o) => `Explain ${o}`)].slice(0, 3),
    };
  }

  // nothing matched: still be useful, never a dead end
  const ideas = inCourse(ctx, ctx.flashcards).filter((c) => !c.mastered).slice(0, 2).map((c) => `Explain ${c.front}`);
  const topic = m.replace(/[?!.~]+$/, '').slice(0, 60);
  const question = /\?$|^(what|why|how|when|where|which|who|can|could|is|are|does|do|explain|define)\b/.test(low);
  return {
    text: question
      ? `ooh, “${topic}” is a good question~ ( ˙꒳˙ ) it’s not in your saved notes though, and ${opts.offlineNote ?? 'my big AI brain is snoozing right now'}.

here’s what I *can* do: explain anything you’ve saved, quiz you, or coach you through a problem. if it matters for class, save it as a card and I’ll remember it forever ♡`
      : `hmm, I didn’t quite catch that~ (｡•́︿•̀｡) ${opts.offlineNote ?? 'my big AI brain is snoozing right now'}, so I understand saved stuff, quizzes and study chat best.
try “what’s saved?”, “explain …” or one of these ♡`,
    mood: 'curious',
    suggestions: ['What’s saved?', ...(ideas.length ? ideas : ['Explain a concept', 'Quiz me'])].slice(0, 3),
  };
}
