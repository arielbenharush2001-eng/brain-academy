/* הפעולה: מרדף, נסיעה, תעופה, תפיסה, בוס, חרקי מחשבה, כוחות מהיצורים ויהלומים */
'use strict';
const POWER = {
  double: { n: 'קפיצה כפולה', d: () => TOUCH ? 'ללחוץ ״לקפוץ״ פעמיים, והפעם השנייה באוויר!' : 'ללחוץ רווח פעמיים, והפעם השנייה באוויר!' },
  glide: { n: 'ריחוף', d: () => TOUCH ? 'להחזיק ״לקפוץ״ באוויר, ולרחף לאט למטה!' : 'להחזיק רווח באוויר, ולרחף לאט למטה!' },
  smash: { n: 'כוח פריצה', d: () => 'פשוט לרוץ לתוך ארגזים, והם מתפוצצים!' },
  bubble: { n: 'בועת הצלה', d: () => 'אם נופלים, הבועה מקפיצה אותך בחזרה!' },
  shield: { n: 'שריון', d: () => 'השריון סופג את המכה הראשונה, ואז נטען מחדש!' },
  magnet: { n: 'מגנט ענק', d: () => 'כל הניצוצות באזור עפים אליך!' }
};
const POWOF = { excite: 'double', joy: 'double', fear: 'glide', disap: 'glide', anger: 'smash', frust: 'smash', sad: 'bubble', shame: 'shield', envy: 'magnet' };
const EASY = () => SET.easy ? .72 : 1;
const TRAIL = [['בלי', 0], ['כוכבים', 6], ['לבבות', 14], ['בועות', 24], ['קשת', 36]];
const gemCount = () => Object.values(S.gems || {}).reduce((a, b) => a + b, 0);

