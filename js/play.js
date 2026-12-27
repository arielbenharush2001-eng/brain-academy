/* מנוע המשחק: ריצה, קפיצה, הקשבה ויכולות. העולם נמדד כך: הקרקע ב־y=0, ולמעלה זה מינוס. */
'use strict';
let L = null; // השלב הפעיל
const PIC = {}; const pic = n => { if (!PIC[n]) { const i = PIC[n] = new Image(); i.src = SRC(n); } return PIC[n]; };
const ready = i => i.complete && i.naturalWidth;
const has = t => S.tools.includes(t);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
const PH = { g: 2300, run: 330, jump: 1040, w: 40, h: 92 };
const SCARF = [['#ffbd66', 0], ['#86e6de', 40], ['#ff8a70', 90], ['#c79bff', 150], ['#9be27a', 220], ['#f7ecd6', 300]];

/* ---------- כרטיס טקסט על הקנבס ---------- */
const cardCache = new Map();
function textCard(t, w, kind = 'plain', fs = 21) {
  t = T(t); const k = [t, w, kind, fs].join('|'); if (cardCache.has(k)) return cardCache.get(k);
  const c = document.createElement('canvas'), x = c.getContext('2d'), R = 2, f = `600 ${fs}px Assistant, Arial`; x.font = f;
  const words = t.split(' '), lines = []; let l = '';
  for (const wd of words) { const n = l ? l + ' ' + wd : wd; if (x.measureText(n).width > w - 30 && l) { lines.push(l); l = wd; } else l = n; } lines.push(l);
  const h = Math.max(kind === 'slab' ? 74 : 0, lines.length * fs * 1.25 + 22); c.width = w * R; c.height = h * R; x.scale(R, R);
  const col = { plain: ['rgba(8,28,35,.92)', '#2f626c', '#f7ecd6'], slab: ['#143d49', '#ffbd66', '#f7ecd6'], thought: ['rgba(247,236,214,.95)', '#b9d2d2', '#10262e'], warn: ['#5a2219', '#ff8a70', '#ffe9df'], good: ['#0f4a48', '#86e6de', '#eafffb'], door: ['rgba(30,20,6,.94)', '#ffbd66', '#f7ecd6'] }[kind];
  x.fillStyle = col[0]; x.strokeStyle = col[1]; x.lineWidth = 2.5; x.beginPath(); x.roundRect(1.5, 1.5, w - 3, h - 3, kind === 'thought' ? 18 : [4, 16, 4, 16]); x.fill(); x.stroke();
  if (kind === 'slab') { x.fillStyle = '#ffbd66'; x.fillRect(4, 1, w - 8, 5); }
  x.font = f; x.fillStyle = col[2]; x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((s, i) => x.fillText(s, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.25 + 1)); c.lw = w; c.lh = h; cardCache.set(k, c); if (cardCache.size > 400) cardCache.delete(cardCache.keys().next().value); return c;
}

class Level {
  constructor(def, done) {
    this.def = def; this.done = done; this.t = 0; this.wt = 0; this.sol = []; this.emo = []; this.obj = []; this.cards = []; this.sparks = []; this.parts = []; this.cps = []; this.dark = []; this.goals = []; this.cx = 0;
    this.k = { l: 0, r: 0, j: 0, a: 0, s: 0 }; this.edge = {}; this.heat = 0; this.slow = 0; this.en = 1; this.view = 0; this.muted = false; this.load = []; this.calm = 0; this.shake = 0; this.over = false; this.lend = def.lend || []; this.shield = has('kit') ? 1 : 0; this.got = 0;
    this.p = { x: 90, y: 0, vx: 0, vy: 0, face: 1, on: null, coy: 0, buf: 0, inv: 0, st: 'idle', ph: 0, sc: 1, hear: 0 }; this.scarf = Array.from({ length: 9 }, (_, i) => ({ x: 90 - i * 8, y: -60 }));
    this.initAct(); this.world = def.kind === 'world'; this.ground(-200, 420); this.cp(60); this.cx = 220;
    this.world ? this.buildWorld(def) : def.seg.forEach((s, i) => { const x = i ? this.cx : -900; SEG[s[0]](this, ...s.slice(1)); if (s[0] !== 'emo') { const G = GOAL[s[0]]; G && this.goal(x - 60, () => KEYS(typeof G === 'function' ? G(this, s) : G), TIPS[s[0]] && s[0]); } }); this.end = this.end || this.cx;
    this.cam = { x: 0, y: 0 }; this.sealGems();
  }
  /* בנייה */
  add(o) { this.sol.push(o); return o; }
  ground(x, w, y = 0) { return this.add({ x, y, w, h: 600, k: 'ground' }); }
  plat(x, y, w, o = {}) { return this.add({ x, y, w, h: 34, k: 'plat', one: 1, ...o }); }
  flat(w) { this.ground(this.cx, w + 2); const x = this.cx; this.cx += w; return x; }
  cp(x, y = 0) { this.cps.push({ x, y, on: this.cps.length === 0 }); }
  arc(x, y, n = 5, dx = 55, up = 60) { for (let i = 0; i < n; i++) this.sparks.push({ x: x + i * dx, y: y - Math.sin(i / Math.max(1, n - 1) * Math.PI) * up, ph: i }); }
  sign(x, y, t, w = 330, kind, f) { const c = { x, y, t, w, kind: kind || 'plain', f }; this.cards.push(c); return c; }
  abil(n) { return has(n) || this.lend.includes(n); }

