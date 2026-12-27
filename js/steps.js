/* סוגי האינטראקציה במשחק. כל שלב מקבל (step, d, next): d = ההחלטות של המשימה הנוכחית. */
'use strict';
const STEP = {};
const val = (x, d) => typeof x === 'function' ? x(d) : x;
const faceImg = (who, ex) => img(`ch_${who}_${ex || 'n'}`, CAST[who].n);
const stage = () => $('#stage');
function mount(node) { const s = stage(); s.replaceChildren(node); s.scrollTop = 0; }

function shell(st, d, title) {
  mode('work'); setBG(st.bg);
  const root = el('section.task', { 'data-step': st.t });
  const who = st.by || 'noga';
  root.append(el('header', {}, el('div.face', {}, faceImg(who, st.ex || 'n')), el('div', {}, el('h2', {}, val(st.h, d) || title), el('p', {}, val(st.q, d)))));
  mount(root); return root;
}
function fbBox(text, title) { return el('div.fb', { role: 'status' }, title && el('div.w', {}, title), ...String(text).split('\n').map(p => el('p', {}, p))); }
function footer(label, fn, hint) {
  const b = el('button.btn.next', { disabled: true, onclick: fn }, label || 'להמשיך');
  const h = el('span.hint', {}, hint || ''); const f = el('div.foot', {}, b, h);
  f.on = (v = true, t = '') => { b.disabled = !v; h.textContent = T(t); }; f.btn = b; return f;
}
const show = n => n.scrollIntoView({ block: 'nearest', behavior: SET.calm ? 'auto' : 'smooth' });

/* ---------- סצנה ודיאלוג ---------- */
STEP.talk = (st, d, next) => {
  const lines = val(st.lines, d).filter(Boolean); let i = -1, typing = null, full = '', done = false;
  let here = st.cg || st.bg || bgNow; const place = n => { here = n; setBG(n); mode(n.startsWith('cg_') ? 'clear' : undefined); }; place(here);
  const act = el('div.act'), nm = el('div.nm'), tx = el('div.tx', { 'aria-live': 'polite' }), go = el('button.btn.next', {}, 'המשך');
  const mug = el('div.mug'), dlg = el('div.dlg', {}, nm, mug, tx, go), root = el('section.vn', { 'data-step': 'talk' }, act, dlg);
  if (st.echo && !S.echoes.includes(st.echo[0])) {
    const [id, x, y] = st.echo;
    const e = el('button.echo', { style: `left:${x}%;top:${y}%`, 'aria-label': 'אות לא מזוהה', onclick: ev => { ev.stopPropagation(); e.remove(); findEcho(id); } });
    root.append(e);
  }
  const finish = () => { clearInterval(typing); typing = null; tx.textContent = full; };
  const step = () => {
    if (done) return; if (typing) return finish();
    if (++i >= lines.length) { done = true; return next(); }
    const [who, ex, text, o = {}] = lines[i]; if (CAST[who] && !st.nomeet && !(S.met || {})[who]) { i--; root.classList.add('wait'); MEET(who, () => { root.classList.remove('wait'); step(); }); return; }
    if (o.cg || o.bg) place(o.cg || o.bg); if (o.s) sfx(o.s);
    const c = CAST[who]; dlg.className = 'dlg' + (!c ? '.nar' : c.m ? '' : '.kid').replace('.', ' ') + (o.th ? ' th' : '');
    nm.hidden = !c; if (c) nm.textContent = c.n + (o.th ? ' (במחשבה)' : '');
    const cg = here.startsWith('cg_'); mug.hidden = !(c && cg); if (c && cg) mug.replaceChildren(faceImg(who, ex));
    if (!c || cg) act.replaceChildren(); else if (act.dataset.k !== who + ex || !act.firstChild) {
      act.className = 'act ' + (c.m ? 'r' : 'l'); act.replaceChildren(faceImg(who, ex)); act.dataset.k = who + ex; setTimeout(() => act.classList.add('idle'), 500);
    }
    full = T(text); tx.textContent = '';
    if (SET.calm) { tx.textContent = full; return; }
    let n = 0; typing = setInterval(() => { n += 2; tx.textContent = full.slice(0, n); if (n >= full.length) finish(); }, 24);
  };
  root.addEventListener('click', step); mount(root); step(); go.focus({ preventScroll: true });
};

/* ---------- הפעלת ציוד ---------- */
STEP.use = (st, d, next) => {
  const root = shell(st, d, 'להפעיל ציוד'); const fb = el('div');
  root.append(fb); Dock(st.tool, id => {
    if (id === st.tool) { sfx('tool'); next(); }
    else fb.replaceChildren(fbBox(TOOL[id].n + ': ' + TOOL[id].d + ' השאלה שלפנינו אחרת. איזה מכשיר עונה עליה?'));
  });
};

