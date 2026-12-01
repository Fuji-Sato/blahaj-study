import { Layers, NotebookPen } from 'lucide-react';
import FlashcardsTab from './FlashcardsTab';
import NotesTab from './NotesTab';
import { cx } from '../utils/helpers';

/** Concepts & Info = concept flashcards + lecture notes for one course. */
export default function ConceptsTab({ view, onViewChange, cardsProps, notesProps }) {
  const items = [
    ['cards', 'Concept cards', Layers, cardsProps.cards.length],
    ['notes', 'Notes', NotebookPen, notesProps.notes.length],
  ];
  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-2xl bg-white p-1 shadow-soft ring-1 ring-haj-line" role="tablist" aria-label="Concepts view">
        {items.map(([id, label, Icon, n]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            onClick={() => onViewChange(id)}
            data-guide={`sub-${id}`}
            className={cx('flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition', view === id ? 'bg-haj-mist text-haj-deep' : 'text-haj-muted hover:text-haj-deep')}
          >
            <Icon size={14} /> {label} <span className="opacity-60">{n}</span>
          </button>
        ))}
      </div>
      {view === 'notes' ? <NotesTab {...notesProps} /> : <FlashcardsTab {...cardsProps} />}
    </div>
  );
}
