// Deterministic spherical layout engine for Macro continents, Meso settlements, and RH Spine stations on S^2.

import { dominantTrait, shortTitle } from "../shared/layout.js";
import { clamp, latLonToVec3, vec3ToLatLon } from "./camera.js";

export { dominantTrait, shortTitle };

export const TRAIT_INDEX = {
  constructive_term_ratio: 0,
  algebraic_rewrite: 1,
  deductive_cadence: 2,
  analytic_bounds: 3,
  case_branching: 4,
  structural_recursive: 4,
  indirect_classical: 5,
  metaprogramming_accent: 6
};

const ORIGINAL_SECTOR_ORDER = [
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

function hash01(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function normalizeVec3(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

export function tangentFrame(u) {
  if (Math.abs(u.y) > 0.994) {
    return {
      east: { x: 1, y: 0, z: 0 },
      north: { x: 0, y: 0, z: u.y > 0 ? -1 : 1 }
    };
  }
  // cross((0,1,0), u) = (u.z, 0, -u.x)
  const east = normalizeVec3(u.z, 0, -u.x);
  // cross(u, east)
  const north = normalizeVec3(
    u.y * east.z - u.z * east.y,
    u.z * east.x - u.x * east.z,
    u.x * east.y - u.y * east.x
  );
  return { east, north };
}

export function expMapSphere(u, tangentVec) {
  const ang = Math.hypot(tangentVec.x, tangentVec.y, tangentVec.z);
  if (ang < 1e-6) return { x: u.x, y: u.y, z: u.z };
  const c = Math.cos(ang);
  const s = Math.sin(ang) / ang;
  return normalizeVec3(
    u.x * c + tangentVec.x * s,
    u.y * c + tangentVec.y * s,
    u.z * c + tangentVec.z * s
  );
}

function computeSphericalRadii(macroNodes) {
  const n = macroNodes.length;
  const maxFiles = Math.max(...macroNodes.map((m) => m.mass.file_count), 1);
  const countScale = clamp(Math.sqrt(16 / Math.max(n, 8)), 0.56, 1.0);
  const out = new Map();

  for (const m of macroNodes) {
    const f = m.mass.file_count;
    const rel = f / maxFiles;
    const rawR =
      maxFiles > 1000
        ? 0.115 + 0.017 * Math.log1p(f) + 0.00038 * Math.sqrt(f)
        : (0.11 + 0.025 * Math.log1p(f) + 0.095 * Math.sqrt(rel)) * countScale;
    out.set(m.id, clamp(rawR, 0.105, 0.34));
  }
  return out;
}

function buildRiemannSphereLayout(data, radii) {
  const { macroNodes, macroEdges, manifest } = data;
  const maxDepth = Math.max(manifest.totals.max_topo_depth || 50, 1);
  const isOriginal = manifest.dataset?.id === "original";

  const orderMap = new Map(ORIGINAL_SECTOR_ORDER.map((id, idx) => [id, idx]));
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
  const totalNonApex = isOriginal ? ORIGINAL_SECTOR_ORDER.length : Math.max(1, nonApex.length);

  const vecs = new Map();
  const anchors = new Map();

  for (const n of macroNodes) {
    if (n.id === "Root") {
      const v = { x: 0, y: 1, z: 0 };
      vecs.set(n.id, { ...v });
      anchors.set(n.id, { lat: Math.PI * 0.5, lon: 0, vec: v, pinned: true });
      continue;
    }
    if (n.id === "Supplements" || n.id === "New.Main") {
      const lat = 1.24;
      const lon = 0.42;
      const v = latLonToVec3(lat, lon);
      vecs.set(n.id, { ...v });
      anchors.set(n.id, { lat, lon, vec: v, isArctic: true });
      continue;
    }

    const idx = isOriginal ? (orderMap.get(n.id) ?? 0) : (idxMap.get(n.id) ?? 0);
    const lon = ((idx / totalNonApex) * Math.PI * 2 - Math.PI * 0.25);
    const dNorm = clamp(n.stratigraphy.topo_depth_median / maxDepth, 0, 1);
    const lat = clamp(-1.14 + dNorm * 2.20, -1.24, 1.10);
    const v = latLonToVec3(lat, lon);
    vecs.set(n.id, { ...v });
    anchors.set(n.id, { lat, lon, vec: v });
  }

  const ids = macroNodes.map((n) => n.id);
  const iters = isOriginal ? 130 : 170;
  const pad = isOriginal ? 0.085 : 0.055;

  for (let iter = 0; iter < iters; iter++) {
    const tangentPush = new Map(ids.map((id) => [id, { x: 0, y: 0, z: 0 }]));

    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i];
        const b = ids[j];
        const va = vecs.get(a);
        const vb = vecs.get(b);
        const dot = clamp(va.x * vb.x + va.y * vb.y + va.z * vb.z, -0.99999, 0.99999);
        const angDist = Math.acos(dot);
        const minSep = (radii.get(a) + radii.get(b)) * 1.18 + pad;
        if (angDist < minSep) {
          const push = ((minSep - angDist) / minSep) * 0.095;
          let tx = vb.x - dot * va.x;
          let ty = vb.y - dot * va.y;
          let tz = vb.z - dot * va.z;
          const tLen = Math.hypot(tx, ty, tz);
          if (tLen < 1e-5) {
            tx = 1;
            ty = 0;
            tz = 0;
          } else {
            tx /= tLen;
            ty /= tLen;
            tz /= tLen;
          }
          const fa = tangentPush.get(a);
          const fb = tangentPush.get(b);
          fa.x -= tx * push;
          fa.y -= ty * push;
          fa.z -= tz * push;
          fb.x += tx * push;
          fb.y += ty * push;
          fb.z += tz * push;
        }
      }
    }

    for (const e of macroEdges) {
      const va = vecs.get(e.source);
      const vb = vecs.get(e.target);
      if (!va || !vb) continue;
      const w = Math.log1p(e.raw_import_count) / 14;
      const dot = clamp(va.x * vb.x + va.y * vb.y + va.z * vb.z, -0.99999, 0.99999);
      const angDist = Math.acos(dot);
      const targetAng = radii.get(e.source) + radii.get(e.target) + 0.18;
      const pull = (angDist - targetAng) * 0.014 * w;
      let tx = vb.x - dot * va.x;
      let ty = vb.y - dot * va.y;
      let tz = vb.z - dot * va.z;
      const tLen = Math.hypot(tx, ty, tz);
      if (tLen > 1e-5) {
        tx /= tLen;
        ty /= tLen;
        tz /= tLen;
        const fa = tangentPush.get(e.source);
        const fb = tangentPush.get(e.target);
        fa.x += tx * pull;
        fa.y += ty * pull;
        fa.z += tz * pull;
        fb.x -= tx * pull;
        fb.y -= ty * pull;
        fb.z -= tz * pull;
      }
    }

    for (const id of ids) {
      const anch = anchors.get(id);
      if (anch.pinned) continue;
      const v = vecs.get(id);
      const push = tangentPush.get(id);
      const next = normalizeVec3(v.x + push.x, v.y + push.y, v.z + push.z);
      const ll = vec3ToLatLon(next.x, next.y, next.z);
      // Preserve topological latitude strongly while letting longitude relax around the parallel
      const latK = anch.isArctic ? 0.34 : 0.22;
      const lonK = anch.isArctic ? 0.08 : 0.05;
      let dLon = (anch.lon - ll.lon) % (Math.PI * 2);
      if (dLon > Math.PI) dLon -= Math.PI * 2;
      if (dLon < -Math.PI) dLon += Math.PI * 2;
      const newLat = clamp(ll.lat + (anch.lat - ll.lat) * latK, -1.28, 1.32);
      const newLon = ll.lon + dLon * lonK;
      vecs.set(id, latLonToVec3(newLat, newLon));
    }
  }

  return decorateMacroVecs(vecs);
}

