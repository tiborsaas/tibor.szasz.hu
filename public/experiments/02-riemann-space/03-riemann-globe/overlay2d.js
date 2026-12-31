// Canvas 2D spherical overlay: orbital great-circle arches, interior armillary chords, meso settlements & filaments, RH spine masts, labels, and ray-sphere hit testing.

import { CAM_DIST, clamp, slerpUnitVec3 } from "./camera.js";
import { shortTitle } from "./sphere-layout.js";

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function ensureSurfaceHeights(bundle, projectionKey) {
  if (!bundle.surfaceHeights) bundle.surfaceHeights = {};
  if (bundle.surfaceHeights[projectionKey]) return bundle.surfaceHeights[projectionKey];

  const terrain = bundle.terrains[projectionKey];
  const proj = bundle.layout.projections[projectionKey];
  const macroH = new Map();
  const mesoH = new Map();
  const spineH = [];

  for (const [id, v] of proj.macroVecs.entries()) {
    macroH.set(id, terrain.evalHeight(v.x, v.y, v.z));
  }
  for (const [id, v] of proj.mesoVecs.entries()) {
    mesoH.set(id, terrain.evalHeight(v.x, v.y, v.z));
  }
  for (const st of proj.spineStations) {
    spineH.push(terrain.evalHeight(st.x, st.y, st.z));
  }

  const cache = { macroH, mesoH, spineH };
  bundle.surfaceHeights[projectionKey] = cache;
  return cache;
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x
  };
}

function safeOrthoNormal(a, b) {
  const c = cross(a, b);
  const len = Math.hypot(c.x, c.y, c.z);
  if (len > 1e-4) return { x: c.x / len, y: c.y / len, z: c.z / len };
  const ref = Math.abs(a.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
  const c2 = cross(a, ref);
  const l2 = Math.hypot(c2.x, c2.y, c2.z) || 1;
  return { x: c2.x / l2, y: c2.y / l2, z: c2.z / l2 };
}

function drawSegmentedPath(ctx, samples, occlude, dashed, widthPx, strokeStyle, haloStyle, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const traceVisibleRuns = () => {
    ctx.beginPath();
    let penDown = false;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (occlude && s.occ) {
        penDown = false;
        continue;
      }
      if (!penDown) {
        ctx.moveTo(s.sx, s.sy);
        penDown = true;
      } else {
        ctx.lineTo(s.sx, s.sy);
      }
    }
    ctx.stroke();
  };

  if (haloStyle) {
    ctx.strokeStyle = haloStyle;
    ctx.lineWidth = widthPx + 2.2;
    traceVisibleRuns();
  }

  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = widthPx;
  if (dashed) ctx.setLineDash([4, 4]);
  traceVisibleRuns();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawArrowhead(ctx, pPrev, pHead, widthPx, strokeStyle, alpha) {
  const dx = pHead.sx - pPrev.sx;
  const dy = pHead.sy - pPrev.sy;
  if (Math.hypot(dx, dy) < 0.5) return;
  const ang = Math.atan2(dy, dx);
  const aLen = 4.6 + widthPx * 0.75;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = Math.max(1.0, widthPx * 0.72);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pHead.sx, pHead.sy);
  ctx.lineTo(pHead.sx - Math.cos(ang - 0.45) * aLen, pHead.sy - Math.sin(ang - 0.45) * aLen);
  ctx.moveTo(pHead.sx, pHead.sy);
  ctx.lineTo(pHead.sx - Math.cos(ang + 0.45) * aLen, pHead.sy - Math.sin(ang + 0.45) * aLen);
  ctx.stroke();
  ctx.restore();
}

