// Plate 02: Dataset-agnostic monochrome 3D perspective camera + Ridges / Hillshaded Mesh / Strata renderer.

import { getMonochromePalette } from "../shared/chrome.js";
import { shortTitle } from "../shared/layout.js";
import { WORLD_BOUNDS } from "../shared/terrain.js";

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function createCameraFrame(width, height, cam) {
  const sinY = Math.sin(cam.yaw);
  const cosY = Math.cos(cam.yaw);
  const sinP = Math.sin(cam.pitch);
  const cosP = Math.cos(cam.pitch);

  const camDist = 4.4;
  const targetZ = 0.14 * cam.reliefScale;

  const ex = camDist * cosP * sinY;
  const ey = -camDist * cosP * cosY;
  const ez = camDist * sinP + targetZ;

  const fx = -sinY * cosP;
  const fy = cosY * cosP;
  const fz = -sinP;

  const rLen = Math.hypot(fy, fx) || 1;
  const rx = fy / rLen;
  const ry = -fx / rLen;
  const rz = 0;

  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  const fitScale = Math.min(width / 3.72, height / 2.34) * cam.zoom;
  const cx = width * 0.465 + cam.panX;
  const cy = height * 0.59 + cam.panY;

  function project(wx, wy, wz) {
    const px = wx;
    const py = -wy;
    const pz = wz;
    const dx = px - ex;
    const dy = py - ey;
    const dz = pz - ez;

    const depth = dx * fx + dy * fy + dz * fz;
    const persp = camDist / Math.max(0.8, depth);
    const sx = cx + (dx * rx + dy * ry + dz * rz) * fitScale * persp;
    const sy = cy - (dx * ux + dy * uy + dz * uz) * fitScale * persp;
    return { sx, sy, depth, scale: fitScale * persp };
  }

  return { ex, ey, ez, fx, fy, fz, project, fitScale };
}

