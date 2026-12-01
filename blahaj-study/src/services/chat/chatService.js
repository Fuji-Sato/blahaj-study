// Chat with Blåhaj — service adapter.
//
//   reply({ message, history, context, state }) → Promise<{ text, state }>
//
// If VITE_BLAHAJ_CHAT_ENDPOINT is set, messages go to that endpoint (e.g. a Supabase
// Edge Function that holds the LLM API key server-side; never put keys in the client).
// Request body: { persona, message, history: [{ role, text }], context }
// Expected response: { text }
// Any network or endpoint error falls back to the built-in local brain.

import { localReply } from './localBrain';

export const PERSONA = `You are Blåhaj, a cute plush shark study buddy. Speak in short, warm, playful lines with cozy emoticons like ( ˙꒳˙ ), rawr~, nom nom, ♡. Never sound robotic. Use the student's nickname. Use LaTeX in $...$ or $$...$$ for math. Prefer the student's own saved notes, flashcards, formulas and problems (given in context) and say so when you use them. Keep answers under 120 words unless asked for steps.`;

/** Compact snapshot of the student's material for an LLM prompt. */
export function summarizeContext(ctx) {
  const course = ctx.topics.find((t) => t.id === ctx.activeTopicId);
  const inCourse = (l) => l.filter((x) => x.topic_id === ctx.activeTopicId);
  return {
    nickname: ctx.nickname,
    program: ctx.program,
    activeCourse: course?.name,
    courses: ctx.topics.map((t) => t.name),
    flashcards: inCourse(ctx.flashcards).slice(0, 60).map((c) => ({ term: c.front, definition: c.back, mastered: c.mastered })),
    formulas: inCourse(ctx.formulas).slice(0, 40).map((f) => ({ title: f.title, latex: f.latex, variables: f.variables })),
    problems: inCourse(ctx.problems).slice(0, 15).map((p) => ({ title: p.title, prompt: p.prompt, status: p.status })),
    notes: inCourse(ctx.notes).slice(0, 10).map((n) => ({ title: n.title, excerpt: n.content.slice(0, 600) })),
  };
}

export function createChatService({ endpoint = import.meta.env?.VITE_BLAHAJ_CHAT_ENDPOINT } = {}) {
  return {
    mode: endpoint ? 'remote' : 'local',
    async reply({ message, history = [], context, state = {} }) {
      // quizzes and schedule look-ups stay local even with a remote brain (instant + offline)
      const local = localReply(message, context, state);
      if (!endpoint || state.quiz || local.state?.quiz) return local;
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ persona: PERSONA, message, history: history.slice(-12), context: summarizeContext(context) }),
        });
        if (!res.ok) throw new Error(`chat endpoint ${res.status}`);
        const data = await res.json();
        return { text: data.text || local.text, state: {} };
      } catch {
        return local;
      }
    },
  };
}

export const chatService = createChatService();