function drawBezel(ctx, frame, pal, projectionKey) {
  const cx = frame.cx;
  const cy = frame.cy;
  const r = frame.baseRadiusPx + 11;

  ctx.save();
  ctx.strokeStyle = pal.inkFaint;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = pal.inkSoft;
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const tick = i % 6 === 0 ? 5.5 : 2.6;
    ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(a) * (r + tick), cy + Math.sin(a) * (r + tick));
  }
  ctx.stroke();

  ctx.fillStyle = pal.inkSoft;
  ctx.font = `500 8.5px ui-monospace, "SF Mono", Menlo, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (projectionKey === "riemann") {
    ctx.fillText("N · MAIN", cx, cy - r - 12);
    ctx.fillText("S · EL 0", cx, cy + r + 12);
  } else {
    ctx.fillText("W · EL 0", cx - r - 24, cy);
    ctx.fillText("E · MAIN", cx + r + 24, cy);
  }
  ctx.restore();
}

export function renderGlobeOverlay(ctx, width, height, frame, paneState) {
  ctx.clearRect(0, 0, width, height);

  const {
    bundle,
    projectionKey,
    styleKey,
    layers,
    camera,
    reliefMultiplier,
    hovered,
    selected,
    animTime,
    reducedMotion,
    isSplitPane,
    pal
  } = paneState;

  const { data, layout } = bundle;
  const proj = layout.projections[projectionKey];
  const heights = ensureSurfaceHeights(bundle, projectionKey);
  const isArmillary = styleKey === "armillary";
  const isRelief = styleKey === "relief";
  const reliefGain = isRelief ? 0.14 * reliefMultiplier : 0.0;

  const surfR = (h) => (isRelief ? 1.0 + h * reliefGain : 1.003);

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
  const activeMesoId =
    selected?.kind === "meso"
      ? selected.item.id
      : hovered?.kind === "meso"
        ? hovered.item.id
        : null;

  const connectedMacros = new Set();
  if (activeMacroId) {
    connectedMacros.add(activeMacroId);
    for (const e of data.macroEdges) {
      if (e.source === activeMacroId) connectedMacros.add(e.target);
      if (e.target === activeMacroId) connectedMacros.add(e.source);
    }
  }

  drawBezel(ctx, frame, pal, projectionKey);

  // 1. Macro dependency rivers (orbital great-circle arches in opaque modes; interior chords in armillary)
  if (layers.rivers) {
    const edgeLookup = new Set(data.macroEdges.map((e) => `${e.source}->${e.target}`));
    const maxEdgeW = Math.max(1, ...data.macroEdges.map((e) => e.raw_import_count));
    const logMax = Math.max(1.5, Math.log1p(maxEdgeW));
    const strongCutoff = Math.max(4, maxEdgeW * 0.22);
    const ambientCutoff = Math.max(3, maxEdgeW * 0.08);

    const curves = [];
    for (const e of data.macroEdges) {
      const va = proj.macroVecs.get(e.source);
      const vb = proj.macroVecs.get(e.target);
      if (!va || !vb) continue;

      const isDirect = e.is_transitive_reduction;
      const isStrong = e.raw_import_count >= strongCutoff;
      const touchesFocus =
        activeMacroId && (e.source === activeMacroId || e.target === activeMacroId);
      if (!isDirect && !isStrong && !touchesFocus && e.raw_import_count < ambientCutoff) {
        continue;
      }

      const rA = surfR(heights.macroH.get(e.source) || 0);
      const rB = surfR(heights.macroH.get(e.target) || 0);
      const dot = clamp(va.x * vb.x + va.y * vb.y + va.z * vb.z, -0.9999, 0.9999);
      const angDist = Math.acos(dot);
      const nLat = safeOrthoNormal(va, vb);
      const isMutual = e.is_mutual_pair && e.reciprocity > 0.12;
      const signOffset =
        e.source < e.target ? 1 : edgeLookup.has(`${e.target}->${e.source}`) ? -1 : 1;
      const latAmp = (isMutual ? 0.095 : 0.04) * Math.min(1.2, angDist) * signOffset;
      const relW = Math.log1p(e.raw_import_count) / logMax;

      const steps = 26;
      const samples = [];
      let midDepth = 0;
      let midVz = 0;

      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const bow = Math.sin(Math.PI * t);
        let px, py, pz;

        if (isArmillary) {
          // Interior geodesic chord curving inward through the sphere
          const lx = va.x * (1 - t) + vb.x * t;
          const ly = va.y * (1 - t) + vb.y * t;
          const lz = va.z * (1 - t) + vb.z * t;
          const sag = 1.0 - 0.16 * bow;
          px = lx * sag + nLat.x * latAmp * bow;
          py = ly * sag + nLat.y * latAmp * bow;
          pz = lz * sag + nLat.z * latAmp * bow;
        } else {
          const u = slerpUnitVec3(va, vb, t);
          const ox = u.x + nLat.x * latAmp * bow;
          const oy = u.y + nLat.y * latAmp * bow;
          const oz = u.z + nLat.z * latAmp * bow;
          const inv = 1 / (Math.hypot(ox, oy, oz) || 1);
          const rBase = rA * (1 - t) + rB * t;
          const archLift = (0.055 + angDist * 0.14 + relW * 0.055) * (isRelief ? 0.72 + 0.28 * reliefMultiplier : 0.85);
          const r = rBase + bow * archLift;
          px = ox * inv * r;
          py = oy * inv * r;
          pz = oz * inv * r;
        }

        const pr = frame.project(px, py, pz);
        pr.occ = !isArmillary && frame.isPointOccluded(pr.vx, pr.vy, pr.vz, 0.992);
        samples.push(pr);
        if (s === steps >> 1) {
          midDepth = pr.depth;
          midVz = pr.vz;
        }
      }

      curves.push({ e, va, vb, rA, rB, nLat, latAmp, angDist, relW, isDirect, isStrong, samples, midDepth, midVz });
    }

    curves.sort((a, b) => b.midDepth - a.midDepth);

    for (const c of curves) {
      const { e, va, vb, rA, rB, nLat, latAmp, angDist, relW, isDirect, isStrong, samples, midVz } = c;
      const touchesFocus =
        !activeMacroId || e.source === activeMacroId || e.target === activeMacroId;
      let alpha = !touchesFocus
        ? 0.07
        : activeMacroId
          ? 0.92
          : isDirect
            ? 0.78
            : isStrong
              ? 0.42
              : 0.22;

      if (isArmillary) {
        alpha *= 0.24 + 0.76 * smoothstep(-0.85, 0.75, midVz);
      }

      const widthPx = 0.7 + Math.pow(relW, 1.35) * 2.4;
      const useHalo = !isArmillary && touchesFocus && (isDirect || isStrong || activeMacroId);

      drawSegmentedPath(
        ctx,
        samples,
        !isArmillary,
        !isDirect,
        widthPx,
        pal.ink,
        useHalo ? pal.halo : null,
        alpha
      );

      if (touchesFocus && (isDirect || isStrong || activeMacroId)) {
        const iHead = 15;
        const pHead = samples[iHead];
        const pPrev = samples[iHead - 1];
        if (isArmillary || (!pHead.occ && !pPrev.occ)) {
          drawArrowhead(ctx, pPrev, pHead, widthPx, pal.ink, alpha);
        }
      }

      if (!reducedMotion && touchesFocus && (isDirect || isStrong)) {
        const speed = 0.055 + relW * 0.045;
        const phase = ((animTime * speed + (e.source.charCodeAt(0) % 7) * 0.14) % 1 + 1) % 1;
        const bow = Math.sin(Math.PI * phase);
        let px, py, pz;
        if (isArmillary) {
          const lx = va.x * (1 - phase) + vb.x * phase;
          const ly = va.y * (1 - phase) + vb.y * phase;
          const lz = va.z * (1 - phase) + vb.z * phase;
          const sag = 1.0 - 0.16 * bow;
          px = lx * sag + nLat.x * latAmp * bow;
          py = ly * sag + nLat.y * latAmp * bow;
          pz = lz * sag + nLat.z * latAmp * bow;
        } else {
          const u = slerpUnitVec3(va, vb, phase);
          const ox = u.x + nLat.x * latAmp * bow;
          const oy = u.y + nLat.y * latAmp * bow;
          const oz = u.z + nLat.z * latAmp * bow;
          const inv = 1 / (Math.hypot(ox, oy, oz) || 1);
          const rBase = rA * (1 - phase) + rB * phase;
          const archLift = (0.055 + angDist * 0.14 + relW * 0.055) * (isRelief ? 0.72 + 0.28 * reliefMultiplier : 0.85);
          const r = rBase + bow * archLift;
          px = ox * inv * r;
          py = oy * inv * r;
          pz = oz * inv * r;
        }
        const spt = frame.project(px, py, pz);
        if (isArmillary || !frame.isPointOccluded(spt.vx, spt.vy, spt.vz, 0.992)) {
          ctx.save();
          ctx.globalAlpha = isArmillary ? 0.28 + 0.72 * smoothstep(-0.85, 0.75, spt.vz) : 1.0;
          ctx.fillStyle = pal.paper;
          ctx.beginPath();
          ctx.arc(spt.sx, spt.sy, widthPx * 0.58 + 1.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pal.ink;
          ctx.beginPath();
          ctx.arc(spt.sx, spt.sy, widthPx * 0.42 + 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  // 2. Focus Cone: Meso-to-Meso dependency filaments when inspecting a macro or meso node
  if (layers.meso && (activeMacroId || activeMesoId) && data.mesoEdges?.length) {
    const candidates = [];
    for (const e of data.mesoEdges) {
      if (activeMesoId) {
        if (e.source === activeMesoId || e.target === activeMesoId) candidates.push(e);
      } else {
        const ms = data.mesoById.get(e.source);
        const mt = data.mesoById.get(e.target);
        if (ms?.macro_id === activeMacroId || mt?.macro_id === activeMacroId) {
          candidates.push(e);
        }
      }
    }
    candidates.sort((a, b) => b.raw_import_count - a.raw_import_count);
    const topFilaments = candidates.slice(0, 36);

    for (const e of topFilaments) {
      const va = proj.mesoVecs.get(e.source);
      const vb = proj.mesoVecs.get(e.target);
      if (!va || !vb) continue;
      const rA = surfR(heights.mesoH.get(e.source) || 0);
      const rB = surfR(heights.mesoH.get(e.target) || 0);
      const ms = data.mesoById.get(e.source);
      const mt = data.mesoById.get(e.target);
      const isInternal = ms?.macro_id === mt?.macro_id;

      const steps = 14;
      const samples = [];
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const u = slerpUnitVec3(va, vb, t);
        const lift = (isInternal ? 0.018 : 0.045) * Math.sin(Math.PI * t);
        const r = rA * (1 - t) + rB * t + lift;
        const pr = frame.project(u.x * r, u.y * r, u.z * r);
        pr.occ = !isArmillary && frame.isPointOccluded(pr.vx, pr.vy, pr.vz, 0.992);
        samples.push(pr);
      }
      const alpha = activeMesoId ? 0.82 : isInternal ? 0.56 : 0.34;
      drawSegmentedPath(ctx, samples, !isArmillary, !isInternal, 0.9, pal.inkMed, null, alpha);
      const pHead = samples[9];
      const pPrev = samples[8];
      if (isArmillary || (!pHead.occ && !pPrev.occ)) {
        drawArrowhead(ctx, pPrev, pHead, 0.8, pal.inkMed, alpha);
      }
    }
  }

  // 3. Meso Settlements
  if (layers.meso) {
    const mesoList = [];
    for (const m of data.mesoNodes) {
      const v = proj.mesoVecs.get(m.id);
      if (!v) continue;
      const r = surfR(heights.mesoH.get(m.id) || 0);
      const pr = frame.project(v.x * r, v.y * r, v.z * r);
      const occ = !isArmillary && frame.isPointOccluded(pr.vx, pr.vy, pr.vz, 0.992);
      if (occ) continue;
      mesoList.push({ m, pr });
    }
    mesoList.sort((a, b) => b.pr.depth - a.pr.depth);

    for (const { m, pr } of mesoList) {
      const isSelected = selected?.kind === "meso" && selected.item.id === m.id;
      const isHovered = hovered?.kind === "meso" && hovered.item.id === m.id;
      let alpha = activeMacroId && m.macro_id !== activeMacroId ? 0.14 : 0.88;
      if (isArmillary && pr.vz < 0) alpha *= 0.25;
      if (isSelected || isHovered) alpha = 1.0;

      const rad = 1.45 + m.normalized.file_count.log * 2.9;
      const thmHeavy = m.ontology.theorem_lemma_ratio >= 0.65;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, rad, 0, Math.PI * 2);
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
        ctx.arc(pr.sx, pr.sy, rad + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 4. RH Spine radial survey masts & triangulation arc
  if (layers.spine && proj.spineStations.length > 0) {
    const indexed = proj.spineStations.map((st, i) => ({ st, h: heights.spineH[i] || 0 }));
    indexed.sort((a, b) => a.st.topo_depth - b.st.topo_depth);

    const masts = indexed.map(({ st, h }) => {
      const rBase = surfR(h);
      const mastH =
        (st.rank === 0 ? 0.17 : st.rank === 1 ? 0.12 : 0.075) *
        (isRelief ? 0.72 + 0.32 * reliefMultiplier : 0.88);
      const rTop = rBase + mastH;
      const baseP = frame.project(st.x * rBase, st.y * rBase, st.z * rBase);
      const topP = frame.project(st.x * rTop, st.y * rTop, st.z * rTop);
      baseP.occ = !isArmillary && frame.isPointOccluded(baseP.vx, baseP.vy, baseP.vz, 0.992);
      topP.occ = !isArmillary && frame.isPointOccluded(topP.vx, topP.vy, topP.vz, 0.992);
      return { st, baseP, topP };
    });

    ctx.save();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([5, 3.5]);
    ctx.beginPath();
    let penDown = false;
    for (const m of masts) {
      if (!isArmillary && m.topP.occ) {
        penDown = false;
        continue;
      }
      if (!penDown) {
        ctx.moveTo(m.topP.sx, m.topP.sy);
        penDown = true;
      } else {
        ctx.lineTo(m.topP.sx, m.topP.sy);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);

    for (const { st, baseP, topP } of masts) {
      if (!isArmillary && topP.occ) continue;
      ctx.globalAlpha = isArmillary && topP.vz < 0 ? 0.28 : 1.0;

      if (isArmillary || !baseP.occ) {
        ctx.strokeStyle = pal.inkMed;
        ctx.lineWidth = st.rank === 0 ? 1.5 : 1.0;
        ctx.beginPath();
        ctx.moveTo(baseP.sx, baseP.sy);
        ctx.lineTo(topP.sx, topP.sy);
        ctx.stroke();
      }

      const sz = st.rank === 0 ? 7.4 : st.rank === 1 ? 5.8 : 4.2;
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

  // 5. Cartographic Labels (macro + progressive semantic zoom meso labels)
  if (layers.labels) {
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
    const minVz = isArmillary ? 0.04 : 0.14;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let shown = 0;
    for (const n of labelOrder) {
      const forceShow = activeMacroId && connectedMacros.has(n.id);
      if (isDense && shown >= maxVisible && !forceShow) continue;

      const v = proj.macroVecs.get(n.id);
      if (!v) continue;
      const rSurf = surfR(heights.macroH.get(n.id) || 0);
      const extraLift = n.id === "Root" ? 0.18 : 0.05;
      const peakP = frame.project(v.x * rSurf, v.y * rSurf, v.z * rSurf);
      const labelAnchor = frame.project(v.x * (rSurf + extraLift), v.y * (rSurf + extraLift), v.z * (rSurf + extraLift));

      if (labelAnchor.vz < minVz && !forceShow) continue;
      if (labelAnchor.vz < -0.08) continue;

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
        { x: labelAnchor.sx, y: labelAnchor.sy - 34 },
        { x: labelAnchor.sx - 92, y: labelAnchor.sy + 8 },
        { x: labelAnchor.sx + 66, y: labelAnchor.sy - 18 },
        { x: labelAnchor.sx - 66, y: labelAnchor.sy - 18 },
        { x: labelAnchor.sx, y: labelAnchor.sy + 26 },
        { x: labelAnchor.sx - 84, y: labelAnchor.sy + 42 },
        { x: labelAnchor.sx, y: labelAnchor.sy + 56 },
        { x: labelAnchor.sx + 84, y: labelAnchor.sy + 12 },
        { x: labelAnchor.sx - 84, y: labelAnchor.sy + 12 },
        { x: labelAnchor.sx + 54, y: labelAnchor.sy - 50 },
        { x: labelAnchor.sx - 54, y: labelAnchor.sy - 50 }
      ];

      let chosen = candidates[0];
      let bestBox = { x: chosen.x - bw / 2, y: chosen.y - bh / 2, w: bw, h: bh };
      let bestPenalty = Infinity;
      let foundClean = false;

      for (let ci = 0; ci < candidates.length; ci++) {
        const c = candidates[ci];
        const topClipPenalty = c.y - bh / 2 < 110 ? 1e6 : 0;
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

      const limbFade = smoothstep(minVz, minVz + 0.25, labelAnchor.vz);
      const dimmed = activeMacroId && !connectedMacros.has(n.id);
      ctx.save();
      ctx.globalAlpha = (dimmed ? 0.24 : 1.0) * (0.35 + 0.65 * limbFade);

      ctx.strokeStyle = pal.inkSoft;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(peakP.sx, peakP.sy);
      ctx.lineTo(chosen.x, chosen.y + 11);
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

    // Progressive meso province labels when zoomed in or focusing a continent
    if (layers.meso && (camera.zoom >= 1.55 || activeMacroId)) {
      const mesoCandidates = data.mesoNodes
        .filter((m) => (activeMacroId ? m.macro_id === activeMacroId : true))
        .sort((a, b) => b.mass.file_count - a.mass.file_count)
        .slice(0, activeMacroId ? 16 : 22);

      ctx.font = `500 8.5px ui-monospace, "SF Mono", Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (const m of mesoCandidates) {
        const v = proj.mesoVecs.get(m.id);
        if (!v) continue;
        const r = surfR(heights.mesoH.get(m.id) || 0);
        const pr = frame.project(v.x * r, v.y * r, v.z * r);
        if (pr.vz < 0.25) continue;
        if (!isArmillary && frame.isPointOccluded(pr.vx, pr.vy, pr.vz, 0.992)) continue;

        const label = m.label || m.id.split(".").slice(-1)[0];
        const w = ctx.measureText(label).width + 8;
        const box = { x: pr.sx - w / 2, y: pr.sy - 16, w, h: 12 };
        if (box.y < 126 || overlapArea(box) > 0) continue;
        placedBoxes.push(box);

        ctx.save();
        ctx.globalAlpha = 0.85 * smoothstep(0.25, 0.5, pr.vz);
        ctx.lineJoin = "round";
        ctx.lineWidth = 3.6;
        ctx.strokeStyle = pal.halo;
        ctx.strokeText(label, pr.sx, pr.sy - 10);
        ctx.fillStyle = pal.inkMed;
        ctx.fillText(label, pr.sx, pr.sy - 10);
        ctx.restore();
      }
    }
  }
}