function drawPlinth(ctx, frame, pal, reliefScale, maxDepth) {
  const { xmin, xmax, ymin, ymax } = WORLD_BOUNDS;
  const zTop = 0;
  const zBot = -0.075;

  const c00 = frame.project(xmin, ymin, zTop);
  const c10 = frame.project(xmax, ymin, zTop);
  const c11 = frame.project(xmax, ymax, zTop);
  const c01 = frame.project(xmin, ymax, zTop);

  const b00 = frame.project(xmin, ymin, zBot);
  const b10 = frame.project(xmax, ymin, zBot);
  const b11 = frame.project(xmax, ymax, zBot);
  const b01 = frame.project(xmin, ymax, zBot);

  const walls = [
    { topA: c00, topB: c10, botB: b10, botA: b00, norm: [0, 1], planePx: 0, planePy: -ymin, steps: 28, ax: [xmin, xmax], fixed: ymin, axis: "x" },
    { topA: c10, topB: c11, botB: b11, botA: b10, norm: [1, 0], planePx: xmax, planePy: 0, steps: 18, ax: [ymin, ymax], fixed: xmax, axis: "y" },
    { topA: c11, topB: c01, botB: b01, botA: b11, norm: [0, -1], planePx: 0, planePy: -ymax, steps: 28, ax: [xmax, xmin], fixed: ymax, axis: "x" },
    { topA: c01, topB: c00, botB: b00, botA: b01, norm: [-1, 0], planePx: xmin, planePy: 0, steps: 18, ax: [ymax, ymin], fixed: xmin, axis: "y" }
  ];

  // Draw perspective front-facing side walls before the z=0 top plate so walls sit cleanly behind top edges.
  for (const w of walls) {
    if ((frame.ex - w.planePx) * w.norm[0] + (frame.ey - w.planePy) * w.norm[1] <= 0.001) continue;

    ctx.fillStyle = pal.paperElev;
    ctx.beginPath();
    ctx.moveTo(w.topA.sx, w.topA.sy);
    ctx.lineTo(w.topB.sx, w.topB.sy);
    ctx.lineTo(w.botB.sx, w.botB.sy);
    ctx.lineTo(w.botA.sx, w.botA.sy);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.inkFaint;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let s = 1; s < w.steps; s++) {
      const f = s / w.steps;
      const coord = w.ax[0] + (w.ax[1] - w.ax[0]) * f;
      const tp = w.axis === "x" ? frame.project(coord, w.fixed, zTop) : frame.project(w.fixed, coord, zTop);
      const bp = w.axis === "x" ? frame.project(coord, w.fixed, zBot) : frame.project(w.fixed, coord, zBot);
      ctx.moveTo(tp.sx, tp.sy);
      ctx.lineTo(bp.sx, bp.sy);
    }
    ctx.stroke();

    ctx.strokeStyle = pal.inkSoft;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(w.topA.sx, w.topA.sy);
    ctx.lineTo(w.topB.sx, w.topB.sy);
    ctx.lineTo(w.botB.sx, w.botB.sy);
    ctx.lineTo(w.botA.sx, w.botA.sy);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.fillStyle = pal.paper;
  ctx.beginPath();
  ctx.moveTo(c00.sx, c00.sy);
  ctx.lineTo(c10.sx, c10.sy);
  ctx.lineTo(c11.sx, c11.sy);
  ctx.lineTo(c01.sx, c01.sy);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = pal.inkWhisper;
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  for (let gx = -1.0; gx <= 1.001; gx += 0.25) {
    const a = frame.project(gx, ymin, zTop);
    const b = frame.project(gx, ymax, zTop);
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
  }
  for (let gy = -0.5; gy <= 0.501; gy += 0.25) {
    const a = frame.project(xmin, gy, zTop);
    const b = frame.project(xmax, gy, zTop);
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
  }
  ctx.stroke();

  ctx.strokeStyle = pal.inkSoft;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(c00.sx, c00.sy);
  ctx.lineTo(c10.sx, c10.sy);
  ctx.lineTo(c11.sx, c11.sy);
  ctx.lineTo(c01.sx, c01.sy);
  ctx.closePath();
  ctx.stroke();

  const gaugeBase = frame.project(xmax + 0.04, ymax, 0);
  const gaugeMid = frame.project(xmax + 0.04, ymax, 0.55 * reliefScale);
  const gaugeTop = frame.project(xmax + 0.04, ymax, 1.15 * reliefScale);
  ctx.strokeStyle = pal.inkSoft;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(gaugeBase.sx, gaugeBase.sy);
  ctx.lineTo(gaugeTop.sx, gaugeTop.sy);
  ctx.moveTo(gaugeBase.sx - 4, gaugeBase.sy);
  ctx.lineTo(gaugeBase.sx + 4, gaugeBase.sy);
  ctx.moveTo(gaugeMid.sx - 3, gaugeMid.sy);
  ctx.lineTo(gaugeMid.sx + 3, gaugeMid.sy);
  ctx.moveTo(gaugeTop.sx - 4, gaugeTop.sy);
  ctx.lineTo(gaugeTop.sx + 4, gaugeTop.sy);
  ctx.stroke();

  const centerP = frame.project(0, 0, 0);
  const labelLeft = gaugeBase.sx < centerP.sx;
  const dxLabel = labelLeft ? -7 : 7;

  ctx.fillStyle = pal.inkSoft;
  ctx.font = `500 9px ui-monospace, Menlo, monospace`;
  ctx.textAlign = labelLeft ? "right" : "left";
  ctx.textBaseline = "middle";
  ctx.fillText("EL 0", gaugeBase.sx + dxLabel, gaugeBase.sy);
  ctx.fillText(`EL ${Math.round(maxDepth / 2)}`, gaugeMid.sx + dxLabel, gaugeMid.sy);
  ctx.fillText(`EL ${maxDepth}`, gaugeTop.sx + dxLabel, gaugeTop.sy);
}

function buildAxisOrder(nCells, minCoord, step, eyeCoord) {
  const split = Math.max(0, Math.min(nCells, Math.floor((eyeCoord - minCoord) / step)));
  const order = [];
  for (let i = 0; i < split; i++) order.push(i);
  for (let i = nCells - 1; i >= split; i--) order.push(i);
  return { order, split };
}

