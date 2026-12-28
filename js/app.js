/* מסכים, התקדמות, חדר בקרה, יומן ותעודה */
'use strict';
const M = id => G.missions[id];
const allM = () => G.chapters.flatMap(c => c.missions);
const chDone = c => c.missions.every(m => S.done[m]);
const chOpen = i => i === 0 || chDone(G.chapters[i - 1]);
const nextMission = () => allM().find(m => !S.done[m]);
const roomLevel = () => S.tools.length === 0 ? 1 : S.tools.length <= 3 ? 2 : S.tools.length <= 6 ? 3 : 4;
const roomImg = () => 'room_' + roomLevel();

/* חיפוש צומתי החלטה (עבור הסימולטור וההשוואות) */
let _idx; function stepIndex() {
  if (_idx) return _idx; _idx = {};
  const scan = (steps, m) => steps.forEach(s => { if (s.t === 'choice') _idx[s.key] = { ...s, m }; if (s.items && s.t === 'console') scan(s.items.map(x => x.step), m); });
  Object.values(G.missions).forEach(m => scan(m.all || m.steps, m.id)); return _idx;
}
const findStep = k => stepIndex()[k];
const optsOf = s => typeof s.opts === 'function' ? s.opts(S.d[s.m] || {}) : s.opts;

/* ---------- פס עליון וציוד ---------- */
function topBar(where, ...btns) {
  $('#top').replaceChildren(el('div.where', {}, where), el('div.sp'), ...btns.filter(Boolean), el('button.ib', { 'aria-label': 'הגדרות', onclick: settings }, 'הגדרות'));
}
function Dock(call, cb) {
  const d = $('#dock');
  if (call === null || !S.tools.length) { d.replaceChildren(); return; }
  d.replaceChildren(...S.tools.map(id => el('button' + (call && !SET.calm ? '.call' : ''), { 'data-tool': id, 'aria-label': TOOL[id].n, onclick: () => cb ? cb(id) : modal(TOOL[id].n, toolPanel(id), el('button.btn', { style: 'margin-top:1rem', onclick: e => e.target.closest('dialog').close() }, 'לחזור למשימה')) }, img('eq_' + id), TOOL[id].n)));
}

/* ---------- הרצת משימה ---------- */
function openMission(id) {
  if (S.pos == null) S.pos = {};
  if (S.pos[id] == null) { S.pos[id] = 0; S.d[id] = {}; }
  S.cur = { m: id }; save(); runStep();
}
function runStep() {
  const id = S.cur.m, m = M(id), d = S.d[id] = S.d[id] || {}; let i = S.pos[id];
  while (i < m.steps.length && m.steps[i].if && !m.steps[i].if(d)) i++;
  S.pos[id] = i; save();
  if (i >= m.steps.length) return endMission(id);
  topBar(m.title, el('div.prog', { 'aria-label': `שלב ${i + 1} מתוך ${m.steps.length}` }, ...m.steps.map((_, j) => el('i' + (j < i ? '.d' : j === i ? '.c' : '')))), el('button.ib', { onclick: () => { S.cur = null; save(); hub(); toast('ההתקדמות נשמרה. אפשר לחזור לאותה נקודה.'); } }, 'הפסקה'));
  const st = m.steps[i]; let once = false;
  Dock(null);
  STEP[st.t](st, d, r => {
    if (once) return; once = true; Object.assign(d, r || {});
    if (!S.done[id]) addXP(({ talk: 2, reflect: 20, level: 40, world: 15 })[st.t] || 10);
    S.pos[id] = i + 1; save(); if (Object.keys(S.emo || {}).length >= 9) badge('turn'); runStep();
  });
}
function endMission(id) {
  const first = !S.done[id], m = M(id); S.done[id] = 1; delete S.pos[id]; S.cur = null; save(); Dock(null);
  if (first) addXP(30, 'סיימת משימה!');
  const c = G.chapters.find(c => c.missions.includes(id));
  if (c && first && chDone(c)) badge(c.badge);
  if (id === 'm61') { S.end = endingOf(S.d.m61); save(); return finale(); }
  setBG(m.img); mode('work'); topBar('סיימת משימה!');
  const sec = G.secrets.filter(s => !S.done[s] && M(s).cond() && !S.seenSec?.[s]); S.seenSec = S.seenSec || {}; sec.forEach(s => S.seenSec[s] = 1); save();
  mount(el('section.task', { 'data-step': 'end' }, el('div.cols', {}, el('img.cg', { src: `images/${m.img}.webp`, alt: '' }), el('div.list', {}, el('h2', { style: 'font-size:3rem;color:var(--amber)' }, m.title), el('div.pan.list', {}, el('b', {}, 'מה גילינו?'), ...m.learn.map(x => el('p', {}, x))), sec.length > 0 && fbBox('הפתעה! נפתחה משימה סודית. היא מחכה לך במפה.'), el('button.btn.next', { onclick: () => hub() }, 'חזרה לאקדמיה')))));
}
function findEcho(id) {
  if (S.echoes.includes(id)) return; S.echoes.push(id); save(); sfx('alarm');
  if (!S.done.echo) addXP(5); if (S.echoes.length >= 5) badge('echo');
  const d = modal('מצאת משהו! ' + ECHO[id][0], el('p', { style: 'font-size:1.2em' }, ECHO[id][1]), el('p.sub', { style: 'margin:.8rem 0' }, `מצאת ${S.echoes.length} מתוך ${Object.keys(ECHO).length} חפצים נסתרים. כולם נשמרים ביומן, ואולי ביחד הם מספרים סיפור.`), el('button.btn', { onclick: () => d.close() }, 'לשמור ולהמשיך'));
}

