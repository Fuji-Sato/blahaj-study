import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, RotateCcw, X } from 'lucide-react';
import ChatMarkdown from './ChatMarkdown';
import { NerdSharkAvatar, NerdSharkHeader } from './NerdShark';
import { chatService } from '../services/chat/chatService';
import { cx } from '../utils/helpers';

// Quick chips. `prompt` is the richer wording sent to the AI brain; the offline brain
// understands the label itself.
const CHIPS = [
  { label: 'Quiz me' },
  { label: 'Quiz me on formulas' },
  {
    label: 'Explain a concept',
    prompt: 'Explain a concept from my active course that I haven’t mastered yet. Keep it simple with a quick example, then give me one tiny check question.',
  },
  {
    label: 'Step-by-step hint',
    prompt: 'Pick one of my unsolved practice problems in my active course and give me ONLY the first step as a hint. Wait for me before giving the next step.',
  },
  { label: 'My progress' },
  { label: 'Next class' },
  { label: 'What’s saved?' },
];

const THINKING_LINES = ['flipping through your notes…', 'adjusting my glasses…', 'checking the formula vault…', 'sharpening my pencil…', 'doing shark math…'];

function greeting(nickname, context) {
  const n = nickname ? ` ${nickname}` : '';
  const course = context.topics.find((t) => t.id === context.activeTopicId)?.name;
  return `hii${n}~ ( ˙꒳˙ ) nerd shark at your service, glasses on ✧\n${
    course ? `we’re in **${course}**. ` : ''
  }ask me to explain anything, check your work, or tap a chip below to start ♡`;
}

let nextId = 1;
const msg = (role, text, extra = {}) => ({ id: nextId++, role, text, ...extra });