function drawRidgesTerrain(ctx, terrain, frame, cam, pal) {
  const nx = 104;
  const ny = 58;
  const { xmin, ymin } = WORLD_BOUNDS;
  const { dx, dy, grid } = terrain.sampleGrid(nx, ny);
  const relief = cam.reliefScale;

  const projGrid = new Array(nx * ny);
  const rowMaxH = new Float64Array(ny);
  for (let iy = 0; iy < ny; iy++) {
    const wy = ymin + iy * dy;
    const off = iy * nx;
    let maxH = 0;
    for (let ix = 0; ix < nx; ix++) {
      const wx = xmin + ix * dx;
      const h = grid[off + ix];
      if (h > maxH) maxH = h;
      projGrid[off + ix] = frame.project(wx, wy, h * relief);
    }
    rowMaxH[iy] = maxH;
  }

  const ridgeStyle = (maxH) => ({
    lineWidth: maxH > 0.45 ? 1.25 : 0.85,
    strokeStyle: maxH > 0.55 ? pal.ink : maxH > 0.14 ? pal.inkMed : pal.inkFaint
  });

  const { order: xOrder } = buildAxisOrder(nx - 1, xmin, dx, cam.ex);
  const { order: yOrder, split: ySplit } = buildAxisOrder(ny - 1, ymin, dy, -cam.ey);

  ctx.save();
  ctx.fillStyle = pal.paper;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const iy of yOrder) {
    const ascY = iy < ySplit;
    const r0 = iy * nx;
    const r1 = r0 + nx;
    const backRow = ascY ? iy : iy + 1;
    const frontRow = ascY ? iy + 1 : iy;
    const backStyle = ridgeStyle(rowMaxH[backRow]);
    const isFrontEdge = (ascY && iy === ySplit - 1) || (!ascY && iy === ySplit);
    const frontStyle = isFrontEdge ? ridgeStyle(rowMaxH[frontRow]) : null;

    for (const ix of xOrder) {
      const p00 = projGrid[r0 + ix];
      const p10 = projGrid[r0 + ix + 1];
      const p11 = projGrid[r1 + ix + 1];
      const p01 = projGrid[r1 + ix];

      // Paint opaque quad + paper seam seal before drawing visible constant-wy ridges
      ctx.beginPath();
      ctx.moveTo(p00.sx, p00.sy);
      ctx.lineTo(p10.sx, p10.sy);
      ctx.lineTo(p11.sx, p11.sy);
      ctx.lineTo(p01.sx, p01.sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = pal.paper;
      ctx.lineWidth = 0.75;
      ctx.stroke();

      const area2 =
        (p10.sx - p00.sx) * (p11.sy - p00.sy) -
        (p10.sy - p00.sy) * (p11.sx - p00.sx) +
        (p11.sx - p00.sx) * (p01.sy - p00.sy) -
        (p11.sy - p00.sy) * (p01.sx - p00.sx);

      if (area2 > 0) {
        const ba = ascY ? p00 : p01;
        const bb = ascY ? p10 : p11;
        ctx.strokeStyle = backStyle.strokeStyle;
        ctx.lineWidth = backStyle.lineWidth;
        ctx.beginPath();
        ctx.moveTo(ba.sx, ba.sy);
        ctx.lineTo(bb.sx, bb.sy);
        ctx.stroke();

        if (frontStyle) {
          const fa = ascY ? p01 : p00;
          const fb = ascY ? p11 : p10;
          ctx.strokeStyle = frontStyle.strokeStyle;
          ctx.lineWidth = frontStyle.lineWidth;
          ctx.beginPath();
          ctx.moveTo(fa.sx, fa.sy);
          ctx.lineTo(fb.sx, fb.sy);
          ctx.stroke();
        }
      }
    }
  }

  ctx.restore();
}