/* ---------- סורק רגשות ועוצמות ---------- */
STEP.scan = (st, d, next) => {
  const root = shell(st, d, 'סריקת רגשות'); const pick = {}, min = st.min || 2;
  const box = el('div.scanbox', { 'data-drop': 'x', 'aria-label': 'אזור הסריקה' }, st.img ? img(st.img) : faceImg(st.who, st.wex || 'n'));
  const grid = el('div.emgrid'), lv = el('div'), out = el('div.list');
  const f = footer('להריץ סריקה', run, `לגרור אל הסורק לפחות ${min} רגשות, או לבחור רגש ואז ללחוץ על הדמות`);
  let tried = false;
  st.opts.forEach(id => grid.append(el('button.em.drag', { 'data-id': id }, img('em_' + id), EMO[id].n)));
  const paint = () => {
    grid.querySelectorAll('.em').forEach(b => { b.classList.toggle('sel', b.dataset.id in pick); b.style.opacity = b.dataset.id in pick ? .35 : 1; });
    lv.replaceChildren(...Object.keys(pick).map(id => {
      const t = el('div', { style: 'grid-column:2' }), say = () => { const v = pick[id]; t.textContent = '״' + (v < 34 ? EMO[id].lo : v < 67 ? EMO[id].mid : EMO[id].hi) + '״'; };
      const r = el('input', { type: 'range', min: '5', max: '100', value: String(pick[id]), 'aria-label': 'עוצמת ' + EMO[id].n, oninput: e => { pick[id] = +e.target.value; say(); } });
      say();
      return el('div.lvl', {}, img('em_' + id), el('div.cap', {}, EMO[id].n, el('button.ib', { style: 'height:44px', onclick: () => { delete pick[id]; paint(); } }, 'להסיר')), r, t);
    }));
    const n = Object.keys(pick).length; f.on(n >= min, n >= min ? 'אפשר לכוון את העוצמות לפני הסריקה' : `נבחרו ${n} מתוך ${min} לפחות`);
  };
  function run() {
    f.on(false); box.classList.add('go'); sfx('scan');
    setTimeout(() => {
      box.classList.remove('go'); const ids = Object.keys(pick), hit = ids.filter(i => st.core.includes(i));
      if (!hit.length && !tried) { tried = true; out.replaceChildren(fbBox(st.clue, 'הסורק קולט עוד משהו')); f.on(true, 'אפשר לשנות, ואפשר גם להשאיר'); show(out); return; }
      const miss = st.core.find(i => !ids.includes(i));
      out.replaceChildren(...ids.map(i => fbBox(st.fb[i] || `ייתכן. ${EMO[i].n} ${EMO[i].f} מה בסצנה גורם לך לחשוב שהרגש הזה נמצא כאן?`, EMO[i].n)),
        miss && fbBox(`זיהית ${ids.length} רגשות. האם ייתכן שיש כאן גם ${EMO[miss].n}? ${st.fb[miss] || ''}`, 'אפשרות נוספת'));
      if (st.end) out.append(fbBox(st.end));
      grid.querySelectorAll('button').forEach(b => b.disabled = true); lv.querySelectorAll('button,input').forEach(b => b.disabled = true);
      f.btn.replaceWith(f.btn = el('button.btn.next', { onclick: () => next({ emo: pick }) }, 'להמשיך')); f.on = () => { }; f.lastChild.textContent = ''; show(out);
    }, SET.calm ? 200 : 1700);
  }
  root.append(el('div.cols', {}, box, el('div.pan.list', {}, grid, lv)), out, f); paint();
  dnd(root, c => { pick[c.dataset.id] = pick[c.dataset.id] || 50; paint(); });
};

/* ---------- מיון, התאמה וציר זמן ---------- */
STEP.sort = (st, d, next) => {
  const root = shell(st, d, 'מיון נתונים'); const cards = st.cards, at = {}; let round = 0;
  const pool = el('div.list.pan.pool', { 'data-drop': 'pool' }), bins = el('div.bins'), out = el('div.list');
  const f = footer(st.t === 'order' ? 'לבדוק את הרצף' : st.t === 'match' ? 'לבדוק את ההתאמות' : 'לבדוק את המיון', check, 'לגרור כל כרטיס אל המקום שלו, או ללחוץ על כרטיס ואז על המקום');
  const cel = {}; shuffle(cards).forEach(([c, i]) => { cel[i] = el('button.chip.drag', { 'data-i': i }, c[0]); pool.append(cel[i]); });
  const bel = {}; st.bins.forEach(([id, l, sub]) => { bel[id] = el('div.bin', { 'data-drop': id, role: 'button', tabindex: '0', onkeydown: e => { if (e.key === 'Enter') e.target.click(); } }, el('h3', {}, l), sub && el('span.sub', {}, sub)); bins.append(bel[id]); });
  const upd = () => { const left = cards.length - Object.keys(at).length; f.on(!left, left ? `נותרו ${left} כרטיסים` : 'כל הכרטיסים במקום'); };
  dnd(root, (c, t) => {
    const i = c.dataset.i, b = t.dataset.drop; if (b === 'pool') { delete at[i]; pool.append(c); return upd(); }
    if (st.one) { const o = Object.keys(at).find(k => at[k] === b && k !== i); if (o) { delete at[o]; pool.append(cel[o]); } }
    at[i] = b; bel[b].append(c); c.classList.remove('q'); upd();
  });
  function check() {
    round++; const bad = cards.map((c, i) => i).filter(i => !cards[i][1].split('/').includes(at[i]));
    if (bad.length && round === 1) {
      out.replaceChildren(fbBox(`${cards.length - bad.length} מתוך ${cards.length} כרטיסים יושבים היטב. ליד האחרים מופיעה שאלה. שווה לקרוא אותה לפני שמזיזים.`, 'בדיקה ראשונה'));
      bad.forEach(i => { cel[i].classList.add('q'); if (!cel[i].querySelector('small')) cel[i].append(el('small', {}, cards[i][2])); });
      f.on(true, 'אחרי הבדיקה הבאה נראה יחד את ההסבר'); sfx('think'); return;
    }
    cards.forEach((c, i) => { const ok = !bad.includes(i); cel[i].classList.remove('q'); cel[i].classList.add('ok'); cel[i].disabled = true; const s = cel[i].querySelector('small') || cel[i].appendChild(el('small')); s.textContent = T(c[3] || c[2]); if (!ok) bel[c[1].split('/')[0]].append(cel[i]); });
    out.replaceChildren(fbBox((bad.length ? 'העברתי כמה כרטיסים והוספתי הסבר לכל אחד. אפשר לא להסכים, וזה בסדר גמור.\n' : '') + (val(st.end, d) || ''), 'מה עולה מהמיון'));
    if (round > 1) S.stats.revise++; sfx('ok');
    f.btn.replaceWith(f.btn = el('button.btn.next', { onclick: () => next() }, 'להמשיך')); f.lastChild.textContent = ''; pool.hidden = true; show(out);
  }
  root.append(pool, bins, out, f); upd();
};
STEP.match = (st, d, next) => STEP.sort({ ...st, one: true, bins: st.pairs.map((p, i) => ['b' + i, p[0]]), cards: st.pairs.map((p, i) => [p[1], 'b' + i, p[2], p[3]]) }, d, next);

