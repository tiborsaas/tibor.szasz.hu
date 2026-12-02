// Plate 03: Step-by-step fullscreen Neobrutalist artworks culminating in the full poster view.
// STRICT RULE: ONLY visible headings/labels using top-1000 English words.

const ORIGINAL_SPEC = {
  "BuildAid": { col: "base", heading: "FIRST HELP", color: "#FBFBF9" },
  "Lemmata": { col: "base", heading: "SMALL PARTS", color: "#DC2626" },
  "GroundTheory": { col: "base", heading: "THE GROUND", color: "#432DD7" },
  "Development.ResolutionOfSingularities": { col: "base", heading: "CLEAR POINT", color: "#432DD7" },
  "Development.EtaleCohomology": { col: "base", heading: "DEEP FORM", color: "#432DD7" },
  "ReciprocityTheory": { col: "base", heading: "BOTH WAYS", color: "#D97706" },
  "Formalism": { col: "form", heading: "HARD RULE", color: "#D97706" },
  "Development.AutomorphicSpectrum": { col: "form", heading: "DEEP FIELD", color: "#432DD7" },
  "CompanionTheory": { col: "form", heading: "NEXT SIDE", color: "#FBFBF9" },
  "Development.AbelianVarietyTheory": { col: "body", heading: "THE GREAT BODY", color: "#FDC800" },
  "Development.WeilBound": { col: "body", heading: "THE WALL", color: "#432DD7" },
  "Development.DiscreteGroups": { col: "body", heading: "SET STEPS", color: "#DC2626" },
  "Development.AutomorphicArithmetic": { col: "body", heading: "THE GREAT TURN", color: "#FDC800" },
  "PositivityTheory": { col: "top", heading: "STRONG SIDE", color: "#16A34A" },
  "Supplements": { col: "top", heading: "LAST STEP", color: "#16A34A" },
  "Root": { col: "top", heading: "THE END", color: "#FDC800" }
};

const COMPACT_SPEC = {
  // BASE (Foundations)
  "Lib.General": { col: "base", heading: "THE GROUND", color: "#432DD7" },
  "Lib.Adelic": { col: "base", heading: "WIDE FIELD", color: "#D97706" },
  "Lib.ClassField": { col: "base", heading: "BOTH WAYS", color: "#16A34A" },
  "Lib.Cohomology": { col: "base", heading: "DEEP SPACE", color: "#432DD7" },
  "Lib.DiscreteSeries": { col: "base", heading: "SET STEPS", color: "#DC2626" },
  // FORM (Mid structures)
  "Lib.Weil": { col: "form", heading: "THE WALL", color: "#FDC800" },
  "Lib.Shimura": { col: "form", heading: "DEEP FORM", color: "#432DD7" },
  "Lib.PadicHodge": { col: "form", heading: "OLD BASE", color: "#FBFBF9" },
  "Lib.PadicComparison": { col: "form", heading: "TWO SIDES", color: "#16A34A" },
  // BODY (Core New & Galois machinery)
  "Lib.GaloisRep": { col: "body", heading: "CLEAR SIDE", color: "#432DD7" },
  "New.Filling": { col: "body", heading: "FULL PART", color: "#FDC800" },
  "New.Exchange": { col: "body", heading: "TRADE WAY", color: "#D97706" },
  "New.Seesaw": { col: "body", heading: "EVEN LINE", color: "#FBFBF9" },
  // TOP (Convergence & Endgame)
  "New.Selmer": { col: "top", heading: "LONG LINES", color: "#FDC800" },
  "New.Rows": { col: "top", heading: "HARD LINE", color: "#DC2626" },
  "New.Main": { col: "top", heading: "LAST STEP", color: "#16A34A" },
  "Root": { col: "top", heading: "THE END", color: "#FDC800" }
};

const PALETTE = {
  primary: "#FDC800",
  secondary: "#432DD7",
  success: "#16A34A",
  warning: "#D97706",
  danger: "#DC2626",
  surface: "#FBFBF9",
  text: "#1C293C"
};

const DARK_COLORS = new Set([PALETTE.secondary, PALETTE.danger, PALETTE.success, PALETTE.text]);

const STRATA_ORDER = ["base", "form", "body", "top"];

const REASONING_ORDER = [
  "constructive_term_ratio",
  "algebraic_rewrite",
  "analytic_bounds",
  "case_branching",
  "deductive_cadence",
  "indirect_classical",
  "structural_recursive",
  "metaprogramming_accent"
];

function installToolbarFocusFallback(bar) {
  if (!bar || "focusGroup" in HTMLElement.prototype) return;
  const items = Array.from(bar.querySelectorAll("button.nb-btn"));
  if (!items.length) return;
  items.forEach((b, i) => {
    b.tabIndex = i === 0 ? 0 : -1;
  });
  bar.addEventListener("focusin", ({ target }) => {
    if (items.includes(target)) {
      items.forEach((b) => {
        b.tabIndex = b === target ? 0 : -1;
      });
    }
  });
  bar.addEventListener("keydown", (ev) => {
    const idx = items.indexOf(document.activeElement);
    if (idx === -1) return;
    let next = -1;
    if (ev.key === "ArrowRight") next = (idx + 1) % items.length;
    else if (ev.key === "ArrowLeft") next = (idx - 1 + items.length) % items.length;
    else if (ev.key === "Home") next = 0;
    else if (ev.key === "End") next = items.length - 1;
    if (next !== -1) {
      ev.preventDefault();
      items[next].focus();
    }
  });
}

function dominantTrait(node) {
  let best = "deductive_cadence";
  let bestZ = -Infinity;
  for (const [k, v] of Object.entries(node.reasoning_profile)) {
    if (v.z_score > bestZ) {
      bestZ = v.z_score;
      best = k;
    }
  }
  return best;
}

function terminalRank(id) {
  if (id === "Root") return 2;
  if (id === "Supplements" || id === "New.Main") return 1;
  return 0;
}

function orderCorpusBlocks(corpus) {
  const groups = { base: [], form: [], body: [], top: [] };
  for (const node of corpus.macroNodes) {
    const spec = corpus.specMap[node.id];
    if (!spec) continue;
    groups[spec.col].push(node);
  }
  const ordered = [];
  for (const col of STRATA_ORDER) {
    groups[col].sort(
      (a, b) =>
        terminalRank(a.id) - terminalRank(b.id) ||
        a.stratigraphy.topo_depth_median - b.stratigraphy.topo_depth_median ||
        a.id.localeCompare(b.id)
    );
    ordered.push(...groups[col]);
  }
  return ordered;
}

function buildSlideSpecs(dsMode, corpora) {
  const slides = [];
  if (dsMode === "first") {
    const firstOrdered = orderCorpusBlocks(corpora.get("first"));
    firstOrdered.forEach((node) => slides.push({ kind: "solo", first: node, new: null }));
  } else if (dsMode === "new") {
    const newOrdered = orderCorpusBlocks(corpora.get("new"));
    newOrdered.forEach((node) => slides.push({ kind: "solo", first: null, new: node }));
  } else {
    const firstOrdered = orderCorpusBlocks(corpora.get("first"));
    const newOrdered = orderCorpusBlocks(corpora.get("new"));
    // Align FIRST (16 blocks) & NEW (17 blocks) so LAST STEP and THE END land together on steps 16 & 17.
    for (let i = 0; i < 14; i++) {
      slides.push({ kind: "solo", first: firstOrdered[i] || null, new: newOrdered[i] || null });
    }
    slides.push({ kind: "solo", first: null, new: newOrdered[14] || null });
    slides.push({ kind: "solo", first: firstOrdered[14] || null, new: newOrdered[15] || null });
    slides.push({ kind: "solo", first: firstOrdered[15] || null, new: newOrdered[16] || null });
  }
  slides.push({ kind: "full" });
  return slides;
}

/* ============================================================
   Solo Fullscreen Artwork Renderer
   ============================================================ */

function fillHatchPattern(ctx, x, y, w, h, step = 10) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = "rgba(28, 41, 60, 0.24)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let d = -h; d < w + h; d += step) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
  }
  ctx.stroke();
  ctx.restore();
}

function fillDotPattern(ctx, x, y, w, h, step = 12) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = "rgba(28, 41, 60, 0.28)";
  for (let py = y + 6; py < y + h; py += step) {
    for (let px = x + 6; px < x + w; px += step) {
      ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
    }
  }
  ctx.restore();
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function computeMesoLayout(rect, items, maxDepth, minDim, weightFn) {
  const cells = [];
  const seams = [];

  function recurse(subRect, subItems, depth, cellIndex) {
    const { x, y, w, h } = subRect;
    if (subItems.length === 0) return;
    if (subItems.length <= 1 || depth >= maxDepth || w < minDim || h < minDim) {
      cells.push({
        item: subItems[0],
        items: subItems,
        rect: { x, y, w, h },
        depth,
        cellIndex
      });
      return;
    }

    const totalWeight = subItems.reduce((acc, m) => acc + weightFn(m), 0) || 1;
    let running = 0;
    let splitIdx = 1;
    for (let i = 0; i < subItems.length - 1; i++) {
      running += weightFn(subItems[i]);
      splitIdx = i + 1;
      if (running >= totalWeight * 0.48) break;
    }

    const ratio = clamp(running / totalWeight, 0.22, 0.78);
    const leftItems = subItems.slice(0, splitIdx);
    const rightItems = subItems.slice(splitIdx);
    const splitVertical = w >= h;

    if (splitVertical) {
      const sx = Math.round(x + w * ratio);
      seams.push({ orientation: "v", pos: sx, start: y, end: y + h, depth });
      recurse({ x, y, w: sx - x, h }, leftItems, depth + 1, cellIndex * 2 + 1);
      recurse({ x: sx, y, w: x + w - sx, h }, rightItems, depth + 1, cellIndex * 2 + 2);
    } else {
      const sy = Math.round(y + h * ratio);
      seams.push({ orientation: "h", pos: sy, start: x, end: x + w, depth });
      recurse({ x, y, w, h: sy - y }, leftItems, depth + 1, cellIndex * 2 + 1);
      recurse({ x, y: sy, w, h: y + h - sy }, rightItems, depth + 1, cellIndex * 2 + 2);
    }
  }

  recurse(rect, items, 0, 0);
  return { cells, seams };
}

function getMesoCellFill(cell, baseColor, isSolo) {
  const m = cell.item;
  const thm = m.ontology.theorem_lemma_ratio;
  const ci = cell.cellIndex;
  if (ci % 5 === 1 && thm < 0.55 && baseColor !== PALETTE.surface) {
    return PALETTE.surface;
  }
  if (ci % 7 === 2 && thm > 0.88 && baseColor !== PALETTE.primary) {
    return PALETTE.primary;
  }
  if (!isSolo && ci % 4 === 3 && m.stratigraphy.topo_depth_median > 30 && baseColor !== PALETTE.text) {
    return "rgba(28, 41, 60, 0.16)";
  }
  return baseColor;
}

