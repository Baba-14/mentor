// Data access layer. Every read/write in the UI goes through this module.
//
// Two backends with the same interface:
//   'supabase' — real accounts and shared data. Row Level Security in the database
//                decides what each person may see or change (supabase/migrations).
//   'local'    — on-device demo in localStorage; sign-in only checks the email.
// The mode comes from config.js; add ?demo to the URL to force the demo.

import { makeSeed } from './data.js';
import { SUPABASE_URL, SUPABASE_KEY, API_URL } from './config.js';

const forceDemo = new URLSearchParams(location.search).has('demo');
export const BACKEND = { mode: SUPABASE_URL && SUPABASE_KEY && !forceDemo ? 'supabase' : 'local' };
export const TABLES = ['participants', 'matches', 'sessions', 'assessments', 'practice_logs', 'resources'];

// =====================================================================
// Local (demo) backend
// =====================================================================
const DB_KEY = 'mentorflow:db:v2';
const USER_KEY = 'mentorflow:user';

const uid = () => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const now = () => new Date().toISOString();

function read() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fall through to seed */ }
  const seed = makeSeed();
  write(seed);
  return seed;
}

function write(db) {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
  catch { throw new Error('Could not save — browser storage is full or blocked.'); }
}

function localUserFor(db, id) {
  if (id === db.programme.lead.id) return { ...db.programme.lead, role: 'lead' };
  const p = db.participants.find((x) => x.id === id);
  return p ? { id: p.id, name: p.name, email: p.email, role: p.role } : null;
}

const local = {
  async loadAll() { return structuredClone(read()); },

  async insert(table, row) {
    const db = read();
    const rec = { id: uid(), created_at: now(), ...row };
    db[table].push(rec);
    write(db);
    return structuredClone(rec);
  },

  async update(table, id, patch) {
    const db = read();
    const rec = db[table].find((r) => r.id === id);
    if (!rec) throw new Error('That record no longer exists.');
    Object.assign(rec, patch, { updated_at: now() });
    write(db);
    return structuredClone(rec);
  },

  // Mirrors the ON DELETE CASCADE foreign keys in Supabase.
  async remove(table, id) {
    const db = read();
    db[table] = db[table].filter((r) => r.id !== id);
    if (table === 'participants') {
      const goneMatches = db.matches.filter((m) => m.mentor_id === id || m.mentee_id === id).map((m) => m.id);
      db.matches = db.matches.filter((m) => !goneMatches.includes(m.id));
      db.sessions = db.sessions.filter((s) => !goneMatches.includes(s.match_id));
      db.practice_logs = db.practice_logs.filter((l) => l.participant_id !== id);
      db.assessments = db.assessments.filter((a) => a.participant_id !== id);
    }
    if (table === 'matches') db.sessions = db.sessions.filter((s) => s.match_id !== id);
    write(db);
  },

  async updateProgramme(patch) {
    const db = read();
    db.programme = { ...db.programme, ...patch };
    write(db);
    return structuredClone(db.programme);
  },

  exportData() { return read(); },

  async importData(obj) {
    if (!obj || typeof obj !== 'object' || !obj.programme || !TABLES.every((t) => Array.isArray(obj[t]))) {
      throw new Error('That file is not a MentorFlow backup.');
    }
    write(obj);
  },

  async resetDemo() { write(makeSeed()); },

  async clearAll() {
    const { programme } = read();
    write({ programme, ...Object.fromEntries(TABLES.map((t) => [t, []])) });
  },

  async invite() { throw new Error('Invites aren’t available in the demo.'); },

  auth: {
    needsPassword: false,
    // Re-resolves the stored id so renamed or deleted users are handled.
    async current() {
      let stored = null;
      try { stored = JSON.parse(sessionStorage.getItem(USER_KEY) || localStorage.getItem(USER_KEY) || 'null'); } catch { /* ignore */ }
      return stored ? localUserFor(read(), stored.id) : null;
    },
    async signIn(email, _password, remember = true) {
      const db = read();
      const e = String(email).trim().toLowerCase();
      const id = db.programme.lead.email.toLowerCase() === e
        ? db.programme.lead.id
        : db.participants.find((p) => p.email?.toLowerCase() === e)?.id;
      const user = id && localUserFor(db, id);
      if (!user) throw new Error('That email isn’t part of this programme yet. Ask your programme lead to add you.');
      await this.signOut();
      (remember ? localStorage : sessionStorage).setItem(USER_KEY, JSON.stringify({ id: user.id }));
      return user;
    },
    async signOut() {
      try { localStorage.removeItem(USER_KEY); sessionStorage.removeItem(USER_KEY); } catch { /* ignore */ }
    },
    async resetPassword() { throw new Error('Not available in the demo.'); },
    async setPassword() { throw new Error('Not available in the demo.'); },
  },
};