/* ---------- סידור רצף ---------- */
STEP.order = (st, d, next) => STEP.sort({ ...st, one: true, h: st.h || 'שחזור הרצף', bins: st.items.map((x, i) => ['b' + i, `${i + 1}. ${x[2] || ''}`]), cards: st.items.map((x, i) => [x[0], 'b' + i, x[1]]) }, d, next);

/* ---------- מפת גוף ---------- */
STEP.body = (st, d, next) => {
  const root = shell(st, d, 'ניטור גופני'), at = {}, out = el('div.list'); const need = st.need || 3;
  const b = el('div.body', { style: 'background-image:url(images/body.webp)' }), pts = {};
  Object.entries(BODYPTS).forEach(([k, [x, y, n, c]]) => { pts[k] = el('button.sp' + (c ? '.' + c.replace(' ', '.') : ''), { style: `left:${x}%;top:${y}%`, 'data-drop': k, 'aria-label': 'חיישן: ' + n }, n); b.append(pts[k]); });
  const pool = el('div.list'); st.sens.forEach((s, i) => pool.append(el('button.chip.drag', { 'data-i': i }, s[0])));
  const f = footer('לקרוא את האותות', read, `למקם לפחות ${need} תחושות על הגוף`);
  dnd(root, (c, t) => {
    const s = st.sens[c.dataset.i], k = t.dataset.drop; if (!pts[k]) return;
    if (!s[1].split('/').includes(k)) { out.replaceChildren(fbBox(`״${s[0]}״ באזור ${BODYPTS[k][2]}? יש גופים שזה קורה בהם. אצל ${CAST[st.who].n} יש רמז אחר: ${s[3]}`)); show(out); return; }
    at[c.dataset.i] = k; c.classList.add('ok'); c.disabled = true; c.append(el('small', {}, s[2])); pts[k].classList.add('has');
    const n = Object.keys(at).length; f.on(n >= need, `${n} אותות נקלטו`);
  });
  function read() {
    out.replaceChildren(fbBox(st.end, 'מה המערכת קולטת')); sfx('scan');
    f.btn.replaceWith(f.btn = el('button.btn.next', { onclick: () => next({ body: at }) }, 'להמשיך')); f.lastChild.textContent = ''; show(out);
  }
  root.append(el('div.cols', {}, b, el('div.pan', {}, pool)), out, f);
};

/* ---------- השוואת אסטרטגיות בסימולציה ---------- */
STEP.strat = (st, d, next) => {
  const root = shell(st, d, 'ארגז הכלים'), g = st.g || ['עוצמת ההצפה', 'התקדמות בבעיה', 'הקשר עם אחרים'], s0 = st.s0 || [80, 20, 40], need = st.test || 2;
  const seen = new Set(); let cur = null;
  const gs = g.map((n, i) => { const bar = el('i'); bar.style.width = s0[i] + '%'; const e = el(i ? 'div.gauge' : 'div.gauge.hot', {}, el('span', {}, n), el('div.bar', {}, bar)); e.set = v => bar.style.width = v + '%'; return e; });
  const out = el('div'), list = el('div.stgrid');
  const f = footer('לבחור בכלי הזה', () => { S.stats.alt++; next({ [st.key || 'strat']: cur }); }, `לנסות לפחות ${need} כלים בסימולציה לפני שבוחרים`);
  Object.entries(st.opts).forEach(([id, o]) => {
    const c = el('button.chip', { 'data-opt': id, onclick: () => {
      cur = id; seen.add(id); c.classList.add('seen'); list.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c));
      gs.forEach((e, i) => e.set(o.a[i])); sfx('drop');
      out.replaceChildren(fbBox(o.tx, 'סימולציה: ' + STRAT[id].n)); f.on(seen.size >= need, seen.size >= need ? 'הבחירה הנוכחית: ' + STRAT[id].n : `נוסו ${seen.size} מתוך ${need}`);
    } }, el('b', {}, STRAT[id].n), el('small', {}, STRAT[id].d)); list.append(c);
  });
  root.append(el('div.pan.list', {}, ...gs), list, out, f);
};

/* ---------- בניית נימוק ---------- */
STEP.reason = (st, d, next) => {
  const root = shell(st, d, 'בניית נימוק'), parts = val(st.parts, d), sel = {}; let checked = false;
  const say = el('div.say'), out = el('div.list'), wrap = el('div.list');
  const paint = () => { say.textContent = T(parts.map((p, i) => p[0] + ' ' + (sel[i] != null ? p[1][sel[i]][0] : '______')).join(' ').replace(/ \. /g, '. ')); f.on(Object.keys(sel).length === parts.length, ''); };
  const f = footer('לבחון את הנימוק', () => {
    if (checked) return next({ [st.key || 'reason']: parts.map((p, i) => p[1][sel[i]][0]) });
    checked = true; out.replaceChildren(...parts.map((p, i) => fbBox(p[1][sel[i]][1], p[1][sel[i]][0])), fbBox('אפשר לשנות חלק מהנימוק ולבחון שוב, או להמשיך איתו כמו שהוא.')); f.btn.textContent = 'זה הנימוק שלי'; sfx('think'); show(out);
  }, 'לבחור חלק אחד מכל שורה');
  parts.forEach((p, i) => { const r = el('div.tags'); p[1].forEach((o, j) => r.append(el('button.chip', { 'data-p': i, onclick: e => { if (checked && sel[i] !== j) { S.stats.revise++; } sel[i] = j; checked = false; f.btn.textContent = T('לבחון את הנימוק'); r.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); paint(); } }, o[0]))); wrap.append(el('div.pan', {}, el('p', { style: 'color:var(--aqua);font-weight:700;margin-bottom:.5rem' }, p[0].replace(/^\. /, '')), r)); });
  root.append(el('div.pan', {}, say), wrap, out, f); paint(); f.on(false, 'לבחור חלק אחד מכל שורה');
};

