// In-browser fake of the bits of @supabase/supabase-js this app uses — ONLY for `vite build --mode mock`
// (aliased in vite.config.js). Persists a fake "server" in localStorage, enforces per-user row
// ownership like RLS, seeds a starter course on sign-up like the SQL trigger, and can simulate
// being offline with `window.__sbOffline = true`.
import { PROGRAMS } from '../src/data/programs.js';

const KEY = 'fake-supabase-server';
const SESSION_KEY = 'fake-supabase-session';
const db = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? null;
  } catch {
    return null;
  }
})() ?? { users: [], user_profiles: [], courses: [], study_items: [], schedule_classes: [], files: {} };
const persist = () => localStorage.setItem(KEY, JSON.stringify(db));
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
window.__sbLog = [];
const offlineErr = { message: 'TypeError: Failed to fetch', details: '', hint: '', code: '' };

let session = (() => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
})();
const listeners = new Set();
const emit = (event) => listeners.forEach((cb) => cb(event, session));
const setSession = (s, event) => {
  session = s;
  s ? localStorage.setItem(SESSION_KEY, JSON.stringify(s)) : localStorage.removeItem(SESSION_KEY);
  emit(event);
};

function seed(uid, program) {
  const p = PROGRAMS.find((x) => x.id === program && x.courses?.length) ?? PROGRAMS.find((x) => x.id === 'general');
  const c = p.courses[0];
  const ts = new Date().toISOString();
  const course = { id: crypto.randomUUID(), user_id: uid, title: c.name, emoji: c.emoji, fish_fed: 0, best_streak: 0, gate_best_streak: 0, match_best_ms: null, created_at: ts, updated_at: ts };
  db.courses.push(course);
  const row = (kind, title, front, back, hint, extra = {}, pinned = false, i = 0) => ({
    id: crypto.randomUUID(), user_id: uid, course_id: course.id, kind, title, front_or_prompt: front, back_or_answer: back, hint_or_notes: hint,
    extra, pinned, mastered: false, created_at: new Date(Date.now() + i).toISOString(), updated_at: ts,
  });
  let i = 0;
  for (const n of c.notes ?? []) db.study_items.push(row('note', n.title, n.content, '', '', {}, !!n.pinned, i++));
  for (const x of c.cards ?? []) db.study_items.push(row('flashcard', '', x.front, x.back, '', {}, false, i++));
  for (const f of c.formulas ?? []) db.study_items.push(row('formula', f.title, f.latex, f.variables ?? '', f.notes ?? '', {}, !!f.pinned, i++));
  for (const q of c.problems ?? []) db.study_items.push(row('problem', q.title, q.prompt, q.answer ?? '', q.hint ?? '', { given: q.given ?? '', solution: q.solution ?? '', status: 'new' }, false, i++));
}

