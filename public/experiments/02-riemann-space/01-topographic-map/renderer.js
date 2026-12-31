// Plate 01: Dataset-agnostic high-DPI 2D monochrome cartographic renderer.

import { getMonochromePalette } from "../shared/chrome.js";
import { dominantTrait, shortTitle } from "../shared/layout.js";
import { WORLD_BOUNDS } from "../shared/terrain.js";

function cubicPoint(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
  };
}

function cubicTangent(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return {
    x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
    y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y)
  };
}

function edgeCurveGeometry(pa, pb, isMutual, signOffset) {
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const len = Math.hypot(dx, dy) || 0.001;
  const nx = -dy / len;
  const ny = dx / len;
  const curveAmp = isMutual ? len * 0.14 * signOffset : len * 0.08 * signOffset;
  return {
    p0: pa,
    p1: { x: pa.x + dx * 0.33 + nx * curveAmp, y: pa.y + dy * 0.33 + ny * curveAmp },
    p2: { x: pa.x + dx * 0.67 + nx * curveAmp, y: pa.y + dy * 0.67 + ny * curveAmp },
    p3: pb
  };
}

function drawReasoningTexture(ctx, node, center, r, clipPath, pal, worldScale) {
  const { dim } = dominantTrait(node);
  ctx.save();
  ctx.clip(clipPath);
  ctx.fillStyle = pal.landFill;
  ctx.fill(clipPath);

  ctx.strokeStyle = pal.inkFaint;
  ctx.fillStyle = pal.inkFaint;
  ctx.lineWidth = 0.7 / worldScale;

  const step = Math.max(0.012, r * 0.14);

  if (dim === "constructive_term_ratio") {
    ctx.beginPath();
    for (let x = center.x - r; x <= center.x + r; x += step) {
      ctx.moveTo(x, center.y - r);
      ctx.lineTo(x, center.y + r);
    }
    for (let y = center.y - r; y <= center.y + r; y += step) {
      ctx.moveTo(center.x - r, y);
      ctx.lineTo(center.x + r, y);
    }
    ctx.stroke();
  } else if (dim === "algebraic_rewrite" || dim === "deductive_cadence") {
    const angle = dim === "algebraic_rewrite" ? 0.68 : -0.68;
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(angle);
    ctx.beginPath();
    for (let x = -r * 1.4; x <= r * 1.4; x += step * 0.85) {
      ctx.moveTo(x, -r * 1.4);
      ctx.lineTo(x, r * 1.4);
    }
    ctx.stroke();
    ctx.restore();
  } else if (dim === "analytic_bounds") {
    ctx.beginPath();
    for (let rr = step * 0.8; rr <= r; rr += step * 0.9) {
      ctx.moveTo(center.x + rr, center.y);
      ctx.arc(center.x, center.y, rr, 0, Math.PI * 2);
    }
    ctx.stroke();
  } else if (dim === "case_branching" || dim === "structural_recursive") {
    const spokes = dim === "case_branching" ? 18 : 12;
    ctx.beginPath();
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * Math.PI * 2;
      ctx.moveTo(center.x + Math.cos(a) * step * 0.7, center.y + Math.sin(a) * step * 0.7);
      ctx.lineTo(center.x + Math.cos(a) * r, center.y + Math.sin(a) * r);
    }
    ctx.stroke();
  } else if (dim === "indirect_classical") {
    ctx.setLineDash([3 / worldScale, 3 / worldScale]);
    ctx.beginPath();
    for (let rr = step; rr <= r; rr += step) {
      ctx.moveTo(center.x + rr, center.y);
      ctx.arc(center.x, center.y, rr, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const cStep = step * 1.3;
    const arm = 2.4 / worldScale;
    ctx.beginPath();
    for (let x = center.x - r; x <= center.x + r; x += cStep) {
      for (let y = center.y - r; y <= center.y + r; y += cStep) {
        ctx.moveTo(x - arm, y);
        ctx.lineTo(x + arm, y);
        ctx.moveTo(x, y - arm);
        ctx.lineTo(x, y + arm);
      }
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function renderMap(ctx, width, height, paneState) {
  const pal = getMonochromePalette();
  const {
    bundle,
    projectionKey,
    layers,
    camera,
    hovered,
    selected,
    animTime,
    reducedMotion,
    isSplitPane
  } = paneState;

  const { data, layout, contourCaches } = bundle;
  const proj = layout.projections[projectionKey];
  const cCache = contourCaches[projectionKey];
  const radii = layout.radii;

  const worldW = WORLD_BOUNDS.xmax - WORLD_BOUNDS.xmin;
  const worldH = WORLD_BOUNDS.ymax - WORLD_BOUNDS.ymin;
  const fitScale = Math.min((width * 0.92) / worldW, (height * 0.84) / worldH);
  const scale = fitScale * camera.zoom;
  const cxScreen = width * 0.5 + camera.panX;
  const cyScreen = height * 0.5 + camera.panY;

  const worldToScreen = (wx, wy) => ({
    x: cxScreen + wx * scale,
    y: cyScreen + wy * scale
  });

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

  ctx.save();
  ctx.translate(cxScreen, cyScreen);
  ctx.scale(scale, scale);

  ctx.strokeStyle = pal.inkWhisper;
  ctx.lineWidth = 0.7 / scale;
  ctx.beginPath();
  for (let gx = -1.0; gx <= 1.001; gx += 0.2) {
    ctx.moveTo(gx, WORLD_BOUNDS.ymin);
    ctx.lineTo(gx, WORLD_BOUNDS.ymax);
  }
  for (let gy = -0.6; gy <= 0.601; gy += 0.2) {
    ctx.moveTo(WORLD_BOUNDS.xmin, gy);
    ctx.lineTo(WORLD_BOUNDS.xmax, gy);
  }
  ctx.stroke();

  ctx.strokeStyle = pal.inkSoft;
  ctx.lineWidth = 1.1 / scale;
  ctx.strokeRect(WORLD_BOUNDS.xmin, WORLD_BOUNDS.ymin, worldW, worldH);
  ctx.lineWidth = 0.5 / scale;
  const inset = 0.012;
  ctx.strokeRect(
    WORLD_BOUNDS.xmin + inset,
    WORLD_BOUNDS.ymin + inset,
    worldW - inset * 2,
    worldH - inset * 2
  );

  if (layers.contours) {
    ctx.fillStyle = pal.inkFaint;
    const pts = cCache.stipplePoints;
    const dotSize = 1.35 / scale;
    for (let i = 0; i < pts.length; i += 2) {
      ctx.fillRect(pts[i], pts[i + 1], dotSize, dotSize);
    }

    for (const band of cCache.bands) {
      if (band.kind === "shore") {
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.45 / scale;
      } else if (band.kind === "index") {
        ctx.strokeStyle = pal.inkSoft;
        ctx.lineWidth = 0.95 / scale;
      } else {
        ctx.strokeStyle = pal.inkFaint;
        ctx.lineWidth = 0.55 / scale;
      }
      ctx.stroke(band.path);
    }
  }

  if (layers.textures) {
    for (const n of data.macroNodes) {
      const dimAlpha = activeMacroId && !connectedMacros.has(n.id) ? 0.25 : 1.0;
      ctx.save();
      ctx.globalAlpha = dimAlpha;
      const p = proj.macroPos.get(n.id);
      const r = radii.get(n.id);
      const clipPath = cCache.macroClipPaths.get(n.id);
      if (p && clipPath) {
        drawReasoningTexture(ctx, n, p, r, clipPath, pal, scale);
      }
      if (activeMacroId === n.id && clipPath) {
        ctx.fillStyle = pal.landFillHover;
        ctx.fill(clipPath);
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.6 / scale;
        ctx.stroke(clipPath);
      }
      ctx.restore();
    }
  }

  if (layers.rivers) {
    const edgeLookup = new Set(data.macroEdges.map((e) => `${e.source}->${e.target}`));
    const maxEdgeW = Math.max(1, ...data.macroEdges.map((e) => e.raw_import_count));
    const logMax = Math.max(1.5, Math.log1p(maxEdgeW));
    const strongCutoff = Math.max(4, maxEdgeW * 0.22);
    const ambientCutoff = Math.max(2, maxEdgeW * 0.06);

    for (const e of data.macroEdges) {
      const pa = proj.macroPos.get(e.source);
      const pb = proj.macroPos.get(e.target);
      if (!pa || !pb) continue;

      const touchesFocus =
        !activeMacroId || e.source === activeMacroId || e.target === activeMacroId;
      const isDirect = e.is_transitive_reduction;
      const isStrong = e.raw_import_count >= strongCutoff;
      const isMutual = e.is_mutual_pair && e.reciprocity > 0.12;

      if (!isDirect && !isStrong && !activeMacroId && e.raw_import_count < ambientCutoff) {
        continue;
      }

      const signOffset =
        e.source < e.target ? 1 : edgeLookup.has(`${e.target}->${e.source}`) ? -1 : 1;
      const geom = edgeCurveGeometry(pa, pb, isMutual, signOffset);

      const relW = Math.log1p(e.raw_import_count) / logMax;
      const widthPx = 0.65 + Math.pow(relW, 1.35) * 2.9;
      const alpha = !touchesFocus
        ? 0.08
        : activeMacroId
          ? 0.92
          : isDirect
            ? 0.78
            : isStrong
              ? 0.42
              : 0.22;

      ctx.save();
      ctx.globalAlpha = alpha;

      if (touchesFocus && (isDirect || isStrong || activeMacroId)) {
        ctx.strokeStyle = pal.halo;
        ctx.lineWidth = (widthPx + 2.0) / scale;
        ctx.beginPath();
        ctx.moveTo(geom.p0.x, geom.p0.y);
        ctx.bezierCurveTo(geom.p1.x, geom.p1.y, geom.p2.x, geom.p2.y, geom.p3.x, geom.p3.y);
        ctx.stroke();
      }

      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = widthPx / scale;
      if (!isDirect) {
        ctx.setLineDash([4 / scale, 4 / scale]);
      }
      ctx.beginPath();
      ctx.moveTo(geom.p0.x, geom.p0.y);
      ctx.bezierCurveTo(geom.p1.x, geom.p1.y, geom.p2.x, geom.p2.y, geom.p3.x, geom.p3.y);
      ctx.stroke();
      ctx.setLineDash([]);

      if (touchesFocus && (isDirect || isStrong || activeMacroId)) {
        const pt = cubicPoint(geom.p0, geom.p1, geom.p2, geom.p3, 0.60);
        const tg = cubicTangent(geom.p0, geom.p1, geom.p2, geom.p3, 0.60);
        const ang = Math.atan2(tg.y, tg.x);
        const aLen = (4.8 + widthPx * 0.7) / scale;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - Math.cos(ang - 0.45) * aLen, pt.y - Math.sin(ang - 0.45) * aLen);
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - Math.cos(ang + 0.45) * aLen, pt.y - Math.sin(ang + 0.45) * aLen);
        ctx.lineWidth = Math.max(0.95, widthPx * 0.72) / scale;
        ctx.stroke();
      }

      if (!reducedMotion && touchesFocus && (isDirect || isStrong)) {
        const speed = 0.045 + relW * 0.045;
        const phase = ((animTime * speed + (e.source.charCodeAt(0) % 7) * 0.14) % 1 + 1) % 1;
        const pt = cubicPoint(geom.p0, geom.p1, geom.p2, geom.p3, phase);
        ctx.fillStyle = pal.paper;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (widthPx * 0.60 + 1.0) / scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.ink;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (widthPx * 0.42 + 0.5) / scale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  if (layers.meso) {
    for (const m of data.mesoNodes) {
      const mp = proj.mesoPos.get(m.id);
      if (!mp) continue;
      const isSelected = selected?.kind === "meso" && selected.item.id === m.id;
      const isHovered = hovered?.kind === "meso" && hovered.item.id === m.id;
      const dimAlpha = activeMacroId && m.macro_id !== activeMacroId ? 0.15 : 0.88;

      const radPx = 1.45 + m.normalized.file_count.log * 3.5;
      const rWorld = radPx / scale;
      const thmHeavy = m.ontology.theorem_lemma_ratio >= 0.65;

      ctx.save();
      ctx.globalAlpha = isSelected || isHovered ? 1.0 : dimAlpha;

      if (thmHeavy) {
        ctx.fillStyle = pal.ink;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, rWorld, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pal.paper;
        ctx.lineWidth = 0.7 / scale;
        ctx.stroke();
      } else {
        ctx.fillStyle = pal.paper;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, rWorld, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.0 / scale;
        ctx.stroke();
      }

      if (isSelected || isHovered) {
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.4 / scale;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, rWorld + 4 / scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (layers.spine && proj.spineStations.length > 0) {
    ctx.save();
    const orderedSpine = [...proj.spineStations].sort((a, b) => a.topo_depth - b.topo_depth);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.35 / scale;
    ctx.setLineDash([5 / scale, 3.5 / scale]);
    ctx.beginPath();
    orderedSpine.forEach((st, idx) => {
      if (idx === 0) ctx.moveTo(st.x, st.y);
      else ctx.lineTo(st.x, st.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    for (const st of proj.spineStations) {
      const sz = (st.rank === 0 ? 7.5 : st.rank === 1 ? 6.2 : 4.5) / scale;
      ctx.fillStyle = pal.paper;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.4 / scale;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y - sz);
      ctx.lineTo(st.x + sz * 0.88, st.y + sz * 0.68);
      ctx.lineTo(st.x - sz * 0.88, st.y + sz * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (st.rank === 0) {
        ctx.beginPath();
        ctx.arc(st.x, st.y, 11 / scale, 0, Math.PI * 2);
        ctx.lineWidth = 0.9 / scale;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  ctx.restore();

  if (layers.labels !== false) {
    const placedBoxes = [];
    const collides = (box) =>
      placedBoxes.some(
        (b) =>
          !(box.x + box.w < b.x || box.x > b.x + b.w || box.y + box.h < b.y || box.y > b.y + b.h)
      );

    const labelOrder = [...data.macroNodes].sort((a, b) => {
      const pa = a.id === "Root" ? 3 : a.id === "Supplements" || a.id === "New.Main" ? 2 : 0;
      const pb = b.id === "Root" ? 3 : b.id === "Supplements" || b.id === "New.Main" ? 2 : 0;
      if (pa !== pb) return pb - pa;
      return b.mass.file_count - a.mass.file_count;
    });

    // For dense datasets (e.g. 39 macros), cap base labels cleanly and reveal all on zoom >= 1.5x
    const isDense = data.macroNodes.length > 22;
    const maxVisibleLabels =
      camera.zoom >= 1.5 || activeMacroId ? labelOrder.length : isSplitPane ? 16 : 22;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let shown = 0;
    for (const n of labelOrder) {
      const forceShow = activeMacroId && connectedMacros.has(n.id);
      if (isDense && shown >= maxVisibleLabels && !forceShow) continue;

      const wp = proj.macroPos.get(n.id);
      if (!wp) continue;
      const sp = worldToScreen(wp.x, wp.y);
      const rScreen = radii.get(n.id) * scale;

      const isApex = n.id === "Root" || n.id === "Supplements" || n.id === "New.Main";
      const yOffset = isApex ? -(rScreen * 0.55 + 15) : n.mass.file_count < 30 ? -(rScreen * 0.55 + 11) : 0;

      const title = shortTitle(n.id);
      const sub = `${n.mass.file_count.toLocaleString()} · EL ${Math.round(n.stratigraphy.topo_depth_median)}`;
      const baseSize = isSplitPane ? 8.5 : 9.2;
      const fontSize = Math.round(
        Math.max(baseSize, Math.min(13, baseSize + Math.log1p(n.mass.file_count) * 0.34))
      );

      ctx.font = `600 ${fontSize}px "Iowan Old Style", "Palatino Linotype", Georgia, serif`;
      const tw = ctx.measureText(title).width;
      ctx.font = `500 9px ui-monospace, "SF Mono", Menlo, monospace`;
      const sw = ctx.measureText(sub).width;
      const bw = Math.max(tw, sw) + 8;
      const bh = fontSize + 13;

      const candidates = [
        { x: sp.x, y: sp.y + yOffset },
        { x: sp.x, y: sp.y - rScreen * 0.65 - 14 },
        { x: sp.x, y: sp.y + rScreen * 0.65 + 14 },
        { x: sp.x + rScreen * 0.6, y: sp.y - 12 },
        { x: sp.x - rScreen * 0.6, y: sp.y + 12 }
      ];

      let chosen = null;
      for (const c of candidates) {
        const box = { x: c.x - bw / 2, y: c.y - bh / 2, w: bw, h: bh };
        if (!collides(box)) {
          chosen = c;
          placedBoxes.push(box);
          break;
        }
      }
      if (!chosen) {
        if (isDense && !forceShow) continue;
        chosen = candidates[0];
      }
      shown += 1;

      const dimmed = activeMacroId && !connectedMacros.has(n.id);
      ctx.save();
      ctx.globalAlpha = dimmed ? 0.24 : 1.0;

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

    if (layers.meso && (camera.zoom >= 1.85 || hovered?.kind === "meso" || selected?.kind === "meso")) {
      const mesoCandidates = data.mesoNodes
        .filter((m) => {
          if (selected?.kind === "meso" && selected.item.id === m.id) return true;
          if (hovered?.kind === "meso" && hovered.item.id === m.id) return true;
          return camera.zoom >= 1.85 && m.mass.file_count >= (camera.zoom >= 3.0 ? 3 : 12);
        })
        .sort((a, b) => b.mass.file_count - a.mass.file_count)
        .slice(0, 50);

      ctx.font = `500 9.5px ui-monospace, "SF Mono", Menlo, monospace`;
      for (const m of mesoCandidates) {
        const mp = proj.mesoPos.get(m.id);
        if (!mp) continue;
        const sp = worldToScreen(mp.x, mp.y);
        if (sp.x < -60 || sp.x > width + 60 || sp.y < -40 || sp.y > height + 40) continue;
        const label = `${m.label} (${m.mass.file_count})`;
        const lw = ctx.measureText(label).width + 6;
        const box = { x: sp.x - lw / 2, y: sp.y - 18, w: lw, h: 13 };
        const forceShow =
          (selected?.kind === "meso" && selected.item.id === m.id) ||
          (hovered?.kind === "meso" && hovered.item.id === m.id);
        if (!forceShow && collides(box)) continue;
        placedBoxes.push(box);

        ctx.save();
        ctx.lineWidth = 3;
        ctx.strokeStyle = pal.halo;
        ctx.strokeText(label, sp.x, sp.y - 11);
        ctx.fillStyle = pal.ink;
        ctx.fillText(label, sp.x, sp.y - 11);
        ctx.restore();
      }
    }
  }
}
