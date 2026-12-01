import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PlushBlahaj, SpeechBubble } from './BlahajMascot';
import { cx } from '../utils/helpers';

/*
  Roaming Blåhaj
  ──────────────
  He hangs out all over the page:
    • peek   — half-hidden behind the left/right edge (or the sidebar), head peeking in; tap → he pops out
    • perch  — resting on the top edge of a study card / header
    • glide  — open mid-screen water
    • corner — the four corners
    • near   — next to the active study area ([data-shark-anchor])
    • point  — swims next to a section ([data-guide="…"]) and points at it with his fin while a tip shows

  Safety (he never blocks anything):
    1. Every spot is scored against visible controls (buttons, inputs, tabs, links, switches,
       [data-shark-avoid]) with a margin, *including* where his speech bubble would appear.
       He only stops at score-0 spots; if none exist he tucks into a corner and fades (taps pass through).
    2. He only takes taps (petting) while resting on a clear spot; otherwise pointer-events: none.
    3. Re-checks on scroll / resize / focus; perches re-roam after a scroll (the card moved).
    4. Bubbles + trail are pointer-events: none (only the bubble's ✕ is clickable).
  Movement uses CSS transitions on transform; the bubble trail samples his live position.
*/

const AVOID =
  'button, a[href], input, textarea, select, [role="button"], [role="tab"], [role="radio"], [role="switch"], main h1, [data-shark-avoid]';
const ASPECT = 150 / 230;
const SIDEBAR_W = 288;
const MOBILE_HEADER_H = 60;
const KIND_WEIGHT = { peek: 3, perch: 3, glide: 2, corner: 1.5, near: 2 };
const MAX_TRAIL = 14;