function drawMeshTerrain(ctx, terrain, frame, cam, pal) {
  const nx = 84;
  const ny = 54;
  const { xmin, ymin } = WORLD_BOUNDS;
  const { dx, dy, grid } = terrain.sampleGrid(nx, ny);
  const relief = cam.reliefScale;

  const projGrid = new Array(nx * ny);
  for (let iy = 0; iy < ny; iy++) {
    const wy = ymin + iy * dy;
    const off = iy * nx;
    for (let ix = 0; ix < nx; ix++) {
      const wx = xmin + ix * dx;
      const h = grid[off + ix];
      projGrid[off + ix] = frame.project(wx, wy, h * relief);
    }
  }

  const { order: xOrder } = buildAxisOrder(nx - 1, xmin, dx, cam.ex);
  const { order: yOrder } = buildAxisOrder(ny - 1, ymin, dy, -cam.ey);

  const lx = -0.58;
  const ly = 0.42;
  const lz = 0.70;

  for (const iy of yOrder) {
    const r0 = iy * nx;
    const r1 = r0 + nx;

    for (const ix of xOrder) {

      const h00 = grid[r0 + ix];
      const h10 = grid[r0 + ix + 1];
      const h11 = grid[r1 + ix + 1];
      const h01 = grid[r1 + ix];
      const avgH = 0.25 * (h00 + h10 + h11 + h01);

      const p00 = projGrid[r0 + ix];
      const p10 = projGrid[r0 + ix + 1];
      const p11 = projGrid[r1 + ix + 1];
      const p01 = projGrid[r1 + ix];

      const dhdx = ((h10 + h11 - h00 - h01) * 0.5 * relief) / dx;
      const dhdy3d = -((h01 + h11 - h00 - h10) * 0.5 * relief) / dy;
      let nvx = -dhdx;
      let nvy = -dhdy3d;
      let nvz = 1.0;
      const nLen = Math.hypot(nvx, nvy, nvz) || 1;
      nvx /= nLen;
      nvy /= nLen;
      nvz /= nLen;

      const lit = clamp(nvx * lx + nvy * ly + nvz * lz, 0.08, 1.0);
      let lum;
      if (pal.isDark) {
        lum = avgH < 0.04 ? 11 : Math.round(14 + lit * 44 + Math.min(1.2, avgH) * 58);
      } else {
        lum = avgH < 0.04 ? 241 : Math.round(182 + lit * 63 - Math.min(1.2, avgH) * 18);
      }
      ctx.fillStyle = `rgb(${lum},${lum},${lum})`;

      ctx.beginPath();
      ctx.moveTo(p00.sx, p00.sy);
      ctx.lineTo(p10.sx, p10.sy);
      ctx.lineTo(p11.sx, p11.sy);
      ctx.lineTo(p01.sx, p01.sy);
      ctx.closePath();
      ctx.fill();

      if (avgH > 0.05) {
        ctx.strokeStyle = pal.isDark ? "rgba(243,242,238,0.16)" : "rgba(13,13,13,0.18)";
        ctx.lineWidth = 0.45;
        ctx.stroke();
      }
    }
  }
}

function drawStrataTerrain(ctx, contourCache, frame, cam, pal) {
  const relief = cam.reliefScale;
  for (const band of contourCache.bands) {
    const segs = band.segments;
    if (!segs.length) continue;
    const z = band.t * relief;

    if (band.kind === "shore") {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.45;
    } else if (band.kind === "index") {
      ctx.strokeStyle = pal.inkMed;
      ctx.lineWidth = 1.05;
    } else {
      ctx.strokeStyle = pal.inkSoft;
      ctx.lineWidth = 0.65;
    }

    ctx.beginPath();
    for (let i = 0; i < segs.length; i += 4) {
      const a = frame.project(segs[i], segs[i + 1], z);
      const b = frame.project(segs[i + 2], segs[i + 3], z);
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
    }
    ctx.stroke();
  }
}

function evalCubic3D(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    z: uuu * p0.z + 3 * uu * t * p1.z + 3 * u * tt * p2.z + ttt * p3.z
  };
}

export function hitTest3D(sx, sy, width, height, paneState) {
  const { bundle, projectionKey, layers, camera } = paneState;
  const { data, layout, terrainModels } = bundle;
  const proj = layout.projections[projectionKey];
  const terrain = terrainModels[projectionKey];
  const frame = createCameraFrame(width, height, camera);
  const relief = camera.reliefScale;

  if (layers.meso) {
    let bestMeso = null;
    let bestScore = Infinity;
    for (const m of data.mesoNodes) {
      const mp = proj.mesoPos.get(m.id);
      if (!mp) continue;
      const z = terrain.evalHeight(mp.x, mp.y) * relief;
      const sp = frame.project(mp.x, mp.y, z);
      const dist = Math.hypot(sx - sp.sx, sy - sp.sy);
      if (dist <= 9 && dist + sp.depth * 0.1 < bestScore) {
        bestScore = dist + sp.depth * 0.1;
        bestMeso = m;
      }
    }
    if (bestMeso) return { kind: "meso", item: bestMeso };
  }

  let bestMacro = null;
  let bestScore = Infinity;
  for (const n of data.macroNodes) {
    const wp = proj.macroPos.get(n.id);
    if (!wp) continue;
    const z = terrain.evalHeight(wp.x, wp.y) * relief;
    const sp = frame.project(wp.x, wp.y, z);
    const hitR = Math.max(20, layout.radii.get(n.id) * sp.scale * 0.85);
    const dist = Math.hypot(sx - sp.sx, sy - sp.sy);
    if (dist <= hitR && dist < bestScore) {
      bestScore = dist;
      bestMacro = n;
    }
  }
  if (bestMacro) return { kind: "macro", item: bestMacro };
  return null;
}

