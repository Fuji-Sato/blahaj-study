// Single switch-point for the data backend.
//
// StudyService interface (all methods async). "Courses" are rows in `topics`.
//   Courses     listTopics() · createTopic({ name, emoji }) · updateTopic(id, patch) · deleteTopic(id) [cascades]
//   Notes       listNotes(topicId?) · createNote({ topic_id, title, content, pinned }) · updateNote · deleteNote
//   Flashcards  listFlashcards(topicId?) · createFlashcard({ topic_id, front, back }) · createFlashcards([…])
//               updateFlashcard(id, patch) · deleteFlashcard(id)            (patch: mastered, pinned, front, back)
//   Formulas    listFormulas(topicId?) · createFormula({ topic_id, title, latex, variables, notes, pinned })
//               createFormulas([…]) · updateFormula · deleteFormula
//   Problems    listProblems(topicId?) · createProblem({ topic_id, title, given, prompt, hint, solution, answer, status })
//               createProblems([…]) · updateProblem · deleteProblem       (status: 'new' | 'solved' | 'practice')
//   Schedule    listClasses() · createClasses([{ subject, day, start, end, room }]) · updateClass · deleteClass
//               getScheduleImage() · setScheduleImage(dataUrl | null)
//   Profile     getProfile() · updateProfile(patch)   { nickname, program, custom_program, snacks, wardrobe, notify }
//
// Backends:
//   • localStorageAdapter — on-device only (no account, or Supabase env vars not set)
//   • createSupabaseAdapter(client, user) — cloud, local-first with an offline outbox
// Root.jsx picks one with setBackend() before <App> mounts. Hooks always call `studyService.x()`,
// which resolves to the current backend at call time.

import { localStorageAdapter } from './storage/localStorageAdapter';
import { syncStatus } from './syncStatus';

let backend = localStorageAdapter;

export function setBackend(next) {
  if (backend === next) return;
  backend = next;
  if (next.kind !== 'cloud') syncStatus.set({ mode: 'local', pending: 0, offline: false, error: null });
}
export const getBackend = () => backend;

export const studyService = new Proxy({}, { get: (_, key) => backend[key] });