function paintMesoGrid(ctx, layout, baseColor, isSolo) {
  for (const cell of layout.cells) {
    const { x, y, w, h } = cell.rect;
    const m = cell.item;
    const ci = cell.cellIndex;
    const fill = getMesoCellFill(cell, baseColor, isSolo);
    if (fill !== baseColor) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
    } else if (isSolo) {
      const def = m.ontology.def_structure_ratio;
      if (ci % 6 === 3 && def > 0.30 && baseColor !== PALETTE.secondary) {
        fillDotPattern(ctx, x, y, w, h, 14);
      } else if (ci % 4 === 0 && m.stratigraphy.topo_depth_median > 28) {
        fillHatchPattern(ctx, x, y, w, h, 12);
      }
    }
  }

  ctx.strokeStyle = PALETTE.text;
  for (const seam of layout.seams) {
    ctx.lineWidth = isSolo
      ? seam.depth === 0
        ? 4
        : seam.depth <= 2
          ? 2.4
          : 1.4
      : seam.depth === 0
        ? 2.2
        : 1.3;
    ctx.beginPath();
    if (seam.orientation === "v") {
      ctx.moveTo(seam.pos, seam.start);
      ctx.lineTo(seam.pos, seam.end);
    } else {
      ctx.moveTo(seam.start, seam.pos);
      ctx.lineTo(seam.end, seam.pos);
    }
    ctx.stroke();
  }
}

function makeMesoSortAndWeight(mesoChildren, corpus, mode) {
  if (mode !== "way") {
    return {
      ordered: [...mesoChildren].sort((a, b) => b.mass.file_count - a.mass.file_count),
      weightFn: (m) => Math.sqrt(Math.max(1, m.mass.file_count))
    };
  }

  let maxLogFlow = 1;
  for (const m of mesoChildren) {
    const flow = corpus.mesoFlow.get(m.id);
    if (flow) maxLogFlow = Math.max(maxLogFlow, Math.log1p(flow.totalFlow));
  }

  const ordered = [...mesoChildren]
    .sort((a, b) => {
      const fa = corpus.mesoFlow.get(a.id)?.totalFlow || 0;
      const fb = corpus.mesoFlow.get(b.id)?.totalFlow || 0;
      return fb + b.mass.file_count - (fa + a.mass.file_count);
    })
    .slice(0, 64)
    .sort((a, b) => {
      const fa = corpus.mesoFlow.get(a.id);
      const fb = corpus.mesoFlow.get(b.id);
      const pa = fa ? fa.polarity : 0;
      const pb = fb ? fb.polarity : 0;
      return pa - pb || (fb?.totalFlow || 0) - (fa?.totalFlow || 0);
    });

  const weightFn = (m) => {
    const flow = corpus.mesoFlow.get(m.id);
    const fNorm = flow ? Math.log1p(flow.totalFlow) / maxLogFlow : 0;
    return Math.sqrt(Math.max(1, m.mass.file_count)) * (0.35 + 2.2 * fNorm);
  };

  return { ordered, weightFn };
}

function snapBoxToSeams(seams, w, h, boxSize, minY, maxY) {
  const maxBx = Math.max(12, w - boxSize - 12);
  const minBy = minY + 4;
  const maxBy = Math.max(minBy, maxY - boxSize - 8);
  const defaultBx = maxBx;
  const defaultBy = minBy;
  let bestBx = defaultBx;
  let bestXDist = Infinity;
  let bestBy = defaultBy;
  let bestYDist = Infinity;

  for (const s of seams) {
    if (s.orientation === "v" && s.pos >= w - boxSize - 64 && s.pos <= w - boxSize + 40) {
      const dist = Math.abs(s.pos - defaultBx);
      if (dist < bestXDist) {
        bestXDist = dist;
        bestBx = clamp(s.pos, 12, maxBx);
      }
    } else if (s.orientation === "h" && s.pos >= minY + boxSize - 40 && s.pos <= minY + boxSize + 56) {
      const candidateBy = s.pos - boxSize;
      const dist = Math.abs(candidateBy - defaultBy);
      if (dist < bestYDist) {
        bestYDist = dist;
        bestBy = clamp(candidateBy, minBy, maxBy);
      }
    }
  }
  return { bx: bestBx, by: bestBy, boxSize };
}

function drawSoloReasoningMotif(ctx, w, h, node, baseColor, isChokepointHome, posOverride = null) {
  const trait = dominantTrait(node);
  const contrastFill = baseColor === PALETTE.text ? PALETTE.surface : PALETTE.text;
  const popFill =
    baseColor === PALETTE.primary
      ? PALETTE.secondary
      : PALETTE.primary;

  const boxSize = posOverride
    ? posOverride.boxSize
    : Math.round(clamp(Math.min(w * 0.34, h * 0.56), 44, Math.max(44, h - 36)));
  const marginX = Math.round(clamp(w * 0.04, 10, 28));
  const marginY = Math.round(clamp(h * 0.09, 18, 32));
  const bx = posOverride ? posOverride.bx : Math.max(10, w - boxSize - marginX);
  const by = posOverride ? posOverride.by : Math.min(marginY, Math.max(14, h - boxSize - 10));

  ctx.save();
  // Hard neobrutalist offset shadow behind the reasoning frame
  ctx.fillStyle = PALETTE.text;
  ctx.fillRect(bx + 7, by + 7, boxSize, boxSize);
  ctx.fillStyle = PALETTE.surface;
  ctx.fillRect(bx, by, boxSize, boxSize);

  if (trait === "algebraic_rewrite" || trait === "deductive_cadence") {
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, by, boxSize, boxSize);
    ctx.clip();
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = Math.max(4, Math.round(boxSize * 0.04));
    ctx.beginPath();
    const step = Math.max(12, Math.round(boxSize / 9));
    for (let d = -boxSize; d < boxSize * 2; d += step) {
      ctx.moveTo(bx + d, by);
      ctx.lineTo(bx + d - boxSize, by + boxSize);
    }
    ctx.stroke();
    ctx.restore();
  } else if (trait === "analytic_bounds") {
    const barCount = REASONING_ORDER.length;
    const pad = Math.round(boxSize * 0.1);
    const gap = Math.max(3, Math.round(boxSize * 0.025));
    const barW = Math.max(5, Math.floor((boxSize - pad * 2 - (barCount - 1) * gap) / barCount));
    const maxBarH = boxSize - pad * 2;
    REASONING_ORDER.forEach((dim, idx) => {
      const val = node.reasoning_profile[dim].norm_linear;
      const bh = Math.max(8, Math.round(val * maxBarH));
      const rx = bx + pad + idx * (barW + gap);
      const ry = by + boxSize - pad - bh;
      ctx.fillStyle = idx % 2 === 0 ? popFill : contrastFill;
      ctx.fillRect(rx, ry, barW, bh);
      ctx.strokeStyle = PALETTE.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, ry, barW, bh);
    });
  } else if (trait === "constructive_term_ratio") {
    const pad = Math.round(boxSize * 0.14);
    ctx.fillStyle = popFill;
    ctx.fillRect(bx + pad, by + pad, boxSize - pad * 2, boxSize - pad * 2);
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx + pad, by + pad, boxSize - pad * 2, boxSize - pad * 2);
    const pad2 = Math.round(boxSize * 0.30);
    ctx.fillStyle = PALETTE.surface;
    ctx.fillRect(bx + pad2, by + pad2, boxSize - pad2 * 2, boxSize - pad2 * 2);
    ctx.strokeRect(bx + pad2, by + pad2, boxSize - pad2 * 2, boxSize - pad2 * 2);
  } else if (trait === "case_branching" || trait === "structural_recursive") {
    const pad = Math.round(boxSize * 0.1);
    ctx.fillStyle = popFill;
    ctx.beginPath();
    ctx.moveTo(bx + boxSize - pad, by + pad);
    ctx.lineTo(bx + pad, by + pad);
    ctx.lineTo(bx + boxSize - pad, by + boxSize - pad);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (trait === "indirect_classical") {
    const cells = 5;
    const pad = Math.round(boxSize * 0.1);
    const cell = Math.floor((boxSize - pad * 2) / cells);
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.text : popFill;
        ctx.fillRect(bx + pad + c * cell, by + pad + r * cell, cell, cell);
      }
    }
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx + pad, by + pad, cell * cells, cell * cells);
  } else {
    const cx = bx + boxSize * 0.5;
    const cy = by + boxSize * 0.5;
    const arm = boxSize * 0.34;
    const thick = boxSize * 0.11;
    ctx.fillStyle = popFill;
    ctx.fillRect(cx - arm, cy - thick, arm * 2, thick * 2);
    ctx.fillRect(cx - thick, cy - arm, thick * 2, arm * 2);
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - arm, cy - thick, arm * 2, thick * 2);
    ctx.strokeRect(cx - thick, cy - arm, thick * 2, arm * 2);
  }

  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(bx, by, boxSize, boxSize);

  if (isChokepointHome || node.id === "Root") {
    const rad = Math.round(clamp(boxSize * 0.21, 10, 28));
    let cx, cy;
    if (by + boxSize + rad * 2 + 20 <= h - 12) {
      cx = bx + Math.round(boxSize * 0.24);
      cy = by + boxSize + Math.min(36, Math.round(h * 0.07)) + Math.round(rad * 0.4);
    } else {
      cx = Math.max(rad + 14, bx - rad - 16);
      cy = clamp(by + Math.round(boxSize * 0.5), rad + 18, h - rad - 18);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.fillRect(cx - rad + 4, cy - rad + 4, rad * 2, rad * 2);
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    ctx.fillStyle = PALETTE.primary;
    ctx.fillRect(cx - rad * 0.58, cy - rad * 0.58, rad * 1.16, rad * 1.16);
    ctx.fillStyle = PALETTE.text;
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
  }
  ctx.restore();
}

function drawSoloOntologyStrip(ctx, w, node) {
  const stripH = 12;
  const thm = node.ontology.theorem_lemma_ratio || 0;
  const def = node.ontology.def_structure_ratio || 0;
  const thmW = Math.round(w * thm);
  const defW = Math.round(w * def);

  ctx.fillStyle = PALETTE.text;
  ctx.fillRect(0, 0, thmW, stripH);
  ctx.fillStyle = PALETTE.surface;
  ctx.fillRect(thmW, 0, defW, stripH);
  ctx.fillStyle = PALETTE.primary;
  ctx.fillRect(thmW + defW, 0, Math.max(0, w - thmW - defW), stripH);

  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, stripH);
  ctx.lineTo(w, stripH);
  ctx.stroke();
}

function drawSoloFlowStrip(ctx, w, h, node) {
  const stripH = 12;
  const y = h - stripH;
  const inVal = node.cohesion?.incoming_external_edges || 0;
  const intVal = node.cohesion?.internal_edge_count || 0;
  const outVal = node.cohesion?.outgoing_external_edges || 0;
  const total = inVal + intVal + outVal;

  const inW = total > 0 ? Math.round((w * inVal) / total) : Math.round(w / 3);
  const intW = total > 0 ? Math.round((w * intVal) / total) : Math.round(w / 3);
  const outW = Math.max(0, w - inW - intW);

  ctx.fillStyle = PALETTE.primary;
  ctx.fillRect(0, y, inW, stripH);
  ctx.fillStyle = PALETTE.text;
  ctx.fillRect(inW, y, intW, stripH);
  ctx.fillStyle = PALETTE.success;
  ctx.fillRect(inW + intW, y, outW, stripH);

  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(w, y);
  if (inW > 0 && inW < w) {
    ctx.moveTo(inW, y);
    ctx.lineTo(inW, h);
  }
  if (intW > 0 && inW + intW < w) {
    ctx.moveTo(inW + intW, y);
    ctx.lineTo(inW + intW, h);
  }
  ctx.stroke();
}

