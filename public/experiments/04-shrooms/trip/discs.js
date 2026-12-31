// The twelve things that keep pace with the train.
// Each draws at the origin with radius r. t is seconds, p is the pointer (-1..1).
const TAU = Math.PI * 2;
const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(r, 0), 0, TAU); };
const dot = (c, x, y, r, f) => { circle(c, x, y, r); c.fillStyle = f; c.fill(); };
const ring = (c, r, w, s) => { circle(c, 0, 0, r); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const poly = (c, pts, f) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } };
function star(c, x, y, r, f, rot = -Math.PI / 2, inner = .4) {
  const pts = [];
  for (let i = 0; i < 10; i++) { const a = rot + i * TAU / 10, q = i % 2 ? r * inner : r; pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
  poly(c, pts, f);
}

// icosahedron, for the football
const ICO = (() => {
  const g = (1 + Math.sqrt(5)) / 2, v = [], n = Math.hypot(1, g);
  for (const a of [-1, 1]) for (const b of [-g, g]) v.push([0, a, b], [a, b, 0], [b, 0, a]);
  return v.map(q => q.map(k => k / n));
})();

const DISCS = [
  // January: one euro
  (c, r) => {
    dot(c, 0, 0, r, '#d9a63a'); ring(c, r * .97, r * .03, '#a8761f');
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; star(c, Math.cos(a) * r * .83, Math.sin(a) * r * .83, r * .085, '#8a5c14'); }
    dot(c, 0, 0, r * .68, '#e4e3da');
    c.save(); circle(c, 0, 0, r * .68); c.clip(); c.fillStyle = '#c9c9c2'; c.rotate(-.6); c.fillRect(-r, r * .08, r * 2, r); c.restore();
    c.fillStyle = '#4c5160'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${r * 1.05}px Cabin`; c.fillText('1', -r * .24, r * .05);
    c.font = `${r * .29}px "Hammersmith One"`; c.fillText('EURO', r * .24, r * .05);
  },
  // February: gold medal, on its ribbon
  (c, r) => {
    poly(c, [[-r * .3, -r * .8], [-r * .95, -r * 5], [-r * .35, -r * 5], [r * .12, -r * .8]], '#2c5d8f');
    poly(c, [[r * .3, -r * .8], [r * .95, -r * 5], [r * .35, -r * 5], [-r * .12, -r * .8]], '#3f7db5');
    dot(c, 0, 0, r, '#e8b23c');
    c.save(); circle(c, 0, 0, r); c.clip(); c.rotate(-.5);
    c.fillStyle = '#c98a22'; c.fillRect(-r, 0, r * 2, r);
    c.fillStyle = '#f7d67a'; c.fillRect(-r, -r * .045, r * 2, r * .09); c.restore();
    ring(c, r * .9, r * .025, '#9c6616');
    c.fillStyle = '#7b4c0c'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${r * .95}px Cabin`; c.fillText('18', 0, r * .06);
  },
  // March: oil drum lid
  (c, r) => {
    dot(c, 0, 0, r, '#7d1f16'); ring(c, r * .94, r * .07, '#c43f27'); ring(c, r * .78, r * .025, '#5a130d');
    c.save(); circle(c, 0, 0, r * .76); c.clip(); c.fillStyle = '#93281b'; c.rotate(.7); c.fillRect(-r, -r * .32, r * 2, r * .26); c.fillRect(-r, .02 * r, r * 2, r * .07); c.restore();
    for (const [x, y, q] of [[-.45, -.2, .17], [.48, .28, .11]]) {
      dot(c, x * r, y * r, q * r * 1.25, '#5a130d'); dot(c, x * r, y * r, q * r, '#1d1512');
      c.save(); c.translate(x * r, y * r); c.rotate(.5); c.fillStyle = '#7d1f16'; c.fillRect(-q * r * .75, -q * r * .16, q * r * 1.5, q * r * .32); c.restore();
    }
    c.fillStyle = '#e9b79a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${r * .17}px "Hammersmith One"`;
    c.fillText('STRAIT CLOSED', 0, r * .57);
  },
  // April: the Moon, and Orion going round it
  (c, r, t) => {
    const a = t * .45, ox = Math.cos(a) * r * 1.42, oy = Math.sin(a) * r * .34;
    const ship = () => { c.save(); c.rotate(-.3); c.translate(ox, oy); poly(c, [[-r * .07, r * .05], [0, -r * .09], [r * .07, r * .05]], '#fff'); c.fillStyle = '#f0a13c'; c.fillRect(-r * .16, r * .055, r * .32, r * .022); c.restore(); };
    const path = (s, e) => { c.save(); c.rotate(-.3); c.beginPath(); c.ellipse(0, 0, r * 1.42, r * .34, 0, s, e); c.lineWidth = Math.max(1.5, r * .012); c.setLineDash([r * .05, r * .05]); c.strokeStyle = '#cfd8ea'; c.stroke(); c.restore(); };
    path(Math.PI, TAU); if (Math.sin(a) < 0) ship();
    dot(c, 0, 0, r, '#e9e5d8');
    c.save(); circle(c, 0, 0, r); c.clip();
    for (const [x, y, q] of [[-.35, -.4, .32], [-.02, -.3, .2], [.34, -.12, .22], [-.5, .1, .26], [-.2, .32, .16], [.2, -.62, .13]]) dot(c, x * r, y * r, q * r, '#c4c2ba');
    for (const [x, y, q] of [[.1, .66, .1], [.45, .42, .07], [-.45, .62, .06], [.62, -.45, .06], [.22, .2, .05]]) { dot(c, x * r, y * r, q * r, '#aeadA7'.toLowerCase()); dot(c, (x + .012) * r, (y + .015) * r, q * r * .72, '#f6f3e9'); }
    c.globalAlpha = .28; c.beginPath(); c.arc(0, 0, r * 1.02, -1.1, 2.0); c.arc(-r * .3, -r * .18, r * 1.05, 1.85, -.95, true); c.fillStyle = '#1b2348'; c.fill(); c.restore();
    path(0, Math.PI); if (Math.sin(a) >= 0) ship();
  },
  // May: mirror ball
  (c, r, t) => {
    c.fillStyle = '#d9c7e8'; c.fillRect(-r * .015, -r * 6, r * .03, r * 5.05);
    dot(c, 0, 0, r, '#2b1440');
    const pal = ['#f7f1ff', '#ff8fb8', '#ffd36b', '#8fd4ff', '#a65fd0', '#5a2d86'], N = 11, M = 26;
    c.save(); circle(c, 0, 0, r * .995); c.clip();
    for (let i = 0; i < N; i++) {
      const y0 = -Math.PI / 2 + i * Math.PI / N, y1 = y0 + Math.PI / N * .88;
      for (let j = 0; j < M; j++) {
        const a0 = ((j / M * TAU + t * .22) % TAU + TAU) % TAU, a1 = a0 + TAU / M * .86;
        if (a0 > Math.PI) continue;
        const X = (a, y) => -Math.cos(Math.min(a, Math.PI)) * Math.cos(y) * r;
        const sh = .5 + .5 * Math.sin(t * .7 + hash(i * 31 + j) * 30), k = Math.floor(hash(i * 7.3 + j * 3.1) * pal.length);
        c.globalAlpha = .45 + .55 * sh;
        poly(c, [[X(a0, y0), Math.sin(y0) * r], [X(a1, y0), Math.sin(y0) * r], [X(a1, y1), Math.sin(y1) * r], [X(a0, y1), Math.sin(y1) * r]], pal[k]);
      }
    }
    c.restore(); c.globalAlpha = 1;
  },
  // June: rose window
  (c, r, t) => {
    dot(c, 0, 0, r, '#3a2430'); c.save(); c.rotate(t * .03);
    const petals = (n, r0, r1, w, cols, off) => {
      for (let i = 0; i < n; i++) {
        c.save(); c.rotate((i + off) * TAU / n); c.beginPath(); c.moveTo(0, -r0 * r);
        c.bezierCurveTo(w * r, -(r0 + (r1 - r0) * .35) * r, w * r, -r1 * r, 0, -r1 * r);
        c.bezierCurveTo(-w * r, -r1 * r, -w * r, -(r0 + (r1 - r0) * .35) * r, 0, -r0 * r);
        c.fillStyle = cols[i % cols.length]; c.fill(); c.restore();
      }
    };
    petals(16, .56, .95, .17, ['#e2502f', '#f08a2c', '#f6c040', '#f08a2c'], 0);
    petals(16, .5, .7, .07, ['#2f8f7f', '#3a6fb0'], .5);
    petals(8, .17, .55, .2, ['#2a77a8', '#38a08a', '#4b58a6', '#38a08a'], 0);
    petals(8, .2, .42, .06, ['#f6c040'], .5);
    dot(c, 0, 0, r * .15, '#f9e2a0'); star(c, 0, 0, r * .12, '#e2502f'); c.restore();
    ring(c, r * .985, r * .03, '#1f1219');
  },
  // July: football
  (c, r, t) => {
    dot(c, 0, 0, r, '#f7f4ea');
    const a = t * .35, b = .5, rot = ([x, y, z]) => { [x, z] = [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]; [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)]; return [x, y, z]; };
    const V = ICO.map(rot), norm = v => { const n = Math.hypot(...v); return v.map(k => k / n); };
    c.save(); circle(c, 0, 0, r); c.clip(); c.lineWidth = r * .022; c.strokeStyle = '#1d2140'; c.lineJoin = 'round';
    V.forEach((v, i) => {
      const nb = V.map((u, j) => [u, j]).filter(([u, j]) => j !== i && u[0] * v[0] + u[1] * v[1] + u[2] * v[2] > .3).map(q => q[0]);
      const ref = nb[0], e1 = norm(ref.map((k, q) => k - v[q] * (ref[0] * v[0] + ref[1] * v[1] + ref[2] * v[2])));
      const e2 = [v[1] * e1[2] - v[2] * e1[1], v[2] * e1[0] - v[0] * e1[2], v[0] * e1[1] - v[1] * e1[0]];
      nb.sort((p, q) => Math.atan2(p[0] * e2[0] + p[1] * e2[1] + p[2] * e2[2], p[0] * e1[0] + p[1] * e1[1] + p[2] * e1[2]) - Math.atan2(q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2], q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2]));
      const near = nb.map(u => norm(v.map((k, q) => k * 2 / 3 + u[q] / 3)));
      nb.forEach((u, k) => { const m = norm(v.map((q, z) => q / 3 + u[z] * 2 / 3)), n = near[k]; if (n[2] > -.05 && m[2] > -.05) { c.beginPath(); c.moveTo(n[0] * r, n[1] * r); c.lineTo(m[0] * r, m[1] * r); c.stroke(); } });
      if (v[2] > -.25) poly(c, near.map(n => n[2] > 0 ? [n[0] * r, n[1] * r] : [n[0] / Math.hypot(n[0], n[1]) * r, n[1] / Math.hypot(n[0], n[1]) * r]), '#1d2140');
    });
    c.globalAlpha = .16; c.beginPath(); c.arc(0, 0, r * 1.02, -.7, 2.4); c.arc(-r * .22, -r * .22, r * 1.02, 2.25, -.55, true); c.fillStyle = '#1d2140'; c.fill();
    c.restore(); ring(c, r * .99, r * .02, '#1d2140');
  },
  // August: totality
  (c, r, t) => {
    const g = c.createRadialGradient(0, 0, r * .8, 0, 0, r * 2.5); g.addColorStop(0, 'rgba(255,246,222,.95)'); g.addColorStop(.18, 'rgba(255,226,180,.42)'); g.addColorStop(1, 'rgba(255,210,160,0)');
    dot(c, 0, 0, r * 2.5, g);
    for (let i = 0; i < 34; i++) {
      const a = i / 34 * TAU + hash(i) * .1, l = r * (1.25 + hash(i + 9) * (Math.abs(Math.cos(a - .4)) * 1.1 + .2) + .04 * Math.sin(t * .6 + i)), w = .05 + hash(i + 4) * .05;
      c.globalAlpha = .2; poly(c, [[Math.cos(a - w) * r * .98, Math.sin(a - w) * r * .98], [Math.cos(a) * l, Math.sin(a) * l], [Math.cos(a + w) * r * .98, Math.sin(a + w) * r * .98]], '#fff3d8');
    }
    c.globalAlpha = 1; dot(c, 0, 0, r, '#0a0b16'); ring(c, r * 1.005, r * .018, '#fff1cf');
    const bx = Math.cos(-.75) * r, by = Math.sin(-.75) * r, h = c.createRadialGradient(bx, by, 0, bx, by, r * .5);
    h.addColorStop(0, '#fff'); h.addColorStop(.16, 'rgba(255,250,235,.95)'); h.addColorStop(.3, 'rgba(255,230,190,.35)'); h.addColorStop(1, 'rgba(255,220,170,0)'); dot(c, bx, by, r * .5, h);
  },
  // September: a tilcayo's eye. It follows the pointer.
  (c, r, t, p) => {
    const cyc = t % 6.5, blink = cyc < .32 ? Math.sin(cyc / .32 * Math.PI) : 0;
    dot(c, 0, 0, r, '#c78a47');
    c.save(); circle(c, 0, 0, r); c.clip();
    for (let i = 0; i < 26; i++) { const a = hash(i) * TAU, q = r * (.78 + hash(i + 50) * .26); c.save(); c.translate(Math.cos(a) * q, Math.sin(a) * q); c.rotate(a); c.beginPath(); c.ellipse(0, 0, r * .05, r * .09, 0, 0, TAU); c.fillStyle = '#4a2913'; c.fill(); c.restore(); }
    c.beginPath(); c.ellipse(0, 0, r * .8, r * .73, 0, 0, TAU); c.fillStyle = '#22130d'; c.fill();
    const px = p[0] * r * .1, py = p[1] * r * .08;
    c.save(); c.beginPath(); c.ellipse(0, 0, r * .74, r * .66 * (1 - blink) + .1, 0, 0, TAU); c.clip();
    dot(c, 0, 0, r, '#e9dcae'); c.translate(px, py); dot(c, 0, 0, r * .63, '#9fb23c');
    c.lineWidth = r * .02;
    for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * r * .14, Math.sin(a) * r * .2); c.lineTo(Math.cos(a) * r * (.44 + hash(i) * .18), Math.sin(a) * r * (.44 + hash(i) * .18)); c.strokeStyle = i % 3 ? '#dfbf3e' : '#6e8a2a'; c.stroke(); }
    ring(c, r * .62, r * .035, '#4f6420');
    c.beginPath(); c.moveTo(0, -r * .56); c.quadraticCurveTo(r * .22, 0, 0, r * .56); c.quadraticCurveTo(-r * .22, 0, 0, -r * .56); c.fillStyle = '#120c0a'; c.fill();
    c.beginPath(); c.ellipse(-r * .2, -r * .26, r * .1, r * .13, .4, 0, TAU); c.fillStyle = '#fffdf2'; c.fill(); dot(c, r * .17, r * .24, r * .045, '#fffdf2');
    c.restore(); c.restore();
  },
  // October: a clock with 61 seconds, one of them leaving
  (c, r, t) => {
    dot(c, 0, 0, r, '#23202b'); dot(c, 0, 0, r * .92, '#f6eeda');
    for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * TAU / 60); c.fillStyle = '#23202b'; const b = i % 5 === 0; c.fillRect(-r * (b ? .022 : .008), -r * .87, r * (b ? .044 : .016), r * (b ? .15 : .07)); c.restore(); }
    const f = (t % 5) / 5, e = Math.max(0, f - .3) / .7;
    c.save(); c.translate(r * (.09 + e * .5), -r * .83 + e * e * r * 3.4); c.rotate(.1 + e * 6); c.fillStyle = '#d2381f'; c.fillRect(-r * .02, -r * .075, r * .04, r * .15); c.restore();
    const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60;
    const hand = (a, l, w, col) => { c.save(); c.rotate(a * TAU); c.fillStyle = col; c.fillRect(-w * r / 2, -l * r, w * r, (l + .13) * r); c.restore(); };
    hand(h / 12, .46, .075, '#23202b'); hand(m / 60, .7, .05, '#23202b'); hand(s / 60, .76, .016, '#d2381f'); dot(c, 0, 0, r * .06, '#d2381f');
  },
  // November: the golden record
  (c, r, t) => {
    dot(c, 0, 0, r, '#d3a03a');
    for (let i = 0; i < 24; i++) ring(c, r * (.4 + i * .024), r * .006, i % 5 ? '#b27f22' : '#8f6215');
    c.save(); c.rotate(t * .5);
    for (const a of [0, Math.PI]) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * .98, a - .24, a + .24); c.closePath(); c.fillStyle = 'rgba(255,240,190,.38)'; c.fill(); }
    dot(c, 0, 0, r * .35, '#f0cf7a'); ring(c, r * .35, r * .012, '#8f6215');
    // the pulsar map etched on its cover
    c.strokeStyle = '#7a5210'; c.lineWidth = r * .012;
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + hash(i) * .3, l = r * (.12 + hash(i + 3) * .2); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.stroke(); }
    c.restore(); dot(c, 0, 0, r * .035, '#171a35');
  },
  // December: the way out
  (c, r) => {
    const g = c.createRadialGradient(0, 0, r * .5, 0, 0, r * 2.2); g.addColorStop(0, 'rgba(255,225,160,.75)'); g.addColorStop(1, 'rgba(255,205,130,0)');
    dot(c, 0, 0, r * 2.2, g); dot(c, 0, 0, r, '#ffe9b8');
  },
];
