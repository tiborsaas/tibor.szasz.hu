const $ = id => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, f) => a + (b - a) * f;
const smooth = (a, b, x) => { const f = clamp((x - a) / (b - a)); return f * f * (3 - 2 * f); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, f) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], f)))})`; };

/* ---------- the timetable, in viewport heights of scroll ---------- */
const BOARDING = 1.9, STEP = 1.15, TUNNEL = 1.5, ARRIVE = 1.7, HOLD = .5;
const TRAVEL = STEP * 11 + .5;
const TOTAL = BOARDING + TRAVEL + TUNNEL + ARRIVE + HOLD;

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reduce.matches;

/* ---------- the landscape ---------- */
// ridge/hills/etc return a height 0..1 for a distance x measured in window widths
const wave = (x, a, b, c) => .5 + .25 * Math.sin(x * a) + .15 * Math.sin(x * b + 1.7) + .1 * Math.sin(x * c + 4);
const tri = x => Math.abs(((x % 1) + 1) % 1 - .5) * 2;
const LAND = {
  sea: () => 0,
  flat: x => .12 + .05 * wave(x, 5, 11, 17),
  hills: x => .15 + .5 * wave(x, 3.1, 7.3, 12),
  dunes: x => .1 + .3 * wave(x, 2.2, 4.9, 9),
  alps: x => .3 + .7 * (.62 * tri(x * 1.3) + .25 * tri(x * 3.7 + .3) + .13 * tri(x * 9.1)),
  city: x => { const i = Math.floor(x * 26); return .14 + .42 * hash(i) * (.5 + .5 * hash(Math.floor(i / 5) + 90)); },
  pines: x => .2 + .16 * tri(x * 24) + .12 * tri(x * 15.3 + .2) + .1 * wave(x, 4, 9, 13),
};
const M = [
  { sky: ['#6f93b8', '#f3cdb4'], far: '#a9bccb', mid: '#dfe6ea', near: '#f7f6f1', post: '#33445c', paper: '#e6ecef', land: ['alps', 'hills', 'dunes'] },
  { sky: ['#2f74b5', '#cfe4ee'], far: '#eef4f7', mid: '#8fb2cc', near: '#ffffff', post: '#1f3d5c', paper: '#f6e7b4', land: ['alps', 'alps', 'hills'] },
  { sky: ['#e39a4c', '#f6d9a0'], far: '#c97a45', mid: '#2c5a68', near: '#1f4450', post: '#1a2a30', paper: '#f3d3a3', land: ['dunes', 'sea', 'sea'] },
  { sky: ['#0f1636', '#3d4f8f'], far: '#2a3a6e', mid: '#1d2a52', near: '#121b38', post: '#0a0f22', paper: '#dcdfec', land: ['hills', 'flat', 'flat'] },
  { sky: ['#3a1556', '#e0567f'], far: '#7a2c72', mid: '#4d1c5e', near: '#2c0f3d', post: '#1b0828', paper: '#f7cfd8', land: ['hills', 'city', 'flat'] },
  { sky: ['#f0a23f', '#fbe3a8'], far: '#df8452', mid: '#b4553b', near: '#7c3430', post: '#46202a', paper: '#fbe2ae', land: ['hills', 'city', 'city'] },
  { sky: ['#3c9bd0', '#c3e8ea'], far: '#5fae7c', mid: '#2f8a57', near: '#1d6a42', post: '#103a2c', paper: '#cfe9d2', land: ['hills', 'hills', 'flat'] },
  { sky: ['#141733', '#e88a4a'], far: '#54375a', mid: '#38264a', near: '#201832', post: '#0e0b1a', paper: '#f2cfa6', land: ['hills', 'dunes', 'dunes'] },
  { sky: ['#7fb0a0', '#e9ecc8'], far: '#5d9484', mid: '#2f6b57', near: '#17463a', post: '#0c2822', paper: '#dbe6bd', land: ['alps', 'pines', 'pines'] },
  { sky: ['#d9825a', '#f8dcae'], far: '#c2683f', mid: '#8f3f2a', near: '#5a2620', post: '#331614', paper: '#f4cfa8', land: ['hills', 'hills', 'dunes'] },
  { sky: ['#0a0d22', '#27406b'], far: '#1f3157', mid: '#17233f', near: '#0e1629', post: '#070b16', paper: '#e9d59c', land: ['hills', 'flat', 'flat'] },
  { sky: ['#0d1030', '#5b4a7d'], far: '#34305e', mid: '#211f45', near: '#13122c', post: '#090818', paper: '#f1e7d0', land: ['city', 'city', 'flat'] },
];
const LAYERS = [{ k: 1, y: .80, h: .34, key: 'far' }, { k: 1.45, y: .88, h: .28, key: 'mid' }, { k: 2.1, y: .97, h: .16, key: 'near' }];
const at = u => { const c = clamp(u, 0, 11), i = Math.min(10, Math.floor(c)); return [i, smooth(.42, .58, c - i)]; };
const tone = (u, key) => { const [i, f] = at(u); return mix(M[i][key], M[i + 1][key], f); };

const scene = $('scene'), sc = scene.getContext('2d');
let W = 0, H = 0, dpr = 1, disc = { x: 0, y: 0, r: 0 };
const pointer = [0, 0];

const grain = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 180; const x = c.getContext('2d'), d = x.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 26; }
  x.putImageData(d, 0, 0); return c;
})();

function terrain(L, li, pos) {
  const c = sc, base = L.y * H;
  c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= W + 3; x += 3) {
    const u = pos + (x / W - .5) / L.k, [i, f] = at(u), X = u * L.k + li * 7.7;
    c.lineTo(x, base - lerp(LAND[M[i].land[li]](X), LAND[M[i + 1].land[li]](X), f) * L.h * H);
  }
  c.lineTo(W + 3, H); c.closePath();
  const g = c.createLinearGradient(0, 0, W, 0);
  for (let s = 0; s <= 16; s++) g.addColorStop(s / 16, tone(pos + (s / 16 - .5) / L.k, L.key));
  c.fillStyle = g; c.fill();
}

/* landmarks: drawn at the origin on the ground, u = scene height */
const LANDMARKS = {
  0: [[.2, 1, (c, u) => { for (let i = 0; i < 9; i++) pine(c, (i - 4) * u * .085 + hash(i) * u * .04, 0, u * (.16 + hash(i + 2) * .13), '#2f5560', '#f4f6f6'); cabin(c, u * .63, u); }]],
  1: [[.5, 1, (c, u, t) => {
    c.strokeStyle = '#1f3d5c'; c.lineWidth = 2; const y0 = -u * .5, x0 = -W * .7, x1 = W * .7;
    for (const x of [-.52, 0, .52]) { c.fillStyle = '#1f3d5c'; poly(c, [[x * W - u * .012, -u * .53], [x * W + u * .012, -u * .53], [x * W + u * .03, u * .1], [x * W - u * .03, u * .1]], '#1f3d5c'); c.fillRect(x * W - u * .06, -u * .53, u * .12, u * .02); }
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0); c.stroke();
    for (let i = 0; i < 7; i++) { const x = ((i / 7 + t * .012) % 1) * (x1 - x0) + x0; c.fillStyle = '#1f3d5c'; c.fillRect(x - 1.5, y0, 3, u * .06); c.fillStyle = i % 2 ? '#d5442b' : '#f0b429'; c.beginPath(); c.roundRect(x - u * .05, y0 + u * .06, u * .1, u * .075, u * .02); c.fill(); c.fillStyle = '#dcebf2'; c.fillRect(x - u * .035, y0 + u * .075, u * .07, u * .025); }
  }]],
  2: [[.24, .8, (c, u) => tanker(c, u * .55, '#7d2419')], [.86, .95, (c, u) => tanker(c, u * .85, '#1a2a30')], [.5, .62, (c, u) => { c.translate(0, -u * .06); tanker(c, u * .3, '#8c5340'); }]],
  3: [[.2, 1.05, (c, u) => { gantry(c, u, '#0a0f22', '#e8e4d8'); }], [.92, 1.3, (c, u) => { for (const x of [-.12, .1, .25]) palm(c, x * u, u * (.3 + x * .3), '#0a0f22'); }]],
  4: [[.22, .95, (c, u, t) => {
    const R = u * .27, y = -u * .34; c.strokeStyle = '#ffcf6b'; c.lineWidth = Math.max(2, u * .008); poly(c, [[-u * .13, 0], [0, y], [u * .13, 0], [u * .1, 0], [0, y + u * .06], [-u * .1, 0]], '#1b0828');
    c.save(); c.translate(0, y); circle(c, 0, 0, R); c.stroke(); circle(c, 0, 0, R * .9); c.lineWidth *= .5; c.stroke();
    for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + t * .06, x = Math.cos(a) * R, z = Math.sin(a) * R; c.beginPath(); c.moveTo(0, 0); c.lineTo(x, z); c.stroke(); c.fillStyle = '#c8321f'; c.fillRect(x - u * .02, z, u * .04, u * .03); }
    c.restore();
  }]],
  5: [[.24, .95, (c, u) => {
    const spire = (x, h, w, f) => { c.beginPath(); c.moveTo((x - w) * u, 0); c.bezierCurveTo((x - w) * u, -h * .55 * u, (x - w * .35) * u, -h * .9 * u, x * u, -h * u); c.bezierCurveTo((x + w * .35) * u, -h * .9 * u, (x + w) * u, -h * .55 * u, (x + w) * u, 0); c.fillStyle = f; c.fill(); for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(251,227,168,.55)'; c.fillRect((x - w * .28) * u, -h * (.16 + i * .068) * u, w * .16 * u, h * .034 * u); c.fillRect((x + w * .1) * u, -h * (.16 + i * .068) * u, w * .16 * u, h * .034 * u); } };
    spire(-.2, .42, .05, '#a04a3a'); spire(.2, .42, .05, '#a04a3a'); spire(-.1, .5, .05, '#8c3d35'); spire(.1, .5, .05, '#8c3d35'); spire(0, .66, .075, '#6e2d2f');
    c.fillStyle = '#fff6da'; c.fillRect(-u * .008, -u * .74, u * .016, u * .09); c.fillRect(-u * .03, -u * .715, u * .06, u * .016);
    for (const x of [-.2, -.1, .1, .2]) star(c, x * u, -u * (Math.abs(x) > .15 ? .435 : .515), u * .018, '#f6c040');
    c.fillStyle = '#5c2629'; c.fillRect(-u * .26, -u * .13, u * .52, u * .14);
  }]],
  6: [[.22, 1, (c, u) => {
    const w = u * .46; for (const x of [-.44, .44]) { c.fillStyle = '#e9f3ec'; c.fillRect(x * u - u * .006, -u * .46, u * .012, u * .46); c.fillRect(x * u - u * .05, -u * .5, u * .1, u * .05); for (let i = 0; i < 4; i++) dot(c, x * u + (i - 1.5) * u * .024, -u * .475, u * .008, '#ffd34d'); }
    c.beginPath(); c.moveTo(-w, -u * .23); c.quadraticCurveTo(0, -u * .33, w, -u * .23); c.lineTo(w * .86, 0); c.lineTo(-w * .86, 0); c.closePath(); c.fillStyle = '#f4efe0'; c.fill();
    c.beginPath(); c.ellipse(0, -u * .23, w, u * .05, 0, 0, TAU); c.fillStyle = '#c8321f'; c.fill(); c.beginPath(); c.ellipse(0, -u * .222, w * .84, u * .032, 0, 0, TAU); c.fillStyle = '#46b06a'; c.fill();
    c.fillStyle = '#1d6a42'; for (let i = -5; i <= 5; i++) c.fillRect(i * u * .07 - u * .006, -u * .16, u * .012, u * .16);
  }]],
  7: [[.2, .95, (c, u, t) => { windmill(c, -u * .16, u * .75, t); windmill(c, u * .2, u, t + 2); }], [.6, 1.6, (c, u) => { for (let i = 0; i < 13; i++) watcher(c, (i - 6) * u * .115 + hash(i) * u * .05, u * .075, i); }]],
  8: [[.22, 1.2, (c, u) => { for (let i = 0; i < 5; i++) fern(c, (i - 2) * u * .17, u * (.32 + hash(i + 7) * .24), '#0f3a2f'); }]],
  9: [[.22, 1, (c, u) => { for (let i = 0; i < 8; i++) { const h = u * (.3 + hash(i + 3) * .22), x = (i - 3.5) * u * .105; c.fillStyle = '#331614'; c.fillRect(x - u * .005, -h * .3, u * .01, h * .3); c.beginPath(); c.ellipse(x, -h * .55, u * .038, h * .46, 0, 0, TAU); c.fillStyle = ['#e0912f', '#c9552b', '#f0b64a'][i % 3]; c.fill(); } }]],
  10: [[.17, 1, (c, u) => dish(c, u * .5)], [.36, .85, (c, u) => dish(c, u * .32)], [.93, .92, (c, u) => dish(c, u * .36)]],
  11: [[.2, 1, (c, u) => { gantry(c, u * 1.15, '#090818', '#d5d8e4', true); }]],
};
function pine(c, x, y, h, f, snow) { for (let i = 0; i < 3; i++) { const w = h * (.2 + i * .09), t = y - h + i * h * .24; poly(c, [[x, t], [x + w, t + h * .42], [x - w, t + h * .42]], f); poly(c, [[x, t], [x + w * .55, t + h * .23], [x + w * .15, t + h * .17], [x - w * .1, t + h * .25], [x - w * .5, t + h * .21]], snow); } c.fillStyle = f; c.fillRect(x - h * .03, y - h * .12, h * .06, h * .14); }
function cabin(c, x, u) { c.fillStyle = '#6b3b2c'; c.fillRect(x - u * .08, -u * .09, u * .16, u * .11); poly(c, [[x - u * .11, -u * .08], [x, -u * .18], [x + u * .11, -u * .08]], '#fbfbf8'); c.fillStyle = '#ffc44d'; c.fillRect(x - u * .045, -u * .06, u * .03, u * .035); c.fillRect(x + u * .015, -u * .06, u * .03, u * .035); }
function tanker(c, u, f) { poly(c, [[-u * .5, -u * .09], [u * .5, -u * .1], [u * .44, u * .02], [-u * .47, u * .02]], f); c.fillStyle = f; c.fillRect(-u * .44, -u * .24, u * .11, u * .16); c.fillRect(-u * .4, -u * .3, u * .035, u * .08); for (let i = 0; i < 5; i++) c.fillRect(-u * .24 + i * u * .13, -u * .12, u * .07, u * .04); c.fillRect(u * .05, -u * .19, u * .008, u * .1); c.fillStyle = '#f6d9a0'; c.fillRect(-u * .42, -u * .21, u * .07, u * .018); c.fillStyle = 'rgba(246,217,160,.45)'; for (let i = 0; i < 3; i++) c.fillRect(-u * (.4 - i * .1), u * (.045 + i * .028), u * (.8 - i * .2), u * .007); }
function gantry(c, u, f, ship, arms) {
  c.strokeStyle = f; c.lineWidth = Math.max(1.5, u * .007); const x = -u * .1, w = u * .07, h = u * .6; c.strokeRect(x - w, -h, w, h);
  for (let i = 0; i < 9; i++) { const y = -h + i * h / 9; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x, y + h / 9); c.moveTo(x, y); c.lineTo(x - w, y + h / 9); c.stroke(); }
  const top = arms ? -u * .6 : -u * .47, bot = arms ? -u * .2 : -u * .03, r = u * (arms ? .036 : .025);
  c.beginPath(); c.moveTo(-r, bot); c.lineTo(-r, top + u * .08); c.quadraticCurveTo(-r, top + u * .02, 0, top); c.quadraticCurveTo(r, top + u * .02, r, top + u * .08); c.lineTo(r, bot); c.closePath(); c.fillStyle = ship; c.fill();
  if (arms) { poly(c, [[-r, bot], [-r * 1.8, bot], [-r, bot - u * .09]], '#8d90a6'); poly(c, [[r, bot], [r * 1.8, bot], [r, bot - u * .09]], '#8d90a6'); c.fillStyle = '#c8321f'; c.fillRect(x, top + u * .11, u * .19, u * .022); }
  else { c.fillStyle = '#d5722b'; c.fillRect(-r, -u * .3, r * 2, u * .27); c.fillStyle = ship; c.fillRect(-r * 1.9, -u * .24, r * .8, u * .21); c.fillRect(r * 1.1, -u * .24, r * .8, u * .21); c.fillStyle = f; c.fillRect(x, -u * .36, u * .08, u * .012); }
  c.fillStyle = f; c.fillRect(-u * .24, -u * .03, u * .4, u * .06);
}
function palm(c, x, h, f) { c.strokeStyle = f; c.lineWidth = h * .035; c.beginPath(); c.moveTo(x, h * .1); c.quadraticCurveTo(x + h * .06, -h * .5, x, -h); c.stroke(); for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6; c.beginPath(); c.moveTo(x, -h); c.quadraticCurveTo(x + Math.cos(a) * h * .25, -h + Math.sin(a) * h * .28, x + Math.cos(a) * h * .4, -h + Math.sin(a) * h * .12 + h * .14); c.lineWidth = h * .03; c.stroke(); } }
function windmill(c, x, u, t) { poly(c, [[x - u * .06, 0], [x - u * .045, -u * .24], [x + u * .045, -u * .24], [x + u * .06, 0]], '#e6d3bd'); poly(c, [[x - u * .055, -u * .235], [x, -u * .32], [x + u * .055, -u * .235]], '#0e0b1a'); c.fillStyle = '#0e0b1a'; c.fillRect(x - u * .012, -u * .06, u * .024, u * .06); c.save(); c.translate(x, -u * .25); c.rotate(t * .25); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.fillStyle = '#0e0b1a'; c.fillRect(-u * .004, 0, u * .008, u * .21); c.fillStyle = 'rgba(242,207,166,.85)'; c.fillRect(u * .004, u * .05, u * .038, u * .155); } c.restore(); }
function watcher(c, x, h, i) { c.fillStyle = '#0e0b1a'; if (i % 3 === 1) { poly(c, [[x - h * .45, 0], [x - h * .3, -h * .1], [x + h * .25, -h * .16], [x + h * .55, -h * .7], [x + h * .68, -h * .66], [x + h * .4, -h * .04], [x + h * .5, h * .2], [x - h * .45, h * .2]], '#0e0b1a'); dot(c, x + h * .42, -h * .8, h * .15, '#0e0b1a'); } else { c.beginPath(); c.roundRect(x - h * .16, -h * .75, h * .32, h, h * .1); c.fill(); dot(c, x + h * .03, -h * .92, h * .15, '#0e0b1a'); if (i % 3 === 2) { c.save(); c.translate(x, -h * .62); c.rotate(-.9); c.fillRect(0, 0, h * .4, h * .09); c.restore(); } } }
function fern(c, x, h, f) { c.strokeStyle = f; c.fillStyle = f; c.fillRect(x - h * .025, -h, h * .05, h * 1.2); for (let i = 0; i < 9; i++) { const a = -Math.PI * 1.08 + i * Math.PI * 1.16 / 8, ex = x + Math.cos(a) * h * .42, ey = -h + Math.sin(a) * h * .2 + h * .12; c.beginPath(); c.moveTo(x, -h); c.quadraticCurveTo(x + Math.cos(a) * h * .26, -h + Math.sin(a) * h * .32 - h * .05, ex, ey); c.quadraticCurveTo(x + Math.cos(a) * h * .2, -h + Math.sin(a) * h * .16, x, -h + h * .03); c.fill(); } }
function dish(c, u) { poly(c, [[-u * .14, u * .04], [-u * .02, -u * .4], [u * .02, -u * .4], [u * .14, u * .04], [u * .1, u * .04], [0, -u * .28], [-u * .1, u * .04]], '#8896b5'); c.save(); c.translate(0, -u * .46); c.rotate(.62); c.beginPath(); c.moveTo(-u * .42, 0); c.quadraticCurveTo(0, u * .34, u * .42, 0); c.closePath(); c.fillStyle = '#c9d2e4'; c.fill(); c.beginPath(); c.ellipse(0, 0, u * .42, u * .075, 0, 0, TAU); c.fillStyle = '#f0f2f7'; c.fill(); c.strokeStyle = '#8896b5'; c.lineWidth = u * .012; c.beginPath(); c.moveTo(-u * .24, 0); c.lineTo(0, -u * .3); c.lineTo(u * .24, 0); c.stroke(); dot(c, 0, -u * .3, u * .028, '#c8321f'); c.restore(); }

function weather(pos, t) {
  const c = sc, w = m => smooth(.75, .15, Math.abs(pos - m));
  let a = Math.max(w(3), w(7) * .5, w(10), w(11) * .8);           // stars
  if (a > 0) for (let i = 0; i < 130; i++) { c.globalAlpha = a * (.35 + .65 * hash(i + 5)); dot(c, ((hash(i) - pos * .06) % 1 + 1) % 1 * W, hash(i + 40) * H * .68, .6 + hash(i + 80) * 1.5, '#fff'); }
  c.globalAlpha = 1;
  if (w(4) > 0) for (let i = 0; i < 5; i++) {                     // stage lights
    const x = W * (.08 + i * .21), s = Math.sin(t * .35 + i * 1.6) * .3; c.globalAlpha = .13 * w(4);
    poly(c, [[x, H], [x + (s - .09) * H * 1.3, -10], [x + (s + .09) * H * 1.3, -10]], i % 2 ? '#ffd36b' : '#ffb3d0');
  }
  c.globalAlpha = 1;
}
function falling(pos, t) {
  const c = sc, snow = smooth(1.1, .2, pos), leaf = smooth(.7, .15, Math.abs(pos - 9));
  if (snow > 0) for (let i = 0; i < 90; i++) { const z = .4 + hash(i + 9); c.globalAlpha = snow * .9; dot(c, ((hash(i) - pos * z * 1.4 + Math.sin(t * .4 + i) * .01) % 1 + 1) % 1 * W, (hash(i + 20) + t * .035 * z) % 1 * H, z * 2.1, '#fff'); }
  if (leaf > 0) for (let i = 0; i < 34; i++) { const z = .5 + hash(i + 9); c.save(); c.globalAlpha = leaf; c.translate(((hash(i) - pos * z * 1.6 + Math.sin(t * .7 + i) * .03) % 1 + 1) % 1 * W, (hash(i + 20) + t * .05 * z) % 1 * H); c.rotate(t * z + i); c.beginPath(); c.ellipse(0, 0, 7 * z, 3 * z, 0, 0, TAU); c.fillStyle = ['#c9552b', '#f0b64a', '#8f3f2a'][i % 3]; c.fill(); c.restore(); }
  c.globalAlpha = 1;
}

function drawScene(pos, t) {
  const c = sc; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const i = Math.min(10, Math.floor(pos)), f = smooth(.2, .8, pos - i), g = c.createLinearGradient(0, 0, 0, H * .86);
  g.addColorStop(0, mix(M[i].sky[0], M[i + 1].sky[0], f)); g.addColorStop(1, mix(M[i].sky[1], M[i + 1].sky[1], f));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  weather(pos, t);

  // the disc flips like a coin between months
  const n = Math.round(pos), ff = pos - n + .5, turn = Math.abs(Math.sin(clamp((ff < .5 ? ff : 1 - ff) / .2) * Math.PI / 2));
  c.save(); c.translate(disc.x, disc.y); c.scale(Math.max(turn, .02), 1); DISCS[clamp(n, 0, 11)](c, disc.r, t, pointer); c.restore(); c.globalAlpha = 1;

  LAYERS.forEach((L, li) => {
    terrain(L, li, pos);
    if (li > 1) return;
    for (const m of [i - 1, i, i + 1, i + 2]) for (const [x, k, fn] of LANDMARKS[m] || []) {
      const front = k >= .9; if (front !== (li === 1)) continue;
      const sx = (m - pos) * k * 1.25 * W + x * W; if (sx < -W * .8 || sx > W * 1.8) continue;
      const u = Math.min(H, W * .72); c.save(); c.translate(sx, (li ? .885 : .8) * H); fn(c, u, t); c.restore();
    }
  });
  // posts and wires beside the track
  c.fillStyle = c.strokeStyle = tone(pos, 'post');
  const gap = Math.max(W * .62, 460), park = W > 700 ? .405 * W : .1 * W, off = (pos * 7 % 1) * gap, py = H * .16;   // whole gaps per month, so no post parks on the disc
  for (let x = park - off - gap; x < W + gap; x += gap) {
    c.fillRect(x, py, 9, H); c.fillRect(x - 34, py + 12, 77, 6);
    c.lineWidth = 1.6; for (const d of [-30, 38]) { c.beginPath(); c.moveTo(x + d, py + 12); c.quadraticCurveTo(x + d + gap / 2, py + 12 + H * .07, x + d + gap, py + 12); c.stroke(); }
  }
  falling(pos, t);
  c.globalAlpha = .55; c.fillStyle = c.createPattern(grain, 'repeat'); c.fillRect(0, 0, W, H); c.globalAlpha = 1;
}

/* ---------- the station ---------- */
const photo = $('photo'), pc = photo.getContext('2d'), light = document.createElement('canvas'), lc = light.getContext('2d');
const img = new Image(); img.src = 'assets/kings-cross.jpg';
let VW = 0, VH = 0;
const BOARD6 = [1315.5, 909], BOARD7 = [1133.5, 909], ARCH = [1112, 800];

// 5x7 dot matrix
const GLYPH = { 0: '0e11131519110e', 1: '040c040404040e', 2: '0e11010204081f', 3: '1f02040201110e', 4: '02060a121f0202', 5: '1f101e0101110e', 6: '0608101e11110e', 7: '1f010204080808', 8: '0e11110e11110e', 9: '0e11110f01020c', ':': '000c0c000c0c00', ' ': '00000000000000', D: '1c12111111121c', E: '1f10101e10101f', P: '1e11111e101010', A: '0e11111f111111', R: '1e11111e141211', T: '1f040404040404', O: '0e11111111110e', N: '11191513111111', I: '0e04040404040e', M: '111b1515111111' };
const pad = n => String(n).padStart(2, '0');
const MIDNIGHT = new Date(2027, 0, 1);
function clock() {
  const d = new Date(), left = Math.max(0, Math.ceil((MIDNIGHT - d) / 1000)), h = Math.floor(left / 3600);
  return { left, h, m: Math.floor(left / 60) % 60, s: left % 60, now: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` };
}
function board(c, [cx, cy], lines, S) {
  c.fillStyle = '#0b0c10'; c.fillRect(cx - 48, cy - 21.5, 96, 43);
  const q = 1.86, col = 48;
  c.fillStyle = '#ffc44d';
  lines.forEach((s, row) => [...s].forEach((ch, i) => {
    const g = GLYPH[ch] || GLYPH[' '], x0 = cx - (s.length * 6 - 1) * q / 2 + i * 6 * q, y0 = cy - 17.2 + row * 10.6 * q;
    for (let y = 0; y < 7; y++) { const bits = parseInt(g.substr(y * 2, 2), 16); for (let x = 0; x < 5; x++) if (bits >> (4 - x) & 1) { const px = x0 + x * q, py = y0 + y * q; if (S > 3) { c.beginPath(); c.arc(px + q / 2, py + q / 2, q * .43, 0, TAU); c.fill(); } else c.fillRect(px, py, q, q); } }
  }));
}