export default function ChatDrawer({ open, onClose, context, nickname, onPet }) {
  const [messages, setMessages] = useState(() => [msg('blahaj', greeting(nickname, context), { mood: 'cheer' })]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [streamingId, setStreamingId] = useState(null);
  const [mode, setMode] = useState(chatService.mode);
  const [thinkLine, setThinkLine] = useState(0);
  const [headerMood, setHeaderMood] = useState('idle');
  const stateRef = useRef({});
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const stickRef = useRef(true);
  const moodTimer = useRef(null);

  // smart-mode status
  useEffect(() => chatService.subscribe(() => setMode(chatService.mode)), []);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    // re-check smart mode each time the chat opens (not on every parent re-render)
    chatService.probe().then(() => setMode(chatService.mode));
    const t = setTimeout(() => {
      // don't pop the keyboard up on phones; do focus on desktop
      if (window.matchMedia('(min-width: 640px)').matches) inputRef.current?.focus();
    }, 250);
    const onKey = (e) => e.key === 'Escape' && onCloseRef.current();
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // rotate the "thinking" caption
  useEffect(() => {
    if (!busy) return undefined;
    setThinkLine(Math.floor(Math.random() * THINKING_LINES.length));
    const t = setInterval(() => setThinkLine((i) => (i + 1) % THINKING_LINES.length), 1600);
    return () => clearInterval(t);
  }, [busy]);

  // auto-scroll, unless the student scrolled up to read
  const onScroll = () => {
    const el = listRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };
  useEffect(() => {
    const el = listRef.current;
    if (el && stickRef.current) el.scrollTo({ top: el.scrollHeight, behavior: streamingId ? 'auto' : 'smooth' });
  }, [messages, busy, streamingId]);

  // auto-grow the textarea
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input]);

  const flashMood = useCallback((m) => {
    clearTimeout(moodTimer.current);
    setHeaderMood(m);
    moodTimer.current = setTimeout(() => setHeaderMood('idle'), 2600);
  }, []);
  useEffect(() => () => clearTimeout(moodTimer.current), []);

  const send = async (text, prompt) => {
    const clean = text.trim();
    if (!clean || busy) return;
    setInput('');
    stickRef.current = true;
    const userMsg = msg('user', clean);
    const history = [...messages, userMsg];
    setMessages(history);
    setBusy(true);
    setHeaderMood('thinking');

    const replyId = nextId++;
    const started = Date.now();
    let streamed = false;
    const res = await chatService.reply({
      message: clean,
      prompt,
      history,
      context,
      state: stateRef.current,
      onDelta: (sofar) => {
        if (!streamed) {
          streamed = true;
          setStreamingId(replyId);
          setMessages((m) => [...m, { id: replyId, role: 'blahaj', text: sofar, mood: 'thinking' }]);
        } else {
          setMessages((m) => m.map((x) => (x.id === replyId ? { ...x, text: sofar } : x)));
        }
      },
    });
    stateRef.current = res.state ?? {};
    const final = { id: replyId, role: 'blahaj', text: res.text, mood: res.mood ?? 'idle', suggestions: res.suggestions ?? [], source: res.source };

    const finish = () => {
      setMessages((m) => (m.some((x) => x.id === replyId) ? m.map((x) => (x.id === replyId ? final : x)) : [...m, final]));
      setStreamingId(null);
      setBusy(false);
      flashMood(res.mood === 'comfort' ? 'idle' : res.mood ?? 'cheer');
    };
    if (streamed) finish();
    else {
      // a tiny "thinking" pause feels friendlier than an instant wall of text
      const wait = Math.max(0, 420 + Math.min(600, res.text.length * 3) - (Date.now() - started));
      setTimeout(finish, wait);
    }
  };

  const reset = () => {
    if (busy) return;
    stateRef.current = {};
    setMessages([msg('blahaj', greeting(nickname, context), { mood: 'cheer' })]);
    flashMood('cheer');
  };

  const lastBlahajId = useMemo(() => [...messages].reverse().find((m) => m.role === 'blahaj')?.id, [messages]);

  if (!open) return null;

  const statusText = busy
    ? THINKING_LINES[thinkLine]
    : mode === 'ai'
      ? 'smart mode ✧ knows your notes + way more'
      : mode === 'checking'
        ? 'waking up my big brain…'
        : chatService.reason === 'signed_out'
          ? 'offline brain · sign in for smart mode'
          : 'offline brain · reads your notes, cards & formulas';

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="chat-title">
      <div className="absolute inset-0 animate-fade-in bg-haj-ink/30 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="relative mt-auto flex h-[92dvh] w-full animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-haj-ice shadow-lift sm:mt-0 sm:h-full sm:max-w-md sm:rounded-none sm:rounded-l-3xl">
        {/* header */}
        <header className="flex items-center gap-3 border-b border-haj-line bg-white px-3 py-2.5 sm:px-4">
          <NerdSharkHeader state={busy ? 'thinking' : headerMood} onPet={onPet} className="w-16 sm:w-[4.5rem]" />
          <div className="min-w-0 flex-1">
            <h2 id="chat-title" className="flex items-center gap-1.5 whitespace-nowrap font-black text-haj-deep">
              Chat with Blåhaj
              <span className={cx('shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide', mode === 'ai' ? 'bg-haj-coral/25 text-haj-coral-deep' : 'bg-haj-mist text-haj-muted')}>
                {mode === 'ai' ? 'smart' : 'nerd'}
              </span>
            </h2>
            <p className="truncate text-[11px] font-bold text-haj-muted" aria-live="polite">
              {statusText}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={reset} aria-label="Start a new chat" title="New chat" disabled={busy}>
            <RotateCcw size={16} />
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close chat">
            <X size={18} />
          </button>
        </header>

        {/* messages */}
        <div ref={listRef} onScroll={onScroll} className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-4" aria-live="polite">
          {messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="msg-in flex justify-end">
                <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-haj px-3.5 py-2.5 text-sm font-semibold leading-relaxed text-white shadow-soft">
                  {m.text}
                </div>
              </div>
            ) : (
              <div key={m.id} className="msg-in flex items-end gap-2">
                <NerdSharkAvatar
                  size={34}
                  state={m.id === streamingId ? 'thinking' : m.id === lastBlahajId && !busy ? (headerMood === 'idle' ? 'idle' : m.mood) : 'idle'}
                  className="mb-0.5"
                />
                <div className="min-w-0 max-w-[calc(100%-2.75rem)]">
                  <div className="rounded-2xl rounded-bl-md border border-haj-line bg-white px-3.5 py-2.5 text-sm leading-relaxed text-haj-ink shadow-soft">
                    <ChatMarkdown text={m.text} streaming={m.id === streamingId} />
                  </div>
                  {m.id === lastBlahajId && !busy && m.suggestions?.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {m.suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => send(s)}
                          className="max-w-full truncate rounded-full border border-haj-line bg-white px-2.5 py-1 text-[11px] font-extrabold text-haj-deep transition hover:border-haj hover:bg-haj-mist"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}
          {busy && !streamingId && (
            <div className="msg-in flex items-end gap-2">
              <NerdSharkAvatar size={34} state="thinking" className="mb-0.5" />
              <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-haj-line bg-white px-3.5 py-3 shadow-soft" aria-label="Blåhaj is thinking">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="nerd-dot h-2 w-2 rounded-full bg-haj/70" style={{ animationDelay: `${d * 0.15}s` }} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* composer */}
        <div className="border-t border-haj-line bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
          <div className="scrollbar-thin -mx-3 mb-2.5 flex snap-x gap-2 overflow-x-auto px-3 pb-0.5" role="toolbar" aria-label="Quick actions">
            {CHIPS.map((c) => (
              <button
                key={c.label}
                type="button"
                disabled={busy}
                onClick={() => send(c.label, mode === 'ai' ? c.prompt : undefined)}
                className="shrink-0 snap-start whitespace-nowrap rounded-full bg-haj-mist px-3 py-1.5 text-xs font-extrabold text-haj-deep transition hover:bg-haj-line disabled:opacity-50"
              >
                {c.label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2 rounded-2xl border border-haj-line bg-haj-ice p-1.5 pl-3 transition focus-within:border-haj focus-within:bg-white"
          >
            <textarea
              ref={inputRef}
              rows={1}
              className="max-h-[120px] min-h-[2.25rem] min-w-0 flex-1 resize-none bg-transparent py-2 text-[16px] font-semibold leading-snug text-haj-ink outline-none placeholder:text-haj-muted/70 sm:text-sm"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder="Ask Blåhaj anything~"
              aria-label="Message Blåhaj"
              maxLength={1200}
              enterKeyHint="send"
            />
            <button
              type="submit"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-haj text-white shadow-soft transition hover:bg-haj-deep disabled:opacity-40"
              disabled={!input.trim() || busy}
              aria-label="Send"
            >
              <ArrowUp size={18} strokeWidth={2.75} />
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
