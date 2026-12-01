import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Lightbulb, X } from 'lucide-react';
import { cx } from '../utils/helpers';
import { useOutfit } from './outfitContext';
import { AccessoryLayer, HeadLayer, TopLayer } from './BlahajOutfits';
import MathText from './MathText';

/* ───────────────────────── palette ───────────────────────── */
const INK = '#243241';
const CORAL = '#F4A29E';
const CORAL_DEEP = '#E07B75';

const BODY_PATH =
  'M14 84 C12 56 52 36 100 36 C142 36 172 54 188 72 C174 94 142 110 100 110 C56 110 16 108 14 84 Z';
const TAIL_PATH =
  'M176 70 C190 58 200 44 213 35 C218 32 221 37 218 42 C211 54 207 64 205 73 C209 83 215 95 219 105 C221 110 216 113 212 109 C200 98 190 87 176 79 Z';
const DORSAL_PATH = 'M90 42 C94 22 108 11 126 7 C121 19 121 31 130 42 Z';
const PEC_PATH = 'M72 100 C70 115 62 126 52 132 C69 134 90 123 98 103 Z';
const REAR_FIN_PATH = 'M146 101 C148 112 144 120 138 125 C151 123 159 114 162 100 Z';
const BELLY_LINE = 'M8 88 C40 95 70 98 102 97 C140 96 166 86 192 67';

/** Idle (looping) animation per mood. */
export const MOOD_ANIMATION = {
  idle: 'animate-float',
  happy: 'animate-hop',
  studying: 'animate-focus',
  sleepy: 'animate-doze',
  proud: 'animate-nod-loop',
  yawn: 'animate-yawn-loop',
};

/** Tap reactions cycle through these; dragging across him triggers `tickle`. */
export const PET_REACTIONS = [
  { id: 'squeak', mood: 'happy', anim: 'animate-squeak', message: '*squeak!* ♡ hehe~' },
  { id: 'yawn', mood: 'yawn', anim: 'animate-yawn', message: '*yaaawn*… huh? I’m awake I’m awake (˶ᵕ ᵕ˶)' },
  { id: 'proud', mood: 'proud', anim: 'animate-nod', message: '*proud nod* look at you studying~ ( ˙꒳˙ )b' },
  { id: 'boop', mood: 'happy', anim: 'animate-squeak', message: 'boop! that’s my soft spot~ rawr ♡' },
];
export const TICKLE_REACTION = { id: 'tickle', mood: 'happy', anim: 'animate-squeak', message: 'hehe that tickles~ (≧▽≦)' };

function Sparkle({ x, y, s = 1, delay = '0s' }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        className="origin-fill animate-twinkle"
        style={{ animationDelay: delay }}
        d="M0 -8 C1 -2 2 -1 8 0 C2 1 1 2 0 8 C-1 2 -2 1 -8 0 C-2 -1 -1 -2 0 -8 Z"
        fill={CORAL}
      />
    </g>
  );
}

/**
 * Plush-shaded Blåhaj (SVG). Shading is built from layered gradients:
 *  - vertical body gradient + soft inner-edge shadow  → puffy volume
 *  - moving rim light & sheen (follow CSS vars --lx/--ly set by PlushBlahaj) → 3D lighting
 *  - fractal-noise fuzz                                → fabric texture
 *  - dashed stitch seams                               → plush details
 *
 * mood: idle | happy | studying | sleepy | proud | yawn
 */