const sizeFor = (vw) => {
  const w = vw < 640 ? 84 : vw < 1024 ? 100 : 112;
  return { w, h: Math.round(w * ASPECT) };
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const intersect = (a, b) => {
  const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return x * y;
};
const weightedPick = (list) => {
  const total = list.reduce((n, c) => n + (KIND_WEIGHT[c.kind] ?? 1), 0);
  let r = Math.random() * total;
  for (const c of list) {
    r -= KIND_WEIGHT[c.kind] ?? 1;
    if (r <= 0) return c;
  }
  return list[list.length - 1];
};

export default function RoamingBlahaj({ mood, bubble, onDismiss, onPet, onPeekPop, badge = null, hidden = false, contextKey }) {
  const rootRef = useRef(null);
  const bodyRef = useRef(null);
  const [size, setSize] = useState(() => sizeFor(window.innerWidth));
  const [pos, setPos] = useState(null);
  const [spot, setSpot] = useState(null); // { kind, id, face, tilt, side }
  const [duration, setDuration] = useState(0);
  const [facing, setFacing] = useState('left'); // the SVG faces left by default
  const [swimming, setSwimming] = useState(false);
  const [faint, setFaint] = useState(false);
  const [point, setPoint] = useState(null); // { rotate } while pointing at a section
  const [trail, setTrail] = useState([]);

  const posRef = useRef(pos);
  const sizeRef = useRef(size);
  const spotRef = useRef(spot);
  const facingRef = useRef(facing);
  const bubbleRef = useRef(bubble);
  const faintRef = useRef(faint);
  const moodRef = useRef(mood);
  const swimRef = useRef(false);
  const lastKind = useRef(null);
  const lastPet = useRef(0);
  const lastShy = useRef(0);
  const pointerRef = useRef(null);
  const arriveTimer = useRef(null);
  const pointingRef = useRef(false); // true from "swim to the target" until the tip ends
  posRef.current = pos;
  sizeRef.current = size;
  spotRef.current = spot;
  facingRef.current = facing;
  bubbleRef.current = bubble;
  faintRef.current = faint;
  moodRef.current = mood;
  swimRef.current = swimming;

  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // ---------- geometry ----------
  const bounds = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const desktop = vw >= 1024;
    return { vw, vh, left: desktop ? SIDEBAR_W : 0, top: desktop ? 0 : MOBILE_HEADER_H, pad: vw < 640 ? 10 : 22 };
  };

  /** The part of a spot that is actually on screen (peeks are half off-screen). */
  const visBox = (c) => {
    const { vw, vh, left, top } = bounds();
    const { w, h } = sizeRef.current;
    return { left: Math.max(c.x, left), right: Math.min(c.x + w, vw), top: Math.max(c.y, top), bottom: Math.min(c.y + h, vh) };
  };

  /** Where the speech bubble would sit for a spot (same maths as the render). */
  const bubbleBox = (c) => {
    const { vw, left, top } = bounds();
    const v = visBox(c);
    const bw = Math.min(256, vw - left - 24);
    const bh = 100;
    const below = v.top < top + 140;
    const anchorRight = (v.left + v.right) / 2 > (left + vw) / 2;
    const bx = anchorRight ? clamp(v.right - bw, left + 8, vw - bw - 8) : clamp(v.left, left + 8, vw - bw - 8);
    const by = below ? v.bottom + 12 : v.top - 12 - bh;
    return { left: bx, top: by, right: bx + bw, bottom: by + bh, below, anchorRight };
  };

  const candidates = () => {
    const { vw, vh, left, top, pad } = bounds();
    const { w, h } = sizeRef.current;
    const list = [
      { kind: 'corner', id: 'br', x: vw - w - pad, y: vh - h - pad },
      { kind: 'corner', id: 'bl', x: left + pad, y: vh - h - pad },
      { kind: 'corner', id: 'tr', x: vw - w - pad, y: top + pad + 6 },
      { kind: 'corner', id: 'tl', x: left + pad, y: top + pad + 6 },
    ];
    // side peeks: head and eyes in, the rest hidden past the edge (or behind the sidebar)
    for (const f of [0.2, 0.34, 0.48, 0.62, 0.76, 0.88]) {
      const y = top + (vh - top) * f - h / 2;
      list.push({ kind: 'peek', id: `pl${f}`, side: 'left', x: left - w * 0.6, y, face: 'right', tilt: -9 });
      list.push({ kind: 'peek', id: `pr${f}`, side: 'right', x: vw - w * 0.4, y, face: 'left', tilt: 9 });
    }
    // perches on the top edge of visible cards
    const cards = [...document.querySelectorAll('main .card')]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > w * 1.4 && r.top > top + h * 0.85 && r.top < vh - h * 0.6)
      .slice(0, 8);
    cards.forEach((r, i) => {
      for (const f of [0.2, 0.8]) {
        list.push({
          kind: 'perch',
          id: `c${i}-${f}`,
          x: clamp(r.left + r.width * f - w / 2, r.left + 4, r.right - w - 4),
          y: r.top - h * 0.74,
          face: f < 0.5 ? 'right' : 'left',
        });
      }
    });
    // free glide points in open water
    const cols = 4;
    const rows = 3;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        if ((i === 0 || i === cols - 1) && (j === 0 || j === rows - 1)) continue;
        list.push({
          kind: 'glide',
          id: `g${i}${j}`,
          x: left + pad + (vw - left - 2 * pad - w) * (i / (cols - 1)),
          y: top + pad + 30 + (vh - top - 2 * pad - h - 30) * (j / (rows - 1)),
        });
      }
    // next to the active study area
    const anchor = document.querySelector('[data-shark-anchor]');
    if (anchor) {
      const r = anchor.getBoundingClientRect();
      if (r.bottom > top && r.top < vh && r.width > 0) {
        const midY = clamp(r.top + r.height / 2 - h / 2, top + pad, vh - h - pad);
        list.push(
          { kind: 'near', id: 'a-right', x: r.right + 14, y: midY },
          { kind: 'near', id: 'a-left', x: r.left - w - 14, y: midY },
          { kind: 'near', id: 'a-below', x: r.right - w - 6, y: r.bottom + 8 },
        );
      }
    }
    return list.filter((c) =>
      c.kind === 'peek' ? c.y >= top + 2 && c.y + h <= vh - 2 : c.x >= left + 2 && c.x + w <= vw - 2 && c.y >= top + 2 && c.y + h <= vh - 2,
    );
  };

  const obstacles = () => {
    const anchor = document.querySelector('[data-shark-anchor]');
    const { vw, vh } = bounds();
    const rects = [];
    document.querySelectorAll(AVOID).forEach((el) => {
      if (rootRef.current?.contains(el) || el.closest('[data-shark-layer]') || el === anchor) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) return;
      rects.push(r);
    });
    return rects;
  };

  const score = (c, rects) => {
    const m = 14; // margin also covers his tilt and idle bobbing
    const v = visBox(c);
    const box = { left: v.left - m, top: v.top - m, right: v.right + m, bottom: v.bottom + m };
    let s = 0;
    for (const r of rects) s += intersect(box, r);
    if (bubbleRef.current) {
      const bb = bubbleBox(c);
      for (const r of rects) s += intersect(bb, r) * 0.5;
    }
    const p = pointerRef.current;
    if (p && Date.now() - p.t < 1500 && p.x > box.left - 40 && p.x < box.right + 40 && p.y > box.top - 40 && p.y < box.bottom + 40) s += 1e6;
    return s;
  };

  /** Direction + lean toward a target element. Left-facing raises his nose with a positive rotate. */
  const aimAt = (el, from = posRef.current) => {
    const r = el.getBoundingClientRect();
    const { w, h } = sizeRef.current;
    const dx = r.left + r.width / 2 - (from.x + w / 2);
    const dy = r.top + r.height / 2 - (from.y + h / 2);
    const face = dx >= 0 ? 'right' : 'left';
    const angle = clamp((Math.atan2(dy, Math.max(20, Math.abs(dx))) * 180) / Math.PI, -32, 32);
    return { face, rotate: face === 'left' ? -angle : angle };
  };

  // ---------- movement ----------
  const moveTo = useCallback(
    (c, { instant = false, onArrive } = {}) => {
      const cur = posRef.current;
      setFaint(c.score > 0);
      lastKind.current = c.kind;
      clearTimeout(arriveTimer.current);
      if (!cur || instant) {
        setDuration(0);
        setPos({ x: c.x, y: c.y });
        setSpot(c);
        if (c.face) setFacing(c.face);
        onArrive?.(c);
        return;
      }
      const dx = c.x - cur.x;
      const dist = Math.hypot(dx, c.y - cur.y);
      if (dist < 4) {
        setSpot(c);
        if (c.face) setFacing(c.face);
        onArrive?.(c);
        return;
      }
      if (Math.abs(dx) > 8) setFacing(dx > 0 ? 'right' : 'left'); // face the way he swims
      const ms = reduced ? 0 : clamp(dist * 2.2, 800, 2600);
      setDuration(ms);
      setPos({ x: c.x, y: c.y });
      setSpot({ ...c, travelling: true });
      setPoint(null);
      setSwimming(ms > 0);
      arriveTimer.current = setTimeout(() => {
        setSwimming(false);
        setSpot(c);
        if (c.face) setFacing(c.face); // e.g. turn around to peek at you
        onArrive?.(c);
      }, ms);
    },
    [reduced],
  );

  /**
   * roam   → a different clear spot, weighted by kind, avoiding the same kind twice in a row
   * arrive → a clear spot near the study area if there is one
   * fix    → stay if still clear, else the nearest clear spot
   * popout → nearest clear spot that isn't a peek (tapped while peeking)
   */
  const relocate = useCallback(
    (mode, opts) => {
      if ((mode === 'roam' || mode === 'arrive') && pointingRef.current) return; // busy pointing at something
      const rects = obstacles();
      const scored = candidates().map((c) => ({ ...c, score: score(c, rects) }));
      if (!scored.length) return;
      const free = scored.filter((c) => c.score === 0);
      const cur = posRef.current;
      const dist = (c) => (cur ? Math.hypot(c.x - cur.x, c.y - cur.y) : 0);

      if (mode === 'roam' || mode === 'arrive') {
        const away = free.filter((c) => dist(c) > 60);
        if (mode === 'arrive') {
          const near = away.filter((c) => c.kind === 'near' || c.kind === 'perch');
          if (near.length) return moveTo(near.sort((a, b) => dist(a) - dist(b))[0], opts);
        }
        const fresh = away.filter((c) => c.kind !== lastKind.current);
        const pool = fresh.length ? fresh : away;
        if (pool.length) return moveTo(weightedPick(pool), opts);
      }
      if (mode === 'popout') {
        const out = free.filter((c) => c.kind !== 'peek').sort((a, b) => dist(a) - dist(b));
        if (out.length) return moveTo(out[0], opts);
      }
      if (cur && mode !== 'init' && spotRef.current) {
        const here = score({ ...spotRef.current, x: cur.x, y: cur.y }, rects);
        if (here === 0) return setFaint(false);
      }
      if (free.length) return moveTo(free.sort((a, b) => dist(a) - dist(b))[0], opts);
      const corners = scored.filter((c) => c.id === 'br' || c.id === 'bl');
      moveTo((corners.length ? corners : scored).sort((a, b) => a.score - b.score)[0], opts);
    },
    [moveTo], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** Swim next to a section and point at it. */
  const pointAt = useCallback(
    (el) => {
      const { vw, vh, left, top } = bounds();
      const { w, h } = sizeRef.current;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const rects = obstacles();
      const spots = [
        { x: r.right + 14, y: cy - h / 2 },
        { x: r.left - w - 14, y: cy - h / 2 },
        { x: cx - w / 2, y: r.bottom + 12 },
        { x: cx - w / 2, y: r.top - h - 10 },
        { x: r.right - w * 0.3, y: r.bottom + 10 },
        { x: r.left - w * 0.7, y: r.bottom + 10 },
        { x: r.right - w * 0.3, y: r.top - h - 6 },
        // perched right on the target's top edge, pointing down into it
        { x: r.left + 8, y: r.top - h * 0.74 },
        { x: r.right - w - 8, y: r.top - h * 0.74 },
        { x: cx - w / 2, y: r.top - h * 0.74 },
      ]
        .map((c, i) => ({ ...c, kind: 'point', id: `pt${i}` }))
        .filter((c) => c.x >= left + 2 && c.x + w <= vw - 2 && c.y >= top + 2 && c.y + h <= vh - 2)
        .map((c) => ({ ...c, score: score(c, rects) }))
        .filter((c) => c.score === 0);
      const cur = posRef.current;
      const best = spots.sort((a, b) => Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y))[0];
      pointingRef.current = true;
      const finish = (c) => {
        const aim = aimAt(el, { x: c.x, y: c.y });
        setFacing(aim.face);
        setPoint({ rotate: aim.rotate });
      };
      if (best) moveTo(best, { onArrive: finish });
      else finish(cur); // nowhere clear nearby: point from where he is
    },
    [moveTo], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---------- lifecycle ----------
  useLayoutEffect(() => {
    const { vw, vh, pad } = bounds();
    const { w, h } = sizeRef.current;
    setPos({ x: vw - w - pad, y: vh - h - pad });
    setSpot({ kind: 'corner', id: 'br' });
    const t = setTimeout(() => relocate('init', { instant: true }), 60);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // playful wandering every ~9–15 s (not while napping, pointing, being petted, or hidden)
  useEffect(() => {
    if (hidden || reduced) return undefined;
    let t;
    const loop = () => {
      t = setTimeout(() => {
        const busy =
          moodRef.current === 'sleepy' ||
          Date.now() - lastPet.current < 9000 ||
          bubbleRef.current?.target ||
          swimRef.current ||
          document.visibilityState !== 'visible';
        if (!busy) relocate('roam');
        loop();
      }, 9000 + Math.random() * 6000);
    };
    loop();
    return () => clearTimeout(t);
  }, [hidden, reduced, relocate]);

  useEffect(() => {
    const t = setTimeout(() => relocate('arrive'), 450);
    return () => clearTimeout(t);
  }, [contextKey, relocate]);

  // new message → point at its target, or just make sure the bubble has room
  useEffect(() => {
    if (!bubble) {
      pointingRef.current = false;
      setPoint(null);
      if (spotRef.current?.face) setFacing(spotRef.current.face);
      return undefined;
    }
    const t = setTimeout(() => {
      const el = bubble.target && document.querySelector(`[data-guide="${bubble.target}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        const { vh } = bounds();
        if (r.bottom > 0 && r.top < vh && r.width > 0) pointAt(el);
        else {
          pointingRef.current = true;
          const aim = aimAt(el); // off-screen: lean toward it from here
          setFacing(aim.face);
          setPoint({ rotate: aim.rotate });
        }
      } else relocate('fix');
    }, 120);
    return () => clearTimeout(t);
  }, [bubble?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let t;
    const onScroll = () => {
      clearTimeout(t);
      // perches belong to a card that just moved; everything else only moves if now in the way
      t = setTimeout(() => relocate(spotRef.current?.kind === 'perch' || spotRef.current?.kind === 'point' ? 'roam' : 'fix'), 200);
    };
    const onResize = () => {
      setSize(sizeFor(window.innerWidth));
      clearTimeout(t);
      t = setTimeout(() => relocate('fix', { instant: true }), 120);
    };
    const onFocus = () => setTimeout(() => relocate('fix'), 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('focusin', onFocus);
    return () => {
      clearTimeout(t);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('focusin', onFocus);
    };
  }, [relocate]);

  // a tap that went *through* him (only while faint) → he scoots away
  useEffect(() => {
    const onDown = (e) => {
      const cur = posRef.current;
      if (!cur || !faintRef.current) return;
      const { w, h } = sizeRef.current;
      if (e.clientX > cur.x - 24 && e.clientX < cur.x + w + 24 && e.clientY > cur.y - 24 && e.clientY < cur.y + h + 24) {
        if (Date.now() - lastShy.current < 1200) return;
        lastShy.current = Date.now();
        pointerRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
        relocate('fix');
      }
    };
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onDown);
  }, [relocate]);

  // bubble trail while swimming: sample his live (transitioning) position, spawn behind the tail
  useEffect(() => {
    if (!swimming || hidden || reduced) return undefined;
    const id = setInterval(() => {
      const el = bodyRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const tailX = facingRef.current === 'left' ? r.right - r.width * 0.08 : r.left + r.width * 0.08;
      const b = {
        id: `${Date.now()}-${Math.random()}`,
        x: tailX + (Math.random() - 0.5) * 8,
        y: r.top + r.height * (0.42 + Math.random() * 0.12),
        s: 4 + Math.random() * 6,
        dx: (Math.random() - 0.5) * 18,
      };
      setTrail((t) => (t.length >= MAX_TRAIL ? [...t.slice(1), b] : [...t, b]));
    }, 120);
    return () => clearInterval(id);
  }, [swimming, hidden, reduced]);

  // window.dispatchEvent(new Event('blahaj:roam')) → swim somewhere new right now
  useEffect(() => {
    const go = () => relocate('roam');
    window.addEventListener('blahaj:roam', go);
    return () => window.removeEventListener('blahaj:roam', go);
  }, [relocate]);

  useEffect(() => () => clearTimeout(arriveTimer.current), []);

  if (!pos) return null;

  const { vw, vh } = bounds();
  const behindSidebar = spot?.kind === 'peek' && spot.side === 'left' && vw >= 1024;
  const resting = !swimming && !hidden;
  const interactive = resting && !faint;
  const tilt = point ? point.rotate : !swimming && spot?.tilt ? spot.tilt : 0;
  const bb = bubble && resting ? bubbleBox({ x: pos.x, y: pos.y }) : null;
  const vis = visBox({ x: pos.x, y: pos.y });

  const handlePet = (r) => {
    lastPet.current = Date.now();
    if (spotRef.current?.kind === 'peek') {
      setTimeout(() => relocate('popout'), 200); // pops out of hiding, happily
      onPeekPop?.();
    } else onPet?.(r);
  };

  return (
    <>
      {/* the shark */}
      <div
        ref={rootRef}
        className={cx('pointer-events-none fixed left-0 top-0', behindSidebar ? 'z-[29]' : 'z-30')}
        style={{
          width: size.w,
          transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
          transition: `transform ${duration}ms cubic-bezier(.45,.05,.3,1), opacity 300ms ease`,
          opacity: hidden ? 0 : 1,
          visibility: hidden ? 'hidden' : 'visible',
        }}
        aria-hidden={hidden}
        data-spot={spot?.travelling ? 'travelling' : spot?.kind}
        data-facing={facing}
        data-pointing={point ? 'yes' : 'no'}
      >
        <div ref={bodyRef} style={{ transform: `rotate(${tilt}deg)`, transition: 'transform 450ms cubic-bezier(.3,.7,.4,1)' }}>
          <div style={{ transform: facing === 'right' ? 'scaleX(-1)' : 'none', transition: 'transform 320ms ease' }}>
            <div style={{ opacity: faint ? 0.4 : 1, transition: 'opacity 300ms ease' }}>
              <PlushBlahaj
                mood={point && mood === 'sleepy' ? 'idle' : mood}
                swimming={swimming}
                pointing={!!point && resting}
                interactive={interactive}
                onPet={handlePet}
                label={spot?.kind === 'peek' ? 'Blåhaj is peeking! Tap him' : 'Pet Blåhaj'}
                className={interactive ? 'pointer-events-auto' : ''}
              />
            </div>
          </div>
        </div>
      </div>

      {/* bubble trail */}
      <div className="pointer-events-none fixed inset-0 z-[28] overflow-hidden" aria-hidden="true" data-shark-layer>
        {trail.map((b) => (
          <span
            key={b.id}
            onAnimationEnd={() => setTrail((t) => t.filter((x) => x.id !== b.id))}
            className="absolute animate-bubble-rise rounded-full border border-white/80 bg-white/30"
            style={{
              left: b.x,
              top: b.y,
              width: b.s,
              height: b.s,
              '--dx': `${b.dx}px`,
              boxShadow: 'inset -1px -1px 2px rgba(91,124,153,.25), inset 1px 1px 1px rgba(255,255,255,.9)',
            }}
          />
        ))}
      </div>

      {/* speech bubble (appears once he has arrived) */}
      {bb && (
        <div
          className="pointer-events-none fixed z-30 w-max max-w-[min(16rem,calc(100vw-1.5rem))]"
          style={{
            left: bb.anchorRight ? undefined : bb.left,
            right: bb.anchorRight ? vw - bb.right : undefined,
            top: bb.below ? bb.top : undefined,
            bottom: bb.below ? undefined : vh - bb.bottom,
          }}
          data-shark-layer
        >
          <SpeechBubble text={bubble.text} kind={bubble.kind} onDismiss={onDismiss} tail={`${bb.below ? 'top' : 'bottom'}-${bb.anchorRight ? 'right' : 'left'}`} compact />
        </div>
      )}

      {/* class badge when he isn't talking */}
      {badge && !bubble && resting && (
        <div
          className="pointer-events-none fixed z-30 whitespace-nowrap"
          style={{ left: clamp(vis.left, 8, vw - 180), top: Math.max(8, vis.top - 26) }}
          data-shark-layer
        >
          {badge}
        </div>
      )}
    </>
  );
}