export function hitTestGlobe(mx, my, frame, paneState) {
  const { bundle, projectionKey, styleKey, layers, reliefMultiplier } = paneState;
  const { data, layout } = bundle;
  const proj = layout.projections[projectionKey];
  const heights = ensureSurfaceHeights(bundle, projectionKey);
  const isArmillary = styleKey === "armillary";
  const isRelief = styleKey === "relief";
  const reliefGain = isRelief ? 0.14 * reliefMultiplier : 0.0;
  const surfR = (h) => (isRelief ? 1.0 + h * reliefGain : 1.003);

  // 1. Test front-facing meso dots first
  if (layers.meso) {
    let bestMeso = null;
    let bestScreenDist = 11;
    let bestDepth = Infinity;
    for (const m of data.mesoNodes) {
      const v = proj.mesoVecs.get(m.id);
      if (!v) continue;
      const r = surfR(heights.mesoH.get(m.id) || 0);
      const pr = frame.project(v.x * r, v.y * r, v.z * r);
      if (pr.vz < 0.0) continue;
      if (!isArmillary && frame.isPointOccluded(pr.vx, pr.vy, pr.vz, 0.992)) continue;
      const d = Math.hypot(mx - pr.sx, my - pr.sy);
      if (d <= bestScreenDist && (d < bestScreenDist - 1.5 || pr.depth < bestDepth)) {
        bestScreenDist = d;
        bestDepth = pr.depth;
        bestMeso = m;
      }
    }
    if (bestMeso) return { kind: "meso", item: bestMeso };
  }

  // 2. Ray-sphere intersection against globe surface
  const invScale = 1 / (frame.baseRadiusPx * frame.tanScale);
  const rx = (mx - frame.cx) * invScale;
  const ry = -(my - frame.cy) * invScale;
  const rz = -1.0;
  const rLen = Math.hypot(rx, ry, rz);
  const dx = rx / rLen;
  const dy = ry / rLen;
  const dz = rz / rLen;

  const occR = isRelief ? 1.0 + 0.05 * reliefMultiplier : 1.0;
  const b = 2 * CAM_DIST * dz;
  const c = CAM_DIST * CAM_DIST - occR * occR;
  const disc = b * b - 4 * c;

  if (disc >= 0) {
    const t = (-b - Math.sqrt(disc)) * 0.5;
    if (t > 0) {
      const vx = t * dx;
      const vy = t * dy;
      const vz = CAM_DIST + t * dz;
      const viewMat = frame.getViewMatrix();
      // Transpose of orthonormal 3x3 view rotation maps view -> world
      const wx = viewMat[0] * vx + viewMat[1] * vy + viewMat[2] * vz;
      const wy = viewMat[4] * vx + viewMat[5] * vy + viewMat[6] * vz;
      const wz = viewMat[8] * vx + viewMat[9] * vy + viewMat[10] * vz;
      const wInv = 1 / (Math.hypot(wx, wy, wz) || 1);
      const ux = wx * wInv;
      const uy = wy * wInv;
      const uz = wz * wInv;

      let bestMacro = null;
      let bestNorm = Infinity;
      for (const n of data.macroNodes) {
        const mv = proj.macroVecs.get(n.id);
        const rad = layout.radii.get(n.id) || 0.14;
        if (!mv) continue;
        const dot = clamp(ux * mv.x + uy * mv.y + uz * mv.z, -1, 1);
        const ang = Math.acos(dot);
        const norm = ang / Math.max(rad, 0.12);
        if (norm <= 1.22 && norm < bestNorm) {
          bestNorm = norm;
          bestMacro = n;
        }
      }
      if (bestMacro) return { kind: "macro", item: bestMacro };
    }
  }

  // 3. Fallback screen-space check for tall elevated peaks near the silhouette (e.g., Main summit)
  let bestScreenMacro = null;
  let bestDist = 22;
  for (const n of data.macroNodes) {
    const mv = proj.macroVecs.get(n.id);
    if (!mv) continue;
    const r = surfR(heights.macroH.get(n.id) || 0);
    const pr = frame.project(mv.x * r, mv.y * r, mv.z * r);
    if (pr.vz < -0.05) continue;
    const d = Math.hypot(mx - pr.sx, my - pr.sy);
    if (d < bestDist) {
      bestDist = d;
      bestScreenMacro = n;
    }
  }
  if (bestScreenMacro) return { kind: "macro", item: bestScreenMacro };

  return null;
}