/* ---------- החלטה מסתעפת ---------- */
STEP.choice = (st, d, next) => {
  const root = shell(st, d, 'רגע של החלטה'), opts = val(st.opts, d).filter(o => !o.if || o.if(d)); let cur = null, why = null; const out = el('div.list');
  const f = footer('זו ההחלטה', () => {
    const o = opts[cur]; if (d[st.key] && d[st.key] !== o.id) { S.stats.revise++; }
    d[st.key] = o.id; if (st.why) d[st.key + '_why'] = st.why[why][0]; save();
    const go = val(o.go, d); if (go) Dock(null), STEP.talk({ t: 'talk', bg: st.bg, cg: o.cg, lines: go }, d, () => next()); else next();
  }, 'לבחור דרך פעולה');
  const list = el('div.list'); opts.forEach((o, i) => list.append(el('button.chip', { 'data-opt': o.id, onclick: e => { cur = i; list.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); if (!st.why) f.on(); else if (!out.firstChild) ask(); else f.on(why != null, why != null ? '' : 'מה הכי הכריע?'); } }, o.t)));
  function ask() { const r = el('div.tags'); st.why.forEach((w, i) => r.append(el('button.chip', { onclick: e => { why = i; r.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); n.replaceChildren(fbBox(w[1])); f.on(); show(n); } }, w[0]))); const n = el('div'); out.append(el('div.pan.list', {}, el('b', {}, st.whyq || 'מה הכי הכריע בהחלטה?'), r, n)); f.on(false, 'לבחור גם את השיקול המרכזי'); show(out); }
  root.append(list, out, f);
};

/* ---------- השוואת חלופות ---------- */
STEP.compare = (st, d, next) => {
  const root = shell(st, d, 'השוואת תוצאות'); const src = findStep(st.key), opts = src.opts.filter(o => o.sum), mine = opts.find(o => o.id === d[st.key]) || opts[0]; let other = null; const mk = {};
  const out = el('div.list'), pick = el('div.list', {}, ...opts.filter(o => o !== mine).map(o => el('button.chip', { onclick: e => { other = o; pick.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); build(); } }, o.t)));
  const f = footer('להמשיך', () => { S.stats.alt++; next({ ['alt_' + st.key]: other.id }); }, 'לבחור דרך אחרת להשוואה');
  const rows = st.rows || ['מה עוזר יותר לרגש ברגע עצמו?', 'מה עוזר יותר לקשר?', 'מה מקדם יותר את הבעיה עצמה?'];
  function build() {
    for (const k in mk) delete mk[k];
    const tb = el('div.list', {}, ...rows.map((r, i) => { const s = el('div.seg'); ['הדרך שנבחרה', 'הדרך האחרת', 'תלוי / שתיהן'].forEach((l, j) => s.append(el('button.chip', { onclick: e => { mk[i] = j; s.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); fin(); } }, l))); return el('div', { style: 'border-top:1px solid #1d4650;padding:.6rem 0;display:grid;gap:.4rem' }, el('b', {}, r), s); }));
    out.replaceChildren(el('div.two', {}, el('div.pan', {}, el('h3', { style: 'color:var(--amber);font-size:1.6rem' }, 'הדרך שנבחרה'), el('b', {}, mine.t), el('p', {}, mine.sum)), el('div.pan', {}, el('h3', { style: 'color:var(--aqua);font-size:1.6rem' }, 'הדרך האחרת'), el('b', {}, other.t), el('p', {}, other.sum))), el('div.pan', {}, tb), end); end.replaceChildren(); f.on(false, 'לסמן כל שורה'); show(out);
  }
  const end = el('div');
  function fin() { if (Object.keys(mk).length < rows.length) return; const v = Object.values(mk), a = v.filter(x => x === 0).length, b = v.filter(x => x === 1).length; end.replaceChildren(fbBox((a && b ? 'לפי הסימון שלך, כל דרך חזקה במקום אחר. זה בדיוק הקושי בהחלטות כאלה: מוותרים על משהו.' : a > b ? 'לפי הסימון שלך, הדרך שנבחרה עדיפה כמעט בכול. מה המחיר שלה, שלא מופיע בטבלה?' : b > a ? 'לפי הסימון שלך, דווקא הדרך האחרת חזקה יותר. מידע כזה שווה לזכור לפעם הבאה.' : 'הרבה ״תלוי״. במצבים בין אנשים זו לפעמים התשובה המדויקת ביותר.') + (st.note ? '\n' + st.note : ''))); f.on(); show(end); }
  root.append(el('div.pan.list', {}, el('b', {}, 'איזו דרך אחרת מעניין לבדוק?'), pick), out, f);
};

