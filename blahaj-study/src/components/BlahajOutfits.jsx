// Wardrobe layers drawn in BlahajSvg's coordinate space (viewBox 230×150, shark faces left).
// Head top ≈ (40,50)…(62,41); neck ≈ x 62–74; mid-body ≈ x 66–134.

const INK = '#243241';
const NAVY = '#3B5A8C';
const SHIRT_SHAPE = 'M66 34 C63 60 63 90 67 114 L134 114 C130 90 130 60 133 38 Z';

/** Tops are clipped to the body so they hug the plush. */
export function TopLayer({ id, clipUrl }) {
  if (!id) return null;
  return (
    <g clipPath={clipUrl}>
      {id === 'sailor' && (
        <g>
          <path d={SHIRT_SHAPE} fill="#FFFFFF" />
          {[56, 68, 80, 92, 104].map((y) => (
            <rect key={y} x="60" y={y} width="80" height="5" fill={NAVY} opacity="0.85" />
          ))}
          <path d="M63 38 L92 38 L82 62 L66 60 Z" fill={NAVY} />
          <path d="M66 43 L86 43 L79 58" stroke="#fff" strokeWidth="1.6" fill="none" />
        </g>
      )}
      {id === 'hoodie' && (
        <g>
          <path d={SHIRT_SHAPE} fill="#F7B7B3" />
          <path d={SHIRT_SHAPE} fill="none" stroke="#E8857F" strokeWidth="2" strokeDasharray="3 3" />
          <rect x="88" y="88" width="30" height="14" rx="6" fill="#EE9A95" />
          <path d="M70 62 L70 84 M76 62 L76 80" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
          <circle cx="70" cy="86" r="2" fill="#fff" />
          <circle cx="76" cy="82" r="2" fill="#fff" />
        </g>
      )}
      {id === 'labcoat' && (
        <g>
          <path d={SHIRT_SHAPE} fill="#FFFFFF" />
          <path d={SHIRT_SHAPE} fill="none" stroke="#C9D7E3" strokeWidth="2" />
          <path d="M66 38 L80 70 L74 112 M88 36 L80 70" stroke="#B9CADA" strokeWidth="2" fill="none" />
          <rect x="98" y="62" width="16" height="12" rx="2" fill="none" stroke="#B9CADA" strokeWidth="1.6" />
          <rect x="104" y="56" width="3" height="12" rx="1" fill="#5B7C99" />
        </g>
      )}
      {id === 'vest' && (
        <g>
          <path d={SHIRT_SHAPE} fill="#F59E42" />
          <rect x="82" y="30" width="7" height="90" fill="#EEF2F6" opacity="0.95" />
          <rect x="110" y="30" width="7" height="90" fill="#EEF2F6" opacity="0.95" />
          <rect x="60" y="92" width="80" height="6" fill="#EEF2F6" opacity="0.95" />
        </g>
      )}
    </g>
  );
}

export function HeadLayer({ id }) {
  if (!id) return null;
  return (
    <g>
      {id === 'hardhat' && (
        <g transform="translate(56 43) rotate(-16)">
          <path d="M-19 0 C-19 -17 19 -17 19 0 Z" fill="#F7C548" />
          <path d="M0 -13 L0 0" stroke="#E5A823" strokeWidth="3" />
          <rect x="-25" y="-2" width="50" height="5" rx="2.5" fill="#E5A823" />
          <path d="M-12 -9 C-8 -12 -4 -13 0 -13" stroke="#fff" strokeOpacity="0.6" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      )}
      {id === 'sailorcap' && (
        <g transform="translate(56 44) rotate(-14)">
          <path d="M-17 0 C-17 -12 17 -12 17 0 Z" fill="#fff" stroke="#C9D7E3" strokeWidth="1.2" />
          <rect x="-18" y="-3" width="36" height="5" rx="2" fill={NAVY} />
          <circle cx="0" cy="-10" r="2.6" fill={NAVY} />
        </g>
      )}
      {id === 'flowers' && (
        <g>
          {[
            [34, 54, '#F4A29E'],
            [42, 48, '#F7C873'],
            [50, 44, '#B8A9E3'],
            [58, 41, '#F4A29E'],
            [66, 39, '#F7C873'],
          ].map(([x, y, c], i) => (
            <g key={i}>
              <ellipse cx={x + 4} cy={y + 2} rx="3" ry="1.6" fill="#8CC79B" transform={`rotate(-30 ${x + 4} ${y + 2})`} />
              <circle cx={x} cy={y} r="4" fill={c} />
              <circle cx={x} cy={y} r="1.5" fill="#fff" />
            </g>
          ))}
        </g>
      )}
      {id === 'gradcap' && (
        <g transform="translate(56 41) rotate(-12)">
          <rect x="-12" y="-9" width="24" height="10" rx="2" fill={INK} />
          <polygon points="-27,-9 0,-18 27,-9 0,0" fill={INK} />
          <path d="M0 -9 L20 -7 L22 6" stroke="#F4A29E" strokeWidth="2" fill="none" />
          <circle cx="22" cy="8" r="2.6" fill="#F4A29E" />
        </g>
      )}
    </g>
  );
}

/** Neck / face accessories. `glasses` and `heart` replace the default study glasses / blush. */
export function AccessoryLayer({ id }) {
  if (!id) return null;
  return (
    <g>
      {id === 'bowtie' && (
        <g>
          <path d="M70 100 L59 93 L59 107 Z" fill="#F4A29E" />
          <path d="M70 100 L81 93 L81 107 Z" fill="#F4A29E" />
          <circle cx="70" cy="100" r="3.4" fill="#E07B75" />
        </g>
      )}
      {id === 'heart' && <path d="M64 89 C58 84 58 79 62 78 C64 77.5 64 79 64 80 C64 79 64 77.5 66 78 C70 79 70 84 64 89 Z" fill="#F4A29E" />}
      {id === 'glasses' && (
        <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round">
          <circle cx="48" cy="70" r="11.5" fill="#F4A29E" fillOpacity="0.15" />
          <path d="M59.5 68 L78 63" />
          <path d="M36.6 69 Q30 67 24 70" />
        </g>
      )}
      {id === 'scarf' && (
        <g>
          <path d="M60 54 C67 51 74 53 78 58 L76 108 C69 110 63 109 58 106 Z" fill="#E35D5B" />
          <path d="M62 60 L76 62 M61 74 L76 76 M60 88 L76 90" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" />
          <path d="M66 104 L61 130 L72 128 L75 106 Z" fill="#D14B49" />
        </g>
      )}
    </g>
  );
}
