/* היכרות, שיחה, הסבר ותדריך: כל מה שעוצר את המשחק כדי להבין אותו */
'use strict';
const TOUCH = matchMedia('(pointer: coarse)').matches;
/* {E} {S} {Q} הופכים לשם הכפתור שהשחקן באמת רואה */
const KEYS = t => t.replace(/\{([ESQ])\}/g, (_, k) => TOUCH ? { E: 'את הכפתור הכחול', S: '״רגע״', Q: '״עדשה״' }[k] : { E: 'E', S: 'Shift', Q: 'Q' }[k]);
function box(cls, ...kids) { const d = el('dialog', { tabindex: '-1' }, ...kids); d.className = 'st ' + cls; document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal(); d.focus(); return d; }
const seenOnce = (k, id) => { S[k] = S[k] || {}; if (S[k][id]) return true; S[k][id] = 1; save(); return false; };

/* כרטיס היכרות: בפעם הראשונה שדמות מופיעה */
function MEET(who, cb) {
  if (!CAST[who] || seenOnce('met', who)) return cb(); const c = CAST[who]; sfx('up');
  const d = box('meet', el('div.fig', {}, img('fb_' + who, c.n)), el('div.inf', {}, el('small', {}, c.m ? 'צוות האקדמיה' : 'דמות חדשה'), el('h2', {}, c.n), el('b', {}, c.role), el('p', {}, c.b), el('button.btn', { 'data-go': 1, onclick: () => d.close() }, 'נעים להכיר')));
  d.addEventListener('close', cb, { once: true });
}
/* דמות מדברת אל השחקן */
function SAY(who, pic, lines, cb) {
  const run = () => {
    let i = 0; const face = el('div.fig'), tx = el('p.ln'), go = el('button.btn', { 'data-go': 1, onclick: () => ++i < lines.length ? draw() : d.close() });
    const draw = () => { face.replaceChildren(pic ? img(pic) : faceImg(who, lines[i][0])); tx.textContent = T(lines[i][1]); go.textContent = i < lines.length - 1 ? 'המשך' : 'הבנתי'; };
    const d = box('say', face, el('div.inf', {}, !pic && el('h2', {}, CAST[who].n), tx, go)); draw(); d.addEventListener('close', cb, { once: true });
  };
  pic ? run() : MEET(who, run);
}
/* הסבר חד־פעמי על מכשול */
function TIP(id, cb = () => { }, pic) {
  if (seenOnce('tips', id)) return cb(); const [im, h, a, b] = TIPS[id];
  const d = box('tip', el('div.fig', {}, img(pic || im)), el('div.inf', {}, el('small', {}, 'חדש במשחק'), el('h2', {}, h), el('p', {}, a), el('div.how', {}, el('b', {}, 'מה עושים?'), el('p', {}, KEYS(b))), el('button.btn', { 'data-go': 1, onclick: () => d.close() }, 'הבנתי, ממשיכים')));
  d.addEventListener('close', cb, { once: true });
}
/* שיחה עם יצור: מה הוא אומר, מה עונים, ומה הוא מגלה */
function TALK(e, whose, cb) {
  const [, open, good, reveal, b1, r1, b2, r2] = e.talk; let ok = false, big = 1;
  const pic = img('em_' + e.id), ln = el('p.ln', { 'aria-live': 'polite' }, '״' + open + '\u2060״'), ops = el('div.ops'), hint = el('small');
  hint.textContent = 'מה כדאי לענות? לבחור תשובה שתעזור ליצור להרגיש שמבינים אותו:';
  let list = shuffle([[good], [b1, r1], [b2, r2]]).map(a => a[0]); if (has('scanner')) list = list.filter(o => o[0] !== b2);
  const d = box('talk', el('div.fig', {}, pic), el('div.inf', {}, el('h2', {}, CAST[whose] ? `ה${EMO[e.id].n} של ${CAST[whose].n}` : whose), ln, hint, ops));
  list.forEach(([t, bad], i) => ops.append(el('button.chip', { 'data-opt': bad ? 'bad' : 'good', onclick: ev => {
    if (bad) { big += .16; pic.style.transform = `scale(${big})`; d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); e.size = Math.min(1.6, e.size + .2); sfx('bump'); ln.textContent = '״' + bad + '\u2060״'; hint.textContent = 'אופס, זה לא עזר, והיצור רק גדל. מה עוד אפשר לענות?'; ev.currentTarget.disabled = true; d.focus(); return; }
    ok = true; sfx('tame'); d.classList.remove('shake'); d.classList.add('calm'); pic.style.transform = ''; ln.textContent = '״' + reveal + '\u2060״'; hint.textContent = '';
    const go = el('button.btn', { 'data-go': 1, onclick: () => d.close() }, 'להמשיך'); const pw = POWER[POWOF[e.id]]; ops.replaceChildren(!e.boss && !e.talk[8] && el('p', {}, GIFT[e.id]) || '', el('div.gift', {}, `כוח חדש: ${pw.n}! ${pw.d()}`), go);
  } }, el('i', {}, String(i + 1)), t)));
  d.addEventListener('keydown', ev => { const b = ops.querySelectorAll('.chip')[+ev.key - 1]; if (b && !b.disabled) b.click(); });
  d.addEventListener('close', () => ok && cb(), { once: true });
}
/* לפני כל כניסה: לראש של מי נכנסים, מה קרה, ומי מחכה בפנים */
function BRIEF(st, go) {
  const [who, what] = st.brief, ids = [...new Set(st.seg.filter(s => s[0] === 'emo' || s[0] === 'boss').map(s => s[1]))], n = CAST[who].n;
  const show = () => {
    setBG(st.bg); mode('work');
    mount(el('section.brief', { 'data-step': 'brief' }, el('div.fig', {}, img('fb_' + who, n)), el('div.pan', {}, el('h2', {}, 'נכנסים לראש של ' + n), el('p.ln', {}, what),
      ids.length > 0 && el('b', {}, 'מי מחכה בפנים?'), ids.length > 0 && el('div.crew', {}, ...ids.map(id => el('figure', {}, img('em_' + id), el('figcaption', {}, 'ה' + EMO[id].n)))),
      el('b', {}, 'המשימה שלך'), el('ol', {}, ids.length > 0 && el('li', {}, ids.length > 1 ? 'לדבר עם כל יצור שחוסם את הדרך' : 'לדבר עם היצור שחוסם את הדרך'), el('li', {}, 'לעבור את כל המכשולים, ולחפש 3 יהלומים'), el('li', {}, st.key ? 'להגיע לדלתות שבסוף, ולבחור מה לעשות' : 'להגיע לסוף הדרך')),
      el('button.btn.next', { onclick: go }, 'להיכנס'))));
  };
  MEET(who, show);
}