function drawSoloConduit(ctx, pts, outerW, isMutual, isPrimary, dirX, dirY, withStartPort = true) {
  const innerW = Math.max(2.4, outerW - 4.2);
  const innerColor = isMutual ? PALETTE.danger : isPrimary ? PALETTE.primary : PALETTE.surface;

  ctx.save();
  ctx.lineJoin = "miter";
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = outerW;
  ctx.stroke();

  ctx.strokeStyle = innerColor;
  ctx.lineWidth = innerW;
  if (!isPrimary && !isMutual) ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  if (withStartPort) {
    const start = pts[0];
    ctx.fillStyle = PALETTE.primary;
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.5;
    ctx.fillRect(start[0] - 4.5, start[1] - 4.5, 9, 9);
    ctx.strokeRect(start[0] - 4.5, start[1] - 4.5, 9, 9);
  }

  const end = pts[pts.length - 1];
  const headLen = 11;
  const headHalf = 6.5;
  ctx.fillStyle = isMutual ? PALETTE.danger : PALETTE.text;
  ctx.beginPath();
  ctx.moveTo(end[0], end[1]);
  if (dirX !== 0) {
    ctx.lineTo(end[0] - dirX * headLen, end[1] - headHalf);
    ctx.lineTo(end[0] - dirX * headLen, end[1] + headHalf);
  } else {
    ctx.lineTo(end[0] - headHalf, end[1] - dirY * headLen);
    ctx.lineTo(end[0] + headHalf, end[1] - dirY * headLen);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function nearestSeamInRange(seams, orientation, minPos, maxPos, fallback) {
  let best = fallback;
  let bestDist = Infinity;
  for (const s of seams) {
    if (s.orientation !== orientation) continue;
    if (s.pos >= minPos && s.pos <= maxPos) {
      const d = Math.abs(s.pos - fallback);
      if (d < bestDist) {
        bestDist = d;
        best = s.pos;
      }
    }
  }
  return best;
}

function paintSoloWayMultiMeso(ctx, w, h, node, mesoChildren, corpus, baseColor, isChokepointHome) {
  const bounds = { x: 0, y: 12, w, h: h - 24 };
  const { ordered, weightFn } = makeMesoSortAndWeight(mesoChildren, corpus, "way");
  const layout = computeMesoLayout(bounds, ordered, 7, 24, weightFn);
  paintMesoGrid(ctx, layout, baseColor, true);

  const cellById = new Map();
  const cellStats = new Map();
  let maxLogIn = 0;
  let maxLogOut = 0;
  let hubCell = null;
  let hubFlow = -1;

  for (const cell of layout.cells) {
    let inFlow = 0;
    let outFlow = 0;
    let totalFlow = 0;
    let isMutual = false;
    for (const m of cell.items) {
      cellById.set(m.id, cell);
      const f = corpus.mesoFlow.get(m.id);
      if (f) {
        inFlow += f.inFlow;
        outFlow += f.outFlow;
        totalFlow += f.totalFlow;
        if (f.isMutual) isMutual = true;
      }
    }
    cellStats.set(cell, { inFlow, outFlow, totalFlow, isMutual });
    maxLogIn = Math.max(maxLogIn, Math.log1p(inFlow));
    maxLogOut = Math.max(maxLogOut, Math.log1p(outFlow));
    if (totalFlow > hubFlow) {
      hubFlow = totalFlow;
      hubCell = cell;
    }
  }

  // Cell-border snapped flow gauges
  for (const cell of layout.cells) {
    const r = cell.rect;
    if (r.w < 28 || r.h < 24) continue;
    const stats = cellStats.get(cell);
    const normIn = maxLogIn > 0 ? Math.log1p(stats.inFlow) / maxLogIn : 0;
    const normOut = maxLogOut > 0 ? Math.log1p(stats.outFlow) / maxLogOut : 0;
    const fill = getMesoCellFill(cell, baseColor, true);

    if (stats.isMutual) {
      ctx.fillStyle = PALETTE.danger;
      ctx.fillRect(r.x + 1, r.y + 1, 10, 10);
      ctx.strokeStyle = PALETTE.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x + 1, r.y + 1, 10, 10);
    }

    const inTop = stats.isMutual ? r.y + 13 : r.y + 2;
    const availH = r.y + r.h - 2 - inTop;
    if (stats.inFlow > 0 && availH >= 10) {
      const barW = Math.min(Math.floor(r.w * 0.25), Math.round(5 + normIn * 7));
      const barH = Math.max(8, Math.round(availH * (0.28 + 0.72 * normIn)));
      ctx.fillStyle = fill === PALETTE.primary ? PALETTE.secondary : PALETTE.primary;
      ctx.fillRect(r.x + 2, inTop, barW, barH);
      ctx.strokeStyle = PALETTE.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x + 2, inTop, barW, barH);
    }

    if (stats.outFlow > 0) {
      const barW = Math.min(Math.floor(r.w * 0.25), Math.round(5 + normOut * 7));
      const barH = Math.max(8, Math.round((r.h - 4) * (0.28 + 0.72 * normOut)));
      ctx.fillStyle = fill === PALETTE.surface ? PALETTE.text : PALETTE.surface;
      ctx.fillRect(r.x + r.w - barW - 2, r.y + r.h - barH - 2, barW, barH);
      ctx.strokeStyle = PALETTE.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x + r.w - barW - 2, r.y + r.h - barH - 2, barW, barH);
    }
  }

  // Hub chamber bold inset double frame
  if (hubCell && hubCell.rect.w >= 40 && hubCell.rect.h >= 40) {
    const r = hubCell.rect;
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 3;
    ctx.strokeRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10);
    ctx.fillStyle = PALETTE.text;
    ctx.fillRect(r.x + 5, r.y + 5, 6, 6);
    ctx.fillRect(r.x + r.w - 11, r.y + 5, 6, 6);
    ctx.fillRect(r.x + 5, r.y + r.h - 11, 6, 6);
    ctx.fillRect(r.x + r.w - 11, r.y + r.h - 11, 6, 6);
  }

  // Seam-routed internal meso traces
  const internalEdges = (corpus.internalMesoEdgesByMacro.get(node.id) || [])
    .filter((e) => {
      const sCell = cellById.get(e.source);
      const tCell = cellById.get(e.target);
      return sCell && tCell && sCell !== tCell;
    })
    .slice(0, 10);

  if (internalEdges.length) {
    const maxIntW = Math.max(1, ...internalEdges.map((e) => e.raw_import_count));
    const logMaxInt = Math.max(1.5, Math.log1p(maxIntW));
    const edgePortCount = new Map();

    internalEdges.forEach((e, idx) => {
      const sCell = cellById.get(e.source);
      const tCell = cellById.get(e.target);
      const sr = sCell.rect;
      const tr = tCell.rect;
      const sCx = sr.x + sr.w * 0.5;
      const sCy = sr.y + sr.h * 0.5;
      const tCx = tr.x + tr.w * 0.5;
      const tCy = tr.y + tr.h * 0.5;

      const sUseCount = (edgePortCount.get(sCell) || 0) + 1;
      edgePortCount.set(sCell, sUseCount);
      const tUseCount = (edgePortCount.get(tCell) || 0) + 1;
      edgePortCount.set(tCell, tUseCount);

      const offS = ((sUseCount % 5) - 2) * 8;
      const offT = ((tUseCount % 5) - 2) * 8;
      const relW = Math.log1p(e.raw_import_count) / logMaxInt;
      const outerW = 5 + relW * 5;
      const isMutual = e.is_mutual_pair && e.reciprocity > 0.12;
      const isPrimary = e.is_transitive_reduction;

      if (Math.abs(tCx - sCx) >= Math.abs(tCy - sCy)) {
        const goRight = tCx >= sCx;
        const sx = goRight ? sr.x + sr.w : sr.x;
        const tx = goRight ? tr.x : tr.x + tr.w;
        const sy = clamp(Math.round(sCy + offS), sr.y + 8, sr.y + sr.h - 8);
        const ty = clamp(Math.round(tCy + offT), tr.y + 8, tr.y + tr.h - 8);
        const minX = Math.min(sx, tx) + 6;
        const maxX = Math.max(sx, tx) - 6;
        const midX = minX <= maxX
          ? nearestSeamInRange(layout.seams, "v", minX, maxX, Math.round((sx + tx) * 0.5))
          : Math.round((sx + tx) * 0.5 + (goRight ? 12 : -12));
        drawSoloConduit(ctx, [[sx, sy], [midX, sy], [midX, ty], [tx, ty]], outerW, isMutual, isPrimary, goRight ? 1 : -1, 0);
      } else {
        const goDown = tCy >= sCy;
        const sy = goDown ? sr.y + sr.h : sr.y;
        const ty = goDown ? tr.y : tr.y + tr.h;
        const sx = clamp(Math.round(sCx + offS), sr.x + 8, sr.x + sr.w - 8);
        const tx = clamp(Math.round(tCx + offT), tr.x + 8, tr.x + tr.w - 8);
        const minY = Math.min(sy, ty) + 6;
        const maxY = Math.max(sy, ty) - 6;
        const midY = minY <= maxY
          ? nearestSeamInRange(layout.seams, "h", minY, maxY, Math.round((sy + ty) * 0.5))
          : Math.round((sy + ty) * 0.5 + (goDown ? 12 : -12));
        drawSoloConduit(ctx, [[sx, sy], [sx, midY], [tx, midY], [tx, ty]], outerW, isMutual, isPrimary, 0, goDown ? 1 : -1);
      }
    });
  }

  // Seam-snapped Reasoning Motif
  const boxSize = Math.round(clamp(Math.min(w * 0.30, h * 0.46), 44, Math.max(44, bounds.h - 24)));
  const motifPos = snapBoxToSeams(layout.seams, w, h, boxSize, bounds.y, bounds.y + bounds.h);

  // Perimeter-snapped Macro Entry & Exit Conduits
  const incoming = corpus.macroEdges
    .filter((e) => e.target === node.id)
    .sort((a, b) => b.raw_import_count - a.raw_import_count)
    .slice(0, 6);
  const outgoing = corpus.macroEdges
    .filter((e) => e.source === node.id)
    .sort((a, b) => b.raw_import_count - a.raw_import_count)
    .slice(0, 6);

  const maxMacW = Math.max(1, ...incoming.map((e) => e.raw_import_count), ...outgoing.map((e) => e.raw_import_count));
  const logMaxMac = Math.max(1.5, Math.log1p(maxMacW));
  const leftSorted = [...layout.cells].sort((a, b) => a.rect.x - b.rect.x || a.rect.y - b.rect.y);
  const rightSorted = [...layout.cells].sort(
    (a, b) => b.rect.x + b.rect.w - (a.rect.x + a.rect.w) || a.rect.y - b.rect.y
  );

  const pickCell = (weightMap, fallbackList, idx) => {
    if (weightMap) {
      let bestCell = null;
      let bestScore = -1;
      for (const [mesoId, score] of weightMap.entries()) {
        const c = cellById.get(mesoId);
        if (c && score > bestScore) {
          bestScore = score;
          bestCell = c;
        }
      }
      if (bestCell) return bestCell;
    }
    return fallbackList[idx % fallbackList.length];
  };

  const inBySourceMacro = corpus.crossMesoInByMacro.get(node.id);
  incoming.forEach((e, idx) => {
    const targetCell = pickCell(inBySourceMacro?.get(e.source), leftSorted, idx);
    if (!targetCell) return;
    const r = targetCell.rect;
    const relW = Math.log1p(e.raw_import_count) / logMaxMac;
    const outerW = 6 + relW * 8;
    const isMutual = e.is_mutual_pair && e.reciprocity > 0.12;
    const isPrimary = e.is_transitive_reduction;

    const baseSy = Math.round(bounds.y + ((idx + 1) * bounds.h) / (incoming.length + 1));
    const sy = clamp(nearestSeamInRange(layout.seams, "h", baseSy - 16, baseSy + 16, baseSy), bounds.y + 12, bounds.y + bounds.h - 12);
    const baseTy = clamp(Math.round(r.y + r.h * 0.5 + ((idx % 3) - 1) * 10), r.y + 8, r.y + r.h - 8);
    const ty = clamp(nearestSeamInRange(layout.seams, "h", r.y + 8, r.y + r.h - 8, baseTy), r.y + 8, r.y + r.h - 8);

    if (r.x <= 8) {
      const endX = Math.round(Math.min(r.x + Math.max(22, r.w * 0.28), r.x + r.w - 8));
      drawSoloConduit(ctx, [[0, ty], [endX, ty]], outerW, isMutual, isPrimary, 1, 0, true);
    } else {
      const elbowX = nearestSeamInRange(layout.seams, "v", 16, r.x - 8, Math.round(r.x * 0.48));
      drawSoloConduit(ctx, [[0, sy], [elbowX, sy], [elbowX, ty], [r.x, ty]], outerW, isMutual, isPrimary, 1, 0, true);
    }
  });

  const motifBottom = motifPos.by + motifPos.boxSize + 10;
  const outByTargetMacro = corpus.crossMesoOutByMacro.get(node.id);
  outgoing.forEach((e, idx) => {
    const srcCell = pickCell(outByTargetMacro?.get(e.target), rightSorted, idx);
    if (!srcCell) return;
    const r = srcCell.rect;
    const relW = Math.log1p(e.raw_import_count) / logMaxMac;
    const outerW = 6 + relW * 8;
    const isMutual = e.is_mutual_pair && e.reciprocity > 0.12;
    const isPrimary = e.is_transitive_reduction;

    const minCellY = r.x + r.w > motifPos.bx - 8 && r.y + r.h > motifBottom + 16
      ? Math.max(r.y + 8, motifBottom)
      : r.y + 8;
    const baseSy = clamp(Math.round((minCellY + r.y + r.h) * 0.5 + ((idx % 3) - 1) * 12), minCellY, r.y + r.h - 8);
    const sy = clamp(nearestSeamInRange(layout.seams, "h", minCellY, r.y + r.h - 8, baseSy), minCellY, r.y + r.h - 8);
    const minExitY = Math.max(bounds.y + 12, motifBottom);
    const baseTy = Math.round(minExitY + ((idx + 1) * (bounds.y + bounds.h - 12 - minExitY)) / (outgoing.length + 1));
    const ty = clamp(nearestSeamInRange(layout.seams, "h", baseTy - 16, baseTy + 16, baseTy), minExitY, bounds.y + bounds.h - 12);

    if (r.x + r.w >= w - 8) {
      const startX = Math.round(Math.max(r.x + 8, w - Math.max(24, r.w * 0.28)));
      drawSoloConduit(ctx, [[startX, sy], [w - 4, sy]], outerW, isMutual, isPrimary, 1, 0, true);
    } else {
      const startX = r.x + r.w;
      const elbowX = nearestSeamInRange(layout.seams, "v", startX + 8, w - 16, Math.round((startX + w) * 0.5));
      drawSoloConduit(ctx, [[startX, sy], [elbowX, sy], [elbowX, ty], [w - 4, ty]], outerW, isMutual, isPrimary, 1, 0, true);
    }
    // Chunky terminal dock flush on right perimeter
    const dockY = r.x + r.w >= w - 8 ? sy : ty;
    ctx.fillStyle = isMutual ? PALETTE.danger : PALETTE.primary;
    ctx.fillRect(w - 10, dockY - 6, 10, 12);
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(w - 10, dockY - 6, 10, 12);
  });

  drawSoloReasoningMotif(ctx, w, h, node, baseColor, isChokepointHome, motifPos);
}

