import { useCallback, useEffect, useRef, useState } from 'react';
import { studyService } from '../services/studyService';
import { ITEMS, STARTER_ITEMS } from '../data/wardrobe';

const FREE_ITEMS = ITEMS.filter((i) => i.cost === 0).map((i) => i.id);
const unlockedFor = (snacks, current = []) => [...new Set([...FREE_ITEMS, ...current, ...ITEMS.filter((i) => i.cost <= snacks).map((i) => i.id)])];

// Profile = things that should follow the *account* (Supabase: `profiles` table):
// nickname, program, snacks earned, wardrobe, notification opt-in.
const DEFAULT_PROFILE = {
  nickname: '',
  program: null, // null → show onboarding
  custom_program: '',
  snacks: 0,
  unlocked_items: FREE_ITEMS,
  wardrobe: { top: STARTER_ITEMS.top, head: null, accessory: null },
  notify: false,
};

export function useProfile() {
  const [profile, setProfile] = useState(null);
  const snacksRef = useRef(0);
  const unlockedRef = useRef(FREE_ITEMS);
  snacksRef.current = profile?.snacks ?? 0;
  unlockedRef.current = profile?.unlocked_items ?? FREE_ITEMS;

  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    const onChange = () => setReloadKey((k) => k + 1);
    window.addEventListener('blahaj:data-changed', onChange);
    return () => window.removeEventListener('blahaj:data-changed', onChange);
  }, []);

  useEffect(() => {
    (async () => {
      let p = null;
      try {
        p = await studyService.getProfile();
        if (!p) {
          // first run on this backend: migrate older device-only prefs (program lived there before)
          let legacy = {};
          try {
            legacy = JSON.parse(localStorage.getItem('blahaj-study:prefs') || '{}');
          } catch {
            /* ignore */
          }
          p = await studyService.updateProfile({
            ...DEFAULT_PROFILE,
            program: studyService.kind === 'local' ? legacy.program ?? null : null,
            custom_program: studyService.kind === 'local' ? legacy.customProgram ?? '' : '',
          });
        }
      } catch (e) {
        console.error(e);
        p = p ?? DEFAULT_PROFILE; // never leave the app stuck on the loading screen
      }
      setProfile({
        ...DEFAULT_PROFILE,
        ...p,
        unlocked_items: unlockedFor(p.snacks ?? 0, p.unlocked_items),
        wardrobe: { ...DEFAULT_PROFILE.wardrobe, ...(p.wardrobe ?? {}) },
      });
    })();
  }, [reloadKey]);

  const updateProfile = useCallback(async (patch) => {
    setProfile((prev) => ({ ...prev, ...patch }));
    await studyService.updateProfile(patch);
  }, []);

  /** Award study snacks (every fish fed in any game). Functional update avoids lost increments. */
  const addSnacks = useCallback(async (n = 1) => {
    snacksRef.current += n; // ref keeps rapid back-to-back awards from losing increments
    const total = snacksRef.current;
    const unlocked = unlockedFor(total, unlockedRef.current);
    const newlyUnlocked = unlocked.length !== unlockedRef.current.length;
    unlockedRef.current = unlocked;
    setProfile((prev) => ({ ...prev, snacks: total, unlocked_items: unlocked }));
    await studyService.updateProfile(newlyUnlocked ? { snacks: total, unlocked_items: unlocked } : { snacks: total });
  }, []);

  return { profile, loading: profile === null, updateProfile, addSnacks };
}