// =====================================================================
// Supabase backend
// =====================================================================
function makeRemote() {
  // Invite and password-reset links arrive as #access_token=…&type=invite|recovery.
  // Read the type before the client consumes and clears the hash.
  const linkType = new URLSearchParams(location.hash.slice(1)).get('type');
  let sbPromise = null;
  const client = () => (sbPromise ??= import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')
    .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })));

  const TABLE = { participants: 'profiles' };
  const dbTable = (t) => TABLE[t] || t;
  const SERVER_COLS = ['id', 'created_at', 'updated_at', 'user_id', 'programme_id'];
  const NULLABLE = ['date', 'time', 'start_date', 'week', 'minutes', 'anxiety', 'fillers', 'joined'];
  let snapshot = null;
  let programmeId = null;

  const friendly = (error) => {
    const m = error?.message || 'Something went wrong.';
    if (error?.code === '23505') return 'That already exists (for example, the email is in use).';
    if (/row-level security|permission denied/i.test(m)) return 'You don’t have permission to do that.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'Can’t reach the server. Check your connection.';
    return m;
  };
  const check = ({ data, error }) => { if (error) throw new Error(friendly(error)); return data; };

  // UI → database: drop server-managed fields, turn empty strings into null where needed.
  const toDb = (row) => {
    const out = {};
    for (const [k, v] of Object.entries(row)) {
      if (SERVER_COLS.includes(k)) continue;
      out[k] = NULLABLE.includes(k) && (v === '' || Number.isNaN(v)) ? null : v;
    }
    return out;
  };
  // Database → UI: Postgres returns times as HH:MM:SS.
  const fromDb = (row) => (row && typeof row.time === 'string' ? { ...row, time: row.time.slice(0, 5) } : row);

  const myProfile = async (sb) => {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return null;
    const rows = check(await sb.from('profiles').select('id, name, email, role, programme_id').eq('user_id', session.user.id).limit(1));
    return rows[0] || null;
  };

  return {
    async loadAll() {
      const sb = await client();
      const [programmes, profiles, matches, sessions, assessments, practice_logs, resources] = await Promise.all([
        sb.from('programmes').select('*').limit(1),
        sb.from('profiles').select('*').order('created_at'),
        sb.from('matches').select('*').order('created_at'),
        sb.from('sessions').select('*').order('date'),
        sb.from('assessments').select('*').order('date'),
        sb.from('practice_logs').select('*').order('date'),
        sb.from('resources').select('*').order('created_at'),
      ].map((q) => q.then(check)));
      const prog = programmes[0] || { name: 'MentorFlow', weeks: 8, practice_target: 2, at_risk_days: 14, automations: {} };
      programmeId = prog.id || null;
      const leadRow = profiles.find((p) => p.id === prog.lead_id) || profiles.find((p) => p.role === 'lead');
      snapshot = {
        programme: { ...prog, automations: prog.automations || {}, lead: leadRow ? { id: leadRow.id, name: leadRow.name, email: leadRow.email } : { id: '', name: '', email: '' } },
        participants: profiles.filter((p) => p.role !== 'lead'),
        matches,
        sessions: sessions.map(fromDb),
        assessments,
        practice_logs,
        resources,
      };
      return structuredClone(snapshot);
    },

    async insert(table, row) {
      const sb = await client();
      const rec = toDb(row);
      if (table === 'participants') rec.programme_id = programmeId;
      return fromDb(check(await sb.from(dbTable(table)).insert(rec).select().single()));
    },

    async update(table, id, patch) {
      const sb = await client();
      const rows = check(await sb.from(dbTable(table)).update(toDb(patch)).eq('id', id).select());
      if (!rows.length) throw new Error('That record no longer exists, or you can’t edit it.');
      return fromDb(rows[0]);
    },

    // Related rows are removed by ON DELETE CASCADE in the database.
    async remove(table, id) {
      const sb = await client();
      check(await sb.from(dbTable(table)).delete().eq('id', id));
    },

    async updateProgramme(patch) {
      const sb = await client();
      const { lead, ...prog } = patch;
      if (lead?.id) check(await sb.from('profiles').update({ name: lead.name, email: lead.email }).eq('id', lead.id));
      return check(await sb.from('programmes').update(toDb(prog)).eq('id', programmeId).select().single());
    },

    exportData() { return snapshot; },
    async importData() { throw new Error('Importing a backup isn’t available once the database is connected.'); },
    async resetDemo() { throw new Error('Demo data can’t be loaded into the live database.'); },
    async clearAll() { throw new Error('Not available once the database is connected.'); },

    // FastAPI: create the person's login and email (or return) a set-password link.
    async invite(profileId) {
      const sb = await client();
      const { data: { session } } = await sb.auth.getSession();
      if (!session) throw new Error('Sign in again first.');
      let res;
      try {
        res = await fetch(`${API_URL}/invite`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ profile_id: profileId }),
        });
      } catch {
        throw new Error('Can’t reach the MentorFlow backend. Start it on your computer (see backend/README.md).');
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof body.detail === 'string' ? body.detail : `Invite failed (${res.status}).`);
      return body; // { email, sent, new_login, link }
    },

    auth: {
      // True when the visitor arrived from an invite or reset link and must choose a password.
      needsPassword: linkType === 'invite' || linkType === 'recovery',
      async current() {
        const sb = await client();
        const p = await myProfile(sb);
        return p ? { id: p.id, name: p.name, email: p.email, role: p.role } : null;
      },
      async signIn(email, password) {
        const sb = await client();
        if (!password) throw new Error('Enter your password.');
        const { error } = await sb.auth.signInWithPassword({ email: String(email).trim(), password });
        if (error) throw new Error(/invalid/i.test(error.message) ? 'Wrong email or password.' : friendly(error));
        const user = await this.current();
        if (!user) {
          await sb.auth.signOut();
          throw new Error('That account isn’t part of this programme yet. Ask your programme lead to add you.');
        }
        return user;
      },
      async signOut() {
        const sb = await client();
        await sb.auth.signOut();
      },
      async resetPassword(email) {
        const sb = await client();
        const redirectTo = location.origin + location.pathname;
        const { error } = await sb.auth.resetPasswordForEmail(String(email).trim(), { redirectTo });
        if (error) throw new Error(friendly(error));
      },
      async setPassword(password) {
        const sb = await client();
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw new Error(friendly(error));
        this.needsPassword = false;
      },
    },
  };
}

// =====================================================================
const impl = BACKEND.mode === 'supabase' ? makeRemote() : local;

export const loadAll = (...a) => impl.loadAll(...a);
export const insert = (...a) => impl.insert(...a);
export const update = (...a) => impl.update(...a);
export const remove = (...a) => impl.remove(...a);
export const updateProgramme = (...a) => impl.updateProgramme(...a);
export const exportData = () => impl.exportData();
export const importData = (...a) => impl.importData(...a);
export const resetDemo = () => impl.resetDemo();
export const clearAll = () => impl.clearAll();
export const invite = (id) => impl.invite(id);
export const auth = impl.auth;
