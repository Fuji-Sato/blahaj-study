import { useMemo, useState } from 'react';
import { Check, CircleCheck, Lightbulb, ListChecks, Pencil, Plus, Repeat, Star, Target, X } from 'lucide-react';
import ConfirmDelete from './ConfirmDelete';
import MathText from './MathText';
import { voice } from '../utils/voice';
import { cx } from '../utils/helpers';

const STATUS = {
  new: { label: 'To do', cls: 'bg-haj-mist text-haj-deep' },
  practice: { label: 'Needs practice', cls: 'bg-haj-coral/15 text-haj-coral-deep' },
  solved: { label: 'Solved', cls: 'bg-haj text-white' },
};
const FILTERS = [
  ['all', 'All'],
  ['new', 'To do'],
  ['practice', 'Practice'],
  ['solved', 'Solved'],
];
const empty = { title: '', given: '', prompt: '', hint: '', solution: '', answer: '' };

const Lines = ({ text, numbered = false }) => {
  const lines = (text ?? '').split('\n').filter((l) => l.trim());
  if (!numbered) return <div className="space-y-1">{lines.map((l, i) => <MathText key={i} as="p" text={l} />)}</div>;
  return (
    <ol className="space-y-2">
      {lines.map((l, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-haj text-[10px] font-black text-white">{i + 1}</span>
          <MathText text={l} className="min-w-0" />
        </li>
      ))}
    </ol>
  );
};

function ProblemForm({ initial, onSave, onCancel }) {
  const [p, setP] = useState(initial ?? empty);
  const valid = p.title.trim() && p.prompt.trim();
  const field = (key, label, placeholder, rows = 3, mono = false) => (
    <div>
      <label className="label" htmlFor={`pb-${key}`}>{label}</label>
      {rows === 1 ? (
        <input id={`pb-${key}`} className="input" value={p[key]} onChange={(e) => setP({ ...p, [key]: e.target.value })} placeholder={placeholder} />
      ) : (
        <textarea id={`pb-${key}`} rows={rows} className={cx('input resize-y', mono && 'font-mono text-[13px]')} value={p[key]} onChange={(e) => setP({ ...p, [key]: e.target.value })} placeholder={placeholder} />
      )}
    </div>
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave(p);
      }}
      className="card animate-pop-in space-y-3 p-4 sm:p-5"
    >
      {field('title', 'Title', 'e.g. Max bending stress in a beam', 1)}
      <div className="grid gap-3 sm:grid-cols-2">
        {field('given', 'Given (one per line)', 'L = 6 m\n$w = 10\\ \\text{kN/m}$', 4, true)}
        {field('prompt', 'Question', 'Find the maximum bending moment.', 4)}
      </div>
      {field('hint', 'Formula hint (optional)', '$M_{\\max} = \\frac{wL^2}{8}$', 1)}
      {field('solution', 'Solution steps (one step per line)', 'Total load W = wL = 60 kN\nR = W/2 = 30 kN\n$M_{\\max} = \\frac{wL^2}{8} = 45\\ \\text{kN}\\cdot\\text{m}$', 5, true)}
      {field('answer', 'Final answer (optional)', '$M_{\\max} = 45\\ \\text{kN}\\cdot\\text{m}$', 1)}
      <p className="text-[11px] font-bold text-haj-muted">Math works everywhere: wrap LaTeX in $…$</p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-soft" onClick={onCancel}>
          <X size={16} /> Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={!valid}>
          <Check size={16} /> Save problem
        </button>
      </div>
    </form>
  );
}

