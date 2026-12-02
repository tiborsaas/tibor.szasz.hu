// WebGL2 monochrome globe surface, Marching-Triangles contours, and spherical graticule renderer.

import { getGraticuleData } from "./sphere-terrain.js";

const SURFACE_VERT = `#version 300 es
precision highp float;
precision highp int;

layout(location = 0) in vec3 aUnitPos;
layout(location = 1) in float aHeight;
layout(location = 2) in vec3 aGradH;
layout(location = 3) in float aMacroIdx;
layout(location = 4) in float aTraitIdx;
layout(location = 5) in vec2 aLocalUV;

uniform mat4 uViewProj;
uniform mat4 uView;
uniform float uRelief;

out vec3 vUnitPos;
out vec3 vViewPos;
out vec3 vViewNorm;
out float vHeight;
flat out int vMacroIdx;
flat out int vTraitIdx;
out vec2 vLocalUV;

void main() {
  float disp = aHeight * uRelief;
  float r = 1.0 + disp;
  vec3 worldPos = aUnitPos * r;
  vec3 worldNorm = normalize(aUnitPos - aGradH * (uRelief / max(0.5, r)));

  vUnitPos = aUnitPos;
  vViewPos = (uView * vec4(worldPos, 1.0)).xyz;
  vViewNorm = normalize((uView * vec4(worldNorm, 0.0)).xyz);
  vHeight = aHeight;
  vMacroIdx = int(aMacroIdx + 0.5);
  vTraitIdx = int(aTraitIdx + 0.5);
  vLocalUV = aLocalUV;

  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const SURFACE_FRAG = `#version 300 es
precision highp float;
precision highp int;

uniform int uStyle; // 0 = relief, 1 = engraved, 2 = armillary
uniform vec3 uPaper;
uniform vec3 uPaperElev;
uniform vec3 uInk;
uniform float uIsDark;
uniform float uHasFocus;
uniform float uConnected[64];

in vec3 vUnitPos;
in vec3 vViewPos;
in vec3 vViewNorm;
in float vHeight;
flat in int vMacroIdx;
flat in int vTraitIdx;
out vec4 fragColor;
in vec2 vLocalUV;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float lineMask(float coord, float period, float thicknessPx) {
  float s = coord / period;
  float w = max(fwidth(s), 0.0015);
  float dist = abs(fract(s - 0.5) - 0.5) / w;
  return 1.0 - smoothstep(thicknessPx * 0.5 - 0.5, thicknessPx * 0.5 + 0.7, dist);
}

float traitPattern(int trait, vec2 uv) {
  float p = 0.16;
  if (trait == 0) {
    return max(lineMask(uv.x, p, 1.0), lineMask(uv.y, p, 1.0));
  }
  if (trait == 1 || trait == 2) {
    float ang = (trait == 1) ? 0.68 : -0.68;
    float c = cos(ang), s = sin(ang);
    float rx = uv.x * c - uv.y * s;
    return lineMask(rx, p * 0.88, 1.0);
  }
  if (trait == 3) {
    float r = length(uv);
    return lineMask(r, p * 0.92, 1.0);
  }
  if (trait == 4) {
    float a = atan(uv.y, uv.x);
    float r = length(uv);
    float spokes = lineMask(a, 6.2831853 / 14.0, 0.9);
    return spokes * smoothstep(0.05, 0.14, r);
  }
  if (trait == 5) {
    float r = length(uv);
    float a = atan(uv.y, uv.x);
    float ring = lineMask(r, p * 0.95, 1.0);
    float dash = step(0.42, fract(a * 14.0 / 6.2831853));
    return ring * dash;
  }
  // trait == 6: metaprogramming crosses
  vec2 cell = fract(uv / (p * 1.25)) - 0.5;
  vec2 fw = max(fwidth(uv / (p * 1.25)), vec2(0.01));
  float hBar = (1.0 - smoothstep(0.06, 0.06 + fw.y, abs(cell.y))) * step(abs(cell.x), 0.20);
  float vBar = (1.0 - smoothstep(0.06, 0.06 + fw.x, abs(cell.x))) * step(abs(cell.y), 0.20);
  return max(hBar, vBar);
}