/* fireworks live in photo coordinates; the photo is multiplied by their light,
   so they only show through the glass and the ironwork stays in front */
let bursts = [], nextBurst = 0;
const HUES = [[255, 196, 90], [255, 120, 92], [150, 220, 235], [255, 236, 200], [240, 130, 190]];
function burst(x, y, big = 1) {
  const n = 74, col = HUES[Math.floor(Math.random() * HUES.length)], alt = HUES[Math.floor(Math.random() * HUES.length)], two = Math.random() < .5, P = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (two && i % 3 === 0 ? .5 : .85 + Math.random() * .2) * 210 * big; P.push([Math.cos(a) * v, Math.sin(a) * v, two && i % 3 === 0 ? alt : col]); }
  bursts.push({ x, y, P, age: 0, col, life: 2.6 }); if (bursts.length > 9) bursts.shift();
}
const randomBurst = () => { const y = 120 + Math.random() * 480, half = lerp(720, 260, y / 700); burst(1206 + (Math.random() * 2 - 1) * half * .8, y, .75 + Math.random() * .6); };

function drawStation(cam, dt, energy) {
  const { x, y, S } = cam, c = pc, k = .5;
  const view = (q, f) => q.setTransform(f * S, 0, 0, f * S, f * (VW / 2 - x * S), f * (VH / 2 - y * S));
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  if (!img.complete || !img.naturalWidth) { c.fillStyle = '#10142b'; c.fillRect(0, 0, photo.width, photo.height); return; }
  view(c, dpr); c.drawImage(img, 0, 0, 2400, 1600);

  // light
  lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalCompositeOperation = 'source-over'; lc.fillStyle = '#1a2350'; lc.fillRect(0, 0, light.width, light.height);
  view(lc, k); let g = lc.createLinearGradient(0, 0, 0, 1600);
  g.addColorStop(0, '#16204e'); g.addColorStop(.42, '#2f3a78'); g.addColorStop(.54, '#8a6a70'); g.addColorStop(.68, '#c08f68'); g.addColorStop(1, '#6d5560');
  lc.fillStyle = g; lc.fillRect(0, 0, 2400, 1600);
  lc.globalCompositeOperation = 'lighter';
  for (const [lx, ly, r] of [[1220, 1150, 620], [420, 1080, 420], [2000, 1080, 460]]) { g = lc.createRadialGradient(lx, ly, 0, lx, ly, r); g.addColorStop(0, 'rgba(120,84,44,.75)'); g.addColorStop(1, 'rgba(120,84,44,0)'); lc.fillStyle = g; lc.fillRect(lx - r, ly - r, r * 2, r * 2); }
  if (energy > 0 && !paused) { nextBurst -= dt; if (nextBurst <= 0) { randomBurst(); nextBurst = lerp(2.2, .75, energy) * (.6 + Math.random() * .8); } }
  bursts = bursts.filter(b => b.age < b.life);
  for (const b of bursts) {
    if (!paused || b.hand) b.age += dt;
    const a = b.age, fade = clamp(1 - a / b.life), r = 620, d = a < 1 ? 1 - Math.pow(1 - a, 3) : 1, glow = Math.min(1, a * 6) * fade * .7;
    g = lc.createRadialGradient(b.x, b.y, 0, b.x, b.y, r); g.addColorStop(0, `rgba(${b.col},${glow})`); g.addColorStop(1, `rgba(${b.col},0)`); lc.fillStyle = g; lc.fillRect(b.x - r, b.y - r, r * 2, r * 2);
    lc.lineCap = 'round'; lc.lineWidth = 9 * (.4 + fade * .6);
    lc.save(); lc.beginPath(); poly(lc, [[225, -5], [1945, -5], [1443, 852], [969, 852]]); lc.clip();
    for (const [vx, vy, col] of b.P) { const q = Math.max(0, d - .34 * Math.min(1, a * 2) + .1 * (1 - fade)), gy = 46 * a * a; lc.strokeStyle = `rgba(${col},${Math.min(1, fade * 1.7)})`; lc.beginPath(); lc.moveTo(b.x + vx * q, b.y + vy * q + gy * .8); lc.lineTo(b.x + vx * d, b.y + vy * d + gy); lc.stroke(); }
    lc.restore();
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.drawImage(light, 0, 0, photo.width, photo.height);
  // a little bloom, so bursts glow past the glass
  c.globalCompositeOperation = 'screen'; view(c, dpr);
  for (const b of bursts) { const f = clamp(1 - b.age / b.life) * Math.min(1, b.age * 5); g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, 330); g.addColorStop(0, `rgba(${b.col},${f * .4})`); g.addColorStop(1, `rgba(${b.col},0)`); c.fillStyle = g; c.fillRect(b.x - 330, b.y - 330, 660, 660); }
  c.globalCompositeOperation = 'source-over'; view(c, dpr);
  const n = clock();
  board(c, BOARD6, ['2026', n.left ? n.now : 'DEPARTED'], S * dpr);
  board(c, BOARD7, ['2027', n.left ? `${pad(Math.min(99, n.h))}:${pad(n.m)}:${pad(n.s)}` : 'ON TIME'], S * dpr);
}

