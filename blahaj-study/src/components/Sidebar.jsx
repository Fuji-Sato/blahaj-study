import { useState } from 'react';
import { Check, HardDrive, Layers, Pencil, Plus, Sigma, Target, X } from 'lucide-react';
import ConfirmDelete from './ConfirmDelete';
import { BlahajSvg } from './BlahajMascot';
import { cx } from '../utils/helpers';

const EMOJIS = ['📘', '🏗️', '🧱', '⛰️', '🌊', '⚙️', '🔌', '💻', '🧮', '📐', '🧪', '🩺', '🌏', '💡'];

export function Brand({ compact = false }) {
  return (
    <div className={cx('flex min-w-0 items-center gap-2.5', compact && 'shrink-0')}>
      <div className="flex h-10 w-12 items-center justify-center rounded-2xl bg-haj-mist">
        <BlahajSvg className="h-8 w-10" />
      </div>
      <div className="leading-tight">
        <p className="text-lg font-black tracking-tight text-haj-deep">Blåhaj Study</p>
        {!compact && <p className="text-[11px] font-bold uppercase tracking-widest text-haj-muted">swim · learn · snack</p>}
      </div>
    </div>
  );
}

function TopicManager({ topics, activeTopicId, countsByTopic, onSelect, onCreate, onDelete, onRename, subjectPlaceholder, courseSuggestions = [] }) {
  const [editing, setEditing] = useState(null); // { id, name, emoji }
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [adding, setAdding] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), emoji);
    setName('');
    setEmoji(EMOJIS[0]);
    setAdding(false);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-haj-muted">Courses</h2>
        <button
          type="button"
          className="icon-btn h-8 w-8"
          onClick={() => setAdding((v) => !v)}
          aria-label={adding ? 'Cancel new course' : 'Add course'}
          title={adding ? 'Cancel' : 'New course'}
        >
          {adding ? <X size={16} /> : <Plus size={18} />}
        </button>
      </div>

      {adding && (
        <form onSubmit={submit} className="mb-3 animate-pop-in space-y-2 rounded-2xl border border-haj-line bg-haj-ice p-3">
          <input
            autoFocus
            className="input"
            placeholder={subjectPlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={48}
            aria-label="Course name"
          />
          {courseSuggestions.filter((c) => !topics.some((t) => t.name.toLowerCase() === c.toLowerCase())).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {courseSuggestions
                .filter((c) => !topics.some((t) => t.name.toLowerCase() === c.toLowerCase()))
                .slice(0, 6)
                .map((c) => (
                  <button key={c} type="button" onClick={() => setName(c)} className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-haj-deep ring-1 ring-haj-line hover:ring-haj">
                    {c}
                  </button>
                ))}
            </div>
          )}
          <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Subject icon">
            {EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                role="radio"
                aria-checked={emoji === em}
                onClick={() => setEmoji(em)}
                className={cx(
                  'flex h-8 w-8 items-center justify-center rounded-lg text-base transition',
                  emoji === em ? 'bg-white shadow-soft ring-2 ring-haj-coral' : 'hover:bg-white',
                )}
              >
                {em}
              </button>
            ))}
          </div>
          <button type="submit" className="btn-primary w-full" disabled={!name.trim()}>
            <Plus size={16} /> Create course
          </button>
        </form>
      )}

      <ul className="scrollbar-thin -mx-1 min-h-0 flex-1 space-y-1 overflow-y-auto px-1 pb-2">
        {topics.length === 0 && (
          <li className="rounded-2xl border border-dashed border-haj-line p-4 text-center text-sm text-haj-muted">
            No courses yet. Tap <b>+</b> to make one!
          </li>
        )}
        {topics.map((t) => {
          const active = t.id === activeTopicId;
          const c = countsByTopic[t.id] ?? { notes: 0, cards: 0, mastered: 0 };
          const pct = c.cards ? Math.round((c.mastered / c.cards) * 100) : 0;
          if (editing?.id === t.id)
            return (
              <li key={t.id}>
                <form
                  className="flex animate-pop-in items-center gap-1.5 rounded-2xl bg-haj-ice p-2 ring-2 ring-haj"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editing.name.trim()) onRename(t.id, { name: editing.name.trim(), emoji: editing.emoji });
                    setEditing(null);
                  }}
                >
                  <select
                    className="h-9 w-12 shrink-0 rounded-xl border border-haj-line bg-white text-center text-base"
                    value={editing.emoji}
                    onChange={(e) => setEditing({ ...editing, emoji: e.target.value })}
                    aria-label="Course icon"
                  >
                    {[...new Set([editing.emoji, ...EMOJIS])].map((em) => (
                      <option key={em}>{em}</option>
                    ))}
                  </select>
                  <input autoFocus className="input !py-1.5" value={editing.name} maxLength={48} onChange={(e) => setEditing({ ...editing, name: e.target.value })} aria-label="Course name" />
                  <button type="submit" className="icon-btn h-8 w-8 shrink-0" aria-label="Save course name">
                    <Check size={16} />
                  </button>
                  <button type="button" className="icon-btn h-8 w-8 shrink-0" onClick={() => setEditing(null)} aria-label="Cancel">
                    <X size={16} />
                  </button>
                </form>
              </li>
            );
          return (
            <li key={t.id}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelect(t.id)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(t.id)}
                className={cx(
                  'group relative flex cursor-pointer items-center gap-3 rounded-2xl py-2.5 pl-3 pr-20 transition',
                  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-haj-coral/40',
                  active ? 'bg-haj text-white shadow-soft' : 'hover:bg-haj-mist',
                )}
              >
                <span
                  className={cx(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg',
                    active ? 'bg-white/15' : 'bg-haj-mist',
                  )}
                >
                  {t.emoji ?? '📘'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold">{t.name}</p>
                  <p className={cx('flex items-center gap-2 text-[11px] font-bold', active ? 'text-white/75' : 'text-haj-muted')}>
                    <span className="inline-flex items-center gap-0.5" title="Concept cards">
                      <Layers size={11} /> {c.cards}
                    </span>
                    <span className="inline-flex items-center gap-0.5" title="Formulas">
                      <Sigma size={11} /> {c.formulas}
                    </span>
                    <span className="inline-flex items-center gap-0.5" title="Problems solved">
                      <Target size={11} /> {c.solved}/{c.problems}
                    </span>
                    {c.cards > 0 && <span>{pct}%</span>}
                  </p>
                  <div className={cx('mt-1 h-1 overflow-hidden rounded-full', active ? 'bg-white/20' : 'bg-haj-mist')}>
                    <div className="h-full rounded-full bg-haj-coral transition-[width] duration-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center transition lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
                  <button
                    type="button"
                    className={cx('icon-btn h-8 w-8', active && '!text-white/80 hover:!bg-white/15 hover:!text-white')}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditing({ id: t.id, name: t.name, emoji: t.emoji ?? '📘' });
                    }}
                    aria-label={`Rename ${t.name}`}
                  >
                    <Pencil size={14} />
                  </button>
                  <ConfirmDelete
                    label={`Delete ${t.name}`}
                    onConfirm={() => onDelete(t.id)}
                    className={active ? '!text-white/80 hover:!bg-white/15 hover:!text-white' : ''}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SidebarBody(props) {
  return (
    <div className="flex h-full flex-col gap-5 p-5">
      <div className="space-y-3">
        <Brand />
        {props.userSlot}
        {props.scheduleSlot}
      </div>
      <TopicManager {...props} />
      <div className="rounded-xl bg-haj-ice px-3 py-2">{props.footerSlot}</div>
    </div>
  );
}

/** Fixed sidebar on desktop, slide-in drawer on mobile. */
export default function Sidebar({ open, onClose, ...props }) {
  const select = (id) => {
    props.onSelect(id);
    onClose();
  };
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-haj-line bg-white lg:block">
        <SidebarBody {...props} />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Subjects">
          <div className="absolute inset-0 animate-fade-in bg-haj-ink/30 backdrop-blur-[2px]" onClick={onClose} />
          <aside className="absolute inset-y-0 left-0 w-[85%] max-w-xs animate-slide-in bg-white shadow-lift">
            <button type="button" className="icon-btn absolute right-3 top-4" onClick={onClose} aria-label="Close menu">
              <X size={18} />
            </button>
            <SidebarBody {...props} onSelect={select} />
          </aside>
        </div>
      )}
    </>
  );
}