function buildAtlasSphereLayout(data, radii) {
  const { macroNodes, macroEdges, manifest } = data;
  const maxDepth = Math.max(manifest.totals.max_topo_depth || 50, 1);
  const isOriginal = manifest.dataset?.id === "original";

  const sorted = [...macroNodes].sort(
    (a, b) =>
      a.stratigraphy.topo_depth_median - b.stratigraphy.topo_depth_median ||
      a.layout.embedding_2d[1] - b.layout.embedding_2d[1] ||
      a.id.localeCompare(b.id)
  );

  const vecs = new Map();
  const anchors = new Map();

  sorted.forEach((n, idx) => {
    let lat;
    let lon;
    if (n.id === "Root") {
      lat = 0.04;
      lon = 2.38;
    } else if (n.id === "Supplements" || n.id === "New.Main") {
      lat = 0.04;
      lon = 1.98;
    } else {
      const dNorm = clamp(n.stratigraphy.topo_depth_median / maxDepth, 0, 0.94);
      lon = -2.35 + dNorm * 4.22;
      const specY = n.layout.embedding_2d[1];
      const lane = ((idx % 7) - 3) / 3.2;
      lat = clamp(specY * 0.62 + lane * 0.44, -0.96, 0.96);
    }
    const v = latLonToVec3(lat, lon);
    vecs.set(n.id, v);
    anchors.set(n.id, {
      lat,
      lon,
      vec: v,
      isApex: n.id === "Root" || n.id === "Supplements" || n.id === "New.Main"
    });
  });

  const ids = macroNodes.map((n) => n.id);
  const iters = isOriginal ? 135 : 175;
  const pad = isOriginal ? 0.085 : 0.055;

  for (let iter = 0; iter < iters; iter++) {
    const tangentPush = new Map(ids.map((id) => [id, { x: 0, y: 0, z: 0 }]));

    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i];
        const b = ids[j];
        const va = vecs.get(a);
        const vb = vecs.get(b);
        const dot = clamp(va.x * vb.x + va.y * vb.y + va.z * vb.z, -0.99999, 0.99999);
        const angDist = Math.acos(dot);
        const minSep = (radii.get(a) + radii.get(b)) * 1.18 + pad;
        if (angDist < minSep) {
          const push = ((minSep - angDist) / minSep) * 0.09;
          let tx = vb.x - dot * va.x;
          let ty = vb.y - dot * va.y;
          let tz = vb.z - dot * va.z;
          const tLen = Math.hypot(tx, ty, tz) || 1;
          tx /= tLen;
          ty /= tLen;
          tz /= tLen;
          const fa = tangentPush.get(a);
          const fb = tangentPush.get(b);
          fa.x -= tx * push;
          fa.y -= ty * push;
          fa.z -= tz * push;
          fb.x += tx * push;
          fb.y += ty * push;
          fb.z += tz * push;
        }
      }
    }

    for (const e of macroEdges) {
      const va = vecs.get(e.source);
      const vb = vecs.get(e.target);
      if (!va || !vb) continue;
      const w = Math.log1p(e.raw_import_count) / 13;
      const dot = clamp(va.x * vb.x + va.y * vb.y + va.z * vb.z, -0.99999, 0.99999);
      const angDist = Math.acos(dot);
      const targetAng = radii.get(e.source) + radii.get(e.target) + 0.18;
      const pull = (angDist - targetAng) * 0.016 * w;
      let tx = vb.x - dot * va.x;
      let ty = vb.y - dot * va.y;
      let tz = vb.z - dot * va.z;
      const tLen = Math.hypot(tx, ty, tz);
      if (tLen > 1e-5) {
        tx /= tLen;
        ty /= tLen;
        tz /= tLen;
        const fa = tangentPush.get(e.source);
        const fb = tangentPush.get(e.target);
        fa.x += tx * pull;
        fa.y += ty * pull;
        fa.z += tz * pull;
        fb.x -= tx * pull;
        fb.y -= ty * pull;
        fb.z -= tz * pull;
      }
    }

    for (const id of ids) {
      const anch = anchors.get(id);
      const v = vecs.get(id);
      const push = tangentPush.get(id);
      const k = anch.isApex ? 0.24 : 0.10;
      const next = normalizeVec3(
        v.x + push.x + (anch.vec.x - v.x) * k,
        v.y + push.y + (anch.vec.y - v.y) * k,
        v.z + push.z + (anch.vec.z - v.z) * k
      );
      const ll = vec3ToLatLon(next.x, next.y, next.z);
      const clampedLat = clamp(ll.lat, -1.06, 1.06);
      const clampedLon = clamp(ll.lon, -2.62, 2.62);
      vecs.set(id, latLonToVec3(clampedLat, clampedLon));
    }
  }

  return decorateMacroVecs(vecs);
}

