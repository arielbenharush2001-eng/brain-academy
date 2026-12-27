/* ליבה: מצב, שמירה מקומית, סאונד, עזרי ממשק. אין כאן שום תקשורת רשת. */
'use strict';
const G = { chapters: [], missions: {}, secrets: [] };
const $ = (s, r = document) => r.querySelector(s);

/* ---------- יצירת אלמנטים ---------- */
function el(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.');
  const e = document.createElement(t || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (t === 'button') e.type = 'button';
  for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(T(String(c))));
  return e;
}
const SRC = n => `${n.startsWith('ch_') ? 'characters' : /^(op|p|mi|w|fb)_/.test(n) ? 'world' : 'images'}/${n}.webp`;
const img = (n, alt = '') => el('img', { src: SRC(n), alt, draggable: 'false' });

/* ---------- מצב ושמירה ---------- */
const KEY = 'brain-control-academy';
const FRESH = () => ({ v: 7, gems: {}, trail: 0, met: {}, tips: {}, pos: {}, g: null, intro: false, xp: 0, done: {}, cur: null, d: {}, tools: [], badges: {}, echoes: [], notes: [], favs: [], freeNote: '', stats: { alt: 0, revise: 0, reflect: 0 }, spots: {}, end: null });
const SET0 = { sfx: true, mute: false, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, big: false, slot: 1 };
let memStore = {}, storeOK = true;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { storeOK = false; return memStore[k] || null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { storeOK = false; memStore[k] = v; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } delete memStore[k]; }
};
const parse = (s, d) => { try { return s ? { ...d, ...JSON.parse(s) } : d; } catch (e) { return d; } };
let SET = parse(store.get(KEY + ':settings'), SET0);
let S = FRESH();
const slotKey = n => `${KEY}:slot${n}`;
function loadSlot(n) { SET.slot = n; saveSet(); S = parse(store.get(slotKey(n)), FRESH()); if (S.v < 7) { if (S.g) S.fresh = 1; S.v = 7; S.met = {}; S.pos = {}; S.cur = null; } }
function peekSlot(n) { const r = store.get(slotKey(n)); return r ? parse(r, FRESH()) : null; }
function save() { store.set(slotKey(SET.slot), JSON.stringify(S)); }
function saveSet() { store.set(KEY + ':settings', JSON.stringify(SET)); }

/* פנייה בלשון זכר/נקבה: {זכר|נקבה} */
const T = s => s.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, m, f) => S.g === 'f' ? f : m);

/* ---------- התקדמות ---------- */
const RANKS = [[0, '{חדש באקדמיה|חדשה באקדמיה}'], [150, '{מתאמן|מתאמנת}'], [400, '{עוזר של היצורים|עוזרת של היצורים}'], [750, '{חבר של היצורים|חברה של היצורים}'], [1100, '{מומחה ליצורים|מומחית ליצורים}'], [1450, '{אלוף האקדמיה|אלופת האקדמיה}']];
const rankI = () => RANKS.reduce((a, r, i) => S.xp >= r[0] ? i : a, 0);
function addXP(n, why) {
  const b = rankI(); S.xp += n; save();
  if (why) toast(`${why} · ‎+${n} נק׳ ניסיון`);
  if (rankI() > b) { toast('דרגה חדשה: ' + RANKS[rankI()][1]); sfx('up'); }
}
function badge(id) {
  if (S.badges[id]) return;
  S.badges[id] = 1; save(); sfx('up'); toast('תג חדש: ' + BADGES[id].n);
}
function toast(t) {
  const e = el('div.tst', { role: 'status' }, t);
  $('#toast').append(e); setTimeout(() => e.remove(), 4200);
}

