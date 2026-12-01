import { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarDays,
  Check,
  ClipboardPaste,
  Clock,
  ImagePlus,
  MapPin,
  Maximize2,
  Pencil,
  Plus,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import ConfirmDelete from './ConfirmDelete';
import { DAYS, DAYS_LONG, formatTime } from '../hooks/useSchedule';
import { parseScheduleText } from '../utils/scheduleParser';
import { voice } from '../utils/voice';
import { notificationsSupported } from '../utils/notify';
import { cx } from '../utils/helpers';

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon → Sun

/** Downscale a picture so it fits comfortably in storage. */
function downscale(file, max = 1400, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Couldn’t open that picture'));
    img.src = url;
  });
}

function DayChips({ value, onChange, single = false }) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Days">
      {WEEK_ORDER.map((d) => {
        const on = value.includes(d);
        return (
          <button
            key={d}
            type="button"
            aria-pressed={on}
            aria-label={DAYS_LONG[d]}
            onClick={() => onChange(single ? [d] : on ? value.filter((x) => x !== d) : [...value, d])}
            className={cx(
              'h-8 min-w-[2.4rem] rounded-lg px-1.5 text-[11px] font-extrabold transition',
              on ? 'bg-haj text-white shadow-soft' : 'bg-haj-ice text-haj-muted ring-1 ring-haj-line hover:text-haj-deep',
            )}
          >
            {DAYS[d]}
          </button>
        );
      })}
    </div>
  );
}

const emptyForm = () => ({ subject: '', days: [1], start: '08:00', end: '09:30', room: '' });

function ClassForm({ initial, submitLabel, onSubmit, onCancel, single = false, example = 'Course code and name' }) {
  const [f, setF] = useState(initial ?? emptyForm());
  const valid = f.subject.trim() && f.days.length && f.end > f.start;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onSubmit(f);
        if (!initial) setF({ ...emptyForm(), days: f.days });
      }}
      className="space-y-2.5"
    >
      <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <input className="input" placeholder={`Subject, e.g. ${example}`} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} aria-label="Subject" maxLength={60} />
        <input className="input" placeholder="Room (optional)" value={f.room} onChange={(e) => setF({ ...f, room: e.target.value })} aria-label="Room" maxLength={30} />
      </div>
      <DayChips value={f.days} onChange={(days) => setF({ ...f, days })} single={single} />
      <div className="flex flex-wrap items-center gap-2">
        <input type="time" className="input !w-auto" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} aria-label="Start time" />
        <span className="text-sm font-bold text-haj-muted">to</span>
        <input type="time" className="input !w-auto" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} aria-label="End time" />
        <div className="ml-auto flex gap-2">
          {onCancel && (
            <button type="button" className="btn-soft !py-2" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button type="submit" className="btn-primary !py-2" disabled={!valid}>
            {initial ? <Check size={16} /> : <Plus size={16} />} {submitLabel}
          </button>
        </div>
      </div>
      {f.end <= f.start && <p className="text-xs font-bold text-haj-coral-deep">End time should be after the start~</p>}
    </form>
  );
}