/* ---------- התבוננות כתובה ---------- */
const okText = s => new Set((s.match(/[֐-׿A-Za-z]{2,}/g) || [])).size >= 3;
STEP.reflect = (st, d, next) => {
  const root = shell(st, d, 'כותבים ביומן');
  const ta = el('textarea', { placeholder: T('אפשר לכתוב משפט אחד, וזה מספיק'), 'aria-label': 'רשומה ביומן', oninput: chk });
  const f = footer('לשמור ביומן', () => { S.stats.reflect++; S.notes.push({ m: S.cur ? S.cur.m : '', q: T(val(st.q, d)), f: '', t: ta.value.trim().slice(0, 1500) }); save(); if (S.stats.reflect >= 5) badge('pen'); next(); });
  function chk() { const ok = okText(ta.value); f.on(ok, ok ? '' : 'לפחות שלוש מילים'); }
  root.append(ta, el('p.sub', {}, 'זה נשמר רק במכשיר הזה. אף אחד לא בודק ולא נותן ציון.'), f); chk();
};

/* ---------- סתירות ---------- */
STEP.contra = (st, d, next) => {
  const root = shell(st, d, 'איתור סתירה'), sel = new Set(); let tries = 0; const out = el('div'), list = el('div.list');
  const f = footer('להצליב', () => {
    tries++; const ok = st.pair.every(i => sel.has(i));
    if (!ok && tries < 2) { out.replaceChildren(fbBox(st.hint, 'עוד לא מתנגש')); sfx('think'); f.on(false, 'לבחור שוב שני משפטים'); sel.clear(); paint(); show(out); return; }
    st.pair.forEach(i => list.children[i].classList.add('ok')); list.querySelectorAll('.chip').forEach((c, i) => { c.disabled = true; c.classList.toggle('on', st.pair.includes(i)); });
    out.replaceChildren(fbBox(st.end, ok ? 'שני המשפטים לא מסתדרים זה עם זה' : 'הנה ההתנגשות')); f.btn.replaceWith(f.btn = el('button.btn.next', { onclick: () => next() }, 'להמשיך')); f.lastChild.textContent = ''; sfx('ok'); show(out);
  }, 'לבחור שני משפטים');
  const paint = () => list.querySelectorAll('.chip').forEach((c, i) => c.classList.toggle('on', sel.has(i)));
  st.lines.forEach((l, i) => list.append(el('button.chip', { onclick: () => { sel.has(i) ? sel.delete(i) : sel.size < 2 && sel.add(i); paint(); f.on(sel.size === 2, sel.size === 2 ? '' : 'לבחור שני משפטים'); } }, l)));
  root.append(list, out, f);
};

/* ---------- לוח ערוצים: השתקה מול הקשבה ---------- */
STEP.mixer = (st, d, next) => {
  const root = shell(st, d, 'לוח הערוצים'), v = {}, leak = {}; let muted = false, fine = false;
  const bar = el('i'), pr = el('div.gauge.hot', {}, el('b', {}, 'לחץ במערכת'), el('div.bar', { style: 'height:22px' }, bar)), msg = el('div'), wrap = el('div.mixer');
  const f = footer('לייצב ולהמשיך', () => next({ mix: { ...v } }));
  const calc = () => { let p = 0; st.ch.forEach(([id, , lo, hi]) => { const x = v[id]; if (x <= 6) { p += 30; muted = true; } else if (x < lo) p += (lo - x) * .55; else if (x > hi) p += (x - hi) * .75; }); return Math.min(100, p + 6); };
  const upd = () => {
    const p = calc(), z = st.ch.filter(c => v[c[0]] <= 6); bar.style.width = p + '%';
    st.ch.forEach(([id]) => { leak[id].textContent = T(v[id] <= 6 ? '(מושתק)' : '״' + (v[id] < 34 ? EMO[id].lo : v[id] < 67 ? EMO[id].mid : EMO[id].hi) + '״'); });
    fine = p < 24 && (muted || !st.mute);
    if (z.length) msg.replaceChildren(fbBox(`הערוץ של ${EMO[z[0][0]].n} שותק, אבל הלחץ עלה. ${st.leak}`, 'מעניין')); else if (fine) msg.replaceChildren(fbBox(st.end, 'המערכת יציבה')); else msg.replaceChildren(fbBox(p < 24 ? 'יציב. לפני שממשיכים: מה יקרה אם נשתיק ערוץ אחד לגמרי? שווה לבדוק.' : 'כל ערוץ זקוק לעוצמה שבה שומעים אותו והוא לא צועק. הטקסט מתחת לכל ערוץ נותן רמז.'));
    f.on(fine, fine ? '' : 'לכוון את הערוצים');
  };
  st.ch.forEach(([id, s]) => { v[id] = s; leak[id] = el('p', { style: 'min-height:3.2em' }); wrap.append(el('div.em', {}, img('em_' + id), EMO[id].n, el('input', { type: 'range', min: '0', max: '100', value: String(s), 'aria-label': EMO[id].n, 'data-ch': id, oninput: e => { v[id] = +e.target.value; upd(); } }), leak[id])); });
  root.append(el('div.pan.list', {}, pr, wrap), msg, f); upd();
};

