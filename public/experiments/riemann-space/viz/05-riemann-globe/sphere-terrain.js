// Icosphere heightfield, smooth surface gradients, 3D Marching-Triangles contours, and spherical graticule.

import { clamp } from "./camera.js";
import { TRAIT_INDEX, dominantTrait, tangentFrame } from "./sphere-layout.js";

export const SPHERE_CONTOUR_LEVELS = [
  { t: 0.14, kind: "shore", kindCode: 2 },
  { t: 0.21, kind: "minor", kindCode: 0 },
  { t: 0.29, kind: "minor", kindCode: 0 },
  { t: 0.38, kind: "index", kindCode: 1 },
  { t: 0.48, kind: "minor", kindCode: 0 },
  { t: 0.59, kind: "minor", kindCode: 0 },
  { t: 0.71, kind: "index", kindCode: 1 },
  { t: 0.85, kind: "minor", kindCode: 0 },
  { t: 1.00, kind: "minor", kindCode: 0 },
  { t: 1.16, kind: "index", kindCode: 1 },
  { t: 1.34, kind: "minor", kindCode: 0 }
];

let cachedIcosphere = null;

export function buildIcosphere(subdivisions = 5) {
  if (cachedIcosphere && cachedIcosphere.subdivisions === subdivisions) {
    return cachedIcosphere;
  }

  const phi = (1 + Math.sqrt(5)) / 2;
  const rawVerts = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]
  ];

  const verts = [];
  for (const v of rawVerts) {
    const len = Math.hypot(v[0], v[1], v[2]);
    verts.push(v[0] / len, v[1] / len, v[2] / len);
  }

  let faces = [
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
    1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
    4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1
  ];

  for (let s = 0; s < subdivisions; s++) {
    const midCache = new Map();
    const nextFaces = [];

    const midpoint = (a, b) => {
      const lo = a < b ? a : b;
      const hi = a < b ? b : a;
      const key = lo * 100000 + hi;
      if (midCache.has(key)) return midCache.get(key);
      const ax = verts[a * 3], ay = verts[a * 3 + 1], az = verts[a * 3 + 2];
      const bx = verts[b * 3], by = verts[b * 3 + 1], bz = verts[b * 3 + 2];
      const mx = ax + bx, my = ay + by, mz = az + bz;
      const inv = 1 / (Math.hypot(mx, my, mz) || 1);
      const idx = verts.length / 3;
      verts.push(mx * inv, my * inv, mz * inv);
      midCache.set(key, idx);
      return idx;
    };

    for (let f = 0; f < faces.length; f += 3) {
      const a = faces[f];
      const b = faces[f + 1];
      const c = faces[f + 2];
      const ab = midpoint(a, b);
      const bc = midpoint(b, c);
      const ca = midpoint(c, a);
      nextFaces.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    faces = nextFaces;
  }

  cachedIcosphere = {
    subdivisions,
    vertexCount: verts.length / 3,
    positions: new Float32Array(verts),
    indices: new Uint16Array(faces)
  };
  return cachedIcosphere;
}

function buildGraticuleData() {
  const verts = [];
  const kinds = [];

  const pushArc = (lat0, lon0, lat1, lon1, kind) => {
    const c0 = Math.cos(lat0), c1 = Math.cos(lat1);
    verts.push(
      c0 * Math.sin(lon0), Math.sin(lat0), c0 * Math.cos(lon0),
      c1 * Math.sin(lon1), Math.sin(lat1), c1 * Math.cos(lon1)
    );
    kinds.push(kind, kind);
  };

  // Parallels every 15 degrees
  const lonSteps = 96;
  for (let deg = -75; deg <= 75; deg += 15) {
    const lat = (deg * Math.PI) / 180;
    const kind = deg === 0 ? 1.0 : Math.abs(deg) === 60 ? 0.5 : 0.0;
    for (let i = 0; i < lonSteps; i++) {
      const lon0 = (i / lonSteps) * Math.PI * 2;
      const lon1 = ((i + 1) / lonSteps) * Math.PI * 2;
      pushArc(lat, lon0, lat, lon1, kind);
    }
  }

  // Meridians every 30 degrees
  const latSteps = 56;
  const latMin = (-82 * Math.PI) / 180;
  const latMax = (82 * Math.PI) / 180;
  for (let deg = -180; deg < 180; deg += 30) {
    const lon = (deg * Math.PI) / 180;
    const kind = deg === 0 || deg === -180 ? 0.5 : 0.0;
    for (let i = 0; i < latSteps; i++) {
      const l0 = latMin + (i / latSteps) * (latMax - latMin);
      const l1 = latMin + ((i + 1) / latSteps) * (latMax - latMin);
      pushArc(l0, lon, l1, lon, kind);
    }
  }

  return {
    positions: new Float32Array(verts),
    kinds: new Float32Array(kinds),
    vertexCount: kinds.length
  };
}

