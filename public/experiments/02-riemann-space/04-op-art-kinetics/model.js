// Plate 04 data model: reduces a proof dataset to the attributes the plate draws.
//
//   macro  → one tile / one fullscreen block; ordered by topological depth (foundations first)
//            weight  = log2(1 + files)          → tile area
//            motif   = dominant reasoning trait  → grating family
//            imports = macros it imports from    → band below the block
//            feeds   = macros that import it     → band above the block
//   meso   → one cell inside its macro; same depth ordering
//            density = log-normalized file count → stripe frequency
//            ink     = theorem/lemma ratio       → stripe thickness
//            portIn  = imports from other macros → bar on the cell's bottom edge (√ of share of max)
//            portOut = imported by other macros  → bar on the cell's top edge
//            flags   = SURPRISE (|z| outlier)    → inverted polarity
//                      CHOKEPOINT (RH dominator) → solid frame
//
// Edge direction in the dataset: `target` imports `source`.

import { loadProofDataset, REASONING_LABELS } from "../shared/data.js";
import { dominantTrait, shortTitle } from "../shared/layout.js";

// Index in this list is the motif id the shader switches on.
export const MOTIFS = [
  "constructive_term_ratio", // horizontal bars
  "algebraic_rewrite",       // checkerboard
  "analytic_bounds",         // concentric squares
  "case_branching",          // chevrons
  "deductive_cadence",       // vertical bars
  "indirect_classical",      // concentric rings
  "structural_recursive",    // diagonal bars
  "metaprogramming_accent"   // crosshatch
];

export const FLAG_SURPRISE = 1;
export const FLAG_CHOKEPOINT = 2;

const SURPRISE_Z = 2.5;
const CHOKEPOINT_COUNT = 10;

const depthOf = (n) => n.stratigraphy?.topo_depth_median ?? 0;
const filesOf = (n) => n.mass?.file_count ?? 0;
const byDepthThenMass = (a, b) => depthOf(a) - depthOf(b) || filesOf(b) - filesOf(a);

function maxAbsZ(node) {
  return Math.max(0, ...Object.values(node.reasoning_profile || {}).map((v) => Math.abs(v.z_score ?? 0)));
}

function groupBy(items, key) {
  const out = new Map();
  for (const it of items) {
    const k = key(it);
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(it);
  }
  return out;
}

// Cross-macro import volume per meso: { in, out } raw import counts.
function mesoCrossTraffic(mesoNodes, mesoEdges) {
  const macroOf = new Map(mesoNodes.map((m) => [m.id, m.macro_id]));
  const traffic = new Map(mesoNodes.map((m) => [m.id, { in: 0, out: 0 }]));
  for (const e of mesoEdges) {
    const src = macroOf.get(e.source);
    const dst = macroOf.get(e.target);
    if (!src || !dst || src === dst) continue;
    traffic.get(e.target).in += e.raw_import_count;
    traffic.get(e.source).out += e.raw_import_count;
  }
  return traffic;
}

function buildModel({ datasetId, manifest, macroNodes, macroEdges, mesoNodes, mesoEdges, landmarks }) {
  const chokepoints = new Set(
    (landmarks.chokepoints_rh_dominators || []).slice(0, CHOKEPOINT_COUNT).map((d) => d.meso_id)
  );
  const traffic = mesoCrossTraffic(mesoNodes, mesoEdges);
  const maxTraffic = Math.max(1, ...[...traffic.values()].flatMap((t) => [t.in, t.out]));
  const portScale = (v) => Math.sqrt(v / maxTraffic);
  const mesosByMacro = groupBy(mesoNodes, (m) => m.macro_id);

  const sorted = [...macroNodes].sort(byDepthThenMass);
  const indexOf = new Map(sorted.map((m, i) => [m.id, i]));

  let firstMeso = 0;
  const macros = sorted.map((m) => {
    const mesos = (mesosByMacro.get(m.id) || []).sort(byDepthThenMass).map((ms) => {
      let flags = 0;
      if (maxAbsZ(ms) >= SURPRISE_Z) flags |= FLAG_SURPRISE;
      if (chokepoints.has(ms.id)) flags |= FLAG_CHOKEPOINT;
      const t = traffic.get(ms.id);
      return {
        id: ms.id,
        label: ms.label || ms.id.split(".").pop(),
        density: ms.normalized?.file_count?.log ?? 0,
        ink: 0.25 + 0.5 * (ms.ontology?.theorem_lemma_ratio ?? 0.5),
        portIn: portScale(t.in),
        portOut: portScale(t.out),
        flags
      };
    });
    const motif = Math.max(0, MOTIFS.indexOf(dominantTrait(m).dim));
    const macro = {
      id: m.id,
      title: shortTitle(m.id),
      trait: REASONING_LABELS[MOTIFS[motif]],
      weight: Math.log2(1 + filesOf(m)) + 1,
      motif,
      density: m.normalized?.file_count?.log ?? 0,
      ink: 0.25 + 0.5 * (m.ontology?.theorem_lemma_ratio ?? 0.5),
      imports: [],
      feeds: [],
      firstMeso,
      mesos
    };
    firstMeso += mesos.length;
    return macro;
  });

  for (const e of macroEdges) {
    const src = indexOf.get(e.source);
    const dst = indexOf.get(e.target);
    if (src === undefined || dst === undefined || src === dst) continue;
    macros[dst].imports.push({ macro: src, count: e.raw_import_count });
    macros[src].feeds.push({ macro: dst, count: e.raw_import_count });
  }
  for (const m of macros) {
    m.imports.sort((a, b) => a.macro - b.macro);
    m.feeds.sort((a, b) => a.macro - b.macro);
  }

  return {
    id: datasetId,
    label: manifest.dataset?.short_label || datasetId,
    macros,
    mesoCount: firstMeso
  };
}

const modelCache = new Map();

export function loadModel(datasetId, basePath) {
  const key = `${basePath}::${datasetId}`;
  if (!modelCache.has(key)) {
    modelCache.set(key, loadProofDataset(datasetId, basePath).then(buildModel));
  }
  return modelCache.get(key);
}
