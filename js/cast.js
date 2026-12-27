/* הצגת הדמויות: הצוות, החבורה ותשעת היצורים. כל דמות מציגה את עצמה */
'use strict';
const HELLO = {
  noga: ['h', 'אותי כבר פגשת. הקמתי את האקדמיה הזאת לבד, עם מברג אחד והרבה שוקו. אם משהו לא ברור, פשוט שואלים אותי.'],
  rega: ['h', '...רגע. אני רֶגַע. אני רובוט. אני תמיד עוצר לפני שאני מדבר, כי פעם לא עצרתי, וכולם התמלאו בקצף. סיפור ארוך.'],
  rami: ['n', 'ראמי, הבלש של האקדמיה. אני אוהב תעלומות, פנסים וסנדוויץ׳ טונה. כשמשהו לא מסתדר, אני שואל: מה באמת קרה פה?'],
  esti: ['h', 'היי, אני אסתי! אני רצה כל בוקר, גם בגשם. אני מלמדת להקשיב לגוף: ללב, לבטן, ואפילו לכתפיים.'],
  gil: ['h', 'אני גיל. אני מספר כל סיפור פעמיים, כל פעם מהצד של מישהו אחר. פעם סיפרתי את כיפה אדומה מהצד של הזאב, ובסוף ריחמו עליו.'],
  noam: ['n', 'אני נועם. אני בונה רובוטים מדברים שאנשים זורקים. הרובוט שלי, פנסי, הוא החבר הכי טוב שלי. חוץ מיערה, ברור.'],
  yaara: ['h', 'אני יערה! אני רוקדת, מצחיקה ומדברת בלי סוף. נועם ואני חברים מהגן. אם אני פתאום בשקט, סימן שמשהו קרה.'],
  adam: ['h', 'אדם, נעים מאוד! אני מארגן פה הכול: משחקים, מסיבות, מה שצריך. תמיד יש לי בדיחה. לא תמיד היא טובה.'],
  mika: ['n', 'אני מיקה. קפצתי כיתה, אז אני הכי קטנה פה. אני מנגנת בפסנתר, וכתבתי את התוכנה של פנסי. יש לי רשימה של כל הרשימות שלי.'],
  itay: ['n', 'אני... איתי. אני חדש בכיתה. אני יותר מצייר מאשר מדבר. המכשיר הטורקיז באוזן עוזר לי לשמוע. כבר ציירתי אותך, אגב.']
};
const CASTPAGES = [
  { h: 'הצוות של האקדמיה', p: 'הם ילמדו אותך איך לדבר עם היצורים.', bg: 'bg_hall', who: ['noga', 'rega', 'rami', 'esti', 'gil'] },
  { h: 'החבורה', p: 'חמישה חברים שבונים ביחד רובוט ענק לליל הממציאים. לראש שלהם ניכנס!', bg: 'bg_maker', who: ['noam', 'yaara', 'adam', 'mika', 'itay'] },
  { h: 'תשעת היצורים', p: 'הם גרים בראש של כל אחד. לחיצה על יצור מגלה מי הוא, ואיזה כוח הוא נותן.', bg: 'mi_spheres', emo: 1 }
];
STEP.cast = (st, d, next) => {
  let pg = 0, at = 0; const root = el('section.cast', { 'data-step': 'cast' }); mode('clear'); mount(root);
  const page = () => {
    const P = CASTPAGES[pg], ids = P.emo ? Object.keys(EMO) : P.who; at = 0; setBG(P.bg); sfx('up');
    const figs = ids.map((id, i) => el('button.f', { 'data-f': id, 'aria-label': P.emo ? EMO[id].n : CAST[id].n, onclick: () => { at = i; paint(); } }, img(P.emo ? 'em_' + id : 'fb_' + id), el('b', {}, P.emo ? EMO[id].n : CAST[id].n)));
    const card = el('div.cc', { 'aria-live': 'polite' }), go = el('button.btn.next', { onclick: () => { if (!P.emo && at < ids.length - 1) { at++; return paint(); } if (++pg < CASTPAGES.length) return page(); S.met = S.met || {}; for (const k in CAST) S.met[k] = 1; save(); next(); } }), back = el('button.btn.alt', { onclick: () => { if (at > 0 && !P.emo) { at--; return paint(); } if (pg > 0) { pg--; page(); } } }, 'אחורה');
    const paint = () => {
      const id = ids[at]; figs.forEach((f, i) => f.classList.toggle('on', i === at)); back.hidden = !pg && !at;
      card.replaceChildren(...(P.emo ? [el('div.cm', {}, img('em_' + id)), el('div', {}, el('h3', {}, 'ה' + EMO[id].n), el('p', {}, EMO[id].f), el('p.pwr', {}, `הכוח שלו: ${POWER[POWOF[id]].n}`.replace('שלו', EMO_F.has(id) ? 'שלה' : 'שלו')))] : [el('div.cm', {}, faceImg(id, HELLO[id][0])), el('div', {}, el('h3', {}, CAST[id].n), el('small', {}, CAST[id].role), el('p', {}, '״' + T(HELLO[id][1]) + '\u2060״'))]));
      go.textContent = T(!P.emo && at < ids.length - 1 ? 'מי הבא?' : pg < CASTPAGES.length - 1 ? (pg ? 'להכיר את היצורים' : 'להכיר את החבורה') : st.end || '{מוכן|מוכנה}! יוצאים למשימה');
    };
    root.replaceChildren(el('header', {}, el('h2', {}, P.h), el('p', {}, P.p)), el('div.row' + (P.emo ? '.nine' : ''), {}, ...figs), el('div.bot', {}, card, el('div.foot', {}, go, back))); root.scrollTop = 0; paint();
  };
  page();
};

/* רגע לפני האימון: איך משחקים */
STEP.ready = (st, d, next) => {
  setBG('mi_storm'); mode('work');
  const row = (k, t) => el('li', {}, el('kbd', {}, k), el('span', {}, t));
  mount(el('section.brief', { 'data-step': 'ready' }, el('div.fig', {}, img('op_run1')), el('div.pan', {}, el('h2', {}, 'חדר האימונים'), el('p.ln', {}, 'יצור ענק רודף אחריך! לרוץ ימינה, לקפוץ מעל ארגזים ובורות, ולא לתת לו לתפוס אותך.'),
    el('b', {}, 'איך משחקים?'), el('ul.keys', {}, ...(TOUCH ? [row('›', 'ללכת'), row('לקפוץ', 'לקפוץ. לחיצה ארוכה קופצת גבוה יותר'), row('לדבר', 'לדבר עם מי שנמצא לידך')] : [row('← →', 'ללכת, עם החיצים'), row('רווח', 'לקפוץ. לחיצה ארוכה קופצת גבוה יותר'), row('E', 'לדבר עם מי שנמצא לידך')])),
    el('button.btn.next', { onclick: () => next() }, 'יאללה, לרוץ!'))));
};