let cachedGraticule = null;
export function getGraticuleData() {
  if (!cachedGraticule) cachedGraticule = buildGraticuleData();
  return cachedGraticule;
}

export function createSphereTerrain(data, proj, radii) {
  const { macroNodes, mesoNodes, manifest } = data;
  const maxDepth = Math.max(1, manifest.totals.max_topo_depth || 202);

  const kernels = macroNodes.map((n, idx) => {
    const c = proj.macroVecs.get(n.id);
    const r = radii.get(n.id);
    const rp = n.reasoning_profile;
    const phase1 = rp.algebraic_rewrite.norm_linear * Math.PI * 2;
    const phase2 = rp.case_branching.norm_linear * Math.PI * 2;
    const lobeAmp = 0.08 + 0.10 * rp.structural_recursive.norm_linear;
    const dNorm = Math.min(1, n.stratigraphy.topo_depth_median / maxDepth);
    const elevScale =
      n.id === "Root"
        ? 1.28
        : n.id === "Supplements" || n.id === "New.Main"
          ? 1.18
          : 0.42 + 0.78 * Math.pow(dNorm, 0.72);

    const frame = tangentFrame(c);
    const sig = r * 0.74;
    const cutoff = Math.min(Math.PI, r * 2.45);
    const { dim } = dominantTrait(n);

    return {
      idx,
      id: n.id,
      cx: c.x,
      cy: c.y,
      cz: c.z,
      east: frame.east,
      north: frame.north,
      r,
      inv2Sig2: 1 / (2 * sig * sig),
      cosCutoff: Math.cos(cutoff),
      phase1,
      phase2,
      lobeAmp,
      elevScale,
      traitIdx: TRAIT_INDEX[dim] ?? 2
    };
  });

  const topMeso = [...mesoNodes]
    .sort((a, b) => b.mass.file_count - a.mass.file_count)
    .slice(0, 90)
    .map((m) => {
      const p = proj.mesoVecs.get(m.id);
      const r = 0.024 + 0.009 * Math.log1p(m.mass.file_count);
      const cutoff = Math.min(Math.PI, r * 2.8);
      return {
        cx: p.x,
        cy: p.y,
        cz: p.z,
        inv2Sig2: 1 / (2 * r * r),
        cosCutoff: Math.cos(cutoff),
        amp: 0.11 + 0.09 * m.normalized.file_count.log
      };
    });

  function evalField(ux, uy, uz) {
    let val = 0;
    let bestMacroIdx = 0;
    let bestTraitIdx = 2;
    let bestLocalU = 0;
    let bestLocalV = 0;
    let bestScore = -1;

    for (let k = 0; k < kernels.length; k++) {
      const ker = kernels[k];
      const dot = ux * ker.cx + uy * ker.cy + uz * ker.cz;
      if (dot < ker.cosCutoff) continue;

      const ang = Math.acos(clamp(dot, -1, 1));
      const du = ux * ker.east.x + uy * ker.east.y + uz * ker.east.z;
      const dv = ux * ker.north.x + uy * ker.north.y + uz * ker.north.z;
      const theta = Math.atan2(dv, du);
      const mod =
        1 +
        ker.lobeAmp * Math.cos(3 * theta + ker.phase1) +
        0.06 * Math.sin(5 * theta - ker.phase2);
      const effAng2 = (ang * ang) / (mod * mod);
      const contrib = ker.elevScale * Math.exp(-effAng2 * ker.inv2Sig2);
      val += contrib;

      const footprintScore = contrib / ker.elevScale;
      if (footprintScore > bestScore) {
        bestScore = footprintScore;
        bestMacroIdx = ker.idx;
        bestTraitIdx = ker.traitIdx;
        bestLocalU = du / ker.r;
        bestLocalV = dv / ker.r;
      }
    }

    let mesoSum = 0;
    for (let m = 0; m < topMeso.length; m++) {
      const mk = topMeso[m];
      const dot = ux * mk.cx + uy * mk.cy + uz * mk.cz;
      if (dot < mk.cosCutoff) continue;
      const ang = Math.acos(clamp(dot, -1, 1));
      mesoSum += mk.amp * Math.exp(-(ang * ang) * mk.inv2Sig2);
    }

    return {
      h: val + 0.18 * Math.tanh(mesoSum / 0.28),
      macroIdx: bestMacroIdx,
      traitIdx: bestTraitIdx,
      localU: bestLocalU,
      localV: bestLocalV
    };
  }

  function evalHeight(ux, uy, uz) {
    let val = 0;
    for (let k = 0; k < kernels.length; k++) {
      const ker = kernels[k];
      const dot = ux * ker.cx + uy * ker.cy + uz * ker.cz;
      if (dot < ker.cosCutoff) continue;
      const ang = Math.acos(clamp(dot, -1, 1));
      const du = ux * ker.east.x + uy * ker.east.y + uz * ker.east.z;
      const dv = ux * ker.north.x + uy * ker.north.y + uz * ker.north.z;
      const theta = Math.atan2(dv, du);
      const mod =
        1 +
        ker.lobeAmp * Math.cos(3 * theta + ker.phase1) +
        0.06 * Math.sin(5 * theta - ker.phase2);
      const effAng2 = (ang * ang) / (mod * mod);
      val += ker.elevScale * Math.exp(-effAng2 * ker.inv2Sig2);
    }

    let mesoSum = 0;
    for (let m = 0; m < topMeso.length; m++) {
      const mk = topMeso[m];
      const dot = ux * mk.cx + uy * mk.cy + uz * mk.cz;
      if (dot < mk.cosCutoff) continue;
      const ang = Math.acos(clamp(dot, -1, 1));
      mesoSum += mk.amp * Math.exp(-(ang * ang) * mk.inv2Sig2);
    }

    return val + 0.18 * Math.tanh(mesoSum / 0.28);
  }

  function buildGeometry(subdivisions = 5) {
    const ico = buildIcosphere(subdivisions);
    const nV = ico.vertexCount;
    const pos = ico.positions;
    const idx = ico.indices;

    const heights = new Float32Array(nV);
    const macroIndices = new Float32Array(nV);
    const traitIndices = new Float32Array(nV);
    const localUVs = new Float32Array(nV * 2);

    for (let i = 0; i < nV; i++) {
      const ux = pos[i * 3];
      const uy = pos[i * 3 + 1];
      const uz = pos[i * 3 + 2];
      const f = evalField(ux, uy, uz);
      heights[i] = f.h;
      macroIndices[i] = f.macroIdx;
      traitIndices[i] = f.traitIdx;
      localUVs[i * 2] = f.localU;
      localUVs[i * 2 + 1] = f.localV;
    }

    // Area-weighted tangent surface gradient gradH per vertex for analytical normal scaling
    const gradAccum = new Float32Array(nV * 3);
    const areaAccum = new Float32Array(nV);

    for (let f = 0; f < idx.length; f += 3) {
      const i0 = idx[f];
      const i1 = idx[f + 1];
      const i2 = idx[f + 2];

      const x0 = pos[i0 * 3], y0 = pos[i0 * 3 + 1], z0 = pos[i0 * 3 + 2];
      const e1x = pos[i1 * 3] - x0, e1y = pos[i1 * 3 + 1] - y0, e1z = pos[i1 * 3 + 2] - z0;
      const e2x = pos[i2 * 3] - x0, e2y = pos[i2 * 3 + 1] - y0, e2z = pos[i2 * 3 + 2] - z0;

      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      const twoA = Math.hypot(nx, ny, nz);
      if (twoA < 1e-10) continue;
      const unx = nx / twoA, uny = ny / twoA, unz = nz / twoA;

      const dh1 = heights[i1] - heights[i0];
      const dh2 = heights[i2] - heights[i0];

      // e2 x n_hat
      const c1x = e2y * unz - e2z * uny;
      const c1y = e2z * unx - e2x * unz;
      const c1z = e2x * uny - e2y * unx;
      // n_hat x e1
      const c2x = uny * e1z - unz * e1y;
      const c2y = unz * e1x - unx * e1z;
      const c2z = unx * e1y - uny * e1x;

      const gx = dh1 * c1x + dh2 * c2x;
      const gy = dh1 * c1y + dh2 * c2y;
      const gz = dh1 * c1z + dh2 * c2z;

      gradAccum[i0 * 3] += gx; gradAccum[i0 * 3 + 1] += gy; gradAccum[i0 * 3 + 2] += gz;
      gradAccum[i1 * 3] += gx; gradAccum[i1 * 3 + 1] += gy; gradAccum[i1 * 3 + 2] += gz;
      gradAccum[i2 * 3] += gx; gradAccum[i2 * 3 + 1] += gy; gradAccum[i2 * 3 + 2] += gz;

      areaAccum[i0] += twoA;
      areaAccum[i1] += twoA;
      areaAccum[i2] += twoA;
    }

    const gradH = new Float32Array(nV * 3);
    for (let i = 0; i < nV; i++) {
      const w = areaAccum[i] || 1;
      const gx = gradAccum[i * 3] / w;
      const gy = gradAccum[i * 3 + 1] / w;
      const gz = gradAccum[i * 3 + 2] / w;
      const ux = pos[i * 3], uy = pos[i * 3 + 1], uz = pos[i * 3 + 2];
      // Project strictly tangent to the unit sphere
      const dot = gx * ux + gy * uy + gz * uz;
      gradH[i * 3] = gx - dot * ux;
      gradH[i * 3 + 1] = gy - dot * uy;
      gradH[i * 3 + 2] = gz - dot * uz;
    }

    // 3D Marching-Triangles contour extraction across the icosphere
    const contourPos = [];
    const contourMeta = []; // [levelT, kindCode]

    for (let f = 0; f < idx.length; f += 3) {
      const i0 = idx[f];
      const i1 = idx[f + 1];
      const i2 = idx[f + 2];
      const h0 = heights[i0];
      const h1 = heights[i1];
      const h2 = heights[i2];
      const hMin = Math.min(h0, h1, h2);
      const hMax = Math.max(h0, h1, h2);

      for (let li = 0; li < SPHERE_CONTOUR_LEVELS.length; li++) {
        const { t, kindCode } = SPHERE_CONTOUR_LEVELS[li];
        if (t <= hMin || t > hMax) continue;

        const pts = [];
        const edges = [
          [i0, h0, i1, h1],
          [i1, h1, i2, h2],
          [i2, h2, i0, h0]
        ];
        for (let ei = 0; ei < 3; ei++) {
          const [ia, ha, ib, hb] = edges[ei];
          if ((ha >= t) !== (hb >= t)) {
            const denom = hb - ha;
            const frac = Math.abs(denom) < 1e-6 ? 0.5 : clamp((t - ha) / denom, 0, 1);
            const px = pos[ia * 3] + (pos[ib * 3] - pos[ia * 3]) * frac;
            const py = pos[ia * 3 + 1] + (pos[ib * 3 + 1] - pos[ia * 3 + 1]) * frac;
            const pz = pos[ia * 3 + 2] + (pos[ib * 3 + 2] - pos[ia * 3 + 2]) * frac;
            const inv = 1 / (Math.hypot(px, py, pz) || 1);
            pts.push(px * inv, py * inv, pz * inv);
          }
        }
        if (pts.length === 6) {
          contourPos.push(pts[0], pts[1], pts[2], pts[3], pts[4], pts[5]);
          contourMeta.push(t, kindCode, t, kindCode);
        }
      }
    }

    return {
      vertexCount: nV,
      indexCount: idx.length,
      unitPositions: pos,
      indices: idx,
      heights,
      gradH,
      macroIndices,
      traitIndices,
      localUVs,
      contourPositions: new Float32Array(contourPos),
      contourMeta: new Float32Array(contourMeta),
      contourVertexCount: contourMeta.length / 2
    };
  }

  return {
    evalField,
    evalHeight,
    buildGeometry
  };
}
