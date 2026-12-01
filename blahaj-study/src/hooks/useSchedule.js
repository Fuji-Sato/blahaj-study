import { useCallback, useEffect, useMemo, useState } from 'react';
import { studyService } from '../services/studyService';

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export function formatTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** Ticks every `ms` so time-based UI (class reminders) stays fresh. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Class schedule data + "what's on now / next" for reminders. */
export function useSchedule() {
  const [classes, setClasses] = useState([]);
  const [image, setImageState] = useState(null);
  const now = useNow(30000);

  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    const onChange = () => setReloadKey((k) => k + 1);
    window.addEventListener('blahaj:data-changed', onChange);
    return () => window.removeEventListener('blahaj:data-changed', onChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [list, img] = await Promise.all([studyService.listClasses(), studyService.getScheduleImage()]);
        if (cancelled) return;
        setClasses(list);
        setImageState(img);
      } catch (e) {
        console.error(e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const sortList = (list) => [...list].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));

  const addClasses = useCallback(async (list) => {
    const rows = await studyService.createClasses(list);
    setClasses((prev) => sortList([...prev, ...rows]));
    return rows;
  }, []);

  const updateClass = useCallback(async (id, patch) => {
    setClasses((prev) => sortList(prev.map((c) => (c.id === id ? { ...c, ...patch } : c))));
    // the cloud backend may split a multi-day row and hand back a new id
    const saved = await studyService.updateClass(id, patch);
    if (saved && saved.id !== id) setClasses((prev) => sortList(prev.map((c) => (c.id === id ? saved : c))));
  }, []);

  const deleteClass = useCallback(async (id) => {
    setClasses((prev) => prev.filter((c) => c.id !== id));
    await studyService.deleteClass(id);
  }, []);

  const setImage = useCallback(async (dataUrl) => {
    await studyService.setScheduleImage(dataUrl);
    setImageState(dataUrl);
  }, []);

  // today's status
  const status = useMemo(() => {
    const day = now.getDay();
    const mins = now.getHours() * 60 + now.getMinutes();
    const today = classes.filter((c) => c.day === day);
    const active = today.find((c) => toMin(c.start) <= mins && mins < toMin(c.end)) ?? null;
    const upcoming = today
      .filter((c) => toMin(c.start) > mins)
      .sort((a, b) => a.start.localeCompare(b.start))[0] ?? null;
    return {
      today,
      active,
      activeLeft: active ? toMin(active.end) - mins : null,
      next: upcoming,
      nextIn: upcoming ? toMin(upcoming.start) - mins : null, // minutes until it starts
    };
  }, [classes, now]);

  return { classes, image, addClasses, updateClass, deleteClass, setImage, now, ...status };
}