void main() {
  vec3 N = normalize(vViewNorm);
  vec3 V = normalize(vec3(0.0, 0.0, 3.35) - vViewPos);
  vec3 L = normalize(vec3(-0.55, 0.65, 0.52));
  float ndotl = clamp(dot(N, L), 0.0, 1.0);
  float rim = 1.0 - max(dot(N, V), 0.0);

  float conn = 1.0;
  if (uHasFocus > 0.5 && vMacroIdx >= 0 && vMacroIdx < 64) {
    conn = uConnected[vMacroIdx];
  }
  float dimMul = mix(0.28, 1.0, conn);

  if (uStyle == 2) {
    // Armillary translucent glass shell
    float landMask = smoothstep(0.12, 0.18, vHeight);
    float fresnel = pow(rim, 2.2);
    float alpha = 0.025 + fresnel * 0.16 + landMask * 0.045 * dimMul;
    vec3 col = mix(uPaperElev, uInk, 0.35 * fresnel + landMask * 0.15);
    fragColor = vec4(col, clamp(alpha, 0.0, 0.32));
    return;
  }

  if (uStyle == 1) {
    // Engraved cartographic globe
    float sphereShade = 0.88 + 0.12 * ndotl - 0.07 * pow(rim, 2.2);
    vec3 baseCol = mix(uPaperElev, uPaper, sphereShade);

    if (vHeight < 0.14) {
      // Coastal ocean stippling
      vec3 u = normalize(vUnitPos);
      float lon = atan(u.x, u.z);
      float lat = asin(clamp(u.y, -1.0, 1.0));
      vec2 grid = vec2(lon * 44.0 * max(0.3, cos(lat)), lat * 44.0);
      vec2 cell = floor(grid);
      vec2 f = fract(grid) - 0.5;
      float h = hash21(cell);
      float prob = (vHeight > 0.035) ? 0.52 : 0.22;
      float dotDist = length(f - (vec2(hash21(cell + 7.1), hash21(cell + 19.3)) - 0.5) * 0.55);
      float stipple = (h < prob) ? (1.0 - smoothstep(0.08, 0.16, dotDist)) : 0.0;
      vec3 col = mix(baseCol, uInk, stipple * 0.18);
      fragColor = vec4(col, 1.0);
      return;
    }

    float pat = traitPattern(vTraitIdx, vLocalUV);
    float landTint = (uIsDark > 0.5) ? 0.055 : 0.04;
    float hatchAlpha = (0.14 + 0.04 * ndotl) * dimMul;
    vec3 col = mix(baseCol, uInk, (landTint + pat * hatchAlpha) * dimMul);
    fragColor = vec4(col, 1.0);
    return;
  }

  // Style 0: Sculpted 3D Relief
  float isLand = smoothstep(0.125, 0.15, vHeight);
  float oceanShade = 0.83 + 0.17 * ndotl - 0.09 * pow(rim, 2.1);
  vec3 oceanCol = mix(uPaperElev, uPaper, oceanShade);

  // Subtle hillshaded monochrome terrain
  float elevNorm = clamp((vHeight - 0.14) / 1.20, 0.0, 1.0);
  float hill = 0.28 + 0.72 * ndotl;
  float landTone = mix(0.04, 0.22, elevNorm) + (1.0 - hill) * 0.18 + pow(rim, 2.4) * 0.07;
  vec3 landCol = mix(uPaper, uInk, clamp(landTone * dimMul, 0.0, 0.48));

  vec3 col = mix(oceanCol, landCol, isLand);
  fragColor = vec4(col, 1.0);
}
`;

const CONTOUR_VERT = `#version 300 es
precision highp float;
precision highp int;

layout(location = 0) in vec3 aUnitPos;
layout(location = 1) in vec2 aMeta; // x = levelT, y = kindCode

uniform mat4 uViewProj;
uniform mat4 uView;
uniform int uStyle;
uniform float uRadialScale;

out float vKind;
out float vViewZ;