/* ---------- השהיית תגובה ---------- */
STEP.delay = (st, d, next) => {
  const root = shell(st, d, 'מנגנון ההשהיה'), T0 = st.sec || 5; let p = 0, on = false, down = 0, last = 0, end = false;
  const fill = el('i'), lab = el('span', {}, 'להחזיק את הידית'), lev = el('button.lever', { 'data-lever': 1 }, fill, lab), imp = el('div.pan', { style: 'transition:opacity .5s' }, el('b', { style: 'color:var(--coral)' }, 'הדחף הראשון: '), st.imp), alts = el('div.list'), out = el('div');
  const f = footer('להמשיך', () => next(), 'ללחוץ ולהחזיק. לחיצה קצרה נועלת את הידית.');
  const loop = t => {
    if (!lev.isConnected || end) return; if (on) p = Math.min(1, p + Math.min(.1, (t - last) / 1000) / T0); last = t; fill.style.width = p * 100 + '%'; imp.style.opacity = 1 - p * .55;
    while (alts.children.length < Math.floor(p * st.alts.length + .001)) { alts.append(el('div.fb', {}, st.alts[alts.children.length])); sfx('drop'); }
    if (p >= 1) { end = true; lab.textContent = 'נפתח רווח'; out.append(fbBox(st.end)); f.on(true, ''); sfx('ok'); show(out); return; } requestAnimationFrame(loop);
  };
  const set = x => { on = x; if (!end) lab.textContent = x ? 'מחזיקים...' : 'להחזיק את הידית'; };
  lev.addEventListener('pointerdown', () => { if (on) { set(false); down = 0; } else { set(true); down = Date.now(); } });
  addEventListener('pointerup', function u() { if (!lev.isConnected) return removeEventListener('pointerup', u); if (on && down && Date.now() - down > 350) set(false); });
  lev.addEventListener('contextmenu', e => e.preventDefault()); lev.addEventListener('keydown', e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); set(!on); } });
  root.append(imp, lev, alts, out, f); requestAnimationFrame(t => { last = t; loop(t); });
};

/* ---------- נשימה או קרקוע, בקצב אישי ---------- */
STEP.breath = (st, d, next) => {
  const root = shell(st, d, 'שתי דרכים להאט'), box = el('div.pan.list'), f = footer('להמשיך', () => next({ calm: how }), 'לבחור דרך ולנסות'); let how = '';
  const orb = () => { how = 'נשימה'; let n = 0; const o = el('button.orb', { onclick: () => { const i = o.classList.toggle('in'); o.textContent = i ? 'שואפים בנחת' : 'נושפים לאט'; if (!i) n++; if (n >= 3) f.on(true, ''); } }, 'ללחוץ כדי להתחיל'); box.replaceChildren(el('p', {}, 'ללחוץ בקצב שלך. אין קצב נכון, ואם לא נוח אפשר לעבור לדרך השנייה.'), o); };
  const gnd = () => { how = 'קרקוע'; const q = ['משהו שאני רואה', 'משהו שאני {שומע|שומעת}', 'משהו שאני {מרגיש|מרגישה} מתחת לידיים']; const c = new Set(); box.replaceChildren(el('p', {}, 'לשים לב לכל אחד מאלה, ואז ללחוץ עליו. לא צריך לכתוב.'), ...q.map((x, i) => el('button.chip', { onclick: e => { c.add(i); e.currentTarget.classList.add('ok'); if (c.size === 3) f.on(true, ''); } }, x))); };
  root.append(el('div.two', {}, el('button.chip', { 'data-opt': 'a', onclick: orb }, el('b', {}, 'נשימה איטית ונוחה')), el('button.chip', { 'data-opt': 'b', onclick: gnd }, el('b', {}, 'לשים לב למה שמסביב'))), box, el('p.sub', {}, st.note || ''), f);
};

/* ---------- בניית משפט לאדם אחר ---------- */
STEP.say = (st, d, next) => {
  const root = shell(st, d, 'בניית אמירה'), sel = {}; let tried = false; const line = el('div.say'), out = el('div.list'), wrap = el('div.list');
  const paint = () => { line.textContent = T('״' + st.slots.map((s, i) => sel[i] != null ? s[1][sel[i]][0] : '______').join(' ') + '״'); f.on(Object.keys(sel).length === st.slots.length, tried ? 'אפשר לנסח מחדש ולהשמיע שוב' : ''); };
  const go = el('button.btn.alt', { onclick: () => next({ [st.key || 'say']: d._s, ['tone_' + (st.key || 'say')]: d._k }), disabled: true, 'data-go': 1 }, 'להמשיך עם הניסוח הזה');
  const f = footer('להשמיע', () => {
    const tags = st.slots.map((s, i) => s[1][sel[i]][1]), k = tags.includes('blame') ? 'hard' : tags.includes('vague') ? 'mid' : 'soft', r = st.react[k];
    d._s = st.slots.map((s, i) => s[1][sel[i]][0]).join(' '); d._k = k; if (tried) S.stats.revise++; tried = true;
    out.replaceChildren(el('div.pan', { style: 'display:grid;grid-template-columns:120px 1fr;gap:1rem;align-items:center' }, faceImg(st.to, r[0]), el('p', { style: 'font-size:1.15em' }, '״' + r[1] + '״')), ...st.slots.map((s, i) => s[1][sel[i]]).filter(o => o[2]).map(o => fbBox(o[2], '״' + o[0] + '״'))); go.disabled = false; paint(); sfx('think'); show(out);
  });
  f.append(go);
  st.slots.forEach((s, i) => { const r = el('div.list'); s[1].forEach((o, j) => r.append(el('button.chip', { 'data-p': i, onclick: e => { sel[i] = j; r.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); paint(); } }, o[0]))); wrap.append(el('div.pan.list', {}, el('b', { style: 'color:var(--aqua)' }, s[0]), r)); });
  wrap.className = 'stgrid'; root.append(el('div.pan', {}, line), wrap, out, f); paint(); f.on(false, 'לבחור חלק אחד מכל עמודה');
};

