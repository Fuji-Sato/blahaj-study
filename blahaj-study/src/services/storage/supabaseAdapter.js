// Supabase implementation of the StudyService interface (see ../studyService.js).
//
// Local-first with a cloud outbox:
//   • reads come from an in-memory MIRROR of the user's rows, loaded once per session from Supabase
//     (and cached in localStorage so the app still opens offline)
//   • every write updates the mirror immediately (instant UI), then goes into an ordered OUTBOX that
//     is flushed to Supabase in the background; network failures stay queued and retry automatically
//   • rows are created with client-generated UUIDs, so offline-created items keep their ids
//   • a write the server rejects (RLS / constraint) is dropped and the mirror is re-fetched to reconcile
//
// Schema mapping (supabase/schema.sql):
//   course   ↔ courses            (title ↔ name)
//   note     ↔ study_items kind=note       title · front_or_prompt=content
//   card     ↔ study_items kind=flashcard  front_or_prompt=front · back_or_answer=back · mastered
//   formula  ↔ study_items kind=formula    title · front_or_prompt=latex · back_or_answer=variables · hint_or_notes=notes
//   problem  ↔ study_items kind=problem    title · front_or_prompt=prompt · back_or_answer=answer · hint_or_notes=hint
//                                          extra={given, solution, status} · mastered = (status === 'solved')
//   classes  ↔ schedule_classes  one row has days[]; the app sees one virtual entry per day ("rowId~Mon")
//   profile  ↔ user_profiles

import { syncStatus } from '../syncStatus';
import { ITEMS } from '../../data/wardrobe';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const nowIso = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const byCreated = (a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '');
const hhmm = (t) => (t ?? '').slice(0, 5);

const load = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota — the outbox still lives in memory */
  }
};

export const isNetworkError = (err) =>
  (typeof navigator !== 'undefined' && navigator.onLine === false) ||
  /failed to fetch|networkerror|network request failed|load failed|fetch failed|timed? ?out|err_internet|err_network/i.test(
    String(err?.message ?? err ?? ''),
  );

const friendly = (err) => {
  const m = String(err?.message ?? err ?? '');
  if (/row-level security|permission denied|42501/i.test(m)) return 'The cloud refused a change (permissions). Refreshing your data~';
  if (/jwt|token|401/i.test(m)) return 'Your session expired. Please sign in again~';
  if (/relation .* does not exist|42P01/i.test(m)) return 'Cloud tables are missing. Run supabase/schema.sql in the Supabase SQL editor.';
  return `Couldn’t save one change: ${m.slice(0, 120)}`;
};

// ---------- row ⇄ app object mapping ----------
const toCourse = (r) => ({
  id: r.id,
  name: r.title,
  emoji: r.emoji ?? '📘',
  fish_fed: r.fish_fed ?? 0,
  best_streak: r.best_streak ?? 0,
  gate_best_streak: r.gate_best_streak ?? 0,
  match_best_ms: r.match_best_ms ?? null,
  created_at: r.created_at,
  updated_at: r.updated_at ?? r.created_at,
});
const courseCols = (p) => {
  const c = {};
  if ('name' in p) c.title = p.name;
  for (const k of ['emoji', 'fish_fed', 'best_streak', 'gate_best_streak', 'match_best_ms']) if (k in p) c[k] = p[k];
  return c;
};