/* ---------- מרכז האקדמיה ---------- */
const TABS = [['map', 'המפה'], ['room', 'חדר הבקרה שלי'], ['journal', 'היומן'], ['awards', 'תגים ודמויות']];
function hub(tab = 'map') {
  S.cur = null; save(); Dock(null); L = null; mode('work'); setBG(tab === 'room' ? roomImg() : 'bg_hall');
  topBar('האקדמיה', el('span.sub', {}, RANKS[rankI()][1]), el('div.xp', { title: `${S.xp} נקודות ניסיון`, role: 'img', 'aria-label': `${S.xp} נקודות ניסיון` }, (() => { const i = rankI(), a = RANKS[i][0], b = RANKS[i + 1]?.[0]; return el('i', { style: `width:${b ? (S.xp - a) / (b - a) * 100 : 100}%` }); })()), S.end && el('button.ib', { onclick: finale }, 'סיכום ותעודה'));
  mount(el('main.hub', { 'data-hub': tab }, el('nav.nav', {}, ...TABS.map(([k, l]) => el('button.ib' + (k === tab ? '.on' : ''), { onclick: () => hub(k) }, l))), HUB[tab]()));
}
const HUB = {
  map() {
    const nm = nextMission(), cont = Object.keys(S.pos || {}).find(m => !S.done[m] && S.pos[m] > 0);
    return el('div.list', { style: 'gap:1.1rem' },
      nm && el('div.pan', { style: 'display:flex;gap:1rem;align-items:center;flex-wrap:wrap' }, el('div', { style: 'flex:1;min-width:240px' }, el('h2', { style: 'font-size:2.2rem;color:var(--amber)' }, M(nm).title), el('p', {}, M(nm).sum)), el('button.btn', { 'data-main': 1, onclick: () => openMission(nm) }, cont === nm ? 'להמשיך מאותה נקודה' : 'לצאת למשימה')),
      el('div.foot', {}, el('button.btn.alt', { 'data-cast': 1, onclick: () => { topBar('הדמויות', el('button.ib', { onclick: () => hub() }, 'למפה')); STEP.cast({ end: 'חזרה למפה' }, {}, () => hub()); } }, 'להכיר את הדמויות'), el('button.btn.alt', { onclick: walkHall }, 'לטייל באולם האקדמיה')), el('div.map', {}, ...G.chapters.map((c, i) => { const o = chOpen(i), n = c.missions.filter(m => S.done[m]).length; return el('button.loc' + (o ? (chDone(c) ? '' : '.now') : '.lock'), { style: `background-image:url(images/${c.img}.webp)`, disabled: !o, onclick: () => chapter(i) }, el('div.in', {}, el('div.ch', {}, `פרק ${i + 1} · ${c.place}`), el('h3', {}, c.title), el('div', {}, o ? `${n} מתוך ${c.missions.length} משימות` : 'ייפתח אחרי השלמת הפרק הקודם'))); })),
      el('h2', { style: 'font-size:2rem' }, 'משימות סודיות'),
      el('div.ml', {}, ...G.secrets.map(s => missionRow(s, M(s).cond(), M(s).hint))));
  },
  room() {
    const box = el('div'); const sel = id => { box.replaceChildren(el('div.pan.list', {}, el('h2', { style: 'font-size:2.2rem;color:var(--amber)' }, TOOL[id].n), el('p', {}, TOOL[id].d), toolPanel(id))); sl.querySelectorAll('.slot').forEach(x => x.classList.toggle('sel', x.dataset.tool === id)); show(box); };
    const sl = el('div.slots', {}, ...Object.keys(TOOL).map(id => { const h = S.tools.includes(id); return el('button.slot' + (h ? '' : '.off'), { 'data-tool': id, disabled: !h, onclick: () => { sfx('tool'); sel(id); } }, img('eq_' + id), h ? TOOL[id].n : 'עוד לא קיבלת'); }));
    return el('div.list', { style: 'gap:1.1rem' }, el('div.room', { style: `background-image:url(images/${roomImg()}.webp)`, role: 'img', 'aria-label': 'חדר הבקרה שלך, רמה ' + roomLevel() }), el('p', {}, S.tools.length ? 'אלה המכשירים שקיבלת. אפשר ללחוץ על כל אחד ולשחק איתו.' : 'זה החדר שלך! בינתיים הוא די ריק. בסוף פרק 1 יחכה לך המכשיר הראשון.'), sl, wardrobe(), trails(), box);
  },
  journal() {
    const dec = decisions();
    return el('div.list', { style: 'gap:1.1rem' }, el('h2', { style: 'font-size:2.8rem' }, 'היומן שלי'), el('p.sub', {}, storeOK ? 'היומן שמור רק בדפדפן הזה, במכשיר הזה. שום דבר ממנו לא נשלח לאף מקום.' : 'הדפדפן חוסם שמירה, ולכן היומן יימחק כשהחלון ייסגר.'),
      el('div.two', {},
        el('div.pan.jr', {}, el('h2', {}, 'מה בחרתי'), dec.length ? dec.map(x => el('article', {}, el('h3', {}, M(x.m).title), el('p', {}, 'בחרתי: ' + x.o.t), x.why && el('p.sub', {}, 'השיקול המרכזי: ' + x.why))) : el('p.sub', {}, 'כאן יופיעו הדלתות שבחרת.')),
        el('div.pan.jr', {}, el('h2', {}, 'מה כתבתי'), S.notes.length ? S.notes.map((n, i) => el('article', {}, el('h3', {}, M(n.m)?.title || ''), el('p.sub', {}, n.q), n.f && el('b', {}, n.f), el('p', {}, el('span', {}, '')), (() => { const p = el('p'); p.textContent = n.t; return p; })(), el('button.ib', { onclick: () => confirmBox('למחוק את הרשומה?', 'הרשומה תימחק מהמכשיר ולא יהיה אפשר לשחזר אותה.', 'למחוק', () => { S.notes.splice(i, 1); save(); hub('journal'); }) }, 'למחוק'))) : el('p.sub', {}, 'כאן יופיע מה שכתבת במשימות.')),
        el('div.pan.jr', {}, el('h2', {}, 'רעיונות שאני רוצה לזכור'), S.favs.length ? S.favs.map(f => el('article', {}, el('h3', {}, STRAT[f].n), el('p', {}, STRAT[f].d))) : el('p.sub', {}, S.tools.includes('kit') ? 'בחדר הבקרה, בתוך ארגז ההרגעה, אפשר לבחור רעיונות שיישמרו כאן.' : 'אחרי שיהיה לך ארגז ההרגעה, אפשר יהיה לבחור בו רעיונות.'), el('h2', {}, 'המכשירים שלי'), el('p', {}, S.tools.map(t => TOOL[t].n).join(' · ') || 'עדיין אין')),
        el('div.pan.jr', {}, el('h2', {}, 'חפצים נסתרים'), S.echoes.length ? S.echoes.map(e => el('article', {}, el('h3', {}, ECHO[e][0]), el('p', {}, ECHO[e][1]))) : el('p.sub', {}, 'בחלק מהמקומות מסתתר עיגול כחול. שווה לגשת אליו!'))),
      el('div.pan.list', {}, el('h2', {}, 'דף חופשי'), (() => { const t = el('textarea', { 'aria-label': 'דף חופשי', placeholder: 'כאן אפשר לכתוב מה שרוצים. לא חייבים.', oninput: e => { S.freeNote = e.target.value.slice(0, 4000); save(); } }); t.value = S.freeNote; return t; })()));
  },
  awards() {
    return el('div.list', { style: 'gap:1.1rem' }, el('h2', { style: 'font-size:2.2rem' }, 'תגים'), el('div.bgrid', {}, ...Object.entries(BADGES).map(([k, b]) => el('div.bdg' + (S.badges[k] ? '' : '.off'), {}, img('bd_' + k), el('h3', {}, b.n), el('p', {}, b.d)))),
      el('h2', { style: 'font-size:2.2rem' }, 'דמויות'), el('div.bgrid', {}, ...Object.entries(CAST).filter(([k]) => S.done.m11 || CAST[k].m).map(([k, c]) => el('div.bdg', {}, faceImg(k, 'n'), el('h3', {}, c.n), el('p', {}, el('b', {}, c.role)), el('p', {}, c.b)))));
  }
};
function trails() {
  const n = gemCount(), r = el('div.tags', {}, ...TRAIL.map(([t, k], i) => el('button.chip' + ((S.trail | 0) === i ? '.on' : ''), { style: 'width:auto', disabled: n < k, onclick: e => { S.trail = i; save(); r.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); } }, n >= k ? t : `${t} · ${k} יהלומים`)));
  return el('div.pan.list', {}, el('b', {}, `שובל קסם · מצאת ${n} יהלומים`), el('p.sub', {}, 'בכל שלב מתחבאים 3 יהלומים. אפשר לשחק שוב בשלב ולחפש את אלה שחסרים.'), r);
}
function wardrobe() {
  const r = el('div.tags', {}, ...SCARF.map(([c, n], i) => { const ok = (S.sparks || 0) >= n; return el('button.chip.scarf' + ((S.scarf || 0) === i ? '.on' : ''), { disabled: !ok, 'aria-label': 'צבע צעיף ' + (i + 1), onclick: e => { S.scarf = i; save(); r.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); } }, el('i', { style: `background:${c};opacity:${ok ? 1 : .3}` }), ok ? 'צעיף' : `${n} ניצוצות`); }));
  return el('div.pan.list', {}, el('b', {}, `ארון הצעיפים · נאספו ${S.sparks || 0} ניצוצות`), r);
}
function missionRow(id, open, hint) {
  const m = M(id), dn = S.done[id];
  return el('div.mi' + (open ? '' : '.lock'), {}, el('img', { src: `images/${m.img}.webp`, alt: '', style: open ? '' : 'filter:brightness(.25) blur(3px)' }), el('div', {}, el('h3', {}, open ? m.title : 'משימה סודית'), el('p', {}, open ? m.sum : hint || 'ייפתח אחרי המשימה הקודמת')), open && el('button.btn' + (dn ? '.alt' : ''), { 'data-open': id, onclick: () => openMission(id) }, dn ? 'לשחק שוב' : S.pos?.[id] ? 'להמשיך' : 'להתחיל'));
}
function walkHall() {
  topBar('אולם האקדמיה', el('button.ib', { onclick: () => hub() }, 'למפה'));
  const doors = G.chapters.map((c, i) => ({ x: 420 + i * 340, t: c.title, tw: 230, fs: 18, lh: 60, dis: !chOpen(i), lbl: 'להיכנס', act: () => { L.over = true; chapter(i); } }));
  playLevel({ kind: 'world', exit: false, bg: 'bg_hall', w: 2500, ech: ['e1', 250, 0], who: [{ id: 'rega', x: 590, h: 190, opt: 1, say: [['h', '...רגע. אם דלת סגורה, צריך קודם לסיים את הפרק שלפניה.']] }, { id: 'noga', x: 1610, h: 300, opt: 1, say: [['h', 'איזה יצור הכי אהבת עד עכשיו? אני הכי אוהבת את הפחד. הוא נראה מאיים, אבל הוא מותק.']] }], doors, sp: [[700, -70, 6], [1700, -70, 6]] }, () => hub());
}
function chapter(i) {
  const c = G.chapters[i]; setBG(c.img); mode('work'); topBar(c.title, el('button.ib', { onclick: () => hub() }, 'חזרה למפה'));
  mount(el('main.hub', { 'data-hub': 'chapter' }, el('p', { style: 'max-width:65ch;font-size:1.15em' }, c.intro), el('div.ml', {}, ...c.missions.map((m, j) => missionRow(m, j === 0 || S.done[c.missions[j - 1]])))));
}
function decisions() {
  const r = []; Object.values(stepIndex()).forEach(s => { const d = S.d[s.m]; if (d && d[s.key]) { const o = optsOf(s).find(o => o.id === d[s.key]); if (o) r.push({ s, m: s.m, o, why: d[s.key + '_why'] }); } }); return r;
}

