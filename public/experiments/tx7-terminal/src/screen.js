import * as THREE from 'three';
import { SCREEN, WARP, WARP_GLSL } from './warp.js';

// CRT phosphor screen. Samples the two HTML pane textures through the dome's
// lens warp, then adds the tube: phosphor tint, scanlines, aperture mask,
// rim falloff, a slow roll bar and mains flicker. Output is linear HDR so
// bright glyphs feed the bloom pass.
export function createScreenMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTerm: { value: null },
      uCtrl: { value: null },
      uHasHtml: { value: 0 },
      uScreenPx: { value: new THREE.Vector2(800, 560) },
      uSplit: { value: 600 },
      uWarpK: { value: WARP.K },
      uWarpS: { value: WARP.S },
      uSquircle: { value: SCREEN.squircle },
      uTime: { value: 0 },
      uMotion: { value: 1 },
      uGain: { value: 2.4 },
      uPower: { value: 1 },
      uDistort: { value: 0 },
      uWave: { value: null },
      uShape: { value: 0 },
      uShapeAlpha: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTerm;
      uniform sampler2D uCtrl;
      uniform float uHasHtml;
      uniform vec2 uScreenPx;
      uniform float uSplit;
      uniform float uSquircle;
      uniform float uTime;
      uniform float uMotion;
      uniform float uGain;
      uniform float uPower;
      uniform float uDistort;
      uniform sampler2D uWave; // 256 x 1, signed waveform, mirrored repeat
      float wave(float x) { return texture2D(uWave, vec2(x, 0.5)).r; }
      uniform float uShape;
      uniform float uShapeAlpha;

      // ---- Zener card shapes (signed distance, p in screen heights) ----
      float sdBox(vec2 p, vec2 b) {
        vec2 q = abs(p) - b;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      }
      float sdStar5(vec2 p, float r, float rf) {
        const vec2 k1 = vec2(0.809016994375, -0.587785252292);
        const vec2 k2 = vec2(-k1.x, k1.y);
        p.x = abs(p.x);
        p -= 2.0 * max(dot(k1, p), 0.0) * k1;
        p -= 2.0 * max(dot(k2, p), 0.0) * k2;
        p.x = abs(p.x);
        p.y -= r;
        vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
        float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
        return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
      }
      float zener(vec2 p, float id) {
        float r = 0.2;   // shape radius
        float w = 0.022; // half stroke
        if (id < 0.5) return abs(length(p) - r) - w;                                   // circle
        if (id < 1.5) return min(sdBox(p, vec2(r, w)), sdBox(p, vec2(w, r)));          // cross
        if (id < 2.5) {                                                                 // waves
          float d = 1e5;
          for (int i = -1; i <= 1; i++) {
            float y0 = float(i) * r * 0.62;
            float yw = y0 + 0.045 * sin(p.x / r * 6.2831853 * 1.25);
            float slope = 0.045 * 6.2831853 * 1.25 / r * cos(p.x / r * 6.2831853 * 1.25);
            float dl = abs(p.y - yw) / sqrt(1.0 + slope * slope) - w;
            d = min(d, max(dl, abs(p.x) - r * 1.05));
          }
          return d;
        }
        if (id < 3.5) return abs(sdBox(p, vec2(r * 0.86))) - w;                         // square
        return abs(sdStar5(p, r * 1.1, 0.42)) - w;                                       // star
      }
      ${WARP_GLSL}

      vec3 srgbToLinear(vec3 c) {
        return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
      }

      // Straight-alpha sample of the virtual HTML screen at content coords c.
      vec4 sampleHtml(vec2 c) {
        vec2 px = vec2((c.x * 0.5 + 0.5) * uScreenPx.x, (0.5 - c.y * 0.5) * uScreenPx.y);
        if (px.x < 0.0 || px.y < 0.0 || px.x > uScreenPx.x || px.y > uScreenPx.y) return vec4(0.0);
        if (uHasHtml < 0.5) return vec4(0.0);
        // Texture row 0 is the top of the element (uploaded without flip).
        if (px.x < uSplit) {
          return texture2D(uTerm, vec2(px.x / uSplit, px.y / uScreenPx.y));
        }
        return texture2D(uCtrl, vec2((px.x - uSplit) / (uScreenPx.x - uSplit), px.y / uScreenPx.y));
      }

      float contentMask(vec2 c) {
        // Soft, rounded edge of the scanned raster.
        vec2 q = abs(c);
        float r = pow(pow(q.x, 8.0) + pow(q.y, 8.0), 1.0 / 8.0);
        return 1.0 - smoothstep(0.985, 1.0, r);
      }

      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

      void main() {
        vec2 d = vUv * 2.0 - 1.0;

        // Tube glass footprint (same squircle as the dome).
        float foot = pow(pow(abs(d.x), uSquircle) + pow(abs(d.y), uSquircle), 1.0 / uSquircle);
        if (foot > 1.0) discard;

        // Waveform modulation (red knob). uDistort is the depth (0..1) set
        // by the knob level and nudged by loudness; uWave is the drone's
        // phase-locked waveform. Low levels are smooth bends; the terms that
        // scale with D^2 (finer shear down each text line, vertical sway and
        // a horizontal smear) take over near level 9 until nothing is
        // readable. All continuous, no random tearing. User-enabled, so it
        // runs even with reduced motion.
        float D = uDistort;
        float D2 = D * D;
        vec2 dd = d;
        float wv = 0.0;
        float smear = 0.0;
        if (D > 0.001) {
          float T = uTime;
          wv = wave(vUv.y * 0.9 + T * 0.025);
          float wv2 = wave(vUv.x * 0.6 - T * 0.017 + 0.37);
          // Broad, slow bends.
          dd.x += wv * 0.14 * D;
          dd.y += wv2 * 0.05 * D;
          // Fine shear: about a text line per waveform cycle, so glyphs
          // break apart at high levels.
          dd.x += wave(vUv.y * 7.0 - T * 0.09 + 0.21) * 0.09 * D2;
          dd.y += wave(vUv.x * 5.0 + T * 0.07 + 0.63) * 0.06 * D2;
          // Raster size breathes gently with the envelope.
          dd *= 1.0 - 0.04 * D * (0.6 + 0.4 * sin(T * 0.45));
          smear = 0.03 * D2;
        }

        // Lens warp with a touch of dispersion toward the rim. Under
        // modulation the dispersion widens and the RGB split follows the
        // waveform, so colour fringes swing with the sound.
        float k = uWarpK;
        float spread = 0.018 + 0.05 * D + 0.08 * D2;
        vec2 split = vec2(wv * 0.012 * D + 0.02 * D2, 0.0);
        vec2 cG = displayToContent(dd, k);
        vec2 cR = displayToContent(dd + split, k * (1.0 + spread));
        vec2 cB = displayToContent(dd - split, k * (1.0 - spread));

        vec4 sR = sampleHtml(cR);
        vec4 sG = sampleHtml(cG);
        vec4 sB = sampleHtml(cB);
        if (smear > 0.0005) {
          // Horizontal smear along the scan direction (heavy levels only).
          vec2 o = vec2(smear, 0.0);
          sR = (sR + sampleHtml(cR + o) + sampleHtml(cR - o) + sampleHtml(cR + 2.0 * o)) * 0.25;
          sG = (sG + sampleHtml(cG + o) + sampleHtml(cG - o) + sampleHtml(cG + 2.0 * o)) * 0.25;
          sB = (sB + sampleHtml(cB + o) + sampleHtml(cB - o) + sampleHtml(cB + 2.0 * o)) * 0.25;
        }
        vec3 html = vec3(
          srgbToLinear(sR.rgb).r * sR.a,
          srgbToLinear(sG.rgb).g * sG.a,
          srgbToLinear(sB.rgb).b * sB.a
        );

        // Phosphor: pull everything toward P1 green, keep a little of the
        // source colour so amber errors still read as amber.
        float lum = dot(html, vec3(0.2126, 0.7152, 0.0722));
        vec3 phos = vec3(0.32, 1.0, 0.52);
        vec3 col = mix(html, phos * lum * 1.15, 0.45);

        vec2 px = vec2((cG.x * 0.5 + 0.5) * uScreenPx.x, (0.5 - cG.y * 0.5) * uScreenPx.y);

        // Scanlines (one per 2 CSS px) and an aperture grille.
        float scan = 0.82 + 0.18 * sin(px.y * 3.14159265);
        float grille = 0.92 + 0.08 * sin(px.x * 3.14159265 * 1.333);
        col *= scan * grille;

        // Tube black is never fully black: faint phosphor glow + noise.
        float t = uTime * uMotion;
        float n = hash(floor(px * 0.75) + floor(t * 24.0));
        vec3 base = vec3(0.0035, 0.013, 0.006) * (0.85 + 0.3 * n * uMotion);

        // Slow roll bar and mains flicker (off with reduced motion).
        float roll = fract(-px.y / uScreenPx.y * 0.6 + t * 0.06);
        float bar = smoothstep(0.0, 0.12, roll) * (1.0 - smoothstep(0.12, 0.28, roll));
        float flicker = 1.0 + uMotion * (0.012 * sin(t * 377.0) + 0.01 * (hash(vec2(floor(t * 30.0))) - 0.5));

        col = base + col * uGain * flicker + bar * 0.018 * vec3(0.3, 1.0, 0.5) * uMotion;
        col *= contentMask(cG) * 0.92 + 0.08;

        // Brightness swells smoothly with the modulation.
        col *= 1.0 + D * (0.15 + 0.25 * abs(wv));

        // Zener shape flash at each knob detent: drawn through the lens but
        // not the modulation, in the text colour (#7dffa6), with a glow, so
        // it reads even at level 9.
        if (uShapeAlpha > 0.001) {
          vec2 cS = displayToContent(d, k);
          vec2 pS = vec2(cS.x * uScreenPx.x / uScreenPx.y, cS.y) * 0.5;
          float sd = zener(pS, uShape);
          float aa = fwidth(sd) * 1.2;
          float ink = 1.0 - smoothstep(-aa, aa, sd);
          float glow = exp(-max(sd, 0.0) * 55.0) * 0.35;
          vec3 textCol = srgbToLinear(vec3(0.490, 1.0, 0.651)) * uGain;
          vec3 shape = textCol * (ink + glow) * (scan * grille);
          col = mix(col, col * 0.35, ink * uShapeAlpha) + shape * uShapeAlpha;
        }

        // Rim falloff where the tube curves away under the dome.
        float rim = 1.0 - smoothstep(0.72, 1.0, foot);
        col *= mix(0.25, 1.0, rim);

        gl_FragColor = vec4(col * uPower, 1.0);
      }
    `,
    toneMapped: false,
  });
}