const base = (r) => ({ id: r.id, topic_id: r.course_id, pinned: !!r.pinned, created_at: r.created_at, updated_at: r.updated_at ?? r.created_at });
const FROM_ROW = {
  note: (r) => ({ ...base(r), title: r.title ?? '', content: r.front_or_prompt ?? '' }),
  flashcard: (r) => ({ ...base(r), front: r.front_or_prompt ?? '', back: r.back_or_answer ?? '', mastered: !!r.mastered }),
  formula: (r) => ({ ...base(r), title: r.title ?? '', latex: r.front_or_prompt ?? '', variables: r.back_or_answer ?? '', notes: r.hint_or_notes ?? '' }),
  problem: (r) => ({
    ...base(r),
    title: r.title ?? '',
    prompt: r.front_or_prompt ?? '',
    answer: r.back_or_answer ?? '',
    hint: r.hint_or_notes ?? '',
    given: r.extra?.given ?? '',
    solution: r.extra?.solution ?? '',
    status: r.extra?.status ?? (r.mastered ? 'solved' : 'new'),
  }),
};
/** App patch → study_items columns (only the keys present). `row` gives the current extra to merge into. */
function itemCols(kind, p, row) {
  const c = {};
  if ('pinned' in p) c.pinned = !!p.pinned;
  if ('title' in p) c.title = p.title ?? '';
  if (kind === 'note' && 'content' in p) c.front_or_prompt = p.content ?? '';
  if (kind === 'flashcard') {
    if ('front' in p) c.front_or_prompt = p.front.trim();
    if ('back' in p) c.back_or_answer = p.back.trim();
    if ('mastered' in p) c.mastered = !!p.mastered;
  }
  if (kind === 'formula') {
    if ('latex' in p) c.front_or_prompt = p.latex ?? '';
    if ('variables' in p) c.back_or_answer = p.variables ?? '';
    if ('notes' in p) c.hint_or_notes = p.notes ?? '';
  }
  if (kind === 'problem') {
    if ('prompt' in p) c.front_or_prompt = p.prompt ?? '';
    if ('answer' in p) c.back_or_answer = p.answer ?? '';
    if ('hint' in p) c.hint_or_notes = p.hint ?? '';
    if ('given' in p || 'solution' in p || 'status' in p) {
      const extra = { ...(row?.extra ?? {}) };
      for (const k of ['given', 'solution', 'status']) if (k in p) extra[k] = p[k] ?? '';
      c.extra = extra;
      if ('status' in p) c.mastered = p.status === 'solved';
    }
  }
  return c;
}

const toProfile = (r) =>
  r && {
    nickname: r.display_name ?? '',
    program: r.program ?? null,
    custom_program: r.custom_program ?? '',
    snacks: r.snacks ?? 0,
    unlocked_items: r.unlocked_items ?? ITEMS.filter((i) => i.cost === 0).map((i) => i.id),
    wardrobe: { top: r.equipped_outfit ?? null, head: r.equipped_hat ?? null, accessory: r.equipped_accessory ?? null },
    notify: !!r.notify,
    updated_at: r.updated_at,
  };
function profileCols(p) {
  const c = {};
  if ('nickname' in p) c.display_name = (p.nickname ?? '').slice(0, 40);
  if ('program' in p) c.program = p.program;
  if ('custom_program' in p) c.custom_program = p.custom_program ?? '';
  if ('snacks' in p) c.snacks = Math.max(0, p.snacks | 0);
  if ('unlocked_items' in p) c.unlocked_items = p.unlocked_items;
  if ('notify' in p) c.notify = !!p.notify;
  if (p.wardrobe) {
    c.equipped_outfit = p.wardrobe.top ?? null;
    c.equipped_hat = p.wardrobe.head ?? null;
    c.equipped_accessory = p.wardrobe.accessory ?? null;
  }
  return c;
}

const expandClass = (r) =>
  (r.days ?? []).map((d) => ({
    id: `${r.id}~${d}`,
    row_id: r.id,
    subject: r.subject,
    room: r.room ?? '',
    day: DAY.indexOf(d),
    start: hhmm(r.start_time),
    end: hhmm(r.end_time),
    created_at: r.created_at,
  }));
const splitVid = (vid) => {
  const [rowId, d] = String(vid).split('~');
  return { rowId, dayCode: d };
};