/* ---------- הפעלת הציוד בחדר הבקרה ---------- */
const THINK = [
  ['המורה לא חייכה אליי הבוקר.', 0, 'נכון, את זה באמת ראו.'], ['המורה כועסת עליי.', 1, 'זה ניחוש. אולי היא סתם עייפה, או חושבת על משהו אחר.'], ['מחר המורה תצעק עליי.', 2, 'זה עוד לא קרה, ואי אפשר לדעת.'],
  ['הוא קרא את ההודעה שלי ולא ענה.', 0, 'נכון, רואים את זה בטלפון.'], ['הוא לא ענה בכוונה.', 1, 'זה ניחוש. אולי נגמרה לו הסוללה, או שקראו לו לאכול.'], ['אף אחד לא יבוא ליום ההולדת שלי.', 2, 'זה עוד לא קרה. וגם, ״אף אחד״ זה המון אנשים.'],
  ['קיבלתי 78 במבחן.', 0, 'נכון, המספר כתוב על הדף.'], ['אני גרוע בחשבון.', 1, 'זה ניחוש. ממבחן אחד אי אפשר לדעת דבר כזה.'], ['הם צחקו בדיוק כשנכנסתי לחדר.', 0, 'נכון, זה קרה. אבל עוד לא יודעים ממה הם צחקו.'], ['הם צחקו עליי.', 1, 'זה ניחוש. אולי מישהו בדיוק סיפר בדיחה.'], ['אם אטעה, כולם יזכרו את זה לתמיד.', 2, 'זה עוד לא קרה. וזוכרים בכלל מה מישהו אחר טעה בשנה שעברה?'], ['היא ישבה היום ליד מישהי אחרת.', 0, 'נכון, זה קרה. וזה גם יכול להיות עצוב.']];
