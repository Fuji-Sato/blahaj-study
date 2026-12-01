import { useState } from 'react';
import { Ban, Check, Lock, Shirt, X } from 'lucide-react';
import { BlahajSvg, PlushBlahaj } from './BlahajMascot';
import FishIcon from './FishIcon';
import { ITEMS, SLOTS, isUnlocked, nextUnlock } from '../data/wardrobe';
import { cx } from '../utils/helpers';

/** 3-slot mix-and-match wardrobe. Items unlock with lifetime study snacks. */
export default function WardrobeModal({ open, onClose, snacks, unlocked = [], wardrobe, onChange, onPet }) {
  const [slot, setSlot] = useState('top');
  if (!open) return null;
  const next = nextUnlock(snacks);
  const items = ITEMS.filter((i) => i.slot === slot);

  const equip = (id) => onChange({ ...wardrobe, [slot]: wardrobe[slot] === id ? null : id });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="wardrobe-title">
      <div className="absolute inset-0 animate-fade-in bg-haj-ink/35 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative flex max-h-[94vh] w-full max-w-xl animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift sm:rounded-3xl">
        <div className="flex items-center gap-2 border-b border-haj-line px-4 py-3">
          <Shirt size={18} className="text-haj" />
          <h2 id="wardrobe-title" className="flex-1 font-black text-haj-deep">Blåhaj’s Wardrobe</h2>
          <span className="flex items-center gap-1 rounded-full bg-haj-coral/15 px-2.5 py-1 text-xs font-extrabold text-haj-coral-deep">
            <FishIcon className="h-3.5 w-5" /> {snacks}
          </span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close wardrobe">
            <X size={18} />
          </button>
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
          {/* preview */}
          <div className="relative flex flex-col items-center gap-2 bg-gradient-to-b from-haj-mist to-white px-4 pb-3 pt-5">
            <PlushBlahaj mood="happy" outfit={wardrobe} onPet={onPet} className="w-44 sm:w-52" />
            {next ? (
              <div className="w-full max-w-xs">
                <div className="mb-1 flex justify-between text-[11px] font-extrabold text-haj-muted">
                  <span>Next: {next.name}</span>
                  <span>
                    {snacks} / {next.cost} 🐟
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-haj-line">
                  <div className="h-full rounded-full bg-haj-coral transition-[width] duration-500" style={{ width: `${Math.min(100, (snacks / next.cost) * 100)}%` }} />
                </div>
              </div>
            ) : (
              <p className="text-xs font-extrabold text-haj-deep">Everything unlocked!! fashion shark ✧</p>
            )}
            <p className="text-center text-[11px] font-bold text-haj-muted">Earn snacks by answering right in any game~</p>
          </div>

          {/* slots */}
          <div className="sticky top-0 z-10 flex gap-1 border-y border-haj-line bg-white p-2" role="tablist">
            {SLOTS.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={slot === s.id}
                onClick={() => setSlot(s.id)}
                className={cx('flex-1 rounded-xl py-2 text-xs font-extrabold transition', slot === s.id ? 'bg-haj text-white shadow-soft' : 'text-haj-muted hover:bg-haj-mist')}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onChange({ ...wardrobe, [slot]: null })}
              className={cx('flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-3 text-xs font-extrabold transition', !wardrobe[slot] ? 'border-haj bg-haj-mist text-haj-deep' : 'border-haj-line text-haj-muted hover:bg-haj-ice')}
              aria-pressed={!wardrobe[slot]}
            >
              <Ban size={22} /> None
            </button>
            {items.map((item) => {
              const isOpen = isUnlocked(item, snacks, unlocked);
              const on = wardrobe[slot] === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!isOpen}
                  onClick={() => equip(item.id)}
                  aria-pressed={on}
                  className={cx(
                    'relative flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-xs font-extrabold transition',
                    on ? 'border-haj bg-haj-mist text-haj-deep' : 'border-haj-line text-haj-ink hover:bg-haj-ice',
                    !isOpen && 'cursor-not-allowed opacity-60',
                  )}
                >
                  <BlahajSvg mood="idle" outfit={{ top: null, head: null, accessory: null, [slot]: item.id }} className={cx('h-auto w-full max-w-[7rem]', !isOpen && 'grayscale')} />
                  <span>{item.name}</span>
                  {on && <Check size={14} className="absolute right-2 top-2 text-haj" />}
                  {!isOpen && (
                    <span className="absolute inset-x-2 top-2 flex items-center justify-center gap-1 rounded-lg bg-white/90 py-1 text-[10px] text-haj-deep shadow-soft">
                      <Lock size={11} /> {item.cost} 🐟
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
