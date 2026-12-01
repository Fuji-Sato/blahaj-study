import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ClipboardPaste,
  FileText,
  FileUp,
  Layers,
  Loader2,
  NotebookPen,
  Plus,
  Save,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react';
import { PlushBlahaj } from './BlahajMascot';
import { ACCEPTED_FILES, extractFromFile, sectionsFromText } from '../utils/extractText';
import { generateDrafts } from '../utils/draftGenerator';
import { cx } from '../utils/helpers';

const baseName = (name) => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
const uid = () => crypto.randomUUID();

/**
 * Import flow: file (PDF / PPTX / DOCX / TXT / image) or pasted text
 * → extracted text → suggested cards + notes → review/edit → save into a subject.
 */
export default function ImportStudio({ open, onClose, topics, activeTopicId, initialView = 'cards', onSave }) {
  const [step, setStep] = useState('pick'); // pick | working | review
  const [source, setSource] = useState('file'); // file | paste
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [paste, setPaste] = useState('');
  const [docName, setDocName] = useState('');
  const [scanned, setScanned] = useState(false);
  const [cards, setCards] = useState([]);
  const [notes, setNotes] = useState([]);
  const [view, setView] = useState(initialView);
  const [target, setTarget] = useState(activeTopicId ?? 'new');
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setStep('pick');
    setSource('file');
    setError('');
    setPaste('');
    setCards([]);
    setNotes([]);
    setScanned(false);
    setView(initialView);
    setTarget(activeTopicId ?? 'new');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && !saving && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, onClose]);

  const applyDrafts = (sections, title) => {
    const d = generateDrafts(sections, { docTitle: title });
    setCards(d.cards.map((c) => ({ ...c, id: uid(), on: true })));
    setNotes(d.notes.map((n) => ({ ...n, id: uid(), on: true })));
    setView(d.cards.length ? initialView : 'notes');
    if (!topics.length) setTarget('new');
    setNewName(title);
    setStep('review');
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setStep('working');
    setProgress('Opening file…');
    setDocName(file.name);
    try {
      const res = await extractFromFile(file, setProgress);
      setScanned(res.scannedLikely);
      applyDrafts(res.sections, baseName(file.name));
    } catch (e) {
      console.error(e);
      setError(
        e.message || 'Couldn’t read that file (｡•́︿•̀｡)',
      );
      setStep('pick');
    }
  };

  const fromPaste = () => {
    if (!paste.trim()) return;
    setDocName('Pasted text');
    setScanned(false);
    applyDrafts(sectionsFromText(paste), 'Pasted notes');
  };

  const chosenCards = cards.filter((c) => c.on && c.front.trim() && c.back.trim());
  const chosenNotes = notes.filter((n) => n.on && (n.title.trim() || n.content.trim()));
  const canSave = (chosenCards.length || chosenNotes.length) && (target !== 'new' || newName.trim());

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave({
        topicId: target === 'new' ? null : target,
        newTopicName: newName.trim(),
        cards: chosenCards,
        notes: chosenNotes,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const patch = (setter) => (id, p) => setter((list) => list.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const patchCard = patch(setCards);
  const patchNote = patch(setNotes);
  const allOn = useMemo(() => (view === 'cards' ? cards : notes).every((x) => x.on), [view, cards, notes]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="import-title">
      <div className="absolute inset-0 animate-fade-in bg-haj-ink/35 backdrop-blur-[2px]" onClick={() => !saving && onClose()} />
      <div className="relative flex max-h-[94vh] w-full max-w-3xl animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift sm:rounded-3xl">
        {/* header */}
        <div className="flex items-center gap-2 border-b border-haj-line px-4 py-3 sm:px-5">
          {step === 'review' && (
            <button type="button" className="icon-btn" onClick={() => setStep('pick')} aria-label="Back">
              <ArrowLeft size={18} />
            </button>
          )}
          <FileUp size={18} className="text-haj" />
          <h2 id="import-title" className="min-w-0 flex-1 truncate font-black text-haj-deep">
            {step === 'review' ? docName : 'Import notes & slides'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close" disabled={saving}>
            <X size={18} />
          </button>
        </div>

        {/* body */}
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {step === 'pick' && (
            <div className="space-y-4">
              <div className="inline-flex rounded-xl bg-haj-mist p-0.5 text-xs font-extrabold" role="tablist">
                {[
                  ['file', 'Upload file', FileUp],
                  ['paste', 'Paste text', ClipboardPaste],
                ].map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={source === id}
                    onClick={() => setSource(id)}
                    className={cx('flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition', source === id ? 'bg-white text-haj-deep shadow-soft' : 'text-haj-muted')}
                  >
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>

              {error && (
                <p className="flex items-start gap-2 rounded-2xl bg-haj-coral/15 px-3 py-2.5 text-sm font-bold text-haj-coral-deep">
                  <TriangleAlert size={16} className="mt-0.5 shrink-0" /> {error}
                </p>
              )}

              {source === 'file' ? (
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    handleFile(e.dataTransfer.files?.[0]);
                  }}
                  className={cx(
                    'flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition',
                    dragOver ? 'border-haj bg-haj-mist' : 'border-haj-line hover:border-haj/60 hover:bg-haj-ice',
                  )}
                >
                  <PlushBlahaj mood="happy" interactive={false} className="w-24" />
                  <span className="text-base font-black text-haj-deep">Drop a file here, or tap to choose</span>
                  <span className="text-xs font-bold text-haj-muted">PDF · PowerPoint (.pptx) · Word (.docx) · TXT / MD</span>
                  <input
                    ref={inputRef}
                    type="file"
                    accept={ACCEPTED_FILES}
                    className="sr-only"
                    onChange={(e) => {
                      handleFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              ) : (
                <div className="space-y-3">
                  <textarea
                    className="input min-h-[14rem] resize-y font-mono text-[13px]"
                    placeholder={'Paste lecture text here~\n\nTip: lines like “Term: definition” or “X is …” become flashcards.\n# Headings become separate notes.'}
                    value={paste}
                    onChange={(e) => setPaste(e.target.value)}
                  />
                  <button type="button" className="btn-primary w-full sm:w-auto" onClick={fromPaste} disabled={!paste.trim()}>
                    <Layers size={16} /> Make drafts
                  </button>
                </div>
              )}
              <p className="text-xs text-haj-muted">
                Files are read right here on your device. Nothing gets uploaded.
              </p>
            </div>
          )}

          {step === 'working' && (
            <div className="flex flex-col items-center gap-3 py-14 text-center" aria-live="polite">
              <PlushBlahaj mood="studying" swimming interactive={false} className="w-28" />
              <p className="flex items-center gap-2 font-black text-haj-deep">
                <Loader2 size={16} className="animate-spin" /> {progress}
              </p>
              <p className="text-xs font-bold text-haj-muted">reading reading… ( ˙꒳˙ )</p>
            </div>
          )}

          {step === 'review' && (
            <div className="space-y-4">
              {scanned && (
                <div className="rounded-2xl bg-haj-coral/10 p-3 text-sm">
                  <p className="flex items-center gap-2 font-extrabold text-haj-ink">
                    <TriangleAlert size={16} className="text-haj-coral-deep" /> Hmm, this looks like a scanned file (barely any text inside)
                  </p>
                  <p className="mt-1 text-haj-muted">
                    Copy the text from somewhere else and{' '}
                    <button
                      type="button"
                      className="font-extrabold text-haj-deep underline underline-offset-2"
                      onClick={() => {
                        setSource('paste');
                        setStep('pick');
                      }}
                    >
                      paste it instead
                    </button>
                    , or add cards by hand below~
                  </p>
                </div>
              )}

              {/* target subject */}
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div>
                  <label className="label" htmlFor="import-target">Save into</label>
                  <select id="import-target" className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
                    {topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.emoji} {t.name}
                      </option>
                    ))}
                    <option value="new">＋ New subject…</option>
                  </select>
                </div>
                {target === 'new' && (
                  <div className="animate-pop-in">
                    <label className="label" htmlFor="import-new">New subject name</label>
                    <input id="import-new" className="input" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={48} />
                  </div>
                )}
              </div>

              {/* draft type tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-haj-mist p-0.5 text-xs font-extrabold" role="tablist">
                  {[
                    ['cards', `Cards ${chosenCards.length}/${cards.length}`, Layers],
                    ['notes', `Notes ${chosenNotes.length}/${notes.length}`, NotebookPen],
                  ].map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={view === id}
                      onClick={() => setView(id)}
                      className={cx('flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition', view === id ? 'bg-white text-haj-deep shadow-soft' : 'text-haj-muted')}
                    >
                      <Icon size={14} /> {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="text-xs font-extrabold text-haj hover:text-haj-deep"
                  onClick={() => (view === 'cards' ? setCards : setNotes)((l) => l.map((x) => ({ ...x, on: !allOn })))}
                >
                  {allOn ? 'Select none' : 'Select all'}
                </button>
              </div>

              {view === 'cards' ? (
                <ul className="space-y-2">
                  {cards.length === 0 && (
                    <li className="rounded-2xl border border-dashed border-haj-line p-5 text-center text-sm text-haj-muted">
                      No term/definition pairs spotted. Lines like <b>“Term: definition”</b> work best. Add some by hand~
                    </li>
                  )}
                  {cards.map((c) => (
                    <li key={c.id} className={cx('flex gap-2 rounded-2xl border p-2.5 transition', c.on ? 'border-haj/40 bg-white' : 'border-haj-line bg-haj-ice opacity-60')}>
                      <input
                        type="checkbox"
                        className="mt-2.5 h-4 w-4 shrink-0 accent-[#5B7C99]"
                        checked={c.on}
                        onChange={(e) => patchCard(c.id, { on: e.target.checked })}
                        aria-label={`Include ${c.front || 'card'}`}
                      />
                      <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                        <input className="input !py-2 font-extrabold" value={c.front} onChange={(e) => patchCard(c.id, { front: e.target.value })} placeholder="Term" aria-label="Term" />
                        <textarea className="input min-h-[2.6rem] resize-y !py-2 text-[13px]" rows={2} value={c.back} onChange={(e) => patchCard(c.id, { back: e.target.value })} placeholder="Definition" aria-label="Definition" />
                      </div>
                      <button type="button" className="icon-btn h-8 w-8 shrink-0" onClick={() => setCards((l) => l.filter((x) => x.id !== c.id))} aria-label="Remove draft">
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                  <li>
                    <button
                      type="button"
                      className="btn-soft w-full !py-2 text-xs"
                      onClick={() => setCards((l) => [...l, { id: uid(), front: '', back: '', on: true }])}
                    >
                      <Plus size={14} /> Add a card by hand
                    </button>
                  </li>
                </ul>
              ) : (
                <ul className="space-y-2">
                  {notes.length === 0 && (
                    <li className="rounded-2xl border border-dashed border-haj-line p-5 text-center text-sm text-haj-muted">No note sections found.</li>
                  )}
                  {notes.map((n) => (
                    <li key={n.id} className={cx('flex gap-2 rounded-2xl border p-2.5 transition', n.on ? 'border-haj/40 bg-white' : 'border-haj-line bg-haj-ice opacity-60')}>
                      <input
                        type="checkbox"
                        className="mt-2.5 h-4 w-4 shrink-0 accent-[#5B7C99]"
                        checked={n.on}
                        onChange={(e) => patchNote(n.id, { on: e.target.checked })}
                        aria-label={`Include note ${n.title}`}
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <FileText size={14} className="shrink-0 text-haj-muted" />
                          <input className="input !py-1.5 font-extrabold" value={n.title} onChange={(e) => patchNote(n.id, { title: e.target.value })} aria-label="Note title" />
                        </div>
                        <textarea className="input min-h-[5.5rem] resize-y !py-2 text-[13px] leading-relaxed" value={n.content} onChange={(e) => patchNote(n.id, { content: e.target.value })} aria-label="Note content" />
                        {n.source && <p className="text-[10px] font-bold uppercase tracking-wider text-haj-muted">from {n.source}</p>}
                      </div>
                      <button type="button" className="icon-btn h-8 w-8 shrink-0" onClick={() => setNotes((l) => l.filter((x) => x.id !== n.id))} aria-label="Remove draft">
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* footer */}
        {step === 'review' && (
          <div className="flex items-center gap-3 border-t border-haj-line bg-white px-4 py-3 sm:px-5">
            <p className="hidden min-w-0 flex-1 text-xs font-bold text-haj-muted sm:block">Everything stays editable after saving~</p>
            <button type="button" className="btn-primary w-full sm:w-auto" onClick={save} disabled={!canSave || saving}>
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Save {chosenCards.length} card{chosenCards.length === 1 ? '' : 's'} + {chosenNotes.length} note{chosenNotes.length === 1 ? '' : 's'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
