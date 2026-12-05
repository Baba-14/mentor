// Data access layer.
// Every read/write in the UI goes through this module, and every function is async,
// so moving to the FastAPI + Supabase backend means replacing these bodies with
// fetch() calls — the UI does not change. See API_CONTRACT.md for the endpoints.
//
// Right now (mode: 'local') data lives in this browser's localStorage and sign-in
// only checks that the email belongs to the programme. Passwords are NOT verified.

import { makeSeed } from './data.js';

export const BACKEND = { mode: 'local', baseUrl: '' };
export const TABLES = ['participants', 'matches', 'sessions', 'assessments', 'practice_logs', 'resources'];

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
  catch (err) { throw new Error('Could not save — browser storage is full or blocked.'); }
}

// ---------- CRUD ----------
export async function loadAll() { return structuredClone(read()); }

export async function insert(table, row) {
  const db = read();
  const rec = { id: uid(), created_at: now(), ...row };
  db[table].push(rec);
  write(db);
  return structuredClone(rec);
}

export async function update(table, id, patch) {
  const db = read();
  const rec = db[table].find((r) => r.id === id);
  if (!rec) throw new Error('That record no longer exists.');
  Object.assign(rec, patch, { updated_at: now() });
  write(db);
  return structuredClone(rec);
}

// Mirrors ON DELETE CASCADE foreign keys planned for Supabase.
export async function remove(table, id) {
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
}

export async function updateProgramme(patch) {
  const db = read();
  db.programme = { ...db.programme, ...patch };
  write(db);
  return structuredClone(db.programme);
}

// ---------- Backup / reset ----------
export function exportData() { return read(); }

export async function importData(obj) {
  if (!obj || typeof obj !== 'object' || !obj.programme || !TABLES.every((t) => Array.isArray(obj[t]))) {
    throw new Error('That file is not a MentorFlow backup.');
  }
  write(obj);
}

export async function resetDemo() { write(makeSeed()); }

export async function clearAll() {
  const { programme } = read();
  write({ programme, ...Object.fromEntries(TABLES.map((t) => [t, []])) });
}

// ---------- Auth (placeholder until Supabase Auth) ----------
function userFor(db, id) {
  if (id === db.programme.lead.id) return { ...db.programme.lead, role: 'lead' };
  const p = db.participants.find((x) => x.id === id);
  return p ? { id: p.id, name: p.name, email: p.email, role: p.role } : null;
}

export const auth = {
  // Re-resolves the stored id so renamed or deleted users are handled.
  current() {
    let stored = null;
    try { stored = JSON.parse(sessionStorage.getItem(USER_KEY) || localStorage.getItem(USER_KEY) || 'null'); } catch { /* ignore */ }
    return stored ? userFor(read(), stored.id) : null;
  },
  async signIn(email, _password, remember = true) {
    const db = read();
    const e = String(email).trim().toLowerCase();
    const id = db.programme.lead.email.toLowerCase() === e
      ? db.programme.lead.id
      : db.participants.find((p) => p.email?.toLowerCase() === e)?.id;
    const user = id && userFor(db, id);
    if (!user) throw new Error('That email isn’t part of this programme yet. Ask your programme lead to add you.');
    this.signOut();
    (remember ? localStorage : sessionStorage).setItem(USER_KEY, JSON.stringify({ id: user.id }));
    return user;
  },
  signOut() {
    try { localStorage.removeItem(USER_KEY); sessionStorage.removeItem(USER_KEY); } catch { /* ignore */ }
  },
};