export function BlahajSvg({ mood = 'idle', swimming = false, pointing = false, outfit, className }) {
  const ctxOutfit = useOutfit();
  const o = outfit ?? ctxOutfit ?? {};
  const uid = useId().replace(/:/g, '');
  const id = (name) => `${name}-${uid}`;
  const url = (name) => `url(#${id(name)})`;

  const happy = mood === 'happy';
  const sleepy = mood === 'sleepy';
  const studying = mood === 'studying';
  const proud = mood === 'proud';
  const yawn = mood === 'yawn';
  const eyesClosed = sleepy || yawn;
  const eyesSmile = happy || proud;
  const light = { transform: 'translate(var(--lx, 0px), var(--ly, 0px))' };
  // wag tempo: brisk while swimming, lively when happy, a cozy sway otherwise
  const tempo = swimming ? 'fast' : happy || mood === 'proud' ? 'mid' : 'cozy';
  const tailClass = { fast: 'animate-tail-fast', mid: 'animate-tail-mid', cozy: 'animate-tail-cozy' }[tempo];
  const swayClass = { fast: 'animate-sway-fast', mid: 'animate-sway-mid', cozy: 'animate-sway-cozy' }[tempo];

  return (
    <svg viewBox="0 0 230 150" className={className} role="img" aria-label={`Blåhaj the plush shark, feeling ${mood}`}>
      <defs>
        <clipPath id={id('body')}>
          <path d={BODY_PATH} />
        </clipPath>
        <linearGradient id={id('bodyG')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B2CBE0" />
          <stop offset="0.42" stopColor="#84A6C4" />
          <stop offset="1" stopColor="#5B80A3" />
        </linearGradient>
        <linearGradient id={id('bellyG')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.6" stopColor="#F3F7FB" />
          <stop offset="1" stopColor="#D9E4EE" />
        </linearGradient>
        <linearGradient id={id('finG')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7C9DBB" />
          <stop offset="1" stopColor="#44658A" />
        </linearGradient>
        <radialGradient id={id('sheen')} cx="0.38" cy="0.22" r="0.55">
          <stop offset="0" stopColor="#fff" stopOpacity="0.65" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('eyeG')} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#4D6379" />
          <stop offset="1" stopColor="#1B2632" />
        </radialGradient>
        <radialGradient id={id('blush')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={CORAL} stopOpacity="0.85" />
          <stop offset="1" stopColor={CORAL} stopOpacity="0" />
        </radialGradient>
        <filter id={id('soft')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
        <filter id={id('softer')} x="-30%" y="-60%" width="160%" height="220%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <filter id={id('fuzz')} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.18  0 0 0 0 0.25  0 0 0 1.1 -0.45" />
        </filter>
        <clipPath id={id('frontHalf')}>
          <rect x="0" y="0" width="124" height="150" />
        </clipPath>
        <clipPath id={id('backHalf')}>
          <rect x="114" y="0" width="116" height="150" />
        </clipPath>
        {/* body art: rendered twice (front + back halves) so the back half can bend */}
        <g id={id('art')}>
          <path d={BODY_PATH} fill={url('bodyG')} />
          <g clipPath={url('body')}>
            <path d="M0 88 C40 95 70 98 102 97 C140 96 166 86 196 64 L230 150 L0 150 Z" fill={url('bellyG')} />
            <rect x="0" y="30" width="200" height="85" filter={url('fuzz')} opacity="0.22" />
            <path d={BODY_PATH} fill="none" stroke="#2E4A66" strokeWidth="12" opacity="0.28" filter={url('soft')} />
            <g style={light}>
              <path d="M20 76 C24 56 58 42 100 41 C138 41 164 52 180 66" fill="none" stroke="#fff" strokeWidth="7" opacity="0.5" filter={url('soft')} />
              <ellipse cx="92" cy="58" rx="62" ry="22" fill={url('sheen')} />
            </g>
            <path d={BELLY_LINE} fill="none" stroke="#B9CADA" strokeWidth="1.6" strokeDasharray="3 4" strokeLinecap="round" />
            <path d="M30 64 C52 46 80 40 104 40 C132 40 158 50 178 64" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="2.5 4" strokeLinecap="round" />
          </g>
          <g stroke="#4D7093" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.35">
            <path d="M78 66 Q75 73 78 80" />
            <path d="M85 64 Q82 72 85 80" />
            <path d="M92 64 Q89 72 92 80" />
          </g>
          <TopLayer id={o.top} clipUrl={url('body')} />
        </g>
      </defs>

      {/* ground shadow */}
      <ellipse cx="106" cy="139" rx="72" ry="6" fill="#43607A" opacity="0.18" filter={url('softer')} />

      {/* dorsal fin (behind the body so its base tucks in) */}
      <path d={DORSAL_PATH} fill={url('finG')} />
      <path d="M96 38 C99 24 108 16 120 11" stroke="#fff" strokeOpacity="0.3" strokeWidth="2" fill="none" strokeLinecap="round" />

      {/* BACK HALF: sways around a mid-body pivot; the tail wags from its base on top of that */}
      <g className={swayClass} style={{ transformBox: 'view-box', transformOrigin: '118px 76px' }}>
        <g className={tailClass} style={{ transformBox: 'view-box', transformOrigin: '180px 74px' }}>
          <path d={TAIL_PATH} fill={url('finG')} />
          <path d="M184 72 C194 64 203 52 211 42" stroke="#fff" strokeOpacity="0.28" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M184 76 C196 84 205 96 211 104" stroke="#C9D7E3" strokeOpacity="0.5" strokeWidth="1.3" strokeDasharray="2.5 3" fill="none" />
        </g>
        <use href={`#${id('art')}`} clipPath={url('backHalf')} />
        <path d={REAR_FIN_PATH} fill={url('finG')} />
      </g>

      {/* FRONT HALF (static, drawn on top so the seam stays hidden) */}
      <use href={`#${id('art')}`} clipPath={url('frontHalf')} />

      {/* mouth */}
      {yawn ? (
        <g>
          <ellipse cx="30" cy="92" rx="11" ry="8" fill={CORAL_DEEP} />
          <ellipse cx="30" cy="95" rx="6" ry="3.5" fill="#F7C2BF" />
        </g>
      ) : happy ? (
        <g>
          <path d="M14 85 C25 92 38 95 50 90 C44 104 26 104 14 85 Z" fill={CORAL} />
          <path d="M22 93 C28 98 36 99 42 96" stroke={CORAL_DEEP} strokeWidth="1.5" fill="none" />
        </g>
      ) : sleepy ? (
        <path d="M17 88 C26 91 34 92 42 90" stroke={CORAL} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      ) : proud ? (
        <path d="M16 87 C26 94 38 95 46 89" stroke={CORAL_DEEP} strokeWidth="3.2" strokeLinecap="round" fill="none" />
      ) : (
        <g>
          <path d="M15 87 C24 91 35 93 45 91 C39 98 26 98 15 87 Z" fill={CORAL} />
          <path d="M20 90 C27 93 34 94 40 93" stroke="#fff" strokeOpacity="0.5" strokeWidth="1" fill="none" />
        </g>
      )}

      {/* blush */}
      {o.accessory !== 'heart' && <ellipse cx="64" cy="85" rx="10" ry="6" fill={url('blush')} opacity={happy || proud ? 1 : 0.7} />}

      {/* eye */}
      {eyesSmile ? (
        <path d="M41 72 Q48 62 55 72" stroke={INK} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      ) : eyesClosed ? (
        <path d="M41 70 Q48 76 55 70" stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />
      ) : (
        <g className="origin-fill animate-blink">
          <circle cx="48" cy="70" r="7" fill={url('eyeG')} />
          <circle cx="50.6" cy="67.4" r="2.5" fill="#fff" />
          <circle cx="45.6" cy="73" r="1.1" fill="#fff" opacity="0.85" />
        </g>
      )}

      {/* studying: round glasses */}
      {studying && o.accessory !== 'glasses' && (
        <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round">
          <circle cx="48" cy="70" r="11.5" fill="#ffffff" fillOpacity="0.25" />
          <path d="M59.5 68 L78 63" />
          <path d="M36.6 69 Q30 67 24 70" />
        </g>
      )}

      {/* front fin: relaxed, or stretched forward when pointing */}
      {pointing ? (
        <g className="animate-point" style={{ transformBox: 'view-box', transformOrigin: '80px 102px' }}>
          <path d="M84 100 C66 98 44 103 22 112 C16 115 18 121 24 120 C44 117 64 114 90 108 Z" fill={url('finG')} />
          <path d="M80 104 C62 105 44 109 28 115" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.3" strokeDasharray="2.5 3" fill="none" />
        </g>
      ) : (
        <>
          <path d={PEC_PATH} fill={url('finG')} />
          <path d="M76 104 C74 114 68 122 60 128" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.3" strokeDasharray="2.5 3" fill="none" />
        </>
      )}

      {studying && (
        <g className="animate-scribble" style={{ transformBox: 'view-box', transformOrigin: '70px 122px' }}>
          <g transform="translate(62 116) rotate(-38)">
            <rect x="0" y="-3.5" width="34" height="7" rx="1.5" fill="#F7C873" />
            <rect x="0" y="-3.5" width="34" height="2.2" rx="1" fill="#F3B651" />
            <rect x="34" y="-3.5" width="6" height="7" rx="1.5" fill={CORAL} />
            <rect x="31" y="-3.5" width="3" height="7" fill="#C9D7E3" />
            <path d="M0 -3.5 L-9 0 L0 3.5 Z" fill="#F8E3C2" />
            <path d="M-6 -1.2 L-9 0 L-6 1.2 Z" fill={INK} />
          </g>
        </g>
      )}

      {/* wardrobe: neck/face accessory + headwear */}
      <AccessoryLayer id={o.accessory} />
      <HeadLayer id={o.head} />

      {sleepy && (
        <>
          <g style={o.head ? { display: 'none' } : undefined}>
            <path d="M84 40 C88 20 106 10 122 16 C112 22 108 32 112 42 Z" fill={CORAL} />
            <path d="M80 41 C92 36 106 37 116 43" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
            <circle cx="124" cy="15" r="5" fill="#fff" />
          </g>
          {[
            { x: 128, y: 30, size: 13, delay: '0s' },
            { x: 140, y: 18, size: 16, delay: '0.9s' },
            { x: 154, y: 6, size: 19, delay: '1.8s' },
          ].map((z) => (
            <text
              key={z.delay}
              x={z.x}
              y={z.y + 14}
              fontSize={z.size}
              fontWeight="900"
              fill="#5B7C99"
              className="animate-zzz"
              style={{ animationDelay: z.delay, transformBox: 'fill-box' }}
            >
              z
            </text>
          ))}
        </>
      )}

      {(happy || proud) && (
        <>
          <Sparkle x={150} y={22} s={1.1} />
          <Sparkle x={30} y={36} s={0.8} delay="0.35s" />
          {happy && <Sparkle x={176} y={118} s={0.7} delay="0.6s" />}
          {happy && <Sparkle x={12} y={118} s={0.6} delay="0.2s" />}
        </>
      )}
    </svg>
  );
}

/* ───────────────────────── interactive plush ───────────────────────── */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Interactive, 3D-tilting plush wrapper with spring physics.
 *  - hover / touch-move → tilts toward the pointer (rotateX / rotateY) and the light follows
 *  - press               → squishes; release → springy wobble back
 *  - tap                 → cycles PET_REACTIONS (squeak, yawn, proud nod, boop)
 *  - drag across         → tickle: tail wags + giggle
 * Spring state lives in refs and is applied straight to the DOM, so no React
 * re-render happens per animation frame.
 */
export function PlushBlahaj({ mood = 'idle', swimming = false, pointing = false, interactive = true, onPet, outfit, className, label = 'Pet Blåhaj' }) {
  const wrapRef = useRef(null);
  const bodyRef = useRef(null);
  const rafRef = useRef(0);
  const sim = useRef({ rx: 0, ry: 0, sx: 1, sy: 1, vrx: 0, vry: 0, vsx: 0, vsy: 0, t: { rx: 0, ry: 0, sx: 1, sy: 1 } });
  const press = useRef(null); // { x, y, t, dist, lastX, lastY }
  const cycle = useRef(0);
  const lastTickle = useRef(0);
  const resetTimer = useRef(null);
  const [reaction, setReaction] = useState(null); // { mood, anim, key }
  const [wag, setWag] = useState(false);

  const step = useCallback(() => {
    const s = sim.current;
    const dt = 1 / 60;
    const spring = (key, vkey, k, c) => {
      const a = -k * (s[key] - s.t[key]) - c * s[vkey];
      s[vkey] += a * dt;
      s[key] += s[vkey] * dt;
    };
    spring('rx', 'vrx', 120, 14);
    spring('ry', 'vry', 120, 14);
    spring('sx', 'vsx', 420, 13); // bouncier squish
    spring('sy', 'vsy', 420, 13);

    if (bodyRef.current) {
      bodyRef.current.style.transform = `rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg) scale(${s.sx.toFixed(3)}, ${s.sy.toFixed(3)})`;
    }
    if (wrapRef.current) {
      // light moves opposite to the tilt so the highlight "slides" over the plush
      wrapRef.current.style.setProperty('--lx', `${(-s.ry * 0.7).toFixed(1)}px`);
      wrapRef.current.style.setProperty('--ly', `${(s.rx * 0.7).toFixed(1)}px`);
    }
    const resting =
      Math.abs(s.rx - s.t.rx) + Math.abs(s.ry - s.t.ry) < 0.05 &&
      Math.abs(s.sx - s.t.sx) + Math.abs(s.sy - s.t.sy) < 0.001 &&
      Math.abs(s.vrx) + Math.abs(s.vry) + Math.abs(s.vsx) + Math.abs(s.vsy) < 0.05;
    rafRef.current = resting ? 0 : requestAnimationFrame(step);
  }, []);

  const kick = useCallback(() => {
    if (!rafRef.current) rafRef.current = requestAnimationFrame(step);
  }, [step]);

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      clearTimeout(resetTimer.current);
    },
    [],
  );

  const aim = (clientX, clientY) => {
    const r = wrapRef.current.getBoundingClientRect();
    const nx = clamp(((clientX - r.left) / r.width) * 2 - 1, -1.2, 1.2);
    const ny = clamp(((clientY - r.top) / r.height) * 2 - 1, -1.2, 1.2);
    sim.current.t.ry = nx * 20;
    sim.current.t.rx = -ny * 16;
    kick();
  };

  const fire = (r) => {
    clearTimeout(resetTimer.current);
    setReaction({ ...r, key: Date.now() });
    setWag(true);
    resetTimer.current = setTimeout(() => {
      setReaction(null);
      setWag(false);
    }, 1700);
    // a little extra bounce on every reaction
    sim.current.vsy -= 2.2;
    sim.current.vsx += 1.4;
    kick();
    onPet?.(r);
  };

  const handlers = interactive
    ? {
        onPointerMove: (e) => {
          aim(e.clientX, e.clientY);
          const p = press.current;
          if (!p) return;
          const d = Math.hypot(e.clientX - p.lastX, e.clientY - p.lastY);
          p.dist += d;
          p.lastX = e.clientX;
          p.lastY = e.clientY;
          if (p.dist > 70 && Date.now() - lastTickle.current > 1600) {
            lastTickle.current = Date.now();
            p.tickled = true;
            fire(TICKLE_REACTION);
          }
        },
        onPointerLeave: () => {
          if (press.current) return;
          Object.assign(sim.current.t, { rx: 0, ry: 0, sx: 1, sy: 1 });
          kick();
        },
        onPointerDown: (e) => {
          press.current = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, t: Date.now(), dist: 0 };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* ignore */
          }
          Object.assign(sim.current.t, { sx: 1.12, sy: 0.84 });
          aim(e.clientX, e.clientY);
        },
        onPointerUp: (e) => {
          const p = press.current;
          press.current = null;
          Object.assign(sim.current.t, { sx: 1, sy: 1 });
          if (e.pointerType !== 'mouse') Object.assign(sim.current.t, { rx: 0, ry: 0 });
          kick();
          if (p && !p.tickled && p.dist < 12 && Date.now() - p.t < 500) {
            fire(PET_REACTIONS[cycle.current++ % PET_REACTIONS.length]);
          }
        },
        onPointerCancel: () => {
          press.current = null;
          Object.assign(sim.current.t, { rx: 0, ry: 0, sx: 1, sy: 1 });
          kick();
        },
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fire(PET_REACTIONS[cycle.current++ % PET_REACTIONS.length]);
          }
        },
      }
    : {};

  const shownMood = reaction?.mood ?? mood;

  return (
    <div
      ref={wrapRef}
      className={cx('relative select-none', interactive && 'cursor-grab active:cursor-grabbing', className)}
      style={{ perspective: '700px', touchAction: interactive ? 'pan-y' : undefined, WebkitTapHighlightColor: 'transparent' }}
      {...(interactive ? { role: 'button', tabIndex: 0, 'aria-label': label } : {})}
      {...handlers}
    >
      <div className={cx('will-change-transform', swimming ? 'animate-swim' : MOOD_ANIMATION[shownMood] ?? MOOD_ANIMATION.idle)}>
        <div ref={bodyRef} style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}>
          <div key={reaction?.key} className={reaction?.anim}>
            <BlahajSvg mood={shownMood} swimming={swimming || wag} pointing={pointing && !reaction} outfit={outfit} className="pointer-events-none h-auto w-full overflow-visible" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── speech bubble ───────────────────────── */