/* ---------- לוח תכנון ---------- */
STEP.plan = (st, d, next) => {
  const root = shell(st, d, 'לוח תכנון'), at = {}, bel = {}, cel = [], out = el('div.list'), pool = el('div.list.pan.pool', { 'data-drop': 'pool' }), bins = el('div.bins');
  const f = footer('להריץ את התוכנית', () => { out.replaceChildren(...st.check(at).map(x => fbBox(x)), fbBox('אפשר לשנות את התוכנית ולהריץ שוב, או להמשיך איתה.')); go.disabled = false; sfx('scan'); show(out); });
  const go = el('button.btn.alt', { disabled: true, 'data-go': 1, onclick: () => next({ plan: st.tasks.map((t, i) => [t[0], at[i]]) }) }, 'להמשיך עם התוכנית'); f.append(go);
  st.tasks.forEach((t, i) => { cel[i] = el('button.chip.drag', { 'data-i': i }, t[0], el('small', {}, `אנרגיה: ${t[1]} · ${t[2]}`)); pool.append(cel[i]); });
  st.slots.forEach(([id, l, cap]) => { const s = el('span.sub'); bel[id] = el('div.bin', { 'data-drop': id }, el('h3', {}, l), s); bel[id].cap = cap; bel[id].s = s; bins.append(bel[id]); });
  const upd = () => { let over = false; st.slots.forEach(([id, , cap]) => { const u = st.tasks.reduce((a, t, i) => a + (at[i] === id ? t[1] : 0), 0); bel[id].s.textContent = cap ? `נוצלו ${u} מתוך ${cap} יחידות אנרגיה` : ''; const o = cap && u > cap; bel[id].style.borderColor = o ? 'var(--coral)' : ''; over = over || o; }); const left = st.tasks.length - Object.keys(at).length; f.on(!left && !over, over ? 'יש יום שעמוס מעבר לאנרגיה שיש בו' : left ? `נותרו ${left} משימות לשבץ` : ''); };
  dnd(root, (c, t) => { const i = c.dataset.i, b = t.dataset.drop; go.disabled = true; if (b === 'pool') { delete at[i]; pool.append(c); } else { at[i] = b; bel[b].append(c); } upd(); });
  root.append(pool, bins, out, f); upd();
};

/* ---------- עדשת פרספקטיבה ---------- */
STEP.lens = (st, d, next) => {
  const root = shell(st, d, 'עדשת הפרספקטיבה'), seen = new Set(), view = el('div.list'), qs = el('div.list'), ans = {};
  const f = footer('להמשיך', () => next(), 'לכוון את העדשה אל כל אחת מהדמויות');
  const bar = el('div.tags', {}, ...st.views.map((w, i) => el('button.chip', { 'data-view': i, onclick: e => {
    bar.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); e.currentTarget.classList.add('seen'); seen.add(i); sfx('tool');
    view.replaceChildren(el('div.pan', { style: 'display:grid;grid-template-columns:minmax(110px,190px) 1fr;gap:1.1rem;align-items:center' }, faceImg(w.who, w.ex), el('div.list', {}, el('p', {}, el('b', { style: 'color:var(--amber)' }, 'מה שנראה מכאן: '), w.sees), el('p', {}, el('b', { style: 'color:var(--amber)' }, 'בפנים: '), w.feels), el('p', {}, el('b', { style: 'color:var(--aqua)' }, 'מה שחסר: '), w.miss))));
    if (seen.size === st.views.length && !qs.firstChild) ask();
  } }, CAST[w.who].n)));
  function ask() { st.ask.forEach((a, i) => { const n = el('div'), r = el('div.tags', {}, ...a[1].map(o => el('button.chip', { 'data-q': i, onclick: e => { ans[i] = 1; r.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === e.currentTarget)); n.replaceChildren(fbBox(o[1])); if (Object.keys(ans).length === st.ask.length) f.on(true, ''); } }, o[0]))); qs.append(el('div.pan.list', {}, el('b', {}, a[0]), r, n)); }); f.on(false, 'לענות לפי מה שהעדשה גילתה'); show(qs); }
  root.append(bar, view, qs, f);
};

/* ---------- עמדה, טיעון נגדי ועדכון ---------- */
STEP.stance = (st, d, next) => {
  const root = shell(st, d, 'לבחון עמדה'), out = el('div.list'); let p, a;
  const f = footer('להמשיך', () => next({ [st.key || 'stance']: [st.pos[p].t, a, fin] }), 'לבחור עמדה'); let fin = '';
  const r = el('div.stgrid', {}, ...st.pos.map((x, i) => el('button.chip', { 'data-opt': i, onclick: e => { p = i; r.querySelectorAll('.chip').forEach(y => y.classList.toggle('on', y === e.currentTarget)); args(); } }, x.t)));
  function args() { f.on(false, 'לבחור את הנימוק החזק ביותר'); const g = el('div.list', {}, ...st.pos[p].args.map(x => el('button.chip', { onclick: e => { a = x[0]; g.querySelectorAll('.chip').forEach(y => y.classList.toggle('on', y === e.currentTarget)); counter(x[1]); } }, x[0]))); out.replaceChildren(el('div.pan.list', {}, el('b', {}, 'הנימוק החזק ביותר לעמדה הזו:'), g), sub); sub.replaceChildren(); show(out); }
  const sub = el('div.list');
  function counter(c) { const k = el('div.seg', {}, ...[['העמדה נשארת, והטיעון הנגדי מחזק אותה', 'להישאר בעמדה אחרי ששמענו את הצד השני זה לא אותו דבר כמו להישאר בה בלי להקשיב.'], ['העמדה מתחדדת: זה תלוי בתנאים', 'לדייק עמדה זו אחת הדרכים הטובות ביותר להשתמש בביקורת.'], ['העמדה משתנה', 'לשנות דעה בעקבות נימוק טוב דורש ביטחון.']].map((o, i) => el('button.chip', { onclick: e => { fin = o[0]; if (i) S.stats.revise++; k.querySelectorAll('.chip').forEach(y => y.classList.toggle('on', y === e.currentTarget)); z.replaceChildren(fbBox(o[1] + (st.end ? '\n' + st.end : ''))); f.on(true, ''); show(z); } }, o[0]))); const z = el('div'); sub.replaceChildren(fbBox(c, 'טיעון נגדי'), el('div.pan.list', {}, el('b', {}, 'ומה עכשיו?'), k, z)); f.on(false, 'להגיב לטיעון הנגדי'); show(sub); }
  root.append(r, out, f);
};