function paintSoloWaySingleMeso(ctx, w, h, node, corpus, baseColor, isChokepointHome) {
  const bounds = { x: 0, y: 12, w, h: h - 24 };
  const incoming = corpus.macroEdges
    .filter((e) => e.target === node.id)
    .sort((a, b) => b.raw_import_count - a.raw_import_count)
    .slice(0, 6);
  const outgoing = corpus.macroEdges
    .filter((e) => e.source === node.id)
    .sort((a, b) => b.raw_import_count - a.raw_import_count)
    .slice(0, 6);

  const leftW = incoming.length ? Math.round(w * (0.24 + Math.min(0.10, incoming.length * 0.016))) : 0;
  const rightW = outgoing.length ? Math.round(w * (0.24 + Math.min(0.10, outgoing.length * 0.016))) : 0;
  const centerX = leftW;
  const centerW = Math.max(60, w - leftW - rightW);

  const maxMacW = Math.max(1, ...incoming.map((e) => e.raw_import_count), ...outgoing.map((e) => e.raw_import_count));
  const logMaxMac = Math.max(1.5, Math.log1p(maxMacW));

  const buildChambers = (edges, bx, bw) => {
    const rects = [];
    if (!edges.length || bw <= 0) return rects;
    const weights = edges.map((e) => Math.max(0.6, Math.log1p(e.raw_import_count)));
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    let curY = bounds.y;
    edges.forEach((e, idx) => {
      const ch = idx === edges.length - 1
        ? bounds.y + bounds.h - curY
        : Math.round((bounds.h * weights[idx]) / total);
      const fill = e.is_mutual_pair && e.reciprocity > 0.12
        ? PALETTE.danger
        : e.is_transitive_reduction
          ? (baseColor === PALETTE.primary ? PALETTE.surface : PALETTE.primary)
          : idx % 2 === 0
            ? PALETTE.surface
            : baseColor;
      ctx.fillStyle = fill;
      ctx.fillRect(bx, curY, bw, ch);
      if (idx % 3 === 2 && fill === baseColor) {
        fillHatchPattern(ctx, bx, curY, bw, ch, 12);
      }
      ctx.strokeStyle = PALETTE.text;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(bx, curY, bw, ch);
      rects.push({ edge: e, rect: { x: bx, y: curY, w: bw, h: ch }, cy: Math.round(curY + ch * 0.5) });
      curY += ch;
    });
    return rects;
  };

  const leftChambers = buildChambers(incoming, 0, leftW);
  const rightChambers = buildChambers(outgoing, centerX + centerW, rightW);

  // Horizontal bridge bars across the center core linking intake to output chambers
  const bridgeCount = Math.max(leftChambers.length, rightChambers.length);
  for (let i = 0; i < bridgeCount; i++) {
    const lc = leftChambers[i % Math.max(1, leftChambers.length)];
    const rc = rightChambers[i % Math.max(1, rightChambers.length)];
    const sy = lc ? lc.cy : rc.cy;
    const ty = rc ? rc.cy : lc.cy;
    const edge = lc ? lc.edge : rc.edge;
    const relW = Math.log1p(edge.raw_import_count) / logMaxMac;
    const outerW = 6 + relW * 7;
    const isMutual = edge.is_mutual_pair && edge.reciprocity > 0.12;
    const isPrimary = edge.is_transitive_reduction;
    const midX = Math.round(centerX + centerW * (0.32 + (i % 3) * 0.12));
    drawSoloConduit(
      ctx,
      [[centerX, sy], [midX, sy], [midX, ty], [centerX + centerW, ty]],
      outerW,
      isMutual,
      isPrimary,
      1,
      0,
      true
    );
  }

  // Center bay vertical dividers
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 4;
  if (leftW > 0) {
    ctx.beginPath();
    ctx.moveTo(centerX, bounds.y);
    ctx.lineTo(centerX, bounds.y + bounds.h);
    ctx.stroke();
  }
  if (rightW > 0) {
    ctx.beginPath();
    ctx.moveTo(centerX + centerW, bounds.y);
    ctx.lineTo(centerX + centerW, bounds.y + bounds.h);
    ctx.stroke();
  }

  // Snapped reasoning motif inside center bay
  const boxSize = Math.round(clamp(Math.min(centerW - 24, w * 0.28, h * 0.48), 44, Math.max(44, bounds.h - 24)));
  const bx = clamp(Math.round(centerX + centerW - boxSize - 12), centerX + 8, centerX + centerW - boxSize - 8);
  const by = bounds.y + 8;
  drawSoloReasoningMotif(ctx, w, h, node, baseColor, isChokepointHome, { bx, by, boxSize });

  // Left-edge intake conduits into left chambers
  leftChambers.forEach(({ edge, rect, cy }) => {
    const relW = Math.log1p(edge.raw_import_count) / logMaxMac;
    const outerW = 6 + relW * 8;
    const isMutual = edge.is_mutual_pair && edge.reciprocity > 0.12;
    const endX = Math.round(Math.min(rect.w - 8, Math.max(24, rect.w * 0.45)));
    drawSoloConduit(ctx, [[0, cy], [endX, cy]], outerW, isMutual, edge.is_transitive_reduction, 1, 0, true);
  });

  // Right-edge exit conduits out of right chambers
  rightChambers.forEach(({ edge, rect, cy }) => {
    const relW = Math.log1p(edge.raw_import_count) / logMaxMac;
    const outerW = 6 + relW * 8;
    const isMutual = edge.is_mutual_pair && edge.reciprocity > 0.12;
    const startX = Math.round(Math.max(rect.x + 8, rect.x + rect.w * 0.55));
    drawSoloConduit(ctx, [[startX, cy], [w - 4, cy]], outerW, isMutual, edge.is_transitive_reduction, 1, 0, true);
    ctx.fillStyle = isMutual ? PALETTE.danger : PALETTE.primary;
    ctx.fillRect(w - 10, cy - 6, 10, 12);
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(w - 10, cy - 6, 10, 12);
  });
}

