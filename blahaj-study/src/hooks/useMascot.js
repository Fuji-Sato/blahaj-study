import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { voice } from '../utils/voice';

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

/**
 * Mascot brain.
 *
 * mood  = short-lived bubble mood (e.g. 'happy' after a right answer) ?? baseMood (Pomodoro-driven)
 * bubble = what Blåhaj is saying right now, or null. Three kinds, newest wins:
 *   - 'reaction' : feedback to an action (2–3 s)
 *   - 'guide'    : contextual study tip (≈7 s, rate-limited per key, can be turned off)
 *   - 'chatter'  : occasional idle encouragement (only when `chatter` is on)
 * idleMessage = rotating fallback line for places that always show a bubble (docked mode).
 */
export function useMascot(baseMood, { tips = true, chatter = false } = {}) {
  const [bubble, setBubble] = useState(null);
  const [tick, setTick] = useState(0);
  const timer = useRef(null);
  const lastShown = useRef(new Map());
  const tipsRef = useRef(tips);
  const bubbleRef = useRef(bubble);
  const baseRef = useRef(baseMood);
  tipsRef.current = tips;
  bubbleRef.current = bubble;
  baseRef.current = baseMood;

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 18000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const idleMessage = useMemo(() => voice(baseMood), [baseMood, tick]);

  // target: optional data-guide name of a section Blåhaj should point at while talking
  const say = useCallback((text, { mood = null, duration = 4000, kind = 'reaction', target = null } = {}) => {
    if (!text) return;
    clearTimeout(timer.current);
    const id = `${Date.now()}-${Math.random()}`;
    setBubble({ id, text, mood, kind, target });
    timer.current = setTimeout(() => setBubble((b) => (b?.id === id ? null : b)), duration);
  }, []);

  /** react('happy', 'Nice!') — or react(null, 'msg') to talk without changing mood. */
  const react = useCallback(
    (mood, message, ms = 2600) =>
      say(message ?? (mood ? voice(mood) : ''), { mood, duration: ms, kind: 'reaction' }),
    [say],
  );

  /**
   * guide('notes-tip', 'Box your formulas!') — contextual tip. The same key won't
   * repeat within `cooldown` ms, so switching tabs back and forth stays quiet.
   */
  const guide = useCallback(
    (key, text, { cooldown = 3 * 60 * 1000, duration = 7000, target = null } = {}) => {
      if (!tipsRef.current) return;
      const last = lastShown.current.get(key);
      if (last && Date.now() - last < cooldown) return;
      lastShown.current.set(key, Date.now());
      // pointing tips get a little extra time: he swims over first
      say(text, { duration: target ? duration + 1500 : duration, kind: 'guide', target });
    },
    [say],
  );

  const dismiss = useCallback(() => {
    clearTimeout(timer.current);
    setBubble(null);
  }, []);

  // Occasional idle chatter for the roaming shark (who otherwise stays quiet).
  useEffect(() => {
    if (!chatter || !tips) return undefined;
    const id = setInterval(() => {
      if (!bubbleRef.current) say(voice(baseRef.current), { duration: 5000, kind: 'chatter' });
    }, 50000);
    return () => clearInterval(id);
  }, [chatter, tips, say]);

  return {
    mood: bubble?.mood ?? baseMood,
    bubble,
    idleMessage,
    say,
    react,
    guide,
    dismiss,
  };
}