function camera(target, z) { // z 0 = whole station, 1 = right inside the target
  const s = Math.max(VW / 2400, VH / 1600), hh = VH / 2 / s, home = [clamp(1215, VW / 2 / s, 2400 - VW / 2 / s), lerp(hh, 1600 - hh, .7)];
  const S = s * Math.exp(z * Math.log(Math.max(VW / 92, VH / 39) / s)), q = s / S * (1 - z);
  return { x: target[0] + (home[0] - target[0]) * q, y: target[1] + (home[1] - target[1]) * q, S };
}
function paint(el, cam, a) {
  el.style.opacity = a; el.style.visibility = a > .01 ? 'visible' : 'hidden'; if (a <= .01) return;
  const s = Math.max(VW / 2400, VH / 1600), big = clamp(VW / s / 1200 * 150 * .72, 72, 128);
  el.style.setProperty('--big', big + 'px');
  el.style.transform = `translate(${VW / 2 + (1224 - cam.x) * cam.S}px,${VH / 2 + (1405 - cam.y) * cam.S}px) scale(${cam.S})`;
}

/* ---------- conductor ---------- */
const journey = $('journey'), stage = $('stage'), stops = [...document.querySelectorAll('.stop')], line = $('line');
journey.style.height = `${(TOTAL + 1) * 100}vh`;
const dwell = x => { const i = Math.floor(x), f = x - i; return i + lerp(f, smooth(.12, .88, f), .9); };
const rawPos = v => clamp((v - BOARDING - .25) / STEP, 0, 11);