export function SpeechBubble({ text, kind, onDismiss, tail = 'left', compact = false, className }) {
  const tails = {
    left: '-left-[7px] top-1/2 -translate-y-1/2 border-b border-l',
    'bottom-left': '-bottom-[7px] left-6 border-b border-r',
    'bottom-right': '-bottom-[7px] right-6 border-b border-r',
    'top-left': '-top-[7px] left-6 border-l border-t',
    'top-right': '-top-[7px] right-6 border-l border-t',
  };
  return (
    <div
      key={text}
      className={cx(
        'relative animate-pop-in rounded-2xl border border-haj-line bg-white py-2.5 pl-3.5 font-bold text-haj-deep shadow-soft',
        onDismiss ? 'pr-8' : 'pr-3.5',
        compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base',
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <span className={cx('absolute h-3 w-3 rotate-45 border-haj-line bg-white', tails[tail] ?? tails.left)} />
      {kind === 'guide' && (
        <span className="relative mb-0.5 flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-haj-coral-deep">
          <Lightbulb size={11} /> psst~
        </span>
      )}
      <MathText text={text} className="relative block leading-snug" />
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="pointer-events-auto absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-lg text-haj-muted transition hover:bg-haj-mist hover:text-haj-deep"
          aria-label="Dismiss message"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}

/* ───────────────────────── docked mascot ───────────────────────── */

/** Face + lean from one element toward a [data-guide] target (used by the docked shark). */
function useAimAt(ref, target) {
  const [aim, setAim] = useState(null);
  useEffect(() => {
    if (!target) return setAim(null);
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-guide="${target}"]`);
      if (!el || !ref.current) return;
      const a = ref.current.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const dx = r.left + r.width / 2 - (a.left + a.width / 2);
      const dy = r.top + r.height / 2 - (a.top + a.height / 2);
      const face = dx >= 0 ? 'right' : 'left';
      const angle = clamp((Math.atan2(dy, Math.max(20, Math.abs(dx))) * 180) / Math.PI, -28, 28);
      setAim({ face, rotate: face === 'left' ? -angle : angle });
    }, 150);
    return () => clearTimeout(t);
  }, [target, ref]);
  return aim;
}

export default function BlahajMascot({
  mood = 'idle',
  message,
  kind,
  target,
  onDismiss,
  onPet,
  size = 'w-32 sm:w-40',
  showBubble = true,
  compact = false,
  className,
}) {
  const wrapRef = useRef(null);
  const aim = useAimAt(wrapRef, target);
  return (
    <div className={cx('flex items-center gap-3 sm:gap-4', className)}>
      <div ref={wrapRef} className={cx('shrink-0', size)} style={{ transform: `rotate(${aim?.rotate ?? 0}deg)`, transition: 'transform 450ms cubic-bezier(.3,.7,.4,1)' }}>
        <div style={{ transform: aim?.face === 'right' ? 'scaleX(-1)' : 'none', transition: 'transform 320ms ease' }}>
          <PlushBlahaj mood={mood} onPet={onPet} pointing={!!aim} />
        </div>
      </div>
      {showBubble && message && (
        <SpeechBubble text={message} kind={kind} onDismiss={onDismiss} compact={compact} className="min-w-0" />
      )}
    </div>
  );
}