  /* ---------- צעד סימולציה ---------- */
  step(dt) {
    if (this.over) return; const p = this.p, k = this.k; this.t += dt;
    const sl = k.s && this.abil('delay') && this.en > 0; if (sl) { this.en -= dt / 4; if (this.en <= 0) k.s = 0; } else this.en = Math.min(1, this.en + dt / 3); this.slow += ((sl ? 1 : 0) - this.slow) * Math.min(1, dt * 12); const w = dt * (1 - this.slow * .74); this.wt += w;
    this.calm = Math.max(0, this.calm - dt); this.heat = Math.max(0, this.heat - dt * (has('kit') ? 7 : 4)); p.inv = Math.max(0, p.inv - dt); this.shake = Math.max(0, this.shake - dt * 2);
    // פלטפורמות זזות
    for (const s of this.sol) { if (s.mv) { const ox = s.x, oy = s.y; s.mt = (s.mt || 0) + w; s.mv(s, this); if (p.on === s) { p.x += s.x - ox; p.y += s.y - oy; } } if (s.die > 0) { s.die -= dt; if (s.die <= 0) { s.off = true; s.back = 1.6; if (p.on === s) p.on = null; this.burst(s.x + s.w / 2, s.y, 16, '#bfe9f5'); } } else if (s.off && s.back > 0) { s.back -= dt; if (s.back <= 0) s.off = false; } }
    // הקשבה ותנועה
    const listening = k.a && p.on && !this.near && this.heart; p.hear = listening ? Math.min(1, p.hear + dt * 4) : Math.max(0, p.hear - dt * 6);
    const dir = this.ride || this.fly ? 1 : listening ? 0 : k.r - k.l, target = this.ride ? this.ride.v : p.stun > 0 ? p.vx : dir * PH.run; p.stun = Math.max(0, (p.stun || 0) - dt); p.vx += clamp(target - p.vx, -dt * (p.on ? 3000 : 2100), dt * (p.on ? 3000 : 2100)); if (dir) p.face = dir;
    if (this.edge.j) { p.buf = .14; this.edge.j = 0; } p.buf -= dt; p.coy = p.on ? .1 : p.coy - dt; this.pre(dt, w);
    if (p.buf > 0 && p.coy > 0) { p.vy = -PH.jump * Math.sqrt(1 - .1 * this.load.length); p.on = null; p.coy = 0; p.buf = 0; sfx('jump'); this.dust(); }
    if (!k.j && p.vy < -420 && !p.sprung) p.vy += dt * 3600; p.vy = Math.min(1100, p.vy + PH.g * dt); if (p.vy > 0) p.sprung = 0; this.air(dt);
    // אופקי
    p.x += p.vx * dt; for (const s of this.sol) if (this.live(s) && !s.one && !this.fly && p.y > s.y + 6 && p.y - PH.h < s.y + s.h && p.x + PH.w / 2 > s.x && p.x - PH.w / 2 < s.x + s.w) { p.x = p.vx > 0 || p.x < s.x + s.w / 2 ? s.x - PH.w / 2 : s.x + s.w + PH.w / 2; p.vx = 0; }
    p.x = Math.max(p.x, -100); if (this.world) p.x = clamp(p.x, 30, this.end - 30);
    // אנכי
    const py = p.y, was = p.on; p.y += p.vy * dt; p.on = null;
    for (const s of this.sol) if (this.live(s) && p.vy >= 0 && p.x + PH.w / 2 - 6 > s.x && p.x - PH.w / 2 + 6 < s.x + s.w && py <= s.y + 10 && p.y >= s.y) { p.y = s.y; p.vy = 0; p.on = s; if (!was) { p.sc = .8; if (s !== p.last) this.dust(); } p.last = s; if (s.land) s.land(s, this); break; }
    p.sc += (1 - p.sc) * Math.min(1, dt * 14); p.ph += Math.abs(p.vx) * dt / 62;
    this.post(dt, w); if (p.y > 420 && this.power === 'bubble' && !(this.bubT > 0)) { p.y = 400; p.vy = -1520; p.sprung = 1; this.bubT = 3; sfx('spring'); this.burst(p.x, 300, 20, '#8fd0ff'); }
    if (p.y > 420) { this.falls++; sfx('fall'); this.respawn(); const e = this.emo.find(e => !e.ok && e.tame && Math.abs(e.x - p.x) < 1000); if (e && !this.muted) this.msg('אי אפשר לעבור עדיין. קודם לדבר עם ה' + EMO[e.id].n + '.'); }
    // נקודות שמירה, ניצוצות
    for (const c of this.cps) if (!c.on && (Math.abs(c.x - p.x) < 40 && Math.abs(c.y - p.y) < 60 || p.x > c.x && p.x < c.x + 700 && !this.ride && !this.fly && !this.world)) { this.cps.forEach(z => z.cur = 0); c.on = true; c.cur = 1; sfx('ok'); this.burst(c.x, c.y - 120, 12, '#ffbd66'); }
    for (const s of this.sparks) if (!s.got && this.sv(s)) { const d = Math.hypot(s.x - p.x, s.y - p.y + 46); if (has('radar') && d < 170) { s.x += (p.x - s.x) * dt * 5; s.y += (p.y - 46 - s.y) * dt * 5; } if (d < 44) { s.got = 1; this.got++; S.sparks = (S.sparks || 0) + 1; this.combo++; this.comboT = 1.2; sfx('spark', this.combo); this.burst(s.x, s.y, 7, '#ffd796'); } }
    // יצורי רגש
    for (const e of this.emo) this.stepEmo(e, dt, w);
    const G = this.now(); if (G && G.tip && p.on && p.x > G.x + (G.at || 60)) { const t = G.tip; G.tip = 0; if (!this.def.tut) TIP(t, undefined, G.im); }
    // חפצים
    let near = null; for (const o of this.obj) { if (o.step) o.step(o, w, dt); if (o.act && !o.dis && Math.abs(o.x - p.x) < (o.r || 60) && Math.abs((o.y || 0) - p.y) < 90 && (!near || Math.abs(o.x - p.x) < Math.abs(near.x - p.x))) near = o; }
    this.near = near && p.on ? near : null; this.heart = !this.near && this.obj.some(o => o.k === 'heart' && Math.abs(o.x - p.x) < 230); if (this.edge.a) { this.edge.a = 0; if (this.near) { sfx('tap'); this.near.act(this.near, this); } }
    if (this.edge.v) { this.edge.v = 0; if (this.abil('lens')) { this.view ^= 1; sfx('tool'); this.flash = 1; } }
    if (listening) this.heat = Math.max(0, this.heat - dt * 25);
    // צעיף
    let hx = p.x - p.face * 8, hy = p.y - 62; for (const n of this.scarf) { n.x += (-p.face * 3 - p.vx * .04) * dt * 14; n.y += Math.sin(this.t * 7 + n.x * .05) * dt * 26 + dt * (p.on && Math.abs(p.vx) < 30 ? 95 : 12); const d = Math.hypot(n.x - hx, n.y - hy) || 1; if (d > 9) { n.x = hx + (n.x - hx) / d * 9; n.y = hy + (n.y - hy) / d * 9; } hx = n.x; hy = n.y; }
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.g ?? 500) * dt; q.l -= dt; } this.parts = this.parts.filter(q => q.l > 0);
    if (!this.world && !this.doorEnd && p.x > this.end - 70) this.finish();
  }
  live(s) { return !s.off && !(s.v != null && s.v !== this.view) && !(s.feel && this.muted) && !(s.pulse != null && !this.beat(s.pulse)); }
  sv(s) { return !(s.v != null && s.v !== this.view) && !(s.feel && this.muted); }
  beat(o) { const per = this.calm > 0 ? 3.8 : 1.15; this.bp = this.bp || 0; const f = ((this.bph || 0) + o) % 1; return f < .62; }
  respawn(cool) { const c = this.cps.find(c => c.cur) || this.cps[0], p = this.p; p.x = c.x; p.y = c.y - 4; p.vx = p.vy = 0; p.inv = 1.2; p.stun = 0; if (cool) this.heat = 25; this.ride = null; this.fly = null; if (this.chase) { this.chase.x = Math.min(this.chase.x, p.x - 660); this.chase.wait = 1; } this.burst(p.x, p.y - 40, 18, '#86e6de'); this.scarf.forEach(n => { n.x = p.x; n.y = p.y - 60; }); }
  hurt(from, n = 24) { const p = this.p; if (p.inv > 0) return; if (this.power === 'shield' && !(this.shT > 0)) { this.shT = 7; p.inv = 1; sfx('crack'); this.burst(p.x, p.y - 50, 24, '#ffb3bd'); return; } if (this.ride || this.fly) return this.zap(n); n *= EASY(); p.inv = 1.1; p.stun = .3; p.vx = (p.x < from ? -1 : 1) * 430; p.vy = -420; p.on = null; this.heat += n; this.shake = 1; sfx('bump'); if (this.heat >= 100) { if (this.shield) { this.shield = 0; this.heat = 35; this.msg('ארגז הכלים ספג את ההצפה.'); } else { this.msg('הצפה. המערכת מתקררת, וממשיכים מהמנורה.'); this.respawn(true); } } }
  finish(r) { if (this.over) return; this.over = true; sfx('up'); save(); setTimeout(() => this.world ? this.done(r) : RESULT(this, () => this.done(r)), 350); }
  msg(t, who, ex, s = 3.6) { HUDmsg(t, who, ex, s); }
  burst(x, y, n, c) { if (SET.calm) n = Math.min(n, 3); for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: rnd(-220, 220), vy: rnd(-330, 60), l: rnd(.3, .8), c, r: rnd(2, 6) }); }
  dust() { this.burst(this.p.x, this.p.y - 3, 5, 'rgba(247,236,214,.55)'); }

  /* ---------- רגשות ---------- */
  stepEmo(e, dt, w) {
    if (this.muted) return; e.t = (e.t || 0) + w; e.face = Math.sign(this.p.x - e.x) || 1;
    if (e.ok) { if (e.after) e.after(e, w); return; }
    if (e.mood === 'hover') e.y = e.y0 + Math.sin(e.t * 2.4) * 14;
  }
  whose() { return this.def.brief ? this.def.brief[0] : 'noam'; }
  talkTo(e) {
    TALK(e, e.talk[8] || this.whose(), () => { e.ok = true; e.size = 1; sfx('tame'); this.burst(e.x, e.y - 50, 26, '#ffd796'); this.gain(e.id); if (e.talk[8]) this.msg('הפחד היה בכלל קטן! הוא מצטרף אליך, ועוזר לך לרחף.', null, 'em_' + e.id, 5); else this.msg(e.boss ? `${POWER[this.power].n}: ${POWER[this.power].d()}` : GIFT[e.id], null, 'em_' + e.id, 5); e.tame(e); addSeen(e.id); save(); });
  }
  /* מטרות: מה כתוב למעלה בכל רגע */
  goal(x, f, tip, at, im) { this.goals.push({ x, f, tip, at, im }); }
  now() { let g = null; for (const q of this.goals) if (this.p.x >= q.x && (!g || q.x >= g.x)) g = q; return g; }

  /* ---------- עולם ---------- */
  buildWorld(d) {
    const W = d.w || 1700; this.ground(200, W + 400); this.end = W; let left = d.who.filter(n => !n.opt).length; this.flatWorld = 1;
    const open = () => { if (d.exit !== false && !this.portal) { const x = W - 130; this.portal = 1; this.obj.push({ x, y: 0, k: 'portal', lbl: d.dive || 'לצלול פנימה', r: 80, act: () => this.finish() }); this.burst(x, -90, 30, '#ffbd66'); sfx('tool'); this.arrow = x; } };
    d.who.forEach(n => this.obj.push({ x: n.x, y: 0, k: 'npc', id: n.id, r: 95, lbl: n.lbl || 'לדבר', seen: 0, opt: n.opt, img: n.img, h: n.h, act: o => SAY(n.id, n.img, n.say, () => { if (!o.seen) { o.seen = 1; if (!n.opt && --left === 0) open(); } }) }));
    const need = d.who.filter(n => !n.opt); if (d.exit === false) this.goal(-999, () => 'לבחור דלת, או לדבר עם מי שנמצא באולם'); else this.goal(-999, () => { const L = this.obj.filter(o => o.k === 'npc' && !o.opt && !o.seen); return L.length ? `לדבר עם ${L[0].img ? 'הדמויות ולבדוק רמזים' : CAST[L[0].id].n} (${need.length - L.length} מתוך ${need.length})` : 'הפתח נפתח! ללכת אליו, מימין'; });
    (d.ech && (d.exit !== false || S.done.m11) ? [d.ech] : []).forEach(([id, x, y]) => { if (!S.echoes.includes(id)) this.obj.push({ x, y, k: 'echo', r: 70, lbl: 'אות לא מזוהה', act: o => { o.dis = 1; findEcho(id); } }); });
    (d.plats || []).forEach(([x, y, w]) => this.plat(x, y, w)); (d.sp || []).forEach(a => this.arc(...a)); (d.doors || []).forEach(o => this.obj.push({ y: 0, k: 'door', r: 75, ...o })); if (!left) open();
  }

  /* ---------- ציור ---------- */
  draw(x, W, H, sc) {
    const p = this.p, c = this.cam, tx = clamp(p.x - W * this.camk, this.world ? 0 : -60, Math.max(0, this.end - W + (this.world ? 0 : 60))), ty = Math.min(0, p.y + 330); c.x += (tx - c.x) * (c.i ? .12 : 1); c.y += (ty - c.y) * (c.i ? .1 : 1); c.i = 1;
    const base = H - Math.max(120, this.lift || 0), bg = pic(this.def.bg); x.save();
    if (this.shake > 0 && !SET.calm) x.translate(rnd(-5, 5) * this.shake, rnd(-5, 5) * this.shake);
    if (ready(bg)) { const s = this.world ? Math.max(H / bg.naturalHeight, this.end / bg.naturalWidth) : Math.max((H * 1.12) / bg.naturalHeight, (W * 1.2) / bg.naturalWidth), bw = bg.naturalWidth * s, bh = bg.naturalHeight * s, f = this.end > W ? c.x / (this.end - W) : 0; x.drawImage(bg, -clamp(f, 0, 1) * (bw - W), (H - bh) * (this.world ? .9 : .5) - c.y * .1, bw, bh); if (!this.world) { x.fillStyle = 'rgba(6,20,26,.34)'; x.fillRect(0, 0, W, H); } }
    x.translate(-c.x, base - c.y); const vis = o => o.x + (o.w || 200) > c.x - 200 && o.x < c.x + W + 200;
    if (!this.world) for (const s of this.sol) if (vis(s)) this.drawSol(x, s); else; if (this.world) { x.fillStyle = 'rgba(6,20,26,.55)'; x.fillRect(c.x - 20, 0, W + 40, 900); for (const s of this.sol) if (s.k === 'plat') this.drawSol(x, s); }
    if (!this.world) for (const q of this.cps) { const im = pic(q.on ? 'p_lamp1' : 'p_lamp0'); if (ready(im)) x.drawImage(im, q.x - 34, q.y - 130, 68, 132); }
    for (const o of this.obj) if (vis(o)) this.drawObj(x, o);
    for (const a of this.cards) if (vis(a) && (!a.f || a.f())) { const k = textCard(a.t, a.w, a.kind); x.drawImage(k, a.x - a.w / 2, a.y - k.lh, k.lw, k.lh); }
    for (const s of this.sparks) if (!s.got && this.sv(s)) { const im = pic('p_spark'), b = Math.sin(this.t * 3 + s.ph) * 5; ready(im) && x.drawImage(im, s.x - 17, s.y - 17 + b, 34, 34); }
    this.drawAct(x, c, W, H); for (const e of this.emo) if (!(e.ok && this.power && p.x > e.x + 1100)) this.drawEmo(x, e); if (this.fly) this.drawMount(x); this.drawP(x); if (this.ride) this.drawMount(x); this.drawFront(x, c, W, H);
    for (const q of this.parts) { x.globalAlpha = Math.min(1, q.l * 2.5); x.fillStyle = q.c; if (q.sh === 1) { const im = pic('p_spark'); if (ready(im)) x.drawImage(im, q.x - 11, q.y - 11, 22, 22); continue; } x.beginPath(); if (q.sh === 2) { const z = q.r / 9; x.moveTo(q.x, q.y + 12 * z); x.bezierCurveTo(q.x - 22 * z, q.y - 4 * z, q.x - 10 * z, q.y - 18 * z, q.x, q.y - 7 * z); x.bezierCurveTo(q.x + 10 * z, q.y - 18 * z, q.x + 22 * z, q.y - 4 * z, q.x, q.y + 12 * z); x.fill(); continue; } x.arc(q.x, q.y, q.r, 0, 7); if (q.sh === 3) { x.strokeStyle = q.c; x.lineWidth = 2; x.stroke(); } else x.fill(); } x.globalAlpha = 1;
    for (const d of this.dark) if (!d.lit || d.a > 0) { d.a = clamp((d.a ?? 1) + (d.lit ? -.02 : .05), 0, 1); const g = x.createRadialGradient(p.x, p.y - 50, 60, p.x, p.y - 50, 230); g.addColorStop(0, 'rgba(4,8,20,0)'); g.addColorStop(1, `rgba(4,8,20,${.93 * d.a})`); x.fillStyle = g; x.save(); x.beginPath(); x.rect(d.x, -900, d.w, 1300); x.clip(); x.fillRect(c.x - 50, c.y - base - 50, W + 100, H + 100); x.restore(); }
    if (this.near) { const o = this.near, k = textCard(TOUCH ? o.lbl : `${o.lbl} · E`, 190, 'good', 22); x.drawImage(k, o.x - 95, (o.y || 0) - (o.lh || (o.k === 'npc' ? (o.h || 285) + 45 : 200)) - k.lh, k.lw, k.lh); }
    x.restore();
    if (this.slow > .02) { x.fillStyle = `rgba(134,230,222,${.16 * this.slow})`; x.fillRect(0, 0, W, H); }
    if (this.flash > 0) { this.flash -= .06; x.fillStyle = `rgba(199,155,255,${.4 * this.flash})`; x.fillRect(0, 0, W, H); } if (this.view) { x.fillStyle = 'rgba(150,90,220,.13)'; x.fillRect(0, 0, W, H); }
    if (this.heat > 30) { const g = x.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .65); g.addColorStop(0, 'rgba(255,90,60,0)'); g.addColorStop(1, `rgba(255,90,60,${(this.heat - 30) / 130})`); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  }
  drawSol(x, s) {
    if (s.off || s.k === 'ghost') return; let a = 1; if (!this.live(s)) { if (s.v != null) a = .13; else if (s.pulse != null) a = has('bodym') ? .22 : .07; else return; } x.globalAlpha = a; const j = s.die > 0 ? rnd(-3, 3) : 0;
    if (s.k === 'ground') { const g = x.createLinearGradient(0, s.y, 0, s.y + 260); g.addColorStop(0, '#1b3d47'); g.addColorStop(.25, '#0d252d'); g.addColorStop(1, '#050f14'); x.fillStyle = g; x.fillRect(s.x, s.y, s.w, s.h); x.fillStyle = '#b98a45'; x.fillRect(s.x, s.y, s.w, 9); x.fillStyle = '#6b4c21'; x.fillRect(s.x, s.y + 9, s.w, 4); x.fillStyle = 'rgba(255,205,130,.75)'; for (let i = Math.ceil(s.x / 90) * 90; i < s.x + s.w - 8; i += 90) x.fillRect(i, s.y + 20, 9, 4); }
    else if (s.cr) { const im = pic('p_crate'); if (ready(im)) x.drawImage(im, s.x - 3, s.y - 3, s.w + 6, s.h + 6); else { x.fillStyle = '#7a5228'; x.fillRect(s.x, s.y, s.w, s.h); } }
    else if (s.k === 'wall') { const im = pic('p_wall'); ready(im) ? x.drawImage(im, s.x - 12, s.y - 10, s.w + 24, s.h + 12) : (x.fillStyle = '#2d3b40', x.fillRect(s.x, s.y, s.w, s.h)); }
    else if (s.t) { if (s.guess && !s.bad && has('thought') && Math.abs(this.p.vx) < 8) x.globalAlpha = .78 + .22 * Math.sin(this.t * 9); const k = textCard(s.t, s.w, s.bad ? 'warn' : s.good ? 'good' : 'slab'); x.drawImage(k, s.x + j, s.y, k.lw, k.lh); }
    else { const im = pic(s.im || 'p_plat'); if (ready(im)) x.drawImage(im, s.x - 4 + j, s.y - 7, s.w + 8, Math.min(58, s.w * .3)); else { x.fillStyle = '#b98a45'; x.fillRect(s.x, s.y, s.w, 20); } }
    x.globalAlpha = 1;
  }
  drawObj(x, o) {
    if (o.dis && o.k !== 'door' && !o.stay) return; if (o.draw) return o.draw(x, o);
    if (o.k === 'npc') { const im = pic(o.img || 'fb_' + o.id); if (ready(im)) { const h = (o.h || 285), w = h * im.naturalWidth / im.naturalHeight, b = SET.calm ? 0 : Math.sin(this.t * 1.7 + o.x) * .008; x.save(); x.translate(o.x, 6); x.scale(1 - b, 1 + b); x.drawImage(im, -w / 2, -h, w, h); x.restore(); } if (!o.seen) { const y = -(o.h || 285) - 26 + Math.sin(this.t * 4) * 6; x.fillStyle = o.opt ? '#86e6de' : '#ffbd66'; x.beginPath(); x.arc(o.x, y, 15, 0, 7); x.fill(); x.fillStyle = '#10262e'; for (let i = -1; i < 2; i++) { x.beginPath(); x.arc(o.x + i * 7, y, 2.4, 0, 7); x.fill(); } } }
    if (o.k === 'portal' || o.k === 'door') { const im = pic('p_door'), s = 1 + Math.sin(this.t * 3) * .02; if (ready(im)) { x.globalAlpha = o.dis ? .35 : 1; x.drawImage(im, o.x - 72 * s, (o.y || 0) - 190 * s, 144 * s, 194 * s); x.globalAlpha = 1; } if (o.t) { const k = textCard(o.t, o.tw || 250, 'door', o.fs || 20); x.drawImage(k, o.x - k.lw / 2, (o.y || 0) - 205 - k.lh, k.lw, k.lh); } }
    if (o.k === 'echo') { const r = 16 + Math.sin(this.t * 4) * 5; x.strokeStyle = '#86e6de'; x.lineWidth = 3; for (let i = 0; i < 2; i++) { x.beginPath(); x.arc(o.x, o.y - 45, r + i * 12, 0, 7); x.stroke(); } }
  }
  drawEmo(x, e) {
    if (this.muted || e.hid) return; const im = pic('em_' + e.id); if (!ready(im)) return; const h = 104 * e.size * (e.boss && !e.ok ? (e.ph === 'tired' ? .8 : 1 + Math.sin((e.t || 0) * 6) * .03) : 1), w = h * im.naturalWidth / im.naturalHeight, b = Math.sin((e.t || 0) * 5) * .03; x.save(); x.translate(e.x, e.y + 4); if (!e.ok && e.vx) x.rotate(e.mood === 'roll' ? 0 : Math.sin(e.t * 20) * .06);
    if (e.ok) { x.shadowColor = '#ffd796'; x.shadowBlur = 24; } const fl = (e.id === 'anger' || e.id === 'envy') ? e.face : -e.face; x.scale(fl * (1 + b), 1 - b); x.drawImage(im, -w / 2, -h, w, h); x.restore(); x.shadowBlur = 0;
    if (!e.ok && e.talk) { const k = textCard(e.talk[0], 230, 'thought', 20), yy = e.y - h - 14 - k.lh + Math.sin(e.t * 3) * 3; x.drawImage(k, e.x - 115, yy, k.lw, k.lh); if (e.talk[8]) return; const n = textCard('ה' + EMO[e.id].n, 110, 'warn', 18); x.drawImage(n, e.x - 55, 14, n.lw, n.lh); }
  }
  drawP(x) {
    const p = this.p; if (p.inv > 0 && (this.t * 14 | 0) % 2 && !SET.calm) return;
    x.strokeStyle = SCARF[S.scarf || 0][0]; x.lineCap = 'round'; for (let i = 1; i < this.scarf.length; i++) { x.lineWidth = 12 - i * .7; x.beginPath(); x.moveTo(this.scarf[i - 1].x, this.scarf[i - 1].y); x.lineTo(this.scarf[i].x, this.scarf[i].y); x.stroke(); }
    const f = this.ride && p.on || this.fly ? 'idle' : p.stun > 0 ? 'hit' : !p.on ? (p.vy < 0 ? 'jump' : 'fall') : p.hear > .2 ? 'listen' : Math.abs(p.vx) > 40 ? ['run1', 'run2', 'run3', 'run2'][(p.ph | 0) % 4] : 'idle'; const im = pic('op_' + f); if (ready(im)) { const h = 104 * im.naturalHeight / pic('op_idle').naturalHeight || 104, w = h * im.naturalWidth / im.naturalHeight; x.save(); x.translate(p.x, p.y + 3); x.scale(p.face * (2 - p.sc), p.sc); x.drawImage(im, -w / 2, -h, w, h); x.restore(); }
    if (p.hear > .1) { x.strokeStyle = 'rgba(134,230,222,.6)'; x.lineWidth = 3; for (let i = 0; i < 3; i++) { const r = ((this.t * 90 + i * 70) % 210) + 20; x.globalAlpha = (1 - r / 230) * p.hear; x.beginPath(); x.arc(p.x, p.y - 55, r, 0, 7); x.stroke(); } x.globalAlpha = 1; }
    if (this.load.length) this.load.forEach((l, i) => { x.fillStyle = ['#ff8a70', '#ffbd66', '#86e6de', '#c79bff', '#9be27a', '#f7ecd6'][i % 6]; x.fillRect(p.x - 17, p.y - 116 - i * 20, 34, 17); });
  }
}