/* ---------- כיוון תדר וחשיפת מידע ---------- */
STEP.reveal = (st, d, next) => {
  const root = shell(st, d, 'אות חדש נקלט'), cv = el('canvas.tune', { width: 1000, height: 110 }), x = cv.getContext('2d'); let v = 10, ok = false, ph = 0; const tg = st.at || 68;
  const out = el('div.list'), f = footer('להמשיך', () => next(), 'להזיז את המחוון עד שהאות מתבהר');
  const draw = () => { if (!cv.isConnected) return; const e = Math.min(1, Math.abs(v - tg) / 45); x.clearRect(0, 0, 1000, 110); x.beginPath(); for (let i = 0; i <= 1000; i += 4) x.lineTo(i, 55 + Math.sin(i / 38 + ph) * 34 * (1 - e * .6) + (Math.random() - .5) * 74 * e); x.strokeStyle = ok ? '#ffbd66' : '#86e6de'; x.lineWidth = 3; x.stroke(); if (!SET.calm) { ph += .05; requestAnimationFrame(draw); } };
  const r = el('input.plain', { type: 'range', min: '0', max: '100', value: '10', 'aria-label': 'כיוון תדר', 'data-tune': tg, oninput: e => { v = +e.target.value; if (SET.calm) draw(); if (!ok && Math.abs(v - tg) <= 3) { ok = true; r.disabled = true; sfx('tool'); if (st.img) out.append(img(st.img)), out.firstChild.className = 'cg'; val(st.msg, d).forEach(m => out.append(fbBox(m[1], m[0]))); f.on(true, ''); show(out); } } });
  root.append(el('div.pan.list', {}, cv, r), out, f); draw();
};

/* ---------- עדכון פרשנות ---------- */
STEP.revise = (st, d, next) => {
  const prev = d['r_' + st.key], root = shell(st, d, prev == null ? 'כמה הפרשנות סבירה?' : 'לבחון מחדש'); let v = prev ?? 50, touched = false, why = st.why ? null : 0;
  const o = el('b'), lab = () => { o.textContent = v < 20 ? 'כמעט לא סביר' : v < 45 ? 'אפשרי, אבל לא בטוח' : v < 70 ? 'די סביר' : v < 90 ? 'סביר מאוד' : 'כמעט בטוח'; };
  const f = footer('לשמור הערכה', () => { if (prev != null && Math.abs(prev - v) > 8) { S.stats.revise++; addXP(15, 'בחינה מחדש של הנחה'); } d['r_' + st.key] = v; next(); }, 'להזיז את המחוון');
  const chk = () => f.on(touched && why != null, !touched ? 'להזיז את המחוון' : why == null ? 'לבחור מה השפיע על ההערכה' : '');
  const n = el('div'), r = el('input', { type: 'range', min: '0', max: '100', value: String(v), 'aria-label': 'מידת הסבירות', oninput: e => { v = +e.target.value; touched = true; lab(); chk(); } }); lab();
  root.append(el('div.pan.list', {}, el('div.say', {}, '״' + st.claim + '״'), prev != null && el('p', {}, `ההערכה הקודמת: ${prev} מתוך 100. מה ההערכה עכשיו?`), r, o));
  if (st.why) { const g = el('div.list', {}, ...st.why.map((w, i) => el('button.chip', { onclick: e => { why = i; g.querySelectorAll('.chip').forEach(y => y.classList.toggle('on', y === e.currentTarget)); n.replaceChildren(fbBox(w[1])); if (prev != null && !touched) { touched = true; } chk(); } }, w[0]))); root.append(el('div.pan.list', {}, el('b', {}, st.whyq || 'על מה ההערכה נשענת?'), g, n)); }
  root.append(f); chk();
};

/* ---------- קבלת ציוד ---------- */
STEP.award = (st, d, next) => {
  st.tools.forEach(t => { if (!S.tools.includes(t)) S.tools.push(t); }); save(); setBG(roomImg()); mode(); sfx('up');
  mount(el('section.award', { 'data-step': 'award' }, el('h2', {}, 'קיבלת מכשיר חדש!'), el('div.its', {}, ...st.tools.map(t => el('figure', {}, img('eq_' + t), el('figcaption', {}, TOOL[t].n), el('p', {}, TOOL[t].d)))), el('button.btn.next', { onclick: () => next() }, 'לקחת')));
};

/* ---------- קונסולה חופשית: סדר הפעולה בידי השחקן ---------- */
STEP.console = (st, d, next) => {
  const done = d._c = d._c || {}; const draw = () => {
    const root = shell(st, d, 'חדר הבקרה בידיים שלך'), left = st.items.filter(i => !done[i.id]);
    const f = footer(st.go || 'להמשיך', () => { delete d._c; next(); }); f.on(!left.length, left.length ? `נותרו ${left.length} מערכות. הסדר לבחירתך.` : 'כל הנתונים בידיים שלך');
    root.append(el('div.stgrid', {}, ...st.items.map(it => el('button.chip' + (done[it.id] ? '.ok' : ''), { 'data-item': it.id, disabled: !!done[it.id], onclick: () => { sfx('tool'); if (st.log) (d.order = d.order || []).push(it.tool); STEP[it.step.t](it.step, d, r => { Object.assign(d, r || {}); done[it.id] = 1; save(); draw(); }); } }, el('div', { style: 'display:grid;grid-template-columns:76px 1fr;gap:.8rem;align-items:center' }, img('eq_' + it.tool), el('div', {}, el('b', {}, TOOL[it.tool].n), el('small', {}, done[it.id] ? 'הנתונים נקלטו' : it.l)))))), f);
  }; draw();
};
