// Plate 04 WebGL2 renderer. Draws a tile layout as box-filtered square-wave gratings.
//
// Geometry comes from layout.js as uniform arrays. Per-cell attributes live in a 2-row float
// texture: texels [0, mesoCount) are mesos, followed by one proxy texel per macro (used by the
// connection-band segments, which draw a partner macro's grating).
//   row 0: density, ink, flags, motif
//   row 1: portIn, portOut

import { FLAG_CHOKEPOINT, FLAG_SURPRISE } from "./model.js";

export const MAX_TILES = 64;

const PALETTES = {
  light: { paper: [0.965, 0.961, 0.941], ink: [0.051, 0.051, 0.055] },
  dark: { paper: [0.027, 0.027, 0.035], ink: [0.953, 0.949, 0.925] }
};

const VERT_SRC = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;
precision highp int;

#define MAX_TILES ${MAX_TILES}
#define FLAG_SURPRISE ${FLAG_SURPRISE}
#define FLAG_CHOKEPOINT ${FLAG_CHOKEPOINT}

uniform float uHeight;                 // canvas height (device px)
uniform float uDpr;
uniform float uScale;                  // zoom of a fullscreen block relative to the board
uniform float uTime;
uniform float uMesoGap;                // device px between meso cells
uniform int uTileCount;
uniform vec4 uRect[MAX_TILES];         // x, y, w, h — y down
uniform vec4 uGrid[MAX_TILES];         // firstTexel, cellCount, cols, rows
uniform vec4 uContrast[MAX_TILES / 4]; // per-tile ink strength, 4 per vec4
uniform highp sampler2D uCells;
uniform vec3 uPaper;
uniform vec3 uInk;

out vec4 fragColor;

// Box-filtered square wave: share of [s - w/2, s + w/2] where fract(s) < duty.
float waveIntegral(float x, float duty) {
  return floor(x) * duty + min(fract(x), duty);
}
float pulse(float s, float duty, float w) {
  return (waveIntegral(s + 0.5 * w, duty) - waveIntegral(s - 0.5 * w, duty)) / w;
}

float grating(int motif, vec2 q, float period, float duty) {
  vec2 u = q / period;
  float t = uTime * 0.25;
  float w = 1.0 / period; // stripe-space width of one pixel (|grad s| = 1 per period)
  if (motif == 0) return pulse(u.y - t, duty, w);
  if (motif == 1) {
    float a = pulse(u.x - t, duty, w);
    float b = pulse(u.y, duty, w);
    return a + b - 2.0 * a * b;
  }
  if (motif == 2) return pulse(max(abs(u.x), abs(u.y)) - t, duty, w);
  if (motif == 3) return pulse(u.y + abs(u.x) - t, duty, w * 1.4142);
  if (motif == 4) return pulse(u.x - t, duty, w);
  if (motif == 5) return pulse(length(u) - t, duty, w);
  if (motif == 6) return pulse((u.x + u.y) * 0.7071 - t, duty, w);
  float a = pulse(u.x - t, duty * 0.6, w);
  float b = pulse(u.y + t, duty * 0.6, w);
  return a + b - a * b;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y);

  int tile = -1;
  for (int i = 0; i < MAX_TILES; i++) {
    if (i >= uTileCount) break;
    vec4 r = uRect[i];
    if (all(greaterThanEqual(p, r.xy)) && all(lessThan(p, r.xy + r.zw))) {
      tile = i;
      break;
    }
  }

  vec3 color = uPaper;
  if (tile >= 0) {
    vec4 rect = uRect[tile];
    vec4 grid = uGrid[tile];
    vec2 cell = rect.zw / grid.zw;
    vec2 local = p - rect.xy;
    vec2 cr = min(floor(local / cell), grid.zw - 1.0);
    int idx = int(grid.w - 1.0 - cr.y) * int(grid.z) + int(cr.x); // rows fill bottom-up
    vec2 q = local - (cr + 0.5) * cell;                           // offset from cell center
    vec2 extent = 0.5 * cell - 0.5 * uMesoGap * step(1.5, grid.y);  // single-cell tiles: no gap

    if (idx < int(grid.y) && all(lessThan(abs(q), extent))) {
      int texel = int(grid.x) + idx;
      vec4 attrs = texelFetch(uCells, ivec2(texel, 0), 0);
      vec2 ports = texelFetch(uCells, ivec2(texel, 1), 0).xy;
      int flags = int(attrs.z + 0.5);
      bool inverted = (flags & FLAG_SURPRISE) != 0;

      // Denser cells get finer stripes; keep at least four periods across the cell.
      float period = clamp(mix(14.0, 5.0, attrs.x) * uDpr * uScale, 2.0 * uDpr, 0.5 * min(extent.x, extent.y));
      float ink = grating(int(attrs.w + 0.5), q, period, attrs.y);
      if (inverted) ink = 1.0 - ink;

      // Cross-block traffic: imports enter along the bottom edge, consumers leave from the top.
      // Bars take the polarity opposite to the cell, set off by a hairline.
      float barInk = inverted ? 0.0 : 1.0;
      float hair = max(1.0, uDpr * uScale);
      float maxBar = 0.2 * 2.0 * extent.y;
      float fromBottom = extent.y - q.y;
      float fromTop = extent.y + q.y;
      float barIn = ports.x * maxBar;
      float barOut = ports.y * maxBar;
      if (barIn > 0.0) {
        if (fromBottom < barIn) ink = barInk;
        else if (fromBottom < barIn + hair) ink = 1.0 - barInk;
      }
      if (barOut > 0.0) {
        if (fromTop < barOut) ink = barInk;
        else if (fromTop < barOut + hair) ink = 1.0 - barInk;
      }

      if ((flags & FLAG_CHOKEPOINT) != 0 && any(greaterThan(abs(q), extent - 2.0 * uDpr * uScale))) ink = 1.0;

      color = mix(uPaper, uInk, ink * uContrast[tile / 4][tile % 4]);
    }
  }

  fragColor = vec4(color, 1.0);
}
`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`Shader compile error: ${gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}