function paintSoloArt(canvas, node, corpus, mode) {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(40, Math.round(rect.width));
  const h = Math.max(40, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.scale(dpr, dpr);

  const spec = corpus.specMap[node.id];
  const baseColor = spec?.color || PALETTE.surface;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  const mesoChildren = corpus.mesoByMacro.get(node.id) || [];
  const isChokepointHome =
    node.id === "Development.AutomorphicArithmetic" ||
    node.id === "New.Main" ||
    node.id === "New.Endgame";

  if (mode === "way") {
    if (mesoChildren.length >= 2) {
      paintSoloWayMultiMeso(ctx, w, h, node, mesoChildren, corpus, baseColor, isChokepointHome);
    } else {
      paintSoloWaySingleMeso(ctx, w, h, node, corpus, baseColor, isChokepointHome);
    }
    drawSoloOntologyStrip(ctx, w, node);
    drawSoloFlowStrip(ctx, w, h, node);
    ctx.restore();
    return;
  }

  // Plain mode: clean mass-weighted Mondrian subdivision + reasoning motif + top ontology strip
  const { ordered, weightFn } = makeMesoSortAndWeight(mesoChildren, corpus, "plain");
  const layout = computeMesoLayout({ x: 0, y: 12, w, h: h - 12 }, ordered.slice(0, 64), 7, 24, weightFn);
  paintMesoGrid(ctx, layout, baseColor, true);
  drawSoloReasoningMotif(ctx, w, h, node, baseColor, isChokepointHome, null);
  drawSoloOntologyStrip(ctx, w, node);

  ctx.restore();
}

/* ============================================================
   Full View Poster Renderer (Final Step Only)
   ============================================================ */

function drawReasoningMotif(ctx, w, h, node, baseColor, isChokepointHome) {
  const trait = dominantTrait(node);
  const contrastFill = baseColor === PALETTE.text ? PALETTE.surface : PALETTE.text;
  const popFill =
    baseColor === PALETTE.primary
      ? PALETTE.secondary
      : PALETTE.primary;

  ctx.save();
  if (trait === "algebraic_rewrite" || trait === "deductive_cadence") {
    const bx = Math.round(w * 0.56);
    const by = 0;
    const bw = w - bx;
    const bh = Math.round(h * 0.52);
    ctx.beginPath();
    ctx.rect(bx, by, bw, bh);
    ctx.clip();
    ctx.fillStyle = PALETTE.surface;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let d = -bh; d < bw + bh; d += 11) {
      ctx.moveTo(bx + d, by);
      ctx.lineTo(bx + d - bh, by + bh);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(bx, by, bw, bh);
  } else if (trait === "analytic_bounds") {
    const barCount = REASONING_ORDER.length;
    const padX = Math.max(8, Math.round(w * 0.45));
    const availW = Math.max(36, w - padX - 10);
    const barW = Math.max(3, Math.floor((availW - (barCount - 1) * 2) / barCount));
    const maxBarH = Math.max(18, Math.round(h * 0.52));
    REASONING_ORDER.forEach((dim, idx) => {
      const val = node.reasoning_profile[dim].norm_linear;
      const bh = Math.max(4, Math.round(val * maxBarH));
      const bx = w - 10 - (barCount - idx) * (barW + 2);
      const by = 8 + (maxBarH - bh);
      ctx.fillStyle = idx % 2 === 0 ? PALETTE.surface : contrastFill;
      ctx.fillRect(bx, by, barW, bh);
      ctx.strokeStyle = PALETTE.text;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bx, by, barW, bh);
    });
    ctx.restore();
  } else if (trait === "constructive_term_ratio") {
    const sz = Math.min(w * 0.44, h * 0.58);
    const rx = w - sz - 8;
    const ry = 8;
    ctx.fillStyle = PALETTE.surface;
    ctx.fillRect(rx, ry, sz, sz);
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(rx, ry, sz, sz);
    if (sz > 20) {
      ctx.fillStyle = popFill;
      ctx.fillRect(rx + 6, ry + 6, sz - 12, sz - 12);
      ctx.strokeRect(rx + 6, ry + 6, sz - 12, sz - 12);
    }
    ctx.restore();
  } else if (trait === "case_branching" || trait === "structural_recursive") {
    const sz = Math.min(w * 0.42, h * 0.60);
    ctx.fillStyle = PALETTE.surface;
    ctx.beginPath();
    ctx.moveTo(w - 7, 7);
    ctx.lineTo(w - 7 - sz, 7);
    ctx.lineTo(w - 7, 7 + sz);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  } else if (trait === "indirect_classical") {
    const cell = 10;
    const cols = Math.max(2, Math.min(5, Math.floor((w * 0.42) / cell)));
    const rows = Math.max(2, Math.min(4, Math.floor((h * 0.42) / cell)));
    const ox = w - cols * cell - 7;
    const oy = 7;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.text : PALETTE.surface;
        ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
      }
    }
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(ox, oy, cols * cell, rows * cell);
    ctx.restore();
  } else {
    const cx = w - 22;
    const cy = 20;
    ctx.fillStyle = PALETTE.surface;
    ctx.fillRect(cx - 12, cy - 4, 24, 8);
    ctx.fillRect(cx - 4, cy - 12, 8, 24);
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(cx - 12, cy - 4, 24, 8);
    ctx.strokeRect(cx - 4, cy - 12, 8, 24);
    ctx.restore();
  }

  if (isChokepointHome || node.id === "Root") {
    const cx = Math.round(w * 0.78);
    const cy = Math.round(h * 0.34);
    const rad = Math.min(22, Math.max(10, Math.min(w, h) * 0.16));
    ctx.fillStyle = PALETTE.text;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    ctx.fillStyle = PALETTE.primary;
    ctx.fillRect(cx - rad * 0.56, cy - rad * 0.56, rad * 1.12, rad * 1.12);
    ctx.fillStyle = PALETTE.text;
    ctx.fillRect(cx - 3, cy - 3, 6, 6);
  }
}

