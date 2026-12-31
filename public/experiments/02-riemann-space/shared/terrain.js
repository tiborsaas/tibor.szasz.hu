// Dataset-agnostic topographic heightfield + Marching Squares contour engine.

export const WORLD_BOUNDS = {
  xmin: -1.24,
  xmax: 1.24,
  ymin: -0.76,
  ymax: 0.76
};

export const CONTOUR_LEVELS = [
  { t: 0.14, kind: "shore" },
  { t: 0.21, kind: "minor" },
  { t: 0.29, kind: "minor" },
  { t: 0.38, kind: "index" },
  { t: 0.48, kind: "minor" },
  { t: 0.59, kind: "minor" },
  { t: 0.71, kind: "index" },
  { t: 0.85, kind: "minor" },
  { t: 1.00, kind: "minor" },
  { t: 1.16, kind: "index" },
  { t: 1.34, kind: "minor" }
];

function hash2d(ix, iy) {
  let h = (ix * 374761393 + iy * 668265263) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

export function createTerrainModel(macroNodes, mesoNodes, proj, radii, maxTopoDepth = 202) {
  const depthScale = Math.max(1, maxTopoDepth);
  const kernels = macroNodes.map((n) => {
    const p = proj.macroPos.get(n.id);
    const r = radii.get(n.id);
    const rp = n.reasoning_profile;
    const phase1 = rp.algebraic_rewrite.norm_linear * Math.PI * 2;
    const phase2 = rp.case_branching.norm_linear * Math.PI * 2;
    const lobeAmp = 0.08 + 0.10 * rp.structural_recursive.norm_linear;
    const dNorm = Math.min(1, n.stratigraphy.topo_depth_median / depthScale);
    const elevScale =
      n.id === "Root"
        ? 1.26
        : n.id === "Supplements" || n.id === "New.Main"
          ? 1.18
          : 0.42 + 0.78 * Math.pow(dNorm, 0.72);
    return {
      id: n.id,
      cx: p.x,
      cy: p.y,
      r,
      inv2Sig2: 1 / (2 * (r * 0.74) * (r * 0.74)),
      cutoff2: (r * 2.4) * (r * 2.4),
      phase1,
      phase2,
      lobeAmp,
      elevScale
    };
  });

  const topMeso = [...mesoNodes]
    .sort((a, b) => b.mass.file_count - a.mass.file_count)
    .slice(0, 90)
    .map((m) => {
      const p = proj.mesoPos.get(m.id);
      const r = 0.016 + 0.006 * Math.log1p(m.mass.file_count);
      return {
        cx: p.x,
        cy: p.y,
        inv2Sig2: 1 / (2 * r * r),
        cutoff2: (r * 2.8) * (r * 2.8),
        amp: 0.11 + 0.09 * m.normalized.file_count.log
      };
    });

  function evalHeight(x, y) {
    let val = 0;
    for (let k = 0; k < kernels.length; k++) {
      const ker = kernels[k];
      const ddx = x - ker.cx;
      const ddy = y - ker.cy;
      const d2 = ddx * ddx + ddy * ddy;
      if (d2 > ker.cutoff2) continue;
      const theta = Math.atan2(ddy, ddx);
      const mod =
        1 +
        ker.lobeAmp * Math.cos(3 * theta + ker.phase1) +
        0.06 * Math.sin(5 * theta - ker.phase2);
      const effD2 = d2 / (mod * mod);
      val += ker.elevScale * Math.exp(-effD2 * ker.inv2Sig2);
    }

    let mesoSum = 0;
    for (let m = 0; m < topMeso.length; m++) {
      const mk = topMeso[m];
      const ddx = x - mk.cx;
      const ddy = y - mk.cy;
      const d2 = ddx * ddx + ddy * ddy;
      if (d2 > mk.cutoff2) continue;
      mesoSum += mk.amp * Math.exp(-d2 * mk.inv2Sig2);
    }
    return val + 0.18 * Math.tanh(mesoSum / 0.28);
  }

  function sampleGrid(nx, ny) {
    const { xmin, xmax, ymin, ymax } = WORLD_BOUNDS;
    const dx = (xmax - xmin) / (nx - 1);
    const dy = (ymax - ymin) / (ny - 1);
    const grid = new Float32Array(nx * ny);
    for (let iy = 0; iy < ny; iy++) {
      const y = ymin + iy * dy;
      const rowOff = iy * nx;
      for (let ix = 0; ix < nx; ix++) {
        grid[rowOff + ix] = evalHeight(xmin + ix * dx, y);
      }
    }
    return { nx, ny, dx, dy, grid };
  }

  function buildContourCache(nx = 224, ny = 136) {
    const { xmin, ymin } = WORLD_BOUNDS;
    const { dx, dy, grid } = sampleGrid(nx, ny);

    const stipplePoints = [];
    for (let iy = 1; iy < ny - 1; iy += 2) {
      const y = ymin + iy * dy;
      for (let ix = 1; ix < nx - 1; ix += 2) {
        const v = grid[iy * nx + ix];
        if (v < 0.135) {
          const h = hash2d(ix, iy);
          const prob = v > 0.04 ? 0.55 : 0.24;
          if (h < prob) {
            const jx = (hash2d(ix + 17, iy + 31) - 0.5) * dx * 1.4;
            const jy = (hash2d(ix + 53, iy + 11) - 0.5) * dy * 1.4;
            stipplePoints.push(xmin + ix * dx + jx, y + jy);
          }
        }
      }
    }

    const bands = CONTOUR_LEVELS.map(({ t, kind }) => {
      const path = new Path2D();
      const segs = [];

      for (let iy = 0; iy < ny - 1; iy++) {
        const y0 = ymin + iy * dy;
        const y1 = y0 + dy;
        const r0 = iy * nx;
        const r1 = r0 + nx;

        for (let ix = 0; ix < nx - 1; ix++) {
          const x0 = xmin + ix * dx;
          const x1 = x0 + dx;

          const v0 = grid[r0 + ix];
          const v1 = grid[r0 + ix + 1];
          const v2 = grid[r1 + ix + 1];
          const v3 = grid[r1 + ix];

          const code =
            (v0 >= t ? 8 : 0) |
            (v1 >= t ? 4 : 0) |
            (v2 >= t ? 2 : 0) |
            (v3 >= t ? 1 : 0);

          if (code === 0 || code === 15) continue;

          const lerpX = (va, vb) => {
            const denom = vb - va;
            const f = Math.abs(denom) < 1e-6 ? 0.5 : (t - va) / denom;
            return x0 + Math.max(0, Math.min(1, f)) * dx;
          };
          const lerpY = (va, vb) => {
            const denom = vb - va;
            const f = Math.abs(denom) < 1e-6 ? 0.5 : (t - va) / denom;
            return y0 + Math.max(0, Math.min(1, f)) * dy;
          };

          const top = () => [lerpX(v0, v1), y0];
          const right = () => [x1, lerpY(v1, v2)];
          const bottom = () => [lerpX(v3, v2), y1];
          const left = () => [x0, lerpY(v0, v3)];

          const seg = (a, b) => {
            path.moveTo(a[0], a[1]);
            path.lineTo(b[0], b[1]);
            segs.push(a[0], a[1], b[0], b[1]);
          };

          switch (code) {
            case 1:
            case 14:
              seg(left(), bottom());
              break;
            case 2:
            case 13:
              seg(bottom(), right());
              break;
            case 3:
            case 12:
              seg(left(), right());
              break;
            case 4:
            case 11:
              seg(top(), right());
              break;
            case 5: {
              const center = 0.25 * (v0 + v1 + v2 + v3);
              if (center >= t) {
                seg(top(), left());
                seg(bottom(), right());
              } else {
                seg(top(), right());
                seg(left(), bottom());
              }
              break;
            }
            case 6:
            case 9:
              seg(top(), bottom());
              break;
            case 7:
            case 8:
              seg(top(), left());
              break;
            case 10: {
              const center = 0.25 * (v0 + v1 + v2 + v3);
              if (center >= t) {
                seg(top(), right());
                seg(left(), bottom());
              } else {
                seg(top(), left());
                seg(bottom(), right());
              }
              break;
            }
          }
        }
      }
      return { t, kind, path, segments: new Float32Array(segs) };
    });

    const macroClipPaths = new Map();
    for (let k = 0; k < kernels.length; k++) {
      const ker = kernels[k];
      const p = new Path2D();
      const steps = 64;
      for (let s = 0; s <= steps; s++) {
        const theta = (s / steps) * Math.PI * 2;
        const mod =
          1 +
          ker.lobeAmp * Math.cos(3 * theta + ker.phase1) +
          0.06 * Math.sin(5 * theta - ker.phase2);
        const rad = ker.r * 0.96 * mod;
        const px = ker.cx + Math.cos(theta) * rad;
        const py = ker.cy + Math.sin(theta) * rad;
        if (s === 0) p.moveTo(px, py);
        else p.lineTo(px, py);
      }
      p.closePath();
      macroClipPaths.set(ker.id, p);
    }

    return {
      bands,
      stipplePoints: new Float32Array(stipplePoints),
      macroClipPaths
    };
  }

  return {
    evalHeight,
    sampleGrid,
    buildContourCache
  };
}
