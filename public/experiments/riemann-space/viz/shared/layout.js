// Dataset-agnostic deterministic cartographic layout engine for Macro continents, Meso settlements, and RH Spine stations.

const SHORT_TITLES = {
  "Development.AbelianVarietyTheory": "ABELIAN VARIETY THEORY",
  "Development.AutomorphicArithmetic": "AUTOMORPHIC ARITHMETIC",
  "Formalism": "FORMALISM",
  "Development.AutomorphicSpectrum": "AUTOMORPHIC SPECTRUM",
  "GroundTheory": "GROUND THEORY",
  "Development.WeilBound": "WEIL BOUND",
  "ReciprocityTheory": "RECIPROCITY THEORY",
  "CompanionTheory": "COMPANION THEORY",
  "Development.EtaleCohomology": "ÉTALE COHOMOLOGY",
  "Development.ResolutionOfSingularities": "RESOLUTION OF SINGULARITIES",
  "PositivityTheory": "POSITIVITY THEORY",
  "Development.DiscreteGroups": "DISCRETE GROUPS",
  "Lemmata": "LEMMATA",
  "BuildAid": "BUILD AID",
  "Supplements": "SUPPLEMENTS",
  "Root": "MAIN · RH SUMMIT",
  "New.Main": "NEW · MAIN SPINE"
};

const ORIGINAL_WATERSHED_SEEDS = {
  "BuildAid": [-0.84, 0.38],
  "Lemmata": [-0.76, 0.16],
  "GroundTheory": [-0.62, -0.05],
  "Development.ResolutionOfSingularities": [-0.60, -0.34],
  "Development.EtaleCohomology": [-0.47, -0.38],
  "ReciprocityTheory": [-0.46, 0.30],
  "Formalism": [-0.36, 0.41],
  "CompanionTheory": [-0.14, 0.22],
  "Development.AbelianVarietyTheory": [-0.06, 0.04],
  "Development.AutomorphicSpectrum": [-0.10, -0.29],
  "Development.WeilBound": [0.16, -0.34],
  "Development.DiscreteGroups": [0.22, 0.31],
  "PositivityTheory": [0.34, -0.17],
  "Development.AutomorphicArithmetic": [0.48, 0.06],
  "Supplements": [0.76, 0.04],
  "Root": [0.88, 0.04]
};