void main() {
  float r = 1.0015;
  if (uStyle == 0) {
    r = 1.002 + aMeta.x * uRadialScale;
  } else if (uStyle == 2) {
    r = 1.001 + aMeta.x * uRadialScale;
  }
  vec3 worldPos = aUnitPos * r;
  vViewZ = (uView * vec4(worldPos, 1.0)).z;
  vKind = aMeta.y;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const CONTOUR_FRAG = `#version 300 es
precision highp float;
precision highp int;

uniform vec3 uInk;
uniform int uStyle;

in float vKind;
in float vViewZ;
out vec4 fragColor;

void main() {
  float baseAlpha = (vKind > 1.5) ? 0.88 : (vKind > 0.5) ? 0.44 : 0.18;
  if (uStyle == 2) {
    float depthFade = mix(0.14, 0.92, smoothstep(-1.05, 0.75, vViewZ));
    baseAlpha *= depthFade;
  }
  fragColor = vec4(uInk, baseAlpha);
}
`;

const GRAT_VERT = `#version 300 es
precision highp float;
precision highp int;

layout(location = 0) in vec3 aUnitPos;
layout(location = 1) in float aKind;

uniform mat4 uViewProj;
uniform mat4 uView;
uniform float uRadius;

out float vKind;
out float vViewZ;

void main() {
  vec3 worldPos = aUnitPos * uRadius;
  vViewZ = (uView * vec4(worldPos, 1.0)).z;
  vKind = aKind;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const GRAT_FRAG = `#version 300 es
precision highp float;
precision highp int;

uniform vec3 uInk;
uniform int uStyle;

in float vKind;
in float vViewZ;
out vec4 fragColor;

void main() {
  float a = (vKind > 0.75) ? 0.22 : (vKind > 0.25) ? 0.13 : 0.075;
  if (uStyle == 2) {
    float depthFade = mix(0.18, 1.0, smoothstep(-1.0, 0.8, vViewZ));
    a = ((vKind > 0.75) ? 0.34 : (vKind > 0.25) ? 0.20 : 0.11) * depthFade;
  }
  fragColor = vec4(uInk, a);
}
`;

function hexToRgb01(hex) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255
  ];
}

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`WebGL2 shader compile error: ${info}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`WebGL2 program link error: ${info}`);
  }
  return prog;
}

