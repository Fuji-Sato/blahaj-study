import { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { PlushBlahaj } from './BlahajMascot';
import MathText from './MathText';
import { chatService } from '../services/chat/chatService';
import { cx } from '../utils/helpers';

/** **bold** + math in one line. */
function RichLine({ text }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <p className="min-h-[0.5rem]">
      {parts.map((p, i) => (i % 2 ? <b key={i} className="font-extrabold text-haj-deep"><MathText text={p} /></b> : <MathText key={i} text={p} />))}
    </p>
  );
}

const CHIPS = ['Quiz me', 'Quiz me on formulas', 'My progress', 'Next class?', 'Help'];

export default function ChatDrawer({ open, onClose, context, nickname, mood, onPet }) {
  const [messages, setMessages] = useState(() => [
    { role: 'blahaj', text: `hii${nickname ? ` ${nickname}` : ''}~ ( ˙꒳˙ ) ask me about your notes, formulas or problems, or say **quiz me**!` },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const stateRef = useRef({});
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setTimeout(() => inputRef.current?.focus(), 250);
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing]);

  const send = async (text) => {
    const msg = text.trim();
    if (!msg || typing) return;
    setInput('');
    const history = [...messages, { role: 'user', text: msg }];
    setMessages(history);
    setTyping(true);
    const started = Date.now();
    const res = await chatService.reply({ message: msg, history, context, state: stateRef.current });
    stateRef.current = res.state ?? {};
    // a tiny "thinking" pause feels friendlier than an instant wall of text
    const wait = Math.max(0, 450 + Math.min(700, res.text.length * 4) - (Date.now() - started));
    setTimeout(() => {
      setTyping(false);
      setMessages((m) => [...m, { role: 'blahaj', text: res.text }]);
    }, wait);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="chat-title">
      <div className="absolute inset-0 animate-fade-in bg-haj-ink/30 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="relative mt-auto flex h-[88vh] w-full animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-haj-ice shadow-lift sm:mt-0 sm:h-full sm:max-w-md sm:rounded-none sm:rounded-l-3xl">
        <header className="flex items-center gap-3 border-b border-haj-line bg-white px-4 py-3">
          <PlushBlahaj mood={typing ? 'studying' : mood} onPet={onPet} className="w-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 id="chat-title" className="font-black text-haj-deep">Chat with Blåhaj</h2>
            <p className="text-[11px] font-bold text-haj-muted">{chatService.mode === 'remote' ? 'smart mode~' : 'reads your notes, cards & formulas'}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close chat">
            <X size={18} />
          </button>
        </header>

        <div ref={listRef} className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          {messages.map((m, i) => (
            <div key={i} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div
                className={cx(
                  'max-w-[88%] space-y-1 rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-soft',
                  m.role === 'user' ? 'rounded-br-md bg-haj text-white' : 'rounded-bl-md border border-haj-line bg-white text-haj-ink',
                )}
              >
                {m.role === 'user' ? <MathText as="p" text={m.text} /> : m.text.split('\n').map((l, k) => <RichLine key={k} text={l} />)}
              </div>
            </div>
          ))}
          {typing && (
            <div className="flex">
              <div className="flex gap-1 rounded-2xl rounded-bl-md border border-haj-line bg-white px-3.5 py-3 shadow-soft" aria-label="Blåhaj is typing">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-haj/60" style={{ animationDelay: `${d * 0.15}s` }} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-haj-line bg-white p-3">
          <div className="scrollbar-thin -mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {CHIPS.map((c) => (
              <button key={c} type="button" onClick={() => send(c)} className="shrink-0 rounded-full bg-haj-mist px-3 py-1.5 text-xs font-extrabold text-haj-deep transition hover:bg-haj-line">
                {c}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex gap-2"
          >
            <input
              ref={inputRef}
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about a formula, concept, or problem…"
              aria-label="Message Blåhaj"
              maxLength={400}
            />
            <button type="submit" className="btn-primary !px-3" disabled={!input.trim() || typing} aria-label="Send">
              <Send size={18} />
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
