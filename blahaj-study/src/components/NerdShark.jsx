import { BlahajSvg, PlushBlahaj } from './BlahajMascot';
import { useOutfit } from './outfitContext';
import { cx } from '../utils/helpers';

/*
  Nerd Shark: Blåhaj in study mode for the chat.
  Always wears the round study glasses (keeps whatever top/hat is equipped).

  state: 'idle' | 'thinking' | 'cheer' | 'proud' | 'comfort' | 'curious'
*/

const MOOD = { idle: 'idle', thinking: 'studying', cheer: 'happy', proud: 'proud', comfort: 'idle', curious: 'studying' };

export function useNerdOutfit() {
  const o = useOutfit() ?? {};
  return { ...o, accessory: 'glasses' };
}

function Sparkles({ count = 3, className }) {
  const spots = [
    { left: '72%', top: '8%', sx: '8px', sy: '-10px', d: '0s', c: '#F4A29E' },
    { left: '6%', top: '20%', sx: '-8px', sy: '-8px', d: '0.25s', c: '#5B7C99' },
    { left: '84%', top: '52%', sx: '10px', sy: '2px', d: '0.5s', c: '#F4A29E' },
  ].slice(0, count);
  return (
    <span className={cx('pointer-events-none absolute inset-0', className)} aria-hidden="true">
      {spots.map((s, i) => (
        <span
          key={i}
          className="nerd-sparkle absolute text-[10px] font-black leading-none"
          style={{ left: s.left, top: s.top, color: s.c, animationDelay: s.d, '--sx': s.sx, '--sy': s.sy }}
        >
          ✦
        </span>
      ))}
    </span>
  );
}

function ThinkingBubble({ className }) {
  return (
    <span className={cx('pointer-events-none absolute flex items-center gap-[3px] rounded-full bg-white px-1.5 py-1 shadow-soft ring-1 ring-haj-line', className)} aria-hidden="true">
      {[0, 1, 2].map((d) => (
        <span key={d} className="nerd-dot h-1.5 w-1.5 rounded-full bg-haj" style={{ animationDelay: `${d * 0.15}s` }} />
      ))}
    </span>
  );
}

/** Small round avatar (head crop) shown next to Blåhaj's chat bubbles. */
export function NerdSharkAvatar({ state = 'idle', size = 40, className }) {
  const outfit = useNerdOutfit();
  const anim = state === 'thinking' ? 'nerd-think' : state === 'cheer' || state === 'proud' ? 'nerd-cheer' : '';
  // The shark faces left; frame the head + glasses: x≈0–100, y≈22–122 of the 230×150 art.
  const k = size / 100;
  return (
    <span className={cx('relative inline-block shrink-0', className)} style={{ width: size, height: size }}>
      <span className={cx('relative block h-full w-full overflow-hidden rounded-full bg-gradient-to-b from-white to-haj-mist shadow-soft ring-2 ring-white', anim)}>
        <span className="absolute block" style={{ left: 5 * k, top: -24 * k, width: 230 * k }}>
          <BlahajSvg mood={MOOD[state] ?? 'idle'} outfit={outfit} className="pointer-events-none block h-auto w-full" />
        </span>
      </span>
      {(state === 'cheer' || state === 'proud') && <Sparkles />}
      {state === 'thinking' && <ThinkingBubble className="-right-2 -top-1 origin-bottom-left scale-75" />}
    </span>
  );
}

/** Big interactive Nerd Shark for the chat header. */
export function NerdSharkHeader({ state = 'idle', onPet, className }) {
  const outfit = useNerdOutfit();
  return (
    <div className={cx('relative shrink-0', className)}>
      <div className={cx(state === 'thinking' && 'nerd-think', (state === 'cheer' || state === 'proud') && 'nerd-cheer')}>
        <PlushBlahaj mood={MOOD[state] ?? 'idle'} outfit={outfit} onPet={onPet} label="Pet Nerd Blåhaj" />
      </div>
      {(state === 'cheer' || state === 'proud') && <Sparkles />}
      {state === 'thinking' && (
        <>
          <ThinkingBubble className="-top-1 right-0" />
          <span className="nerd-pencil pointer-events-none absolute -left-1 bottom-1 text-base" aria-hidden="true">
            ✏️
          </span>
        </>
      )}
    </div>
  );
}