export function renderScene3D(ctx, width, height, paneState) {
  const pal = getMonochromePalette();
  const {
    bundle,
    projectionKey,
    styleKey,
    layers,
    camera,
    hovered,
    selected,
    animTime,
    reducedMotion,
    isSplitPane
  } = paneState;

  const { data, layout, terrainModels, contourCaches } = bundle;
  const proj = layout.projections[projectionKey];
  const terrain = terrainModels[projectionKey];
  const cCache = contourCaches[projectionKey];
  const frame = createCameraFrame(width, height, camera);
  const relief = camera.reliefScale;
  const maxDepth = data.manifest.totals.max_topo_depth || 202;

  const activeMacroId =
    selected?.kind === "macro"
      ? selected.item.id
      : selected?.kind === "meso"
        ? selected.item.macro_id
        : hovered?.kind === "macro"
          ? hovered.item.id
          : hovered?.kind === "meso"
            ? hovered.item.macro_id
            : null;

  const connectedMacros = new Set();
  if (activeMacroId) {
    connectedMacros.add(activeMacroId);
    for (const e of data.macroEdges) {
      if (e.source === activeMacroId) connectedMacros.add(e.target);
      if (e.target === activeMacroId) connectedMacros.add(e.source);
    }
  }

  ctx.fillStyle = pal.paper;
  ctx.fillRect(0, 0, width, height);

  drawPlinth(ctx, frame, pal, relief, maxDepth);

  if (styleKey === "mesh") {
    drawMeshTerrain(ctx, terrain, frame, { ...camera, ex: frame.ex, ey: frame.ey, ez: frame.ez }, pal);
  } else if (styleKey === "strata") {
    drawStrataTerrain(ctx, cCache, frame, camera, pal);
  } else {
    drawRidgesTerrain(ctx, terrain, frame, { ...camera, ex: frame.ex, ey: frame.ey, ez: frame.ez }, pal);
  }

  if (layers.meso) {
    const projectedMeso = [];
    for (const m of data.mesoNodes) {
      const mp = proj.mesoPos.get(m.id);
      if (!mp) continue;
      const z = terrain.evalHeight(mp.x, mp.y) * relief;
      const sp = frame.project(mp.x, mp.y, z);
      projectedMeso.push({ m, sp });
    }
    projectedMeso.sort((a, b) => b.sp.depth - a.sp.depth);

    for (const { m, sp } of projectedMeso) {
      const isSelected = selected?.kind === "meso" && selected.item.id === m.id;
      const isHovered = hovered?.kind === "meso" && hovered.item.id === m.id;
      const dimAlpha = activeMacroId && m.macro_id !== activeMacroId ? 0.16 : 0.90;
      const rad = 1.4 + m.normalized.file_count.log * 3.0;
      const thmHeavy = m.ontology.theorem_lemma_ratio >= 0.65;

      ctx.save();
      ctx.globalAlpha = isSelected || isHovered ? 1.0 : dimAlpha;
      ctx.beginPath();
      ctx.arc(sp.sx, sp.sy, rad, 0, Math.PI * 2);
      if (thmHeavy) {
        ctx.fillStyle = pal.ink;
        ctx.fill();
        ctx.strokeStyle = pal.paper;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      } else {
        ctx.fillStyle = pal.paper;
        ctx.fill();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 0.95;
        ctx.stroke();
      }
      if (isSelected || isHovered) {
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sp.sx, sp.sy, rad + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (layers.rivers) {
    const edgeLookup = new Set(data.macroEdges.map((e) => `${e.source}->${e.target}`));
    const maxEdgeW = Math.max(1, ...data.macroEdges.map((e) => e.raw_import_count));
    const logMax = Math.max(1.5, Math.log1p(maxEdgeW));
    const strongCutoff = Math.max(4, maxEdgeW * 0.22);
    const ambientCutoff = Math.max(3, maxEdgeW * 0.08);

    const arches = [];
    for (const e of data.macroEdges) {
      const pa = proj.macroPos.get(e.source);
      const pb = proj.macroPos.get(e.target);
      if (!pa || !pb) continue;

      const isDirect = e.is_transitive_reduction;
      const isStrong = e.raw_import_count >= strongCutoff;
      if (!isDirect && !isStrong && !activeMacroId && e.raw_import_count < ambientCutoff) continue;

      const za = terrain.evalHeight(pa.x, pa.y) * relief;
      const zb = terrain.evalHeight(pb.x, pb.y) * relief;

      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const nx = -dy / dist;
      const ny = dx / dist;

      const isMutual = e.is_mutual_pair && e.reciprocity > 0.12;
      const signOffset =
        e.source < e.target ? 1 : edgeLookup.has(`${e.target}->${e.source}`) ? -1 : 1;
      const latAmp = isMutual ? dist * 0.11 * signOffset : dist * 0.05 * signOffset;
      const relW = Math.log1p(e.raw_import_count) / logMax;
      const archApex = Math.max(za, zb) + (0.08 + dist * 0.22 + relW * 0.07) * relief;

      const p0 = { x: pa.x, y: pa.y, z: za };
      const p1 = { x: pa.x + dx * 0.33 + nx * latAmp, y: pa.y + dy * 0.33 + ny * latAmp, z: archApex };
      const p2 = { x: pa.x + dx * 0.67 + nx * latAmp, y: pa.y + dy * 0.67 + ny * latAmp, z: archApex };
      const p3 = { x: pb.x, y: pb.y, z: zb };

      const mid3 = evalCubic3D(p0, p1, p2, p3, 0.5);
      const midProj = frame.project(mid3.x, mid3.y, mid3.z);
      arches.push({ e, p0, p1, p2, p3, midDepth: midProj.depth, isDirect, isStrong, relW });
    }

    arches.sort((a, b) => b.midDepth - a.midDepth);

    for (const arch of arches) {
      const { e, p0, p1, p2, p3, isDirect, isStrong, relW } = arch;
      const touchesFocus =
        !activeMacroId || e.source === activeMacroId || e.target === activeMacroId;
      const alpha = !touchesFocus
        ? 0.08
        : activeMacroId
          ? 0.94
          : isDirect
            ? 0.80
            : isStrong
              ? 0.42
              : 0.22;
      const widthPx = 0.7 + Math.pow(relW, 1.35) * 2.5;

      const samples = [];
      const steps = 22;
      for (let s = 0; s <= steps; s++) {
        const wpt = evalCubic3D(p0, p1, p2, p3, s / steps);
        samples.push(frame.project(wpt.x, wpt.y, wpt.z));
      }

      ctx.save();
      ctx.globalAlpha = alpha;

      if (touchesFocus && (isDirect || isStrong || activeMacroId)) {
        ctx.strokeStyle = pal.halo;
        ctx.lineWidth = widthPx + 2.2;
        ctx.beginPath();
        samples.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.sx, pt.sy) : ctx.lineTo(pt.sx, pt.sy)));
        ctx.stroke();
      }

      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = widthPx;
      if (!isDirect) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      samples.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.sx, pt.sy) : ctx.lineTo(pt.sx, pt.sy)));
      ctx.stroke();
      ctx.setLineDash([]);

      if (touchesFocus && (isDirect || isStrong || activeMacroId)) {
        const iHead = 13;
        const pHead = samples[iHead];
        const pPrev = samples[iHead - 1];
        const ang = Math.atan2(pHead.sy - pPrev.sy, pHead.sx - pPrev.sx);
        const aLen = 4.6 + widthPx * 0.75;
        ctx.lineWidth = Math.max(1.0, widthPx * 0.72);
        ctx.beginPath();
        ctx.moveTo(pHead.sx, pHead.sy);
        ctx.lineTo(pHead.sx - Math.cos(ang - 0.45) * aLen, pHead.sy - Math.sin(ang - 0.45) * aLen);
        ctx.moveTo(pHead.sx, pHead.sy);
        ctx.lineTo(pHead.sx - Math.cos(ang + 0.45) * aLen, pHead.sy - Math.sin(ang + 0.45) * aLen);
        ctx.stroke();
      }

      if (!reducedMotion && touchesFocus && (isDirect || isStrong)) {
        const speed = 0.05 + relW * 0.045;
        const phase = ((animTime * speed + (e.source.charCodeAt(0) % 7) * 0.14) % 1 + 1) % 1;
        const wpt = evalCubic3D(p0, p1, p2, p3, phase);
        const spt = frame.project(wpt.x, wpt.y, wpt.z);
        ctx.fillStyle = pal.paper;
        ctx.beginPath();
        ctx.arc(spt.sx, spt.sy, widthPx * 0.58 + 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.ink;
        ctx.beginPath();
        ctx.arc(spt.sx, spt.sy, widthPx * 0.42 + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  if (layers.spine && proj.spineStations.length > 0) {
    const ordered = [...proj.spineStations].sort((a, b) => a.topo_depth - b.topo_depth);
    const mastTops = ordered.map((st) => {
      const surfZ = terrain.evalHeight(st.x, st.y) * relief;
      const mastH = (st.rank === 0 ? 0.24 : st.rank === 1 ? 0.17 : 0.10) * Math.max(0.7, relief * 1.6);
      const baseP = frame.project(st.x, st.y, surfZ);
      const topP = frame.project(st.x, st.y, surfZ + mastH);
      return { st, baseP, topP };
    });

    ctx.save();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.35;
    ctx.setLineDash([5, 3.5]);
    ctx.beginPath();
    mastTops.forEach(({ topP }, idx) => {
      if (idx === 0) ctx.moveTo(topP.sx, topP.sy);
      else ctx.lineTo(topP.sx, topP.sy);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    for (const { st, baseP, topP } of mastTops) {
      ctx.strokeStyle = pal.inkMed;
      ctx.lineWidth = st.rank === 0 ? 1.5 : 1.0;
      ctx.beginPath();
      ctx.moveTo(baseP.sx, baseP.sy);
      ctx.lineTo(topP.sx, topP.sy);
      ctx.stroke();

      const sz = st.rank === 0 ? 7.5 : st.rank === 1 ? 6.0 : 4.4;
      ctx.fillStyle = pal.paper;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(topP.sx, topP.sy - sz);
      ctx.lineTo(topP.sx + sz * 0.88, topP.sy + sz * 0.68);
      ctx.lineTo(topP.sx - sz * 0.88, topP.sy + sz * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (st.rank === 0) {
        ctx.beginPath();
        ctx.arc(topP.sx, topP.sy, 11.5, 0, Math.PI * 2);
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  if (layers.labels !== false) {
    const placedBoxes = [];
    const overlapArea = (box) => {
      let area = 0;
      for (const b of placedBoxes) {
        const ox = Math.max(0, Math.min(box.x + box.w, b.x + b.w) - Math.max(box.x, b.x));
        const oy = Math.max(0, Math.min(box.y + box.h, b.y + b.h) - Math.max(box.y, b.y));
        area += ox * oy;
      }
      return area;
    };

    const labelOrder = [...data.macroNodes].sort((a, b) => {
      const pa = a.id === "Root" ? 3 : a.id === "Supplements" || a.id === "New.Main" ? 2 : 0;
      const pb = b.id === "Root" ? 3 : b.id === "Supplements" || b.id === "New.Main" ? 2 : 0;
      if (pa !== pb) return pb - pa;
      return b.mass.file_count - a.mass.file_count;
    });

    const isDense = data.macroNodes.length > 22;
    const maxVisible = camera.zoom >= 1.45 || activeMacroId ? labelOrder.length : isSplitPane ? 14 : 18;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let shown = 0;
    for (const n of labelOrder) {
      const forceShow = activeMacroId && connectedMacros.has(n.id);
      if (isDense && shown >= maxVisible && !forceShow) continue;

      const wp = proj.macroPos.get(n.id);
      if (!wp) continue;
      const surfZ = terrain.evalHeight(wp.x, wp.y) * relief;
      const extraLift = n.id === "Root" ? 0.25 * Math.max(0.7, relief * 1.6) : 0.065;
      const peakP = frame.project(wp.x, wp.y, surfZ);
      const labelAnchor = frame.project(wp.x, wp.y, surfZ + extraLift);

      const title = shortTitle(n.id);
      const sub = `${n.mass.file_count.toLocaleString()} · EL ${Math.round(n.stratigraphy.topo_depth_median)}`;
      const baseSize = isSplitPane ? 8.5 : 9.2;
      const fontSize = Math.round(
        Math.max(baseSize, Math.min(13, baseSize + Math.log1p(n.mass.file_count) * 0.30))
      );

      ctx.font = `600 ${fontSize}px "Iowan Old Style", "Palatino Linotype", Georgia, serif`;
      const tw = ctx.measureText(title).width;
      ctx.font = `500 9px ui-monospace, "SF Mono", Menlo, monospace`;
      const sw = ctx.measureText(sub).width;
      const bw = Math.max(tw, sw) + 10;
      const bh = fontSize + 14;

      const candidates = [
        { x: labelAnchor.sx, y: labelAnchor.sy - 14 },
        { x: labelAnchor.sx, y: labelAnchor.sy - 36 },
        { x: labelAnchor.sx + 68, y: labelAnchor.sy - 20 },
        { x: labelAnchor.sx - 68, y: labelAnchor.sy - 20 },
        { x: labelAnchor.sx, y: labelAnchor.sy + 26 },
        { x: labelAnchor.sx + 88, y: labelAnchor.sy + 12 },
        { x: labelAnchor.sx - 88, y: labelAnchor.sy + 12 },
        { x: labelAnchor.sx + 55, y: labelAnchor.sy - 52 },
        { x: labelAnchor.sx - 55, y: labelAnchor.sy - 52 },
        { x: labelAnchor.sx, y: labelAnchor.sy + 52 }
      ];

      let chosen = candidates[0];
      let bestBox = { x: chosen.x - bw / 2, y: chosen.y - bh / 2, w: bw, h: bh };
      let bestPenalty = Infinity;
      let foundClean = false;
      for (let ci = 0; ci < candidates.length; ci++) {
        const c = candidates[ci];
        const topClipPenalty = c.y - bh / 2 < 96 ? 1e6 : 0;
        const box = { x: c.x - bw / 2, y: c.y - bh / 2, w: bw, h: bh };
        const ov = overlapArea(box);
        const penalty = topClipPenalty + ov * 10 + ci * 2;
        if (ov === 0 && topClipPenalty === 0) {
          chosen = c;
          bestBox = box;
          foundClean = true;
          break;
        }
        if (penalty < bestPenalty) {
          bestPenalty = penalty;
          chosen = c;
          bestBox = box;
        }
      }
      if (isDense && !foundClean && !forceShow) continue;
      placedBoxes.push(bestBox);
      shown += 1;

      const dimmed = activeMacroId && !connectedMacros.has(n.id);
      ctx.save();
      ctx.globalAlpha = dimmed ? 0.24 : 1.0;

      ctx.strokeStyle = pal.inkSoft;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(peakP.sx, peakP.sy);
      ctx.lineTo(chosen.x, chosen.y + 12);
      ctx.stroke();

      ctx.font = `600 ${fontSize}px "Iowan Old Style", "Palatino Linotype", Georgia, serif`;
      ctx.lineJoin = "round";
      ctx.lineWidth = 5.2;
      ctx.strokeStyle = pal.halo;
      ctx.strokeText(title, chosen.x, chosen.y - 5);
      ctx.fillStyle = pal.ink;
      ctx.fillText(title, chosen.x, chosen.y - 5);

      ctx.font = `500 9px ui-monospace, "SF Mono", Menlo, monospace`;
      ctx.lineWidth = 4.0;
      ctx.strokeStyle = pal.halo;
      ctx.strokeText(sub, chosen.x, chosen.y + 7.5);
      ctx.fillStyle = pal.inkMed;
      ctx.fillText(sub, chosen.x, chosen.y + 7.5);

      ctx.restore();
    }
  }
}