const ORIGINAL_SUMMIT_SECTOR_ORDER = [
  "Development.AutomorphicArithmetic",
  "PositivityTheory",
  "Development.WeilBound",
  "Development.AutomorphicSpectrum",
  "Development.AbelianVarietyTheory",
  "CompanionTheory",
  "Development.DiscreteGroups",
  "Formalism",
  "ReciprocityTheory",
  "GroundTheory",
  "Development.EtaleCohomology",
  "Development.ResolutionOfSingularities",
  "Lemmata",
  "BuildAid"
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hash01(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function shortTitle(id) {
  if (SHORT_TITLES[id]) return SHORT_TITLES[id];
  const clean = id.replace(/^Development\./, "");
  // Split camelCase segments while keeping acronyms like GLn / CM intact
  return clean
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\./g, " · ")
    .toUpperCase();
}

export function dominantTrait(node) {
  const rp = node.reasoning_profile;
  let bestDim = "deductive_cadence";
  let bestZ = -Infinity;
  for (const [dim, vals] of Object.entries(rp)) {
    if (vals.z_score > bestZ) {
      bestZ = vals.z_score;
      bestDim = dim;
    }
  }
  return { dim: bestDim, z: bestZ };
}

function computeMacroRadii(macroNodes) {
  const n = macroNodes.length;
  const maxFiles = Math.max(...macroNodes.map((m) => m.mass.file_count), 1);
  const countScale = clamp(Math.sqrt(16 / Math.max(n, 8)), 0.56, 1.0);
  const out = new Map();

  for (const m of macroNodes) {
    const f = m.mass.file_count;
    // Hybrid relative + absolute log mass so both 99k-file and 82-file corpora produce readable landmasses
    const rel = f / maxFiles;
    const rawR =
      maxFiles > 1000
        ? 0.036 + 0.0115 * Math.log1p(f) + 0.00028 * Math.sqrt(f)
        : (0.048 + 0.022 * Math.log1p(f) + 0.075 * Math.sqrt(rel)) * countScale;
    out.set(m.id, clamp(rawR, 0.036, 0.235));
  }
  return out;
}

function buildWatershedLayout(data, radii) {
  const { macroNodes, macroEdges, manifest } = data;
  const pos = new Map();
  const anchors = new Map();
  const maxDepth = Math.max(manifest.totals.max_topo_depth || 50, 1);
  const isOriginal = manifest.dataset?.id === "original";

  if (isOriginal) {
    for (const n of macroNodes) {
      const s = ORIGINAL_WATERSHED_SEEDS[n.id];
      const dNorm = n.stratigraphy.topo_depth_median / maxDepth;
      const [ax, ay] = s || [-0.78 + dNorm * 1.62, n.layout.embedding_2d[1] * 0.42];
      pos.set(n.id, { x: ax, y: ay });
      anchors.set(n.id, { x: ax, y: ay });
    }
  } else {
    // Generalized deterministic seeding for arbitrary codebases (e.g. grh-compact with 39 pillars)
    const sorted = [...macroNodes].sort(
      (a, b) =>
        a.stratigraphy.topo_depth_median - b.stratigraphy.topo_depth_median ||
        a.layout.embedding_2d[1] - b.layout.embedding_2d[1] ||
        a.id.localeCompare(b.id)
    );
    const nCount = sorted.length;
    sorted.forEach((n, idx) => {
      if (n.id === "Root") {
        pos.set(n.id, { x: 0.88, y: 0.02 });
        anchors.set(n.id, { x: 0.88, y: 0.02 });
        return;
      }
      if (n.id === "New.Main" || n.id === "Supplements") {
        pos.set(n.id, { x: 0.74, y: 0.02 });
        anchors.set(n.id, { x: 0.74, y: 0.02 });
        return;
      }
      const dNorm = clamp(n.stratigraphy.topo_depth_median / maxDepth, 0, 0.94);
      const ax = -0.82 + dNorm * 1.56;
      // Spread Y cleanly across [-0.39, 0.39] using spectral y + alternating deterministic strata
      const specY = n.layout.embedding_2d[1];
      const lane = ((idx % 7) - 3) / 3.2;
      const ay = clamp(specY * 0.28 + lane * 0.24, -0.40, 0.40);
      pos.set(n.id, { x: ax, y: ay });
      anchors.set(n.id, { x: ax, y: ay });
    });
    void nCount;
  }

  const ids = macroNodes.map((n) => n.id);
  const iters = isOriginal ? 140 : 190;
  const pad = isOriginal ? 0.065 : 0.044;

  for (let iter = 0; iter < iters; iter++) {
    const forces = new Map(ids.map((id) => [id, { fx: 0, fy: 0 }]));

    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i];
        const b = ids[j];
        const pa = pos.get(a);
        const pb = pos.get(b);
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const minSep = (radii.get(a) + radii.get(b)) * 1.22 + pad;
        if (dist < minSep) {
          const push = ((minSep - dist) / minSep) * 0.095;
          const ux = dx / dist;
          const uy = dy / dist;
          forces.get(a).fx -= ux * push;
          forces.get(a).fy -= uy * push;
          forces.get(b).fx += ux * push;
          forces.get(b).fy += uy * push;
        }
      }
    }

    for (const e of macroEdges) {
      const pa = pos.get(e.source);
      const pb = pos.get(e.target);
      if (!pa || !pb) continue;
      const w = Math.log1p(e.raw_import_count) / 11;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const targetDist = radii.get(e.source) + radii.get(e.target) + 0.14;
      const pull = (dist - targetDist) * 0.018 * w;
      const ux = dx / dist;
      const uy = dy / dist;
      forces.get(e.source).fx += ux * pull;
      forces.get(e.source).fy += uy * pull;
      forces.get(e.target).fx -= ux * pull;
      forces.get(e.target).fy -= uy * pull;
    }

    for (const id of ids) {
      const p = pos.get(id);
      const a = anchors.get(id);
      const isApex = id === "Root" || id === "Supplements" || id === "New.Main";
      const anchorK = isApex ? 0.18 : 0.075;
      forces.get(id).fx += (a.x - p.x) * anchorK;
      forces.get(id).fy += (a.y - p.y) * anchorK;
    }

    for (const id of ids) {
      const p = pos.get(id);
      const f = forces.get(id);
      p.x = clamp(p.x + f.fx, -0.89, 0.89);
      p.y = clamp(p.y + f.fy, -0.43, 0.43);
    }
  }

  return pos;
}