Object.assign(Level.prototype, {
  initAct() { this.bugs = []; this.gems = []; this.wind = []; this.power = null; this.ride = null; this.fly = null; this.chase = null; this.pops = 0; this.falls = 0; this.camk = .42; this.combo = 0; this.comboT = 0; },
  gem(x, y) { this.gems.push({ x, y }); },
  sealGems() {
    if (this.world) return; const sp = this.sparks.filter(s => s.v == null && !s.feel);
    for (let i = 1; this.gems.length < 3 && i <= 3 && sp.length > 5; i++) { const s = sp[Math.floor(sp.length * (i / 4))]; this.gem(s.x + 20, Math.min(s.y - 90, -190)); } this.gems.length = Math.min(3, this.gems.length);
  },
  gain(id) { this.power = POWOF[id]; this.pid = id; this.shT = 0; },
  zap(n) { const p = this.p; if (p.inv > 0) return; p.inv = 1.1; this.heat += n * EASY(); this.shake = 1; sfx('bump'); if (this.heat >= 100) { this.msg('אוי! מתקררים רגע, וממשיכים מהפנס.'); this.respawn(true); } },
  popSpark(x, y, n) { S.sparks = (S.sparks || 0) + n; this.got += n; sfx('spark'); this.burst(x, y, 10 + n * 2, '#ffd796'); },

  /* נקרא בכל צעד, לפני התנועה */
  pre(dt, w) {
    const p = this.p, k = this.k; this.comboT -= dt; if (this.comboT < 0) this.combo = 0; if (this.shT > 0) this.shT -= dt; if (this.bubT > 0) this.bubT -= dt;
    this.camk += ((this.chase ? .58 : this.ride || this.fly ? .27 : this.camw || .42) - this.camk) * Math.min(1, dt * 2.5);
    if (p.on) p.dj = 0; else if (p.buf > 0 && p.coy <= 0 && this.power === 'double' && !p.dj && !this.fly && p.vy > -560) { p.dj = 1; p.buf = 0; p.vy = -PH.jump * .92; p.sprung = 0; sfx('jump'); this.burst(p.x, p.y, 14, '#ffd796'); }
    if (this.power === 'smash' || this.ride) for (const s of this.sol) if (s.cr && !s.off && Math.abs(s.x + s.w / 2 - p.x) < s.w / 2 + 36 && p.y > s.y + 4 && p.y - PH.h < s.y + s.h) { if (this.ride && !s.free) { if (p.inv > 0) { s.off = true; continue; } this.zap(18); } s.off = true; sfx('crack'); this.shake = Math.max(this.shake, .35); this.burst(s.x + s.w / 2, s.y + 40, 14, '#b98a45'); if (!this.ride) this.popSpark(s.x + 40, s.y + 30, 1); }
  },
  /* אחרי הכבידה, לפני ההזזה */
  air(dt) {
    const p = this.p, k = this.k;
    if (this.power === 'glide' && k.j && !this.fly) { if (p.vy > 150) p.vy = 150; for (const z of this.wind) if (p.x > z.x && p.x < z.x + z.w && p.y > -520) p.vy = Math.max(-430, p.vy - 5200 * dt); p.gl = p.vy > -500 && !p.on; } else p.gl = false;
    if (this.fly) { p.vx = 330; p.vy = clamp((this.fly.vy = clamp((this.fly.vy || 0) + (k.j ? -1500 : 1000) * dt, -340, 300)), -340, 300); if (p.y < -480 && p.vy < 0) { p.vy = 0; this.fly.vy = 0; } if (p.y > -45 && p.vy > 0) { p.vy = 0; this.fly.vy = 0; } p.on = null; p.face = 1; }
  },
  /* אחרי ההזזה */
  post(dt, w) {
    const p = this.p;
    for (const g of this.gems) if (!g.got && Math.hypot(g.x - p.x, g.y - p.y + 46) < 58) { g.got = 1; sfx('up'); this.burst(g.x, g.y, 40, '#7ff0ff'); this.shake = .3; this.msg(`מצאת יהלום! ${this.gems.filter(z => z.got).length} מתוך 3`, null, 'p_gem', 2.4); }
    for (const b of this.bugs) {
      if (b.dead) { b.dt = (b.dt || 0) + dt; continue; } b.x += b.v * w; if (b.x < b.a) { b.x = b.a; b.v = Math.abs(b.v); } if (b.x > b.b) { b.x = b.b; b.v = -Math.abs(b.v); }
      if (Math.abs(b.x - p.x) < 46 && p.y > b.y - 74 && p.y - PH.h < b.y) {
        if ((p.vy > 60 && p.y < b.y - 14) || this.power === 'smash') { b.dead = 1; this.pops++; if (p.vy > 60) { p.vy = this.k.j ? -1000 : -720; p.on = null; p.dj = 0; p.sprung = 1; } this.combo++; this.comboT = 1.6; this.popSpark(b.x, b.y - 40, 2 + this.combo); sfx('drop'); } else this.hurt(b.x, 20);
      }
    }
    if (this.chase) this.chase.step(dt); if (this.trail) this.trail -= dt; else this.trail = 0;
    const tr = S.trail | 0; if (tr && Math.abs(p.vx) > 120 && this.trail <= 0) { this.trail = .07; this.parts.push({ x: p.x - p.face * 20, y: p.y - rnd(10, 70), vx: -p.vx * .1, vy: rnd(-90, -20), l: .9, r: rnd(4, 8), c: tr === 4 ? `hsl(${this.t * 260 % 360} 90% 70%)` : ['', '#ffd796', '#ff8fa3', '#8fe8ff'][tr], sh: tr, g: 0 }); }
    if (this.power === 'magnet') for (const s of this.sparks) if (!s.got && this.sv(s)) { const d = Math.hypot(s.x - p.x, s.y - p.y + 46); if (d < 330) { s.x += (p.x - s.x) * dt * 4.5; s.y += (p.y - 46 - s.y) * dt * 4.5; } }
  },
  drawAct(x, c, W, H) {
    const p = this.p, vis = (a, r = 260) => a > c.x - r && a < c.x + W + r;
    for (const z of this.wind) if (vis(z.x)) { const im = pic('p_fan'); if (ready(im)) x.drawImage(im, z.x + z.w / 2 - 62, 60, 124, 124 * im.naturalHeight / im.naturalWidth); x.strokeStyle = 'rgba(160,235,255,.4)'; x.lineWidth = 4; x.lineCap = 'round'; for (let i = 0; i < 7; i++) { const yy = 60 - ((this.t * 420 + i * 95) % 620); x.beginPath(); x.moveTo(z.x + 14 + (i * 47) % z.w, yy); x.lineTo(z.x + 14 + (i * 47) % z.w, yy - 60); x.stroke(); } }
    for (const g of this.gems) if (!g.got && vis(g.x)) { const im = pic('p_gem'), s = 58 + Math.sin(this.t * 3 + g.x) * 4; if (ready(im)) { x.save(); x.shadowColor = '#7ff0ff'; x.shadowBlur = 22; x.drawImage(im, g.x - s / 2, g.y - s / 2, s, s * im.naturalHeight / im.naturalWidth); x.restore(); } }
    for (const b of this.bugs) if (vis(b.x) && !(b.dt > .35)) { const im = pic('p_bug'), q = b.dead ? .25 : 1, hop = Math.abs(Math.sin(this.t * 9 + b.x * .02)) * 9; if (ready(im)) { const h = 74, w = h * im.naturalWidth / im.naturalHeight; x.save(); x.translate(b.x, b.y - (b.dead ? 0 : hop) + 3); x.scale(b.v > 0 ? -1 : 1, q); x.drawImage(im, -w / 2, -h, w, h); x.restore(); } if (b.t && !b.dead) { const k = textCard(b.t, 150, 'warn', 18); x.drawImage(k, b.x - 75, b.y - 100 - k.lh, k.lw, k.lh); } }
  },
  /* מתחת ומעל השחקן */
  drawMount(x) {
    const p = this.p;
    if (this.fly) { const im = pic('em_' + this.fly.id); if (ready(im)) { const f = 1 + Math.sin(this.t * 14) * .07, h = 150, w = h * im.naturalWidth / im.naturalHeight; x.save(); x.translate(p.x + 4, p.y + 62); x.rotate(clamp(p.vy / 1300, -.25, .25)); x.scale(-(2 - f), f); x.drawImage(im, -w / 2, -h, w, h); x.restore(); } }
    if (this.ride) { const im = pic('p_cart'); if (ready(im)) { const w = 128; x.save(); x.translate(p.x, p.y + 10); x.rotate(p.on ? Math.sin(this.t * 30) * .015 : clamp(p.vy / 2600, -.2, .2)); x.drawImage(im, -w / 2, -w * im.naturalHeight / im.naturalWidth, w, w * im.naturalHeight / im.naturalWidth); x.restore(); } }
  },
  drawFront(x, c, W, H) {
    const p = this.p; if (this.chase) this.chase.draw(x, c, W, H);
    if (this.power === 'shield' && !(this.shT > 0) || this.power === 'bubble' && !(this.bubT > 0)) { x.strokeStyle = this.power === 'shield' ? 'rgba(255,170,180,.75)' : 'rgba(150,215,255,.8)'; x.fillStyle = 'rgba(190,230,255,.1)'; x.lineWidth = 3; x.beginPath(); x.ellipse(p.x, p.y - 50, 50 + Math.sin(this.t * 4) * 2, 66, 0, 0, 7); x.fill(); x.stroke(); }
    if (this.pid && !this.fly) { const e = this.emo.filter(e => e.id === this.pid && e.ok).pop(); if (!e || Math.abs(e.x - p.x) > 430) { const im = pic('em_' + this.pid), q = this.comp = this.comp || { x: p.x - 200, y: p.y - 150 }; q.x += (p.x - p.face * 74 - q.x) * .09; q.y += (p.y - 118 + Math.sin(this.t * 3) * 9 - q.y) * .09; if (Math.abs(q.x - p.x) > 900) q.x = p.x; if (ready(im)) { const h = 54, w = h * im.naturalWidth / im.naturalHeight; x.save(); x.translate(q.x, q.y + h / 2); x.shadowColor = '#ffd796'; x.shadowBlur = 16; x.scale(-p.face, 1); x.drawImage(im, -w / 2, -h, w, h); x.restore(); } } }
    if (p.gl) { x.strokeStyle = 'rgba(200,240,255,.75)'; x.lineWidth = 3; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(p.x + s * 30, p.y - 20); x.lineTo(p.x + s * 34, p.y - 90 - Math.sin(this.t * 20) * 8); x.stroke(); } }
    if ((this.ride || this.chase && Math.abs(p.vx) > 200 || this.fly) && !SET.calm) { x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { const xx = c.x + W - ((this.t * 1500 + i * 257) % (W + 200)), yy = p.y - 330 + (i * 83) % 420; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + 120, yy); x.stroke(); } }
  }
});