function paintBlockArt(canvas, node, mesoChildren, corpus, mode) {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(36, Math.round(rect.width));
  const h = Math.max(36, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.scale(dpr, dpr);

  const spec = corpus.specMap[node.id];
  const baseColor = spec?.color || PALETTE.surface;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  const { ordered, weightFn } = makeMesoSortAndWeight(mesoChildren, corpus, mode);
  const layout = computeMesoLayout({ x: 0, y: 0, w, h }, ordered.slice(0, 32), 5, 16, weightFn);
  paintMesoGrid(ctx, layout, baseColor, false);

  if (mode === "way") {
    const flow = corpus.macroFlow.get(node.id);
    if (flow) {
      const inRatio = clamp(Math.log1p(flow.inImports) / 10, 0.15, 0.92);
      const outRatio = clamp(Math.log1p(flow.outImports) / 10, 0.15, 0.92);
      if (flow.inImports > 0) {
        const barW = w >= 120 ? 7 : 5;
        const barH = Math.max(10, Math.round((h - 8) * inRatio));
        ctx.fillStyle = baseColor === PALETTE.primary ? PALETTE.secondary : PALETTE.primary;
        ctx.fillRect(0, 4, barW, barH);
        ctx.strokeStyle = PALETTE.text;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(0, 4, barW, barH);
      }
      if (flow.outImports > 0) {
        const barW = w >= 120 ? 7 : 5;
        const barH = Math.max(10, Math.round((h - 8) * outRatio));
        ctx.fillStyle = baseColor === PALETTE.surface ? PALETTE.text : PALETTE.surface;
        ctx.fillRect(w - barW, h - barH - 4, barW, barH);
        ctx.strokeStyle = PALETTE.text;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(w - barW, h - barH - 4, barW, barH);
      }
      if (flow.isMutual) {
        ctx.fillStyle = PALETTE.danger;
        ctx.fillRect(0, 0, 8, 8);
        ctx.strokeStyle = PALETTE.text;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(0, 0, 8, 8);
      }
    }
  }

  const isChokepointHome =
    node.id === "Development.AutomorphicArithmetic" || node.id === "New.Main";
  drawReasoningMotif(ctx, w, h, node, baseColor, isChokepointHome);

  ctx.restore();
}

function drawCircuitPipes(svgEl, frameEl, blockEls, macroEdges, mode, focusId) {
  const frameRect = frameEl.getBoundingClientRect();
  if (frameRect.width <= 0 || frameRect.height <= 0) return;

  svgEl.setAttribute("viewBox", `0 0 ${frameRect.width} ${frameRect.height}`);
  svgEl.innerHTML = "";
  if (mode === "plain" && !focusId) return;

  const rects = new Map();
  for (const [id, el] of blockEls.entries()) {
    const r = el.getBoundingClientRect();
    rects.set(id, {
      left: r.left - frameRect.left,
      right: r.right - frameRect.left,
      top: r.top - frameRect.top,
      bottom: r.bottom - frameRect.top,
      cx: r.left - frameRect.left + r.width * 0.5,
      cy: r.top - frameRect.top + r.height * 0.5
    });
  }

  const visibleEdges = macroEdges.filter((e) => rects.has(e.source) && rects.has(e.target));
  const maxW = Math.max(1, ...visibleEdges.map((e) => e.raw_import_count));
  const logMax = Math.max(1.5, Math.log1p(maxW));

  const filtered = visibleEdges.filter((e) => {
    if (focusId) return e.source === focusId || e.target === focusId;
    return e.is_transitive_reduction || e.raw_import_count >= Math.max(4, maxW * 0.16);
  });

  // Assign evenly distributed port ranks along each block's actual border
  const outBySource = new Map();
  const inByTarget = new Map();
  for (const e of filtered) {
    if (!outBySource.has(e.source)) outBySource.set(e.source, []);
    outBySource.get(e.source).push(e);
    if (!inByTarget.has(e.target)) inByTarget.set(e.target, []);
    inByTarget.get(e.target).push(e);
  }
  const outRank = new Map();
  for (const [src, list] of outBySource.entries()) {
    list.sort((e1, e2) => rects.get(e1.target).cy - rects.get(e2.target).cy);
    list.forEach((e, i) => outRank.set(e, { rank: i, count: list.length }));
  }
  const inRank = new Map();
  for (const [dst, list] of inByTarget.entries()) {
    list.sort((e1, e2) => rects.get(e1.source).cy - rects.get(e2.source).cy);
    list.forEach((e, i) => inRank.set(e, { rank: i, count: list.length }));
  }

  filtered.sort((a, b) => a.raw_import_count - b.raw_import_count);

  const portY = (box, rankInfo) => {
    const minY = box.top + 8;
    const maxY = Math.max(minY, box.bottom - 8);
    if (!rankInfo || rankInfo.count <= 1) return Math.round((minY + maxY) * 0.5);
    const frac = (rankInfo.rank + 1) / (rankInfo.count + 1);
    return Math.round(minY + (maxY - minY) * frac);
  };

  const ns = "http://www.w3.org/2000/svg";
  filtered.forEach((e, idx) => {
    const a = rects.get(e.source);
    const b = rects.get(e.target);
    const isMutual = e.is_mutual_pair && e.reciprocity > 0.12;
    const isPrimary = e.is_transitive_reduction || (focusId && (e.source === focusId || e.target === focusId));

    let dStr = "";
    let sx, sy, tx, ty, dirX;
    const skipsColumn = Math.abs(b.left - a.right) > 70 && Math.abs(a.left - b.right) > 70 && Math.abs(a.cx - b.cx) >= 35;

    sy = portY(a, outRank.get(e));
    ty = portY(b, inRank.get(e));

    if (Math.abs(a.cx - b.cx) < 20) {
      sx = a.right;
      tx = b.right;
      const gutterX = Math.min(frameRect.width - 10, Math.max(a.right, b.right) + 8 + (idx % 4) * 4);
      dStr = `M ${sx} ${sy} L ${gutterX} ${sy} L ${gutterX} ${ty} L ${tx} ${ty}`;
      dirX = -1;
    } else if (skipsColumn) {
      const goRight = a.cx < b.cx;
      sx = goRight ? a.right : a.left;
      tx = goRight ? b.left : b.right;
      const useTopBus = (a.cy + b.cy) * 0.5 < frameRect.height * 0.5;
      const busY = useTopBus ? 10 + (idx % 3) * 4 : frameRect.height - 12 - (idx % 3) * 4;
      const g1 = goRight ? sx + 7 + (idx % 3) * 4 : sx - 7 - (idx % 3) * 4;
      const g2 = goRight ? tx - 7 - (idx % 3) * 4 : tx + 7 + (idx % 3) * 4;
      dStr = `M ${sx} ${sy} L ${g1} ${sy} L ${g1} ${busY} L ${g2} ${busY} L ${g2} ${ty} L ${tx} ${ty}`;
      dirX = goRight ? 1 : -1;
    } else if (a.cx < b.cx) {
      sx = a.right;
      tx = b.left;
      const midX = sx + (tx - sx) * (0.42 + ((idx % 5) - 2) * 0.05);
      dStr = `M ${sx} ${sy} L ${midX} ${sy} L ${midX} ${ty} L ${tx} ${ty}`;
      dirX = 1;
    } else {
      sx = a.left;
      tx = b.right;
      const midX = sx - (sx - tx) * (0.42 + ((idx % 5) - 2) * 0.05);
      dStr = `M ${sx} ${sy} L ${midX} ${sy} L ${midX} ${ty} L ${tx} ${ty}`;
      dirX = -1;
    }

    const relW = Math.log1p(e.raw_import_count) / logMax;
    const outerW = 3.5 + relW * 4.5;
    const innerW = Math.max(1.4, outerW - 2.6);

    const g = document.createElementNS(ns, "g");
    g.setAttribute("opacity", focusId ? "1" : isPrimary ? "0.95" : "0.72");

    const outerPath = document.createElementNS(ns, "path");
    outerPath.setAttribute("d", dStr);
    outerPath.setAttribute("fill", "none");
    outerPath.setAttribute("stroke", PALETTE.text);
    outerPath.setAttribute("stroke-width", String(outerW));
    outerPath.setAttribute("stroke-linejoin", "miter");
    g.appendChild(outerPath);

    const innerPath = document.createElementNS(ns, "path");
    innerPath.setAttribute("d", dStr);
    innerPath.setAttribute("fill", "none");
    innerPath.setAttribute(
      "stroke",
      isMutual ? PALETTE.danger : isPrimary ? PALETTE.primary : PALETTE.surface
    );
    innerPath.setAttribute("stroke-width", String(innerW));
    innerPath.setAttribute("stroke-linejoin", "miter");
    if (!e.is_transitive_reduction && !focusId) {
      innerPath.setAttribute("stroke-dasharray", "5 4");
    }
    g.appendChild(innerPath);

    const port = document.createElementNS(ns, "rect");
    port.setAttribute("x", String(sx - 3.5));
    port.setAttribute("y", String(sy - 3.5));
    port.setAttribute("width", "7");
    port.setAttribute("height", "7");
    port.setAttribute("fill", PALETTE.primary);
    port.setAttribute("stroke", PALETTE.text);
    port.setAttribute("stroke-width", "1.8");
    g.appendChild(port);

    const arrow = document.createElementNS(ns, "polygon");
    const tipX = tx;
    const tipY = ty;
    const backX = tipX - dirX * 8;
    arrow.setAttribute("points", `${tipX},${tipY} ${backX},${tipY - 4.5} ${backX},${tipY + 4.5}`);
    arrow.setAttribute("fill", isMutual ? PALETTE.danger : PALETTE.text);
    g.appendChild(arrow);

    svgEl.appendChild(g);
  });
}

async function loadCorpus(datasetId, specMap) {
  const base = `../../datasets/${datasetId}`;
  const [manifest, macroNodes, macroEdges, mesoNodes, mesoEdges] = await Promise.all([
    fetch(`${base}/manifest.json`).then((r) => r.json()),
    fetch(`${base}/macro_components.json`).then((r) => r.json()),
    fetch(`${base}/macro_edges.json`).then((r) => r.json()),
    fetch(`${base}/meso_components.json`).then((r) => r.json()),
    fetch(`${base}/meso_edges.json`).then((r) => r.json())
  ]);

  const mesoById = new Map(mesoNodes.map((m) => [m.id, m]));
  const mesoByMacro = new Map();
  for (const m of mesoNodes) {
    if (!mesoByMacro.has(m.macro_id)) mesoByMacro.set(m.macro_id, []);
    mesoByMacro.get(m.macro_id).push(m);
  }

  const mesoInSum = new Map();
  const mesoOutSum = new Map();
  const mesoMutual = new Set();
  const internalMesoEdgesByMacro = new Map();
  const crossMesoInByMacro = new Map();
  const crossMesoOutByMacro = new Map();

  for (const e of mesoEdges) {
    const w = e.raw_import_count || 0;
    mesoOutSum.set(e.source, (mesoOutSum.get(e.source) || 0) + w);
    mesoInSum.set(e.target, (mesoInSum.get(e.target) || 0) + w);
    if (e.is_mutual_pair && e.reciprocity > 0.12) {
      mesoMutual.add(e.source);
      mesoMutual.add(e.target);
    }

    const sNode = mesoById.get(e.source);
    const tNode = mesoById.get(e.target);
    if (!sNode || !tNode) continue;

    if (sNode.macro_id === tNode.macro_id) {
      if (!internalMesoEdgesByMacro.has(sNode.macro_id)) {
        internalMesoEdgesByMacro.set(sNode.macro_id, []);
      }
      internalMesoEdgesByMacro.get(sNode.macro_id).push(e);
    } else {
      if (!crossMesoInByMacro.has(tNode.macro_id)) crossMesoInByMacro.set(tNode.macro_id, new Map());
      const inBySourceMacro = crossMesoInByMacro.get(tNode.macro_id);
      if (!inBySourceMacro.has(sNode.macro_id)) inBySourceMacro.set(sNode.macro_id, new Map());
      const targetWeights = inBySourceMacro.get(sNode.macro_id);
      targetWeights.set(tNode.id, (targetWeights.get(tNode.id) || 0) + w);

      if (!crossMesoOutByMacro.has(sNode.macro_id)) crossMesoOutByMacro.set(sNode.macro_id, new Map());
      const outByTargetMacro = crossMesoOutByMacro.get(sNode.macro_id);
      if (!outByTargetMacro.has(tNode.macro_id)) outByTargetMacro.set(tNode.macro_id, new Map());
      const sourceWeights = outByTargetMacro.get(tNode.macro_id);
      sourceWeights.set(sNode.id, (sourceWeights.get(sNode.id) || 0) + w);
    }
  }

  for (const list of internalMesoEdgesByMacro.values()) {
    list.sort(
      (a, b) =>
        (b.is_transitive_reduction ? 1 : 0) - (a.is_transitive_reduction ? 1 : 0) ||
        b.raw_import_count - a.raw_import_count
    );
  }

  const mesoFlow = new Map();
  for (const m of mesoNodes) {
    const inFlow = mesoInSum.get(m.id) ?? m.cohesion?.incoming_external_edges ?? 0;
    const outFlow = mesoOutSum.get(m.id) ?? m.cohesion?.outgoing_external_edges ?? 0;
    const intFlow = m.cohesion?.internal_edge_count || 0;
    const totalFlow = inFlow + outFlow + intFlow * 0.5;
    const polarity = (outFlow - inFlow) / Math.max(1, outFlow + inFlow);
    mesoFlow.set(m.id, {
      inFlow,
      outFlow,
      intFlow,
      totalFlow,
      isMutual: mesoMutual.has(m.id),
      polarity
    });
  }

  const macroFlow = new Map();
  for (const n of macroNodes) {
    macroFlow.set(n.id, {
      inImports: 0,
      outImports: 0,
      inDegree: 0,
      outDegree: 0,
      totalImports: 0,
      polarity: 0,
      isMutual: false
    });
  }
  for (const e of macroEdges) {
    const w = e.raw_import_count || 0;
    const src = macroFlow.get(e.source);
    const dst = macroFlow.get(e.target);
    if (src) {
      src.outImports += w;
      src.outDegree += 1;
      if (e.is_mutual_pair && e.reciprocity > 0.12) src.isMutual = true;
    }
    if (dst) {
      dst.inImports += w;
      dst.inDegree += 1;
      if (e.is_mutual_pair && e.reciprocity > 0.12) dst.isMutual = true;
    }
  }
  for (const f of macroFlow.values()) {
    f.totalImports = f.inImports + f.outImports;
    f.polarity = (f.outImports - f.inImports) / Math.max(1, f.totalImports);
  }

  return {
    manifest,
    macroNodes,
    macroEdges,
    macroById: new Map(macroNodes.map((n) => [n.id, n])),
    mesoById,
    mesoByMacro,
    mesoEdges,
    mesoFlow,
    internalMesoEdgesByMacro,
    crossMesoInByMacro,
    crossMesoOutByMacro,
    macroFlow,
    specMap
  };
}

function createFullPanelDom(panelId, tagText, isNew) {
  const section = document.createElement("section");
  section.className = "poster-panel";
  section.id = panelId;
  section.setAttribute("aria-label", tagText.toLowerCase());

  const tag = document.createElement("div");
  tag.className = isNew ? "panel-tag panel-tag-new" : "panel-tag";
  const tagH2 = document.createElement("h2");
  tagH2.textContent = tagText;
  tag.appendChild(tagH2);

  const frame = document.createElement("div");
  frame.className = "poster-frame";
  frame.id = isNew ? "frame-new" : "frame-first";

  for (const col of STRATA_ORDER) {
    const colEl = document.createElement("section");
    colEl.className = "strata-col";
    colEl.dataset.col = col;
    colEl.setAttribute("aria-label", col);

    const banner = document.createElement("div");
    banner.className = "col-banner";
    const bannerH2 = document.createElement("h2");
    bannerH2.textContent = col.toUpperCase();
    banner.appendChild(bannerH2);

    const stack = document.createElement("div");
    stack.className = "col-stack";
    stack.dataset.stack = col;

    colEl.appendChild(banner);
    colEl.appendChild(stack);
    frame.appendChild(colEl);
  }

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "circuit-layer");
  svg.setAttribute("aria-hidden", "true");
  frame.appendChild(svg);

  section.appendChild(tag);
  section.appendChild(frame);
  return section;
}