/* ---------- קטעי שלב ---------- */
const pit = (l, w) => { const x = l.cx; l.cx += w; return x; };
const WALL = 330;
const SEG = {
  run(l, w = 420, t) { const x = l.flat(w); if (t) l.sign(x + 200, -170, t, 300); l.arc(x + 90, -50, 5); },
  hops(l, n = 3) { l.flat(120); l.cp(l.cx - 60); for (let i = 0; i < n; i++) { const x = pit(l, 270), y = i % 2 ? -110 : -45; l.plat(x + 90, y, 150); l.arc(x + 110, y - 60, 3, 50, 15); } pit(l, 100); l.flat(120); },
  /* שיפוט: כרטיס נכון מחזיק, כרטיס רעוע מתפורר */
  judge(l, rows) {
    l.flat(200);
    rows.forEach((r, i) => {
      const g = l.flat(330); l.cp(l.cx - 60); l.sign(g + 150, -215, r[0], 330, 'good'); l.goal(g - 40, () => r[0]);
      const x = pit(l, 520), up = Math.random() < .5, mk = (t, y, bad, why) => l.plat(x + 105, y, 310, { t, h: 60, guess: bad, land(s, L) { if (bad) { if (!(s.die > 0)) { s.die = .32; s.bad = true; sfx('crack'); L.msg(why, null, null, 6.5); } } else if (!s.good) { s.good = true; sfx('ok'); L.burst(s.x + s.w / 2, s.y, 10, '#86e6de'); L.msg(why, null, null, 5.5); } } });
      mk(r[1], up ? -205 : -20, false, r[3]); mk(r[2], up ? -20 : -205, true, r[4]);
    }); l.flat(170); l.cp(l.cx - 90);
  },
  /* יצור רגש: מקשיבים, והוא פותח את הדרך */
  emo(l, id, line, line2, talk) {
    l.last = id;
    const kind = { anger: 'wall', fear: 'dark', sad: 'lift', disap: 'ferry', joy: 'spring', excite: 'spring', frust: 'bridge', shame: 'bridge', envy: 'bridge' }[id], x = l.flat(760); l.cp(x + 60);
    const e = { id, x: x + 470, y: 0, x0: x + 470, y0: -40, a: x + 210, b: x + 700, size: 1.1, ring: 0, line, mood: { fear: 'hover', disap: 'hover' }[id] || 'still', talk }; l.emo.push(e);
    l.goal(x - 60, () => e.ok ? NEXT[id] : `לדבר עם ה${EMO[id].n} שחוסם את הדרך`.replace('שחוסם', EMO_F.has(id) ? 'שחוסמת' : 'שחוסם'), 'emo', 170, 'em_' + id);
    l.obj.push({ x: e.x, y: 0, k: 'emo', r: 150, lbl: 'לדבר', lh: 205, act: o => l.talkTo(e), step(o) { o.x = e.x; o.dis = e.ok || l.muted; } });
    l.sign(l.cx - 60, kind === 'wall' || kind === 'spring' || kind === 'lift' ? -120 : -70, 'חסום. קודם לדבר עם ה' + EMO[id].n, 190, 'warn', () => !e.ok);
    if (kind === 'wall') { const w = l.add({ x: l.cx, y: -WALL, w: 84, h: WALL + 200, k: 'wall' }); l.flat(200); e.tame = () => { e.go = 1; }; e.after = (e, dt) => { if (e.go === 1) { e.x += 620 * dt; if (e.x > w.x - 30) { e.go = 2; w.off = true; l.shake = 1; sfx('crash'); l.burst(w.x + 40, -120, 40, '#9a7b52'); } } else if (e.x < w.x + 180) e.x += 200 * dt; }; }
    if (kind === 'spring' || kind === 'lift') { l.add({ x: l.cx, y: -WALL, w: 90, h: WALL + 200, k: 'wall' }); l.cx += 90; l.flat(260); l.arc(l.cx - 330, -WALL - 60, 4); }
    if (kind === 'spring') e.tame = () => { const sx = x + 640; e.x = sx; e.pad = l.plat(sx - 50, -26, 100, { im: 'p_spring', land(s, L) { L.p.vy = -1420; L.p.sprung = 1; L.p.on = null; sfx('spring'); L.burst(s.x + 50, -30, 12, '#ffd796'); } }); e.after = () => { e.x = sx + 5; e.y = -WALL - 0; e.x = l.p.x > sx ? e.x : e.x; e.y = -2; e.x = sx - 95; }; };
    if (kind === 'lift') e.tame = () => { const s = l.plat(x + 655, 0, 100, { k: 'plat', im: 'p_plat', mv(s) { s.y = -14 - (WALL + 6) * (.5 - .5 * Math.cos(s.mt * 1.1)); } }); e.after = () => { e.x = s.x + 50; e.y = s.y + 92; }; };
    if (kind === 'ferry') { const g = pit(l, 640); l.flat(200); e.y = -40; e.tame = () => { const s = l.plat(g + 10, 0, 130, { mv(s) { s.x = g + 6 + 498 * (.5 - .5 * Math.cos(s.mt * .9)); } }); e.after = () => { e.x = s.x + 65; e.y = s.y + 100; }; }; }
    if (kind === 'bridge' || kind === 'dark') { const g = pit(l, 640); l.flat(200); const D = kind === 'dark' ? { x: x - 20, w: 1640, lit: 0 } : null; if (D) l.dark.push(D); if (kind === 'dark') { e.y = -40; } e.tame = () => { if (D) D.lit = 1; [0, 1, 2].forEach(i => { l.plat(g + 40 + i * 205, i === 1 ? -90 : -30, 150, { im: 'p_glass' }); l.arc(g + 80 + i * 205, i === 1 ? -150 : -90, 2, 60, 0); }); e.x = x + 700; e.y = 0; e.after = null; }; }
  },
  /* דופק: פלטפורמות בקצב הלב. הקשבה מאטה אותו */
  pulse(l, t, n = 4) {
    const x = l.flat(460); l.sign(x + 220, -215, t, 330, 'thought'); l.cp(l.cx - 60); l.obj.push({ x: x + 330, y: 0, k: 'heart', stay: 1, draw(c, o) { const f = (l.bph || 0) % 1, s = 1 + (f < .15 ? .25 : 0); c.save(); c.translate(o.x, -100); c.scale(s, s); c.fillStyle = l.calm > 0 ? '#86e6de' : '#ff6b57'; c.beginPath(); c.moveTo(0, 26); c.bezierCurveTo(-44, -6, -22, -36, 0, -14); c.bezierCurveTo(22, -36, 44, -6, 0, 26); c.fill(); c.restore(); const k = textCard(l.calm > 0 ? 'הלב נרגע' : KEYS('להחזיק {E} ולנשום'), 190, 'plain', 18); c.drawImage(k, o.x - 95, -62, k.lw, k.lh); if (o.h > 0 && l.calm < 1) { c.strokeStyle = '#86e6de'; c.lineWidth = 7; c.beginPath(); c.arc(o.x, -100, 48, -1.57, -1.57 + Math.min(1, o.h / .9) * 6.283); c.stroke(); } }, step(o, w, dt) { if (!l.pm) l.pm = o; if (l.pm === o) l.bph = (l.bph || 0) + w / (l.calm > 0 ? 3.8 : 1.15); if (l.p.hear > .9 && l.p.x > x - 50 && l.p.x < l.end && Math.abs(l.p.x - o.x) < 230) { o.h = (o.h || 0) + dt; if (o.h > .9) { if (l.calm < 1) { l.msg('הלב לא נעלם. הוא רק האט, ועכשיו אפשר לתזמן.'); sfx('tame'); } l.calm = 20; } } else o.h = 0; } });
    for (let i = 0; i < n; i++) { const px = pit(l, 225); l.plat(px + 60, i % 2 ? -70 : -25, 150, { pulse: i % 2 ? .5 : 0, im: 'p_glass' }); l.arc(px + 110, -140, 2, 40, 0); } pit(l, 60); l.flat(160); l.cp(l.cx - 90);
  },
  /* דחפים: בוכנות מהירות. ״רגע״ מאט אותן */
  rush(l, words, alts = []) {
    const x = l.flat(330); l.sign(x + 150, -215, l.abil('delay') ? KEYS('להחזיק {S} ולעבור') : 'הדחפים מהירים', 270, 'good'); l.cp(l.cx - 60);
    words.forEach((t, i) => { const a = l.flat(270); l.obj.push({ x: a + 100, y: 0, t, off: i * .37, k: 'piston', stay: 1, step(o, w) { o.q = ((o.q ?? o.off) + w / .95) % 1; o.dn = o.q < .5 ? 1 : o.q < .6 ? 1 - (o.q - .5) * 10 : o.q > .93 ? (o.q - .93) / .07 : 0; if (o.dn > .8 && !o.sd && Math.abs(l.p.x - o.x) < 500 && l.slow < .5) sfx('piston'); o.sd = o.dn > .8; if (o.dn > .6 && Math.abs(l.p.x - o.x) < 62 && l.p.y > -230) l.hurt(o.x, 14); }, draw(c, o) { const y = -(1 - o.dn) * 215, im = pic('p_piston'); c.fillStyle = '#7a5a2c'; c.fillRect(o.x - 13, y - 900, 26, 700); if (ready(im)) c.drawImage(im, o.x - 64, y - 216, 128, 218); const k = textCard(o.t, 180, 'warn', 19); c.drawImage(k, o.x - 90, -265 - k.lh, k.lw, k.lh); } }); if (alts[i]) { l.sign(a + 215, -118, alts[i], 118, 'good'); } l.arc(a + 195, -45, 2, 40, 0); }); l.flat(200); l.cp(l.cx - 120);
  },
  /* עדשה: שתי נקודות מבט, שני עולמות */
  lens(l, A, B) {
    const x = l.flat(520); l.sign(x + 150, -190, A, 250, 'thought', () => !l.view); l.sign(x + 150, -190, B, 250, 'thought', () => l.view); l.sign(x + 410, -190, KEYS('ללחוץ {Q} כדי להחליף נקודת מבט'), 210, 'good'); l.cp(l.cx - 60);
    for (let i = 0; i < 5; i++) { const g = pit(l, 235); l.plat(g + 65, i % 2 ? -80 : -30, 155, { v: i % 2, im: i % 2 ? 'p_glass' : 'p_plat' }); l.sparks.push({ x: g + 140, y: i % 2 ? -150 : -100, ph: i, v: i % 2 }); } pit(l, 60); l.flat(180); l.cp(l.cx - 100);
  },
  /* סדר אירועים: מדליקים מנורות לפי הסדר */
  seq(l, title, items) {
    const x = l.flat(300 + items.length * 235); l.sign(x + 165, -205, title, 280, 'good'); l.cp(x + 60); let n = 0; const gate = l.add({ x: l.cx - 30, y: -420, w: 60, h: 620, k: 'wall' }), ord = shuffle(items).map(a => a[1]); if (ord.every((v, i) => v === i)) ord.reverse();
    const lamps = ord.map((id, i) => ({ x: x + 420 + i * 235, y: 0, k: 'lamp', r: 60, stay: 1, lbl: 'להדליק', lh: 235, id, act: o => { if (o.on) return; if (o.id === n) { o.on = 1; n++; sfx('ok'); l.burst(o.x, -120, 14, '#ffbd66'); if (n === items.length) { gate.off = true; l.shake = .7; sfx('crash'); l.burst(gate.x + 30, -120, 30, '#9a7b52'); } } else { lamps.forEach(q => q.on = 0); n = 0; sfx('think'); l.msg('משהו קרה לפני זה. מתחילים שוב מההתחלה.'); } }, draw(c, o) { const im = pic(o.on ? 'p_lamp1' : 'p_lamp0'); if (ready(im)) c.drawImage(im, o.x - 34, -130, 68, 132); const k = textCard(items[o.id], 215, o.on ? 'good' : 'plain', 19); c.drawImage(k, o.x - 107, -140 - k.lh, k.lw, k.lh); } })); lamps.forEach(o => l.obj.push(o)); l.flat(170);
  },
  /* עומס: כל משימה מכבידה על הקפיצה */
  pack(l, items, bins) {
    const x = l.flat(240 + items.length * 130); l.sign(x + 130, -200, 'כל ״כן״ מכביד על הקפיצה', 230, 'good'); l.cp(x + 40);
    items.forEach((t, i) => l.obj.push({ x: x + 300 + i * 130, y: 0, k: 'box', step(o) { if (!o.dis && Math.abs(l.p.x - o.x) < 34 && l.p.y > -80) { o.dis = 1; l.load.push(t); sfx('drop'); l.msg('עוד משימה: ' + t, null, null, 2); } }, draw(c, o) { const k = textCard(t, 122, 'warn', 18); c.drawImage(k, o.x - 61, -k.lh - 6, k.lw, k.lh); } }));
    const y = l.flat(200 + bins.length * 250); bins.forEach(([t, r], i) => l.obj.push({ x: y + 170 + i * 250, y: 0, k: 'bin', r: 80, stay: 1, lbl: 'להניח משהו', n: 2, lh: 175, act: o => { if (!l.load.length || !o.n) return l.msg(o.n ? 'אין מה להניח.' : 'כאן כבר מלא.'); PICK('מה להניח כאן?', l.load, k => { l.load.splice(k, 1); o.n--; sfx('ok'); l.msg(r); }); }, draw(c, o) { const im = pic('eq_kit'); if (ready(im)) c.drawImage(im, o.x - 52, -92, 104, 96); const k = textCard(t, 200, 'door', 19); c.drawImage(k, o.x - 100, -100 - k.lh, k.lw, k.lh); } }));
    l.cp(y + 60); l.add({ x: l.cx, y: -180, w: 90, h: 400, k: 'wall' }); l.sign(l.cx - 20, -250, 'עד 2 משימות אפשר לקפוץ מכאן', 250, 'plain', () => l.load.length > 2); l.cx += 90; l.flat(280); l.obj.push({ x: l.cx - 120, y: 0, k: 'x', step(o) { if (l.p.x > o.x) l.load.length = 0; } });
  },
  /* המתג: משתיק את המפריעים, ואיתם גם את הגשר */
  mute(l, start, t) {
    const x = l.flat(900); l.cp(x + 60); l.muted = !!start; l.sign(x + 210, -215, t || 'מתג: להשתיק את כל הרגשות', 260, 'warn');
    l.obj.push({ x: x + 210, y: 0, k: 'lever', r: 70, stay: 1, lbl: 'למשוך', act: () => { l.muted = !l.muted; l.shake = .6; sfx(l.muted ? 'fall' : 'tame'); l.msg(l.muted ? 'שקט. גם הגשר נעלם. הוא היה עשוי משמחה.' : 'הצבעים חוזרים, והגשר איתם.'); }, draw(c, o) { const im = pic('eq_delay'); if (ready(im)) { c.save(); c.translate(o.x, 0); c.scale(l.muted ? -1 : 1, 1); c.drawImage(im, -60, -112, 120, 116); c.restore(); } } });
    ['sad', 'anger'].forEach((id, i) => { const e = { id, x: x + 480 + i * 240, y: 0, x0: 1, a: x + 330, b: x + 860, size: 1, ring: 0, mood: 'still' }; l.emo.push(e); });
    const g = pit(l, 640); [0, 1, 2, 3].forEach(i => l.plat(g + 25 + i * 152, -20 - (i % 2) * 40, 130, { feel: 1, im: 'p_glass' })); l.arc(g + 80, -110, 7, 80, 20); l.sparks.slice(-7).forEach(s => s.feel = 1); l.flat(220); l.cp(l.cx - 120);
  },
  /* דלתות: ההחלטה */
  doors(l, key) {
    const st = findStep(key), q = val(st.q, {}), o = optsOf(st), x = l.flat(330 + o.length * 330); l.doorEnd = 1; l.cp(x + 50); l.sign(x + 170, -225, q, 280, 'good'); const mix = shuffle(o).map(a => a[0]);
    mix.forEach((c, i) => l.obj.push({ x: x + 480 + i * 330, y: 0, k: 'door', t: c.t, tw: 290, r: 85, lbl: 'להיכנס', lh: 60, act: () => { const extra = [has('sim') && c.sum ? ['הסימולטור מראה מה יקרה', c.sum] : 0, has('cast') && c.fc ? ['בעוד חודש', c.fc[2]] : 0].filter(Boolean); ASK(c.t, extra, () => l.finish(c.id)); } })); l.end = l.cx; l.add({ x: l.cx - 10, y: -900, w: 60, h: 1500, k: 'wall' });
  }
};
const NEXT = { anger: 'הקיר נשבר! להמשיך ימינה', fear: 'האור נדלק! לקפוץ על לוחות הזכוכית', sad: 'לעמוד על המעלית ולעלות', disap: 'לעלות על הלוח הזז ולחצות', joy: 'לקפוץ על הקפיץ', excite: 'לקפוץ על הקפיץ', frust: 'לקפוץ על לוחות הזכוכית', shame: 'לקפוץ על לוחות הזכוכית', envy: 'לקפוץ על לוחות הזכוכית' };
const EMO_F = new Set(['disap', 'shame', 'envy', 'joy', 'excite']);
const GOAL = {
  run: 'להמשיך ימינה', hops: 'לקפוץ מלוח ללוח, ימינה', judge: 'לקרוא את השאלה ולקפוץ על התשובה הנכונה', pulse: l => l.calm > 0 ? 'הלב האט. עכשיו לקפוץ על הלוחות' : 'ליד הלב: להחזיק {E} ולנשום לאט', rush: l => l.abil('delay') ? 'להחזיק {S} ולעבור בין הדחפים' : 'לעבור בין הדחפים', lens: 'ללחוץ {Q} כדי לגלות לוחות', seq: 'להדליק את הפנסים לפי הסדר', pack: l => l.load.length > 2 ? 'להניח משימות בארגזים' : 'להמשיך ימינה', mute: l => l.muted ? 'למצוא את המתג וללחוץ {E}' : 'הגשר חזר. להמשיך ימינה', doors: (l, s) => val(findStep(s[1]).q, {})
};
function addSeen(id) { S.emo = S.emo || {}; S.emo[id] = (S.emo[id] || 0) + 1; }