function decorateMacroVecs(vecs) {
  const out = new Map();
  for (const [id, v] of vecs.entries()) {
    const ll = vec3ToLatLon(v.x, v.y, v.z);
    const { east, north } = tangentFrame(v);
    out.set(id, {
      x: v.x,
      y: v.y,
      z: v.z,
      lat: ll.lat,
      lon: ll.lon,
      east,
      north
    });
  }
  return out;
}

function buildMesoSphericalPositions(mesoNodes, macroVecs, radii) {
  const byMacro = new Map();
  for (const m of mesoNodes) {
    if (!byMacro.has(m.macro_id)) byMacro.set(m.macro_id, []);
    byMacro.get(m.macro_id).push(m);
  }

  const mesoVecs = new Map();
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (const [macroId, list] of byMacro.entries()) {
    const center = macroVecs.get(macroId);
    if (!center) continue;
    const R = (radii.get(macroId) || 0.12) * 0.78;
    const sorted = [...list].sort(
      (a, b) => b.mass.file_count - a.mass.file_count || a.id.localeCompare(b.id)
    );
    const n = sorted.length;

    for (let idx = 0; idx < n; idx++) {
      const m = sorted[idx];
      if (n === 1) {
        mesoVecs.set(m.id, {
          x: center.x,
          y: center.y,
          z: center.z,
          lat: center.lat,
          lon: center.lon
        });
        continue;
      }
      const frac = Math.sqrt((idx + 0.65) / (n + 0.5));
      const theta = idx * goldenAngle + hash01(m.id) * 0.35;
      const ox = Math.cos(theta) * R * frac + m.layout.embedding_2d[0] * R * 0.13;
      const oy = Math.sin(theta) * R * frac + m.layout.embedding_2d[1] * R * 0.13;
      const p = expMapSphere(center, {
        x: center.east.x * ox + center.north.x * oy,
        y: center.east.y * ox + center.north.y * oy,
        z: center.east.z * ox + center.north.z * oy
      });
      const ll = vec3ToLatLon(p.x, p.y, p.z);
      mesoVecs.set(m.id, { x: p.x, y: p.y, z: p.z, lat: ll.lat, lon: ll.lon });
    }
  }
  return mesoVecs;
}