function ProblemCard({ p, onUpdate, onDelete, onEdit, react }) {
  const [hint, setHint] = useState(false);
  const [sol, setSol] = useState(false);
  const status = STATUS[p.status] ?? STATUS.new;
  const setStatus = (s) => {
    onUpdate(p.id, { status: s });
    react(s === 'solved' ? 'happy' : null, voice(s === 'solved' ? 'solved' : 'practice'), 2200);
  };
  return (
    <article className={cx('card space-y-3 p-4 sm:p-5', p.pinned && 'ring-2 ring-haj-coral/40')}>
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <span className={cx('mb-1 inline-block rounded-lg px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider', status.cls)}>{status.label}</span>
          <h3 className="font-black text-haj-deep">{p.title}</h3>
        </div>
        <button type="button" className="icon-btn h-8 w-8" onClick={() => onUpdate(p.id, { pinned: !p.pinned })} aria-pressed={!!p.pinned} aria-label={p.pinned ? 'Unstar' : 'Star'}>
          <Star size={15} className={p.pinned ? 'fill-haj-coral text-haj-coral' : ''} />
        </button>
        <button type="button" className="icon-btn h-8 w-8" onClick={onEdit} aria-label="Edit problem">
          <Pencil size={15} />
        </button>
        <ConfirmDelete label="Delete problem" size={15} className="h-8 w-8" onConfirm={() => onDelete(p.id)} />
      </header>

      {p.given && (
        <div className="rounded-2xl bg-haj-ice p-3 text-sm">
          <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-haj-muted">Given</p>
          <Lines text={p.given} />
        </div>
      )}
      <MathText as="p" text={p.prompt} className="block text-[15px] font-extrabold text-haj-ink" />

      <div className="flex flex-wrap gap-2">
        {p.hint && (
          <button type="button" className={cx('btn-soft !py-1.5 text-xs', hint && '!border-haj')} onClick={() => setHint((v) => !v)} aria-expanded={hint}>
            <Lightbulb size={14} /> {hint ? 'Hide hint' : 'Hint'}
          </button>
        )}
        {(p.solution || p.answer) && (
          <button type="button" className={cx('btn-soft !py-1.5 text-xs', sol && '!border-haj')} onClick={() => setSol((v) => !v)} aria-expanded={sol}>
            <ListChecks size={14} /> {sol ? 'Hide solution' : 'Show solution'}
          </button>
        )}
      </div>
      {hint && (
        <div className="animate-pop-in rounded-2xl border border-dashed border-haj-coral/50 bg-haj-coral/5 p-3 text-sm">
          <MathText text={p.hint} />
        </div>
      )}
      {sol && (
        <div className="animate-pop-in space-y-3 rounded-2xl border border-haj-line p-3 text-sm">
          {p.solution && <Lines text={p.solution} numbered />}
          {p.answer && (
            <p className="rounded-xl bg-haj-mist px-3 py-2 font-extrabold text-haj-deep">
              Answer: <MathText text={p.answer} />
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 border-t border-haj-line pt-3">
        <button type="button" onClick={() => setStatus('practice')} className={cx('btn !py-2 text-xs', p.status === 'practice' ? 'bg-haj-coral text-white' : 'text-haj-muted ring-1 ring-haj-line hover:bg-haj-coral/10')} aria-pressed={p.status === 'practice'}>
          <Repeat size={14} /> Needs practice
        </button>
        <button type="button" onClick={() => setStatus('solved')} className={cx('btn !py-2 text-xs', p.status === 'solved' ? 'bg-haj text-white' : 'text-haj-muted ring-1 ring-haj-line hover:bg-haj-mist')} aria-pressed={p.status === 'solved'}>
          <CircleCheck size={14} /> Solved
        </button>
      </div>
    </article>
  );
}

export default function ProblemsTab({ topic, problems, onCreate, onUpdate, onDelete, react }) {
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const counts = useMemo(() => {
    const c = { all: problems.length, new: 0, practice: 0, solved: 0 };
    for (const p of problems) c[p.status ?? 'new']++;
    return c;
  }, [problems]);
  const list = problems.filter((p) => filter === 'all' || (p.status ?? 'new') === filter);
  const pct = problems.length ? Math.round((counts.solved / problems.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="flex items-center gap-1.5 font-black text-haj-deep">
            <Target size={16} /> Practice
          </span>
          <span className="font-bold text-haj-muted">
            <b className="text-haj">{counts.solved}</b> / {problems.length} solved
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-haj-mist">
          <div className="h-full rounded-full bg-haj transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl bg-haj-mist p-0.5 text-xs font-extrabold">
            {FILTERS.map(([f, label]) => (
              <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={cx('rounded-lg px-2.5 py-1.5 transition', filter === f ? 'bg-white text-haj-deep shadow-soft' : 'text-haj-muted hover:text-haj-deep')}>
                {label} <span className="opacity-60">{counts[f]}</span>
              </button>
            ))}
          </div>
          <button type="button" className="btn-primary ml-auto !py-2" onClick={() => setEditing('new')} data-guide="add-problem">
            <Plus size={16} /> Problem
          </button>
        </div>
      </div>

      {editing === 'new' && (
        <ProblemForm
          onCancel={() => setEditing(null)}
          onSave={async (p) => {
            await onCreate(topic.id, p);
            setEditing(null);
            react('happy', voice('newProblem'));
          }}
        />
      )}

      {list.length === 0 && editing !== 'new' && (
        <div className="card flex flex-col items-center gap-2 p-10 text-center" data-shark-anchor>
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-haj-mist text-haj">
            <Target size={26} />
          </span>
          <p className="font-extrabold text-haj-deep">{problems.length ? 'Nothing in this filter' : 'No practice problems yet'}</p>
          <p className="max-w-xs text-sm text-haj-muted">Add problems from homework or past exams with the givens, a hint, and the step-by-step solution.</p>
        </div>
      )}

      <div className="space-y-3" data-shark-anchor={list.length ? '' : undefined} data-guide="problems">
        {list.map((p) =>
          editing === p.id ? (
            <ProblemForm
              key={p.id}
              initial={{ ...empty, ...p }}
              onCancel={() => setEditing(null)}
              onSave={async (patch) => {
                const { title, given, prompt, hint, solution, answer } = patch;
                await onUpdate(p.id, { title, given, prompt, hint, solution, answer });
                setEditing(null);
              }}
            />
          ) : (
            <ProblemCard key={p.id} p={p} onUpdate={onUpdate} onDelete={onDelete} onEdit={() => setEditing(p.id)} react={react} />
          ),
        )}
      </div>
    </div>
  );
}
