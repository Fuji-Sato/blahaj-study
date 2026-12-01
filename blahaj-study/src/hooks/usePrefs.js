import { useCallback, useState } from 'react';

const KEY = 'blahaj-study:prefs';

const reducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

// Device-level UI preferences (not study data), so they stay in localStorage.
const DEFAULTS = () => ({
  roam: !reducedMotion(), // roaming shark on unless the OS asks for less motion
  tips: true, // contextual guide tips
  program: null, // id from data/programs.js — null means "show onboarding"
  customProgram: '', // label when program === 'custom'
});

export function usePrefs() {
  const [prefs, setPrefs] = useState(() => {
    try {
      return { ...DEFAULTS(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    } catch {
      return DEFAULTS();
    }
  });

  // setPref('roam', true) or setPref({ program: 'cs', customProgram: '' })
  const setPref = useCallback((key, value) => {
    setPrefs((prev) => {
      const next = typeof key === 'object' ? { ...prev, ...key } : { ...prev, [key]: value };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return [prefs, setPref];
}
