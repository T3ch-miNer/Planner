'use strict';
/* Life Planner. Every item is a record {id, k: kind, o: order, ...} in R, saved to localStorage as one JSON array. */

const KEY = 'life-planner', PREFS = 'life-planner-prefs';
const KINDS = ['settings', 'task', 'event', 'day', 'step', 'supp', 'habit', 'proj', 'groc', 'meal', 'workout', 'note', 'exp', 'bill', 'goal', 'vision'];
const CATS = { work: ['Work', '#d98e4a'], fitness: ['Fitness', '#8da585'], selfcare: ['Self-care', '#d9a0a6'], home: ['Home', '#e58872'], personal: ['Personal', '#f0b893'] };
const SPEND = { Food: '#e58872', Transport: '#d98e4a', Shopping: '#d9a0a6', Home: '#f0b893', Health: '#8da585', Fun: '#d98e4a', Other: '#b5aa9e' };
const AISLES = { Produce: '#8da585', Dairy: '#f0b893', Pantry: '#d98e4a', Other: '#d9a0a6' };
const SWATCHES = ['#8da585', '#d98e4a', '#f0b893', '#e58872', '#d9a0a6', '#8fb3ad'];
const GRADS = ['linear-gradient(160deg,#cfe0dc,#8fb3ad 60%,#efdcb9)', 'linear-gradient(150deg,#dbe4d2,#8da585)', 'linear-gradient(150deg,#f9d9c4,#e58872)', 'linear-gradient(150deg,#f1e4c8,#d99f58)', 'linear-gradient(110deg,#f6e2d3,#e3b699 50%,#c98f74)', 'linear-gradient(150deg,#f3d9de,#d9a0a6 60%,#c98a91)'];
const CUR = { INR: ['₹ INR', 'en-IN'], USD: ['$ USD', 'en-US'], EUR: ['€ EUR', 'en-IE'], GBP: ['£ GBP', 'en-GB'] };
const VIEWS = { today: 'Today', work: 'Work', calendar: 'Calendar', year: 'Year', groceries: 'Groceries', self: 'Self-care', fitness: 'Fitness', notebook: 'Notebook', money: 'Money', goals: 'Goals', vision: 'Vision Board', assistant: 'Assistant' };

const MOODS = [['', ''], ['Awful', '#7d87ad'], ['Low', '#9dbccb'], ['Okay', '#ecca7c'], ['Good', '#a3bf8d'], ['Great', '#e8907a']];
const TINT = ['#f3b48f', '#c9a0cf']; // default background colours

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const col = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#d98e4a';
const hex = (c, d) => /^#[0-9a-f]{6}$/i.test(c) ? c : d;
const num = v => Number.isFinite(+v) ? +v : 0;
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const uid = k => k + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(new Date(d + 'T12:00'));
const date = d => new Date(d + 'T12:00');
const now = () => iso(new Date());
const add = (d, n) => { const x = date(d); x.setDate(x.getDate() + n); return iso(x); };
const monday = d => add(d, -((date(d).getDay() + 6) % 7));
const weekOf = d => { const m = monday(d); return [0, 1, 2, 3, 4, 5, 6].map(i => add(m, i)); };
const daysTo = d => Math.round((date(d) - date(now())) / 864e5);