export function createGlobeWebGLRenderer(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true
  });
  if (!gl) return null;

  const surfaceProg = createProgram(gl, SURFACE_VERT, SURFACE_FRAG);
  const contourProg = createProgram(gl, CONTOUR_VERT, CONTOUR_FRAG);
  const gratProg = createProgram(gl, GRAT_VERT, GRAT_FRAG);

  const sLoc = {
    uViewProj: gl.getUniformLocation(surfaceProg, "uViewProj"),
    uView: gl.getUniformLocation(surfaceProg, "uView"),
    uRelief: gl.getUniformLocation(surfaceProg, "uRelief"),
    uStyle: gl.getUniformLocation(surfaceProg, "uStyle"),
    uPaper: gl.getUniformLocation(surfaceProg, "uPaper"),
    uPaperElev: gl.getUniformLocation(surfaceProg, "uPaperElev"),
    uInk: gl.getUniformLocation(surfaceProg, "uInk"),
    uIsDark: gl.getUniformLocation(surfaceProg, "uIsDark"),
    uHasFocus: gl.getUniformLocation(surfaceProg, "uHasFocus"),
    uConnected: gl.getUniformLocation(surfaceProg, "uConnected[0]")
  };

  const cLoc = {
    uViewProj: gl.getUniformLocation(contourProg, "uViewProj"),
    uView: gl.getUniformLocation(contourProg, "uView"),
    uStyle: gl.getUniformLocation(contourProg, "uStyle"),
    uRadialScale: gl.getUniformLocation(contourProg, "uRadialScale"),
    uInk: gl.getUniformLocation(contourProg, "uInk")
  };

  const gLoc = {
    uViewProj: gl.getUniformLocation(gratProg, "uViewProj"),
    uView: gl.getUniformLocation(gratProg, "uView"),
    uRadius: gl.getUniformLocation(gratProg, "uRadius"),
    uInk: gl.getUniformLocation(gratProg, "uInk"),
    uStyle: gl.getUniformLocation(gratProg, "uStyle")
  };

  // Shared Graticule VAO
  const gratData = getGraticuleData();
  const gratVao = gl.createVertexArray();
  gl.bindVertexArray(gratVao);
  const gratPosBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, gratPosBuf);
  gl.bufferData(gl.ARRAY_BUFFER, gratData.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const gratKindBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, gratKindBuf);
  gl.bufferData(gl.ARRAY_BUFFER, gratData.kinds, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const meshCache = new Map();

  function getOrUploadMesh(key, geom) {
    if (meshCache.has(key)) return meshCache.get(key);

    const makeBuf = (target, data) => {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      return b;
    };

    const surfaceVao = gl.createVertexArray();
    gl.bindVertexArray(surfaceVao);
    const bufs = [];

    const bindAttrib = (loc, data, size) => {
      const b = makeBuf(gl.ARRAY_BUFFER, data);
      bufs.push(b);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };

    bindAttrib(0, geom.unitPositions, 3);
    bindAttrib(1, geom.heights, 1);
    bindAttrib(2, geom.gradH, 3);
    bindAttrib(3, geom.macroIndices, 1);
    bindAttrib(4, geom.traitIndices, 1);
    bindAttrib(5, geom.localUVs, 2);

    const indexBuf = makeBuf(gl.ELEMENT_ARRAY_BUFFER, geom.indices);
    bufs.push(indexBuf);
    gl.bindVertexArray(null);

    const contourVao = gl.createVertexArray();
    gl.bindVertexArray(contourVao);
    const cPosBuf = makeBuf(gl.ARRAY_BUFFER, geom.contourPositions);
    bufs.push(cPosBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    const cMetaBuf = makeBuf(gl.ARRAY_BUFFER, geom.contourMeta);
    bufs.push(cMetaBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const entry = {
      surfaceVao,
      contourVao,
      indexCount: geom.indexCount,
      contourVertexCount: geom.contourVertexCount,
      bufs
    };
    meshCache.set(key, entry);
    return entry;
  }

  function render(frame, opts) {
    const {
      bundle,
      projectionKey,
      styleKey,
      layers,
      reliefMultiplier,
      pal,
      activeMacroId,
      connectedMacros
    } = opts;

    const geom = bundle.geometries[projectionKey];
    const cacheKey = `${bundle.data.datasetId}::${projectionKey}`;
    const gpu = getOrUploadMesh(cacheKey, geom);

    const paperRgb = hexToRgb01(pal.paper);
    const paperElevRgb = hexToRgb01(pal.paperElev);
    const inkRgb = hexToRgb01(pal.ink);

    const styleInt = styleKey === "engraved" ? 1 : styleKey === "armillary" ? 2 : 0;
    const radialScale =
      styleInt === 0 ? 0.14 * reliefMultiplier : styleInt === 2 ? 0.13 * reliefMultiplier : 0.0;

    const viewMat = frame.getViewMatrix();
    const viewProjMat = frame.getViewProjMatrix();

    const connArr = new Float32Array(64);
    if (activeMacroId) {
      bundle.data.macroNodes.forEach((n, idx) => {
        if (idx < 64) connArr[idx] = connectedMacros.has(n.id) ? 1.0 : 0.0;
      });
    } else {
      connArr.fill(1.0);
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(paperRgb[0], paperRgb[1], paperRgb[2], 1.0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (styleInt === 2) {
      // Armillary mode: far-side graticule + floating strata + translucent glass front shell
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);

      if (layers.graticule) {
        gl.useProgram(gratProg);
        gl.uniformMatrix4fv(gLoc.uViewProj, false, viewProjMat);
        gl.uniformMatrix4fv(gLoc.uView, false, viewMat);
        gl.uniform1f(gLoc.uRadius, 1.001);
        gl.uniform3fv(gLoc.uInk, inkRgb);
        gl.uniform1i(gLoc.uStyle, styleInt);
        gl.bindVertexArray(gratVao);
        gl.drawArrays(gl.LINES, 0, gratData.vertexCount);
      }

      if (layers.contours && gpu.contourVertexCount > 0) {
        gl.useProgram(contourProg);
        gl.uniformMatrix4fv(cLoc.uViewProj, false, viewProjMat);
        gl.uniformMatrix4fv(cLoc.uView, false, viewMat);
        gl.uniform1i(cLoc.uStyle, styleInt);
        gl.uniform1f(cLoc.uRadialScale, radialScale);
        gl.uniform3fv(cLoc.uInk, inkRgb);
        gl.bindVertexArray(gpu.contourVao);
        gl.drawArrays(gl.LINES, 0, gpu.contourVertexCount);
      }

      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.useProgram(surfaceProg);
      gl.uniformMatrix4fv(sLoc.uViewProj, false, viewProjMat);
      gl.uniformMatrix4fv(sLoc.uView, false, viewMat);
      gl.uniform1f(sLoc.uRelief, 0.0);
      gl.uniform1i(sLoc.uStyle, styleInt);
      gl.uniform3fv(sLoc.uPaper, paperRgb);
      gl.uniform3fv(sLoc.uPaperElev, paperElevRgb);
      gl.uniform3fv(sLoc.uInk, inkRgb);
      gl.uniform1f(sLoc.uIsDark, pal.isDark ? 1.0 : 0.0);
      gl.uniform1f(sLoc.uHasFocus, activeMacroId ? 1.0 : 0.0);
      gl.uniform1fv(sLoc.uConnected, connArr);
      gl.bindVertexArray(gpu.surfaceVao);
      gl.drawElements(gl.TRIANGLES, gpu.indexCount, gl.UNSIGNED_SHORT, 0);

      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(null);
      return;
    }

    // Opaque Relief (0) and Engraved (1) modes
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    gl.useProgram(surfaceProg);
    gl.uniformMatrix4fv(sLoc.uViewProj, false, viewProjMat);
    gl.uniformMatrix4fv(sLoc.uView, false, viewMat);
    gl.uniform1f(sLoc.uRelief, radialScale);
    gl.uniform1i(sLoc.uStyle, styleInt);
    gl.uniform3fv(sLoc.uPaper, paperRgb);
    gl.uniform3fv(sLoc.uPaperElev, paperElevRgb);
    gl.uniform3fv(sLoc.uInk, inkRgb);
    gl.uniform1f(sLoc.uIsDark, pal.isDark ? 1.0 : 0.0);
    gl.uniform1f(sLoc.uHasFocus, activeMacroId ? 1.0 : 0.0);
    gl.uniform1fv(sLoc.uConnected, connArr);
    gl.bindVertexArray(gpu.surfaceVao);
    gl.drawElements(gl.TRIANGLES, gpu.indexCount, gl.UNSIGNED_SHORT, 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);

    if (layers.graticule) {
      gl.useProgram(gratProg);
      gl.uniformMatrix4fv(gLoc.uViewProj, false, viewProjMat);
      gl.uniformMatrix4fv(gLoc.uView, false, viewMat);
      gl.uniform1f(gLoc.uRadius, 1.0012);
      gl.uniform3fv(gLoc.uInk, inkRgb);
      gl.uniform1i(gLoc.uStyle, styleInt);
      gl.bindVertexArray(gratVao);
      gl.drawArrays(gl.LINES, 0, gratData.vertexCount);
    }

    if (layers.contours && gpu.contourVertexCount > 0) {
      gl.useProgram(contourProg);
      gl.uniformMatrix4fv(cLoc.uViewProj, false, viewProjMat);
      gl.uniformMatrix4fv(cLoc.uView, false, viewMat);
      gl.uniform1i(cLoc.uStyle, styleInt);
      gl.uniform1f(cLoc.uRadialScale, radialScale);
      gl.uniform3fv(cLoc.uInk, inkRgb);
      gl.bindVertexArray(gpu.contourVao);
      gl.drawArrays(gl.LINES, 0, gpu.contourVertexCount);
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }

  function dispose() {
    for (const entry of meshCache.values()) {
      gl.deleteVertexArray(entry.surfaceVao);
      gl.deleteVertexArray(entry.contourVao);
      for (const b of entry.bufs) gl.deleteBuffer(b);
    }
    meshCache.clear();
    gl.deleteVertexArray(gratVao);
    gl.deleteBuffer(gratPosBuf);
    gl.deleteBuffer(gratKindBuf);
    gl.deleteProgram(surfaceProg);
    gl.deleteProgram(contourProg);
    gl.deleteProgram(gratProg);
  }

  return { render, dispose };
}