function buildSummitLayout(data, radii) {
  const { macroNodes, macroEdges, manifest } = data;
  const pos = new Map();
  const anchors = new Map();
  const maxDepth = Math.max(manifest.totals.max_topo_depth || 50, 1);
  const isOriginal = manifest.dataset?.id === "original";

  const orderMap = new Map(ORIGINAL_SUMMIT_SECTOR_ORDER.map((id, idx) => [id, idx]));
  const nonApex = macroNodes.filter(
    (n) => n.id !== "Root" && n.id !== "Supplements" && n.id !== "New.Main"
  );
  if (!isOriginal) {
    nonApex.sort(
      (a, b) =>
        Math.atan2(a.layout.embedding_2d[1], a.layout.embedding_2d[0]) -
        Math.atan2(b.layout.embedding_2d[1], b.layout.embedding_2d[0])
    );
  }
  const idxMap = new Map(nonApex.map((n, i) => [n.id, i]));

  for (const n of macroNodes) {
    if (n.id === "Root") {
      pos.set(n.id, { x: 0.0, y: 0.0 });
      anchors.set(n.id, { x: 0.0, y: 0.0 });
      continue;
    }
    if (n.id === "Supplements" || n.id === "New.Main") {
      pos.set(n.id, { x: 0.09, y: -0.02 });
      anchors.set(n.id, { x: 0.09, y: -0.02 });
      continue;
    }
    const idx = isOriginal
      ? (orderMap.get(n.id) ?? 0)
      : (idxMap.get(n.id) ?? 0);
    const total = isOriginal ? ORIGINAL_SUMMIT_SECTOR_ORDER.length : Math.max(1, nonApex.length);
    const angle = (idx / total) * Math.PI * 2 - Math.PI * 0.25;
    const dNorm = n.stratigraphy.topo_depth_median / maxDepth;
    const ring = clamp(0.54 - dNorm * 0.36, 0.19, 0.56);
    const ax = Math.cos(angle) * ring * 1.48;
    const ay = Math.sin(angle) * ring * 0.90;
    pos.set(n.id, { x: ax, y: ay });
    anchors.set(n.id, { x: ax, y: ay });
  }

  const ids = macroNodes.map((n) => n.id);
  const iters = isOriginal ? 120 : 170;
  const pad = isOriginal ? 0.06 : 0.042;

  for (let iter = 0; iter < iters; iter++) {
    const forces = new Map(ids.map((id) => [id, { fx: 0, fy: 0 }]));

    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i];
        const b = ids[j];
        const pa = pos.get(a);
        const pb = pos.get(b);
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const minSep = (radii.get(a) + radii.get(b)) * 1.18 + pad;
        if (dist < minSep) {
          const push = ((minSep - dist) / minSep) * 0.09;
          const ux = dx / dist;
          const uy = dy / dist;
          forces.get(a).fx -= ux * push;
          forces.get(a).fy -= uy * push;
          forces.get(b).fx += ux * push;
          forces.get(b).fy += uy * push;
        }
      }
    }

    for (const e of macroEdges) {
      const pa = pos.get(e.source);
      const pb = pos.get(e.target);
      if (!pa || !pb) continue;
      const w = Math.log1p(e.raw_import_count) / 14;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const targetDist = radii.get(e.source) + radii.get(e.target) + 0.14;
      const pull = (dist - targetDist) * 0.012 * w;
      const ux = dx / dist;
      const uy = dy / dist;
      forces.get(e.source).fx += ux * pull;
      forces.get(e.source).fy += uy * pull;
      forces.get(e.target).fx -= ux * pull;
      forces.get(e.target).fy -= uy * pull;
    }

    for (const id of ids) {
      const p = pos.get(id);
      const a = anchors.get(id);
      const anchorK = id === "Root" ? 0.35 : id === "Supplements" || id === "New.Main" ? 0.22 : 0.075;
      forces.get(id).fx += (a.x - p.x) * anchorK;
      forces.get(id).fy += (a.y - p.y) * anchorK;
    }

    for (const id of ids) {
      const p = pos.get(id);
      const f = forces.get(id);
      p.x = clamp(p.x + f.fx, -0.87, 0.87);
      p.y = clamp(p.y + f.fy, -0.42, 0.42);
    }
  }

  return pos;
}