/* ---------- מסך המשחק ---------- */
let HUDmsg = () => { };
function PICK(t, items, fn) { const d = modal(t, el('div.list', {}, ...items.map((x, i) => el('button.chip', { 'data-pick': i, onclick: () => { d.close(); fn(i); } }, x)))); }
function ASK(t, extra, fn) { const d = modal('זו הבחירה שלך?', el('p', { style: 'font-size:1.25em' }, t), ...extra.map(([a, b]) => fbBox(b, a)), el('div.foot', { style: 'margin-top:1rem' }, el('button.btn', { 'data-yes': 1, onclick: () => { d.close(); fn(); } }, 'כן, להיכנס'), el('button.btn.alt', { onclick: () => d.close() }, 'לא, לחשוב עוד'))); }
/* הדרכה: כל פעולה נלמדת בכך שעושים אותה */
const TUT_COLD = [
  [() => TOUCH ? 'לרוץ! ללחוץ על ›' : 'לרוץ! ללחוץ על החץ ימינה', '→', l => l.p.x > 560],
  [() => TOUCH ? 'ללחוץ ״לקפוץ״ מעל הארגז!' : 'רווח כדי לקפוץ מעל הארגז!', 'רווח', l => l.p.x > 1120],
  [() => '', '', () => false]
];
function tutor(l, box) { const TUT = TUT_COLD; l.ti = l.ti || 0; for (let i = TUT.length - 2; i >= l.ti; i--) if (TUT[i][2](l)) { l.ti = i + 1; sfx('ok'); break; } if (box.dataset.i !== String(l.ti)) { box.dataset.i = l.ti; box.hidden = !TUT[l.ti][0](); box.replaceChildren(!TOUCH && el('kbd', {}, TUT[l.ti][1]), el('span', {}, TUT[l.ti][0]())); } }
function playLevel(def, done) {
  Dock(null); mode('clear'); const cv = el('canvas.play', { tabindex: '0', 'aria-label': 'אזור המשחק. חיצים לתנועה, רווח לקפיצה, E להקשבה' }), x = cv.getContext('2d');
  const heat = el('i'), en = el('i'), sp = el('b', {}, '0'), mb = el('div.msg', { hidden: true, 'aria-live': 'polite' }), pw = el('div.pw', { hidden: true }), gm = el('div.gm', {}, img('p_gem'), el('b', {}, '0/3')), hud = el('div.hud', {}, pw, el('div.meter', {}, el('span', {}, 'הצפה'), el('div', {}, heat)), el('div.meter.en', { hidden: true }, el('span', {}, 'רגע'), el('div', {}, en)), el('div.sp', {}, img('p_spark'), sp), gm);
  const goal = el('div.goal', { 'aria-live': 'polite' }), tut = el('div.tut', { hidden: true });
  const root = el('section.game', { 'data-step': 'game' }, cv, hud, goal, mb, tut), pads = el('div.pads'), lv = L = new Level(def, r => { stop = true; L === lv && (L = null); done(r); }); let stop = false, mt = 0, last = 0, acc = 0;
  HUDmsg = (t, who, ex, s) => { mt = s; mb.hidden = false; mb.replaceChildren(...[who ? el('div.mug', {}, faceImg(who, ex || 'n')) : ex && el('div.mug.em2', {}, img(ex)), el('p', {}, t)].filter(Boolean)); };
  const key = (k, v) => { if (v && !lv.k[k]) lv.edge[k] = 1; lv.k[k] = v; };
  const pad = (k, l, c) => { const b = el('button.pad.' + c, { 'aria-label': l, 'data-pad': k }, ['l', 'r'].includes(k) ? el('span.ar', {}, k === 'l' ? '‹' : '›') : l); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); if (k === 'v') lv.edge.v = 1; else key(k, 1); b.classList.add('on'); }); const u = () => { k !== 'v' && key(k, 0); b.classList.remove('on'); }; ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, u)); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
  const act = pad('a', 'לדבר', 'act'); pads.append(el('div.side', {}, pad('l', 'שמאלה', 'mv'), pad('r', 'ימינה', 'mv')), el('div.side', {}, !lv.world && lv.abil('delay') && pad('s', 'רגע', 'ab'), !lv.world && lv.abil('lens') && pad('v', 'עדשה', 'ab'), act, pad('j', 'לקפוץ', 'jmp'))); root.append(pads); mount(root);
  hud.children[2].hidden = lv.world || !lv.abil('delay') || !(def.seg || []).some(s => ['rush', 'boss'].includes(s[0])); hud.children[1].hidden = true; gm.hidden = lv.world;
  const KM = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'j', KeyW: 'j', Space: 'j', KeyE: 'a', Enter: 'a', ArrowDown: 'a', KeyS: 'a', ShiftLeft: 's', ShiftRight: 's', KeyR: 's', KeyQ: 'v', KeyV: 'v' };
  const kd = e => { if (!root.isConnected) return off(); if (document.querySelector('dialog[open]')) return; const k = KM[e.code]; if (!k || (e.target.closest && e.target.closest('#top'))) return; e.preventDefault(); if (e.repeat && (lv.k[k] || !'lr'.includes(k))) return; audioInit(); k === 'v' ? lv.edge.v = 1 : key(k, 1); }, ku = e => { const k = KM[e.code]; k && k !== 'v' && key(k, 0); }, off = () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', () => { for (const k in lv.k) lv.k[k] = 0; });
  let W, H, sc; const size = () => { const r = root.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = r.width * d; cv.height = r.height * d; const s = Math.min(r.height / 700, r.width / (r.width < 700 ? 620 : 820)); W = r.width / s; H = r.height / s; sc = s * d; lv.lift = r.height > r.width ? (pads.offsetHeight + 24) / s : 0; }; size(); new ResizeObserver(size).observe(root);
  const loop = t => {
    if (stop || !root.isConnected) return off(); requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (document.querySelector('dialog[open]')) { for (const k in lv.k) lv.k[k] = 0; } else { acc += dt; while (acc > 1 / 120) { lv.step(1 / 120); acc -= 1 / 120; } if (mt > 0 && (mt -= dt) <= 0) mb.hidden = true; }
    x.setTransform(sc, 0, 0, sc, 0, 0); x.clearRect(0, 0, W, H); lv.draw(x, W, H, sc); heat.style.width = Math.min(100, lv.heat) + '%'; en.style.width = lv.en * 100 + '%'; const n = String(S.sparks || 0); if (sp.textContent !== n) sp.textContent = n; const lb = T(lv.near ? lv.near.lbl : lv.heart ? 'לנשום' : 'לדבר'); if (act.textContent !== lb) act.textContent = lb; act.classList.toggle('hot', !!(lv.near || lv.heart)); hud.children[1].hidden = lv.world || lv.heat < 1; if (pw.dataset.p !== String(lv.pid || '')) { pw.dataset.p = lv.pid || ''; pw.hidden = !lv.pid; lv.pid && pw.replaceChildren(img('em_' + lv.pid), POWER[lv.power].n); } const gg = lv.gems.filter(g => g.got).length + '/3'; if (gm.lastChild.textContent !== gg) gm.lastChild.textContent = gg; const g = lv.now(), gt = g ? T(g.f()) : ''; if (goal.dataset.t !== gt) { goal.dataset.t = gt; goal.replaceChildren(el('b', {}, gt.endsWith('?') ? 'השאלה: ' : 'המטרה: '), gt); } if (def.tut) tutor(lv, tut, def); goal.hidden = !gt || !!(def.tut && (lv.ti || 0) < 2); cv.style.filter = lv.muted ? 'grayscale(1) brightness(.8)' : '';
  }; requestAnimationFrame(loop); cv.focus({ preventScroll: true }); if (def.say) lv.msg(...def.say); return lv;
}
STEP.world = (st, d, next) => { playLevel({ ...st, kind: 'world' }, () => next()); };
STEP.level = (st, d, next) => { (st.brief ? BRIEF : (s, f) => f())(st, () => playLevel(st, r => { if (!r) return next(); const c = findStep(st.key), o = optsOf(c).find(o => o.id === r); d[st.key] = r; S.stats.alt++; save(); const go = val(o.go, d); go ? STEP.talk({ t: 'talk', bg: c.bg, cg: o.cg, lines: go }, d, () => next()) : next(); })); };