class Query {
  constructor(table) {
    this.table = table;
    this.op = 'select';
    this.filters = [];
    this.single = false;
  }
  select() { return this; }
  insert(v) { this.op = 'insert'; this.values = v; return this; }
  update(v) { this.op = 'update'; this.values = v; return this; }
  upsert(v) { this.op = 'upsert'; this.values = v; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(col, val) { this.filters.push([col, val]); return this; }
  order(col) { this.orderBy = col; return this; }
  maybeSingle() { this.single = true; return this; }
  then(res, rej) { return this.exec().then(res, rej); }
  async exec() {
    await wait();
    window.__sbLog.push(`${this.op} ${this.table}`);
    if (window.__sbOffline) return { data: null, error: offlineErr };
    const uid = session?.user?.id;
    if (!uid) return { data: null, error: { message: 'JWT expired', code: '401' } };
    const ownerCol = this.table === 'user_profiles' ? 'id' : 'user_id';
    const own = (r) => r[ownerCol] === uid;
    const match = (r) => own(r) && this.filters.every(([c, v]) => r[c] === v);
    const rows = db[this.table];
    const rls = { data: null, error: { message: 'new row violates row-level security policy', code: '42501' } };
    if (this.op === 'select') {
      let out = rows.filter(match);
      if (this.orderBy) out = [...out].sort((a, b) => String(a[this.orderBy]).localeCompare(String(b[this.orderBy])));
      return { data: this.single ? out[0] ?? null : structuredClone(out), error: null };
    }
    const list = Array.isArray(this.values) ? this.values : [this.values];
    if (this.op === 'insert') {
      if (list.some((v) => (v[ownerCol] ?? uid) !== uid)) return rls;
      if (this.table === 'study_items' && list.some((v) => !db.courses.some((c) => c.id === v.course_id && c.user_id === uid))) return rls;
      rows.push(...list.map((v) => ({ [ownerCol]: uid, ...structuredClone(v) })));
    } else if (this.op === 'upsert') {
      for (const v of list) {
        if ((v[ownerCol] ?? uid) !== uid) return rls;
        const ex = rows.find((r) => r.id === v.id);
        ex ? Object.assign(ex, v) : rows.push({ ...structuredClone(v) });
      }
    } else if (this.op === 'update') {
      rows.filter(match).forEach((r) => Object.assign(r, structuredClone(this.values), { updated_at: new Date().toISOString() }));
    } else if (this.op === 'delete') {
      const gone = rows.filter(match).map((r) => r.id);
      db[this.table] = rows.filter((r) => !gone.includes(r.id));
      if (this.table === 'courses') db.study_items = db.study_items.filter((r) => !gone.includes(r.course_id)); // ON DELETE CASCADE
    }
    persist();
    return { data: null, error: null };
  }
}

export function createClient() {
  return {
    from: (table) => new Query(table),
    auth: {
      async getSession() { await wait(10); return { data: { session } }; },
      onAuthStateChange(cb) { listeners.add(cb); return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } }; },
      async signUp({ email, password, options }) {
        await wait(200);
        if (window.__sbOffline) return { data: {}, error: offlineErr };
        if (password.length < 6) return { data: {}, error: { message: 'Password should be at least 6 characters.' } };
        if (db.users.some((u) => u.email === email)) return { data: {}, error: { message: 'User already registered' } };
        const user = { id: crypto.randomUUID(), email, password, identities: [{}], user_metadata: options?.data ?? {} };
        db.users.push(user);
        const meta = options?.data ?? {};
        const program = ['civil', 'electrical', 'cs', 'health', 'general', 'custom'].includes(meta.program) ? meta.program : null;
        db.user_profiles.push({ id: user.id, display_name: (meta.display_name || email.split('@')[0]).slice(0, 40), program, custom_program: '', snacks: 0, unlocked_items: ['sailor', 'sailorcap', 'bowtie'], equipped_outfit: null, equipped_hat: null, equipped_accessory: null, notify: false, updated_at: new Date().toISOString() });
        seed(user.id, program);
        persist();
        const s = { user: { id: user.id, email }, access_token: 'fake' };
        setSession(s, 'SIGNED_IN');
        return { data: { user, session: s }, error: null };
      },
      async signInWithPassword({ email, password }) {
        await wait(200);
        if (window.__sbOffline) return { data: {}, error: offlineErr };
        const u = db.users.find((x) => x.email === email && x.password === password);
        if (!u) return { data: {}, error: { message: 'Invalid login credentials' } };
        const s = { user: { id: u.id, email }, access_token: 'fake' };
        setSession(s, 'SIGNED_IN');
        return { data: { session: s, user: s.user }, error: null };
      },
      async signOut() { await wait(); setSession(null, 'SIGNED_OUT'); return { error: null }; },
      async resetPasswordForEmail() { await wait(150); return { data: {}, error: null }; },
      async resend() { await wait(150); return { data: {}, error: null }; },
      async updateUser({ password }) { const u = db.users.find((x) => x.id === session?.user?.id); if (u) u.password = password; persist(); emit('USER_UPDATED'); return { data: {}, error: null }; },
    },
    storage: {
      from: () => ({
        async upload(path, blob) {
          if (window.__sbOffline) return { error: offlineErr };
          db.files[path] = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
          persist();
          return { data: { path }, error: null };
        },
        async remove(paths) { paths.forEach((p) => delete db.files[p]); persist(); return { error: null }; },
        async createSignedUrl(path) { return { data: db.files[path] ? { signedUrl: db.files[path] } : null, error: null }; },
      }),
    },
  };
}
