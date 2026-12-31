// Shared spherical camera, ray-sphere occlusion, and WebGL2-aligned projection math.

export const CAM_DIST = 3.35;
export const Z_NEAR = 0.25;
export const Z_FAR = 9.0;

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function shortestAngleDelta(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function latLonToVec3(lat, lon) {
  const cosLat = Math.cos(lat);
  return {
    x: cosLat * Math.sin(lon),
    y: Math.sin(lat),
    z: cosLat * Math.cos(lon)
  };
}

export function vec3ToLatLon(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  const ny = clamp(y / len, -1, 1);
  return {
    lat: Math.asin(ny),
    lon: Math.atan2(x, z)
  };
}

export function slerpUnitVec3(a, b, t) {
  const dot = clamp(a.x * b.x + a.y * b.y + a.z * b.z, -0.99999, 0.99999);
  const omega = Math.acos(dot);
  if (omega < 1e-4) {
    const lx = a.x + (b.x - a.x) * t;
    const ly = a.y + (b.y - a.y) * t;
    const lz = a.z + (b.z - a.z) * t;
    const inv = 1 / (Math.hypot(lx, ly, lz) || 1);
    return { x: lx * inv, y: ly * inv, z: lz * inv };
  }
  const sinO = Math.sin(omega);
  const s0 = Math.sin((1 - t) * omega) / sinO;
  const s1 = Math.sin(t * omega) / sinO;
  return {
    x: a.x * s0 + b.x * s1,
    y: a.y * s0 + b.y * s1,
    z: a.z * s0 + b.z * s1
  };
}

export function createGlobeFrame(width, height, cam) {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const sinLon = Math.sin(cam.lon);
  const cosLon = Math.cos(cam.lon);
  const sinLat = Math.sin(cam.lat);
  const cosLat = Math.cos(cam.lat);

  const baseRadiusPx = Math.min(safeW, safeH) * 0.345 * cam.zoom;
  const cx = safeW * 0.5;
  const cy = safeH * 0.545;
  const cyNdcOffset = 2 * (cy / safeH) - 1; // +0.09 shifts sphere center downward
  const tanScale = Math.sqrt(CAM_DIST * CAM_DIST - 1.0);
  const projCoeff = baseRadiusPx * tanScale;

  // View matrix rows: V * [x, y, z]^T -> [vx, vy, vz]^T
  const v00 = cosLon;
  const v01 = 0;
  const v02 = -sinLon;

  const v10 = -sinLat * sinLon;
  const v11 = cosLat;
  const v12 = -sinLat * cosLon;

  const v20 = cosLat * sinLon;
  const v21 = sinLat;
  const v22 = cosLat * cosLon;

  function worldToView(x, y, z) {
    return {
      vx: v00 * x + v01 * y + v02 * z,
      vy: v10 * x + v11 * y + v12 * z,
      vz: v20 * x + v21 * y + v22 * z
    };
  }

  function project(x, y, z) {
    const vx = v00 * x + v01 * y + v02 * z;
    const vy = v10 * x + v11 * y + v12 * z;
    const vz = v20 * x + v21 * y + v22 * z;
    const depth = CAM_DIST - vz;
    const persp = tanScale / Math.max(Z_NEAR, depth);
    const scale = baseRadiusPx * persp;
    return {
      sx: cx + vx * scale,
      sy: cy - vy * scale,
      vx,
      vy,
      vz,
      depth,
      scale,
      visible: depth > Z_NEAR
    };
  }

  function isPointOccluded(vx, vy, vz, occRadius = 0.992) {
    const dz = vz - CAM_DIST;
    const a = vx * vx + vy * vy + dz * dz;
    if (a < 1e-9) return false;
    const b = 2 * CAM_DIST * dz;
    const c = CAM_DIST * CAM_DIST - occRadius * occRadius;
    const disc = b * b - 4 * a * c;
    if (disc <= 0) return false;
    const t0 = (-b - Math.sqrt(disc)) / (2 * a);
    return t0 > 0.0001 && t0 < 0.998;
  }

  function getViewMatrix() {
    // Column-major 4x4 rotation matrix mapping world -> view
    return new Float32Array([
      v00, v10, v20, 0,
      v01, v11, v21, 0,
      v02, v12, v22, 0,
      0, 0, 0, 1
    ]);
  }

  function getViewProjMatrix() {
    const ax = projCoeff / (safeW * 0.5);
    const ay = projCoeff / (safeH * 0.5);
    const A = (Z_FAR + Z_NEAR) / (Z_FAR - Z_NEAR);
    const B = -(2 * Z_FAR * Z_NEAR) / (Z_FAR - Z_NEAR);

    // Column-major 4x4 matching project() exactly
    return new Float32Array([
      ax * v00, ay * v10 + cyNdcOffset * v20, -A * v20, -v20,
      ax * v01, ay * v11 + cyNdcOffset * v21, -A * v21, -v21,
      ax * v02, ay * v12 + cyNdcOffset * v22, -A * v22, -v22,
      0, -cyNdcOffset * CAM_DIST, A * CAM_DIST + B, CAM_DIST
    ]);
  }

  return {
    width: safeW,
    height: safeH,
    cx,
    cy,
    baseRadiusPx,
    tanScale,
    worldToView,
    project,
    isPointOccluded,
    getViewMatrix,
    getViewProjMatrix
  };
}