function buildMesoPositions(mesoNodes, macroPos, radii) {
  const byMacro = new Map();
  for (const m of mesoNodes) {
    if (!byMacro.has(m.macro_id)) byMacro.set(m.macro_id, []);
    byMacro.get(m.macro_id).push(m);
  }

  const mesoPos = new Map();
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (const [macroId, list] of byMacro.entries()) {
    const center = macroPos.get(macroId) || { x: 0, y: 0 };
    const R = (radii.get(macroId) || 0.05) * 0.78;
    const sorted = [...list].sort((a, b) => b.mass.file_count - a.mass.file_count || a.id.localeCompare(b.id));
    const n = sorted.length;

    for (let idx = 0; idx < n; idx++) {
      const m = sorted[idx];
      if (n === 1) {
        mesoPos.set(m.id, { x: center.x, y: center.y });
        continue;
      }
      const frac = Math.sqrt((idx + 0.65) / (n + 0.5));
      const theta = idx * goldenAngle + hash01(m.id) * 0.35;
      const ox = Math.cos(theta) * R * frac + m.layout.embedding_2d[0] * R * 0.14;
      const oy = Math.sin(theta) * R * frac * 0.86 + m.layout.embedding_2d[1] * R * 0.14;
      mesoPos.set(m.id, {
        x: center.x + ox,
        y: center.y + oy
      });
    }
  }
  return mesoPos;
}

function buildSpineStations(data, macroPos, mesoPos) {
  const { landmarks, manifest } = data;
  const maxDepth = manifest.totals.max_topo_depth || 202;
  const stations = [];
  const rootCenter = macroPos.get("Root") || { x: 0.88, y: 0.04 };
  stations.push({
    rank: 0,
    module: "Main",
    shortName: "Main (RH · GRH)",
    macro_id: "Root",
    meso_id: "Root",
    dominated_rh_modules: landmarks.proof_cones.counts.main,
    topo_depth: maxDepth,
    x: rootCenter.x,
    y: rootCenter.y
  });

  const topDoms = (landmarks.chokepoints_rh_dominators || []).slice(0, 10);
  const seenPos = new Map();

  for (const ch of topDoms) {
    const base = mesoPos.get(ch.meso_id) || macroPos.get(ch.macro_id) || { x: 0, y: 0 };
    const count = seenPos.get(ch.meso_id) || 0;
    seenPos.set(ch.meso_id, count + 1);
    const angle = count * 2.1 + hash01(ch.module) * Math.PI;
    const rad = count === 0 ? 0.008 : 0.020 + count * 0.008;
    const parts = ch.module.split(".");
    stations.push({
      ...ch,
      shortName: parts[parts.length - 1],
      x: base.x + Math.cos(angle) * rad,
      y: base.y + Math.sin(angle) * rad * 0.85
    });
  }

  return stations;
}

export function buildAllProjections(data) {
  const radii = computeMacroRadii(data.macroNodes);

  const watershedMacroPos = buildWatershedLayout(data, radii);
  const watershedMesoPos = buildMesoPositions(data.mesoNodes, watershedMacroPos, radii);
  const watershedSpine = buildSpineStations(data, watershedMacroPos, watershedMesoPos);

  const summitMacroPos = buildSummitLayout(data, radii);
  const summitMesoPos = buildMesoPositions(data.mesoNodes, summitMacroPos, radii);
  const summitSpine = buildSpineStations(data, summitMacroPos, summitMesoPos);

  return {
    radii,
    projections: {
      watershed: {
        macroPos: watershedMacroPos,
        mesoPos: watershedMesoPos,
        spineStations: watershedSpine
      },
      summit: {
        macroPos: summitMacroPos,
        mesoPos: summitMesoPos,
        spineStations: summitSpine
      }
    }
  };
}
