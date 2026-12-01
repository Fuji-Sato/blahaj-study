// Chat with Blåhaj — service layer.
//
//   chatService.reply({ message, prompt?, history, context, state, onDelta? })
//     → Promise<{ text, state, mood, suggestions, source: 'ai' | 'local' }>
//
//   message  what the student typed (or the chip label)
//   prompt   optional richer wording sent to the AI instead (used by quick chips)
//   onDelta  called with the text-so-far while an AI reply streams in
//
// Routing:
//   1. Quizzes, hints in progress, progress, next class and calculations stay local
//      (instant, exact, works offline).
//   2. Everything else goes to the AI brain when it's available: the Vercel
//      function at /api/chat (or VITE_BLAHAJ_CHAT_ENDPOINT), which keeps the AI
//      credentials server-side and only answers signed-in users.
//   3. If the AI brain is unavailable (signed out, offline, not configured,
//      rate-limited, error), the built-in local brain answers instead.

import { localReply, isLocalIntent } from './localBrain';
import { buildAiContext } from './context';
import { supabase } from '../supabaseClient';

const ENDPOINT = import.meta.env?.VITE_BLAHAJ_CHAT_ENDPOINT || (import.meta.env?.PROD ? '/api/chat' : '');

async function accessToken() {
  try {
    const { data } = (await supabase?.auth?.getSession?.()) ?? {};
    return data?.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export function createChatService({ endpoint = ENDPOINT } = {}) {
  // 'unknown' → probe once; 'ai' → smart mode; 'local' → offline brain
  let status = endpoint ? 'unknown' : 'local';
  let reason = endpoint ? '' : 'not_configured';
  const listeners = new Set();
  const setStatus = (s, why = '') => {
    if (status === s && reason === why) return;
    status = s;
    reason = why;
    listeners.forEach((fn) => fn(status));
  };

  /** Checks whether smart mode can be used right now. */
  async function probe() {
    if (!endpoint) return 'local';
    if (!(await accessToken())) {
      setStatus('local', 'signed_out');
      return status;
    }
    try {
      const res = await fetch(endpoint, { method: 'GET' });
      const data = res.ok ? await res.json() : null;
      setStatus(data?.ai ? 'ai' : 'local', data?.ai ? '' : 'not_configured');
    } catch {
      setStatus('local', 'offline');
    }
    return status;
  }

  function offlineNote() {
    if (reason === 'signed_out') return 'I’m on my offline brain (smart mode needs you signed in), so I can only explain what you’ve saved.';
    if (reason === 'rate_limited') return 'my big brain needs a tiny breather, so for a minute I can only explain what you’ve saved.';
    if (reason === 'offline') return 'looks like we’re offline, so I can only explain what you’ve saved.';
    return 'I’m running on my offline brain right now, so I can only explain what you’ve saved.';
  }

  async function askAi({ message, prompt, history, context, onDelta }) {
    const token = await accessToken();
    if (!token) {
      setStatus('local', 'signed_out');
      return null;
    }
    const apiHistory = history.slice(-12).map((m) => ({ role: m.role, text: m.text }));
    if (prompt && apiHistory.length) apiHistory[apiHistory.length - 1] = { role: 'user', text: prompt };
    let res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: prompt || message,
          history: apiHistory,
          context: buildAiContext(context, message),
          nickname: context.nickname,
        }),
      });
    } catch {
      setStatus('local', 'offline');
      return null;
    }
    if (!res.ok || !res.body) {
      if (res.status === 429) setStatus('ai', 'rate_limited');
      else if (res.status === 503) setStatus('local', 'not_configured');
      else if (res.status === 401) setStatus('local', 'signed_out');
      // 5xx provider hiccups: stay in smart mode, answer locally this once
      return null;
    }
    setStatus('ai');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        onDelta?.(text);
      }
      text += decoder.decode();
    } catch {
      if (!text) return null; // dropped before anything arrived → fall back
    }
    return text.trim() ? text.trim() : null;
  }

  return {
    get mode() {
      return status === 'ai' ? 'ai' : status === 'unknown' ? 'checking' : 'local';
    },
    get reason() {
      return reason;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    probe,

    async reply({ message, prompt, history = [], context, state = {}, onDelta }) {
      const local = () => ({ ...localReply(message, context, state, { offlineNote: offlineNote() }), source: 'local' });
      if (!endpoint || isLocalIntent(message, state)) return local();
      if (status === 'unknown') await probe();
      if (status !== 'ai') return local();
      const text = await askAi({ message, prompt, history, context, onDelta });
      if (!text) return local();
      return { text, state: {}, mood: 'cheer', suggestions: [], source: 'ai' };
    },
  };
}

export const chatService = createChatService();
