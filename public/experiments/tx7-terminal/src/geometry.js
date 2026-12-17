import * as THREE from 'three';

// Point on a squircle (superellipse) outline: a rounded rectangle whose
// corners curve continuously, like moulded glass.
export function squirclePoint(theta, hw, hh, n) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return [
    hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / n),
    hh * Math.sign(s) * Math.pow(Math.abs(s), 2 / n),
  ];
}

// Glass dome with a squircle footprint. Rings are packed toward the rim,
// where the curvature (and the highlights) live.
export function createDomeGeometry({ width, height, squircle, domeHeight, rings = 56, segments = 256 }) {
  const hw = width / 2;
  const hh = height / 2;
  const positions = [];
  const uvs = [];
  const indices = [];

  // Centre vertex
  positions.push(0, 0, domeHeight);
  uvs.push(0.5, 0.5);

  for (let i = 1; i <= rings; i++) {
    const t = i / rings;
    const s = Math.sin((t * Math.PI) / 2); // denser near the rim
    // Flat-ish crown that rolls off steeply at the edge.
    const z = domeHeight * Math.pow(Math.max(0, 1 - Math.pow(s, 4)), 0.5);
    for (let j = 0; j < segments; j++) {
      const theta = (j / segments) * Math.PI * 2;
      const [x, y] = squirclePoint(theta, hw, hh, squircle);
      positions.push(x * s, y * s, z);
      uvs.push((x * s) / width + 0.5, (y * s) / height + 0.5);
    }
  }

  const ring = (i, j) => 1 + (i - 1) * segments + (j % segments);
  for (let j = 0; j < segments; j++) indices.push(0, ring(1, j), ring(1, j + 1));
  for (let i = 1; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const a = ring(i, j);
      const b = ring(i + 1, j);
      const c = ring(i + 1, j + 1);
      const d = ring(i, j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function squircleShape(hw, hh, n, segments = 160, shape = new THREE.Shape()) {
  for (let j = 0; j <= segments; j++) {
    const [x, y] = squirclePoint((j / segments) * Math.PI * 2, hw, hh, n);
    if (j === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  return shape;
}

export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// Bezel: a rounded plate with a squircle window for the dome.
export function createBezelGeometry({ outerW, outerH, radius, holeW, holeH, squircle, depth }) {
  const shape = roundedRectShape(outerW, outerH, radius);
  const hole = new THREE.Path();
  squircleShape(holeW / 2, holeH / 2, squircle, 160, hole);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function squircleCurve(hw, hh, n, z = 0, segments = 200) {
  const pts = [];
  for (let j = 0; j < segments; j++) {
    const [x, y] = squirclePoint((j / segments) * Math.PI * 2, hw, hh, n);
    pts.push(new THREE.Vector3(x, y, z));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

// Photo-studio cyclorama: floor sweeping up into the back wall with no
// visible seam.
export function createCycloramaGeometry({ width = 14, floorFront = 6, floorBack = -2.4, radius = 1.8, wallTop = 7, steps = 48 }) {
  const profile = []; // [y, z]
  profile.push([0, floorFront]);
  profile.push([0, floorBack]);
  for (let i = 1; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    profile.push([radius - Math.cos(a) * radius, floorBack - Math.sin(a) * radius]);
  }
  profile.push([wallTop, floorBack - radius]);

  const xs = 24;
  const positions = [];
  const uvs = [];
  const indices = [];
  let len = 0;
  const acc = [0];
  for (let i = 1; i < profile.length; i++) {
    len += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
    acc.push(len);
  }
  for (let i = 0; i < profile.length; i++) {
    for (let k = 0; k <= xs; k++) {
      const x = (k / xs - 0.5) * width;
      positions.push(x, profile[i][0], profile[i][1]);
      uvs.push(k / xs, acc[i] / len);
    }
  }
  for (let i = 0; i < profile.length - 1; i++) {
    for (let k = 0; k < xs; k++) {
      const a = i * (xs + 1) + k;
      const b = a + xs + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