export default function ScheduleModal({ open, onClose, schedule, react, classExample, notify, onNotifyChange }) {
  const { classes, image, addClasses, updateClass, deleteClass, setImage } = schedule;
  const [pasteOpen, setPasteOpen] = useState(false);
  const [paste, setPaste] = useState('');
  const [drafts, setDrafts] = useState([]);
  const [scale, setScale] = useState(1);
  const [editing, setEditing] = useState(null);
  const [zoom, setZoom] = useState(false);
  const [imgError, setImgError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && (zoom ? setZoom(false) : onClose());
    setScale(1);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, zoom, onClose]);

  if (!open) return null;

  // Pasted text from a student portal / registration form → drafts (parsed on-device)
  const parsePaste = () => {
    const found = parseScheduleText(paste);
    setDrafts(found.map((d) => ({ ...d, id: crypto.randomUUID(), on: true })));
    react(null, found.length ? `found ${found.length} class${found.length === 1 ? '' : 'es'}~ check them for me ( ˙꒳˙ )` : 'hmm, no class times in there~ add them by hand? ♡', 3000);
  };

  const onUpload = async (file) => {
    if (!file) return;
    setImgError('');
    try {
      const dataUrl = await downscale(file);
      await setImage(dataUrl);
      react(null, 'got your schedule picture~ now add the classes so I can remind you ♡', 3200);
    } catch (e) {
      setImgError(e.message || 'Couldn’t save that picture');
    }
  };

  const saveDrafts = async () => {
    const rows = drafts
      .filter((d) => d.on && d.subject.trim() && d.end > d.start)
      .flatMap((d) => d.days.map((day) => ({ subject: d.subject, day, start: d.start, end: d.end, room: d.room })));
    if (!rows.length) return;
    await addClasses(rows);
    setDrafts([]);
    setPaste('');
    setPasteOpen(false);
    react('happy', voice('scheduleSaved', { n: rows.length, s: rows.length === 1 ? '' : 's' }), 3500);
  };

  const byDay = WEEK_ORDER.map((d) => ({ day: d, list: classes.filter((c) => c.day === d) })).filter((g) => g.list.length);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="schedule-title">
      <div className="absolute inset-0 animate-fade-in bg-haj-ink/35 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative flex max-h-[94vh] w-full max-w-2xl animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift sm:rounded-3xl">
        <div className="flex items-center gap-2 border-b border-haj-line px-4 py-3 sm:px-5">
          <CalendarDays size={18} className="text-haj" />
          <h2 id="schedule-title" className="flex-1 font-black text-haj-deep">Class schedule</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* reference picture */}
          <section className="overflow-hidden rounded-3xl border border-haj-line">
            {image ? (
              <div>
                <button type="button" onClick={() => setZoom(true)} className="group relative block w-full bg-haj-ice" aria-label="Open schedule picture">
                  <img src={image} alt="Your class schedule" className="max-h-56 w-full object-contain" />
                  <span className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-[11px] font-extrabold text-haj-deep shadow-soft">
                    <Maximize2 size={12} /> Zoom
                  </span>
                </button>
                <div className="flex items-center gap-2 border-t border-haj-line px-3 py-2">
                  <p className="flex-1 text-xs font-bold text-haj-muted">Reference picture: copy your classes below~</p>
                  <label className="btn-soft cursor-pointer !px-2.5 !py-1.5 text-xs">
                    <ImagePlus size={14} /> Replace
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => onUpload(e.target.files?.[0])} />
                  </label>
                  <ConfirmDelete label="Remove picture" onConfirm={() => setImage(null)} />
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center gap-2 px-4 py-7 text-center transition hover:bg-haj-ice">
                <ImagePlus size={26} className="text-haj" />
                <span className="font-black text-haj-deep">Add your schedule picture</span>
                <span className="text-xs font-bold text-haj-muted">A screenshot from your portal works great. It stays here as a zoomable reference~</span>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => onUpload(e.target.files?.[0])} />
              </label>
            )}
            {imgError && <p className="px-3 pb-3 text-xs font-bold text-haj-coral-deep">{imgError}</p>}
          </section>

          {/* reminders */}
          {notificationsSupported() && (
            <button
              type="button"
              onClick={() => onNotifyChange(!notify)}
              className={cx('flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition', notify ? 'border-haj bg-haj-mist' : 'border-haj-line hover:bg-haj-ice')}
              aria-pressed={notify}
            >
              {notify ? <Bell size={18} className="text-haj" /> : <BellOff size={18} className="text-haj-muted" />}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold text-haj-ink">Browser notifications {notify ? 'on' : 'off'}</span>
                <span className="block text-xs text-haj-muted">Pop-up alerts before class while the app is open. Blåhaj’s in-app reminders always work~</span>
              </span>
            </button>
          )}

          {/* paste text */}
          <section className="rounded-3xl border border-haj-line p-4">
            <button type="button" className="flex w-full items-center gap-2 text-left text-sm font-black text-haj-deep" onClick={() => setPasteOpen((v) => !v)} aria-expanded={pasteOpen}>
              <ClipboardPaste size={16} /> Paste schedule text <span className="text-xs font-bold text-haj-muted">(from your portal)</span>
            </button>
            {pasteOpen && (
              <div className="mt-3 animate-pop-in space-y-2">
                <textarea
                  className="input min-h-[7rem] font-mono text-[13px]"
                  value={paste}
                  onChange={(e) => setPaste(e.target.value)}
                  placeholder={`${classExample}   MWF   7:30-9:00 AM   Rm 402\nTTh   1:00 PM - 2:30 PM   …`}
                />
                <button type="button" className="btn-primary !py-2" onClick={parsePaste} disabled={!paste.trim()}>
                  <Check size={16} /> Find classes
                </button>
              </div>
            )}
            {drafts.length > 0 && (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-haj-muted">Found {drafts.length}. Check them, then save</p>
                {drafts.map((d) => (
                  <div key={d.id} className={cx('space-y-2 rounded-2xl border p-3', d.on ? 'border-haj/40' : 'border-haj-line opacity-60', d.needsReview && d.on && 'border-haj-coral/60 bg-haj-coral/5')}>
                    <div className="flex items-center gap-2">
                      <input type="checkbox" className="h-4 w-4 accent-[#5B7C99]" checked={d.on} onChange={(e) => setDrafts((l) => l.map((x) => (x.id === d.id ? { ...x, on: e.target.checked } : x)))} aria-label="Include class" />
                      <input className="input !py-1.5 font-extrabold" value={d.subject} onChange={(e) => setDrafts((l) => l.map((x) => (x.id === d.id ? { ...x, subject: e.target.value } : x)))} aria-label="Subject" />
                    </div>
                    <DayChips value={d.days} onChange={(days) => setDrafts((l) => l.map((x) => (x.id === d.id ? { ...x, days } : x)))} />
                    <div className="flex items-center gap-2">
                      <input type="time" className="input !w-auto !py-1.5" value={d.start} onChange={(e) => setDrafts((l) => l.map((x) => (x.id === d.id ? { ...x, start: e.target.value } : x)))} aria-label="Start" />
                      <span className="text-xs font-bold text-haj-muted">to</span>
                      <input type="time" className="input !w-auto !py-1.5" value={d.end} onChange={(e) => setDrafts((l) => l.map((x) => (x.id === d.id ? { ...x, end: e.target.value } : x)))} aria-label="End" />
                      {d.needsReview && <span className="text-[11px] font-extrabold text-haj-coral-deep">check me~</span>}
                    </div>
                  </div>
                ))}
                {drafts.some((d) => d.on) && (
                  <button type="button" className="btn-primary w-full" onClick={saveDrafts}>
                    <Check size={16} /> Save {drafts.filter((d) => d.on).length} class{drafts.filter((d) => d.on).length === 1 ? '' : 'es'}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* manual add */}
          <section className="rounded-3xl bg-haj-ice p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-haj-deep">
              <Plus size={16} /> Add a class
            </h3>
            <p className="-mt-2 mb-3 text-xs font-bold text-haj-muted">Tap several days at once (e.g. Tue + Thu) to add them all together.</p>
            <ClassForm
              submitLabel="Add"
              example={classExample}
              onSubmit={async (f) => {
                await addClasses(f.days.map((day) => ({ subject: f.subject, day, start: f.start, end: f.end, room: f.room })));
                react('happy', voice('scheduleSaved', { n: f.days.length, s: f.days.length === 1 ? '' : 's' }), 2600);
              }}
            />
          </section>

          {/* week */}
          <section>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-black text-haj-deep">
              <CalendarDays size={16} /> This week
            </h3>
            {byDay.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-haj-line p-5 text-center text-sm text-haj-muted">No classes yet. Add one above~</p>
            ) : (
              <div className="space-y-3">
                {byDay.map(({ day, list }) => (
                  <div key={day}>
                    <p className="mb-1.5 px-1 text-[11px] font-extrabold uppercase tracking-wider text-haj-muted">{DAYS_LONG[day]}</p>
                    <ul className="space-y-1.5">
                      {list.map((c) =>
                        editing === c.id ? (
                          <li key={c.id} className="rounded-2xl border border-haj p-3">
                            <ClassForm
                              single
                              example={classExample}
                              initial={{ subject: c.subject, days: [c.day], start: c.start.slice(0, 5), end: c.end.slice(0, 5), room: c.room ?? '' }}
                              submitLabel="Save"
                              onCancel={() => setEditing(null)}
                              onSubmit={async (f) => {
                                await updateClass(c.id, { subject: f.subject.trim(), day: f.days[0], start: f.start, end: f.end, room: f.room.trim() });
                                setEditing(null);
                              }}
                            />
                          </li>
                        ) : (
                          <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-haj-line bg-white px-3 py-2">
                            <span className="flex w-[5.5rem] shrink-0 flex-col text-[11px] font-extrabold leading-tight text-haj-deep sm:w-28 sm:flex-row sm:gap-1">
                              <span className="flex items-center gap-1">
                                <Clock size={11} className="text-haj-muted" /> {formatTime(c.start)}
                              </span>
                              <span className="pl-4 text-haj-muted sm:pl-0">– {formatTime(c.end)}</span>
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-extrabold">{c.subject}</span>
                              {c.room && (
                                <span className="flex items-center gap-1 text-[11px] font-bold text-haj-muted">
                                  <MapPin size={10} /> {c.room}
                                </span>
                              )}
                            </span>
                            <button type="button" className="icon-btn h-8 w-8" onClick={() => setEditing(c.id)} aria-label={`Edit ${c.subject}`}>
                              <Pencil size={14} />
                            </button>
                            <ConfirmDelete label={`Delete ${c.subject}`} size={14} className="h-8 w-8" onConfirm={() => deleteClass(c.id)} />
                          </li>
                        ),
                      )}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {zoom && image && (
          <div className="absolute inset-0 z-10 flex animate-fade-in flex-col bg-haj-ink/95">
            <div className="flex items-center gap-1 p-2">
              <button type="button" className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white" onClick={() => setScale((v) => Math.max(1, v - 0.5))} aria-label="Zoom out">
                <ZoomOut size={18} />
              </button>
              <span className="w-12 text-center text-xs font-extrabold text-white">{Math.round(scale * 100)}%</span>
              <button type="button" className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white" onClick={() => setScale((v) => Math.min(4, v + 0.5))} aria-label="Zoom in">
                <ZoomIn size={18} />
              </button>
              <button type="button" className="ml-auto flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white" onClick={() => setZoom(false)} aria-label="Close picture">
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto" style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
              <img src={image} alt="Your class schedule" style={{ width: `${scale * 100}%`, maxWidth: 'none' }} className="mx-auto block h-auto" onDoubleClick={() => setScale((v) => (v === 1 ? 2 : 1))} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
