// Shared optics for the glass dome.
//
// The same model drives the GPU (screen shader) and the CPU (hit-testing
// geometry handed to canvas.updateElementGeometry), so what you see and what
// you click agree.
//
// Coordinates:
//   d  display position on the screen plane, [-1, 1]^2, y up
//   c  content position on the virtual HTML screen, [-1, 1]^2, y up
//
// A domed lens magnifies the middle and squeezes the rim (barrel warp):
//   c = d * (1 + K * |d|^2) * S

export const SCREEN = {
  width: 0.52,   // metres, dome footprint
  height: 0.364,
  squircle: 5.0, // footprint corner shape: higher = squarer corners
  domeHeight: 0.034,
};

export const WARP = {
  K: 0.13, // barrel strength
  S: 0.93, // overall magnification (1 / S at the centre)
};

export function displayToContent(dx, dy) {
  const f = (1 + WARP.K * (dx * dx + dy * dy)) * WARP.S;
  return [dx * f, dy * f];
}

// Inverse of displayToContent: fixed-point iteration converges quickly
// because the warp is mild and radially monotonic.
export function contentToDisplay(cx, cy) {
  let dx = cx / WARP.S;
  let dy = cy / WARP.S;
  for (let i = 0; i < 12; i++) {
    const f = (1 + WARP.K * (dx * dx + dy * dy)) * WARP.S;
    dx = cx / f;
    dy = cy / f;
  }
  return [dx, dy];
}

// Solves the 3x3 homography H (row-major, h22 = 1) that maps 4 source points
// to 4 destination points.
export function homography(src, dst) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  // Gaussian elimination with partial pivoting.
  const n = 8;
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    }
    [A[col], A[piv]] = [A[piv], A[col]];
    [b[col], b[piv]] = [b[piv], b[col]];
    for (let r = col + 1; r < n; r++) {
      const f = A[r][col] / A[col][col];
      for (let c = col; c < n; c++) A[r][c] -= f * A[col][c];
      b[r] -= f * b[col];
    }
  }
  const h = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let c = r + 1; c < n; c++) s -= A[r][c] * h[c];
    h[r] = s / A[r][r];
  }
  return [...h, 1];
}

// Best planar (projective) fit of the dome warp over one pane.
//
// HTML-in-Canvas geometry is a single DOMMatrix per element, so a curved
// warp can't be expressed exactly. We sample the warp at four points inset
// into the pane and fit a homography through them: the error is smallest
// where the content lives and only grows in the rim margin the CSS keeps
// empty.
//
// Returns H mapping pane-local CSS px -> screen-plane local metres.
export function paneHomography(rect, screenPx, inset = 0.2) {
  const { x, y, w, h } = rect;
  const src = [
    [w * inset, h * inset],
    [w * (1 - inset), h * inset],
    [w * (1 - inset), h * (1 - inset)],
    [w * inset, h * (1 - inset)],
  ];
  const dst = src.map(([px, py]) => {
    const cx = ((x + px) / screenPx.w) * 2 - 1;
    const cy = 1 - ((y + py) / screenPx.h) * 2;
    const [dx, dy] = contentToDisplay(cx, cy);
    return [(dx * SCREEN.width) / 2, (dy * SCREEN.height) / 2];
  });
  return homography(src, dst);
}

// GLSL twin of displayToContent, injected into the screen shader.
export const WARP_GLSL = /* glsl */ `
  uniform float uWarpK;
  uniform float uWarpS;
  vec2 displayToContent(vec2 d, float k) {
    return d * (1.0 + k * dot(d, d)) * uWarpS;
  }
`;
