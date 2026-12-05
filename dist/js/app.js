import * as api from './api.js';
const LIVE = api.BACKEND.mode === 'supabase';
import { RUBRIC, STAGES, CURRICULUM, AGENDA, FEEDBACK_FORMULA, FIRST_QUESTIONS, PRACTICE_KINDS, RESOURCE_KINDS } from './data.js';

// ================= Helpers =================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const icon = (n) => `<svg class="icon" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const plural = (n, w, many = `${w}s`) => `${n} ${n === 1 ? w : many}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (a, b) => (b ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);

const pad = (n) => String(n).padStart(2, '0');
const isoLocal = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoLocal();
const parse = (iso) => new Date(`${iso}T00:00:00`);
const addDays = (iso, n) => { const d = parse(iso); d.setDate(d.getDate() + n); return isoLocal(d); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const fmt = (iso, o = { day: 'numeric', month: 'short' }) => (iso ? new Intl.DateTimeFormat('en-GB', o).format(parse(iso)) : '');
const fmtLong = (iso) => fmt(iso, { weekday: 'short', day: 'numeric', month: 'short' });
const fmtTime = (t) => { if (!t) return 'TBC'; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
const relDay = (iso) => { const n = daysBetween(today(), iso); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 0 ? `In ${n} days` : `${-n} days ago`; };
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const one = (n) => (n == null ? '–' : (Math.round(n * 10) / 10).toFixed(1));
const signed = (n) => (n == null ? '–' : `${n > 0 ? '+' : ''}${one(n)}`);
const initials = (n) => String(n).split(/\s+/).filter((w) => /\p{L}/u.test(w[0] || '')).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';
const firstName = (n) => String(n).split(' ')[0];
const clean = (v) => String(v ?? '').trim();
const num = (v, d = null) => (v === '' || v == null ? d : Number(v));
const dataAttrs = (d = {}) => Object.entries(d).filter(([, v]) => v != null && v !== '').map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
const avatar = (id, name, cls = '') => {
  const tint = ([...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % 3) + 1;
  return `<span class="avatar av-${tint} ${cls}" aria-hidden="true">${esc(initials(name))}</span>`;
};

// ================= State =================
let S = null;
let me = null;
let route = 'home';
const F = { peopleTab: 'mentee', search: '', sessionsTab: 'upcoming', practiceMentee: 'all', progressMentee: '' };

// ================= Domain =================
const P = (id) => S.participants.find((p) => p.id === id);
const nameOf = (id) => (id === S.programme.lead.id ? S.programme.lead.name : P(id)?.name || 'Former member');
const mentees = () => S.participants.filter((p) => p.role === 'mentee');
const mentors = () => S.participants.filter((p) => p.role === 'mentor');
const matchOf = (menteeId) => S.matches.find((m) => m.mentee_id === menteeId);
const matchById = (id) => S.matches.find((m) => m.id === id);
const pairLabel = (m) => (m ? `${firstName(nameOf(m.mentor_id))} & ${firstName(nameOf(m.mentee_id))}` : '');
const W = () => Number(S.programme.weeks) || 8;
const target = () => Number(S.programme.practice_target) || 2;
const progWeek = (iso = today()) => { const d = daysBetween(S.programme.start_date, iso); return d < 0 ? 0 : Math.floor(d / 7) + 1; };
const activeWeek = () => Math.min(Math.max(progWeek(), 1), W());
const weekInfo = (w) => CURRICULUM[w - 1] || { week: w, title: `Week ${w}`, focus: '', activities: [], practice: 'Agree a practice task with your mentor.' };
const stageWeek = (key) => ({ baseline: 1, midpoint: Math.ceil(W() / 2), final: W() }[key]);
const isCoach = () => me.role !== 'mentee';
const isLead = () => me.role === 'lead';

const myMatches = () => (isLead() ? S.matches : S.matches.filter((m) => (me.role === 'mentor' ? m.mentor_id : m.mentee_id) === me.id));
const myMenteeIds = () => (me.role === 'mentee' ? [me.id] : isLead() ? mentees().map((p) => p.id) : myMatches().map((m) => m.mentee_id));
const mySessions = () => { const ids = new Set(myMatches().map((m) => m.id)); return S.sessions.filter((s) => ids.has(s.match_id)); };
const myLogs = () => { const ids = new Set(myMenteeIds()); return S.practice_logs.filter((l) => ids.has(l.participant_id)); };
const byDate = (a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''));
const logsInWeek = (pid, w) => S.practice_logs.filter((l) => l.participant_id === pid && progWeek(l.date) === w);
const assessmentAvg = (a) => avg(RUBRIC.map((r) => Number(a.scores?.[r.key])).filter((n) => !Number.isNaN(n)));
const stageOf = (pid, key) => S.assessments.find((a) => a.participant_id === pid && a.stage === key);
const latestAssessment = (pid) => [...STAGES].reverse().map((s) => stageOf(pid, s.key)).find(Boolean);
const growthOf = (pid) => { const b = stageOf(pid, 'baseline'); const l = latestAssessment(pid); return b && l && l !== b ? assessmentAvg(l) - assessmentAvg(b) : null; };
const dueAssessments = (pid) => STAGES.filter((s) => progWeek() >= stageWeek(s.key) && !stageOf(pid, s.key));
const sessionState = (s) => (s.status === 'completed' ? 'completed' : s.date < today() ? 'overdue' : 'scheduled');
const upcomingOf = (arr) => arr.filter((s) => s.status !== 'completed' && s.date >= today()).sort(byDate);

function matchHealth(m) {
  const done = S.sessions.filter((s) => s.match_id === m.id && s.status === 'completed').map((s) => s.date).sort();
  const last = done.at(-1) || null;
  const gap = Math.max(0, daysBetween(last || m.start_date, today()));
  const lim = Number(S.programme.at_risk_days) || 14;
  return { last, gap, completed: done.length, level: gap >= lim ? 'risk' : gap >= Math.ceil(lim * 0.7) ? 'watch' : 'ok' };
}

function attention() {
  const items = [];
  const w = progWeek();
  const live = w >= 1 && w <= W();
  if (isLead()) {
    const un = mentees().filter((p) => p.status === 'active' && !matchOf(p.id));
    if (un.length) items.push({ tone: 'gold', icon: 'users', title: un.length === 1 ? `${un[0].name} needs a mentor` : `${un.length} mentees need a mentor`, go: 'people' });
  }
  if (live && S.programme.automations?.at_risk) {
    myMatches().forEach((m) => { const h = matchHealth(m); if (h.level !== 'ok') items.push({ tone: h.level === 'risk' ? 'coral' : 'gold', icon: 'alert', title: `${pairLabel(m)} · ${h.gap} days since last session`, go: 'sessions' }); });
  }
  const overdue = mySessions().filter((s) => sessionState(s) === 'overdue').length;
  if (overdue) items.push({ tone: 'gold', icon: 'clock', title: `${plural(overdue, 'session')} to wrap up`, go: 'sessions', tab: 'past' });
  if (live) {
    const behind = myMenteeIds().filter((id) => matchOf(id) && logsInWeek(id, w).length < target());
    if (behind.length) items.push({ tone: 'green', icon: 'mic', title: behind.length <= 2 ? `${behind.map((id) => firstName(nameOf(id))).join(' & ')} behind on practice` : `${behind.length} mentees behind on practice`, go: 'practice' });
  }
  const due = myMenteeIds().filter((id) => matchOf(id)).flatMap((id) => dueAssessments(id).map((s) => [id, s]));
  if (due.length) items.push({ tone: 'blue', icon: 'target', title: due.length === 1 ? `${firstName(nameOf(due[0][0]))} · ${due[0][1].label.toLowerCase()} score due` : `${due.length} scores due`, go: 'progress' });
  return items;
}

// ================= Routes =================
const ALL = ['lead', 'mentor', 'mentee'];
const ROUTES = {
  home: { label: 'Overview', icon: 'home', roles: ALL },
  people: { label: 'People', icon: 'users', roles: ['lead'] },
  sessions: { label: 'Sessions', icon: 'calendar', roles: ALL },
  practice: { label: 'Practice', icon: 'mic', roles: ALL },
  progress: { label: 'Progress', icon: 'target', roles: ALL },
  plan: { label: 'Plan', icon: 'book', roles: ALL },
  settings: { label: 'Settings', icon: 'settings', roles: ['lead'] },
};
const allowed = (r) => ROUTES[r]?.roles.includes(me.role);
const tabsFor = () => (isLead() ? ['home', 'people', 'sessions', 'practice', 'progress'] : ['home', 'sessions', 'practice', 'progress', 'plan']);
const ROLE_LABEL = { lead: 'Programme lead', mentor: 'Mentor', mentee: 'Mentee' };

function greeting() { const h = new Date().getHours(); return `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, ${firstName(me.name)}`; }
function timeline() { const w = progWeek(); return w === 0 ? `Starts ${fmt(S.programme.start_date)}` : w > W() ? 'Complete' : `Week ${w} of ${W()}`; }

// ================= Components =================
const btn = (label, act, { variant = 'secondary', ico = '', attrs = '', iconOnlyMobile = false } = {}) =>
  `<button type="button" class="button button-${variant} ${iconOnlyMobile ? 'collapse' : ''}" data-act="${act}" ${attrs} ${iconOnlyMobile ? `aria-label="${esc(label)}"` : ''}>${ico ? icon(ico) : ''}<span>${esc(label)}</span></button>`;
const addBtn = (act, label, attrs = '') => btn(label, act, { variant: 'primary', ico: 'plus', attrs, iconOnlyMobile: true });
const textBtn = (label, act, data = {}) => `<button type="button" class="text-button" data-act="${act}" ${dataAttrs(data)}>${esc(label)}</button>`;
const panel = (title, body, { action = '', cls = '' } = {}) => `<article class="panel ${cls}">${title ? `<div class="panel-head"><h2>${esc(title)}</h2>${action}</div>` : ''}${body}</article>`;
const bar = (p, cls = '') => `<div class="progress ${cls}"><span style="width:${p}%"></span></div>`;
const badge = (text, tone = '') => `<span class="badge ${tone ? `badge-${tone}` : ''}">${esc(text)}</span>`;
const seg = (key, options, value) => `<div class="seg" role="tablist">${options.map(([v, l]) => `<button type="button" role="tab" aria-selected="${v === value}" data-act="seg" data-key="${key}" data-val="${v}">${esc(l)}</button>`).join('')}</div>`;
const dots = (n, of, cls = '') => `<span class="dots ${cls}" role="img" aria-label="${n} of ${of}">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const dateTile = (iso) => `<span class="date-tile"><small>${esc(fmt(iso, { month: 'short' }))}</small><b>${esc(fmt(iso, { day: 'numeric' }))}</b></span>`;
const empty = (text, action = '') => `<div class="empty"><span class="empty-icon">${icon('sparkle')}</span><p>${esc(text)}</p>${action}</div>`;
const scorePill = (v) => (v == null || v === '' ? '<span class="score score-none">–</span>' : `<span class="score score-${Math.round(v)}">${esc(v)}</span>`);

// List item (strings are HTML — callers escape user text)
function item({ lead = '', title = '', sub = '', trail = '', act = null, data = {}, href = null, chevron = null, tail = '' }) {
  const chev = chevron ?? Boolean(act || href);
  const inner = `${lead ? `<span class="item-lead">${lead}</span>` : ''}<span class="item-main"><span class="item-title">${title}</span>${sub ? `<span class="item-sub">${sub}</span>` : ''}</span>${trail ? `<span class="item-trail">${trail}</span>` : ''}${chev ? `<span class="chev">${icon('chevron-right')}</span>` : ''}`;
  const hit = act ? `<button type="button" class="item-hit" data-act="${act}" ${dataAttrs(data)}>${inner}</button>`
    : href ? `<a class="item-hit" href="${esc(href)}" target="_blank" rel="noopener">${inner}</a>`
    : `<span class="item-hit static">${inner}</span>`;
  return `<div class="item">${hit}${tail ? `<span class="item-tail">${tail}</span>` : ''}</div>`;
}
const items = (arr) => `<div class="items">${arr.join('')}</div>`;

function metric({ ico, tone, trend = '', value, label, p = 0, foot = '', barCls = '' }) {
  return `<article class="metric"><div class="metric-head"><span class="chip chip-${tone}">${icon(ico)}</span><span class="trend">${esc(trend)}</span></div>
    <strong>${value}</strong><p>${esc(label)}</p>${bar(p, barCls)}<small>${esc(foot)}</small></article>`;
}

function chart(values, labels, { max = null, highlight = null, fmtVal = (v) => v } = {}) {
  const top = max ?? Math.max(1, ...values.map((v) => v ?? 0));
  return `<div class="chart">${values.map((v, i) => `<div class="col ${i === highlight ? 'cur' : ''}"><b>${v == null ? '' : esc(fmtVal(v))}</b><i style="height:${v == null ? 0 : Math.max(4, (v / top) * 100)}%"></i><span>${esc(labels[i])}</span></div>`).join('')}</div>`;
}

// Form fields (stacked labels)
const field = (label, control, attrs = '') => `<label class="field" ${attrs}><span>${label}</span>${control}</label>`;
const input = (name, value = '', attrs = '') => `<input name="${name}" value="${esc(value)}" ${attrs}>`;
const select = (name, options, value, attrs = '') => `<select name="${name}" ${attrs}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const textarea = (name, value = '', attrs = '') => `<textarea name="${name}" rows="3" ${attrs}>${esc(value)}</textarea>`;
const toggle = (name, label, on) => `<label class="toggle-row"><span>${label}</span><input type="checkbox" class="switch" name="${name}" ${on ? 'checked' : ''}></label>`;
const range = (name, label, value, max) => `<label class="range-row"><span>${label}</span><input type="range" name="${name}" min="1" max="${max}" step="1" value="${value}" aria-valuetext="${value} of ${max}"><output>${value}</output></label>`;
const row2 = (a, b) => `<div class="form-row">${a}${b}</div>`;
const footBtn = (label, act, id, danger = false) => `<button type="button" class="button button-ghost ${danger ? 'danger' : ''}" data-act="${act}" data-id="${id}">${esc(label)}</button>`;

// ================= Pages =================
// Each page returns { title, sub, actions, back, body }.
const PAGES = {};

function weekBanner() {
  const w = progWeek();
  if (w < 1 || w > W()) {
    return `<section class="week-banner"><div class="week-num"><b>${w < 1 ? icon('calendar') : icon('check')}</b></div><div class="wb-text"><h2>${w < 1 ? `Starts ${esc(fmtLong(S.programme.start_date))}` : 'Programme complete'}</h2><p>${w < 1 ? 'Get ready for week 1.' : 'Agree a 30-day continuation plan.'}</p></div>${btn('Plan', 'go', { variant: 'glass', ico: 'book', attrs: 'data-to="plan"' })}</section>`;
  }
  const info = weekInfo(w);
  return `<section class="week-banner"><div class="week-num"><small>Week</small><b>${w}</b><small>of ${W()}</small></div>
    <div class="wb-text"><h2>${esc(info.title)}</h2><p>${icon('mic')}<span>${esc(info.practice)}</span></p></div>
    ${btn('Plan', 'go', { variant: 'glass', ico: 'book', attrs: 'data-to="plan"' })}</section>`;
}

PAGES.home = () => (isCoach() ? homeCoach() : homeMentee());

function homeCoach() {
  const cw = activeWeek();
  const ids = myMenteeIds();
  const matched = ids.filter((id) => matchOf(id));
  const sess = mySessions();
  const done = sess.filter((s) => s.status === 'completed').length;
  const wkStart = addDays(S.programme.start_date, (cw - 1) * 7);
  const thisWeek = sess.filter((s) => s.date >= wkStart && s.date < addDays(wkStart, 7)).length;
  const logs = matched.reduce((n, id) => n + Math.min(logsInWeek(id, cw).length, target()), 0);
  const logsTarget = matched.length * target();
  const growths = ids.map(growthOf).filter((g) => g != null);
  const scored = ids.filter((id) => stageOf(id, 'baseline')).length;
  const att = attention();
  const next = upcomingOf(sess).slice(0, 4);
  const unmatched = ids.length - matched.length;

  const body = `${weekBanner()}
  <div class="metric-grid">
    ${metric({ ico: 'users', tone: 'coral', trend: isLead() ? plural(mentors().length, 'mentor') : '', value: ids.length, label: 'Mentees', p: pct(matched.length, ids.length), foot: unmatched ? `${unmatched} without a mentor` : 'All matched' })}
    ${metric({ ico: 'calendar', tone: 'blue', trend: `${thisWeek} this week`, value: done, label: 'Sessions done', p: pct(done, matched.length * W()), foot: next[0] ? `Next ${fmtLong(next[0].date)}` : 'None scheduled' })}
    ${metric({ ico: 'mic', tone: 'green', trend: `Week ${cw}`, value: `${logs}<span class="of">/${logsTarget}</span>`, label: 'Practice this week', p: pct(logs, logsTarget), foot: `${target()} per mentee` })}
    ${metric({ ico: 'target', tone: 'gold', trend: `${scored}/${ids.length} scored`, value: growths.length ? signed(avg(growths)) : '–', label: 'Rubric growth', p: growths.length ? pct(avg(growths), 4) : 0, barCls: 'gold', foot: growths.length ? 'Points since baseline' : `Midpoint in week ${stageWeek('midpoint')}` })}
  </div>
  <div class="dash-grid">
    ${panel('Needs attention', att.length ? items(att.map((a) => item({ lead: `<span class="chip chip-${a.tone}">${icon(a.icon)}</span>`, title: esc(a.title), act: 'go', data: { to: a.go, tab: a.tab } }))) : empty('All clear'), { action: att.length ? badge(String(att.length), 'coral') : badge('Clear', 'green') })}
    ${panel('Up next', next.length ? items(next.map(sessionItem)) : empty('Nothing scheduled', isCoach() && myMatches().length ? btn('Schedule', 'newSession', { ico: 'plus' }) : ''), { action: next.length ? textBtn('All sessions', 'go', { to: 'sessions' }) : '' })}
    ${panel('Mentees', ids.length ? `<div class="table-wrap"><table><thead><tr><th>Mentee</th><th>Mentor</th><th>This week</th><th>Last session</th><th>Score</th></tr></thead><tbody>${ids.map((id) => {
      const p = P(id); const m = matchOf(id); const h = m && matchHealth(m);
      const b = stageOf(id, 'baseline'); const l = latestAssessment(id);
      return `<tr class="click" data-act="viewProgress" data-id="${id}" tabindex="0"><td><span class="person">${avatar(id, p.name)}<span><b>${esc(p.name)}</b><small>${esc(p.focus || '')}</small></span></span></td>
        <td>${m ? esc(nameOf(m.mentor_id)) : badge('No mentor', 'gold')}</td>
        <td>${m ? dots(Math.min(logsInWeek(id, cw).length, target()), target()) : '–'}</td>
        <td>${h ? (h.last ? `<span class="${h.level === 'risk' ? 'text-coral' : ''}">${esc(relDay(h.last))}</span>` : '–') : '–'}</td>
        <td>${b ? `${one(assessmentAvg(b))}${l !== b ? ` → <b>${one(assessmentAvg(l))}</b>` : ''}` : '<span class="muted">–</span>'}</td></tr>`;
    }).join('')}</tbody></table></div>` : empty('No mentees yet', isLead() ? btn('Add person', 'newParticipant', { variant: 'primary', ico: 'plus' }) : ''), { cls: 'span-2', action: textBtn('Progress', 'go', { to: 'progress' }) })}
  </div>`;
  return { title: greeting(), sub: S.programme.name, body };
}

function homeMentee() {
  const cw = activeWeek();
  const m = matchOf(me.id);
  const done = Math.min(logsInWeek(me.id, cw).length, target());
  const next = upcomingOf(mySessions())[0];
  const last = mySessions().filter((s) => s.status === 'completed').sort(byDate).at(-1);
  const b = stageOf(me.id, 'baseline'); const l = latestAssessment(me.id);
  const loc = next && safeUrl(next.location);
  const body = `${weekBanner()}
  ${m ? '' : `<div class="notice">${icon('users')}<span>You’ll be matched with a mentor soon.</span></div>`}
  <div class="dash-grid">
    ${panel('Practice', `<div class="practice-meter">${dots(done, target(), 'lg')}<p><b>${done}</b> of ${target()} this week</p></div>${bar(pct(done, target()))}<div class="panel-foot">${btn('Log practice', 'newPractice', { variant: 'primary', ico: 'plus' })}</div>`)}
    ${panel('Next session', next ? `<div class="next-session">${dateTile(next.date)}<div><b>Week ${next.week} · ${esc(next.title)}</b><span class="muted">${esc(fmtLong(next.date))} · ${esc(fmtTime(next.time))}${m ? ` · ${esc(firstName(nameOf(m.mentor_id)))}` : ''}</span></div></div>${loc ? `<div class="panel-foot"><a class="button button-secondary" href="${esc(loc)}" target="_blank" rel="noopener">${icon('link')}<span>Join</span></a></div>` : ''}` : empty('Not scheduled yet'))}
    ${panel('Commitment', last?.commitment ? `<blockquote class="commitment">${esc(last.commitment)}</blockquote><small class="muted">From week ${last.week}</small>` : empty('Agreed at your next session'))}
    ${panel('Progress', b ? `<div class="growth"><div><small>Baseline</small><b>${one(assessmentAvg(b))}</b></div>${icon('arrow')}<div><small>${l === b ? 'Midpoint' : 'Latest'}</small><b>${l === b ? `Wk ${stageWeek('midpoint')}` : one(assessmentAvg(l))}</b></div></div>${bar(pct(assessmentAvg(l), 5))}` : empty('Scored in week 1'), { action: textBtn('Details', 'go', { to: 'progress' }) })}
  </div>`;
  return { title: `Hi, ${firstName(me.name)}`, sub: timeline(), body };
}

function sessionItem(s) {
  const st = sessionState(s);
  const trail = st === 'overdue' ? badge('Wrap up', 'gold') : st === 'completed' ? badge('Done', 'green') : `<span class="muted">${esc(relDay(s.date))}</span>`;
  return item({ lead: dateTile(s.date), title: `Week ${s.week} · ${esc(s.title)}`, sub: `${esc(pairLabel(matchById(s.match_id)))} · ${esc(fmtTime(s.time))}`, trail, act: 'openSession', data: { id: s.id } });
}

// ---------- People ----------
PAGES.people = () => ({
  title: 'People', sub: `${plural(mentees().length, 'mentee')} · ${plural(mentors().length, 'mentor')}`,
  actions: addBtn('newParticipant', 'Add person'),
  body: `<div class="toolbar">${seg('peopleTab', [['mentee', 'Mentees'], ['mentor', 'Mentors']], F.peopleTab)}
      <label class="search">${icon('search')}<input id="search" type="search" placeholder="Search" value="${esc(F.search)}" aria-label="Search people"></label></div>
    <article class="panel flush"><div class="table-wrap"><table><thead><tr><th>Name</th><th>${F.peopleTab === 'mentee' ? 'Mentor' : 'Mentees'}</th><th class="hide-sm">Focus</th><th>Status</th><th></th></tr></thead><tbody id="peopleRows">${peopleRows()}</tbody></table></div></article>`,
});

function peopleRows() {
  const q = F.search.trim().toLowerCase();
  const rows = S.participants.filter((p) => p.role === F.peopleTab && `${p.name} ${p.email} ${p.focus}`.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  if (!rows.length) return `<tr><td colspan="5">${empty(q ? 'No results' : F.peopleTab === 'mentee' ? 'No mentees yet' : 'No mentors yet')}</td></tr>`;
  return rows.map((p) => {
    let rel;
    if (p.role === 'mentee') { const m = matchOf(p.id); rel = m ? esc(nameOf(m.mentor_id)) : badge('No mentor', 'gold'); }
    else { const ms = S.matches.filter((m) => m.mentor_id === p.id); rel = ms.length ? esc(ms.map((m) => firstName(nameOf(m.mentee_id))).join(', ')) : '<span class="muted">–</span>'; }
    const status = p.status === 'active' ? badge('Active', 'green') : badge(cap(p.status));
    return `<tr class="click" data-act="editParticipant" data-id="${p.id}" tabindex="0"><td><span class="person">${avatar(p.id, p.name)}<span><b>${esc(p.name)}</b><small>${esc(p.email)}</small></span></span></td><td>${rel}</td><td class="hide-sm">${esc(p.focus || '–')}</td><td>${status}</td><td class="chev-cell">${icon('chevron-right')}</td></tr>`;
  }).join('');
}

// ---------- Sessions ----------
PAGES.sessions = () => {
  const all = mySessions();
  const up = upcomingOf(all);
  const past = all.filter((s) => !up.includes(s)).sort(byDate).reverse();
  const shown = F.sessionsTab === 'upcoming' ? up : past;
  const t = today();
  const monday = addDays(t, -((parse(t).getDay() + 6) % 7));
  const strip = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => {
    const n = all.filter((s) => s.date === d).length;
    return `<div class="day ${d === t ? 'today' : ''}"><span>${esc(fmt(d, { weekday: 'short' }))}</span><b>${esc(fmt(d, { day: 'numeric' }))}</b><i class="${n ? 'has' : ''}"></i></div>`;
  }).join('');
  return {
    title: 'Sessions', sub: `${up.length} upcoming`,
    actions: isCoach() && myMatches().length ? addBtn('newSession', 'Schedule') : '',
    body: `<div class="week-strip">${strip}</div>
      <div class="toolbar">${seg('sessionsTab', [['upcoming', 'Upcoming'], ['past', 'Past']], F.sessionsTab)}</div>
      <article class="panel flush">${shown.length ? items(shown.map(sessionItem)) : empty(F.sessionsTab === 'upcoming' ? 'Nothing scheduled' : 'No past sessions')}</article>`,
  };
};

// ---------- Practice ----------
PAGES.practice = () => {
  const ids = myMenteeIds();
  if (F.practiceMentee !== 'all' && !ids.includes(F.practiceMentee)) F.practiceMentee = 'all';
  const logs = myLogs().filter((l) => F.practiceMentee === 'all' || l.participant_id === F.practiceMentee).sort(byDate).reverse();
  const cw = Math.min(progWeek(), W());
  const weeks = Array.from({ length: W() }, (_, i) => i + 1);
  const labels = weeks.map((w) => `W${w}`);
  const perWeek = (fn) => weeks.map((wk) => { if (wk > cw) return null; const v = logs.filter((l) => progWeek(l.date) === wk).map(fn).filter((x) => x != null && x !== '').map(Number); return v.length ? avg(v) : null; });
  const latest = (arr) => [...arr].reverse().find((v) => v != null);
  const anx = perWeek((l) => l.anxiety); const fil = perWeek((l) => l.fillers);
  const counts = weeks.map((wk) => (wk > cw ? null : logs.filter((l) => progWeek(l.date) === wk).length));
  const hl = cw >= 1 ? cw - 1 : null;
  const coachAll = isCoach() && F.practiceMentee === 'all';
  const chartPanel = (title, value, unit, c) => `<article class="panel"><div class="panel-head"><h2>${title}</h2><span class="big-num">${value == null ? '–' : value}<small>${unit}</small></span></div>${c}</article>`;
  return {
    title: 'Practice', sub: `${plural(logs.length, 'session')} logged`,
    actions: addBtn('newPractice', 'Log practice'),
    body: `${isCoach() && ids.length > 1 ? `<div class="toolbar"><select class="picker" id="practiceMentee" aria-label="Mentee">${[['all', 'All mentees'], ...ids.map((id) => [id, nameOf(id)])].map(([v, l]) => `<option value="${esc(v)}" ${v === F.practiceMentee ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>` : ''}
      <div class="grid-3">
        ${chartPanel('Anxiety', latest(anx) == null ? null : one(latest(anx)), '/10', chart(anx, labels, { max: 10, highlight: hl, fmtVal: one }))}
        ${chartPanel('Filler words', latest(fil) == null ? null : Math.round(latest(fil)), '', chart(fil, labels, { highlight: hl, fmtVal: Math.round }))}
        ${chartPanel('Sessions', counts[hl] ?? null, ' this week', chart(counts, labels, { highlight: hl }))}
      </div>
      <article class="panel flush">${logs.length ? `<div class="table-wrap"><table><thead><tr><th>Date</th>${coachAll ? '<th>Mentee</th>' : ''}<th>Type</th><th>Min</th><th>Anxiety</th><th>Fillers</th><th></th></tr></thead><tbody>${logs.map((l) => {
        const url = safeUrl(l.recording_url);
        return `<tr class="click" data-act="editPractice" data-id="${l.id}" tabindex="0"><td><b>${esc(fmt(l.date))}</b></td>${coachAll ? `<td>${esc(nameOf(l.participant_id))}</td>` : ''}<td>${esc(l.kind)}${url ? ` <span class="muted">${icon('link')}</span>` : ''}</td><td>${esc(l.minutes)}</td><td>${l.anxiety ?? '–'}</td><td>${l.fillers ?? '–'}</td><td class="chev-cell">${icon('chevron-right')}</td></tr>`;
      }).join('')}</tbody></table></div>` : empty('No practice logged yet', btn('Log practice', 'newPractice', { variant: 'primary', ico: 'plus' }))}</article>`,
  };
};

// ---------- Progress ----------
PAGES.progress = () => {
  const ids = myMenteeIds();
  if (me.role === 'mentee') return progressDetail(me.id);
  if (F.progressMentee && ids.includes(F.progressMentee)) return progressDetail(F.progressMentee);
  F.progressMentee = '';
  return {
    title: 'Progress', sub: 'Rubric scores, 1–5',
    actions: btn('Export', 'downloadSummary', { ico: 'download', iconOnlyMobile: true }),
    body: ids.length ? `<div class="grid-3">${ids.map((id) => {
      const l = latestAssessment(id); const g = growthOf(id); const m = matchOf(id);
      return `<button type="button" class="mentee-card" data-act="viewProgress" data-id="${id}">
        <span class="person">${avatar(id, nameOf(id))}<span><b>${esc(nameOf(id))}</b><small>${m ? esc(nameOf(m.mentor_id)) : 'No mentor'}</small></span></span>
        <span class="mc-score"><b>${l ? one(assessmentAvg(l)) : '–'}</b><small>/ 5</small>${g != null ? badge(signed(g), 'green') : ''}</span>
        ${bar(l ? pct(assessmentAvg(l), 5) : 0)}
        <span class="stages">${STAGES.map((s) => `<span class="${stageOf(id, s.key) ? 'on' : ''}">${s.label}</span>`).join('')}</span>
      </button>`;
    }).join('')}</div>` : `<article class="panel">${empty('No mentees yet')}</article>`,
  };
};

function progressDetail(pid) {
  const stages = STAGES.map((s) => ({ ...s, a: stageOf(pid, s.key) }));
  const b = stages[0].a; const latest = latestAssessment(pid);
  const g = growthOf(pid);
  const coach = isCoach();
  const m = matchOf(pid);
  const body = latest ? `
    <div class="metric-grid">
      ${stages.map((s) => `<article class="metric small"><p>${s.label}</p><strong>${s.a ? one(assessmentAvg(s.a)) : '–'}</strong>${bar(s.a ? pct(assessmentAvg(s.a), 5) : 0)}<small>${s.a ? esc(fmt(s.a.date)) : `Week ${stageWeek(s.key)}`}</small></article>`).join('')}
      <article class="metric small"><p>Change</p><strong class="${g > 0 ? 'text-up' : ''}">${signed(g)}</strong>${bar(g > 0 ? pct(g, 4) : 0, 'gold')}<small>Since baseline</small></article>
    </div>
    <div class="dash-grid">
      ${panel('Rubric', `<div class="table-wrap"><table class="rubric"><thead><tr><th>Skill</th>${stages.map((s) => `<th>${s.label}</th>`).join('')}<th>Change</th></tr></thead><tbody>${RUBRIC.map((r) => {
        const ch = b && latest !== b ? Number(latest.scores[r.key]) - Number(b.scores[r.key]) : null;
        return `<tr><td>${esc(r.label)}</td>${stages.map((s) => `<td>${scorePill(s.a?.scores[r.key])}</td>`).join('')}<td class="${ch > 0 ? 'text-up' : ch < 0 ? 'text-coral' : 'muted'}">${ch == null ? '–' : `${ch > 0 ? '+' : ''}${ch}`}</td></tr>`;
      }).join('')}</tbody></table></div>`, { cls: 'span-2 flush-table' })}
      ${coach ? panel('Scores', items(stages.filter((s) => s.a).map((s) => item({ title: s.label, sub: esc(fmtLong(s.a.date)), trail: `<b>${one(assessmentAvg(s.a))}</b>`, act: 'editAssessment', data: { id: s.a.id } }))), { cls: 'span-2' }) : ''}
    </div>`
    : `<article class="panel">${empty('Not scored yet', coach ? btn('Score baseline', 'newAssessment', { variant: 'primary', ico: 'plus', attrs: `data-mentee="${pid}" data-stage="baseline"` }) : '')}</article>`;
  return {
    title: coach ? nameOf(pid) : 'Progress', sub: m ? `with ${nameOf(coach ? m.mentor_id : m.mentor_id)}` : '', back: coach,
    actions: coach ? addBtn('newAssessment', 'Score', `data-mentee="${pid}"`) : '',
    body,
  };
}

// ---------- Plan ----------
PAGES.plan = () => {
  const w = progWeek();
  const resItem = (r) => {
    const url = safeUrl(r.url);
    if (isLead()) return item({ lead: `<span class="chip chip-green">${icon(url ? 'link' : 'book')}</span>`, title: esc(r.title), sub: esc(r.kind), act: 'editResource', data: { id: r.id }, tail: url ? `<a class="icon-button" href="${esc(url)}" target="_blank" rel="noopener" aria-label="Open ${esc(r.title)}">${icon('link')}</a>` : '' });
    return item({ lead: `<span class="chip chip-green">${icon(url ? 'link' : 'book')}</span>`, title: esc(r.title), sub: esc(r.kind), href: url || null });
  };
  const forWeek = (wk) => S.resources.filter((r) => Number(r.week) === wk);
  const general = S.resources.filter((r) => !r.week || r.week > W());
  return {
    title: 'Plan', sub: `${W()} weeks · public speaking`,
    actions: isLead() ? addBtn('newResource', 'Resource') : '',
    body: `<div class="week-grid">${Array.from({ length: W() }, (_, i) => weekInfo(i + 1)).map((c) => `
      <details class="week-card ${c.week === w ? 'cur' : c.week < w ? 'done' : ''}" ${c.week === w ? 'open' : ''}>
        <summary><span class="wk">${c.week < w ? icon('check') : c.week}</span><span class="wk-title"><b>${esc(c.title)}</b>${c.week === w ? '<small>This week</small>' : ''}</span><span class="chev">${icon('chevron-down')}</span></summary>
        <div class="wk-body">
          ${c.activities.length ? `<ul>${c.activities.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
          <p class="wk-practice">${icon('mic')}<span>${esc(c.practice)}</span></p>
          ${c.week === 1 ? `<p class="wk-label">First-session questions</p><ul>${FIRST_QUESTIONS.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}
          ${forWeek(c.week).length ? items(forWeek(c.week).map(resItem)) : ''}
        </div>
      </details>`).join('')}</div>
      <div class="dash-grid">
        ${panel('Every session', items(AGENDA.map((a) => item({ lead: `<span class="mins">${a.minutes}′</span>`, title: esc(a.title), sub: esc(a.detail) }))))}
        ${panel('Feedback', `<blockquote class="commitment">${esc(FEEDBACK_FORMULA)}</blockquote>`)}
        ${general.length ? panel('Resources', items(general.map(resItem)), { cls: 'span-2' }) : ''}
      </div>`,
  };
};

// ---------- Settings ----------
PAGES.settings = () => {
  const p = S.programme;
  return {
    title: 'Settings', sub: '',
    body: `<form data-form="settings"><div class="dash-grid">
      ${panel('Programme', `${field('Name', input('name', p.name, 'required maxlength="80"'))}
        ${row2(field('Start date', input('start_date', p.start_date, 'type="date" required')), field('Weeks', input('weeks', p.weeks, 'type="number" min="4" max="16" required')))}
        ${field('Practice sessions per week', input('practice_target', p.practice_target, 'type="number" min="1" max="7" required'))}`)}
      ${panel('You', `${field('Name', input('lead_name', p.lead.name, 'required maxlength="80"'))}
        ${field('Email', input('lead_email', p.lead.email, 'type="email" required'))}
        ${toggle('at_risk', 'Flag inactive pairs', p.automations?.at_risk)}
        ${field('After how many days', input('at_risk_days', p.at_risk_days, 'type="number" min="5" max="60" required'))}`)}
      </div><div class="form-actions"><button class="button button-primary" type="submit">${icon('check')}<span>Save changes</span></button></div></form>
      ${LIVE
        ? panel('Data', `<div class="button-row">${btn('Export backup', 'exportData', { ico: 'download' })}</div><p class="fine">Data is saved to your programme’s database and shared with your mentors and mentees.</p>`)
        : panel('Data', `<div class="button-row">${btn('Export backup', 'exportData', { ico: 'download' })}${btn('Import backup', 'importData', { ico: 'upload' })}${btn('Load demo data', 'resetDemo', { ico: 'sparkle' })}${btn('Start empty', 'clearAll', { variant: 'ghost danger' })}</div><p class="fine">Demo · data is stored on this device only.</p>`)}`,
  };
};

// ================= Render =================
function renderShell() {
  const navItem = (k) => `<button type="button" class="nav-item" data-act="go" data-to="${k}" ${k === route ? 'aria-current="page"' : ''}>${icon(ROUTES[k].icon)}<span>${ROUTES[k].label}</span>${k === 'people' ? `<span class="nav-count">${S.participants.length}</span>` : ''}</button>`;
  $('#nav').innerHTML = Object.keys(ROUTES).filter(allowed).map(navItem).join('');
  $('#tabbar').innerHTML = tabsFor().map((k) => `<button type="button" class="tab" data-act="go" data-to="${k}" ${k === route ? 'aria-current="page"' : ''}>${icon(ROUTES[k].icon)}<span>${ROUTES[k].label}</span></button>`).join('');
  $('#progName').textContent = S.programme.name;
  $('#progMeta').textContent = timeline();
  $('#progBar').style.width = `${pct(Math.min(progWeek(), W()), W())}%`;
  $('#userCard').innerHTML = `${avatar(me.id, me.name)}<span><b>${esc(me.name)}</b><small>${ROLE_LABEL[me.role]}</small></span>`;
  $('#mobileAvatar').innerHTML = avatar(me.id, me.name);
}

function render({ focus = false } = {}) {
  if (!allowed(route)) route = 'home';
  renderShell();
  const pg = PAGES[route]();
  $('#pageTitle').textContent = pg.title;
  $('#pageSub').textContent = pg.sub || '';
  $('#pageSub').hidden = !pg.sub;
  $('#pageBack').hidden = !pg.back;
  $('#pageActions').innerHTML = pg.actions || '';
  $('#view').innerHTML = pg.body;
  document.title = `${ROUTES[route].label} · MentorFlow`;
  if (focus) $('#pageTitle').focus({ preventScroll: true });
}

function navigate(r, opts = {}) {
  route = ROUTES[r] && allowed(r) ? r : 'home';
  if (opts.tab) F.sessionsTab = opts.tab;
  if (location.hash.slice(1) !== route) history.replaceState(null, '', `#${route}`);
  render({ focus: true });
  window.scrollTo({ top: 0 });
}

async function refresh() {
  me = await api.auth.current();
  if (!me) return showLogin();
  S = await api.loadAll();
  render();
}

let toastTimer;
function toast(msg, tone = '') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast show ${tone}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ================= Modal =================
let lastFocus = null;
let submitHandler = null;
function openModal({ title, body, onSubmit = null, submit = 'Save', footer = '', wide = false }) {
  lastFocus = document.activeElement;
  const m = $('#modal');
  m.classList.toggle('wide', wide);
  m.innerHTML = `<form id="modalForm"><header class="modal-head"><h2 id="modalTitle">${esc(title)}</h2><button type="button" class="icon-button" data-close aria-label="Close">${icon('x')}</button></header>
    <div class="modal-body">${body}<p class="form-error" role="alert" hidden></p></div>
    <footer class="modal-foot">${footer}<span class="spacer"></span>${onSubmit ? `<button type="button" class="button button-secondary" data-close>Cancel</button><button type="submit" class="button button-primary">${esc(submit)}</button>` : '<button type="button" class="button button-secondary" data-close>Close</button>'}</footer></form>`;
  submitHandler = onSubmit;
  $('#modalBackdrop').hidden = false;
  document.body.classList.add('no-scroll');
  ($('#modal .modal-body input:not([type=hidden]):not([disabled]), #modal .modal-body select, #modal .modal-body textarea') || $('#modal [data-close]'))?.focus();
}
function closeModal() {
  if ($('#modalBackdrop').hidden) return;
  $('#modalBackdrop').hidden = true;
  $('#modal').innerHTML = '';
  submitHandler = null;
  document.body.classList.remove('no-scroll');
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}
function trapFocus(e) {
  if (e.key !== 'Tab' || $('#modalBackdrop').hidden) return;
  const els = $$('#modal button, #modal input, #modal select, #modal textarea, #modal a[href]').filter((el) => !el.disabled && el.offsetParent !== null);
  if (!els.length) return;
  const first = els[0]; const last = els.at(-1);
  if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
  else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
}

// ================= Forms =================
function participantForm(p = {}) {
  const isNew = !p.id;
  const role = p.role || F.peopleTab;
  const m = p.id ? matchOf(p.id) : null;
  const mentorOpts = [['', 'None'], ...mentors().filter((x) => x.status === 'active' || x.id === m?.mentor_id).map((x) => [x.id, x.name])];
  openModal({
    title: isNew ? 'New person' : p.name, submit: isNew ? 'Add' : 'Save',
    body: `${field('Full name', input('name', p.name, 'required maxlength="80" autocomplete="off"'))}
      ${field('Email', input('email', p.email, 'type="email" required autocomplete="off"'))}
      ${row2(field('Role', select('role', [['mentee', 'Mentee'], ['mentor', 'Mentor']], role)), isNew ? field('Status', select('status', [['active', 'Active']], 'active', 'disabled')) : field('Status', select('status', [['active', 'Active'], ['paused', 'Paused'], ['completed', 'Completed']], p.status)))}
      ${field('Mentor', select('mentor_id', mentorOpts, m?.mentor_id || ''), `data-only="mentee" ${role === 'mentor' ? 'hidden' : ''}`)}
      ${row2(field('Focus', input('focus', p.focus, 'maxlength="80" placeholder="e.g. Interviews"')), field('Goal', input('goal', p.goal, 'maxlength="140" placeholder="Optional"')))}
      ${toggle('recording_consent', 'Can be recorded', p.recording_consent ?? true)}`,
    footer: isNew ? '' : `${footBtn('Remove', 'deleteParticipant', p.id, true)}${LIVE ? footBtn(p.user_id ? 'Resend invite' : 'Send invite', 'invitePerson', p.id) : ''}`,
    async onSubmit(d) {
      const email = clean(d.email).toLowerCase();
      if (S.participants.some((x) => x.id !== p.id && x.email.toLowerCase() === email) || S.programme.lead.email.toLowerCase() === email) throw new Error('That email is already in use.');
      if (!isNew && p.role !== d.role && S.matches.some((x) => x.mentor_id === p.id || x.mentee_id === p.id)) throw new Error(p.role === 'mentor' ? 'Reassign their mentees first.' : 'Set their mentor to None first.');
      const want = d.role === 'mentee' ? d.mentor_id || '' : '';
      const cur = isNew ? null : matchOf(p.id);
      if (!want && cur && !confirm(`Remove ${firstName(p.name)}’s mentor? Their sessions will be deleted.`)) return false;
      const rec = { name: clean(d.name), email, role: d.role, focus: clean(d.focus), goal: clean(d.goal), recording_consent: d.recording_consent === 'on', status: d.status || p.status || 'active', joined: p.joined || today() };
      const saved = isNew ? await api.insert('participants', rec) : await api.update('participants', p.id, rec);
      if (d.role === 'mentee') {
        if (want && !cur) await api.insert('matches', { mentor_id: want, mentee_id: saved.id, start_date: today() });
        else if (want && cur && cur.mentor_id !== want) await api.update('matches', cur.id, { mentor_id: want });
        else if (!want && cur) await api.remove('matches', cur.id);
      }
      if (isNew && LIVE) afterSave = () => sendInvite(saved.id);
      toast(isNew ? `${rec.name} added` : 'Saved');
    },
  });
}

function sessionForm(s = {}) {
  const isNew = !s.id;
  const ms = myMatches();
  const date = s.date || addDays(today(), 1);
  openModal({
    title: isNew ? 'Schedule session' : 'Edit session', submit: isNew ? 'Schedule' : 'Save',
    body: `${field('Pair', select('match_id', ms.map((m) => [m.id, pairLabel(m)]), s.match_id || ms[0]?.id))}
      ${row2(field('Date', input('date', date, 'type="date" required')), field('Time', input('time', s.time || '10:00', 'type="time"')))}
      ${field('Week', select('week', Array.from({ length: W() }, (_, i) => [i + 1, `Week ${i + 1} · ${weekInfo(i + 1).title}`]), s.week || Math.min(Math.max(progWeek(date), 1), W())))}
      ${field('Meeting link', input('location', s.location, 'type="url" placeholder="https://… (optional)"'))}`,
    async onSubmit(d) {
      const url = clean(d.location);
      if (url && !safeUrl(url)) throw new Error('Links must start with https://');
      const rec = { match_id: d.match_id, date: d.date, time: d.time, week: Number(d.week), title: weekInfo(Number(d.week)).title, location: url };
      if (isNew) await api.insert('sessions', { ...rec, status: 'scheduled', agenda_done: [], notes: '', commitment: '' });
      else await api.update('sessions', s.id, rec);
      toast(isNew ? 'Session scheduled' : 'Saved');
    },
  });
}

function sessionDetail(s) {
  const coach = isCoach();
  const done = new Set(s.agenda_done || []);
  const loc = safeUrl(s.location);
  openModal({
    wide: true, title: `Week ${s.week} · ${s.title}`, submit: 'Save',
    body: `<div class="modal-meta"><span>${icon('users')}${esc(pairLabel(matchById(s.match_id)))}</span><span>${icon('calendar')}${esc(fmtLong(s.date))} · ${esc(fmtTime(s.time))}</span>${loc ? `<a href="${esc(loc)}" target="_blank" rel="noopener">${icon('link')}Join</a>` : ''}</div>
      <div class="detail-grid">
        <div><p class="wk-label">Agenda</p><div class="agenda">${AGENDA.map((a, i) => `<label class="check"><input type="checkbox" name="agenda" value="${i}" ${done.has(i) ? 'checked' : ''} ${coach ? '' : 'disabled'}><span>${esc(a.title)}</span><small>${a.minutes}′</small></label>`).join('')}</div></div>
        <div>${coach ? field('Notes', textarea('notes', s.notes, 'rows="5"')) : s.notes ? `<p class="wk-label">Notes</p><p class="readonly">${esc(s.notes)}</p>` : ''}
          ${field('Commitment', input('commitment', s.commitment, 'maxlength="200" placeholder="One task for next week"'))}
          ${coach ? toggle('completed', 'Completed', s.status === 'completed') : ''}</div>
      </div>`,
    footer: coach ? `${footBtn('Edit', 'editSession', s.id)}${footBtn('Delete', 'deleteSession', s.id, true)}` : '',
    async onSubmit(d, form) {
      const patch = { commitment: clean(d.commitment) };
      if (coach) Object.assign(patch, { notes: clean(d.notes), agenda_done: $$('[name=agenda]:checked', form).map((x) => Number(x.value)), status: d.completed === 'on' ? 'completed' : 'scheduled' });
      await api.update('sessions', s.id, patch);
      toast('Saved');
    },
  });
}

function assessmentForm(a = {}, menteeId = '', stageKey = '') {
  const isNew = !a.id;
  const ids = myMenteeIds();
  const pid = a.participant_id || menteeId || ids[0];
  const firstMissing = STAGES.find((s) => !stageOf(pid, s.key))?.key || 'final';
  openModal({
    wide: true, title: isNew ? 'Score' : `${cap(a.stage)} · ${nameOf(a.participant_id)}`, submit: 'Save',
    body: `${isNew ? row2(field('Mentee', select('participant_id', ids.map((id) => [id, nameOf(id)]), pid)), field('Stage', select('stage', STAGES.map((s) => [s.key, s.label]), stageKey || firstMissing))) : ''}
      ${field('Date', input('date', a.date || today(), 'type="date" required'))}
      <div class="range-grid">${RUBRIC.map((r) => range(r.key, esc(r.label), a.scores?.[r.key] ?? 3, 5)).join('')}</div>
      ${field('Notes', textarea('notes', a.notes))}`,
    footer: isNew ? '' : footBtn('Delete', 'deleteAssessment', a.id, true),
    async onSubmit(d) {
      const participant_id = isNew ? d.participant_id : a.participant_id;
      const stage = isNew ? d.stage : a.stage;
      const rec = { date: d.date, notes: clean(d.notes), scores: Object.fromEntries(RUBRIC.map((r) => [r.key, Number(d[r.key])])), assessor_id: me.id };
      const existing = isNew && stageOf(participant_id, stage);
      if (existing && !confirm(`Replace ${firstName(nameOf(participant_id))}’s ${stage} score?`)) return false;
      if (existing || !isNew) await api.update('assessments', existing ? existing.id : a.id, rec);
      else await api.insert('assessments', { participant_id, stage, ...rec });
      F.progressMentee = participant_id;
      toast('Scores saved');
    },
  });
}

function practiceForm(l = {}) {
  const isNew = !l.id;
  const ids = myMenteeIds().filter((id) => me.role === 'mentee' || matchOf(id) || isLead());
  if (!ids.length) return toast('Add a mentee first');
  const pid = l.participant_id || (F.practiceMentee !== 'all' ? F.practiceMentee : ids[0]);
  openModal({
    title: isNew ? 'Log practice' : 'Practice entry', submit: 'Save',
    body: `${isCoach() ? field('Mentee', select('participant_id', ids.map((id) => [id, nameOf(id)]), pid)) : ''}
      ${row2(field('Date', input('date', l.date || today(), `type="date" required max="${today()}"`)), field('Minutes', input('minutes', l.minutes ?? 20, 'type="number" min="1" max="240" required')))}
      ${field('Type', select('kind', PRACTICE_KINDS.map((k) => [k, k]), l.kind || PRACTICE_KINDS[0]))}
      ${range('anxiety', 'Anxiety', l.anxiety ?? 5, 10)}
      ${row2(field('Filler words', input('fillers', l.fillers ?? '', 'type="number" min="0" max="200" placeholder="Optional"')), field('Recording link', input('recording_url', l.recording_url, 'type="url" placeholder="Optional"')))}
      ${field('Reflection', textarea('reflection', l.reflection, 'placeholder="What worked, what to change"'))}`,
    footer: isNew ? '' : footBtn('Delete', 'deletePractice', l.id, true),
    async onSubmit(d) {
      const url = clean(d.recording_url);
      if (url && !safeUrl(url)) throw new Error('Links must start with https://');
      const rec = { participant_id: isCoach() ? d.participant_id : me.id, date: d.date, minutes: num(d.minutes, 0), kind: d.kind, anxiety: num(d.anxiety), fillers: num(d.fillers), recording_url: url, reflection: clean(d.reflection) };
      if (isNew) await api.insert('practice_logs', rec); else await api.update('practice_logs', l.id, rec);
      toast(isNew ? 'Practice logged' : 'Saved');
    },
  });
}

function resourceForm(r = {}) {
  const isNew = !r.id;
  openModal({
    title: isNew ? 'New resource' : 'Edit resource', submit: isNew ? 'Add' : 'Save',
    body: `${field('Title', input('title', r.title, 'required maxlength="100"'))}
      ${row2(field('Type', select('kind', RESOURCE_KINDS.map((k) => [k, k]), r.kind || 'Guide')), field('Week', select('week', [['', 'Any'], ...Array.from({ length: W() }, (_, i) => [i + 1, `Week ${i + 1}`])], r.week ?? '')))}
      ${field('Link', input('url', r.url, 'type="url" placeholder="https://… (optional)"'))}
      ${field('Description', textarea('description', r.description, 'maxlength="300"'))}`,
    footer: isNew ? '' : footBtn('Delete', 'deleteResource', r.id, true),
    async onSubmit(d) {
      const url = clean(d.url);
      if (url && !safeUrl(url)) throw new Error('Links must start with https://');
      const rec = { title: clean(d.title), kind: d.kind, week: num(d.week), url, description: clean(d.description) };
      if (isNew) await api.insert('resources', rec); else await api.update('resources', r.id, rec);
      toast(isNew ? 'Resource added' : 'Saved');
    },
  });
}

function accountModal() {
  openModal({
    title: 'Account',
    body: `<div class="account">${avatar(me.id, me.name, 'avatar-lg')}<b>${esc(me.name)}</b><span class="muted">${ROLE_LABEL[me.role]} · ${esc(S.programme.name)}</span></div>
      ${items([
        isLead() ? item({ lead: `<span class="chip chip-green">${icon('book')}</span>`, title: 'Plan', act: 'go', data: { to: 'plan' } }) : '',
        isLead() ? item({ lead: `<span class="chip chip-green">${icon('settings')}</span>`, title: 'Settings', act: 'go', data: { to: 'settings' } }) : '',
        item({ lead: `<span class="chip chip-coral">${icon('logout')}</span>`, title: 'Sign out', act: 'signOut', chevron: false }),
      ])}`,
  });
}

// ================= Export =================
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
}

function summaryMarkdown() {
  const ids = myMenteeIds();
  const sess = mySessions();
  return [
    `# ${S.programme.name}`, '', `${timeline()} · ${fmt(today(), { day: 'numeric', month: 'long', year: 'numeric' })}`, '',
    `- Mentees: ${ids.length}`, `- Sessions completed: ${sess.filter((s) => s.status === 'completed').length}`, `- Practice logged: ${myLogs().length}`, '',
    '| Mentee | Mentor | Sessions | Practice | Baseline | Latest | Change |', '|---|---|---|---|---|---|---|',
    ...ids.map((id) => {
      const m = matchOf(id); const b = stageOf(id, 'baseline'); const l = latestAssessment(id);
      const done = m ? S.sessions.filter((s) => s.match_id === m.id && s.status === 'completed').length : 0;
      return `| ${nameOf(id)} | ${m ? nameOf(m.mentor_id) : '–'} | ${done} | ${S.practice_logs.filter((x) => x.participant_id === id).length} | ${b ? one(assessmentAvg(b)) : '–'} | ${l && l !== b ? one(assessmentAvg(l)) : '–'} | ${signed(growthOf(id))} |`;
    }),
  ].join('\n');
}

// ================= Actions =================
const findIn = (t, id) => S[t].find((x) => x.id === id);
async function confirmDelete(msg, table, id) {
  if (!confirm(msg)) return;
  await api.remove(table, id);
  closeModal();
  toast('Deleted');
  await refresh();
}

let inviteLink = '';
let afterSave = null; // runs once after a modal form saves and the page refreshes

async function sendInvite(id) {
  const p = findIn('participants', id);
  toast(`Inviting ${firstName(p.name)}…`);
  const r = await api.invite(id);
  await refresh();
  if (r.sent) return toast(`Invite emailed to ${r.email}`);
  inviteLink = r.link;
  const why = r.email_error || 'Email isn’t set up yet.';
  openModal({
    title: `Invite ${firstName(p.name)}`,
    body: `<p>${esc(why)} Send this link to ${esc(p.name)} yourself (WhatsApp, text or email). It lets them choose a password, and works once.</p>
      ${field('Invite link', `<input id="inviteLink" value="${esc(r.link)}" readonly>`)}`,
    footer: footBtn('Copy link', 'copyInvite', id),
  });
  $('#inviteLink').select();
}
const ACTIONS = {
  go: (d) => navigate(d.to, { tab: d.tab }),
  seg: (d) => { F[d.key] = d.val; render(); },
  account: () => accountModal(),
  signOut: async () => { await api.auth.signOut(); showLogin(); },
  invitePerson: (d) => sendInvite(d.id),
  copyInvite: async () => {
    await navigator.clipboard.writeText(inviteLink);
    toast('Link copied');
  },
  viewProgress: (d) => { F.progressMentee = d.id; if (route !== 'progress') navigate('progress'); else { render({ focus: true }); window.scrollTo({ top: 0 }); } },
  progressBack: () => { F.progressMentee = ''; render({ focus: true }); },

  newParticipant: () => participantForm(),
  editParticipant: (d) => participantForm(findIn('participants', d.id)),
  deleteParticipant: (d) => confirmDelete(`Remove ${findIn('participants', d.id).name}? Their sessions, practice and scores will be deleted too.`, 'participants', d.id),
  newSession: () => sessionForm(),
  openSession: (d) => sessionDetail(findIn('sessions', d.id)),
  editSession: (d) => sessionForm(findIn('sessions', d.id)),
  deleteSession: (d) => confirmDelete('Delete this session?', 'sessions', d.id),
  newAssessment: (d) => assessmentForm({}, d.mentee, d.stage),
  editAssessment: (d) => assessmentForm(findIn('assessments', d.id)),
  deleteAssessment: (d) => confirmDelete('Delete this score?', 'assessments', d.id),
  newPractice: () => practiceForm(),
  editPractice: (d) => practiceForm(findIn('practice_logs', d.id)),
  deletePractice: (d) => confirmDelete('Delete this entry?', 'practice_logs', d.id),
  newResource: () => resourceForm(),
  editResource: (d) => resourceForm(findIn('resources', d.id)),
  deleteResource: (d) => confirmDelete('Delete this resource?', 'resources', d.id),

  downloadSummary: () => { download(`${S.programme.name.replace(/\W+/g, '-').toLowerCase()}-${today()}.md`, summaryMarkdown(), 'text/markdown'); toast('Summary exported'); },
  exportData: () => { download(`mentorflow-backup-${today()}.json`, JSON.stringify(api.exportData(), null, 2), 'application/json'); toast('Backup saved'); },
  importData: () => $('#importFile').click(),
  resetDemo: async () => { if (!confirm('Replace everything with demo data?')) return; await api.resetDemo(); toast('Demo data loaded'); await refresh(); },
  clearAll: async () => { if (!confirm('Delete all people, sessions, practice, scores and resources?')) return; await api.clearAll(); toast('Cleared'); await refresh(); },
};

async function saveSettings(form) {
  const d = Object.fromEntries(new FormData(form));
  const email = clean(d.lead_email).toLowerCase();
  if (S.participants.some((p) => p.email.toLowerCase() === email)) return toast('That email belongs to a participant', 'error');
  await api.updateProgramme({
    name: clean(d.name), start_date: d.start_date, weeks: Number(d.weeks), practice_target: Number(d.practice_target), at_risk_days: Number(d.at_risk_days),
    automations: { ...S.programme.automations, at_risk: d.at_risk === 'on' },
    lead: { ...S.programme.lead, name: clean(d.lead_name), email },
  });
  toast('Settings saved');
  await refresh();
}

// ================= Login =================
function showLogin() {
  me = null;
  closeModal();
  $('#appShell').hidden = true;
  $('#loginScreen').hidden = false;
  document.title = 'MentorFlow';
  history.replaceState(null, '', location.pathname + location.search);
}
function showApp() {
  $('#loginScreen').hidden = true;
  $('#appShell').hidden = false;
  const h = location.hash.slice(1);
  navigate(ROUTES[h] ? h : 'home');
  if (api.auth.needsPassword) passwordModal();
}
async function signIn(email, password = '') {
  const err = $('#loginError');
  err.hidden = true;
  try {
    me = await api.auth.signIn(email, password, true);
    S = await api.loadAll();
    showApp();
    toast(`Welcome, ${firstName(me.name)}`);
  } catch (e) { err.textContent = e.message; err.hidden = false; }
}
// Shown after opening an invite or password-reset link.
function passwordModal() {
  openModal({
    title: 'Choose a password', submit: 'Save password',
    body: `<p class="fine">You’ll use this with ${esc(me.email)} to sign in next time.</p>
      ${field('New password', input('password', '', 'type="password" minlength="8" required autocomplete="new-password"'))}
      ${field('Repeat password', input('password2', '', 'type="password" minlength="8" required autocomplete="new-password"'))}`,
    async onSubmit(d) {
      if (d.password !== d.password2) throw new Error('The passwords don’t match.');
      await api.auth.setPassword(d.password);
      toast('Password saved');
    },
  });
}
async function forgotPassword() {
  const err = $('#loginError');
  const email = $('#loginEmail').value.trim();
  if (!email) { err.textContent = 'Enter your email above first.'; err.hidden = false; return; }
  try {
    await api.auth.resetPassword(email);
    err.hidden = true;
    toast('If that email is registered, a reset link is on its way');
  } catch (e) { err.textContent = e.message; err.hidden = false; }
}

// ================= Wiring =================
function wire() {
  document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close]') || e.target === $('#modalBackdrop')) return closeModal();
    const el = e.target.closest('[data-act]');
    if (!el || !ACTIONS[el.dataset.act]) return;
    if (e.target.closest('a[href]') && e.target.closest('a[href]') !== el) return; // let inner links open
    e.preventDefault();
    if (el.closest('#modal') && !el.dataset.act.startsWith('delete')) closeModal();
    try { await ACTIONS[el.dataset.act](el.dataset); } catch (err) { console.error(err); toast(err.message || 'Something went wrong', 'error'); }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    e.preventDefault();
    if (form.id === 'modalForm') {
      if (!submitHandler) return closeModal();
      const b = form.querySelector('[type=submit]');
      b.disabled = true;
      try {
        if ((await submitHandler(Object.fromEntries(new FormData(form)), form)) !== false) {
          closeModal();
          await refresh();
          const next = afterSave; afterSave = null;
          if (next) await next().catch((err) => toast(err.message, 'error'));
        }
      } catch (err) { const el = $('#modal .form-error'); el.textContent = err.message || 'Could not save.'; el.hidden = false; }
      finally { if (b.isConnected) b.disabled = false; }
    } else if (form.dataset.form === 'settings') await saveSettings(form);
    else if (form.id === 'loginForm') await signIn($('#loginEmail').value, $('#loginPassword').value);
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.type === 'range' && t.nextElementSibling?.tagName === 'OUTPUT') { t.nextElementSibling.textContent = t.value; t.setAttribute('aria-valuetext', `${t.value} of ${t.max}`); }
    if (t.id === 'search') { F.search = t.value; $('#peopleRows').innerHTML = peopleRows(); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'role' && t.closest('#modal')) $$('#modal [data-only="mentee"]').forEach((el) => { el.hidden = t.value !== 'mentee'; });
    if (t.id === 'practiceMentee') { F.practiceMentee = t.value; render(); }
    if (t.id === 'importFile' && t.files[0]) {
      t.files[0].text().then((txt) => api.importData(JSON.parse(txt))).then(() => { toast('Backup imported'); return refresh(); })
        .catch((err) => toast(err instanceof SyntaxError ? 'Not a valid backup file' : err.message, 'error'))
        .finally(() => { t.value = ''; });
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Enter' && e.target.matches('tr[data-act]')) e.target.click();
    trapFocus(e);
  });
  window.addEventListener('hashchange', () => { if (me) { const h = location.hash.slice(1); if (h !== route) navigate(h); } });
  window.addEventListener('storage', (e) => { if (e.key?.startsWith('mentorflow:') && me) refresh(); });

  $$('[data-demo]').forEach((b) => b.addEventListener('click', () => {
    const role = b.dataset.demo;
    const m0 = S.matches[0];
    const email = role === 'lead' ? S.programme.lead.email
      : role === 'mentor' ? (m0 && P(m0.mentor_id)?.email) || mentors()[0]?.email
      : (m0 && P(m0.mentee_id)?.email) || mentees()[0]?.email;
    if (!email) { $('#loginError').textContent = `No ${role} in this programme yet.`; $('#loginError').hidden = false; return; }
    signIn(email);
  }));
  $('#forgotPassword')?.addEventListener('click', forgotPassword);
}

async function start() {
  $('#liveLogin').hidden = !LIVE;
  $('#demoLogin').hidden = LIVE;
  wire();
  try {
    if (!LIVE) S = await api.loadAll(); // demo buttons need the local data before sign-in
    me = await api.auth.current();
    if (!me) return showLogin();
    if (LIVE) S = await api.loadAll();
    showApp();
  } catch (e) {
    console.error(e);
    showLogin();
    $('#loginError').textContent = e.message || 'Could not connect. Refresh to try again.';
    $('#loginError').hidden = false;
  }
}
start();