stops.forEach((s, i) => {
  const name = s.querySelector('h2').textContent, li = document.createElement('li'), a = document.createElement('a');
  a.href = `#${name.toLowerCase()}`; a.textContent = innerWidth < 760 ? name[0] : name.slice(0, 3); a.setAttribute('aria-label', name);
  a.onclick = e => { e.preventDefault(); goTo(i); }; li.append(a); line.append(li);
});
const goTo = i => scrollTo({ top: journey.offsetTop + (BOARDING + .25 + i * STEP) * unit(), behavior: paused ? 'auto' : 'smooth' });
const unit = () => journey.offsetHeight / (TOTAL + 1);

function size() {
  dpr = Math.min(devicePixelRatio || 1, 2); VW = stage.clientWidth; VH = stage.clientHeight;
  const b = scene.getBoundingClientRect(); W = b.width; H = b.height;
  scene.width = W * dpr; scene.height = H * dpr; photo.width = VW * dpr; photo.height = VH * dpr; light.width = VW / 2; light.height = VH / 2;
  const wide = W > 700; disc = { x: W * (wide ? .64 : .6), y: H * (wide ? .38 : .42), r: Math.min(H * .29, W * .24) };
  dirty = true;
}
let dirty = true, last = 0, T = 0, active = -1, lastV = -1, lastSec = -1;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  const v = (scrollY - journey.offsetTop) / unit(), sec = Math.floor(Date.now() / 1000);
  if (v > TOTAL + 1.05) return;                                     // stage is off screen
  if (paused && !dirty && v === lastV && sec === lastSec && !bursts.some(b => b.hand)) return;
  if (!paused) T += dt;
  dirty = false; lastV = v; lastSec = sec;

  const still = reduce.matches;
  const pos = still ? Math.round(rawPos(v)) : dwell(rawPos(v)), t = T + 2;
  const tun = (v - BOARDING - TRAVEL) / TUNNEL, arr = (v - BOARDING - TRAVEL - TUNNEL) / ARRIVE;
  const inZ = clamp(v / (BOARDING * .84)), out = clamp(arr);

  // carriage
  if (v > BOARDING * .6 && tun < .95) {
    drawScene(pos, t);
    const n = Math.round(pos);
    if (n !== active) { stops.forEach((s, i) => s.classList.toggle('on', i === n)); [...line.children].forEach((l, i) => i === n ? l.firstChild.setAttribute('aria-current', 'step') : l.firstChild.removeAttribute('aria-current')); active = n; }
    const paper = tone(pos, 'paper'); $('band').style.background = paper; $('band').style.setProperty('--paper', paper);
    $('marker').style.left = `${(pos + .5) / 12 * 100}%`;
  }

  // station, both ends of the line
  let alpha = 0, a = 0, b = 0, c = pc;
  if (tun < 0) {
    alpha = 1 - smooth(BOARDING * .86, BOARDING, v);
    if (alpha > 0) { const cam = camera(BOARD6, still ? 0 : Math.pow(inZ, 1.25)); drawStation(cam, dt, .35); a = 1 - smooth(.12, .4, inZ); paint($('floorA'), cam, a); }
  } else if (arr < 0) {
    alpha = 1; const f = clamp(tun), box = scene.getBoundingClientRect(), sb = stage.getBoundingClientRect(), x = box.left - sb.left + disc.x, y = box.top - sb.top + disc.y;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, VW, VH);
    const far = Math.hypot(VW, VH), hole = lerp(far, disc.r, 1 - Math.pow(1 - smooth(0, .5, f), 3));
    c.beginPath(); c.rect(0, 0, VW, VH); c.arc(x, y, hole, 0, TAU, true); c.fillStyle = '#07070c'; c.fill();
    if (f > .5) { const e = smooth(.5, 1, f), R = lerp(disc.r, far, e * e); dot(c, x, y, R, '#ffe9b8'); }
  } else {
    alpha = 1; const z = still ? 0 : .62 * Math.pow(1 - smooth(0, 1, out), 1.2), cam = camera(ARCH, z); drawStation(cam, dt, 1);
    const w = 1 - smooth(0, .3, out); if (w > 0) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = w; c.fillStyle = '#ffe9b8'; c.fillRect(0, 0, photo.width, photo.height); c.globalAlpha = 1; }
    b = smooth(.7, .95, out); paint($('floorB'), cam, b);
  }
  if (!a) paint($('floorA'), null, 0); if (!b) paint($('floorB'), null, 0);
  $('station').style.opacity = alpha; $('station').style.visibility = alpha ? 'visible' : 'hidden';
  $('carriage').style.visibility = alpha === 1 && !(tun >= 0 && arr < 0) ? 'hidden' : 'visible';
  $('cue').style.opacity = 1 - smooth(.02, .18, v); $('light').classList.toggle('on', out > .85);
  const n = clock(), eta = n.left ? `2027 in ${n.h}h ${pad(n.m)}m ${pad(n.s)}s` : '2027 is at platform 7';
  if ($('eta').textContent !== eta) $('eta').textContent = eta;
}

