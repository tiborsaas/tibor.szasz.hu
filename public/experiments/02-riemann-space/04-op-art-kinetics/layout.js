// Plate 04 layout: an ordered strip treemap.
//
// Macro tiles are packed into full-width horizontal strips in depth order, stacked
// bottom → top, so foundations sit at the base and the Main theorem at the top.
// Tile area is proportional to macro weight. Each tile holds a uniform grid of meso cells.
// All coordinates are device pixels, canvas-local, y pointing down.

function sum(values) {
  return values.reduce((acc, v) => acc + v, 0);
}

// Sum of tile aspect ratios (each ≥ 1) for areas[i..j) packed into one strip of `width`.
function stripCost(areas, i, j, width) {
  let total = 0;
  for (let k = i; k < j; k++) total += areas[k];
  const h = total / width;
  let cost = 0;
  for (let k = i; k < j; k++) {
    const w = areas[k] / h;
    cost += Math.max(w / h, h / w);
  }
  return cost;
}

// Optimal ordered strip partition: split the sequence into consecutive strips so the
// summed tile aspect ratio is minimal (O(n²) dynamic programme; n ≤ a few dozen).
function orderedStrips(areas, width) {
  const n = areas.length;
  const best = new Float64Array(n + 1).fill(Infinity);
  const cut = new Int32Array(n + 1);
  best[0] = 0;
  for (let j = 1; j <= n; j++) {
    for (let i = 0; i < j; i++) {
      const c = best[i] + stripCost(areas, i, j, width);
      if (c < best[j]) {
        best[j] = c;
        cut[j] = i;
      }
    }
  }
  const strips = [];
  for (let j = n; j > 0; j = cut[j]) {
    strips.unshift(Array.from({ length: j - cut[j] }, (_, k) => cut[j] + k));
  }
  return strips;
}

// Column/row count for `n` cells in a w×h box: squarest cells, fewest empty slots.
function cellGrid(n, w, h) {
  if (n <= 0) return { cols: 1, rows: 1 };
  let best = { cols: 1, rows: n, score: Infinity };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const score = Math.abs(Math.log((w / cols) / (h / rows))) + (cols * rows - n) / n;
    if (score < best.score) best = { cols, rows, score };
  }
  return { cols: best.cols, rows: best.rows };
}

export function layoutPanel(model, width, height, { margin, gutter }) {
  const inner = { x: margin, y: margin, w: width - 2 * margin, h: height - 2 * margin };
  const macros = model.macros;
  if (inner.w <= 0 || inner.h <= 0 || !macros.length) return { scale: 1, tiles: [] };

  const scale = (inner.w * inner.h) / sum(macros.map((m) => m.weight));
  const areas = macros.map((m) => m.weight * scale);
  const tiles = new Array(macros.length);
  const inset = gutter / 2;

  let bottom = inner.y + inner.h;
  for (const strip of orderedStrips(areas, inner.w)) {
    const h = sum(strip.map((i) => areas[i])) / inner.w;
    const top = bottom - h;
    let left = inner.x;
    for (const i of strip) {
      const right = left + areas[i] / h;
      // Snap to whole pixels so tile edges stay crisp, then open the gutter.
      const x = Math.round(left) + inset;
      const y = Math.round(top) + inset;
      const w = Math.max(0, Math.round(right) - Math.round(left) - gutter);
      const hh = Math.max(0, Math.round(bottom) - Math.round(top) - gutter);
      const count = macros[i].mesos.length;
      tiles[i] = { kind: "block", macro: i, x, y, w, h: hh, first: macros[i].firstMeso, count, ...cellGrid(count, w, hh) };
      left = right;
    }
    bottom = top;
  }

  return { scale: 1, tiles };
}

// Fullscreen block: one board tile enlarged to fit, centered, keeping its board aspect ratio
// and meso grid, between two connection bands:
//   below → the macros it imports from     above → the macros that import it
// Band segments are single-cell tiles drawn with the partner macro's grating; their width
// is proportional to log(1 + import count), in board (depth) order.
// `scale` lets the renderer enlarge stripes and gaps by the same factor as the block.
export function layoutBlock(model, macroIdx, boardTile, width, height, { margin, band, bandGap, segGap }) {
  const macro = model.macros[macroIdx];
  const reserve = 2 * (band + bandGap);
  const scale = Math.max(0, Math.min(
    (width - 2 * margin) / boardTile.w,
    (height - 2 * margin - reserve) / boardTile.h
  ));
  const w = Math.round(boardTile.w * scale);
  const h = Math.round(boardTile.h * scale);
  const x = Math.round((width - w) / 2);
  const y = Math.round((height - h) / 2);

  const bandAt = (links, top) => {
    const total = sum(links.map((l) => Math.log1p(l.count)));
    const avail = w - segGap * (links.length - 1);
    let left = x;
    return links.map((l) => {
      const segW = (avail * Math.log1p(l.count)) / total;
      const tile = linkTile(model, l.macro, Math.round(left), top, Math.round(left + segW) - Math.round(left), band);
      left += segW + segGap;
      return tile;
    });
  };

  return {
    scale,
    tiles: [
      { ...boardTile, kind: "block", x, y, w, h },
      ...bandAt(macro.imports, y + h + bandGap),
      ...bandAt(macro.feeds, y - bandGap - band)
    ]
  };
}

// A one-cell tile drawn with macro `macroIdx`'s grating (texel after all mesos).
function linkTile(model, macroIdx, x, y, w, h) {
  return { kind: "link", macro: macroIdx, x, y, w, h, first: model.mesoCount + macroIdx, count: 1, cols: 1, rows: 1 };
}

// Returns { kind, macro, meso } under a point, macro/meso -1 where nothing is hit.
// Meso cells fill bottom-up to match the strip stacking.
export function hitTest(layout, x, y) {
  for (let i = 0; i < layout.tiles.length; i++) {
    const t = layout.tiles[i];
    if (x < t.x || y < t.y || x >= t.x + t.w || y >= t.y + t.h) continue;
    const col = Math.min(t.cols - 1, Math.floor(((x - t.x) / t.w) * t.cols));
    const rowFromTop = Math.min(t.rows - 1, Math.floor(((y - t.y) / t.h) * t.rows));
    const idx = (t.rows - 1 - rowFromTop) * t.cols + col;
    return { kind: t.kind, macro: t.macro, meso: t.kind === "block" && idx < t.count ? idx : -1 };
  }
  return { kind: null, macro: -1, meso: -1 };
}