// ---------- adapter ----------
export function createSupabaseAdapter(client, user) {
  const uid = user.id;
  const K = { mirror: `blahaj-cloud:${uid}:mirror`, outbox: `blahaj-cloud:${uid}:outbox`, image: `blahaj-cloud:${uid}:schedule-image` };
  let mirror = load(K.mirror, null) ?? { courses: [], items: [], classes: [], profile: null };
  let outbox = load(K.outbox, []);
  let loading = null;
  let flushing = false;
  let retryTimer = null;

  const persist = () => {
    save(K.mirror, mirror);
    save(K.outbox, outbox);
  };
  syncStatus.set({ mode: 'cloud', pending: outbox.length, offline: false, error: null });

  async function uploadImage(dataUrl) {
    const path = `${uid}/schedule.jpg`;
    if (!dataUrl) return client.storage.from('schedules').remove([path]);
    const blob = await (await fetch(dataUrl)).blob();
    return client.storage.from('schedules').upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
  }

  async function send(op) {
    const t = op.table && client.from(op.table);
    let res;
    if (op.type === 'insert') res = await t.insert(op.values);
    else if (op.type === 'update') res = await t.update(op.values).eq('id', op.id);
    else if (op.type === 'delete') res = await t.delete().eq('id', op.id);
    else if (op.type === 'upsert') res = await t.upsert(op.values);
    else if (op.type === 'image') res = await uploadImage(op.dataUrl);
    if (res?.error) throw res.error;
  }

  function scheduleRetry() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => flush(), 15000);
  }

  async function flush() {
    if (flushing) return;
    flushing = true;
    let rejected = false;
    try {
      while (outbox.length) {
        const op = outbox[0];
        try {
          await send(op);
          outbox.shift();
          persist();
          syncStatus.set({ pending: outbox.length, offline: false });
        } catch (e) {
          if (isNetworkError(e)) {
            syncStatus.set({ offline: true, pending: outbox.length });
            scheduleRetry();
            return;
          }
          console.error('[blahaj] write rejected, dropping', op, e);
          outbox.shift();
          persist();
          rejected = true;
          syncStatus.set({ error: friendly(e), pending: outbox.length });
        }
      }
      syncStatus.set({ pending: 0, offline: false, lastSaved: Date.now() });
    } finally {
      flushing = false;
      if (rejected) refresh(); // server said no → pull the truth back down
    }
  }

  /** Apply locally, queue, flush. Consecutive updates to the same row are merged while queued. */
  function commit(op, applyLocal) {
    applyLocal?.();
    const last = outbox[outbox.length - 1];
    const sameRow =
      last &&
      last.table === op.table &&
      ((op.type === 'update' && last.type === 'update' && last.id === op.id) ||
        (op.type === 'upsert' && last.type === 'upsert' && last.values?.id === op.values?.id));
    const mergeable = sameRow && outbox.length > (flushing ? 1 : 0); // never touch the op that's in flight
    if (mergeable) last.values = { ...last.values, ...op.values };
    else outbox.push(op);
    persist();
    syncStatus.set({ pending: outbox.length, error: null });
    flush();
  }

  async function select(table) {
    const q = table === 'user_profiles' ? client.from(table).select('*').eq('id', uid).maybeSingle() : client.from(table).select('*').eq('user_id', uid).order('created_at');
    const { data, error } = await q;
    if (error) throw error;
    return data;
  }

  /** Load everything once per session (offline → last cached mirror). */
  function ensureLoaded() {
    loading ??= (async () => {
      while (flushing) await new Promise((r) => setTimeout(r, 40));
      await flush(); // push offline edits before reading, so the server copy includes them
      if (outbox.length) {
        syncStatus.set({ offline: true });
        return;
      }
      try {
        const [courses, items, classes, profile] = await Promise.all([
          select('courses'),
          select('study_items'),
          select('schedule_classes'),
          select('user_profiles'),
        ]);
        mirror = { courses, items, classes, profile };
        persist();
        syncStatus.set({ offline: false, lastSaved: syncStatus.get().lastSaved || Date.now() });
      } catch (e) {
        if (isNetworkError(e)) {
          syncStatus.set({ offline: true });
          return; // use the cached mirror
        }
        loading = null;
        syncStatus.set({ error: friendly(e) });
        throw new Error(friendly(e));
      }
    })();
    return loading;
  }

  /** Re-fetch from the cloud and tell the hooks to reload (cross-device changes). */
  async function refresh() {
    if (outbox.length) return;
    const before = JSON.stringify(mirror);
    loading = null;
    try {
      await ensureLoaded();
    } catch {
      return;
    }
    if (JSON.stringify(mirror) !== before) window.dispatchEvent(new Event('blahaj:data-changed'));
  }

  // background sync: back online → flush; tab visible again after a while → pull other devices' changes
  let hiddenAt = 0;
  const onOnline = () => flush().then(refresh);
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 60000) refresh();
  };
  window.addEventListener('online', onOnline);
  document.addEventListener('visibilitychange', onVisibility);

  // ---------- helpers on the mirror ----------
  const items = (kind, topicId) =>
    mirror.items
      .filter((r) => r.kind === kind && (!topicId || r.course_id === topicId))
      .sort(byCreated)
      .map(FROM_ROW[kind]);
  const newItem = (kind, topicId, cols) => {
    const ts = nowIso();
    return {
      id: uuid(),
      user_id: uid,
      course_id: topicId,
      kind,
      title: '',
      front_or_prompt: '',
      back_or_answer: '',
      hint_or_notes: '',
      extra: {},
      pinned: false,
      mastered: false,
      created_at: ts,
      updated_at: ts,
      ...cols,
    };
  };
  const insertItems = (rows) => {
    if (rows.length) commit({ table: 'study_items', type: 'insert', values: rows }, () => mirror.items.push(...rows));
    return rows;
  };
  const updateItem = (kind) => async (id, patch) => {
    const row = mirror.items.find((r) => r.id === id);
    const cols = itemCols(kind, patch, row);
    const updated_at = nowIso();
    commit({ table: 'study_items', type: 'update', id, values: cols }, () => row && Object.assign(row, cols, { updated_at }));
    return row ? FROM_ROW[kind](row) : null;
  };
  const deleteItem = async (id) =>
    commit({ table: 'study_items', type: 'delete', id }, () => {
      mirror.items = mirror.items.filter((r) => r.id !== id);
    });
  const cardRow = (c) => newItem('flashcard', c.topic_id, { front_or_prompt: c.front.trim(), back_or_answer: c.back.trim() });
  const formulaRow = (f) =>
    newItem('formula', f.topic_id, { title: f.title ?? '', front_or_prompt: f.latex ?? '', back_or_answer: f.variables ?? '', hint_or_notes: f.notes ?? '', pinned: !!f.pinned });
  const problemRow = (p) =>
    newItem('problem', p.topic_id, {
      title: p.title ?? '',
      front_or_prompt: p.prompt ?? '',
      back_or_answer: p.answer ?? '',
      hint_or_notes: p.hint ?? '',
      extra: { given: p.given ?? '', solution: p.solution ?? '', status: p.status ?? 'new' },
      mastered: p.status === 'solved',
      pinned: !!p.pinned,
    });

  return {
    kind: 'cloud',
    userId: uid,
    flush,
    refresh,
    pendingCount: () => outbox.length,
    dispose() {
      clearTimeout(retryTimer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    },
    /** Forget this user's cached copy (on sign-out). */
    clearCache() {
      for (const k of Object.values(K)) localStorage.removeItem(k);
    },

    // ----- courses -----
    async listTopics() {
      await ensureLoaded();
      return [...mirror.courses].sort(byCreated).map(toCourse);
    },
    async createTopic({ name, emoji = '📘' }) {
      const ts = nowIso();
      const row = { id: uuid(), user_id: uid, title: name.trim().slice(0, 120), emoji, fish_fed: 0, best_streak: 0, gate_best_streak: 0, match_best_ms: null, created_at: ts, updated_at: ts };
      commit({ table: 'courses', type: 'insert', values: row }, () => mirror.courses.push(row));
      return toCourse(row);
    },
    async updateTopic(id, patch) {
      const row = mirror.courses.find((r) => r.id === id);
      const cols = courseCols(patch);
      commit({ table: 'courses', type: 'update', id, values: cols }, () => row && Object.assign(row, cols, { updated_at: nowIso() }));
      return row ? toCourse(row) : null;
    },
    async deleteTopic(id) {
      // study_items go with it via ON DELETE CASCADE
      commit({ table: 'courses', type: 'delete', id }, () => {
        mirror.courses = mirror.courses.filter((r) => r.id !== id);
        mirror.items = mirror.items.filter((r) => r.course_id !== id);
      });
    },

    // ----- notes -----
    async listNotes(topicId) {
      await ensureLoaded();
      return items('note', topicId);
    },
    async createNote({ topic_id, title = '', content = '', pinned = false }) {
      return FROM_ROW.note(insertItems([newItem('note', topic_id, { title, front_or_prompt: content, pinned })])[0]);
    },
    updateNote: updateItem('note'),
    deleteNote: deleteItem,

    // ----- flashcards -----
    async listFlashcards(topicId) {
      await ensureLoaded();
      return items('flashcard', topicId);
    },
    async createFlashcard(c) {
      return FROM_ROW.flashcard(insertItems([cardRow(c)])[0]);
    },
    async createFlashcards(list) {
      return insertItems(list.map(cardRow)).map(FROM_ROW.flashcard);
    },
    updateFlashcard: updateItem('flashcard'),
    deleteFlashcard: deleteItem,

    // ----- formulas -----
    async listFormulas(topicId) {
      await ensureLoaded();
      return items('formula', topicId);
    },
    async createFormula(f) {
      return FROM_ROW.formula(insertItems([formulaRow(f)])[0]);
    },
    async createFormulas(list) {
      return insertItems(list.map(formulaRow)).map(FROM_ROW.formula);
    },
    updateFormula: updateItem('formula'),
    deleteFormula: deleteItem,

    // ----- problems -----
    async listProblems(topicId) {
      await ensureLoaded();
      return items('problem', topicId);
    },
    async createProblem(p) {
      return FROM_ROW.problem(insertItems([problemRow(p)])[0]);
    },
    async createProblems(list) {
      return insertItems(list.map(problemRow)).map(FROM_ROW.problem);
    },
    updateProblem: updateItem('problem'),
    deleteProblem: deleteItem,

    // ----- schedule (rows hold days[]; the app sees one entry per day) -----
    async listClasses() {
      await ensureLoaded();
      return mirror.classes.flatMap(expandClass).sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
    },
    async createClasses(list) {
      // same subject/time/room on several days → one row with days[]
      const groups = new Map();
      for (const c of list) {
        const key = [c.subject.trim(), c.start, c.end, (c.room ?? '').trim()].join('|');
        if (!groups.has(key)) groups.set(key, { ...c, days: [] });
        groups.get(key).days.push(DAY[Number(c.day)]);
      }
      const ts = nowIso();
      const rows = [...groups.values()].map((g) => ({
        id: uuid(),
        user_id: uid,
        subject: g.subject.trim(),
        room: (g.room ?? '').trim(),
        days: [...new Set(g.days)],
        start_time: g.start,
        end_time: g.end,
        created_at: ts,
        updated_at: ts,
      }));
      commit({ table: 'schedule_classes', type: 'insert', values: rows }, () => mirror.classes.push(...rows));
      return rows.flatMap(expandClass);
    },
    /** Edit one day's entry. If the row covers other days too, that day is split off into its own row. */
    async updateClass(vid, patch) {
      const { rowId, dayCode } = splitVid(vid);
      const row = mirror.classes.find((r) => r.id === rowId);
      if (!row) return null;
      const cols = {};
      if ('subject' in patch) cols.subject = patch.subject;
      if ('room' in patch) cols.room = patch.room ?? '';
      if ('start' in patch) cols.start_time = patch.start;
      if ('end' in patch) cols.end_time = patch.end;
      const newDay = 'day' in patch ? DAY[Number(patch.day)] : dayCode;
      if (row.days.length === 1) {
        cols.days = [newDay];
        commit({ table: 'schedule_classes', type: 'update', id: rowId, values: cols }, () => Object.assign(row, cols));
        return expandClass(row)[0];
      }
      const rest = row.days.filter((d) => d !== dayCode);
      const ts = nowIso();
      const split = { ...row, ...cols, id: uuid(), days: [newDay], created_at: ts, updated_at: ts };
      commit({ table: 'schedule_classes', type: 'update', id: rowId, values: { days: rest } }, () => (row.days = rest));
      commit({ table: 'schedule_classes', type: 'insert', values: split }, () => mirror.classes.push(split));
      return expandClass(split)[0];
    },
    async deleteClass(vid) {
      const { rowId, dayCode } = splitVid(vid);
      const row = mirror.classes.find((r) => r.id === rowId);
      if (!row) return;
      const rest = row.days.filter((d) => d !== dayCode);
      if (!rest.length)
        commit({ table: 'schedule_classes', type: 'delete', id: rowId }, () => (mirror.classes = mirror.classes.filter((r) => r.id !== rowId)));
      else commit({ table: 'schedule_classes', type: 'update', id: rowId, values: { days: rest } }, () => (row.days = rest));
    },

    // ----- schedule picture (private Storage bucket; cached on the device) -----
    async getScheduleImage() {
      const cached = load(K.image, null);
      if (cached) return cached;
      try {
        const { data } = await client.storage.from('schedules').createSignedUrl(`${uid}/schedule.jpg`, 3600);
        return data?.signedUrl ?? null;
      } catch {
        return null;
      }
    },
    async setScheduleImage(dataUrl) {
      if (dataUrl) save(K.image, dataUrl);
      else localStorage.removeItem(K.image);
      commit({ type: 'image', dataUrl: dataUrl ?? null });
    },

    // ----- profile -----
    async getProfile() {
      await ensureLoaded();
      return toProfile(mirror.profile);
    },
    async updateProfile(patch) {
      const cols = profileCols(patch);
      const row = { ...(mirror.profile ?? { id: uid }), ...cols, updated_at: nowIso() };
      commit({ table: 'user_profiles', type: 'upsert', values: { id: uid, ...cols } }, () => (mirror.profile = row));
      return toProfile(row);
    },
  };
}
