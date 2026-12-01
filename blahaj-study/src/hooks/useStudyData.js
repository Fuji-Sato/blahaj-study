import { useCallback, useEffect, useMemo, useState } from 'react';
import { studyService } from '../services/studyService';

const ACTIVE_TOPIC_KEY = 'blahaj-study:active-topic';

const loadActiveTopic = () => {
  try {
    return localStorage.getItem(ACTIVE_TOPIC_KEY);
  } catch {
    return null;
  }
};
const saveActiveTopic = (id) => {
  try {
    id ? localStorage.setItem(ACTIVE_TOPIC_KEY, id) : localStorage.removeItem(ACTIVE_TOPIC_KEY);
  } catch {
    /* ignore */
  }
};

const byPinnedThenUpdated = (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updated_at.localeCompare(a.updated_at);

/**
 * All study data + mutations. Components never talk to storage directly.
 * Updates are optimistic: React state first, then persisted through `studyService`.
 *
 * "Courses" live in the `topics` table (one row per course).
 */
export function useStudyData() {
  const [topics, setTopics] = useState([]);
  const [notes, setNotes] = useState([]);
  const [flashcards, setFlashcards] = useState([]);
  const [formulas, setFormulas] = useState([]);
  const [problems, setProblems] = useState([]);
  const [activeTopicId, setActiveTopicIdState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [reloadKey, setReloadKey] = useState(0);
  // another device changed something (cloud adapter re-fetched) → reload everything
  useEffect(() => {
    const onChange = () => setReloadKey((k) => k + 1);
    window.addEventListener('blahaj:data-changed', onChange);
    return () => window.removeEventListener('blahaj:data-changed', onChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [t, n, c, f, p] = await Promise.all([
          studyService.listTopics(),
          studyService.listNotes(),
          studyService.listFlashcards(),
          studyService.listFormulas(),
          studyService.listProblems(),
        ]);
        if (cancelled) return;
        setTopics(t);
        setNotes(n);
        setFlashcards(c);
        setFormulas(f);
        setProblems(p);
        const saved = loadActiveTopic();
        setActiveTopicIdState((cur) => (t.some((x) => x.id === cur) ? cur : t.some((x) => x.id === saved) ? saved : t[0]?.id ?? null));
      } catch (e) {
        if (!cancelled) setError(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const setActiveTopicId = useCallback((id) => {
    setActiveTopicIdState(id);
    saveActiveTopic(id);
  }, []);

  const report = useCallback((e) => {
    console.error(e);
    setError(e);
  }, []);

  /** Builds optimistic update/delete helpers for one list. */
  const crud = (setter, updateFn, deleteFn) => ({
    update: async (id, patch) => {
      const updated_at = new Date().toISOString();
      setter((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch, updated_at } : x)));
      try {
        await updateFn(id, patch);
      } catch (e) {
        report(e);
      }
    },
    remove: async (id) => {
      setter((prev) => prev.filter((x) => x.id !== id));
      try {
        await deleteFn(id);
      } catch (e) {
        report(e);
      }
    },
  });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const noteOps = useMemo(() => crud(setNotes, studyService.updateNote, studyService.deleteNote), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cardOps = useMemo(() => crud(setFlashcards, studyService.updateFlashcard, studyService.deleteFlashcard), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const formulaOps = useMemo(() => crud(setFormulas, studyService.updateFormula, studyService.deleteFormula), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const problemOps = useMemo(() => crud(setProblems, studyService.updateProblem, studyService.deleteProblem), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const topicOps = useMemo(() => crud(setTopics, studyService.updateTopic, () => {}), []);

  // ---------- courses ----------
  const createTopic = useCallback(
    async (name, emoji) => {
      const topic = await studyService.createTopic({ name, emoji });
      setTopics((prev) => [...prev, topic]);
      setActiveTopicId(topic.id);
      return topic;
    },
    [setActiveTopicId],
  );

  const deleteTopic = useCallback(
    async (id) => {
      const remaining = topics.filter((t) => t.id !== id);
      setTopics(remaining);
      for (const setter of [setNotes, setFlashcards, setFormulas, setProblems]) setter((prev) => prev.filter((x) => x.topic_id !== id));
      if (activeTopicId === id) setActiveTopicId(remaining[0]?.id ?? null);
      try {
        await studyService.deleteTopic(id);
      } catch (e) {
        report(e);
      }
    },
    [topics, activeTopicId, setActiveTopicId, report],
  );

  /**
   * Starter courses for a program (data/programs.js). Uses the same service calls
   * as manual creation, so this works unchanged against Supabase.
   */
  const createStarterCourses = useCallback(
    async (courses) => {
      let first = null;
      for (const course of courses) {
        const topic = await studyService.createTopic({ name: course.name, emoji: course.emoji });
        first ??= topic;
        const tid = topic.id;
        const [cards, fs, ps] = await Promise.all([
          studyService.createFlashcards((course.cards ?? []).map((c) => ({ topic_id: tid, ...c }))),
          studyService.createFormulas((course.formulas ?? []).map((f) => ({ topic_id: tid, ...f }))),
          studyService.createProblems((course.problems ?? []).map((p) => ({ topic_id: tid, status: 'new', ...p }))),
        ]);
        const ns = [];
        for (const n of course.notes ?? []) ns.push(await studyService.createNote({ topic_id: tid, ...n }));
        setTopics((prev) => [...prev, topic]);
        setFlashcards((prev) => [...prev, ...cards]);
        setFormulas((prev) => [...prev, ...fs]);
        setProblems((prev) => [...prev, ...ps]);
        setNotes((prev) => [...prev, ...ns]);
      }
      if (first) setActiveTopicId(first.id);
      return first;
    },
    [setActiveTopicId],
  );

  // ---------- creators ----------
  const createNote = useCallback(async (topicId, fields = {}) => {
    const note = await studyService.createNote({ topic_id: topicId, ...fields });
    setNotes((prev) => [...prev, note]);
    return note;
  }, []);

  const createFlashcard = useCallback(async (topicId, front, back) => {
    const card = await studyService.createFlashcard({ topic_id: topicId, front, back });
    setFlashcards((prev) => [...prev, card]);
    return card;
  }, []);

  const createFormula = useCallback(async (topicId, fields) => {
    const f = await studyService.createFormula({ topic_id: topicId, ...fields });
    setFormulas((prev) => [...prev, f]);
    return f;
  }, []);

  const createProblem = useCallback(async (topicId, fields) => {
    const p = await studyService.createProblem({ topic_id: topicId, status: 'new', ...fields });
    setProblems((prev) => [...prev, p]);
    return p;
  }, []);

  /** One-tap import: bulk-add cards and notes to a course (creating it if needed). */
  const importDrafts = useCallback(
    async ({ topicId, newTopicName, cards = [], notes: noteDrafts = [] }) => {
      let tid = topicId;
      if (!tid) {
        const topic = await studyService.createTopic({ name: newTopicName || 'Imported', emoji: '📥' });
        setTopics((prev) => [...prev, topic]);
        tid = topic.id;
      }
      const newCards = cards.length
        ? await studyService.createFlashcards(cards.map((c) => ({ topic_id: tid, front: c.front, back: c.back })))
        : [];
      const newNotes = [];
      for (const n of noteDrafts) newNotes.push(await studyService.createNote({ topic_id: tid, title: n.title, content: n.content }));
      setFlashcards((prev) => [...prev, ...newCards]);
      setNotes((prev) => [...prev, ...newNotes]);
      setActiveTopicId(tid);
      return { topicId: tid, cards: newCards.length, notes: newNotes.length };
    },
    [setActiveTopicId],
  );

  // ---------- derived ----------
  const activeTopic = useMemo(() => topics.find((t) => t.id === activeTopicId) ?? null, [topics, activeTopicId]);
  const inTopic = (list) => list.filter((x) => x.topic_id === activeTopicId);
  const topicNotes = useMemo(() => inTopic(notes).sort(byPinnedThenUpdated), [notes, activeTopicId]); // eslint-disable-line react-hooks/exhaustive-deps
  const topicCards = useMemo(() => inTopic(flashcards), [flashcards, activeTopicId]); // eslint-disable-line react-hooks/exhaustive-deps
  const topicFormulas = useMemo(
    () => inTopic(formulas).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || a.created_at.localeCompare(b.created_at)),
    [formulas, activeTopicId], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const topicProblems = useMemo(
    () => inTopic(problems).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || a.created_at.localeCompare(b.created_at)),
    [problems, activeTopicId], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const countsByTopic = useMemo(() => {
    const counts = {};
    for (const t of topics) counts[t.id] = { notes: 0, cards: 0, mastered: 0, formulas: 0, problems: 0, solved: 0 };
    const bump = (list, key, extra) => {
      for (const x of list) {
        const c = counts[x.topic_id];
        if (!c) continue;
        c[key]++;
        if (extra) extra(c, x);
      }
    };
    bump(notes, 'notes');
    bump(flashcards, 'cards', (c, x) => x.mastered && c.mastered++);
    bump(formulas, 'formulas');
    bump(problems, 'problems', (c, x) => x.status === 'solved' && c.solved++);
    return counts;
  }, [topics, notes, flashcards, formulas, problems]);

  return {
    loading,
    error,
    clearError: () => setError(null),
    // everything (used by Chat with Blåhaj)
    topics,
    notes,
    flashcards,
    formulas,
    problems,
    // active course
    activeTopic,
    activeTopicId,
    setActiveTopicId,
    topicNotes,
    topicCards,
    topicFormulas,
    topicProblems,
    countsByTopic,
    // courses
    createTopic,
    updateTopic: topicOps.update,
    deleteTopic,
    createStarterCourses,
    importDrafts,
    // items
    createNote,
    updateNote: noteOps.update,
    deleteNote: noteOps.remove,
    createFlashcard,
    updateFlashcard: cardOps.update,
    deleteFlashcard: cardOps.remove,
    createFormula,
    updateFormula: formulaOps.update,
    deleteFormula: formulaOps.remove,
    createProblem,
    updateProblem: problemOps.update,
    deleteProblem: problemOps.remove,
  };
}