function mountPanel(panelEl, corpus, onSelectChange) {
  const frameEl = panelEl.querySelector(".poster-frame");
  const svgEl = panelEl.querySelector(".circuit-layer");
  const colContainers = {
    base: frameEl.querySelector('[data-stack="base"]'),
    form: frameEl.querySelector('[data-stack="form"]'),
    body: frameEl.querySelector('[data-stack="body"]'),
    top: frameEl.querySelector('[data-stack="top"]')
  };
  Object.values(colContainers).forEach((el) => {
    el.innerHTML = "";
  });

  const blockEls = new Map();
  const blockCanvases = new Map();
  const blockMeta = new Map();
  const colGroups = { base: [], form: [], body: [], top: [] };

  for (const n of corpus.macroNodes) {
    const spec = corpus.specMap[n.id];
    if (!spec) continue;
    colGroups[spec.col].push(n);
  }

  for (const colKey of Object.keys(colGroups)) {
    colGroups[colKey].sort((a, b) => b.stratigraphy.topo_depth_median - a.stratigraphy.topo_depth_median);
  }

  for (const [colKey, nodes] of Object.entries(colGroups)) {
    const stack = colContainers[colKey];
    const logFlows = nodes.map((n) => Math.log1p(corpus.macroFlow.get(n.id)?.totalImports || 0));
    const minLog = logFlows.length ? Math.min(...logFlows) : 0;
    const maxLog = logFlows.length ? Math.max(...logFlows) : 1;
    const span = maxLog - minLog;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const spec = corpus.specMap[node.id];
      const flow = corpus.macroFlow.get(node.id);
      const norm = span > 0.25 ? (logFlows[i] - minLog) / span : 0.5;
      const plainGrow = Math.max(1, Math.round(Math.pow(node.mass.file_count, 0.38)));
      const wayGrow = Math.max(2, Math.round(2 + 10 * norm));
      const polarity = flow ? flow.polarity : 0;
      let wayWidthPct = 100;
      let wayAlign = "stretch";
      if (Math.abs(polarity) > 0.16) {
        wayWidthPct = clamp(Math.round(80 + 18 * norm), 80, 98);
        wayAlign = polarity > 0 ? "flex-end" : "flex-start";
      }
      blockMeta.set(node.id, { plainGrow, wayGrow, wayWidthPct, wayAlign });

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "proof-block";
      if (node.mass.file_count >= 15000 || node.mass.file_count >= 55) btn.classList.add("is-large");
      btn.dataset.id = node.id;
      btn.setAttribute("aria-label", `open ${spec.heading.toLowerCase()}`);
      btn.style.setProperty("--block-bg", spec.color);
      btn.style.flexGrow = String(plainGrow);

      const canvas = document.createElement("canvas");
      canvas.className = "block-art";
      canvas.setAttribute("aria-hidden", "true");

      const h3 = document.createElement("h3");
      h3.className = "block-heading";
      h3.textContent = spec.heading;

      btn.appendChild(canvas);
      btn.appendChild(h3);
      stack.appendChild(btn);

      blockEls.set(node.id, btn);
      blockCanvases.set(node.id, canvas);

      btn.addEventListener("pointerenter", () => onSelectChange("hover", node.id, spec.heading));
      btn.addEventListener("pointerleave", () => onSelectChange("unhover", node.id, spec.heading));
      btn.addEventListener("focus", () => onSelectChange("hover", node.id, spec.heading));
      btn.addEventListener("blur", () => onSelectChange("unhover", node.id, spec.heading));
      btn.addEventListener("click", () => onSelectChange("open", node.id, spec.heading));
    }
  }

  return {
    frameEl,
    svgEl,
    corpus,
    blockEls,
    blockCanvases,
    blockMeta
  };
}

function applyFullPanelLayout(mountedPanel, currentMode) {
  if (!mountedPanel) return;
  for (const [id, btn] of mountedPanel.blockEls.entries()) {
    const meta = mountedPanel.blockMeta.get(id);
    if (!meta) continue;
    if (currentMode === "way") {
      btn.style.flexGrow = String(meta.wayGrow);
      btn.style.width = `${meta.wayWidthPct}%`;
      btn.style.alignSelf = meta.wayAlign;
    } else {
      btn.style.flexGrow = String(meta.plainGrow);
      btn.style.width = "100%";
      btn.style.alignSelf = "stretch";
    }
  }
}

function createSoloFrame(node, corpus, stepNum, totalSolo, corpusTagText, isNewCorpus, showCorpusTag, getAspectRatio) {
  const item = document.createElement("figure");
  item.className = "solo-item";

  const stage = document.createElement("div");
  stage.className = "solo-stage";

  const frame = document.createElement("div");
  const placard = document.createElement("figcaption");
  placard.className = "solo-placard";
  const metaRow = document.createElement("div");
  metaRow.className = "solo-meta-row";

  if (showCorpusTag) {
    const cTag = document.createElement("span");
    cTag.className = isNewCorpus ? "solo-corpus-tag is-new" : "solo-corpus-tag";
    cTag.textContent = corpusTagText;
    metaRow.appendChild(cTag);
  }

  if (!node) {
    frame.className = "solo-frame is-rest";
    const countBadge = document.createElement("span");
    countBadge.className = "solo-count";
    countBadge.textContent = `${stepNum} / ${totalSolo}`;
    metaRow.appendChild(countBadge);

    const h2 = document.createElement("h2");
    h2.className = "solo-heading";
    h2.textContent = "REST";
    placard.appendChild(metaRow);
    placard.appendChild(h2);

    stage.appendChild(frame);
    item.appendChild(stage);
    item.appendChild(placard);
    return { item, paint: null };
  }

  const spec = corpus.specMap[node.id];
  frame.className = "solo-frame";
  frame.style.setProperty("--block-bg", spec.color);

  const canvas = document.createElement("canvas");
  canvas.className = "solo-canvas";
  canvas.setAttribute("aria-hidden", "true");
  frame.appendChild(canvas);

  const stratumEl = document.createElement("span");
  stratumEl.className = "solo-stratum";
  stratumEl.textContent = spec.col.toUpperCase();

  const countEl = document.createElement("span");
  countEl.className = "solo-count";
  countEl.textContent = `${stepNum} / ${totalSolo}`;

  metaRow.appendChild(stratumEl);
  metaRow.appendChild(countEl);

  const headingEl = document.createElement("h2");
  headingEl.className = "solo-heading";
  headingEl.textContent = spec.heading;

  placard.appendChild(metaRow);
  placard.appendChild(headingEl);

  stage.appendChild(frame);
  item.appendChild(stage);
  item.appendChild(placard);

  const paint = (mode) => {
    const stageRect = stage.getBoundingClientRect();
    const availW = Math.max(48, stageRect.width - 8);
    const availH = Math.max(48, stageRect.height - 8);
    const ar = getAspectRatio ? getAspectRatio() : 16 / 9;
    const safeAr = clamp(ar || 16 / 9, 0.35, 7.0);
    let fw, fh;
    if (availW / availH >= safeAr) {
      fh = Math.round(availH);
      fw = Math.round(fh * safeAr);
    } else {
      fw = Math.round(availW);
      fh = Math.round(fw / safeAr);
    }
    frame.style.width = `${Math.max(48, fw)}px`;
    frame.style.height = `${Math.max(48, fh)}px`;
    paintSoloArt(canvas, node, corpus, mode);
  };

  return { item, paint };
}