const crates = (l, x, n, o = {}) => { for (let i = 0; i < n; i++) l.add({ x, y: -88 * (i + 1), w: 88, h: 88, k: 'wall', cr: 1, ...o }); };

Object.assign(SEG, {
  /* חרקי מחשבה: קופצים עליהם */
  bugs(l, words, w = 1250) {
    const x = l.flat(w); l.cp(x + 40); const st = (w - 400) / words.length; words.forEach((t, i) => l.bugs.push({ x: x + 330 + i * st, y: 0, a: x + 250 + i * st, b: x + 250 + (i + .85) * st, v: i % 2 ? 90 : -90, t }));
    l.plat(x + w * .4, -170, 150); l.arc(x + w * .4 + 20, -230, 3, 50, 10); l.plat(x + w * .68, -190, 150); l.gem(x + w * .68 + 75, -370); l.arc(x + 260, -40, 4, 70, 0);
  },
  /* מרדף */
  chase(l, o) {
    const x0 = l.flat(o.cold ? 560 : 520); l.cp(x0 + 60); if (o.say) l.sign(x0 + 240, -230, o.say, 300, 'warn');
    const n = o.n || 6; for (let i = 0; i < n; i++) {
      const t = o.cold ? [0, 1, 0, 2, 1, 3][i % 6] : (i + (o.seed || 0)) % 4;
      if (t === 0) { const a = l.flat(470); crates(l, a + 210, 1, { hard: 1 }); l.arc(a + 160, -140, 4, 50, 50); }
      if (t === 1) { const a = pit(l, 190); l.arc(a - 20, -120, 5, 55, 70); l.flat(280); }
      if (t === 2) { const a = pit(l, 480); l.plat(a + 150, -60, 170); l.arc(a + 170, -120, 3, 50, 10); l.flat(300); if (i > 2) l.gem(a + 235, -310); }
      if (t === 3) { const a = l.flat(620); crates(l, a + 170, 1, { hard: 1 }); crates(l, a + 420, 2, { hard: 1 }); l.arc(a + 390, -230, 3, 45, 20); }
      if (i % 2) l.cp(l.cx - 110);
    }
    const end = l.cx + 260; l.flat(560); l.cp(l.cx - 120);
    const C = { x: x0 - 600, on: 0, step: dt => { const p = l.p, g = p.x - C.x; if (!C.on) return; if (C.wait) { if (Math.abs(p.vx) < 60) return; C.wait = 0; } C.x += (g > 700 ? 520 : g > 430 ? 318 : 262) * EASY() * (1 - l.slow * .6) * dt; if (g < 95 && p.inv <= 0) { l.msg(o.caught || 'נתפסת! לא נורא, מנסים שוב. לרוץ!', null, null, 2.6); sfx('fall'); l.respawn(); } if (p.x > end) { C.on = 0; l.chase = null; C.done = 1; l.shake = .5; if (!o.cold) { sfx('up'); l.burst(p.x - 260, -150, 50, '#ffd796'); l.msg(o.end || 'הצלחת לברוח!', null, null, 4); } } },
      draw: (x, c, W, H) => { const gx = C.x + 60, g = x.createLinearGradient(gx - 420, 0, gx + 90, 0), col = o.foam ? '244,250,255' : '10,4,24'; g.addColorStop(0, `rgba(${col},.97)`); g.addColorStop(.75, `rgba(${col},.8)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(c.x - 60, c.y - H - 200, gx + 90 - c.x + 60, H * 2 + 800);
        if (o.foam) for (let q = 0; q < 3; q++) { x.fillStyle = ['#b9d6e6', '#e2f0f8', '#fff'][q]; for (let i = 0; i < 18; i++) { x.beginPath(); x.arc(gx - q * 16 + Math.sin(l.t * 5 + i * 2.3) * 24, 60 - q * 9 - i * 46, 26 + (i * 17) % 34 - q * 4, 0, 7); x.fill(); } }
        else if (o.im) { const im = pic(o.im); if (ready(im)) { const h = 400, w = h * im.naturalWidth / im.naturalHeight, f = 1 + Math.sin(l.t * 11) * .05; x.save(); x.translate(gx - 130, -30 + Math.sin(l.t * 6) * 22); x.scale(-f, 2 - f); x.drawImage(im, -w / 2, -h, w, h); x.restore(); } }
        (o.words || []).forEach((t, i, a) => { const k = textCard(t, 190, 'warn', 21); x.drawImage(k, gx - 150 + Math.sin(l.t * 4 + i * 1.7) * 34 - (i % 2) * 70, -60 - i * (420 / a.length) + Math.cos(l.t * 5 + i) * 14, k.lw, k.lh); }); } };
    l.obj.push({ x: x0 + 300, y: 0, k: 'x', step(q) { if (!C.on && !C.done && l.p.x > x0 + (o.cold ? 60 : 300) && l.p.x < end) { C.on = 1; l.chase = C; C.x = l.p.x - 640; sfx('charge'); l.shake = 1; } } }); l.chaser = C;
  },
  /* נסיעה: הקרון נוסע לבד, רק קופצים */
  ride(l, o = {}) {
    const x0 = l.flat(480); l.cp(x0 + 60); const sx = x0 + 330; l.sign(x0 + 170, -210, o.say || 'קופצים לקרון!', 260, 'good'); const n = o.n || 9;
    for (let i = 0; i < n; i++) { const t = (i * 7 + (o.seed || 0)) % 5; if (t < 2) { const a = pit(l, 240 + t * 50); l.arc(a + 20, -130, 5, 50, 80); l.flat(430); } else { const a = l.flat(620); crates(l, a + 300, t === 4 ? 2 : 1); if (o.words) l.sign(a + 344, t === 4 ? -205 : -115, o.words[i % o.words.length], 170, 'warn'); l.arc(a + 210, t === 4 ? -250 : -170, 5, 50, 50); if (i === 4 || i === 7) l.gem(a + 344, -345); } if (i % 3 === 2) { l.flat(260); l.cp(l.cx - 200); } }
    const end = l.cx + 150; l.flat(460); l.cp(l.cx - 100);
    l.obj.push({ x: sx, y: 0, k: 'cart', stay: 1, step() { const p = l.p; if (!l.ride && p.x > sx - 20 && p.x < end - 60 && !(this.done && p.x > sx + 200)) { l.ride = { v: 480 * (SET.easy ? .85 : 1) }; sfx('spring'); } if (l.ride && p.x > end) { this.done = 1; l.ride = null; sfx('ok'); l.burst(p.x, p.y - 20, 24, '#ffbd66'); } }, draw(c, q) { if (l.ride || l.p.x > sx) return; const im = pic('p_cart'); if (ready(im)) c.drawImage(im, sx - 64, 6 - 128 * im.naturalHeight / im.naturalWidth, 128, 128 * im.naturalHeight / im.naturalWidth); } });
  },
  /* תעופה על גב של יצור */
  fly(l, o) {
    const x0 = l.flat(480), sx = x0 + 340; l.cp(x0 + 60); l.sign(x0 + 170, -220, o.say || 'עולים וטסים!', 260, 'good'); const len = o.len || 4300, g = pit(l, len); let last = 1; const Y = [-400, -250, -100], cl = [];
    for (let i = 0; i < Math.floor((len - 500) / 400); i++) { let a = Math.random() * 3 | 0; if (a === last) a = (a + 1) % 3; last = a; const fx = g + 420 + i * 400, free = (a + 1 + (Math.random() * 2 | 0)) % 3; cl.push({ x: fx, y: Y[a] - 40, t: (o.words || [])[i % (o.words || [1]).length] }); if (i % 2) l.obj.push({ x: fx + 190, y: Y[free], k: 'x', stay: 1, step(q) { if (!q.got && l.fly && Math.abs(q.x - l.p.x) < 26 && Math.abs(q.y - l.p.y + 46) < 88) { q.got = 1; l.popSpark(q.x, q.y, 4); } }, draw(c, q) { if (q.got) return; const im = pic('p_ring'); if (ready(im)) c.drawImage(im, q.x - 62, q.y - 62, 124, 124 * im.naturalHeight / im.naturalWidth); } }); else l.arc(fx + 60, Y[free], 5, 45, 30); }
    l.gem(g + 420 + 400 * 3 + 200, -440); l.gem(g + len - 700, -60); const end = l.cx + 120; l.flat(520); l.cp(l.cx - 120);
    cl.forEach(q => l.obj.push({ x: q.x, y: q.y, k: 'x', stay: 1, step() { q.yy = q.y + Math.sin(l.t * 1.8 + q.x) * 26; if (l.fly && Math.abs(q.x - l.p.x) < 82 && Math.abs(q.yy - l.p.y + 40) < 78) l.zap(20); }, draw(c) { const im = pic('p_cloud'); if (ready(im)) c.drawImage(im, q.x - 95, (q.yy || q.y) - 62, 190, 190 * im.naturalHeight / im.naturalWidth); if (q.t) { const k = textCard(q.t, 170, 'warn', 18); c.drawImage(k, q.x - 85, (q.yy || q.y) - 78 - k.lh / 2, k.lw, k.lh); } } }));
    l.obj.push({ x: sx, y: 0, k: 'x', stay: 1, step() { const p = l.p; if (!l.fly && p.x > sx - 10 && p.x < sx + 260) { l.fly = { id: o.id, vy: -340 }; p.on = null; p.vy = -300; p.y = Math.min(p.y, -60); sfx('spring'); } if (l.fly && p.x > end) { l.fly = null; p.vy = 0; sfx('up'); } }, draw(c) { if (l.fly || l.p.x > sx) return; const im = pic('em_' + o.id), h = 140; if (ready(im)) { const w = h * im.naturalWidth / im.naturalHeight; c.save(); c.translate(sx + 40, 6); c.scale(-1, 1 + Math.sin(l.t * 5) * .03); c.drawImage(im, -w / 2, -h, w, h); c.restore(); } } });
  },
  /* תופסים מחשבות שנופלות מהשמיים */
  catch(l, q, goods, bads) {
    const x = l.flat(1240); l.cp(x + 60); const gate = l.add({ x: l.cx - 40, y: -520, w: 70, h: 720, k: 'wall' }), it = [], got = new Set(); let tm = .4, seq = 0; l.goal(x - 30, () => `${q} (${got.size} מתוך ${goods.length})`, 'catch', 90);
    l.sign(x + 560, -330, q, 420, 'good', () => got.size < goods.length); l.flat(180); l.cp(l.cx - 80);
    l.obj.push({ x: x + 600, y: 0, k: 'x', stay: 1, step(o, w, dt) {
      if (got.size >= goods.length) { it.length = 0; return; } if (l.p.x < x + 120 || l.p.x > l.cx) return; tm -= w; if (tm <= 0 && it.length < 4) { tm = 1.35; const good = seq++ % 2 === (o.f = o.f ?? (Math.random() * 2 | 0)), left = goods.filter(t => !got.has(t) && !it.some(i => i.t === t)); if (good && left.length) it.push({ t: left[Math.random() * left.length | 0], g: 1 }); else { const b = bads[seq % bads.length]; if (!it.some(i => i.t === b[0])) it.push({ t: b[0], why: b[1] }); } const n = it[it.length - 1]; if (n && n.x == null) { let xx, tr = 0; do { xx = x + rnd(260, 1040); } while (++tr < 30 && it.some(i => i !== n && i.y < -330 && Math.abs(i.x - xx) < 240)); n.x = xx; n.y = -620; } }
      for (const i of it) { i.y += 128 * EASY() * w; if (Math.abs(i.x - l.p.x) < 118 && i.y > l.p.y - PH.h - 50 && i.y < l.p.y) { i.d = 1; if (i.g) { got.add(i.t); l.popSpark(i.x, i.y, 3); sfx('ok'); if (got.size === goods.length) { gate.off = true; l.shake = .7; sfx('crash'); l.burst(gate.x + 30, -140, 40, '#9a7b52'); l.msg('תפסת הכול! השער נפתח.'); } } else { l.zap(14); l.msg(i.why, null, null, 5); } } if (i.y > 30) i.d = 1; } for (let i = it.length; i--;) if (it[i].d) it.splice(i, 1); l.items = it;
    }, draw(c) { for (const i of it) { const k = textCard(i.t, 230, 'thought', 21); c.drawImage(k, i.x - 115, i.y - k.lh, k.lw, k.lh); } } });
  },
  /* בוס: מתחמקים עד שהיצור מתעייף, ואז מקשיבים */
  boss(l, id, talk) {
    const x = l.flat(1500), bx = x + 1090; l.cp(x + 90); l.last = id; const w = l.add({ x: l.cx, y: -WALL * 1.7, w: 90, h: WALL * 1.7 + 200, k: 'wall' }); l.cx += 90; l.flat(240); l.cp(l.cx - 100);
    const e = { id, x: bx, y: 0, x0: bx, y0: 0, a: x, b: l.cx, size: 3.1, mood: 'still', talk, boss: 1, rd: 0, ph: 'wait', tm: 0, n: 0 }; l.emo.push(e); const S3 = [3.1, 2.4, 1.8], sh = e.sh = [], say = talk[1].split(/(?<=[.!?])\s+/), nm = EMO[id].n, F = EMO_F.has(id), IM = { anger: 'p_orb', sad: 'p_drop', fear: 'p_cloud' }[id] || 'p_orb';
    l.goal(x - 60, () => e.ok ? 'הקיר נשבר! להמשיך ימינה' : e.ph === 'tired' ? KEYS(`${F ? 'היא התעייפה' : 'הוא התעייף'}! מהר, להתקרב וללחוץ {E}`) : 'לקפוץ ולהתחמק, עד ש' + (F ? 'היא תתעייף' : 'הוא יתעייף'), 'boss', 160, 'em_' + id);
    e.tame = () => { sh.length = 0; w.off = true; l.shake = 1; sfx('crash'); l.burst(w.x + 45, -220, 60, '#9a7b52'); };
    l.obj.push({ x: bx, y: 0, k: 'emo', r: 230, lbl: 'להקשיב', lh: 330, stay: 1, dis: 1, act: () => { if (e.rd < 2) { l.msg('״' + (say[e.rd] || talk[0]) + '״', null, 'em_' + id, 6); e.rd++; e.ph = 'atk'; e.tm = 1.1; e.n = 0; sfx('tame'); l.burst(bx, -160, 30, '#ffd796'); l.heat = Math.max(0, l.heat - 40); } else l.talkTo(e); },
      step(o, ww, dt) {
        const p = l.p; l.camw = !e.ok && p.x > x + 200 && p.x < bx + 200 ? .2 : l.camw === .2 ? 0 : l.camw; e.size += ((e.ok ? 1 : S3[e.rd]) - e.size) * dt * 4; o.dis = e.ok || e.ph !== 'tired'; o.lh = 120 * e.size; if (e.ok) return; if (l.muted) return;
        if (e.ph === 'wait') { if (p.x > x + 330) { e.ph = 'atk'; e.tm = 1; sfx('charge'); l.shake = 1; } return; } if (p.x < x - 200) return;
        e.tm -= ww; if (e.ph === 'atk' && e.tm <= 0) { if (e.n >= 3 + e.rd) { e.ph = 'tired'; e.tm = 7; sfx('fall'); } else { const k = (e.n + e.rd) % 3; e.n++; e.tm = 1.55 / EASY(); if (k < 2) { sh.push({ x: bx - 130, y: -36, vx: -350 * EASY(), r: 34 }); sfx('charge'); } else for (const d of [-190, 0, 190]) sh.push({ x: clamp(p.x + d, x + 60, bx - 220), y: -640, wait: .75, vy: 760, r: 32, drop: 1 }); } }
        else if (e.ph === 'tired' && e.tm <= 0) { e.ph = 'atk'; e.n = 1; e.tm = .7; }
        for (const s of sh) { s.t = (s.t || 0) + ww; if (s.drop) { if (s.wait > 0) s.wait -= ww; else s.y += s.vy * ww; if (s.y > -20) { s.d = 1; l.burst(s.x, -8, 10, '#ffbd66'); } } else { s.x += s.vx * ww; if (s.x < x - 150) s.d = 1; } if (Math.hypot(s.x - p.x, s.y - p.y + 44) < s.r + 28) { s.d = 1; l.hurt(s.x, 22 * EASY()); } } for (let i = sh.length; i--;) if (sh[i].d) sh.splice(i, 1);
      }, draw(c) { const im = pic(IM); for (const s of sh) { if (s.drop) { c.fillStyle = 'rgba(255,120,90,.35)'; c.beginPath(); c.ellipse(s.x, -2, 40, 9, 0, 0, 7); c.fill(); if (s.wait > 0) continue; } if (ready(im)) { const z = s.r * 2.5; c.save(); c.translate(s.x, s.y); if (!s.drop && IM !== 'p_cloud') c.rotate(-s.t * 6); c.drawImage(im, -z / 2, -z / 2 * im.naturalHeight / im.naturalWidth, z, z * im.naturalHeight / im.naturalWidth); c.restore(); } } if (e.ph === 'tired' && !e.ok) { const k = textCard('אוף... אין לי כוח...', 220, 'thought', 21); c.drawImage(k, bx - 330, -170, k.lw, k.lh); } } });
  },
  /* הכוח שהיצור נתן נכנס מיד לפעולה */
  pow(l) {
    const k = POWOF[l.last];
    if (k === 'glide') { const a = l.flat(300); l.cp(a + 60); l.sign(a + 150, -200, TOUCH ? 'להחזיק ״לקפוץ״ ולרחף!' : 'להחזיק רווח ולרחף!', 260, 'good'); const g = pit(l, 1500); [330, 760, 1180].forEach((d, i) => { l.wind.push({ x: g + d, w: 170 }); l.arc(g + d + 60, -330, 4, 60, 60); }); l.gem(g + 860, -560); l.flat(320); l.cp(l.cx - 200); }
    else if (k === 'double') { const a = l.flat(1150); l.cp(a + 60); l.sign(a + 140, -230, TOUCH ? '״לקפוץ״ פעמיים!' : 'רווח, ועוד פעם רווח!', 250, 'good'); [[250, -160], [480, -455], [720, -750]].forEach(([d, y]) => { l.plat(a + d, y, 170); l.arc(a + d + 30, y - 60, 3, 50, 10); }); l.gem(a + 565, -930); l.add({ x: l.cx, y: -790, w: 100, h: 990, k: 'wall' }); l.cx += 100; l.arc(l.cx + 30, -520, 6, 50, -200); l.flat(420); l.cp(l.cx - 140); }
    else if (k === 'smash') { const a = l.flat(1560); l.cp(a + 60); l.sign(a + 150, -220, 'לרוץ ישר לתוך הארגזים!', 260, 'good'); [360, 640, 728, 1010, 1098, 1186].forEach(d => crates(l, a + d, 3)); l.gem(a + 772, -340); l.arc(a + 820, -50, 3, 60, 0); l.cp(l.cx - 90); }
    else { const a = l.flat(1100); l.cp(a + 50); for (let r = 0; r < 3; r++) l.arc(a + 180, -90 - r * 110, 11, 76, 30); l.plat(a + 420, -150, 160); l.gem(a + 760, -330); l.bugs.push({ x: a + 700, y: 0, a: a + 560, b: a + 900, v: 90 }); }
  },
  /* הפתיחה: היצור הענק שרדף אחריך */
  giant(l, id, talk) {
    const x = l.flat(720); l.cp(x + 220); l.last = id; const e = { id, x: x + 60, y: 0, x0: x + 60, y0: 0, a: x - 400, b: x + 1200, size: 3.4, mood: 'still', talk, hid: 1 }; l.emo.push(e); e.tame = () => { l.shake = .6; e.shr = 1; };
    l.sign(x + 640, -100, 'הגשר שבור!', 170, 'warn', () => !e.ok);
    l.goal(x + 100, () => e.ok ? (TOUCH ? 'לקפוץ מהצוק, להחזיק ״לקפוץ״, ולרחף!' : 'לקפוץ מהצוק, להחזיק רווח, ולרחף!') : KEYS('אין לאן לברוח! לחזור ליצור וללחוץ {E}'));
    l.obj.push({ x: e.x, y: 0, k: 'emo', r: 260, lbl: 'לדבר איתו?!', lh: 370, act: () => l.talkTo(e), step(o, w, dt) { l.camw = !e.hid && !e.ok ? .62 : 0; if (e.hid && l.p.x > x + 330) { e.hid = 0; e.y = -700; sfx('charge'); } if (!e.hid && e.y < 0 && !e.ok) { e.y = Math.min(0, e.y + 1100 * dt); if (e.y === 0) { l.shake = 1.4; sfx('crash'); l.burst(e.x, 0, 40, '#c79bff'); } } if (e.ok) e.size += (1 - e.size) * dt * 5; o.dis = e.ok || e.hid || e.y < 0; } });
  }
});
Object.assign(GOAL, {
  bugs: 'לקפוץ על המחשבות הטורדניות!', chase: 'לרוץ ימינה, ולא לעצור!', ride: 'הקרון נוסע לבד. רק לקפוץ בזמן!', fly: TOUCH ? 'להחזיק ״לקפוץ״ כדי לעלות, לעזוב כדי לרדת' : 'להחזיק רווח כדי לעלות, לעזוב כדי לרדת',
  pow: l => { const p = POWER[l.power]; return p ? `${p.n}: ${p.d()}` : 'להמשיך ימינה'; }
});
Object.assign(TIPS, {
  bugs: ['p_bug', 'מחשבות טורדניות!', 'המחשבות הקטנות האלה מציקות וחוזרות שוב ושוב.', 'לקפוץ עליהן מלמעלה, והן מתפוצצות לניצוצות! אם פוגעים בכמה ברצף, מקבלים עוד ניצוצות.'],
  chase: ['p_spark', 'רודפים אחריך!', 'משהו גדול מתקרב מאחור.', 'לרוץ ימינה, לקפוץ מעל ארגזים ובורות, ולא לעצור!'],
  ride: ['p_cart', 'נסיעה מהירה!', 'הקרון הזה נוסע לבד, ואין לו בלמים.', 'רק לקפוץ בזמן: מעל הבורות ומעל הארגזים.'],
  fly: ['p_ring', 'טסים!', 'היצור נרגע, ועכשיו הוא לוקח אותך לסיבוב על הגב שלו.', 'להחזיק את כפתור הקפיצה כדי לעלות, ולעזוב אותו כדי לרדת. להיזהר מהעננים, ולעבור בתוך הטבעות!'],
  catch: ['em_joy', 'לתפוס מחשבות!', 'מחשבות נופלות מהשמיים. חלק מהן נכונות, וחלק לא.', 'לקרוא את המשימה למעלה, ואז לתפוס רק את המחשבות המתאימות. מהאחרות להתרחק!'],
  boss: ['em_anger', 'היצור הזה ענק!', 'הוא כל כך נסער שאי אפשר לדבר איתו עדיין. קודם צריך לחכות שהוא יתעייף.', 'לקפוץ מעל מה שהוא זורק. כשהוא מתעייף, לרוץ אליו וללחוץ {E}. אחרי שלוש פעמים הוא יהיה מוכן לשיחה.']
});

/* סוף שלב: יהלומים וניצוצות */
function RESULT(l, cb) {
  const n = l.gems.filter(g => g.got).length, key = (S.cur ? S.cur.m : 'x') + ':' + (S.cur ? S.pos[S.cur.m] : 0); S.gems = S.gems || {}; const was = gemCount(); S.gems[key] = Math.max(S.gems[key] || 0, n); save(); sfx('up');
  const un = TRAIL.findIndex(([, k]) => k > was && k <= gemCount());
  const d = box('res', el('div.inf', {}, el('h2', {}, n === 3 ? 'מושלם! מצאת את כולם!' : 'עברת את השלב!'), el('div.gems', { role: 'img', 'aria-label': `${n} יהלומים מתוך 3` }, ...[0, 1, 2].map(i => { const im = img('p_gem'); im.style.animationDelay = i * .18 + 's'; if (i >= n) im.className = 'no'; return im; })), el('p', {}, `אספת ${l.got} ניצוצות${l.pops ? `, ופוצצת ${l.pops} מחשבות טורדניות` : ''}.`), un > 0 && el('div.gift', {}, `נפתח לך שובל חדש: ${TRAIL[un][0]}! הוא מחכה בחדר הבקרה.`), el('button.btn', { 'data-go': 1, onclick: () => d.close() }, 'להמשיך'))); d.addEventListener('close', cb, { once: true });
}
