import { useMemo, useState } from 'react';
import { Check, Copy, ListCollapse, ListTree, Pencil, Plus, Search, Sigma, Star, X } from 'lucide-react';
import ConfirmDelete from './ConfirmDelete';
import MathText, { MathBlock, renderTex } from './MathText';
import { voice } from '../utils/voice';
import { cx } from '../utils/helpers';

const empty = { title: '', latex: '', variables: '', notes: '' };

/** "symbol: meaning" lines → rows. Symbols render as math when they're valid LaTeX. */
function VariableTable({ text }) {
  const rows = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf(':');
      return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [null, l];
    });
  if (!rows.length) return null;
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[13px]">
      {rows.map(([sym, meaning], i) => (
        <div key={i} className="contents">
          <dt className="text-right font-bold text-haj-deep">{sym ? renderTex(sym) ? <MathBlock tex={sym} inline /> : sym : ''}</dt>
          <dd className="text-haj-muted">
            <MathText text={meaning} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function FormulaForm({ initial, onSave, onCancel }) {
  const [f, setF] = useState(initial ?? empty);
  const valid = f.title.trim() && f.latex.trim();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave({ ...f, title: f.title.trim(), latex: f.latex.trim() });
      }}
      className="card animate-pop-in space-y-3 p-4 sm:p-5"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="fx-title">Name</label>
          <input id="fx-title" className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Flexure Formula" autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="fx-latex">LaTeX (no $ needed)</label>
          <input id="fx-latex" className="input font-mono text-[13px]" value={f.latex} onChange={(e) => setF({ ...f, latex: e.target.value })} placeholder={String.raw`\sigma = \frac{My}{I}`} spellCheck={false} />
        </div>
      </div>
      <div className="flex min-h-[3.5rem] items-center justify-center rounded-2xl bg-haj-ice px-3 text-lg text-haj-ink" aria-live="polite">
        {f.latex.trim() ? <MathBlock tex={f.latex} /> : <span className="text-xs font-bold text-haj-muted">live preview appears here~</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="fx-vars">Variables (one per line, symbol: meaning)</label>
          <textarea id="fx-vars" className="input min-h-[6rem] font-mono text-[13px]" value={f.variables} onChange={(e) => setF({ ...f, variables: e.target.value })} placeholder={'M: bending moment\ny: distance from neutral axis\nI: moment of inertia'} spellCheck={false} />
        </div>
        <div>
          <label className="label" htmlFor="fx-notes">Notes (optional)</label>
          <textarea id="fx-notes" className="input min-h-[6rem]" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="When to use it, units, common traps…" />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-soft" onClick={onCancel}>
          <X size={16} /> Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={!valid}>
          <Check size={16} /> Save formula
        </button>
      </div>
    </form>
  );
}

export default function FormulaVault({ topic, formulas, onCreate, onUpdate, onDelete, react }) {
  const [query, setQuery] = useState('');
  const [starredOnly, setStarredOnly] = useState(false);
  const [compact, setCompact] = useState(false);
  const [editing, setEditing] = useState(null); // null | 'new' | id
  const [copied, setCopied] = useState(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return formulas.filter(
      (f) => (!starredOnly || f.pinned) && (!q || `${f.title} ${f.latex} ${f.variables} ${f.notes}`.toLowerCase().includes(q)),
    );
  }, [formulas, query, starredOnly]);

  const copy = async (f) => {
    try {
      await navigator.clipboard.writeText(f.latex);
      setCopied(f.id);
      setTimeout(() => setCopied(null), 1400);
    } catch {
      react(null, 'couldn’t copy here~ long-press the formula text instead ( ˘ᵕ˘ )', 2600);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[10rem] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-haj-muted" />
          <input className="input !py-2 pl-9" placeholder="Search formulas" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search formulas" />
        </div>
        <button type="button" className={cx('btn-soft !px-3 !py-2', starredOnly && '!border-haj-coral !bg-haj-coral/10')} onClick={() => setStarredOnly((v) => !v)} aria-pressed={starredOnly} title="Starred only">
          <Star size={16} className={starredOnly ? 'fill-haj-coral text-haj-coral' : ''} />
        </button>
        <button type="button" className="btn-soft !px-3 !py-2" onClick={() => setCompact((v) => !v)} aria-pressed={compact} title={compact ? 'Show details' : 'Quick-glance mode'}>
          {compact ? <ListTree size={16} /> : <ListCollapse size={16} />}
        </button>
        <button type="button" className="btn-primary !py-2" onClick={() => setEditing('new')} data-guide="add-formula">
          <Plus size={16} /> Formula
        </button>
      </div>

      {editing === 'new' && (
        <FormulaForm
          onCancel={() => setEditing(null)}
          onSave={async (f) => {
            await onCreate(topic.id, f);
            setEditing(null);
            react('happy', voice('newFormula'));
          }}
        />
      )}

      {list.length === 0 && editing !== 'new' && (
        <div className="card flex flex-col items-center gap-2 p-10 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-haj-mist text-haj">
            <Sigma size={26} />
          </span>
          <p className="font-extrabold text-haj-deep">{formulas.length ? 'No formulas match' : 'Your formula vault is empty'}</p>
          <p className="max-w-xs text-sm text-haj-muted">Save the equations you need for {topic.name}: LaTeX, what each variable means, and notes.</p>
          {!formulas.length && (
            <button type="button" className="btn-primary mt-1" onClick={() => setEditing('new')}>
              <Plus size={16} /> Add a formula
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2" data-shark-anchor data-guide="formulas">
        {list.map((f) =>
          editing === f.id ? (
            <div key={f.id} className="md:col-span-2">
              <FormulaForm
                initial={{ title: f.title, latex: f.latex, variables: f.variables ?? '', notes: f.notes ?? '' }}
                onCancel={() => setEditing(null)}
                onSave={async (patch) => {
                  await onUpdate(f.id, patch);
                  setEditing(null);
                }}
              />
            </div>
          ) : (
            <article key={f.id} className={cx('card flex flex-col gap-2 p-4', f.pinned && 'ring-2 ring-haj-coral/40')}>
              <header className="flex items-start gap-2">
                <h3 className="min-w-0 flex-1 text-sm font-black text-haj-deep">{f.title}</h3>
                <button
                  type="button"
                  className="icon-btn h-8 w-8"
                  onClick={() => {
                    onUpdate(f.id, { pinned: !f.pinned });
                    if (!f.pinned) react(null, voice('starred'), 1800);
                  }}
                  aria-pressed={!!f.pinned}
                  aria-label={f.pinned ? 'Unstar formula' : 'Star formula'}
                >
                  <Star size={15} className={f.pinned ? 'fill-haj-coral text-haj-coral' : ''} />
                </button>
                <button type="button" className="icon-btn h-8 w-8" onClick={() => copy(f)} aria-label="Copy LaTeX" title="Copy LaTeX">
                  {copied === f.id ? <Check size={15} className="text-haj" /> : <Copy size={15} />}
                </button>
                <button type="button" className="icon-btn h-8 w-8" onClick={() => setEditing(f.id)} aria-label="Edit formula">
                  <Pencil size={15} />
                </button>
                <ConfirmDelete label="Delete formula" size={15} className="h-8 w-8" onConfirm={() => onDelete(f.id)} />
              </header>
              <div className="rounded-2xl bg-haj-ice px-3 py-2 text-center text-[1.15rem] text-haj-ink">
                <MathBlock tex={f.latex} />
              </div>
              {!compact && f.variables && <VariableTable text={f.variables} />}
              {!compact && f.notes && <MathText as="p" text={f.notes} className="text-xs text-haj-muted" pre />}
            </article>
          ),
        )}
      </div>
    </div>
  );
}