function link(gl) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT_SRC));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`Program link error: ${gl.getProgramInfoLog(prog)}`);
  }
  return prog;
}

function cellTexture(gl, model) {
  const width = model.mesoCount + model.macros.length;
  const texels = new Float32Array(width * 2 * 4);
  const row1 = width * 4;
  model.macros.forEach((macro, mi) => {
    macro.mesos.forEach((ms, i) => {
      const o = (macro.firstMeso + i) * 4;
      texels.set([ms.density, ms.ink, ms.flags, macro.motif], o);
      texels.set([ms.portIn, ms.portOut, 0, 0], row1 + o);
    });
    texels.set([macro.density, macro.ink, 0, macro.motif], (model.mesoCount + mi) * 4);
  });
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, 2, 0, gl.RGBA, gl.FLOAT, texels);
  return tex;
}

// Returns null when WebGL2 is unavailable.
export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return null;

  const program = link(gl);
  const vao = gl.createVertexArray();
  const names = ["uHeight", "uDpr", "uScale", "uTime", "uMesoGap", "uTileCount",
    "uRect", "uGrid", "uContrast", "uCells", "uPaper", "uInk"];
  const loc = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)]));
  const textures = new Map();
  const rects = new Float32Array(MAX_TILES * 4);
  const grids = new Float32Array(MAX_TILES * 4);
  const contrast = new Float32Array(MAX_TILES);

  function upload(model) {
    if (!textures.has(model.id)) textures.set(model.id, cellTexture(gl, model));
  }

  // layout: { scale, tiles } in device px; contrastOf(tile) → 0..1 ink strength.
  // frame: { time, dark, dpr, mesoGap }
  function draw(model, layout, contrastOf, frame) {
    const { paper, ink } = frame.dark ? PALETTES.dark : PALETTES.light;
    const tex = textures.get(model.id);
    const tiles = layout.tiles.slice(0, MAX_TILES);

    rects.fill(0);
    grids.fill(0);
    contrast.fill(1);
    tiles.forEach((t, i) => {
      rects.set([t.x, t.y, t.w, t.h], i * 4);
      grids.set([t.first, t.count, t.cols, t.rows], i * 4);
      contrast[i] = contrastOf(t);
    });

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform3fv(loc.uPaper, paper);
    gl.uniform3fv(loc.uInk, ink);
    gl.uniform1f(loc.uHeight, canvas.height);
    gl.uniform1f(loc.uDpr, frame.dpr);
    gl.uniform1f(loc.uScale, layout.scale);
    gl.uniform1f(loc.uTime, frame.time);
    gl.uniform1f(loc.uMesoGap, frame.mesoGap * layout.scale);
    gl.uniform1i(loc.uTileCount, tex ? tiles.length : 0);
    gl.uniform4fv(loc.uRect, rects);
    gl.uniform4fv(loc.uGrid, grids);
    gl.uniform4fv(loc.uContrast, contrast);
    gl.uniform1i(loc.uCells, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex ?? null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  return { upload, draw };
}
