{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let paused = calm.matches, W = innerWidth, H = innerHeight;

/* ---------- motion switch ---------- */
const motionBtns = $$('.motion');
const label = () => motionBtns.forEach(b => b.textContent = paused ? 'Play motion' : 'Pause motion');
motionBtns.forEach(b => b.addEventListener('click', () => { paused = !paused; label(); wake(); })); label();
calm.addEventListener('change', () => { paused = calm.matches; label(); layout(); wake(); });

/* ---------- the photo: same platform by day and by night ---------- */
const NEW = +new Date(2027, 0, 1);
let shift = 0;                                  // "Skip to midnight" moves the clock
const now = () => Date.now() + shift, pad = n => String(n).padStart(2, '0');
const VANISH = [.4677, .494], BOARD = [.4720, .5675]; // arch glass, left clock (fractions of the photo)
const shots = [['#depart', VANISH], ['#arrive', BOARD]].map(([id, aim]) => {
  const el = $(id); return { el, aim, photo: $('.photo', el), floor: $('.floor', el), leds: $$('.led', el), veil: $('.veil', el), sign: $('.sign', el) };
});
// project a w*h box onto four points (homography -> matrix3d)
function quad(w, h, p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p, dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const d = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / d, k = (dx1 * sy - sx * dy1) / d;
  const m = [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map(v => +v.toFixed(9)).join()})`;
}
function layoutShots() {
  for (const s of shots) {
    s.h = $('.shot', s.el).clientHeight; s.stack = matchMedia('(max-aspect-ratio:1/1),(max-width:760px) and (min-height:521px)').matches;
    s.view = s.h - (s.stack ? s.sign.offsetHeight : 0);        // on phones the sign sits under the picture, not on it
    s.w = Math.max(W, s.view * 1.5); s.ph = s.w / 1.5;
    s.x = clamp(W / 2 - s.w * .508, W - s.w, 0); s.y = (s.view - s.ph) * .62;
    Object.assign(s.photo.style, { width: s.w + 'px', height: s.ph + 'px' }); s.photo.style.setProperty('--w', s.w + 'px');
    paint(s);
  }
}
function paint(s) {   // lettering on the platform floor, following its perspective
  const half = clamp(W / s.w * 1176 * .92, 200, 430), top = W < H ? 1238 : 1236, bot = W < H ? 1392 : 1440, cx = 1222, vy = 790;
  const f = y => half * (y - vy) / (bot - vy), pt = (x, y) => [x / 2352 * s.w, y / 1568 * s.ph];
  s.floor.style.transform = quad(s.floor.offsetWidth, s.floor.offsetHeight, [pt(cx - f(top), top), pt(cx + f(top), top), pt(cx + f(bot), bot), pt(cx - f(bot), bot)]);
}
function moveShots() {
  shots.forEach((s, i) => {
    const r = s.el.getBoundingClientRect(); if (r.bottom < -50 || r.top > H + 50) return;
    let t = clamp(-r.top / (r.height - s.h)), z = 1;
    if (!calm.matches) z = i ? Math.exp((1 - ease(clamp(t * 1.25))) * Math.log(Math.max(2, .84 * W / (s.w * .043)))) : Math.exp(t * t * Math.log(15));
    // keep the aim point travelling to the middle of the screen as we zoom
    const k = z === 1 ? 0 : 1 - 1 / z, ax = s.aim[0] * s.w, ay = s.aim[1] * s.ph;
    const X = mix(s.x + ax, W / 2, k), Y = mix(s.y + ay, s.h / 2, k);
    s.photo.style.transform = `translate(${X - ax * z}px,${Y - ay * z}px) scale(${z})`;
    if (i) { const o = calm.matches ? 1 : clamp((t - .5) * 5); s.sign.style.opacity = o; s.sign.style.visibility = o ? 'visible' : 'hidden'; }
    else { s.veil.style.opacity = clamp((t - .72) * 3.6); s.sign.style.opacity = calm.matches ? 1 : clamp(s.stack ? (.5 - t) * 6 : 1 - t * 3.4); }
  });
}
const leftEl = $('#left'), arr = $('#arr'), say = $('#say'), skip = $('#skip'); let wasNew = null;
function tick() {
  const d = new Date(), left = NEW - now(), done = left <= 0;
  shots[0].leds.forEach(l => { l.children[0].textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()); l.children[1].textContent = pad(d.getSeconds()); });
  const s = Math.max(0, Math.ceil(left / 1000)), days = Math.floor(s / 86400), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  shots[1].leds.forEach(l => { l.children[0].textContent = done ? '2027' : days > 3 ? days + 'd' : pad(h) + ':' + pad(m); l.children[1].textContent = done || days > 3 ? '' : pad(s % 60); });
  const u = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  leftEl.textContent = done ? 'All change, please. The next service is 2027, and it calls everywhere.' : `${h ? u(h, 'hour') + ', ' : ''}${h || m ? u(m, 'minute') + ' and ' : ''}${u(s % 60, 'second')} until 2027 on your clock.`;
  if (done !== wasNew) {
    arr.textContent = done ? 'Happy new year.' : '2026 terminates here.'; shots[1].floor.textContent = done ? '2027' : '2026'; paint(shots[1]);
    if (done && wasNew === false) { say.textContent = 'Happy new year. It is 2027.'; if (!paused) finale = 9; }
    wasNew = done;
  }
  skip.textContent = shift ? 'Back to the real clock' : 'Skip to midnight'; skip.hidden = !shift && NEW <= Date.now();
}
skip.addEventListener('click', () => { shift = shift ? 0 : NEW - Date.now() - 5999; say.textContent = shift ? 'Five seconds to midnight.' : ''; tick(); });

/* ---------- fireworks, seen through the glass roof ---------- */
const sky = $('#sky'), sc = sky.getContext('2d'), buf = Object.assign(document.createElement('canvas'), { width: 1200, height: 800 }), bc = buf.getContext('2d');
const glass = new Image(); glass.src = 'img/glass.webp'; const flash = $('.flash');
const HUES = ['255,190,30', '255,74,52', '24,214,180', '255,80,160', '84,140,255', '255,226,160'];
let blooms = [], sparks = [], glow = 0, glowTo = 0, nextBurst = 0, finale = 0;
function burst(x, y, big = 1) {
  const col = HUES[Math.random() * HUES.length | 0], col2 = HUES[Math.random() * HUES.length | 0], n = 190 * big | 0, v = 330 * big, ring = Math.random() < .3;
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, q = ring ? .9 + Math.random() * .1 : Math.sqrt(Math.random()); sparks.push({ x, y, vx: Math.cos(a) * v * q, vy: Math.sin(a) * v * q, life: 1, d: .42 + Math.random() * .4, c: i % 4 ? col : col2, r: 2.8 + Math.random() * 3 }); }
  blooms.push({ x, y, c: col, r: 330 * big, a: 0, age: 0 }); glowTo = Math.min(1, glowTo + .5 * big); if (sparks.length > 2600) sparks.splice(0, sparks.length - 2600);
}
const anywhere = () => burst(260 + Math.random() * 690, 30 + Math.random() * 280, .8 + Math.random() * .7);
function fireworks(dt, t) {
  if (finale > 0) finale -= dt;
  if (t > nextBurst && !paused) { anywhere(); nextBurst = t + (finale > 0 ? .3 : wasNew ? .8 : 1.7) * (.7 + Math.random() * .6); }
  bc.globalCompositeOperation = 'destination-out'; bc.fillStyle = `rgba(0,0,0,${1 - Math.pow(.09, dt)})`; bc.fillRect(0, 0, 1200, 800);
  bc.globalCompositeOperation = 'source-over'; const drag = Math.pow(.28, dt);
  sparks = sparks.filter(p => (p.life -= p.d * dt) > 0);
  for (const p of sparks) { const px = p.x, py = p.y; p.vx *= drag; p.vy = p.vy * drag + 58 * dt; p.x += p.vx * dt; p.y += p.vy * dt; bc.strokeStyle = `rgba(${p.c},${Math.min(1, p.life * 1.6)})`; bc.lineWidth = p.r; bc.lineCap = 'round'; bc.beginPath(); bc.moveTo(px, py); bc.lineTo(p.x, p.y); bc.stroke(); }
  // each burst also tints the panes around it; the tint swells and fades slowly
  sc.globalCompositeOperation = 'source-over'; sc.clearRect(0, 0, 1200, 800);
  blooms = blooms.filter(b => (b.age += dt) < 2.6);
  for (const b of blooms) { const a = Math.min(1, b.age / .35) * Math.pow(1 - b.age / 2.6, 2) * .7, q = sc.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r); q.addColorStop(0, `rgba(${b.c},${a})`); q.addColorStop(1, `rgba(${b.c},0)`); sc.fillStyle = q; sc.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); }
  sc.drawImage(buf, 0, 0);
  if (glass.complete && glass.naturalWidth) { sc.globalCompositeOperation = 'destination-in'; sc.drawImage(glass, 0, 0, 1200, 800); }
  // light spills onto the platform: slow rise, slower fall, so it never strobes
  glowTo *= Math.pow(.3, dt); glow += (glowTo - glow) * Math.min(1, dt * 2.6); flash.style.opacity = (glow * .15).toFixed(3);
}
$('#fire').addEventListener('click', () => { anywhere(); oneShot = 3; wake(); });
shots[1].photo.addEventListener('pointerdown', e => { const r = sky.getBoundingClientRect(); burst((e.clientX - r.left) / r.width * 1200, Math.min(380, (e.clientY - r.top) / r.height * 800), 1.1); oneShot = 3; wake(); });
let oneShot = 0;       // lets a requested firework finish while motion is paused

/* ---------- the ride ---------- */
const ride = $('#ride'), stage = $('.stage'), track = $('.track'), cv = $('#world'), g = cv.getContext('2d'), stops = $$('.stop'), dots = $$('.line a');
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), LOOK = SCENES.look.map(l => l.map(v => typeof v === 'string' ? hex(v) : v));
stops.forEach((s, i) => s.style.setProperty('--ink', SCENES.look[i][5]));
let sw, sh, dpr, pitch, narrow, deck, th, pos = -1, cur = -1, clock = 0;
function layoutRide() {
  sw = stage.clientWidth; sh = stage.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = sw * dpr; cv.height = sh * dpr;
  narrow = matchMedia('(max-aspect-ratio:1/1),(max-width:760px) and (min-height:521px)').matches; pitch = Math.round(sw * (narrow ? 1.15 : 1.25)); track.style.setProperty('--pitch', pitch + 'px');
  deck = sh - (sh < 520 ? 66 : narrow ? 96 : 112); th = clamp(sh * .1, sh < 520 ? 34 : 46, 96); if (narrow) th = Math.min(th, 58);
}
const place = () => {
  const r = ride.getBoundingClientRect(), raw = clamp(-r.top / (r.height - sh)) * 11, i = Math.min(10, Math.floor(raw)), f = raw - i;
  return calm.matches ? Math.round(raw) : i + ease(clamp((f - .24) / .52));     // the train brakes for every stop
};
const lk = (k, p) => { const i = clamp(Math.floor(p), 0, 11), j = Math.min(11, i + 1), f = clamp(p - i), a = LOOK[i][k], b = LOOK[j][k]; return Array.isArray(a) ? `rgb(${a.map((v, n) => mix(v, b[n], f) | 0).join()})` : mix(a, b, f); };
const wave = (x, s) => .5 + .22 * Math.sin(x * .0041 + s) + .16 * Math.sin(x * .0097 + s * 2.3) + .12 * Math.sin(x * .021 + s * 4.1);
function hills(off, base, amp, seed, col) { g.fillStyle = col; g.beginPath(); g.moveTo(0, sh); for (let x = 0; x <= sw + 10; x += 10) g.lineTo(x, base - amp * wave(x + off, seed)); g.lineTo(sw, sh); g.fill(); }
function train(t, night, speed) {
  const u = th, nose = sw * (narrow ? .6 : .47), y = deck, bob = paused ? 0 : Math.sin(t * 9) * Math.min(1, speed * .4), win = night > .4 ? '#ffd76a' : '#16232b';
  g.save(); g.translate(nose, y - bob);
  const len = u * 5.4; for (let k = 0; -k * len + u * 2 > -nose - len; k++) {
    const x = -k * len, x0 = x - len + u * .12;
    g.fillStyle = '#1b1d22'; g.fillRect(x0 + u * .1, -u * .2, len - u * (k ? .3 : .9), u * .12);
    for (const w of [.55, 1.05, len / u - 1.5, len / u - 1]) { g.fillStyle = '#0e1013'; g.beginPath(); g.arc(x0 + w * u, -u * .12, u * .13, 0, 7); g.fill(); g.fillStyle = '#8d959a'; g.beginPath(); g.arc(x0 + w * u, -u * .12, u * .05, 0, 7); g.fill(); }
    g.save(); g.beginPath(); if (k) g.roundRect(x0, -u, len - u * .12, u * .82, u * .08); else { g.moveTo(x0, -u); g.lineTo(-u * 1.5, -u); g.bezierCurveTo(-u * .7, -u, -u * .25, -u * .72, 0, -u * .36); g.quadraticCurveTo(u * .06, -u * .2, -u * .1, -u * .18); g.lineTo(x0, -u * .18); g.closePath(); } g.clip();
    g.fillStyle = '#2b2f7a'; g.fillRect(x0, -u, len + u, u); g.fillStyle = '#8f9aa3'; g.fillRect(x0, -u, len + u, u * .1);
    g.strokeStyle = '#e2438c'; g.lineWidth = u * .06; g.beginPath(); g.moveTo(x0, -u * .24); g.bezierCurveTo(x0 + len * .4, -u * .24, x0 + len * .5, -u * .42, x0 + len, -u * .3); g.stroke(); g.strokeStyle = '#48c4d8'; g.beginPath(); g.moveTo(x0, -u * .32); g.bezierCurveTo(x0 + len * .3, -u * .36, x0 + len * .6, -u * .2, x0 + len, -u * .38); g.stroke();
    if (!k) { g.fillStyle = '#f6c33b'; g.beginPath(); g.moveTo(-u * 1.35, -u); g.quadraticCurveTo(-u * .95, -u * .6, -u * .95, -u * .1); g.lineTo(u, -u * .1); g.lineTo(u, -u); g.fill(); g.fillStyle = night > .4 ? '#3d4a52' : '#16232b'; g.beginPath(); g.moveTo(-u * .92, -u * .9); g.quadraticCurveTo(-u * .5, -u * .82, -u * .22, -u * .55); g.lineTo(-u * .74, -u * .52); g.closePath(); g.fill(); }
    g.fillStyle = win; const n = 7; for (let i = 0; i < n; i++) { const wx = x0 + u * .75 + i * u * .52; if (!k && wx > -u * 1.75) break; g.beginPath(); g.roundRect(wx, -u * .78, u * .38, u * .28, u * .05); g.fill(); }
    g.fillStyle = '#e2438c'; g.fillRect(x0 + u * .22, -u * .8, u * .32, u * .6); g.fillStyle = win; g.fillRect(x0 + u * .3, -u * .74, u * .16, u * .26); g.restore();
  }
  if (night > .2) { const b = g.createLinearGradient(0, 0, u * 6, 0); b.addColorStop(0, `rgba(255,240,190,${.5 * night})`); b.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = b; g.beginPath(); g.moveTo(-u * .06, -u * .32); g.lineTo(u * 6, -u * .75); g.lineTo(u * 6, 0); g.lineTo(-u * .06, -u * .2); g.fill(); }
  g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(-u * .12, -u * .28, u * .06, 0, 7); g.fill(); g.restore();
}
function drawRide(p, t, speed) {
  const off = p * pitch; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = g.createLinearGradient(0, 0, 0, deck); s.addColorStop(0, lk(0, p)); s.addColorStop(.35, lk(0, p)); s.addColorStop(1, lk(1, p)); g.fillStyle = s; g.fillRect(0, 0, sw, sh);
  const stars = lk(8, p), snow = lk(9, p), sea = lk(10, p), night = lk(11, p), ground = deck - th * .3;
  const hush = (x, y) => (narrow ? y < sh * .5 : x < sw * .5 && y < sh * .66) ? .22 : 1;      // keep specks off the words
  if (stars > .02) for (let i = 0; i < 190; i++) { const x = ((SCENES.rnd(i) * sw * 1.2 - off * .04) % (sw * 1.2) + sw * 1.2) % (sw * 1.2), y = SCENES.rnd(i + 99) * ground * .9, r = .6 + SCENES.rnd(i + 3) * 1.3; g.globalAlpha = stars * (.35 + .65 * SCENES.rnd(i + 7)) * hush(x, y); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1;
  hills(off * .35, ground, sh * lk(6, p), 1.7, lk(2, p)); hills(off * .65, ground, sh * lk(7, p), 4.2, lk(3, p)); g.fillStyle = lk(4, p); g.fillRect(0, ground - sh * .012, sw, sh);
  if (sea > .01) { const top = mix(ground, narrow ? sh * .5 : sh * .3, sea); const w = g.createLinearGradient(0, top, 0, ground); w.addColorStop(0, '#7accbcd9'); w.addColorStop(1, '#3f9f9ce6'); g.fillStyle = w; g.beginPath(); g.moveTo(0, sh); for (let x = 0; x <= sw + 12; x += 12) g.lineTo(x, top + Math.sin(x * .02 + t) * 3); g.lineTo(sw, sh); g.fill(); g.fillStyle = `rgba(232,201,138,${sea})`; g.fillRect(0, ground + 4, sw, sh); }
  const S = (narrow ? Math.min(sh * .36, sw * .8) : Math.min(sh * .72, sw * .47)) / 100;
  for (let i = Math.max(0, Math.floor(p) - 1); i <= Math.min(11, Math.ceil(p) + 1); i++) {
    const x = (i - p) * pitch + sw * (narrow ? .5 : .73); if (Math.abs(x - sw / 2) > sw / 2 + Math.max(S * 95, sw)) continue;
    g.save(); g.translate(x, ground + S * 1); g.scale(S, -S); SCENES.draw(g, i, t, (narrow ? .63 : .97) * sw / S, (narrow ? .64 : .51) * sw / S); g.restore();
  }
  if (snow > .02) { g.fillStyle = '#fff'; for (let i = 0; i < 130; i++) { const z = .4 + SCENES.rnd(i + 5); const x = ((SCENES.rnd(i) * sw * 1.3 + Math.sin(t * .6 + i) * 14 - off * z * .9) % (sw * 1.2) + sw * 1.2) % (sw * 1.2) - 20, y = (SCENES.rnd(i + 40) * sh + t * 34 * z) % deck; g.globalAlpha = snow * .8 * hush(x, y); g.beginPath(); g.arc(x, y, 1 + z * 1.4, 0, 7); g.fill(); } g.globalAlpha = 1; }
  // viaduct
  const brick = night > .5 ? '#6b3529' : '#8c4a38', dark = night > .5 ? '#2c1713' : '#4e281f', aw = narrow ? 74 : 104;
  train(t, night, speed);
  g.fillStyle = brick; g.fillRect(0, deck, sw, sh); g.fillStyle = '#d8c3a0'; g.fillRect(0, deck, sw, 5); g.fillStyle = dark; g.fillRect(0, deck + 5, sw, 3);
  const ah = sh - 54 - deck - 14; if (ah > 12) for (let x = -(off % aw) - aw; x < sw + aw; x += aw) { g.fillStyle = dark; g.beginPath(); g.moveTo(x + 9, sh - 54); g.lineTo(x + 9, deck + 14 + ah * .75); g.ellipse(x + aw / 2, deck + 14 + ah * .75, aw / 2 - 9, ah * .75, 0, Math.PI, 0); g.lineTo(x + aw - 9, sh - 54); g.fill(); }
  g.fillStyle = '#5b2c22'; g.fillRect(0, sh - 54, sw, 54);
}
const go = i => { const r = ride.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + i / 11 * (r.height - sh) + (i ? 0 : 2), behavior: calm.matches ? 'auto' : 'smooth' }); };
dots.forEach((d, i) => d.addEventListener('click', e => { e.preventDefault(); go(i); }));
addEventListener('keydown', e => { if (!/^Arrow(Left|Right)$/.test(e.key) || e.altKey || e.metaKey || e.ctrlKey) return; const r = ride.getBoundingClientRect(); if (r.top > 2 || r.bottom < H - 2) return; e.preventDefault(); go(clamp(Math.round(place()) + (e.key === 'ArrowRight' ? 1 : -1), 0, 11)); });

/* ---------- one light per person ---------- */
function lights() {
  $$('#lost canvas').forEach(c => {
    const n = +c.dataset.n, w = c.clientWidth, cell = w < 420 ? 4.6 : clamp(w / 95, 5, 8), cols = Math.floor(w / cell), h = Math.ceil(n / cols) * cell, k = Math.min(devicePixelRatio || 1, 2), x = c.getContext('2d');
    c.width = w * k; c.height = h * k; c.style.height = h + 'px'; x.scale(k, k);
    for (let i = 0; i < n; i++) { x.fillStyle = `rgba(255,${205 + SCENES.rnd(i) * 35 | 0},${130 + SCENES.rnd(i + 9) * 60 | 0},${.45 + SCENES.rnd(i + 4) * .55})`; x.beginPath(); x.arc((i % cols + .5) * cell, (Math.floor(i / cols) + .5) * cell, cell * .27, 0, 7); x.fill(); }
  });
}

/* ---------- loop: runs only while something on screen needs it ---------- */
let on = { ride: false, arrive: false }, raf = 0, last = 0, dirty = true;
function frame(ms) {
  raf = 0; const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; if (!paused) clock += dt; if (oneShot > 0) oneShot -= dt;
  if (dirty) moveShots();
  if (on.ride) {
    const p = place(), sp = Math.abs(p - pos) * pitch;
    if (dirty || !paused) { drawRide(p, clock, sp); track.style.transform = `translate3d(${-p * pitch}px,0,0)`; pos = p; }
    const n = Math.round(p); if (n !== cur) { dots.forEach((d, i) => i === n ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current')); cur = n; }
  }
  if (on.arrive && (!paused || oneShot > 0)) fireworks(dt, ms / 1000);
  dirty = false; if ((on.ride && !paused) || (on.arrive && (!paused || oneShot > 0))) raf = requestAnimationFrame(frame);
}
function wake() { dirty = true; raf ||= requestAnimationFrame(frame); }
function layout() { W = document.documentElement.clientWidth; H = innerHeight; layoutShots(); layoutRide(); lights(); wake(); }
const seen = new IntersectionObserver(es => { es.forEach(e => on[e.target.id] = e.isIntersecting); wake(); }); seen.observe(ride); seen.observe($('#arrive'));
addEventListener('scroll', wake, { passive: true }); let lw = 0, lh = 0;
addEventListener('resize', () => { if (innerWidth === lw && Math.abs(innerHeight - lh) < 1) return; lw = innerWidth; lh = innerHeight; layout(); });
layout(); tick(); setInterval(tick, 250); document.fonts?.ready.then(layout);
}