/* ---------- סאונד: אפקטים קצרים בלבד, מסונתזים בזמן אמת. אין מוזיקה ---------- */
let AC, master;
function audioInit() {
  if (AC || !(window.AudioContext || window.webkitAudioContext)) return;
  AC = new (window.AudioContext || window.webkitAudioContext)();
  master = AC.createGain(); master.connect(AC.destination);
  audioApply();
}
function audioApply() {
  if (!AC) return;
  master.gain.setTargetAtTime(SET.mute ? 0 : .8, AC.currentTime, .05);
}
function tone(f, t, d, type = 'sine', g = .2, out = master, slide) {
  const o = AC.createOscillator(), a = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + Math.min(.03, d / 3));
  a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a); a.connect(out); o.start(t); o.stop(t + d + .05);
}
function sfx(n, c = 0) {
  if (!AC || !SET.sfx || SET.mute) return;
  const t = AC.currentTime;
  ({
    tap: () => tone(520, t, .07, 'triangle', .1),
    drop: () => { tone(300, t, .1, 'triangle', .18); tone(450, t + .05, .1, 'triangle', .12); },
    ok: () => [523, 659, 784].forEach((f, i) => tone(f, t + i * .08, .3, 'sine', .13)),
    think: () => [392, 440].forEach((f, i) => tone(f, t + i * .14, .35, 'sine', .13)),
    scan: () => tone(220, t, 1.4, 'sine', .12, master, 990),
    tool: () => { tone(110, t, .5, 'sawtooth', .06, master, 440); tone(880, t + .4, .6, 'sine', .13); },
    up: () => [294, 392, 494, 587, 784].forEach((f, i) => tone(f, t + i * .1, .7, 'triangle', .13)),
    jump: () => tone(280, t, .16, 'triangle', .12, master, 560),
    spark: () => { const f = 880 * Math.pow(2, Math.min(c, 14) / 12); tone(f, t, .09, 'sine', .1); tone(f * 1.5, t + .05, .14, 'sine', .08); },
    listen: () => tone(330 + Math.random() * 40, t, .2, 'sine', .05),
    tame: () => [392, 494, 587, 784].forEach((f, i) => tone(f, t + i * .07, .4, 'sine', .11)),
    bump: () => tone(190, t, .25, 'sawtooth', .1, master, 70),
    charge: () => tone(120, t, .3, 'sawtooth', .05, master, 220),
    crack: () => [900, 640, 420].forEach((f, i) => tone(f, t + i * .05, .1, 'square', .04)),
    crash: () => { tone(90, t, .5, 'sawtooth', .16, master, 35); tone(260, t, .2, 'square', .06, master, 60); },
    fall: () => tone(500, t, .4, 'sine', .1, master, 120),
    spring: () => tone(220, t, .35, 'triangle', .16, master, 1100),
    piston: () => tone(85, t, .12, 'square', .05, master, 50),
    alarm: () => [0, .3].forEach(d => tone(660, t + d, .2, 'triangle', .1, master, 520))
  }[n] || (() => { }))();
}
document.addEventListener('pointerdown', () => { audioInit(); if (AC && AC.state === 'suspended') AC.resume(); });
document.addEventListener('click', e => { if (e.target.closest('button')) sfx('tap'); }, true);

/* ---------- רקע ---------- */
let bgNow = '', bgFlip = false;
function setBG(n) {
  if (!n || n === bgNow) return; bgNow = n;
  const a = $('#bg'), b = $('#bg2');
  bgFlip = !bgFlip;
  const t = bgFlip ? b : a; t.style.backgroundImage = `url(${SRC(n)})`; t.style.backgroundPosition = n === 'title' ? '14% 50%' : 'center';
  b.style.opacity = bgFlip ? 1 : 0;
}
const mode = m => { document.body.classList.remove('work', 'clear'); if (m) document.body.classList.add(m); };

/* ---------- גרירה: עכבר, מגע, ומקלדת (בחירה ואז יעד) ---------- */
function dnd(root, onDrop) {
  let sel = null;
  const mark = on => root.querySelectorAll('[data-drop]').forEach(d => d.classList.toggle('ready', on));
  const clear = () => { sel && sel.classList.remove('on'); sel = null; mark(false); };
  const targetAt = (x, y) => { const e = document.elementFromPoint(x, y); return e && e.closest('[data-drop]'); };
  root.addEventListener('pointerdown', ev => {
    const c = ev.target.closest('.drag'); if (!c || c.disabled || ev.button) return;
    const x0 = ev.clientX, y0 = ev.clientY; let ghost, over;
    const mv = e => {
      if (!ghost && Math.hypot(e.clientX - x0, e.clientY - y0) > 9) {
        ghost = c.cloneNode(true); ghost.classList.add('ghost'); ghost.style.width = Math.min(c.offsetWidth, 340) + 'px';
        document.body.append(ghost); c.classList.add('lift'); clear();
      }
      if (ghost) {
        ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
        const o = targetAt(e.clientX, e.clientY); if (o !== over) { over && over.classList.remove('over'); over = o; over && over.classList.add('over'); }
        const st = $('#stage'), r = st.getBoundingClientRect(); if (e.clientY > r.bottom - 50) st.scrollTop += 9; if (e.clientY < r.top + 50) st.scrollTop -= 9;
      }
    };
    const up = e => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (ghost) {
        ghost.remove(); c.classList.remove('lift'); over && over.classList.remove('over');
        c._drag = Date.now();
        if (e.type === 'pointerup' && over && root.contains(over)) { sfx('drop'); onDrop(c, over); }
      }
    };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  root.addEventListener('click', ev => {
    const c = ev.target.closest('.drag');
    if (c && !c.disabled) {
      if (c._drag && Date.now() - c._drag < 80) return;
      if (sel === c) { clear(); return; }
      clear(); sel = c; c.classList.add('on'); mark(true); ev.stopPropagation(); return;
    }
    const d = ev.target.closest('[data-drop]');
    if (d && sel) { const s = sel; clear(); sfx('drop'); onDrop(s, d); }
  });
}

/* ---------- חלון ---------- */
function modal(title, ...kids) {
  const d = el('dialog', {}, el('h2', {}, title), ...kids);
  document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal(); return d;
}
function confirmBox(title, text, yes, fn) {
  const d = modal(title, el('p', {}, text), el('div.foot', { style: 'margin-top:1.2rem' },
    el('button.btn', { onclick: () => { d.close(); fn(); } }, yes), el('button.btn.alt', { onclick: () => d.close() }, 'ביטול')));
}
const shuffle = a => { a = a.map((x, i) => [x, i]); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