async function init() {
  const toolbarEl = document.getElementById("nb-toolbar");
  const trackEl = document.getElementById("exhibition-track");
  const markersEl = document.getElementById("step-markers");
  const prevBtn = document.getElementById("btn-prev");
  const nextBtn = document.getElementById("btn-next");
  const statusEl = document.getElementById("step-status");

  installToolbarFocusFallback(toolbarEl);

  const urlParams = new URLSearchParams(location.search);
  const qDs = urlParams.get("dataset");
  let dsMode = qDs === "new" || qDs === "both" || qDs === "first" ? qDs : "new";
  const qMode = urlParams.get("mode");
  let mode = qMode === "plain" || qMode === "way" ? qMode : "plain";
  const qStep = urlParams.get("step");

  const corpora = new Map();
  async function ensureCorpus(key) {
    if (corpora.has(key)) return corpora.get(key);
    const data =
      key === "first"
        ? await loadCorpus("original", ORIGINAL_SPEC)
        : await loadCorpus("grh-compact", COMPACT_SPEC);
    corpora.set(key, data);
    return data;
  }

  if (dsMode === "both") {
    await Promise.all([ensureCorpus("first"), ensureCorpus("new")]);
  } else {
    await ensureCorpus(dsMode);
  }

  let slideRecords = [];
  let markerBtns = [];
  let blockToSlide = new Map();
  let fullStage = null;
  let settledIndex = 0;
  let pendingIndex = null;
  let paintRevision = 1;

  let activePanel = null;
  let hoveredId = null;

  function getModuleAspectRatio(panelKey, nodeId) {
    const m = fullStage?.mounted?.[panelKey];
    const el = m?.blockEls?.get(nodeId);
    if (!el) return 16 / 9;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return 16 / 9;
    return r.width / r.height;
  }

  function refreshFullViewPanels() {
    if (!fullStage) return;
    const refreshOne = (panelKey, m) => {
      if (!m) return;
      const focusId = activePanel === panelKey ? hoveredId : null;
      const connected = new Set();
      if (focusId) {
        connected.add(focusId);
        for (const e of m.corpus.macroEdges) {
          if (e.source === focusId) connected.add(e.target);
          if (e.target === focusId) connected.add(e.source);
        }
      }
      for (const [id, el] of m.blockEls.entries()) {
        el.classList.toggle("is-focused", focusId === id);
        el.classList.toggle("is-dimmed", Boolean(focusId) && !connected.has(id));
      }
      drawCircuitPipes(m.svgEl, m.frameEl, m.blockEls, m.corpus.macroEdges, mode, focusId);
    };
    refreshOne("first", fullStage.mounted.first);
    refreshOne("new", fullStage.mounted.new);
  }

  function paintFullViewPanels() {
    if (!fullStage) return;
    applyFullPanelLayout(fullStage.mounted.first, mode);
    applyFullPanelLayout(fullStage.mounted.new, mode);

    const paintOne = (m) => {
      if (!m) return;
      for (const [id, canvas] of m.blockCanvases.entries()) {
        const node = m.corpus.macroById.get(id);
        paintBlockArt(
          canvas,
          node,
          m.corpus.mesoByMacro.get(id) || [],
          m.corpus,
          mode
        );
      }
    };
    paintOne(fullStage.mounted.first);
    paintOne(fullStage.mounted.new);
    refreshFullViewPanels();
  }

  function paintSlideIndex(idx) {
    const rec = slideRecords[idx];
    if (!rec || rec.paintedRev === paintRevision) return;
    if (rec.kind === "solo") {
      for (const fn of rec.painters) {
        if (fn) fn(mode);
      }
    } else if (rec.kind === "full") {
      paintFullViewPanels();
    }
    rec.paintedRev = paintRevision;
  }

  function paintNeighborhood(idx) {
    for (let i = Math.max(0, idx - 1); i <= Math.min(slideRecords.length - 1, idx + 1); i++) {
      paintSlideIndex(i);
    }
  }

  function handleFullInteraction(panelKey, action, nodeId) {
    if (action === "open") {
      const idx = blockToSlide.get(`${panelKey}:${nodeId}`);
      if (typeof idx === "number") {
        hoveredId = null;
        activePanel = null;
        refreshFullViewPanels();
        scrollToIndex(idx, { announce: true });
      }
      return;
    }
    if (action === "hover") {
      activePanel = panelKey;
      hoveredId = nodeId;
    } else if (action === "unhover") {
      if (hoveredId === nodeId && activePanel === panelKey) {
        hoveredId = null;
      }
    }
    refreshFullViewPanels();
  }

  function setActiveMarker(idx) {
    markerBtns.forEach((btn, i) => {
      if (i === idx) btn.setAttribute("aria-current", "true");
      else btn.removeAttribute("aria-current");
    });
    const activeMarker = markerBtns[idx];
    if (activeMarker) {
      const mLeft = activeMarker.offsetLeft;
      const mRight = mLeft + activeMarker.offsetWidth;
      const vLeft = markersEl.scrollLeft;
      const vRight = vLeft + markersEl.clientWidth;
      if (mLeft < vLeft + 12) {
        markersEl.scrollLeft = Math.max(0, mLeft - 12);
      } else if (mRight > vRight - 12) {
        markersEl.scrollLeft = mRight - markersEl.clientWidth + 12;
      }
    }
  }

  function getNearestIndex() {
    if (!slideRecords.length) return 0;
    const center = trackEl.scrollLeft + trackEl.clientWidth * 0.5;
    let bestIdx = 0;
    let bestDist = Infinity;
    slideRecords.forEach((rec, i) => {
      const slideCenter = rec.el.offsetLeft + rec.el.offsetWidth * 0.5;
      const d = Math.abs(slideCenter - center);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    return bestIdx;
  }

  function finalizeSettled(idx, allowAnnounce) {
    const clamped = Math.max(0, Math.min(slideRecords.length - 1, idx));
    const prevWasPrevFocused = document.activeElement === prevBtn;
    const prevWasNextFocused = document.activeElement === nextBtn;

    prevBtn.disabled = clamped === 0;
    nextBtn.disabled = clamped === slideRecords.length - 1;

    if (prevWasPrevFocused && prevBtn.disabled) nextBtn.focus();
    else if (prevWasNextFocused && nextBtn.disabled) prevBtn.focus();

    setActiveMarker(clamped);
    paintNeighborhood(clamped);

    const changed = clamped !== settledIndex;
    settledIndex = clamped;

    if (allowAnnounce && changed) {
      const rec = slideRecords[clamped];
      statusEl.textContent = `Step ${clamped + 1} of ${slideRecords.length}: ${rec.title}`;
    }
  }

  function scrollToIndex(targetIdx, { announce = true } = {}) {
    if (!slideRecords.length) return;
    const clamped = Math.max(0, Math.min(slideRecords.length - 1, targetIdx));
    const targetSlide = slideRecords[clamped].el;
    const targetLeft = targetSlide.offsetLeft;

    pendingIndex = null;
    setActiveMarker(clamped);
    paintNeighborhood(clamped);
    trackEl.scrollTo({ left: targetLeft, behavior: "instant" });
    finalizeSettled(clamped, announce);
  }

  function buildExhibition(initialStepIdx = 0) {
    const specs = buildSlideSpecs(dsMode, corpora);
    const totalSlides = specs.length;
    const totalSolo = totalSlides - 1;

    trackEl.innerHTML = "";
    markersEl.innerHTML = "";
    slideRecords = [];
    markerBtns = [];
    blockToSlide = new Map();
    fullStage = null;
    hoveredId = null;
    activePanel = null;
    pendingIndex = null;
    paintRevision += 1;

    specs.forEach((spec, idx) => {
      const slideEl = document.createElement("div");
      slideEl.setAttribute("role", "group");
      slideEl.setAttribute("aria-roledescription", "slide");
      slideEl.setAttribute("aria-label", `${idx + 1} of ${totalSlides}`);

      let slideTitle = "";
      let markerColor = PALETTE.surface;
      let markerLabel = String(idx + 1);
      const painters = [];

      if (spec.kind === "solo") {
        slideEl.className = "exhibition-slide solo-slide";
        const grid = document.createElement("div");
        grid.className = dsMode === "both" ? "solo-grid is-both" : "solo-grid";

        if (dsMode === "first" || dsMode === "both") {
          const firstCorp = corpora.get("first");
          const built = createSoloFrame(
            spec.first,
            firstCorp,
            idx + 1,
            totalSolo,
            "FIRST",
            false,
            dsMode === "both",
            spec.first ? () => getModuleAspectRatio("first", spec.first.id) : null
          );
          grid.appendChild(built.item);
          if (built.paint) painters.push(built.paint);
          if (spec.first) blockToSlide.set(`first:${spec.first.id}`, idx);
        }
        if (dsMode === "new" || dsMode === "both") {
          const newCorp = corpora.get("new");
          const built = createSoloFrame(
            spec.new,
            newCorp,
            idx + 1,
            totalSolo,
            "NEW",
            true,
            dsMode === "both",
            spec.new ? () => getModuleAspectRatio("new", spec.new.id) : null
          );
          grid.appendChild(built.item);
          if (built.paint) painters.push(built.paint);
          if (spec.new) blockToSlide.set(`new:${spec.new.id}`, idx);
        }

        const primaryNode = spec.new || spec.first;
        const primarySpec = spec.new
          ? corpora.get("new").specMap[spec.new.id]
          : spec.first
            ? corpora.get("first").specMap[spec.first.id]
            : null;
        slideTitle = primarySpec ? primarySpec.heading : "REST";
        markerColor = primarySpec ? primarySpec.color : PALETTE.surface;
        if (primaryNode && dsMode === "both" && spec.first && spec.new) {
          const firstHeading = corpora.get("first").specMap[spec.first.id]?.heading;
          const newHeading = corpora.get("new").specMap[spec.new.id]?.heading;
          slideTitle = firstHeading === newHeading ? firstHeading : `${firstHeading} / ${newHeading}`;
        }

        slideEl.appendChild(grid);
        slideRecords.push({ kind: "solo", el: slideEl, painters, title: slideTitle, paintedRev: 0 });
      } else {
        slideEl.className = "exhibition-slide full-slide";
        const dualStage = document.createElement("div");
        dualStage.className = dsMode === "both" ? "dual-stage is-both" : "dual-stage";
        const mounted = { first: null, new: null };

        if (dsMode === "first" || dsMode === "both") {
          const panelFirst = createFullPanelDom("panel-first", "FIRST", false);
          dualStage.appendChild(panelFirst);
          mounted.first = mountPanel(panelFirst, corpora.get("first"), (act, id) =>
            handleFullInteraction("first", act, id)
          );
        }
        if (dsMode === "new" || dsMode === "both") {
          const panelNew = createFullPanelDom("panel-new", "NEW", true);
          dualStage.appendChild(panelNew);
          mounted.new = mountPanel(panelNew, corpora.get("new"), (act, id) =>
            handleFullInteraction("new", act, id)
          );
        }

        slideEl.appendChild(dualStage);
        fullStage = { dualStage, mounted };
        slideTitle = "FULL VIEW";
        markerLabel = "FULL";
        markerColor = PALETTE.text;
        slideRecords.push({ kind: "full", el: slideEl, painters: [], title: slideTitle, paintedRev: 0 });
      }

      trackEl.appendChild(slideEl);

      const mBtn = document.createElement("button");
      mBtn.type = "button";
      mBtn.className = spec.kind === "full" ? "step-marker is-full" : "step-marker";
      mBtn.textContent = markerLabel;
      mBtn.setAttribute("aria-label", `Step ${idx + 1} of ${totalSlides}: ${slideTitle}`);
      if (spec.kind !== "full") {
        mBtn.style.setProperty("--marker-bg", markerColor);
        mBtn.style.setProperty(
          "--marker-fg",
          DARK_COLORS.has(markerColor) ? PALETTE.surface : PALETTE.text
        );
      }
      mBtn.addEventListener("click", () => scrollToIndex(idx, { announce: true }));
      markersEl.appendChild(mBtn);
      markerBtns.push(mBtn);
    });

    applyFullPanelLayout(fullStage?.mounted?.first, mode);
    applyFullPanelLayout(fullStage?.mounted?.new, mode);

    settledIndex = Math.max(0, Math.min(slideRecords.length - 1, initialStepIdx));
    scrollToIndex(settledIndex, { announce: false });
  }

  function syncToolbar() {
    document.body.dataset.mode = mode;
    document.body.dataset.dataset = dsMode;
    document.querySelectorAll("#nb-toolbar [data-ds]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.ds === dsMode));
    });
    document.querySelectorAll("#nb-toolbar [data-mode]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
    });
  }

  // Live active-marker sync while scrolling (throttled via rAF, skipped during scripted smooth scroll)
  let scrollRafId = null;
  trackEl.addEventListener(
    "scroll",
    () => {
      if (pendingIndex !== null) return;
      if (scrollRafId !== null) return;
      scrollRafId = requestAnimationFrame(() => {
        scrollRafId = null;
        if (pendingIndex !== null) return;
        const nearest = getNearestIndex();
        if (nearest !== settledIndex) {
          setActiveMarker(nearest);
        }
      });
    },
    { passive: true }
  );

  trackEl.addEventListener("pointerdown", () => {
    pendingIndex = null;
  }, { passive: true });
  trackEl.addEventListener("wheel", () => {
    pendingIndex = null;
  }, { passive: true });

  function onSettledScroll() {
    if (pendingIndex !== null) {
      const targetLeft = slideRecords[pendingIndex].el.offsetLeft;
      if (Math.abs(trackEl.scrollLeft - targetLeft) > 4) {
        return;
      }
    }
    const target = pendingIndex !== null ? pendingIndex : getNearestIndex();
    pendingIndex = null;
    finalizeSettled(target, true);
  }

  // Settle strictly on scrollend when supported, or debounced scroll otherwise (never both)
  if ("onscrollend" in window) {
    trackEl.addEventListener("scrollend", onSettledScroll);
  } else {
    let settleTimer = null;
    trackEl.addEventListener(
      "scroll",
      () => {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(onSettledScroll, 140);
      },
      { passive: true }
    );
  }

  prevBtn.addEventListener("click", () => {
    const baseIdx = pendingIndex !== null ? pendingIndex : getNearestIndex();
    scrollToIndex(baseIdx - 1, { announce: true });
  });

  nextBtn.addEventListener("click", () => {
    const baseIdx = pendingIndex !== null ? pendingIndex : getNearestIndex();
    scrollToIndex(baseIdx + 1, { announce: true });
  });

  document.querySelectorAll("#nb-toolbar [data-ds]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const nextDs = btn.dataset.ds;
      if (nextDs === dsMode) return;
      dsMode = nextDs;
      if (dsMode === "both") {
        await Promise.all([ensureCorpus("first"), ensureCorpus("new")]);
      } else {
        await ensureCorpus(dsMode);
      }
      syncToolbar();
      buildExhibition(0);
    });
  });

  document.querySelectorAll("#nb-toolbar [data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.mode === mode) return;
      mode = btn.dataset.mode;
      syncToolbar();
      applyFullPanelLayout(fullStage?.mounted?.first, mode);
      applyFullPanelLayout(fullStage?.mounted?.new, mode);
      paintRevision += 1;
      paintNeighborhood(settledIndex);
    });
  });

  window.addEventListener("keydown", (ev) => {
    // Preserve native keyboard behavior for toolbar, buttons, links, and form fields
    if (ev.target instanceof Element && ev.target.closest("#nb-toolbar, button, a, input, select, textarea")) return;

    const baseIdx = pendingIndex !== null ? pendingIndex : getNearestIndex();
    if (ev.key === "ArrowRight") {
      ev.preventDefault();
      scrollToIndex(baseIdx + 1, { announce: true });
    } else if (ev.key === "ArrowLeft") {
      ev.preventDefault();
      scrollToIndex(baseIdx - 1, { announce: true });
    } else if (ev.key === "Home") {
      ev.preventDefault();
      scrollToIndex(0, { announce: true });
    } else if (ev.key === "End") {
      ev.preventDefault();
      scrollToIndex(slideRecords.length - 1, { announce: true });
    }
  });

  let resizeRaf = null;
  const ro = new ResizeObserver(() => {
    if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      if (!slideRecords.length) return;
      paintRevision += 1;
      const targetLeft = slideRecords[settledIndex].el.offsetLeft;
      trackEl.scrollTo({ left: targetLeft, behavior: "instant" });
      paintNeighborhood(settledIndex);
    });
  });
  ro.observe(trackEl);

  syncToolbar();
  const initialTotal = buildSlideSpecs(dsMode, corpora).length;
  let initIdx = 0;
  if (qStep === "full") initIdx = initialTotal - 1;
  else if (qStep && Number.isFinite(Number(qStep))) {
    initIdx = Math.max(0, Math.min(initialTotal - 1, Number(qStep) - 1));
  }
  buildExhibition(initIdx);
}

init();