const prefs = (() => { try { return JSON.parse(localStorage.getItem(PREFS)) || {}; } catch { return {}; } })();
const savePrefs = () => { try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch { /* storage blocked */ } };
const LOCALES = { en: 'en-GB', hi: 'hi-IN', es: 'es-ES' };
if (!LOCALES[prefs.lang]) prefs.lang = 'en';
const t = (s, v = {}) => ((I18N[s] || {})[prefs.lang] || s).replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');
const fmt = (d, o) => isDate(d) ? date(d).toLocaleDateString(LOCALES[prefs.lang], o) : '';
const dShort = d => fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
const dMonth = d => fmt(d, { day: 'numeric', month: 'short' });
const wd = d => fmt(d, { weekday: 'short' });
const time = v => {
  if (!/^\d\d:\d\d$/.test(v || '')) return '';
  const [h, m] = v.split(':');
  return prefs.lang === 'es' ? v : `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
};
const byTime = (a, b) => (a.t || '99').localeCompare(b.t || '99') || (a.o || 0) - (b.o || 0);

/* ---------- Store ---------- */
let R = new Map(), demo = false, saveTimer;
const load = list => { R = new Map(list.filter(r => r && typeof r === 'object' && KINDS.includes(r.k) && /^[\w-]{1,80}$/.test(r.id)).map(r => [r.id, r])); };
const all = k => [...R.values()].filter(r => r.k === k).sort((a, b) => (a.o || 0) - (b.o || 0));
const S = () => R.get('settings') || {};
const blankSettings = () => ({ id: 'settings', k: 'settings', name: '', cur: 'INR', goal: 6, income: 0, budget: 0, tpl: [] });
function save() { if (demo) return; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 250); }
function saveNow() {
  clearTimeout(saveTimer); saveTimer = 0;
  if (demo || !R.has('settings')) return;
  try { localStorage.setItem(KEY, JSON.stringify([...R.values()])); } catch { toast(t('Couldn’t save. This browser’s storage is full or blocked.')); }
}
const put = r => { r.o ??= Date.now(); R.set(r.id, r); save(); return r; };
const make = (k, o) => put({ id: uid(k), k, ...o });
const del = id => { R.delete(id); save(); };
addEventListener('pagehide', () => { if (saveTimer) saveNow(); });
addEventListener('storage', e => { // another tab saved
  if (e.key !== KEY || demo || !e.newValue || $('#dlg').open) return;
  try { load(JSON.parse(e.newValue)); } catch { return; }
  if (!/INPUT|TEXTAREA/.test(document.activeElement.tagName)) render();
});

/* Day records are created on first change. */
const day = d => R.get('day-' + d) || { id: 'day-' + d, k: 'day', d, label: '', water: 0, mood: 0, energy: 0, supp: {}, steps: {}, habits: {}, focus: 0 };
const setDay = (d, fn) => { const r = day(d); for (const k of ['supp', 'steps', 'habits']) r[k] ||= {}; fn(r); put(r); };
const goalOf = d => Math.min(20, Math.max(1, num(day(d).goal || S().goal || 6)));
const blocksOf = d => [...(day(d).blocks || (S().tpl || []).map((b, i) => ({ ...b, id: 'b' + i, done: false })))].sort(byTime);
const flip = (o, id) => { if (o[id]) delete o[id]; else o[id] = 1; };
const cat = id => { const [n, c] = CATS[id] || CATS.personal, x = (S().cats || {})[id] || {}; return { n: x.n || t(n), c: col(x.c || c) }; };
const money = n => { const c = CUR[S().cur] ? S().cur : 'INR'; n = num(n); return n.toLocaleString(CUR[c][1], { style: 'currency', currency: c, maximumFractionDigits: n % 1 ? 2 : 0, minimumFractionDigits: n % 1 ? 2 : 0 }); };

function stats(d) {
  const x = day(d), tasks = all('task').filter(r => r.d === d), outs = all('workout').filter(r => r.d === d);
  const steps = all('step'), supp = all('supp'), blocks = blocksOf(d), g = goalOf(d);
  const c = (list, f) => list.filter(f).length, isDone = r => r.done;
  const group = (...ids) => tasks.filter(r => ids.includes(CATS[r.cat] ? r.cat : 'personal'));
  const work = group('work'), well = group('fitness', 'selfcare'), home = group('home', 'personal');
  const sd = c(steps, r => (x.steps || {})[r.id]), od = c(outs, isDone);
  const areas = [
    ['Trackers', '#f0b893', Math.min(num(x.water), g) + c(supp, r => (x.supp || {})[r.id]) + (x.mood ? 1 : 0) + (x.energy ? 1 : 0), g + supp.length + 2],
    ['Work', cat('work').c, c(work, isDone), work.length],
    ['Wellness', cat('selfcare').c, sd + od + c(well, isDone), steps.length + outs.length + well.length],
    ['Schedule', '#8da585', c(blocks, isDone), blocks.length],
    ['Home & personal', cat('home').c, c(home, isDone), home.length]];
  return { areas, total: pct(areas.reduce((s, a) => s + a[2], 0), areas.reduce((s, a) => s + a[3], 0)), tasks, work, steps, sd, outs, od };
}

/* ---------- Day timeline and "I overslept" ---------- */
const DAY_END = 23 * 60, GET_READY = 30;
const mins = v => /^\d\d:\d\d$/.test(v || '') ? +v.slice(0, 2) * 60 + +v.slice(3) : null;
const hhmm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const nowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const span = m => { const h = Math.floor(m / 60), x = m % 60; return [h && h + ' hr', (x || !h) && x + ' min'].filter(Boolean).join(' '); };
// Blocks saved without a length run until the next block, up to an hour.
const lengthOf = (b, list) => { if (num(b.dur) > 0) return num(b.dur); const s = mins(b.t), next = list.map(x => mins(x.t)).filter(m => m > s); return Math.min(60, ...next.map(m => m - s)); };
function timeline(d) {
  const bl = blocksOf(d);
  const item = (b, o) => ({ id: b.id, n: b.n, s: mins(b.t), trav: Math.max(0, num(b.trav)), ...o });
  return [...bl.map(b => item(b, { dur: lengthOf(b, bl), fixed: !!b.fixed, done: !!b.done, c: b.fixed ? '#d9a0a6' : '#8da585' })),
    ...all('event').filter(e => e.d === d).map(e => item(e, { dur: num(e.dur) || 60, fixed: true, ev: true, c: cat(e.cat).c }))]
    .filter(x => x.s !== null).sort((a, b) => a.s - b.s);
}
/* Fixed items keep their time. Every other unfinished item takes the first gap that is long enough,
   never earlier than it was planned, starting once you've had time to get up. */
function replan(items, at) {
  const from = Math.ceil((at + GET_READY) / 15) * 15, todo = items.filter(x => !x.done);
  const taken = todo.filter(x => x.fixed).map(x => [x.s - x.trav, x.s + x.dur]), moved = [], missed = [];
  for (const x of todo.filter(x => !x.fixed)) {
    let s = Math.max(x.s, from + x.trav), hit;
    while ((hit = taken.find(([a, b]) => s - x.trav < b && s + x.dur > a))) s = hit[1] + x.trav;
    if (s !== x.s && s + x.dur > DAY_END) { missed.push(x); continue; }
    taken.push([s - x.trav, s + x.dur]);
    if (s !== x.s) moved.push({ ...x, to: s });
  }
  return { moved, missed, late: todo.some(x => !x.fixed && x.s < from), stay: todo.filter(x => x.fixed && x.s >= at) };
}
function overslept() {
  const d = now(), items = timeline(d), p = replan(items, nowMins());
  if (!p.late || !(p.moved.length + p.missed.length)) return false;
  setDay(d, x => {
    const prev = { ...((x.fix || {}).prev || {}) };
    x.blocks = blocksOf(d).map(b => {
      const m = p.moved.find(y => y.id === b.id), it = items.find(y => y.id === b.id && !y.ev);
      if (m) prev[b.id] ??= b.t;
      return { ...b, dur: it ? it.dur : num(b.dur), t: m ? hhmm(m.to) : b.t };
    });
    x.fix = { prev, moved: p.moved.map(y => y.n), missed: p.missed.map(y => y.n), stay: p.stay.slice(0, 3).map(y => [y.n, hhmm(y.s)]) };
  });
  return true;
}
const names = l => { try { return new Intl.ListFormat(LOCALES[prefs.lang]).format(l); } catch { return l.join(', '); } };
const fixText = f => [f.stay.length && t('Staying put: {a}.', { a: names(f.stay.map(([n, h]) => `${n} (${time(h)})`)) }), f.moved.length && (f.moved.length > 4 ? t('Moved {n} other things.', { n: f.moved.length }) : t('Moved: {a}.', { a: names(f.moved) })), f.missed.length && t('No room today for {a}.', { a: names(f.missed) })].filter(Boolean).join(' ');

const HOUR = 88, LABEL = 128;
const nextUp = () => { const m = nowMins(), x = timeline(now()).find(x => !x.done && x.s > m); return x ? t('{a} in {b}', { a: x.n, b: span(x.s - m) }) : ''; };
function timelineCard() {
  const items = timeline(cur), live = cur === now(), at = nowMins(), fix = day(cur).fix;
  const lo = Math.floor(Math.min(8 * 60, live ? at : 1440, ...items.map(x => x.s - x.trav)) / 60);
  const hi = Math.min(26, Math.ceil(Math.max(20 * 60, ...items.map(x => x.s + x.dur)) / 60) + 1), px = m => (m - lo * 60) / 60 * HOUR;
  const lanes = [];
  const pills = items.map(x => {
    const l = px(x.s), w = Math.max(30, x.dur / 60 * HOUR - 3), tr = x.trav / 60 * HOUR;
    let i = lanes.findIndex(e => e <= l - tr); if (i < 0) i = lanes.length;
    lanes[i] = l + w + LABEL;
    return `<button type="button" class="pill ${x.done ? 'done' : ''}" data-a="${x.ev ? 'editEvent' : 'editBlock'}" data-id="${esc(x.id)}" style="--c:${x.c};left:${l}px;top:${i * 46 + 30}px" aria-label="${esc(x.n)}, ${time(hhmm(x.s))}${x.fixed ? ', ' + t('Stays at this time') : ''}">${tr ? `<s style="width:${tr}px"></s>` : ''}<i style="width:${w}px">${x.fixed ? ic('lock') : ''}</i><span><b>${esc(x.n)}</b><small>${time(hhmm(x.s))} – ${time(hhmm(x.s + x.dur))}</small></span></button>`;
  }).join('');
  const leave = live && items.find(x => x.trav && !x.done && x.s - x.trav > at);
  const note = fix ? fixText(fix) : leave ? t('Leave at {a} for {b}.', { a: time(hhmm(leave.s - leave.trav)), b: leave.n }) : '';
  return `<section class="card tlcard"><div class="head" style="flex-wrap:wrap"><div class="row" style="gap:12px"><h2>${t('Your day')}</h2><span class="muted" id="nextUp">${live ? esc(nextUp()) : ''}</span></div>${live && items.length ? btn('overslept', t('I overslept'), 'late') : ''}</div>
  ${items.length ? `<div class="tl" id="tl" data-d="${cur}" tabindex="0" role="group" aria-label="${t('Your day')}"><div style="width:${(hi - lo) * HOUR}px;height:${Math.max(2, lanes.length) * 46 + 34}px">${Array.from({ length: hi - lo }, (_, i) => `<u style="left:${i * HOUR}px">${(lo + i) % 24}</u>`).join('')}${live ? `<em id="nowLine" data-lo="${lo}" style="left:${px(at)}px"></em>` : ''}${pills}</div></div>` : empty('No blocks yet.')}
  ${note ? `<div class="tlnote" role="status"><span>${esc(note)}</span>${fix ? btn('undoFix', t('Undo'), 'white') : ''}</div>` : ''}</section>`;
}
const pillSpots = () => new Map([...document.querySelectorAll('.pill')].map(e => [e.dataset.id, [e.offsetLeft, e.offsetTop]]));
function slidePills(was) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const e of document.querySelectorAll('.pill')) {
    const w = was.get(e.dataset.id); if (!w) continue;
    const x = w[0] - e.offsetLeft, y = w[1] - e.offsetTop;
    if (x || y) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 800, easing: 'cubic-bezier(.3,.9,.3,1)' });
  }
}
function showNow(smooth) { const tl = $('#tl'), n = $('#nowLine'); if (tl) tl.scrollTo({ left: n ? n.offsetLeft - 60 : 0, behavior: smooth ? 'smooth' : 'auto' }); }
setInterval(() => {
  const n = $('#nowLine'); if (!n || cur !== now()) return;
  n.style.left = (nowMins() - n.dataset.lo * 60) / 60 * HOUR + 'px'; $('#nextUp').textContent = nextUp();
}, 20000);

/* ---------- Shared markup ---------- */
const ICONS = { lock: 'M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', edit: 'M4 20l1-4L16 5l3 3L8 19z', star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1 5.5-4.9-2.7L7.100 19l1-5.500L4 9.700 9.600 9z', moon: 'M19 14.500A8 8 0 1 1 9.500 5a6.500 6.500 0 0 0 9.500 9.500z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M19 5l-1.400 1.400M6.400 17.600L5 19', gear: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4z' };
const ic = (n, fill) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"${fill ? ' style="fill:currentColor"' : ''}><path d="${ICONS[n]}"/></svg>`;
const face = n => `<svg class="i" style="width:23px;height:23px" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 10v.01M15 10v.01M8 ${[0, 16.5, 16, 15, 14, 13.5][n]}q4 ${[0, -5, -2.5, 0, 3, 5.5][n]} 8 0"/></svg>`;
const btn = (a, label, cls = '', data = '') => `<button type="button" class="btn ${cls}" data-a="${a}" ${data}>${label}</button>`;
const ico = (a, icon, label, data = '', cls = '') => `<button type="button" class="icon ${cls}" data-a="${a}" ${data} aria-label="${esc(label)}">${ic(icon)}</button>`;
const ck = (a, id, on, c, label, data = '') => `<button type="button" class="ck" role="checkbox" aria-checked="${!!on}" aria-label="${esc(label)}" data-a="${a}" data-id="${esc(id)}" ${data} style="--c:${c}"><i><svg viewBox="0 0 24 24"><path d="M5 13l4.500 4.500L19 7"/></svg></i></button>`;
const pb = (p, c) => `<div class="pb" style="--p:${Math.min(100, p)}%;--c:${c}"><i></i></div>`;
const chip = (n, c) => `<span class="chip" style="--c:${c}"><span class="dot"></span>${esc(n)}</span>`;
const opts = (list, v) => list.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
const catOpts = v => opts(Object.keys(CATS).map(k => [k, cat(k).n]), v);
const empty = s => `<p class="empty">${t(s)}</p>`;
const title = (h, sub, right = '') => `<div class="title"><div><h1>${t(h)}</h1><p class="muted" style="font-size:15px">${sub}</p></div><div class="row">${right}</div></div>`;
const dayNav = () => ico('day', 'left', t('Previous'), 'data-n="-1"') + `<b style="font-weight:500">${dShort(cur)}</b>` + ico('day', 'right', t('Next'), 'data-n="1"') + btn('goToday', t('Today'));
const weekNav = () => { const w = weekOf(cur); return ico('day', 'left', t('Previous'), 'data-n="-7"') + `<b style="font-weight:500">${dMonth(w[0])} – ${dMonth(w[6])}</b>` + ico('day', 'right', t('Next'), 'data-n="7"'); };
const ring = (p, c) => `<div class="ring"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="22" fill="none" stroke="var(--track)" stroke-width="5"/><circle cx="26" cy="26" r="22" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${p} 100"${p ? '' : ' opacity="0"'}/></svg>${p}%</div>`;

/* Five stacked stones, coloured from the bottom up as the day fills. */
const STONES = [[150, 206, 92, 23, '#8da585', '#6f8a68', -1], [154, 163, 74, 22, '#f0b893', '#dd9768', 2], [146, 123, 61, 18, '#eedcae', '#d3b87a', -2], [154, 89, 47, 16, '#e58872', '#c9654f', 1], [148, 59, 31, 13, '#d9a0a6', '#bd7c85', -3]];
const stones = p => `<svg class="stones" viewBox="0 0 300 245" role="img" aria-label="${p}%"><defs><radialGradient id="glow"><stop offset="0" stop-color="#f0b893" stop-opacity=".42"/><stop offset="1" stop-color="#f0b893" stop-opacity="0"/></radialGradient>${STONES.map((s, i) => `<linearGradient id="st${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s[4]}"/><stop offset="1" stop-color="${s[5]}"/></linearGradient>`).join('')}<linearGradient id="grey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2ddd5"/><stop offset="1" stop-color="#bfb8ae"/></linearGradient></defs><ellipse cx="150" cy="125" rx="148" ry="118" fill="url(#glow)"/><ellipse cx="150" cy="231" rx="86" ry="6" fill="#000" opacity=".1"/>${STONES.map(([x, y, w, h, , , r], i) => {
  const d = `M${x - w} ${y + 3}C${x - w} ${y - h * .9} ${x - w * .45} ${y - h} ${x} ${y - h}S${x + w} ${y - h * .7} ${x + w} ${y + 4}S${x + w * .55} ${y + h} ${x} ${y + h}S${x - w} ${y + h * .8} ${x - w} ${y + 3}Z`;
  return `<g transform="rotate(${r} ${x} ${y})"><path d="${d}" fill="url(#grey)"/><path d="${d}" fill="url(#st${i})" opacity="${Math.max(0, Math.min(1, p / 20 - i))}"/><ellipse cx="${x - w * .35}" cy="${y - h * .52}" rx="${w * .34}" ry="${h * .15}" fill="#fff" opacity=".38"/></g>`;
}).join('')}</svg>`;

/* ---------- State ---------- */
let view = 'today', cur = now(), calMode = 'month', calDate = now(), noteId = null, noteQ = '', monthOf = now().slice(0, 7), yearOf = +now().slice(0, 4);
let chat = [], drafts = {};
const timer = { len: 25, left: 1500, end: 0 };

/* ---------- Views ---------- */
const V = {};

const moodRow = (d, k) => {
  const v = num(day(d)[k]);
  return `<div class="five" role="group" aria-label="${t(k === 'mood' ? 'Mood' : 'Energy')}" style="--c:var(--green)">${[1, 2, 3, 4, 5].map(n => `<button type="button" ${k === 'mood' ? `style="--c:${MOODS[n][1]}" title="${t(MOODS[n][0])}"` : ''} data-a="rate" data-k="${k}" data-n="${n}" aria-pressed="${v === n}" aria-label="${n} / 5">${k === 'mood' ? face(n) : n}</button>`).join('')}</div>`;
};
const taskRow = r => `<li class="${r.done ? 'done' : ''}">${ck('toggle', r.id, r.done, cat(r.cat).c, r.n)}<button type="button" class="n" data-a="editTask" data-id="${r.id}"><span>${esc(r.n)}</span></button><span class="when">${time(r.t)}</span>${chip(cat(r.cat).n, cat(r.cat).c)}${ico('del', 'x', `${t('Delete')} ${r.n}`, `data-id="${r.id}"`)}</li>`;

V.today = () => {
  const s = stats(cur), x = day(cur), blocks = blocksOf(cur), supp = all('supp'), habits = all('habit'), g = goalOf(cur), week = weekOf(cur);
  const card = (name, go, c, p, rows) => `<section class="card"><div class="head" style="margin:0"><span class="label">${esc(name)}</span><button type="button" class="muted" style="min-height:40px" data-a="go" data-v="${go}">${t('Open')} →</button></div><div class="pc">${p}%</div>${pb(p, c)}<ul class="list">${rows.slice(0, 3).join('') || `<li>${empty('Nothing here yet.')}</li>`}</ul></section>`;
  const mini = (a, r, on, c) => `<li class="${on ? 'done' : ''}">${ck(a, r.id, on, c, r.n)}<span class="n"><span>${esc(r.n)}${r.min ? ` · ${num(r.min)} min` : ''}</span></span><span class="when">${time(r.t)}</span></li>`;
  const open = f => (a, b) => f(a) - f(b) || byTime(a, b);
  const stepOn = r => !!(x.steps || {})[r.id], done = r => !!r.done;
  const up = all('event').filter(e => isDate(e.d) && e.d >= now()).sort((a, b) => a.d.localeCompare(b.d) || byTime(a, b)).slice(0, 7);
  return `<section class="card hero"><div><h1 class="day">${esc(fmt(cur, { weekday: 'long' }))}</h1><p class="muted" style="font-size:15px;margin-top:6px">${esc(fmt(cur, { day: 'numeric', month: 'long', year: 'numeric' }))}</p><input data-live="label" value="${esc(x.label)}" placeholder="${t('Label for this day')}" aria-label="${t('Label for this day')}">${S().word ? `<p class="word">${t('My word')}: <b>${esc(S().word)}</b></p>` : ''}</div>
  ${stones(s.total)}
  <div><div class="big">${s.total}<small>%</small></div><ul class="areas">${s.areas.map(([n, c, a, b]) => `<li><span>${t(n)}</span>${pb(pct(a, b), c)}<span>${a}/${b}</span></li>`).join('')}</ul></div></section>
  <div class="week">${ico('day', 'left', t('Previous'), 'data-n="-7"')}<div class="days">${week.map(d => { const p = stats(d).total; return `<button type="button" data-a="pick" data-d="${d}" aria-pressed="${d === cur}" aria-label="${esc(dShort(d))}, ${p}%">${esc(wd(d))}<b>${+d.slice(8)}</b>${pb(p, 'var(--coral)')}</button>`; }).join('')}</div>${ico('day', 'right', t('Next'), 'data-n="7"')}${btn('goToday', t('Today'))}</div>
  ${timelineCard()}
  <div class="g3">
  ${card(cat('work').n, 'work', cat('work').c, pct(s.areas[1][2], s.areas[1][3]), [...s.work].sort(open(done)).map(r => mini('toggle', r, r.done, cat('work').c)))}
  ${card(cat('fitness').n, 'fitness', cat('fitness').c, pct(s.od, s.outs.length), [...s.outs].sort(byTime).map(r => mini('toggle', r, r.done, cat('fitness').c)))}
  ${card(cat('selfcare').n, 'self', cat('selfcare').c, pct(s.sd, s.steps.length), [...s.steps].sort(open(stepOn)).map(r => mini('step', r, stepOn(r), cat('selfcare').c)))}</div>
  <div class="g3"><section class="card"><div class="head"><h2>${t('Schedule')}</h2><span class="muted">${blocks.filter(done).length}/${blocks.length}</span></div><ul class="sched">${blocks.map(b => `<li class="${b.done ? 'done' : ''}"><span class="when">${time(b.t)}</span>${ck('block', b.id, b.done, 'var(--green)', b.n)}<button type="button" class="n" data-a="editBlock" data-id="${esc(b.id)}"><span>${esc(b.n)}</span>${b.fixed ? `<span class="lk">${ic('lock')}</span>` : ''}</button></li>`).join('') || empty('No blocks yet.')}</ul><div class="row" style="margin-top:14px">${btn('editBlock', ic('plus') + t('Add block'))}${blocks.length ? btn('useTpl', t('Use for new days')) : ''}</div></section>
  <section class="card"><div class="head"><h2>${t('Trackers')}</h2><span class="muted">${s.areas[0][2]}/${s.areas[0][3]}</span></div>
  <div class="track"><div class="head"><span>${t('Water')}</span><span class="row muted" style="gap:0">${ico('goal', 'minus', t('Fewer glasses'), 'data-n="-1"')}${num(x.water)}/${g}${ico('goal', 'plus', t('More glasses'), 'data-n="1"')}</span></div><div class="glasses">${Array.from({ length: g }, (_, i) => `<button type="button" data-a="water" data-n="${i + 1}" aria-pressed="${i < num(x.water)}" aria-label="${t('Glass')} ${i + 1}"><svg viewBox="0 0 26 32"><path d="M5 10h16l-1.500 17h-13z" fill="${i < num(x.water) ? '#8da585' : 'none'}" opacity=".85"/><path d="M3.500 3h19l-2 25h-15z" fill="none" stroke="var(--muted)" stroke-width="1.300" stroke-linejoin="round" opacity=".7"/></svg></button>`).join('')}</div></div>
  <div class="track"><div class="head"><span>${t('Supplements')}</span><span class="muted">${supp.filter(r => (x.supp || {})[r.id]).length}/${supp.length}</span></div><div class="pills">${supp.map(r => { const on = !!(x.supp || {})[r.id]; return `<button type="button" data-a="supp" data-id="${r.id}" aria-pressed="${on}">${on ? '✓ ' : ''}${esc(r.n)}</button>`; }).join('')}<button type="button" data-a="editSupp" aria-label="${t('Add supplement')}">+</button></div></div>
  <div class="track"><div class="head"><span>${t('Mood')}</span><span class="muted">${x.mood ? t((MOODS[num(x.mood)] || MOODS[0])[0]) : ''}</span></div>${moodRow(cur, 'mood')}</div>
  <div class="track"><div class="head"><span>${t('Energy')}</span><span class="muted">${x.energy ? num(x.energy) + '/5' : ''}</span></div>${moodRow(cur, 'energy')}</div></section>
  <section class="card"><div class="head"><h2>${t('Coming up')}</h2><button type="button" class="muted" style="min-height:40px" data-a="go" data-v="calendar">${t('Calendar')} →</button></div>${up.map(e => `<button type="button" class="up" data-a="pick" data-d="${e.d}"><span class="date" style="--c:${cat(e.cat).c}">${esc(fmt(e.d, { month: 'short' }))}<b>${+e.d.slice(8)}</b></span><span>${esc(e.n)}<small>${esc(wd(e.d))}${e.t ? ' · ' + time(e.t) : ''}</small></span></button>`).join('') || empty('Nothing coming up.')}</section></div>
  <section class="card"><div class="head"><h2>${t('Tasks & reminders')}</h2><span class="muted">${s.tasks.filter(done).length}/${s.tasks.length}</span></div>
  <form class="add" data-f="task"><input id="f-task" name="n" required placeholder="${t('Add a task…')}" aria-label="${t('Add a task…')}"><select id="f-tcat" name="cat" aria-label="${t('Category')}">${catOpts('personal')}</select><input id="f-ttime" name="t" type="time" aria-label="${t('Time')}"><button class="btn main">${t('Add')}</button></form>
  <ul class="list">${[...s.tasks].sort(open(done)).map(taskRow).join('') || empty('Nothing here yet.')}</ul></section>
  <section class="card"><div class="head"><h2>${t('Journal')}</h2></div><textarea data-live="journal" rows="4" placeholder="${t('A few lines about today…')}" aria-label="${t('Journal')}">${esc(x.journal)}</textarea></section>
  <section class="card"><div class="head"><h2>${t('Habits')}</h2>${btn('editHabit', ic('plus') + t('Add habit'))}</div>${habits.length ? `<div class="habits"><span class="corner"></span>${week.map(d => `<b>${esc(fmt(d, { weekday: 'narrow' }))}</b>`).join('')}<span></span>${habits.map(h => `<button type="button" class="name" data-a="editHabit" data-id="${h.id}">${esc(h.n)}</button>${week.map(d => `<button type="button" class="hd" data-a="habit" data-id="${h.id}" data-d="${d}" style="--c:${col(h.c)}" aria-pressed="${!!(day(d).habits || {})[h.id]}" aria-label="${esc(h.n)}, ${esc(dShort(d))}"><i></i></button>`).join('')}<span class="muted">${week.filter(d => (day(d).habits || {})[h.id]).length}/7</span>`).join('')}</div>` : empty('Nothing here yet.')}</section>`;
};

const clock = s => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
V.work = () => {
  const w = all('task').filter(r => r.cat === 'work'), today = w.filter(r => r.d === cur), top = today.filter(r => r.top).slice(0, 3), c = cat('work').c;
  const order = (a, b) => !!a.done - !!b.done || (a.d || '9999').localeCompare(b.d || '9999') || byTime(a, b);
  const projs = [...all('proj'), { id: '', n: t('Other tasks') }];
  const P = ['', 'Low', 'Medium', 'High'], pc = ['', '#b5aa9e', '#d98e4a', '#e58872'];
  return title('Work', t('{a} of {b} work tasks done', { a: today.filter(r => r.done).length, b: today.length }), dayNav()) + `
  <div class="wide"><section class="card" style="height:100%"><div class="head"><h2>${t('Plan for the day')}</h2><span class="label">${t('Top 3')}</span></div>${top.length ? `<ul class="list top3">${top.map((r, i) => `<li class="${r.done ? 'done' : ''}"><span class="num">${i + 1}</span>${ck('toggle', r.id, r.done, c, r.n)}<button type="button" class="n" data-a="editTask" data-id="${r.id}"><span>${esc(r.n)}</span></button>${ico('top', 'x', t('Remove from top 3'), `data-id="${r.id}"`)}</li>`).join('')}</ul>${pb(pct(top.filter(r => r.done).length, top.length), c)}` : empty('Star a task to put it in your top 3.')}</section>
  <section class="card"><div class="head"><h2>${t('Focus timer')}</h2><span class="muted">${t('{n} today', { n: num(day(now()).focus) })}</span></div><div class="timer"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="var(--track)" stroke-width="4"/><circle id="tring" cx="50" cy="50" r="46" fill="none" stroke="${c}" stroke-width="4" pathLength="100"/></svg><div><b id="tclock"></b><span class="muted" id="tstate"></span></div></div><div class="center"><div class="seg">${[15, 25, 45, 60].map(n => `<button type="button" data-a="len" data-n="${n}" aria-pressed="${timer.len === n}">${n}</button>`).join('')}</div><div class="row">${btn('timer', t(timer.end ? 'Pause' : 'Start'), 'main')}${btn('timerReset', t('Reset'))}</div></div></section></div>
  <div class="title"><h2>${t('Projects')}</h2><form class="add" data-f="proj" style="margin:0"><input id="f-proj" name="n" required placeholder="${t('New project')}" aria-label="${t('New project')}"><button class="btn">${t('Add project')}</button></form></div>
  <div class="g3">${projs.map(p => {
    const list = w.filter(r => p.id ? r.proj === p.id : !R.has(r.proj)).sort(order), dn = list.filter(r => r.done).length;
    if (!p.id && !list.length && projs.length > 1) return '';
    return `<section class="card"><div class="head"><h2>${esc(p.n)}</h2><span class="row muted" style="flex-wrap:nowrap;gap:2px">${dn}/${list.length}${p.id ? ico('editProj', 'edit', t('Edit project'), `data-id="${p.id}"`) : ''}</span></div>${pb(pct(dn, list.length), c)}<ul class="list scroll">${list.map(r => { const pr = [1, 2, 3].includes(r.prio) ? r.prio : 2; return `<li class="${r.done ? 'done' : ''}">${ck('toggle', r.id, r.done, c, r.n)}<button type="button" class="n" data-a="editTask" data-id="${r.id}"><span>${esc(r.n)}</span><small>${r.d ? esc(dShort(r.d)) : t('Someday')}</small></button><button type="button" class="icon" style="width:28px" data-a="prio" data-id="${r.id}" aria-label="${t('Priority')}: ${t(P[pr])}" title="${t(P[pr])}"><span class="dot" style="--c:${pc[pr]};width:10px;height:10px"></span></button><button type="button" class="icon ${r.top ? 'on' : ''}" style="width:32px" data-a="top" data-id="${r.id}" aria-pressed="${!!r.top}" aria-label="${t('Top 3')}">${ic('star', r.top)}</button></li>`; }).join('')}</ul><form class="add end" data-f="ptask" data-id="${p.id}"><input id="f-p-${p.id}" name="n" required placeholder="${t('Add a task…')}" aria-label="${t('Add a task…')}"><button class="btn">${t('Add')}</button></form></section>`;
  }).join('')}</div>`;
};

V.calendar = () => {
  const first = calDate.slice(0, 8) + '01', wk = calMode === 'week';
  const start = monday(wk ? calDate : first), n = wk ? 7 : Math.ceil((daysTo(add(first, 31).slice(0, 8) + '01') - daysTo(start)) / 7) * 7;
  const by = {}; [...all('event'), ...all('task'), ...all('workout')].forEach(r => { if (r.d) (by[r.d] ||= []).push(r); });
  const c = r => cat(r.k === 'workout' ? 'fitness' : r.cat).c;
  const ev = all('event').filter(e => (e.d || '').slice(0, 7) === calDate.slice(0, 7)).sort((a, b) => a.d.localeCompare(b.d) || byTime(a, b));
  const cells = Array.from({ length: n }, (_, i) => add(start, i));
  return title('Calendar', t('Tap a day to add a plan or change one.'), `<div class="seg">${['month', 'week'].map(m => `<button type="button" data-a="calMode" data-m="${m}" aria-pressed="${calMode === m}">${t(m === 'month' ? 'Month' : 'Week')}</button>`).join('')}</div>${ico('cal', 'left', t('Previous'), 'data-n="-1"')}${ico('cal', 'right', t('Next'), 'data-n="1"')}${btn('calToday', t('Today'))}`) + `
  <section class="card"><div class="head"><h2>${esc(wk ? `${dMonth(start)} – ${dMonth(add(start, 6))}` : fmt(first, { month: 'long', year: 'numeric' }))}</h2></div><div class="month ${wk ? 'wk' : ''}">${cells.slice(0, 7).map(d => `<span class="label">${esc(wd(d))}</span>`).join('')}${cells.map(d => { const items = (by[d] || []).sort(byTime), e = wk ? items : items.filter(r => r.k === 'event').slice(0, 2); return `<button type="button" class="cell ${!wk && d.slice(0, 7) !== first.slice(0, 7) ? 'out' : ''} ${d === now() ? 'now' : ''}" data-a="plans" data-d="${d}" aria-label="${esc(dShort(d))}, ${items.length}"><b>${+d.slice(8)}</b>${e.map(r => `<em style="--c:${c(r)}">${wk && r.t ? time(r.t) + ' ' : ''}${esc(r.n)}</em>`).join('')}${wk ? '' : `<span class="dots">${items.slice(0, 5).map(r => `<span class="dot" style="--c:${c(r)}"></span>`).join('')}</span>`}</button>`; }).join('')}</div></section>
  <div class="g2"><section class="card"><div class="head"><h2>${t('Add event')}</h2></div><form class="form" data-f="event"><label>${t('Title')}<input id="f-en" name="n" required></label><div class="g2" style="gap:12px;grid-template-columns:1fr 1fr"><label>${t('Date')}<input id="f-ed" name="d" type="date" required value="${now()}"></label><label>${t('Time')}<input id="f-et" name="t" type="time"></label></div><label>${t('Category')}<select id="f-ec" name="cat">${catOpts('personal')}</select></label><button class="btn main">${t('Add event')}</button></form></section>
  <section class="card"><div class="head"><h2>${t('Events this month')}</h2><span class="muted">${ev.length}</span></div><ul class="list">${ev.map(e => `<li><span class="dot" style="--c:${cat(e.cat).c}"></span><button type="button" class="n" data-a="editEvent" data-id="${e.id}">${esc(e.n)}<small>${esc(dShort(e.d))}${e.t ? ', ' + time(e.t) : ''}</small></button>${ico('del', 'x', `${t('Delete')} ${e.n}`, `data-id="${e.id}"`)}</li>`).join('') || empty('Nothing here yet.')}</ul></section></div>`;
};

// One dot per day, coloured by that day's mood.
V.year = () => {
  const y = String(yearOf), today = now(), count = [0, 0, 0, 0, 0, 0];
  const months = Array.from({ length: 12 }, (_, m) => {
    const first = `${y}-${pad(m + 1)}-01`; let dots = '';
    for (let d = first; d.slice(5, 7) === pad(m + 1); d = add(d, 1)) {
      const v = MOODS[num(day(d).mood)] ? num(day(d).mood) : 0; count[v]++;
      dots += `<button type="button" data-a="pick" data-d="${d}" class="${d === today ? 'now' : ''}"${v ? ` style="--c:${MOODS[v][1]}"` : ''} aria-label="${esc(dMonth(d))}${v ? ', ' + t(MOODS[v][0]) : ''}"><i></i></button>`;
    }
    return `<div><h3>${esc(fmt(first, { month: 'long' }))}</h3><div class="ydots"><span style="grid-column:span ${(date(first).getDay() + 6) % 7 || 7}"${(date(first).getDay() + 6) % 7 ? '' : ' hidden'}></span>${dots}</div></div>`;
  }).join('');
  const n = count.slice(1).reduce((a, b) => a + b, 0), best = count.indexOf(Math.max(...count.slice(1)), 1);
  return title('Year', t('One dot for every day, in the colour of your mood.'), ico('yr', 'left', t('Previous'), 'data-n="-1"') + ico('yr', 'right', t('Next'), 'data-n="1"')) + `
  <section class="card ysum"><div><span class="label">${esc(S().word || t('Year'))}</span><div class="big">${y}</div></div><div><span class="label">${t('Days with a mood')}</span><div class="pc">${n}</div><p class="muted">${n ? t('Mostly {a}', { a: t(MOODS[best][0]).toLowerCase() }) : t('Pick a mood on Today to colour your first dot.')}</p></div><ul class="ykey">${[5, 4, 3, 2, 1].map(i => `<li><span class="dot" style="--c:${MOODS[i][1]}"></span>${t(MOODS[i][0])}<b>${count[i]}</b></li>`).join('')}</ul></section>
  <section class="card"><div class="ygrid">${months}</div></section>`;
};

V.groceries = () => {
  const g = all('groc'), dn = g.filter(r => r.done).length, w = weekOf(cur), m = (R.get('meal-' + w[0]) || {}).m || {}, M = ['Breakfast', 'Lunch', 'Dinner'];
  return title('Groceries', t('{a} of {b} items in the basket', { a: dn, b: g.length })) + `
  <section class="card"><div class="head"><h2>${t('Grocery list')}</h2>${dn ? btn('clearGroc', t('Clear ticked')) : ''}</div><form class="add" data-f="groc"><input id="f-gn" name="n" required placeholder="${t('Add an item…')}" aria-label="${t('Add an item…')}"><input id="f-gq" class="sm" name="q" placeholder="${t('Qty')}" aria-label="${t('Qty')}"><select id="f-gc" name="cat" aria-label="${t('Category')}">${opts(Object.keys(AISLES).map(k => [k, t(k)]), 'Produce')}</select><button class="btn main">${t('Add')}</button></form>${pb(pct(dn, g.length), 'var(--green)')}
  ${g.length ? `<div class="g2" style="gap:18px 40px;margin-top:16px">${Object.entries(AISLES).map(([k, c]) => { const l = g.filter(r => (AISLES[r.cat] ? r.cat : 'Other') === k).sort((a, b) => !!a.done - !!b.done); return l.length ? `<div>${chip(`${t(k)} · ${l.length}`, c)}<ul class="list">${l.map(r => `<li class="${r.done ? 'done' : ''}">${ck('toggle', r.id, r.done, c, r.n)}<button type="button" class="n" data-a="editGroc" data-id="${r.id}"><span>${esc(r.n)}</span></button><input class="qty" data-live="qty" data-id="${r.id}" value="${esc(r.q)}" placeholder="${t('Qty')}" aria-label="${t('Qty')}: ${esc(r.n)}">${ico('del', 'x', `${t('Delete')} ${r.n}`, `data-id="${r.id}"`)}</li>`).join('')}</ul></div>` : ''; }).join('')}</div>` : empty('Nothing here yet.')}</section>
  <section class="card"><div class="head" style="flex-wrap:wrap"><h2>${t('Meal plan')}</h2><span class="row">${weekNav()}</span></div><div class="meals"><span class="label"></span>${M.map(x => `<span class="label">${t(x)}</span>`).join('')}${w.map((d, i) => `<b>${esc(wd(d))}</b>${M.map((x, j) => `<input data-live="meal" data-w="${w[0]}" data-m="${i}-${j}" value="${esc(m[i + '-' + j])}" placeholder="${t(x)}" aria-label="${esc(wd(d))} ${t(x)}">`).join('')}`).join('')}</div></section>`;
};

V.self = () => {
  const x = day(cur), st = all('step'), c = cat('selfcare').c, on = r => !!(x.steps || {})[r.id], dn = st.filter(on).length, w = weekOf(cur);
  const part = (p, name) => { const l = st.filter(r => (r.part === 'pm' ? 'pm' : 'am') === p).sort(byTime), n = l.filter(on).length; return `<section class="card"><div class="head"><div><h2>${t(name)}</h2><span class="muted">${t('{a} of {b}', { a: n, b: l.length })}</span></div>${ring(pct(n, l.length), c)}</div><ul class="list">${l.map(r => `<li class="${on(r) ? 'done' : ''}">${ck('step', r.id, on(r), c, r.n)}<button type="button" class="n" data-a="editStep" data-id="${r.id}"><span>${esc(r.n)}</span></button><span class="when">${time(r.t)}</span></li>`).join('') || empty('Nothing here yet.')}</ul><form class="add end" data-f="step" data-id="${p}"><input id="f-s${p}" name="n" required placeholder="${t('Add a step…')}" aria-label="${t('Add a step…')}"><input id="f-st${p}" name="t" type="time" aria-label="${t('Time')}"><button class="btn">${t('Add')}</button></form></section>`; };
  return title('Self-care', t('{p}% complete · {a} of {b} steps', { p: pct(dn, st.length), a: dn, b: st.length }), dayNav()) + `<div class="g2">${part('am', 'Morning routine')}${part('pm', 'Evening routine')}</div>
  <div class="g2"><section class="card"><div class="head"><h2>${t('Supplements')}</h2>${btn('editSupp', ic('plus') + t('Add'))}</div><ul class="list">${all('supp').map(r => { const o = !!(x.supp || {})[r.id]; return `<li class="${o ? 'done' : ''}">${ck('supp', r.id, o, 'var(--apricot)', r.n)}<button type="button" class="n" data-a="editSupp" data-id="${r.id}"><span>${esc(r.n)}</span><small>${esc(r.dose)}</small></button><span class="when">${time(r.t)}</span></li>`; }).join('') || empty('Nothing here yet.')}</ul></section>
  <section class="card"><div class="head"><h2>${t('Mood & energy')}</h2><span class="row muted"><span class="dot" style="--c:var(--pink)"></span>${t('Mood')} <span class="dot" style="--c:var(--green)"></span>${t('Energy')}</span></div><div class="g2" style="gap:14px"><div><p class="label" style="margin-bottom:6px">${t('Mood')}</p>${moodRow(cur, 'mood')}</div><div><p class="label" style="margin-bottom:6px">${t('Energy')}</p>${moodRow(cur, 'energy')}</div></div><div class="bars">${w.map(d => { const y = day(d); return `<div><span class="cols"><i style="--c:var(--pink);--h:${num(y.mood) * 26}px"></i><i style="--c:var(--green);--h:${num(y.energy) * 26}px"></i></span>${esc(wd(d))}</div>`; }).join('')}</div></section></div>`;
};

V.fitness = () => {
  const w = weekOf(cur), a = all('workout'), l = a.filter(r => w.includes(r.d)).sort((x, y) => x.d.localeCompare(y.d) || byTime(x, y)), dn = l.filter(r => r.done), sum = z => z.reduce((s, r) => s + num(r.min), 0), c = cat('fitness').c;
  const td = l.filter(r => r.d === cur), weeks = [-7, -6, -5, -4, -3, -2, -1, 0].map(i => { const m = add(w[0], i * 7), e = add(m, 7); return [m, a.filter(r => r.done && r.d >= m && r.d < e).length]; }), max = Math.max(1, ...weeks.map(x => x[1]));
  return title('Fitness', t('{a} of {b} workouts done this week', { a: dn.length, b: l.length }), weekNav()) + `
  <div class="g3"><section class="card"><span class="label">${t('Minutes this week')}</span><div class="pc">${sum(dn)}</div><p class="muted">${t('of {n} planned', { n: sum(l) })}</p></section><section class="card"><span class="label">${t('Completed')}</span><div class="pc">${pct(dn.length, l.length)}%</div>${pb(pct(dn.length, l.length), c)}</section><section class="card"><span class="label">${esc(fmt(cur, { weekday: 'long' }))}</span><div class="pc">${pct(td.filter(r => r.done).length, td.length)}%</div><p class="muted">${t('This is the number on your Today card')}</p></section></div>
  <div class="wide"><section class="card"><div class="head"><h2>${t('Workout log')}</h2></div><ul class="list">${l.map(r => `<li class="${r.done ? 'done' : ''}">${ck('toggle', r.id, r.done, c, r.n)}<span class="when" style="width:36px">${esc(wd(r.d))}</span><button type="button" class="n" data-a="editWorkout" data-id="${r.id}"><span>${esc(r.n)}</span></button><span class="when">${num(r.min)} min</span>${ico('del', 'x', `${t('Delete')} ${r.n}`, `data-id="${r.id}"`)}</li>`).join('') || empty('Nothing here yet.')}</ul><form class="add end" data-f="workout"><input id="f-wn" name="n" required placeholder="${t('Workout type')}" aria-label="${t('Workout type')}"><select id="f-wd" name="d" aria-label="${t('Date')}">${opts(w.map(d => [d, wd(d)]), cur)}</select><input id="f-wm" class="sm" name="min" type="number" min="1" max="999" value="30" aria-label="${t('Minutes')}"><button class="btn main">${t('Add workout')}</button></form></section>
  <section class="card"><div class="head"><h2>${t('Workouts per week')}</h2></div><div class="bars" style="height:210px">${weeks.map(([m, n], i) => `<div class="one ${i === 7 ? 'now' : ''}">${n}<span class="cols"><i style="--c:${c};--h:${n / max * 150}px"></i></span><span class="muted" style="font-size:11px">${+m.slice(8)}/${+m.slice(5, 7)}</span></div>`).join('')}</div><p class="muted" style="margin-top:10px">${t('Finished workouts, by week starting Monday')}</p></section></div>`;
};

const noteList = () => all('note').filter(r => (r.n + ' ' + r.x).toLowerCase().includes(noteQ.toLowerCase())).sort((a, b) => num(b.at) - num(a.at));
const noteItems = () => noteList().map(r => `<button type="button" data-a="note" data-id="${r.id}"${r.id === noteId ? ' aria-current="true"' : ''}><b>${esc(r.n || t('Untitled'))}</b><span>${esc((r.x || '').slice(0, 70)) || '&nbsp;'}</span></button>`).join('') || empty('Nothing here yet.');
V.notebook = () => {
  if (!R.has(noteId)) noteId = (noteList()[0] || {}).id;
  const r = R.get(noteId);
  return title('Notebook', t('Notes save as you type.'), btn('newNote', ic('plus') + t('New note'), 'main')) + `<div class="nb"><section class="card"><input type="search" data-live="search" value="${esc(noteQ)}" placeholder="${t('Search notes')}" aria-label="${t('Search notes')}"><div class="nl" id="nl" style="margin:8px -8px 0">${noteItems()}</div></section><section class="card note">${r ? `<input data-live="noteN" value="${esc(r.n)}" placeholder="${t('Untitled')}" aria-label="${t('Title')}"><div class="head"><span class="muted">${t('Last edited')} ${esc(new Date(num(r.at) || Date.now()).toLocaleString(LOCALES[prefs.lang], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}</span>${btn('del', t('Delete'), 'danger', `data-id="${r.id}"`)}</div><textarea data-live="noteX" placeholder="${t('Start writing…')}" aria-label="${t('Notebook')}">${esc(r.x)}</textarea>` : empty('Nothing here yet.')}</section></div>`;
};

V.money = () => {
  const ex = all('exp').filter(r => (r.d || '').slice(0, 7) === monthOf).sort((a, b) => b.d.localeCompare(a.d) || b.o - a.o), bills = all('bill').sort((a, b) => a.day - b.day), paid = bills.filter(b => (b.paid || {})[monthOf]);
  const sum = l => l.reduce((s, r) => s + num(r.a), 0), spent = sum(ex) + sum(paid), inc = num(S().income), bud = num(S().budget), p = pct(spent, bud);
  const last = date(add(monthOf + '-01', 31).slice(0, 8) + '01'); last.setDate(0);
  const due = b => `${monthOf}-${pad(Math.min(Math.max(1, num(b.day)), last.getDate()))}`;
  const went = [['Bills', sum(paid), '#8da585'], ...Object.keys(SPEND).map(k => [k, sum(ex.filter(r => (SPEND[r.cat] ? r.cat : 'Other') === k)), SPEND[k]])].filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  return title('Money', t('Spent counts your expenses plus any bill you mark as paid.'), `<select data-c="cur" style="width:auto" aria-label="${t('Currency')}">${opts(Object.entries(CUR).map(([k, v]) => [k, v[0]]), S().cur)}</select>${ico('mon', 'left', t('Previous'), 'data-n="-1"')}<b style="font-weight:500">${esc(fmt(monthOf + '-01', { month: 'long', year: 'numeric' }))}</b>${ico('mon', 'right', t('Next'), 'data-n="1"')}`) + `
  <section class="card"><div class="sums"><div><span class="label">${t('Left this month')}</span><b>${money(inc - spent)}</b></div><div><span class="label">${t('Income')}</span><b>${money(inc)}</b></div><div><span class="label">${t('Spent')}</span><b>${money(spent)}</b></div></div>${pb(p, p > 100 ? 'var(--coral)' : 'var(--green)')}<div class="head" style="margin:10px 0 0;flex-wrap:wrap"><span class="muted">${bud ? t('{p}% of your {b} budget used', { p, b: money(bud) }) : t('No budget set yet')}</span>${btn('editBudget', t('Edit income & budget'))}</div></section>
  <div class="wide"><section class="card"><div class="head"><h2>${t('Expenses')}</h2></div><form class="add" data-f="exp"><input id="f-xn" name="n" required placeholder="${t('What was it?')}" aria-label="${t('What was it?')}"><input id="f-xa" class="sm" name="a" type="number" min="0" step="any" required placeholder="${t('Amount')}" aria-label="${t('Amount')}"><select id="f-xc" name="cat" aria-label="${t('Category')}">${opts(Object.keys(SPEND).map(k => [k, t(k)]), 'Food')}</select><input id="f-xd" name="d" type="date" required value="${now().slice(0, 7) === monthOf ? now() : monthOf + '-01'}" aria-label="${t('Date')}"><button class="btn main">${t('Add expense')}</button></form><ul class="list">${ex.map(r => `<li><button type="button" class="n" data-a="editExp" data-id="${r.id}"><span>${esc(r.n)}</span><small>${esc(dMonth(r.d))}</small></button>${chip(t(SPEND[r.cat] ? r.cat : 'Other'), SPEND[r.cat] || SPEND.Other)}<span>${money(r.a)}</span>${ico('del', 'x', `${t('Delete')} ${r.n}`, `data-id="${r.id}"`)}</li>`).join('') || empty('Nothing here yet.')}</ul></section>
  <div class="stack"><section class="card went"><div class="head"><h2>${t('Where it went')}</h2></div>${went.map(([k, v, c]) => `<div><p><span>${t(k)}</span><span class="muted">${money(v)} · ${pct(v, spent)}%</span></p>${pb(v / spent * 100, c)}</div>`).join('') || empty('Nothing here yet.')}</section>
  <section class="card"><div class="head"><h2>${t('Bills & subscriptions')}</h2>${ico('editBill', 'plus', t('Add bill'))}</div><ul class="list">${bills.map(b => { const o = !!(b.paid || {})[monthOf]; return `<li class="${o ? 'done' : ''}">${ck('paid', b.id, o, 'var(--green)', b.n)}<button type="button" class="n" data-a="editBill" data-id="${b.id}"><span>${esc(b.n)}</span><small>${t('Due')} ${esc(dMonth(due(b)))}</small></button><span>${money(b.a)}</span></li>`; }).join('') || empty('Nothing here yet.')}</ul></section></div></div>`;
};

const goalTotal = () => { const l = all('goal'); return l.length ? Math.round(l.reduce((s, g) => s + Math.min(100, Math.max(0, num(g.p))), 0) / l.length) : 0; };
V.goals = () => title('Goals', t('Drag a slider, or tick a milestone and the percentage follows.'), btn('editGoal', ic('plus') + t('New goal'), 'main')) + (all('goal').length ? `<section class="card total"><div><span class="label">${t('Total progress')}</span><div class="big">${goalTotal()}<small>%</small></div></div>${pb(goalTotal(), 'linear-gradient(90deg,var(--c1),var(--c2))')}</section><div class="g2">${all('goal').map(g => { const c = col(g.c), p = Math.min(100, Math.max(0, num(g.p))), n = isDate(g.d) ? daysTo(g.d) : 0; return `<section class="card"><div class="head"><div><h2>${esc(g.n)}</h2><span class="muted">${isDate(g.d) ? `${esc(fmt(g.d, { day: 'numeric', month: 'short', year: 'numeric' }))} · ${n >= 0 ? t('{n} days to go', { n }) : t('{n} days ago', { n: -n })}` : ''}</span></div>${ico('editGoal', 'edit', t('Edit goal'), `data-id="${g.id}"`)}</div><div class="gp"><div class="pc">${p}%</div>${ico('goalStep', 'minus', '−5%', `data-id="${g.id}" data-n="-5"`)}${ico('goalStep', 'plus', '+5%', `data-id="${g.id}" data-n="5"`)}</div><input type="range" min="0" max="100" value="${p}" data-live="goalP" data-c="goalP" data-id="${g.id}" style="--c:${c};--p:${p}%" aria-label="${t('Progress')}: ${esc(g.n)}"><ul class="list">${(g.ms || []).map(m => `<li class="${m.done ? 'done' : ''}">${ck('ms', g.id, m.done, c, m.n, `data-m="${esc(m.id)}"`)}<button type="button" class="n" data-a="editMs" data-id="${g.id}" data-m="${esc(m.id)}"><span>${esc(m.n)}</span></button>${ico('delMs', 'x', `${t('Delete')} ${m.n}`, `data-id="${g.id}" data-m="${esc(m.id)}"`)}</li>`).join('')}</ul><form class="add end" data-f="ms" data-id="${g.id}"><input id="f-m-${g.id}" name="n" required placeholder="${t('Add a milestone…')}" aria-label="${t('Add a milestone…')}"><button class="btn">${t('Add')}</button></form></section>`; }).join('')}</div>` : `<section class="card">${empty('Nothing here yet.')}</section>`);

const safeImg = s => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s || '') ? s : '';
V.vision = () => title('Vision Board', t('Tap any card to change its words, picture or size.'), btn('editVision', ic('plus') + t('Add affirmation'), '', 'data-w="1"') + btn('editVision', ic('plus') + t('Add image'), 'main')) + (all('vision').length ? `<div class="board">${all('vision').map(v => { const im = safeImg(v.img), s = v.size === 'w' || v.size === 'h' ? v.size : ''; return `<button type="button" class="vc ${s}" data-a="editVision" data-id="${v.id}" aria-label="${t('Edit')}: ${esc(v.n)}"${v.words ? '' : ` style="background-image:${im ? `url(${im})` : GRADS[num(v.bg) % GRADS.length] || GRADS[0]}"`}>${v.words ? `<q>${esc(v.n)}</q>` : `${im ? '' : `<i>${esc(v.e)}</i>`}${v.n ? `<span>${esc(v.n)}</span>` : ''}`}</button>`; }).join('')}</div>` : `<section class="card">${empty('Nothing here yet.')}</section>`);

V.assistant = () => title('Assistant', t('Simple built-in commands. Nothing leaves this device.')) + `<section class="card chat"><div class="log" id="log" aria-live="polite">${[{ x: t('Hi! Tell me what to add, or ask me to plan your day.') }, ...chat].map(m => `<div class="msg ${m.me ? 'me' : ''}">${esc(m.x)}</div>`).join('')}</div><div class="pills" style="margin-bottom:12px">${['Plan my day', 'What’s left today?'].map(s => `<button type="button" data-a="say" data-s="${s}">${t(s)}</button>`).join('')}<button type="button" data-a="say" data-s="Remind me to drink water at 4pm">Remind me to drink water at 4pm</button><button type="button" data-a="say" data-s="Help">${t('Help')}</button></div><form class="add" style="margin:0" data-f="say"><input id="f-say" name="n" required autocomplete="off" placeholder="Try: add task call Mum at 6pm" aria-label="${t('Message')}"><button class="btn main">${t('Send')}</button></form></section>`;

/* ---------- Render ---------- */
// A selector that finds the same control again after a re-render.
const pathTo = a => a.id ? '#' + CSS.escape(a.id) : a.dataset && a.dataset.a ? `[data-a="${a.dataset.a}"]` + ['id', 'd', 'n', 'k', 'm', 'v'].filter(k => a.dataset[k]).map(k => `[data-${k}="${CSS.escape(a.dataset[k])}"]`).join('') : '';
const isDark = () => document.documentElement.dataset.theme === 'dark';
function render() {
  const a = document.activeElement, keep = a && pathTo(a);
  const tl = $('#tl'), tlWas = tl && [tl.dataset.d, tl.scrollLeft];
  const nx = $('nav') ? $('nav').scrollLeft : 0, name = S().name || t('My planner');
  document.documentElement.lang = prefs.lang;
  TINT.forEach((c, i) => document.documentElement.style.setProperty('--c' + (i + 1), hex(S()['c' + (i + 1)], c)));
  $('#top').innerHTML = `<div class="bar"><button type="button" class="brand" data-a="settings" aria-label="${t('Settings')}"><span class="avatar">${esc([...name][0].toUpperCase())}</span><span>${esc(name)}</span></button><span class="muted saved">${demo ? '' : t('Saved') + ' ✓'}</span><select data-c="lang" aria-label="${t('Language')}">${opts([['en', 'EN'], ['hi', 'हिं'], ['es', 'ES']], prefs.lang)}</select>${ico('theme', isDark() ? 'sun' : 'moon', t('Switch theme'))}${ico('settings', 'gear', t('Settings'))}</div><nav>${Object.entries(VIEWS).map(([k, n]) => `<button type="button" data-a="go" data-v="${k}"${k === view ? ' aria-current="page"' : ''}>${t(n)}</button>`).join('')}</nav>`;
  $('nav').scrollLeft = nx;
  $('#banner').innerHTML = demo ? `<div class="banner"><span>${t('You’re looking at sample data.')}</span>${btn('welcome', t('Start my own'), 'white')}</div>` : '';
  $('#main').innerHTML = V[view]();
  for (const e of $('#main').querySelectorAll('[id^=f-]')) if (e.id in drafts) e.value = drafts[e.id];
  if ($('#tl')) { if (tlWas && tlWas[0] === cur) $('#tl').scrollLeft = tlWas[1]; else showNow(); }
  if (view === 'work') paintTimer();
  if (view === 'assistant') $('#log').scrollTop = 1e6;
  if (keep && !$('#dlg').open) try { $(keep)?.focus({ preventScroll: true }); } catch { /* element is gone */ }
}
let enterT;
function route() {
  const v = location.hash.slice(1), changed = v !== view;
  view = VIEWS[v] ? v : 'today';
  render();
  if (changed) {
    scrollTo(0, 0);
    const m = $('#main'); m.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => m.classList.remove('enter'), 900);
  }
  const n = $('nav'), c = $('nav [aria-current]');
  n.scrollLeft = c.offsetLeft - n.offsetLeft - (n.clientWidth - c.offsetWidth) / 2;
}
const go = v => { if (location.hash === '#' + v) route(); else location.hash = v; };
let toastT;
function toast(s) { const e = $('#toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); }

/* ---------- Dialogs ---------- */
let onSubmit = null, locked = false;
const dlg = $('#dlg');
const showDlg = (html, fn) => { onSubmit = fn; dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); };
const closeDlg = () => { locked = false; if (dlg.open) dlg.close(); };
dlg.addEventListener('cancel', e => { if (locked) e.preventDefault(); });

// fields: [name, label, type, value, options]
function form(heading, fields, fn, delId) {
  const f = ([k, l, ty = 'text', v = '', o]) => `<label>${t(l)}${ty === 'select' ? `<select name="${k}">${opts(o, v)}</select>` : ty === 'file' ? `<input type="file" name="${k}" accept="image/*">` : `<input name="${k}" type="${ty}" value="${esc(v)}" ${o || ''}>`}</label>`;
  showDlg(`<h2>${t(heading)}</h2><form class="form" data-f="dialog">${fields.map(f).join('')}<div class="end">${delId ? btn('del', t('Delete'), 'danger', `data-id="${esc(delId)}"`) : ''}${btn('close', t('Cancel'))}<button class="btn main">${t('Save')}</button></div></form>`, fn);
}
const ask = (text, yes, fn) => showDlg(`<p>${t(text)}</p><form data-f="dialog"><div class="end">${btn('close', t('Cancel'))}<button class="btn main">${t(yes)}</button></div></form>`, fn);
const guessCur = () => { const z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; return /London/.test(z) ? 'GBP' : /^Europe/.test(z) ? 'EUR' : /^America/.test(z) ? 'USD' : 'INR'; };
const wordYear = () => { const y = +now().slice(0, 4); return now().slice(5, 7) === '12' ? y + 1 : y; }; // in December, people plan the year ahead
function welcome() {
  showDlg(`<form class="welcome" data-f="dialog">${stones(100)}<h2>${t('Your calm, organised day')}</h2><p class="muted">${t('Free, no sign-up. Everything you write stays on this device.')}</p><div class="g2 form"><label>${t('Your name')}<input name="name" maxlength="40" autocomplete="given-name"></label><label>${t('Currency')}<select name="cur">${opts(Object.entries(CUR).map(([k, v]) => [k, v[0]]), guessCur())}</select></label><label>${t('My word for {y}', { y: wordYear() })}<input name="word" maxlength="30"></label><label>${t('Background colours')}<span class="tints">${TINT.map((c, i) => `<input type="color" name="c${i + 1}" value="${hex(S()['c' + (i + 1)], c)}" aria-label="${t('Colour')} ${i + 1}">`).join('')}</span></label></div><button class="btn main">${t('Start my planner')}</button>${btn('demo', t('Look around with sample data'))}<button type="button" class="btn" style="background:none" data-a="import">${t('I have a backup file')}</button></form>`,
    v => { demo = false; load([{ ...blankSettings(), name: v.name.trim(), cur: v.cur, word: v.word.trim(), c1: v.c1, c2: v.c2 }]); cur = now(); drafts = {}; saveNow(); go('today'); });
  locked = !R.has('settings');
}
function startDemo() { demo = true; load(samplePlanner(now(), { add, monday })); cur = now(); go('today'); }

const catField = v => ['cat', 'Category', 'select', CATS[v] ? v : 'personal', Object.keys(CATS).map(k => [k, cat(k).n])];
const colField = v => ['c', 'Colour', 'color', col(v)];
const req = 'required';
// Opens a form that edits record `id`, or adds a new one of kind k.
const edit = (k, heading, id, fields, defaults = {}, clean = v => v) => { const r = R.get(id); form(heading, fields(r || defaults), v => { v = clean(v); if (r) put(Object.assign(r, v)); else make(k, { ...defaults, ...v }); }, r && id); };

/* ---------- Actions ---------- */
const A = {
  go: d => go(d.v), close: closeDlg, welcome, demo: () => { closeDlg(); startDemo(); },
  theme() { prefs.theme = isDark() ? 'light' : 'dark'; savePrefs(); document.documentElement.dataset.theme = prefs.theme; render(); },
  day(d) { cur = add(cur, +d.n); render(); }, goToday() { cur = now(); render(); }, pick(d) { cur = d.d; closeDlg(); go('today'); },
  plans({ d }) {
    const l = [...all('event'), ...all('task')].filter(r => r.d === d).sort(byTime);
    showDlg(`<h2>${esc(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2><ul class="list">${l.map(r => `<li><span class="dot" style="--c:${cat(r.cat).c}"></span><button type="button" class="n ${r.done ? 'struck' : ''}" data-a="${r.k === 'event' ? 'editEvent' : 'editTask'}" data-id="${r.id}">${esc(r.n)}<small>${[t(r.k === 'event' ? 'Event' : 'Task'), time(r.t)].filter(Boolean).join(' · ')}</small></button>${ico('delPlan', 'x', `${t('Delete')} ${r.n}`, `data-id="${r.id}" data-d="${d}"`)}</li>`).join('') || empty('Nothing here yet.')}</ul>
    <form class="form" data-f="dialog" style="margin-top:14px"><label>${t('Add a plan')}<input name="n" required maxlength="200"></label><div class="two"><label>${t('Time')}<input name="t" type="time"></label><label>${t('Category')}<select name="cat">${catOpts('personal')}</select></label></div><div class="end"><button type="button" class="btn left" data-a="pick" data-d="${d}">${t('Open this day')}</button>${btn('close', t('Cancel'))}<button class="btn main">${t('Add')}</button></div></form>`,
      v => { if (v.n.trim()) make('event', { n: v.n.trim(), d, t: v.t, cat: v.cat }); });
  },
  delPlan(d) { del(d.id); render(); A.plans(d); },
  yr(d) { yearOf += +d.n; render(); },
  goalStep(d) { const g = R.get(d.id); g.p = Math.min(100, Math.max(0, num(g.p) + +d.n)); put(g); render(); },
  editGroc(d) { edit('groc', 'Edit', d.id, r => [['n', 'Name', 'text', r.n, req], ['q', 'Qty', 'text', r.q], ['cat', 'Category', 'select', AISLES[r.cat] ? r.cat : 'Other', Object.keys(AISLES).map(k => [k, t(k)])]]); },
  editMs(d) { const g = R.get(d.id), m = g.ms.find(x => x.id === d.m); form('Edit', [['n', 'Title', 'text', m.n, req]], v => { m.n = v.n; put(g); }); },
  toggle(d) { const r = R.get(d.id); if (r) { r.done = !r.done; put(r); render(); if (r.k === 'task' && r.done && r.d === now() && all('task').every(x => x.d !== r.d || x.done)) { confetti(); toast(t('All done for today. Lovely work.')); } } },
  del(d) { if (d.id.startsWith('block:')) { const b = d.id.slice(6); setDay(cur, x => { x.blocks = blocksOf(cur).filter(y => y.id !== b); }); } else del(d.id); closeDlg(); render(); },
  step(d) { setDay(cur, x => flip(x.steps, d.id)); render(); },
  supp(d) { setDay(cur, x => flip(x.supp, d.id)); render(); },
  habit(d) { setDay(d.d, x => flip(x.habits, d.id)); render(); },
  rate(d) { setDay(cur, x => { x[d.k] = x[d.k] === +d.n ? 0 : +d.n; }); render(); },
  water(d) { setDay(cur, x => { x.water = num(x.water) === +d.n ? +d.n - 1 : +d.n; }); render(); },
  goal(d) { const g = Math.min(20, Math.max(1, goalOf(cur) + +d.n)); setDay(cur, x => { x.goal = g; x.water = Math.min(num(x.water), g); }); put(Object.assign(S(), { goal: g })); render(); },
  block(d) { setDay(cur, x => { x.blocks = blocksOf(cur).map(b => b.id === d.id ? { ...b, done: !b.done } : b); }); render(); },
  editBlock(d) {
    const l = blocksOf(cur), b = l.find(x => x.id === d.id);
    form(b ? 'Edit' : 'Add block', [['n', 'Title', 'text', b?.n, req], ['t', 'Starts at', 'time', b?.t || '09:00', req], ['dur', 'Minutes', 'number', b ? lengthOf(b, l) : 60, 'min="5" max="720" required'], ['fixed', 'If you’re running late', 'select', b?.fixed ? '1' : '', [['', t('Can move')], ['1', t('Stays at this time')]]], ['trav', 'Travel time before (minutes)', 'number', num(b?.trav), 'min="0" max="240"']],
      v => setDay(cur, x => { v = { ...v, dur: num(v.dur), trav: num(v.trav), fixed: !!v.fixed }; x.blocks = b ? l.map(y => y.id === b.id ? { ...y, ...v } : y) : [...l, { id: uid('b'), ...v, done: false }]; if (b && b.t !== v.t && x.fix) delete x.fix.prev[b.id]; }), b && 'block:' + b.id);
  },
  overslept() {
    const was = pillSpots();
    if (!overslept()) return toast(t('You’re on track. Nothing needs to move.'));
    render(); slidePills(was); showNow(true);
  },
  undoFix() {
    const was = pillSpots();
    setDay(cur, x => { const { prev } = x.fix; x.blocks = blocksOf(cur).map(b => prev[b.id] ? { ...b, t: prev[b.id] } : b); delete x.fix; });
    render(); slidePills(was);
  },
  // A rearranged day saves its original times, not the late ones.
  useTpl() { const prev = (day(cur).fix || {}).prev || {}, l = blocksOf(cur); put(Object.assign(S(), { tpl: l.map(b => ({ t: prev[b.id] || b.t, n: b.n, dur: lengthOf(b, l), fixed: !!b.fixed, trav: num(b.trav) })) })); toast(t('New days will start with this schedule.')); },
  editTask(d) { edit('task', 'Edit', d.id, r => [['n', 'Title', 'text', r.n, req], ['d', 'Date', 'date', r.d], ['t', 'Time', 'time', r.t], catField(r.cat), ['proj', 'Project', 'select', R.has(r.proj) ? r.proj : '', [['', t('No project')], ...all('proj').map(p => [p.id, p.n])]]], {}, v => { const r = R.get(d.id); if (r && r.d !== v.d) r.top = false; return v; }); },
  editHabit(d) { edit('habit', d.id ? 'Edit habit' : 'Add habit', d.id, r => [['n', 'Name', 'text', r.n, req], colField(r.c)], { c: SWATCHES[all('habit').length % SWATCHES.length] }); },
  editSupp(d) { edit('supp', d.id ? 'Edit' : 'Add supplement', d.id, r => [['n', 'Name', 'text', r.n, req], ['dose', 'Dose', 'text', r.dose], ['t', 'Time', 'time', r.t]]); },
  editStep(d) { edit('step', 'Edit', d.id, r => [['n', 'Title', 'text', r.n, req], ['t', 'Time', 'time', r.t]]); },
  editProj(d) { edit('proj', 'Edit project', d.id, r => [['n', 'Name', 'text', r.n, req]]); },
  editEvent(d) { edit('event', 'Edit event', d.id, r => [['n', 'Title', 'text', r.n, req], ['d', 'Date', 'date', r.d, req], ['t', 'Time', 'time', r.t], ['dur', 'Minutes', 'number', num(r.dur) || 60, 'min="5" max="720" required'], ['trav', 'Travel time before (minutes)', 'number', num(r.trav), 'min="0" max="240"'], catField(r.cat)], {}, v => ({ ...v, dur: num(v.dur), trav: num(v.trav) })); },
  editWorkout(d) { edit('workout', 'Edit', d.id, r => [['n', 'Workout type', 'text', r.n, req], ['d', 'Date', 'date', r.d, req], ['t', 'Time', 'time', r.t], ['min', 'Minutes', 'number', r.min, 'min="1" required']], {}, v => ({ ...v, min: num(v.min) })); },
  editExp(d) { edit('exp', 'Edit', d.id, r => [['n', 'What was it?', 'text', r.n, req], ['a', 'Amount', 'number', r.a, 'min="0" step="any" required'], ['cat', 'Category', 'select', r.cat, Object.keys(SPEND).map(k => [k, t(k)])], ['d', 'Date', 'date', r.d, req]], {}, v => ({ ...v, a: num(v.a) })); },
  editBill(d) { edit('bill', d.id ? 'Edit' : 'Add bill', d.id, r => [['n', 'Name', 'text', r.n, req], ['a', 'Amount', 'number', r.a, 'min="0" step="any" required'], ['day', 'Day of the month', 'number', r.day, 'min="1" max="31" required']], { day: 1 }, v => ({ ...v, a: num(v.a), day: num(v.day) })); },
  editBudget() { form('Edit income & budget', [['income', 'Monthly income', 'number', num(S().income), 'min="0" step="any"'], ['budget', 'Monthly budget', 'number', num(S().budget), 'min="0" step="any"']], v => put(Object.assign(S(), { income: num(v.income), budget: num(v.budget) }))); },
  editGoal(d) { edit('goal', d.id ? 'Edit goal' : 'New goal', d.id, r => [['n', 'Title', 'text', r.n, req], ['d', 'Date', 'date', r.d], colField(r.c)], { c: SWATCHES[all('goal').length % SWATCHES.length], p: 0, ms: [] }); },
  editVision(d) {
    const r = R.get(d.id), words = r ? r.words : !!d.w, x = r || { bg: all('vision').length % GRADS.length, e: '✨', size: words ? 'w' : '' };
    form(r ? 'Edit' : words ? 'Add affirmation' : 'Add image', [['n', 'Words', 'text', x.n, words ? req : ''], ...(words ? [] : [['e', 'Emoji', 'text', x.e, 'maxlength="12"'], ['file', 'Picture', 'file'], ['bg', 'Background', 'select', String(num(x.bg)), GRADS.map((_, i) => [String(i), String(i + 1)])]]), ['size', 'Size', 'select', x.size, [['', t('Small')], ['w', t('Wide')], ['h', t('Tall')]]]],
      async ({ file, bg, ...v }) => { const o = { ...v, words }; if (!words) { o.bg = num(bg); if (file && file.size) o.img = await shrink(file); } if (r) put(Object.assign(r, o)); else make('vision', o); }, r && r.id);
  },
  prio(d) { const r = R.get(d.id); r.prio = (r.prio || 2) % 3 + 1; put(r); render(); },
  top(d) {
    const r = R.get(d.id);
    if (!r.top && all('task').filter(x => x.cat === 'work' && x.top && x.d === r.d && x.id !== r.id).length >= 3) return toast(t('Your top 3 is full for that day.'));
    r.top = !r.top; put(r); render();
  },
  len(d) { timer.len = +d.n; timer.left = timer.len * 60; timer.end = 0; render(); },
  timer() { if (timer.end) { timer.left = Math.max(1, Math.ceil((timer.end - Date.now()) / 1000)); timer.end = 0; } else { timer.end = Date.now() + timer.left * 1000; sound(); } render(); },
  timerReset() { timer.end = 0; timer.left = timer.len * 60; render(); },
  calMode(d) { calMode = d.m; render(); }, calToday() { calDate = now(); render(); },
  cal(d) { calDate = calMode === 'week' ? add(calDate, 7 * d.n) : shiftMonth(calDate.slice(0, 7), +d.n) + '-01'; render(); },
  mon(d) { monthOf = shiftMonth(monthOf, +d.n); delete drafts['f-xd']; render(); },
  clearGroc() { all('groc').filter(r => r.done).forEach(r => del(r.id)); render(); },
  note(d) { noteId = d.id; render(); if (innerWidth < 860) $('.note').scrollIntoView({ block: 'center' }); },
  newNote() { noteQ = ''; noteId = make('note', { n: '', x: '', at: Date.now() }).id; render(); $('.note input').focus(); },
  paid(d) { const r = R.get(d.id); r.paid ||= {}; flip(r.paid, monthOf); put(r); render(); },
  ms(d) { const g = R.get(d.id), m = g.ms.find(x => x.id === d.m); m.done = !m.done; g.p = pct(g.ms.filter(x => x.done).length, g.ms.length); put(g); render(); },
  delMs(d) { const g = R.get(d.id); g.ms = g.ms.filter(x => x.id !== d.m); put(g); render(); },
  say: d => say(d.s, t(d.s)),
  settings() {
    showDlg(`<h2>${t('Settings')}</h2><form class="form" data-f="dialog"><label>${t('Your name')}<input name="name" maxlength="40" value="${esc(S().name)}"></label><div class="two"><label>${t('My word for the year')}<input name="word" maxlength="30" value="${esc(S().word)}"></label><label>${t('Background colours')}<span class="tints">${TINT.map((c, i) => `<input type="color" name="c${i + 1}" value="${hex(S()['c' + (i + 1)], c)}" aria-label="${t('Colour')} ${i + 1}">`).join('')}</span></label></div><span class="label">${t('Categories and colours')}</span>${Object.keys(CATS).map(k => `<div class="catrow"><input type="color" name="c-${k}" value="${cat(k).c}" aria-label="${t('Colour')}: ${esc(cat(k).n)}"><input name="n-${k}" maxlength="24" value="${esc(cat(k).n)}" aria-label="${t('Category')}"></div>`).join('')}<div class="end">${btn('close', t('Cancel'))}<button class="btn main">${t('Save')}</button></div></form><p class="label" style="margin:20px 0 10px">${t('Your data')}</p><div class="row">${btn('export', t('Export JSON'))}${btn('import', t('Import JSON'))}${btn('install', t('Add to Home Screen'))}${demo ? '' : btn('blank', t('Start with a blank planner'), 'danger')}</div><p class="muted" style="margin-top:12px">${t('Your planner lives only in this browser. Export a copy now and then so you never lose it.')}</p>`,
      v => { const cats = {}; for (const k in CATS) { const n = v['n-' + k].trim(); cats[k] = { n: n === t(CATS[k][0]) ? '' : n, c: v['c-' + k] }; } put(Object.assign(S(), { name: v.name.trim(), word: v.word.trim(), c1: v.c1, c2: v.c2, cats })); });
  },
  export() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'life-planner', version: 1, records: [...R.values()] }, null, 1)], { type: 'application/json' })); a.download = `life-planner-${now()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  import: () => $('#importFile').click(),
  blank: () => ask('This deletes everything in your planner. Export a copy first if you want to keep it.', 'Delete everything', () => { const { name, cur: c, cats, word = '', c1, c2 } = S(); load([{ ...blankSettings(), name, cur: c, cats, word, c1, c2 }]); saveNow(); }),
  install() { if (installEvent) { installEvent.prompt(); installEvent = null; } else { closeDlg(); toast(t('In your browser’s menu, choose Add to Home Screen.')); } }
};
const shiftMonth = (m, n) => { const [y, x] = m.split('-').map(Number), d = new Date(y, x - 1 + n, 1, 12); return iso(d).slice(0, 7); };
let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });

$('#importFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  let list;
  try { const j = JSON.parse(await f.text()); list = j.app === 'life-planner' && j.records; } catch { /* handled below */ }
  if (!Array.isArray(list) || !list.some(r => r && r.id === 'settings' && r.k === 'settings')) return toast(t('That file isn’t a planner backup.'));
  const run = () => { demo = false; load(list); saveNow(); toast(t('Backup restored.')); go('today'); };
  if (localStorageHasPlanner()) ask('This replaces everything in your planner with the backup.', 'Replace', run); else { closeDlg(); run(); }
});
function localStorageHasPlanner() { try { return !!localStorage.getItem(KEY); } catch { return false; } }

// Photos are scaled down so they fit in browser storage.
async function shrink(file) {
  try {
    const b = await createImageBitmap(file), k = Math.min(1, 900 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.max(1, b.width * k); c.height = Math.max(1, b.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .78);
  } catch { toast(t('That picture couldn’t be read.')); return ''; }
}

/* ---------- Add forms ---------- */
const F = {
  task: v => make('task', { ...v, d: cur, done: false }),
  ptask: (v, id) => make('task', { ...v, d: cur, t: '', cat: 'work', proj: id, prio: 2, done: false }),
  proj: v => make('proj', v),
  event: v => { make('event', v); calDate = v.d; },
  groc: v => make('groc', { ...v, done: false }),
  step: (v, id) => make('step', { ...v, part: id }),
  workout: v => make('workout', { ...v, min: num(v.min), t: '', done: false }),
  exp: v => { make('exp', { ...v, a: num(v.a) }); monthOf = v.d.slice(0, 7); },
  ms: (v, id) => { const g = R.get(id); g.ms = [...(g.ms || []), { id: uid('m'), n: v.n, done: false }]; put(g); },
  say: v => say(v.n)
};

/* ---------- Live fields: save while typing, no re-render ---------- */
const LIVE = {
  journal: e => setDay(cur, x => { x.journal = e.value; }),
  label: e => setDay(cur, x => { x.label = e.value; }),
  qty: e => put(Object.assign(R.get(e.dataset.id), { q: e.value })),
  meal: e => { const id = 'meal-' + e.dataset.w, r = R.get(id) || { id, k: 'meal', m: {} }; r.m[e.dataset.m] = e.value; put(r); },
  search: e => { noteQ = e.value; $('#nl').innerHTML = noteItems(); },
  noteN: e => { put(Object.assign(R.get(noteId), { n: e.value, at: Date.now() })); $('#nl').innerHTML = noteItems(); },
  noteX: e => { put(Object.assign(R.get(noteId), { x: e.value, at: Date.now() })); $('#nl').innerHTML = noteItems(); },
  goalP: e => { e.style.setProperty('--p', e.value + '%'); e.previousElementSibling.firstElementChild.textContent = e.value + '%'; put(Object.assign(R.get(e.dataset.id), { p: +e.value })); }
};
const CHANGE = {
  lang: e => { prefs.lang = e.value; savePrefs(); render(); },
  cur: e => { put(Object.assign(S(), { cur: e.value })); render(); },
  goalP: () => render()
};

addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return;
  const tick = b.matches('.ck, .hd, .glasses button, .five button, .pills [aria-pressed]') && pathTo(b);
  A[b.dataset.a](b.dataset);
  const again = tick && $('#main').querySelector(tick);
  if (again && (again.getAttribute('aria-checked') || again.getAttribute('aria-pressed')) === 'true') again.classList.add('pop');
});
addEventListener('input', e => { const x = e.target; if (x.id.startsWith('f-')) drafts[x.id] = x.value; if (x.dataset.live) LIVE[x.dataset.live](x); });
addEventListener('change', e => { const c = e.target.dataset.c; if (c) CHANGE[c](e.target); });
addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f));
  if (f.dataset.f === 'dialog') { const fn = onSubmit; await fn(v); closeDlg(); return render(); }
  v.n = v.n.trim(); if (!v.n) return;
  for (const x of f.elements) delete drafts[x.id];
  F[f.dataset.f](v, f.dataset.id);
  render();
});
addEventListener('hashchange', route);

/* ---------- Confetti ---------- */
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $('#confetti')?.remove();
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight;
  c.id = 'confetti'; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
  const st = getComputedStyle(document.documentElement), cols = [st.getPropertyValue('--c1'), st.getPropertyValue('--c2'), ...SWATCHES], rnd = (a, b) => a + Math.random() * (b - a);
  const bits = Array.from({ length: Math.min(160, W / 5 + 60) }, (_, i) => ({ x: rnd(0, W), y: rnd(-H * .6, -10), v: rnd(190, 380), s: rnd(6, 12), a: rnd(0, 6), r: rnd(-6, 6), w: rnd(1, 4), c: cols[i % cols.length] }));
  let last = performance.now(), run = 0;
  requestAnimationFrame(function step(n) {
    const dt = Math.min(.05, (n - last) / 1000); last = n; run += dt; x.clearRect(0, 0, W, H);
    for (const b of bits) { b.y += b.v * dt; b.x += Math.sin(run * b.w + b.a) * 45 * dt; b.a += b.r * dt; x.save(); x.translate(b.x, b.y); x.rotate(b.a); x.fillStyle = b.c; x.globalAlpha = Math.max(0, Math.min(1, 5 - run)); x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); x.restore(); }
    if (run < 5 && c.isConnected) requestAnimationFrame(step); else c.remove();
  });
}

/* ---------- Focus timer ---------- */
let audio;
function sound() { try { audio ||= new AudioContext(); audio.resume(); } catch { /* no audio */ } }
function beep() { if (!audio) return; [0, .3, .6].forEach(s => { const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + s; o.frequency.value = 660; g.gain.setValueAtTime(.15, at); g.gain.exponentialRampToValueAtTime(.001, at + .25); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + .26); }); }
function paintTimer() {
  if (!$('#tclock')) return;
  const left = timer.end ? Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)) : timer.left;
  $('#tclock').textContent = clock(left);
  $('#tstate').textContent = t(timer.end ? 'Focusing' : left < timer.len * 60 ? 'Paused' : 'Ready when you are');
  $('#tring').setAttribute('stroke-dasharray', `${left / (timer.len * 60) * 100} 100`);
}
setInterval(() => {
  if (!timer.end) return;
  if (Date.now() >= timer.end) { timer.end = 0; timer.left = timer.len * 60; setDay(now(), x => { x.focus = num(x.focus) + 1; }); beep(); toast(t('Focus session done. Take a break.')); if (view === 'work' && !dlg.open) render(); }
  else paintTimer();
}, 500);

/* ---------- Assistant: small rule-based parser ---------- */
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function when(s) {
  let tm = '', d = now(), m;
  if ((m = s.match(/\s*\b(?:at\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm)\b/i)) && +m[1] >= 1 && +m[1] <= 12 && +(m[2] || 0) < 60) { tm = `${pad(+m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0))}:${m[2] || '00'}`; s = s.replace(m[0], ''); }
  else if ((m = s.match(/\s*\bat\s+(\d{1,2}):(\d\d)\b/i)) && +m[1] < 24 && +m[2] < 60) { tm = `${pad(m[1])}:${m[2]}`; s = s.replace(m[0], ''); }
  if ((m = s.match(/\s*\b(today|tomorrow)\b/i))) { if (/tom/i.test(m[1])) d = add(d, 1); s = s.replace(m[0], ''); }
  else if ((m = s.match(new RegExp(`\\s*\\bon\\s+(${DAYS.join('|')})\\b`, 'i')))) { d = add(d, (DAYS.indexOf(m[1].toLowerCase()) - date(d).getDay() + 7) % 7 || 7); s = s.replace(m[0], ''); }
  s = s.trim(); return { n: s.charAt(0).toUpperCase() + s.slice(1), t: tm, d };
}
const whenText = w => (w.d === now() ? t('Today').toLowerCase() : dShort(w.d)) + (w.t ? ' at ' + time(w.t) : '');
function answer(s) {
  let m; const d = now(), line = r => `• ${r.t ? time(r.t) + '  ' : ''}${r.n}`;
  const todo = () => all('task').filter(r => r.d === d && !r.done).sort(byTime);
  if (/^help\b/i.test(s)) return 'Here’s what I understand:\n• add task call Mum at 6pm tomorrow\n• remind me to stretch at 16:00\n• add event dentist on Monday at 10am\n• buy oat milk\n• spent 450 on lunch\n• note ideas for the trip\n• plan my day\n• what’s left today\n• I overslept';
  if (/overslept|slept in|running late/i.test(s)) return overslept() ? fixText(day(d).fix) : 'You’re on track. Nothing needs to move.';
  if (/plan my day/i.test(s)) {
    const items = [...blocksOf(d).filter(b => !b.done), ...todo(), ...all('event').filter(e => e.d === d)], timed = items.filter(x => x.t).sort(byTime), loose = items.filter(x => !x.t);
    if (!items.length) return 'Your day is clear. Add a task or two and I’ll line them up.';
    return (timed.length ? 'Here’s your day:\n' + timed.map(line).join('\n') : '') + (loose.length ? `${timed.length ? '\n\n' : ''}No time set, so fit these in the gaps:\n${loose.map(line).join('\n')}` : '');
  }
  if (/left|remaining/i.test(s) && /what|today/i.test(s)) { const l = todo(); return l.length ? `${l.length} to go:\n${l.map(line).join('\n')}` : 'Nothing left on today’s task list. Enjoy it.'; }
  if ((m = s.match(/^(?:i\s+)?(?:spent|paid)\s+[^\d]?\s*([\d,]+(?:\.\d+)?)\s*(?:on|for)\s+(.+)/i))) { const w = when(m[2]), a = num(m[1].replace(/,/g, '')); make('exp', { n: w.n, a, cat: /food|lunch|dinner|breakfast|coffee|grocer/i.test(w.n) ? 'Food' : /cab|taxi|bus|train|metro|fuel/i.test(w.n) ? 'Transport' : 'Other', d }); return `Logged ${money(a)} for ${w.n}.`; }
  if ((m = s.match(/^(?:buy\s+(.+)|add\s+(.+?)\s+to\s+(?:my\s+|the\s+)?(?:groceries|grocery list|shopping list))$/i))) { const n = when(m[1] || m[2]).n; make('groc', { n, q: '', cat: 'Other', done: false }); return `${n} is on your grocery list.`; }
  if ((m = s.match(/^(?:add\s+(?:an?\s+)?)?event:?\s+(.+)/i))) { const w = when(m[1]); if (!w.n) return 'What should I call the event?'; make('event', { ...w, cat: 'personal' }); return `Event added: ${w.n}, ${whenText(w)}.`; }
  if ((m = s.match(/^(?:add\s+(?:a\s+)?)?note:?\s+(.+)/i))) { make('note', { n: m[1], x: '', at: Date.now() }); return 'Saved in your notebook.'; }
  if ((m = s.match(/^(?:remind me to|add(?:\s+a)?\s+(?:task|reminder)(?:\s+to)?:?|add|task:?)\s+(.+)/i))) { const w = when(m[1]); if (!w.n) return 'What should I call the task?'; make('task', { ...w, cat: 'personal', done: false }); return `Added: ${w.n}, ${whenText(w)}.`; }
  return 'I didn’t catch that. Try “add task call Mum at 6pm”, or say “help” for the full list.';
}
function say(s, shown = s) { chat.push({ me: 1, x: shown }, { x: answer(s) }); render(); }

/* ---------- Start ---------- */
document.documentElement.dataset.theme = prefs.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
let stored = null;
try { stored = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable or blocked */ }
if (Array.isArray(stored)) load(stored);
if (R.has('settings')) route();
else { demo = true; load(samplePlanner(now(), { add, monday })); route(); welcome(); locked = true; }