const BODYX = {
  head: 'כשהראש כואב, אולי אנחנו לחוצים. ואולי אנחנו פשוט צמאים או עייפים.', face: 'הפנים מתחממות כשאנחנו מתביישים, כועסים או מתרגשים. וגם כשרצנו או כשחם בחוץ.', throat: 'לפעמים מרגישים כמו כדור בגרון כשרוצים לבכות. ולפעמים פשוט מתחילים להצטנן.',
  shoulders: 'כשנלחצים, הכתפיים עולות למעלה בלי לשים לב. ולפעמים זה סתם תיק כבד.', chest: 'הלב דופק מהר כשמפחדים, כשמתרגשים, כשכועסים, וגם כשעולים במדרגות.', stomach: 'הבטן מתכווצת כשדואגים או כשמשהו לא נראה לנו בסדר. ולפעמים היא פשוט רעבה.', hands: 'הידיים נהיות קרות או רועדות כשמתרגשים. ולפעמים פשוט קר.', legs: 'הרגליים קופצות כשמשעמם או כשמתרגשים. אולי הן רוצות לצאת להפסקה.' };
function toolPanel(id) {
  const box = el('div.list');
  ({
    scanner() { const v = el('div'), g = el('div.emgrid', {}, ...Object.keys(EMO).map(k => el('button.em', { onclick: e => { g.querySelectorAll('.em').forEach(x => x.classList.toggle('on', x === e.currentTarget)); const t = el('p', { style: 'font-size:1.2em' }), s = x => t.textContent = T('״' + (x < 34 ? EMO[k].lo : x < 67 ? EMO[k].mid : EMO[k].hi) + '״'); s(50); v.replaceChildren(el('div.pan.list', {}, el('h3', { style: 'font-size:1.8rem;color:var(--aqua)' }, EMO[k].n), el('p', {}, EMO[k].f), el('input', { type: 'range', min: '5', max: '100', value: '50', 'aria-label': 'עוצמה', oninput: e => s(+e.target.value) }), t, el('p', {}, el('b', {}, 'שאלה שכדאי לשאול את עצמנו: '), EMO[k].ask))); show(v); } }, img('em_' + k), EMO[k].n))); box.append(g, v); },
    radar() { KIDS.forEach(k => { const t = Object.values(G.missions).filter(m => S.done[m.id] && m.trig && m.trig[0] === k); box.append(el('div.pan', { style: 'display:grid;grid-template-columns:84px 1fr;gap:1rem;align-items:center' }, faceImg(k, 'n'), el('div', {}, el('b', {}, 'מה קשה ל' + CAST[k].n + '?'), ...(t.length ? t.map(m => el('p', {}, m.trig[1])) : [el('p.sub', {}, 'נגלה בהמשך!')])))); }); box.append(el('p', {}, 'כל אחד מתרגש או מתעצבן מדברים אחרים, וזה בסדר גמור. מה מעצבן אותך?')); },
    thought() { let i = Math.random() * THINK.length | 0; const q = el('div.say'), o = el('div'), r = el('div.seg', {}, ...['זה באמת קרה', 'זה ניחוש', 'זה עוד לא קרה'].map((l, j) => el('button.chip', { onclick: () => { const c = THINK[i % THINK.length]; o.replaceChildren(fbBox(c[2], j === c[1] ? 'נכון!' : 'לא בדיוק')); } }, l))); const d = () => { q.textContent = T('״' + THINK[i % THINK.length][0] + '״'); o.replaceChildren(); }; d(); box.append(q, r, o, el('button.btn.alt', { onclick: () => { i++; d(); } }, 'עוד משפט')); },
    bodym() { const o = el('div', {}, el('p', {}, 'ללחוץ על חלק בגוף, ולגלות מה הוא מנסה להגיד לנו.')), b = el('div.body', { style: 'background-image:url(images/body.webp);height:min(50vh,460px)' }); Object.entries(BODYPTS).forEach(([k, [x, y, n, c]]) => b.append(el('button.sp' + (c ? '.' + c.replace(' ', '.') : ''), { style: `left:${x}%;top:${y}%`, onclick: e => { b.querySelectorAll('.sp').forEach(z => z.classList.toggle('has', z === e.currentTarget)); o.replaceChildren(fbBox(BODYX[k], n)); } }, n))); box.append(el('div.cols', {}, b, o)); },
    delay() { const o = el('button.orb', { onclick: () => { const i = o.classList.toggle('in'); o.textContent = i ? 'שואפים' : 'נושפים'; } }, 'רגע'); box.append(el('p', {}, 'נושמים ביחד עם הכדור. לוחצים עליו כשמכניסים אוויר, ושוב כשמוציאים אותו לאט.'), o); },
    kit() { Object.entries(STRAT).forEach(([k, s]) => { const f = () => S.favs.includes(k); const b = el('button.ib', { onclick: () => { f() ? S.favs.splice(S.favs.indexOf(k), 1) : S.favs.push(k); save(); b.textContent = T(f() ? 'נשמר ביומן ✓' : 'לזכור את זה'); } }, f() ? 'נשמר ביומן ✓' : 'לזכור את זה'); box.append(el('div.pan.list', {}, el('h3', { style: 'font-size:1.7rem;color:var(--aqua)' }, s.n), el('p', {}, s.d), el('p', {}, el('b', {}, 'מתי זה עוזר? '), s.good), el('p', {}, el('b', {}, 'מתי זה פחות עוזר? '), s.less), b)); }); box.className = 'stgrid'; },
    lens() { const l = Object.values(G.missions).filter(m => S.done[m.id] && m.side); box.append(el('p', {}, 'ומה חשב מישהו אחר? אלה דברים שלא סיפרו לנו במשימות:'), ...l.map(m => el('div.pan', { style: 'display:grid;grid-template-columns:96px 1fr;gap:1rem;align-items:center' }, faceImg(m.side[0], m.side[1]), el('div', {}, el('b', {}, `${m.title} · ${CAST[m.side[0]].n}`), el('p', {}, m.side[2]))))); },
    sim() { const l = decisions().filter(x => x.o.sum); if (!l.length) box.append(el('p', {}, 'אחרי שיהיו לך כמה בחירות, אפשר יהיה לראות כאן מה היה קורה בדלתות האחרות.')); l.forEach(x => { const o = el('div.list'); box.append(el('div.pan.list', {}, el('b', {}, M(x.m).title), el('p', {}, 'מה שבחרת: ' + x.o.t), el('p.sub', {}, x.o.sum), el('button.btn.alt', { onclick: e => { e.currentTarget.remove(); o.append(...optsOf(x.s).filter(y => y.sum && y !== x.o).map(y => fbBox(y.sum, y.t))); } }, 'מה היה קורה בדלתות האחרות?'), o)); }); },
    cast() { const l = decisions().filter(x => x.o.fc); if (!l.length) box.append(el('p', {}, 'אחרי שיהיו לך כמה בחירות, אפשר יהיה לראות כאן מה קורה בעוד חודש.')); l.forEach(x => box.append(el('div.pan.list', {}, el('b', {}, `${M(x.m).title}: ${x.o.t}`), fbBox(x.o.fc[2], 'ומה קורה בעוד חודש?')))); box.append(el('p', {}, 'זה רק ניחוש של המכונה. אנשים תמיד יכולים להפתיע!')); }
  })[id]();
  return box;
}

