// localStorage implementation of the StudyService interface (see ../studyService.js).
// Every method is async on purpose: a Supabase adapter implements the same
// signatures with network calls and nothing in the UI changes.

const STORAGE_KEY = 'blahaj-study:v1';
const SCHEDULE_IMAGE_KEY = 'blahaj-study:schedule-image';
const PROFILE_KEY = 'blahaj-study:profile';

const nowIso = () => new Date().toISOString();
const COLLECTIONS = ['topics', 'notes', 'flashcards', 'formulas', 'problems', 'classes'];

function read() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* corrupted or unavailable storage — start fresh */
  }
  return {};
}

function write(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    /* storage full or blocked — keep running in memory */
  }
}

let cache = null;
const db = () => {
  if (!cache) {
    cache = read();
    for (const c of COLLECTIONS) cache[c] ??= []; // older saves predate some collections
  }
  return cache;
};
const commit = () => write(cache);
const byCreated = (a, b) => a.created_at.localeCompare(b.created_at);

/** Generic CRUD for one collection (mirrors one Postgres table). */
function collection(name, defaults = () => ({})) {
  const rowsFor = (topicId) => (topicId ? db()[name].filter((r) => r.topic_id === topicId) : db()[name]);
  const make = (fields) => {
    const ts = nowIso();
    return { id: crypto.randomUUID(), ...defaults(), ...fields, created_at: ts, updated_at: ts };
  };
  return {
    list: async (topicId) => [...rowsFor(topicId)].sort(byCreated),
    create: async (fields) => {
      const row = make(fields);
      db()[name].push(row);
      commit();
      return row;
    },
    createMany: async (list) => {
      const rows = list.map(make);
      db()[name].push(...rows);
      commit();
      return rows;
    },
    update: async (id, patch) => {
      const row = db()[name].find((r) => r.id === id);
      if (!row) throw new Error(`${name}: not found`);
      Object.assign(row, patch, { updated_at: nowIso() });
      commit();
      return { ...row };
    },
    remove: async (id) => {
      db()[name] = db()[name].filter((r) => r.id !== id);
      commit();
    },
  };
}

const topics = collection('topics', () => ({ emoji: '📘', fish_fed: 0, best_streak: 0, gate_best_streak: 0, match_best_ms: null }));
const notes = collection('notes', () => ({ title: '', content: '', pinned: false }));
const flashcards = collection('flashcards', () => ({ mastered: false, pinned: false }));
// formula: { topic_id, title, latex, variables ("symbol: meaning" per line), notes, pinned }
const formulas = collection('formulas', () => ({ title: '', latex: '', variables: '', notes: '', pinned: false }));
// problem: { topic_id, title, given, prompt, hint, solution, answer, status: 'new'|'solved'|'practice', pinned }
const problems = collection('problems', () => ({ title: '', given: '', prompt: '', hint: '', solution: '', answer: '', status: 'new', pinned: false }));
const classes = collection('classes', () => ({ room: '' }));

const trimCard = (c) => ({ ...c, front: c.front.trim(), back: c.back.trim() });

export const localStorageAdapter = {
  kind: 'local',

  /** True when this device has study data from before an account existed (offered for upload). */
  hasData: () => db().topics.length > 0,

  // ---------- Courses (table: topics) ----------
  listTopics: () => topics.list(),
  createTopic: ({ name, emoji = '📘' }) => topics.create({ name: name.trim(), emoji }),
  updateTopic: (id, patch) => topics.update(id, patch),
  // Mirrors `on delete cascade` foreign keys in Postgres.
  async deleteTopic(id) {
    const d = db();
    d.topics = d.topics.filter((t) => t.id !== id);
    for (const c of ['notes', 'flashcards', 'formulas', 'problems']) d[c] = d[c].filter((r) => r.topic_id !== id);
    commit();
  },

  // ---------- Notes ----------
  listNotes: (topicId) => notes.list(topicId),
  createNote: ({ topic_id, title = '', content = '', pinned = false }) => notes.create({ topic_id, title, content, pinned }),
  updateNote: (id, patch) => notes.update(id, patch),
  deleteNote: (id) => notes.remove(id),

  // ---------- Flashcards ----------
  listFlashcards: (topicId) => flashcards.list(topicId),
  createFlashcard: ({ topic_id, front, back }) => flashcards.create(trimCard({ topic_id, front, back })),
  createFlashcards: (list) => flashcards.createMany(list.map(trimCard)),
  updateFlashcard: (id, patch) => flashcards.update(id, patch),
  deleteFlashcard: (id) => flashcards.remove(id),

  // ---------- Formula vault ----------
  listFormulas: (topicId) => formulas.list(topicId),
  createFormula: (f) => formulas.create(f),
  createFormulas: (list) => formulas.createMany(list),
  updateFormula: (id, patch) => formulas.update(id, patch),
  deleteFormula: (id) => formulas.remove(id),

  // ---------- Practice problems ----------
  listProblems: (topicId) => problems.list(topicId),
  createProblem: (p) => problems.create(p),
  createProblems: (list) => problems.createMany(list),
  updateProblem: (id, patch) => problems.update(id, patch),
  deleteProblem: (id) => problems.remove(id),

  // ---------- Class schedule ----------
  // class: { subject, day (0=Sun … 6=Sat), start 'HH:MM', end 'HH:MM', room }
  async listClasses() {
    return [...db().classes].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  },
  createClasses: (list) =>
    classes.createMany(list.map((c) => ({ subject: c.subject.trim(), day: Number(c.day), start: c.start, end: c.end, room: (c.room ?? '').trim() }))),
  updateClass: (id, patch) => classes.update(id, patch),
  deleteClass: (id) => classes.remove(id),

  async getScheduleImage() {
    try {
      return localStorage.getItem(SCHEDULE_IMAGE_KEY);
    } catch {
      return null;
    }
  },
  async setScheduleImage(dataUrl) {
    try {
      if (dataUrl) localStorage.setItem(SCHEDULE_IMAGE_KEY, dataUrl);
      else localStorage.removeItem(SCHEDULE_IMAGE_KEY);
    } catch {
      throw new Error('That picture is too big to store on this device~ try a smaller screenshot');
    }
  },

  // ---------- Profile (Supabase: profiles table, one row per user) ----------
  // { nickname, program, custom_program, snacks, wardrobe: { top, head, accessory }, notify }
  async getProfile() {
    try {
      return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
    } catch {
      return null;
    }
  },
  async updateProfile(patch) {
    const next = { ...((await this.getProfile()) ?? {}), ...patch, updated_at: nowIso() };
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    return next;
  },
};
