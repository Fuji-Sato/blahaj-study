import { useCallback, useEffect, useRef, useState } from 'react';

export const POMODORO_DURATIONS = { focus: 25 * 60, break: 5 * 60 };

function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [660, 880, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.16;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
    setTimeout(() => ctx.close(), 1200);
  } catch {
    /* audio not available */
  }
}

/**
 * 25/5 Pomodoro timer. Uses an absolute end-timestamp so it stays accurate
 * even when the tab is throttled in the background. When a phase ends it
 * chimes and automatically starts the next one.
 */
export function usePomodoro({ onEvent } = {}) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;
  const [mode, setMode] = useState('focus'); // 'focus' | 'break'
  const [remaining, setRemaining] = useState(POMODORO_DURATIONS.focus);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);
  const endAtRef = useRef(null);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        chime();
        const next = mode === 'focus' ? 'break' : 'focus';
        onEventRef.current?.({ type: 'complete', mode, next });
        if (mode === 'focus') setSessions((s) => s + 1);
        setMode(next);
        setRemaining(POMODORO_DURATIONS[next]);
        endAtRef.current = Date.now() + POMODORO_DURATIONS[next] * 1000;
      }
    }, 250);
    return () => clearInterval(id);
  }, [running, mode]);

  // Show the countdown in the browser tab while running.
  useEffect(() => {
    const base = 'Blåhaj Study';
    if (!running) {
      document.title = base;
      return;
    }
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    document.title = `${mm}:${ss} · ${mode === 'focus' ? 'Focus' : 'Break'} — ${base}`;
  }, [remaining, running, mode]);

  const start = useCallback(() => {
    endAtRef.current = Date.now() + remaining * 1000;
    setRunning(true);
    // `fresh` = a brand-new phase, not resuming after a pause
    onEventRef.current?.({ type: 'start', mode, fresh: remaining === POMODORO_DURATIONS[mode] });
  }, [remaining, mode]);

  const pause = useCallback(() => setRunning(false), []);

  const reset = useCallback(() => {
    setRunning(false);
    setRemaining(POMODORO_DURATIONS[mode]);
  }, [mode]);

  const switchMode = useCallback((next) => {
    setRunning(false);
    setMode(next);
    setRemaining(POMODORO_DURATIONS[next]);
  }, []);

  return {
    mode,
    remaining,
    total: POMODORO_DURATIONS[mode],
    running,
    sessions,
    start,
    pause,
    toggle: running ? pause : start,
    reset,
    switchMode,
  };
}