/* ---------- סיום, סיכום ותעודה ---------- */
function finale() {
  const E = ENDINGS[S.end], dec = decisions(); setBG(E.img); mode('work'); topBar('סיום האקדמיה', el('button.ib', { onclick: () => hub() }, 'לאקדמיה')); Dock(null);
  const nm = el('input.txt', { type: 'text', maxlength: '40', placeholder: 'שם או כינוי. לא חובה, ולא נשמר.', 'aria-label': 'שם לתעודה' });
  mount(el('section.task', { 'data-step': 'finale' }, el('img.cg', { src: `images/${E.img}.webp`, alt: '' }), el('h2', { style: 'font-size:3.4rem;color:var(--amber)' }, E.t), el('div.pan.list', {}, ...(typeof E.p === 'function' ? E.p(S.d.m61) : E.p).map(x => el('p', { style: 'font-size:1.15em' }, x))),
    el('div.two', {}, el('div.pan.list', {}, el('h2', {}, 'מה עשית באקדמיה'), el('p', {}, `סיימת ${Object.keys(S.done).length} משימות, וכתבת ${S.notes.length} פעמים ביומן.`), el('p', {}, `דיברת ${Object.values(S.emo || {}).reduce((a, b) => a + b, 0)} פעמים עם יצורים, אספת ${S.sparks || 0} ניצוצות ובחרת ${S.stats.alt} דלתות.`), el('p.sub', {}, 'זה לא ציון. זה פשוט מה שעשית, וזה המון!')),
      el('div.pan.list', {}, el('h2', {}, 'מה יכול לעזור גם מחוץ למשחק'), ...(S.favs.length ? S.favs : ['pause', 'clarify', 'steps']).slice(0, 5).map(f => el('p', {}, el('b', {}, STRAT[f].n + '. '), STRAT[f].good.replace(/^כש/, 'זה עוזר כש'))), el('p', {}, 'ואם משהו ממש מציק לך או קורה שוב ושוב, כדאי לספר למבוגר שסומכים עליו. זה תמיד רעיון טוב.'))),
    el('div.pan.list', {}, el('h2', {}, 'המכשירים שלך'), el('div.slots', {}, ...S.tools.map(t => el('div.slot', {}, img('eq_' + t), TOOL[t].n)))),
    el('div.pan.jr', {}, el('h2', {}, 'הדלתות שבחרת'), ...dec.map(x => el('article', {}, el('h3', {}, M(x.m).title), el('p', {}, x.o.t)))),
    fbBox('אי אפשר תמיד לבחור מה להרגיש. אבל אפשר להקשיב לרגש, להבין מה הוא רוצה, ואז לבחור מה לעשות.\nזה כמו לרכוב על אופניים: לומדים לאט, לפעמים נופלים, וכל פעם זה נהיה קצת יותר קל.'),
    el('div.pan.list', {}, el('h2', {}, 'תעודת סיום'), nm, el('div.foot', {}, el('button.btn', { 'data-cert': 1, onclick: () => certificate(nm.value.trim()) }, 'להכין תעודה')), el('div', { id: 'cert' }))));
}
async function certificate(name) {
  const c = el('canvas', { width: 1600, height: 1130, style: 'width:100%;height:auto' }), x = c.getContext('2d'), im = new Image();
  im.src = 'images/cert.webp'; await Promise.all([im.decode(), document.fonts.load('700 80px Karantina', 'א'), document.fonts.load('600 30px Assistant', 'א')]);
  x.drawImage(im, 0, 0, 1600, 1130); x.direction = 'rtl'; x.textAlign = 'center';
  const t = (s, y, f, col) => { x.font = f; x.fillStyle = col; x.fillText(T(s), 800, y, 1050); };
  t('האקדמיה לחדר הבקרה של המוח', 318, '700 62px Karantina', '#ffbd66'); t('תעודת סיום', 420, '700 112px Karantina', '#f7ecd6');
  if (name) t(name, 535, '700 88px Karantina', '#86e6de');
  t('{אלוף|אלופת} האקדמיה, {חבר|חברה} של כל היצורים', name ? 610 : 540, '600 36px Assistant', '#f7ecd6');
  t('על שישה פרקים של ריצות, קפיצות ושיחות עם יצורים,', 690, '400 30px Assistant', '#d6e6e4'); t('ועל עזרה לנועם, ליערה, לאדם, למיקה ולאיתי.', 732, '400 30px Assistant', '#d6e6e4');
  t('כל הכבוד!', 800, '600 30px Assistant', '#ffbd66'); t(new Date().toLocaleDateString('he-IL'), 860, '400 26px Assistant', '#d6e6e4');
  const b = $('#cert'); b.replaceChildren(c, el('div.foot', { style: 'margin-top:.8rem' }, el('button.btn', { 'data-dl': 1, onclick: () => c.toBlob(bl => { const u = URL.createObjectURL(bl), a = el('a', { href: u, download: 'brain-control-academy-certificate.png' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }) }, 'להוריד את התעודה'))); show(b);
}

/* ---------- הגדרות ---------- */
function applySet() { document.documentElement.classList.toggle('calm', SET.calm); document.documentElement.classList.toggle('big', SET.big); document.body.classList.toggle('drift', !SET.calm); audioApply(); saveSet(); }
function fullscreen() { const d = document, e = d.documentElement; if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const f = e.requestFullscreen || e.webkitRequestFullscreen; if (!f) return toast('הדפדפן הזה לא תומך במסך מלא. אפשר להוסיף את המשחק למסך הבית.'); const p = f.call(e); p && p.catch && p.catch(() => toast('הדפדפן לא אישר מסך מלא.')); } }
function settings() {
  const sw = (k, l) => { const b = el('button.sw', { role: 'switch', 'aria-checked': String(SET[k]), 'aria-label': l, 'data-set': k, onclick: () => { SET[k] = !SET[k]; b.setAttribute('aria-checked', String(SET[k])); applySet(); } }); return el('div.set', {}, l, b); };
  const d = modal('הגדרות', sw('mute', 'השתקה מלאה'), sw('sfx', 'צלילים'), sw('calm', 'פחות תנועה ואנימציות'), sw('big', 'טקסט גדול'), sw('easy', 'מצב קל יותר'),
    el('div.set', {}, 'מסך מלא', el('button.ib', { onclick: fullscreen }, 'להחליף מצב')),
    S.g && el('div.set', {}, 'צורת הפנייה', el('button.ib', { onclick: e => { S.g = S.g === 'f' ? 'm' : 'f'; save(); e.target.textContent = S.g === 'f' ? 'לשון נקבה' : 'לשון זכר'; } }, S.g === 'f' ? 'לשון נקבה' : 'לשון זכר')),
    S.g && el('div.set', {}, 'מעבר לעמדה אחרת', el('button.ib', { onclick: () => { save(); d.close(); title(); } }, 'למסך הפתיחה')),
    S.g && el('div.set', {}, 'מחיקת ההתקדמות בעמדה הזו', el('button.ib', { 'data-reset': 1, onclick: () => { d.close(); confirmBox('למחוק את כל ההתקדמות?', 'המשימות, היומן, הציוד והתגים בעמדה הזו יימחקו מהמכשיר. אי אפשר לשחזר אותם.', 'למחוק הכול', () => { store.del(slotKey(SET.slot)); S = FRESH(); title(); }); } }, 'איפוס')),
    el('button.btn', { style: 'margin-top:1rem', onclick: () => d.close() }, 'סגירה'));
}

/* ---------- פתיחה ---------- */
function title() {
  Dock(null); setBG('title'); mode(); topBar('', el('button.ib', { onclick: fullscreen }, 'מסך מלא'));
  const go = n => { loadSlot(n); if (S.g && S.fresh) { const at = S.fresh - 1; S.fresh = 0; S.intro = true; S.pos.m11 = at; S.d.m11 = {}; save(); return openMission('m11'); } S.g && S.intro ? hub() : intro(); };
  const P = [1, 2, 3].map(peekSlot), last = P[SET.slot - 1] ? SET.slot : 1, cnt = p => p ? Object.keys(p.done).length : 0;
  const st = [1, 2, 3].map(n => el('button.ib', { 'data-slot': n, onclick: () => go(n) }, P[n - 1] && P[n - 1].g ? `עמדה ${n} · ${cnt(P[n - 1])} משימות` : `עמדה ${n} · ריקה`));
  mount(el('section.title', {}, el('div.fly', { 'aria-hidden': 'true' }, img('em_fear'), ...['op_run1', 'p_bug', 'p_bug', 'em_anger'].map(n => img(n))),
    el('h1', {}, 'האקדמיה ', el('em', {}, 'לחדר הבקרה'), ' של המוח'), el('p', {}, 'בראש של כל ילד גרים יצורים. כשהם נלחצים, מישהו צריך להיכנס פנימה ולעזור. מישהו כמוך!'),
    el('button.btn.play', { 'data-play': 1, onclick: () => go(last) }, P[last - 1] && P[last - 1].g ? 'להמשיך לשחק' : 'יאללה, מתחילים!'),
    el('div.foot', {}, ...st), el('p', { style: 'font-size:1rem' }, `כמה ילדים על אותו מכשיר? כל אחד בעמדה משלו. ההתקדמות נשמרת רק כאן. · גרסה ${VERSION}`),
    el('p.copy', {}, '© 2026 אריאל בן הרוש · כל הזכויות שמורות')));
}
const VERSION = 7;
const intro = () => address();
function address() {
  mode('work'); const pick = g => { S.g = g; S.intro = true; save(); openMission('m11'); };
  mount(el('section.task', { style: 'padding-top:12vh' }, el('header', {}, el('div.face', {}, faceImg('rega', 'n')), el('div', {}, el('h2', {}, 'רגע! שאלה אחת, וישר מתחילים.'), el('p', {}, 'איך לפנות אליך במשחק?'))), el('div.foot', {}, el('button.btn', { 'data-g': 'm', onclick: () => pick('m') }, 'בלשון זכר: ״מוכן?״'), el('button.btn', { 'data-g': 'f', onclick: () => pick('f') }, 'בלשון נקבה: ״מוכנה?״'))));
}
addEventListener('DOMContentLoaded', () => { applySet(); title(); });