function buildSpineSphericalStations(data, macroVecs, mesoVecs) {
  const { landmarks, manifest } = data;
  const maxDepth = manifest.totals.max_topo_depth || 202;
  const stations = [];
  const rootCenter = macroVecs.get("Root") || { x: 0, y: 1, z: 0, lat: Math.PI * 0.5, lon: 0 };

  stations.push({
    rank: 0,
    module: "Main",
    shortName: "Main (RH · GRH)",
    macro_id: "Root",
    meso_id: "Root",
    dominated_rh_modules: landmarks.proof_cones.counts.main,
    topo_depth: maxDepth,
    x: rootCenter.x,
    y: rootCenter.y,
    z: rootCenter.z,
    lat: rootCenter.lat,
    lon: rootCenter.lon
  });

  const topDoms = (landmarks.chokepoints_rh_dominators || []).slice(0, 10);
  const seenPos = new Map();

  for (const ch of topDoms) {
    const base = mesoVecs.get(ch.meso_id) || macroVecs.get(ch.macro_id) || rootCenter;
    const count = seenPos.get(ch.meso_id) || 0;
    seenPos.set(ch.meso_id, count + 1);
    const angle = count * 2.1 + hash01(ch.module) * Math.PI;
    const rad = count === 0 ? 0.014 : 0.032 + count * 0.015;
    const { east, north } = tangentFrame(base);
    const ox = Math.cos(angle) * rad;
    const oy = Math.sin(angle) * rad;
    const p = expMapSphere(base, {
      x: east.x * ox + north.x * oy,
      y: east.y * ox + north.y * oy,
      z: east.z * ox + north.z * oy
    });
    const ll = vec3ToLatLon(p.x, p.y, p.z);
    const parts = ch.module.split(".");
    stations.push({
      ...ch,
      shortName: parts[parts.length - 1],
      x: p.x,
      y: p.y,
      z: p.z,
      lat: ll.lat,
      lon: ll.lon
    });
  }

  return stations;
}

export function buildSphericalProjections(data) {
  const radii = computeSphericalRadii(data.macroNodes);

  const riemannMacro = buildRiemannSphereLayout(data, radii);
  const riemannMeso = buildMesoSphericalPositions(data.mesoNodes, riemannMacro, radii);
  const riemannSpine = buildSpineSphericalStations(data, riemannMacro, riemannMeso);

  const atlasMacro = buildAtlasSphereLayout(data, radii);
  const atlasMeso = buildMesoSphericalPositions(data.mesoNodes, atlasMacro, radii);
  const atlasSpine = buildSpineSphericalStations(data, atlasMacro, atlasMeso);

  return {
    radii,
    projections: {
      riemann: {
        macroVecs: riemannMacro,
        mesoVecs: riemannMeso,
        spineStations: riemannSpine
      },
      atlas: {
        macroVecs: atlasMacro,
        mesoVecs: atlasMeso,
        spineStations: atlasSpine
      }
    }
  };
}
