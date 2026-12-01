import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Clock, Eye, FileText, FileUp, Loader2, PencilLine, Plus, Search, Star } from 'lucide-react';
import MathText from './MathText';
import { voice } from '../utils/voice';

/** Read view: math, ## headings and • bullets rendered nicely. */
function NotePreview({ content }) {
  return (
    <div className="min-h-[18rem] flex-1 space-y-1 text-[15px] leading-relaxed text-haj-ink">
      {content.split('\n').map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-3" />;
        const h = line.match(/^#{1,3}\s+(.*)/);
        if (h) return <MathText key={i} as="h3" text={h[1]} className="pt-2 text-base font-black text-haj-deep" />;
        const b = line.match(/^\s*[•\-*]\s+(.*)/);
        if (b)
          return (
            <div key={i} className="flex gap-2">
              <span className="text-haj-coral-deep">•</span>
              <MathText text={b[1]} className="min-w-0" />
            </div>
          );
        return <MathText key={i} as="p" text={line} />;
      })}
    </div>
  );
}
import ConfirmDelete from './ConfirmDelete';
import { cx, formatDateTime, formatRelative } from '../utils/helpers';

/** Editor keeps a local draft and persists it after a short pause (debounced autosave). */
function NoteEditor({ note, onUpdate, onDelete, onBack }) {
  const [mode, setMode] = useState(note.content ? 'read' : 'edit');
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [status, setStatus] = useState('saved'); // 'saved' | 'saving'
  const latest = useRef({ title, content });
  const saved = useRef({ title: note.title, content: note.content });
  const deleted = useRef(false);
  latest.current = { title, content };

  useEffect(() => {
    if (title === saved.current.title && content === saved.current.content) return undefined;
    setStatus('saving');
    const t = setTimeout(async () => {
      saved.current = { title, content };
      await onUpdate(note.id, { title, content });
      setStatus('saved');
    }, 600);
    return () => clearTimeout(t);
  }, [title, content]); // eslint-disable-line react-hooks/exhaustive-deps

  // Flush any pending edit if the editor unmounts mid-debounce (e.g. switching notes).
  useEffect(
    () => () => {
      if (deleted.current) return;
      const { title: t, content: c } = latest.current;
      if (t !== saved.current.title || c !== saved.current.content) onUpdate(note.id, { title: t, content: c });
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="card flex min-h-[26rem] animate-card-in flex-col p-4 sm:p-6" data-shark-anchor data-guide="notes">
      <div className="mb-3 flex items-center gap-2">
        <button type="button" className="icon-btn md:hidden" onClick={onBack} aria-label="Back to notes">
          <ArrowLeft size={18} />
        </button>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-haj-mist px-2.5 py-1 text-[11px] font-bold text-haj-muted">
          <Clock size={12} /> Last updated {formatDateTime(note.updated_at)}
        </span>
        <span
          className={cx(
            'inline-flex items-center gap-1 text-[11px] font-bold transition',
            status === 'saving' ? 'text-haj-muted' : 'text-haj',
          )}
          aria-live="polite"
        >
          {status === 'saving' ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
          {status === 'saving' ? 'Saving…' : 'Saved'}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMode((m) => (m === 'edit' ? 'read' : 'edit'))}
            aria-label={mode === 'edit' ? 'Preview note' : 'Edit note'}
            title={mode === 'edit' ? 'Preview' : 'Edit'}
          >
            {mode === 'edit' ? <Eye size={16} /> : <PencilLine size={16} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => onUpdate(note.id, { pinned: !note.pinned })}
            aria-pressed={!!note.pinned}
            aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
          >
            <Star size={16} className={note.pinned ? 'fill-haj-coral text-haj-coral' : ''} />
          </button>
          <ConfirmDelete
            label="Delete note"
            onConfirm={() => {
              deleted.current = true;
              onDelete(note.id);
            }}
          />
        </div>
      </div>

      <input
        className="mb-3 w-full border-0 bg-transparent p-0 text-2xl font-black tracking-tight text-haj-deep placeholder:text-haj-line focus:outline-none focus:ring-0"
        placeholder="Untitled note"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        aria-label="Note title"
      />
      {mode === 'read' ? (
        <div onDoubleClick={() => setMode('edit')}>
          <NotePreview content={content} />
        </div>
      ) : (
      <textarea
        autoFocus={!note.content}
        className="min-h-[18rem] w-full flex-1 resize-none border-0 bg-transparent p-0 text-[15px] leading-relaxed text-haj-ink placeholder:text-haj-muted/60 focus:outline-none focus:ring-0"
        placeholder="Start writing~"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        aria-label="Note content"
      />
      )}
      <p className="mt-3 border-t border-haj-line pt-3 text-right text-[11px] font-bold text-haj-muted">
        {mode === 'edit' ? 'Math: $…$ inline · $$…$$ block · ' : 'double-click to edit · '}
        {words} word{words === 1 ? '' : 's'}
      </p>
    </div>
  );
}

export default function NotesTab({ topic, notes, onCreate, onUpdate, onDelete, react, onImport }) {
  const [selectedId, setSelectedId] = useState(notes[0]?.id ?? null);
  const [mobileEditing, setMobileEditing] = useState(false);
  const [query, setQuery] = useState('');

  // keep a valid selection when notes change (e.g. deletion, topic switch)
  useEffect(() => {
    if (!notes.some((n) => n.id === selectedId)) {
      setSelectedId(notes[0]?.id ?? null);
      setMobileEditing(false);
    }
  }, [notes, selectedId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => `${n.title} ${n.content}`.toLowerCase().includes(q));
  }, [notes, query]);

  const selected = notes.find((n) => n.id === selectedId);

  const addNote = async () => {
    const note = await onCreate(topic.id, { title: '', content: '' });
    setSelectedId(note.id);
    setMobileEditing(true);
    setQuery('');
    react(null, voice('newNote'));
  };

  const removeNote = (id) => {
    onDelete(id);
    react(null, voice('deleteNote'));
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[17rem_minmax(0,1fr)]">
      {/* list */}
      <div className={cx('card flex flex-col p-3', mobileEditing && 'hidden md:flex')}>
        <div className="mb-3 flex gap-2">
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-haj-muted" />
            <input
              className="input !py-2 pl-9"
              placeholder="Search notes"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search notes"
            />
          </div>
          <button type="button" className="btn-soft !px-3 !py-2" onClick={onImport} aria-label="Import file" title="Import PDF / slides">
            <FileUp size={18} />
          </button>
          <button type="button" className="btn-primary !px-3 !py-2" onClick={addNote} aria-label="New note" title="New note" data-guide="new-note">
            <Plus size={18} />
          </button>
        </div>

        <ul className="scrollbar-thin max-h-[28rem] space-y-1 overflow-y-auto">
          {filtered.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(n.id);
                  setMobileEditing(true);
                }}
                className={cx(
                  'w-full rounded-2xl px-3 py-2.5 text-left transition',
                  n.id === selectedId ? 'bg-haj-mist ring-1 ring-haj/30' : 'hover:bg-haj-ice',
                )}
              >
                <p className="flex items-center gap-1 truncate text-sm font-extrabold text-haj-ink">
                  {n.pinned && <Star size={12} className="shrink-0 fill-haj-coral text-haj-coral" />}
                  <span className="truncate">{n.title || 'Untitled note'}</span>
                </p>
                <p className="truncate text-xs text-haj-muted">{n.content.split('\n')[0] || 'No content yet'}</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-haj-muted/80">
                  {formatRelative(n.updated_at)}
                </p>
              </button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="px-3 py-8 text-center text-sm text-haj-muted">
              {notes.length ? 'No notes match that search.' : 'No notes yet for this subject.'}
            </li>
          )}
        </ul>
      </div>

      {/* editor */}
      <div className={cx(!mobileEditing && 'hidden md:block')}>
        {selected ? (
          <NoteEditor key={selected.id} note={selected} onUpdate={onUpdate} onDelete={removeNote} onBack={() => setMobileEditing(false)} />
        ) : (
          <div className="card flex min-h-[26rem] flex-col items-center justify-center gap-3 p-8 text-center" data-shark-anchor>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-haj-mist text-haj">
              <FileText size={26} />
            </span>
            <p className="font-extrabold text-haj-deep">No note selected</p>
            <p className="max-w-xs text-sm text-haj-muted">Capture lecture highlights for {topic.name}.</p>
            <button type="button" className="btn-primary mt-1" onClick={addNote}>
              <Plus size={16} /> New note
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