/* ---------- hands on ---------- */
const byHand = (x, y) => { burst(x, y, 1.15); bursts.at(-1).hand = true; dirty = true; };
$('light').onclick = () => { randomBurst(); bursts.at(-1).hand = true; dirty = true; };
stage.addEventListener('click', e => {
  const v = (scrollY - journey.offsetTop) / unit(); if (e.target.closest('button,a')) return;
  const start = v < .25, end = v > TOTAL - HOLD - .3; if (!start && !end) return;
  const cam = camera(ARCH, 0), r = stage.getBoundingClientRect(); byHand(cam.x + (e.clientX - r.left - VW / 2) / cam.S, cam.y + (e.clientY - r.top - VH / 2) / cam.S);
});
addEventListener('pointermove', e => { pointer[0] = e.clientX / innerWidth * 2 - 1; pointer[1] = e.clientY / innerHeight * 2 - 1; }, { passive: true });
const label = () => { $('motion').textContent = paused ? 'Play motion' : 'Pause motion'; };
$('motion').onclick = () => { paused = !paused; label(); dirty = true; };
reduce.addEventListener('change', () => { paused = reduce.matches; label(); dirty = true; });
label();
new ResizeObserver(size).observe(stage);
img.onload = () => { dirty = true; };
document.fonts.load('40px "Hammersmith One"').then(() => { dirty = true; });
size();
// a few already in the air, so a paused page still has a sky
[[760, 210, 1.1, .8], [1580, 330, .9, 1], [1240, 150, .8, .6]].forEach(([x, y, s, age]) => { burst(x, y, s); bursts.at(-1).age = age; });
const byHash = () => { const i = stops.findIndex(s => '#' + s.querySelector('h2').textContent.toLowerCase() === location.hash); if (i >= 0) requestAnimationFrame(() => goTo(i)); };
addEventListener('hashchange', byHash); byHash();
requestAnimationFrame(frame);
