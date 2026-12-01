// Builds the compact study snapshot that goes to the AI brain with each message:
// the active course's material, anything elsewhere that matches the question,
// today's schedule and overall progress. Kept small (≈10 KB) so replies stay fast and cheap.

import { search } from './localBrain';
import { formatTime, DAYS_LONG } from '../../hooks/useSchedule';

const clip = (s = '', n = 300) => (s.length > n ? `${s.slice(0, n)}…` : s);

const card = (c) => ({ term: clip(c.front, 120), definition: clip(c.back, 300), mastered: !!c.mastered });
const formula = (f) => ({ title: f.title, latex: clip(f.latex, 300), variables: clip(f.variables, 300), notes: clip(f.notes, 200) || undefined });
const problem = (p) => ({
  title: p.title,
  given: clip(p.given, 300) || undefined,
  prompt: clip(p.prompt, 500),
  hint: clip(p.hint, 200) || undefined,
  solution_steps: p.solution ? clip(p.solution, 900) : undefined,
  answer: clip(p.answer, 200) || undefined,
  status: p.status,
});
const note = (n, len = 700) => ({ title: n.title || 'Untitled', excerpt: clip(n.content, len) });

function scheduleSummary(s) {
  if (!s || !s.classes?.length) return { saved: false };
  const fmt = (c) => `${c.subject} ${formatTime(c.start)}–${formatTime(c.end)}${c.room ? ` (${c.room})` : ''}`;
  const byDay = {};
  for (const c of s.classes) (byDay[DAYS_LONG[c.day]] ??= []).push(fmt(c));
  return {
    saved: true,
    today: s.today.map(fmt),
    in_class_now: s.active ? `${s.active.subject}, ${s.activeLeft} min left` : undefined,
    next_class: s.next ? `${s.next.subject} in ${s.nextIn} min` : undefined,
    week: byDay,
  };
}

function build(ctx, message, limits) {
  const active = ctx.topics.find((t) => t.id === ctx.activeTopicId);
  const mine = (list) => list.filter((x) => x.topic_id === ctx.activeTopicId);
  const cards = mine(ctx.flashcards);
  // unmastered first: those are what the student needs help with
  const orderedCards = [...cards.filter((c) => !c.mastered), ...cards.filter((c) => c.mastered)];

  // items from any course that match the question (deduped against the active course)
  const activeIds = new Set([...cards, ...mine(ctx.formulas), ...mine(ctx.problems), ...mine(ctx.notes)].map((x) => x.id));
  const related = search(ctx, message)
    .filter((h) => !activeIds.has(h.item.id))
    .slice(0, 6)
    .map((h) => ({
      type: h.type,
      course: ctx.topics.find((t) => t.id === h.item.topic_id)?.name,
      ...(h.type === 'card' ? card(h.item) : h.type === 'formula' ? formula(h.item) : h.type === 'problem' ? problem(h.item) : note(h.item, 500)),
    }));

  const mastered = ctx.flashcards.filter((c) => c.mastered).length;
  return {
    program: ctx.program,
    active_course: active?.name ?? null,
    all_courses: ctx.topics.map((t) => t.name),
    active_course_material: {
      flashcards: orderedCards.slice(0, limits.cards).map(card),
      formulas: mine(ctx.formulas).slice(0, limits.formulas).map(formula),
      problems: mine(ctx.problems).slice(0, limits.problems).map(problem),
      notes: mine(ctx.notes).slice(0, limits.notes).map((n) => note(n)),
    },
    related_from_other_courses: related.length ? related : undefined,
    progress: {
      cards_mastered: `${mastered}/${ctx.flashcards.length}`,
      problems_solved: `${ctx.problems.filter((p) => p.status === 'solved').length}/${ctx.problems.length}`,
      formulas_saved: ctx.formulas.length,
      snacks: ctx.snacks ?? 0,
    },
    schedule: scheduleSummary(ctx.schedule),
  };
}

const BUDGET = 12000; // characters of JSON; the server caps at 14000

export function buildAiContext(ctx, message = '') {
  let limits = { cards: 40, formulas: 25, problems: 8, notes: 5 };
  for (let i = 0; i < 6; i++) {
    const out = build(ctx, message, limits);
    if (JSON.stringify(out).length <= BUDGET) return out;
    limits = {
      cards: Math.floor(limits.cards * 0.65),
      formulas: Math.floor(limits.formulas * 0.65),
      problems: Math.max(1, limits.problems - 2),
      notes: Math.max(1, limits.notes - 1),
    };
  }
  return build(ctx, message, { cards: 5, formulas: 5, problems: 1, notes: 1 });
}
