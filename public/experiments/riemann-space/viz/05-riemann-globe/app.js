// Plate 05: Riemann Proof Globe controller (hybrid WebGL2 + Canvas 2D, semantic zoom, inertia, fly-to, lockstep Compare).

import {
  getMonochromePalette,
  initDialogControls,
  installBackgroundPause,
  installToolbarFocusFallback,
  isDarkSchemeActive,
  wireThemeToggle
} from "../shared/chrome.js";
import { REASONING_LABELS, loadProofDataset, renderDossierHTML } from "../shared/data.js";
import { clamp, createGlobeFrame, shortestAngleDelta } from "./camera.js";
import { createGlobeWebGLRenderer } from "./globe-webgl.js";
import { hitTestGlobe, renderGlobeOverlay } from "./overlay2d.js";
import { buildSphericalProjections, dominantTrait, shortTitle } from "./sphere-layout.js";
import { createSphereTerrain } from "./sphere-terrain.js";

initDialogControls();

const VIEW_PRESETS = [
  { label: "View: Overview", lat: 0.42, lon: -0.35, zoom: 1.0 },
  { label: "View: North Pole", lat: 1.38, lon: 0.0, zoom: 1.12 },
  { label: "View: Equator", lat: 0.0, lon: 0.0, zoom: 1.0 },
  { label: "View: South Pole", lat: -1.32, lon: 0.0, zoom: 1.06 }
];

const RELIEF_PRESETS = [
  { label: "Relief 1.0×", mul: 1.0 },
  { label: "Relief 1.5×", mul: 1.5 },
  { label: "Relief 2.0×", mul: 2.0 }
];

async function loadBundleGlobe(datasetId) {
  const data = await loadProofDataset(datasetId, "../../datasets");
  const layout = buildSphericalProjections(data);
  const terrains = {
    riemann: createSphereTerrain(data, layout.projections.riemann, layout.radii),
    atlas: createSphereTerrain(data, layout.projections.atlas, layout.radii)
  };
  const geometries = {
    riemann: terrains.riemann.buildGeometry(5),
    atlas: terrains.atlas.buildGeometry(5)
  };
  return { data, layout, terrains, geometries };
}

async function init() {
  const mapStage = document.getElementById("map-stage");
  const paneLeft = document.getElementById("pane-left");
  const paneRight = document.getElementById("pane-right");
  const glCanvasLeft = document.getElementById("globe-gl-left");
  const glCanvasRight = document.getElementById("globe-gl-right");
  const canvasLeft = document.getElementById("globe-2d-left");
  const canvasRight = document.getElementById("globe-2d-right");
  const badgeLeft = document.getElementById("badge-left");
  const badgeRight = document.getElementById("badge-right");
  const fallbackEl = document.getElementById("webgl-fallback");

  const ctxLeft = canvasLeft.getContext("2d");
  const ctxRight = canvasRight.getContext("2d");
  const glRendererLeft = createGlobeWebGLRenderer(glCanvasLeft);
  let glRendererRight = null;

  if (!glRendererLeft) {
    fallbackEl.hidden = false;
  }

  const telemetryEl = document.getElementById("telemetry-line");
  const cartoucheTitleEl = document.getElementById("cartouche-title");
  const cartoucheMetaEl = document.getElementById("cartouche-meta");
  const scaleLabelEl = document.getElementById("scale-label");
  const cameraReadoutEl = document.getElementById("camera-readout");
  const statusEl = document.getElementById("toolbar-status");
  const toolbarEl = document.getElementById("map-toolbar");
  const dossierEl = document.getElementById("dossier");
  const dossierKickerEl = document.getElementById("dossier-kicker");
  const dossierTitleEl = document.getElementById("dossier-title");
  const dossierBodyEl = document.getElementById("dossier-body");
  const dossierCloseBtn = document.getElementById("dossier-close");

  const btnSpin = document.getElementById("btn-spin");
  const btnView = document.getElementById("btn-view");
  const btnRelief = document.getElementById("btn-relief");

  installToolbarFocusFallback(toolbarEl);

  const urlParams = new URLSearchParams(location.search);
  const qDs = urlParams.get("dataset");
  const initDatasetMode =
    qDs === "grh-compact" || qDs === "compare" || qDs === "original" ? qDs : "original";
  const qStyle = urlParams.get("style");
  const initStyle =
    qStyle === "engraved" || qStyle === "armillary" || qStyle === "relief" ? qStyle : "relief";
  const initProj = urlParams.get("view") === "atlas" ? "atlas" : "riemann";
  const initLabels = !["0", "false", "off"].includes((urlParams.get("labels") || "").toLowerCase());
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const bundles = new Map();
  async function ensureBundle(id) {
    if (!bundles.has(id)) bundles.set(id, await loadBundleGlobe(id));
    return bundles.get(id);
  }

  if (initDatasetMode === "compare") {
    await Promise.all([ensureBundle("original"), ensureBundle("grh-compact")]);
  } else {
    await ensureBundle(initDatasetMode);
  }

  const defaultCamera = () => ({
    lat: VIEW_PRESETS[0].lat,
    lon: VIEW_PRESETS[0].lon,
    zoom: VIEW_PRESETS[0].zoom
  });

  const state = {
    datasetMode: initDatasetMode,
    styleKey: initStyle,
    projectionKey: initProj,
    layers: {
      contours: true,
      rivers: true,
      meso: true,
      spine: true,
      graticule: true,
      labels: initLabels
    },
    autoSpin: false,
    viewIdx: 0,
    reliefIdx: 0,
    camera: defaultCamera(),
    velocity: { lon: 0, lat: 0 },
    flyAnim: null,
    hovered: { pane: null, hit: null },
    selected: { pane: null, bundle: null, hit: null },
    animTime: 0,
    reducedMotion: reducedMotionQuery.matches
  };

  function syncToolbarPressed() {
    document.querySelectorAll("[data-dataset]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.dataset === state.datasetMode));
    });
    document.querySelectorAll("[data-style]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.style === state.styleKey));
    });
    document.querySelectorAll("[data-proj]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.proj === state.projectionKey));
    });
    document.querySelectorAll("[data-layer]").forEach((b) => {
      b.setAttribute("aria-pressed", String(Boolean(state.layers[b.dataset.layer])));
    });
    btnRelief.disabled = state.styleKey === "engraved";
  }
  syncToolbarPressed();

  let dims = {
    leftW: 1280,
    leftH: 800,
    rightW: 640,
    rightH: 800,
    dpr: Math.min(window.devicePixelRatio || 1, 2)
  };

  function activeBundles() {
    if (state.datasetMode === "compare") {
      return { left: bundles.get("original"), right: bundles.get("grh-compact") };
    }
    return { left: bundles.get(state.datasetMode), right: null };
  }

  function formatBadge(b) {
    const t = b.data.manifest.totals;
    return `${b.data.manifest.dataset.short_label.toUpperCase()} · ${t.modules.toLocaleString()} FILES · ${t.code_loc.toLocaleString()} CODE LOC · EL ${t.max_topo_depth}`;
  }

  function updateChromeText() {
    const { left, right } = activeBundles();
    const isCmp = state.datasetMode === "compare";
    mapStage.classList.toggle("is-compare", isCmp);
    paneRight.hidden = !isCmp;

    if (left) badgeLeft.textContent = formatBadge(left);
    if (right) badgeRight.textContent = formatBadge(right);

    const targetHit = state.hovered.hit || state.selected.hit;
    if (targetHit) {
      const item = targetHit.item;
      const trait = dominantTrait(item);
      const label = targetHit.kind === "macro" ? shortTitle(item.id) : item.id;
      telemetryEl.textContent = `${label} · ${item.mass.file_count.toLocaleString()} files · EL ${Math.round(item.stratigraphy.topo_depth_median)} · ${REASONING_LABELS[trait.dim] || trait.dim}`;
    } else if (isCmp) {
      telemetryEl.textContent = "Lockstep twin-globe orbit: drag to spin · scroll to zoom · click continent to focus";
    } else {
      telemetryEl.textContent = "Drag to spin · Scroll to zoom · Click continent to focus · Double-click to zoom in";
    }

    if (isCmp && left && right) {
      cartoucheTitleEl.textContent = "PLATE 05 · COMPARATIVE PROOF GLOBES";
      cartoucheMetaEl.textContent = `ORIGINAL (${left.data.manifest.totals.modules.toLocaleString()}) vs COMPACT (${right.data.manifest.totals.modules.toLocaleString()})`;
      scaleLabelEl.textContent = state.projectionKey === "riemann" ? "LATITUDE · EL 0 → MAIN" : "LONGITUDE · EL 0 → MAIN";
    } else if (left) {
      const t = left.data.manifest.totals;
      const cc = left.data.manifest.component_counts;
      cartoucheTitleEl.textContent = `PLATE 05 · ${left.data.manifest.dataset.short_label.toUpperCase()} GLOBE`;
      cartoucheMetaEl.textContent = `${cc.macro_components} CONTINENTS · ${cc.meso_components} PROVINCES · ${t.code_loc.toLocaleString()} CODE LOC`;
      scaleLabelEl.textContent = state.projectionKey === "riemann"
        ? `SOUTH EL 0 → NORTH POLE EL ${t.max_topo_depth}`
        : `WEST EL 0 → EAST EL ${t.max_topo_depth}`;
    }
  }

  function computeConnectedSet(bundle, activeMacroId) {
    const connected = new Set();
    if (!activeMacroId || !bundle) return connected;
    connected.add(activeMacroId);
    for (const e of bundle.data.macroEdges) {
      if (e.source === activeMacroId) connected.add(e.target);
      if (e.target === activeMacroId) connected.add(e.source);
    }
    return connected;
  }

  function activeMacroFor(hit) {
    if (!hit) return null;
    return hit.kind === "macro" ? hit.item.id : hit.item.macro_id;
  }

  function drawPane(glRenderer, ctx2d, w, h, bundle, hoveredHit, selectedHit, isSplitPane, pal) {
    if (!bundle) return;
    const frame = createGlobeFrame(w, h, state.camera);
    const activeHit = selectedHit || hoveredHit;
    const activeMacroId = activeMacroFor(activeHit);
    const connectedMacros = computeConnectedSet(bundle, activeMacroId);
    const reliefMultiplier = RELIEF_PRESETS[state.reliefIdx].mul;

    if (glRenderer) {
      glRenderer.render(frame, {
        bundle,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        reliefMultiplier,
        pal,
        activeMacroId,
        connectedMacros
      });
    }

    ctx2d.save();
    ctx2d.setTransform(dims.dpr, 0, 0, dims.dpr, 0, 0);
    renderGlobeOverlay(ctx2d, w, h, frame, {
      bundle,
      projectionKey: state.projectionKey,
      styleKey: state.styleKey,
      layers: state.layers,
      camera: state.camera,
      reliefMultiplier,
      hovered: hoveredHit,
      selected: selectedHit,
      animTime: state.animTime,
      reducedMotion: state.reducedMotion,
      isSplitPane,
      pal
    });
    ctx2d.restore();
  }

  function formatLatLonReadout() {
    const latDeg = Math.round((state.camera.lat * 180) / Math.PI);
    const latStr = `${Math.abs(latDeg)}°${latDeg >= 0 ? "N" : "S"}`;
    let lonNorm = ((state.camera.lon * 180) / Math.PI) % 360;
    if (lonNorm > 180) lonNorm -= 360;
    if (lonNorm < -180) lonNorm += 360;
    const lonDeg = Math.round(lonNorm);
    const lonStr = `${Math.abs(lonDeg)}°${lonDeg >= 0 ? "E" : "W"}`;
    return `${latStr} · ${lonStr} · ${state.camera.zoom.toFixed(2)}×`;
  }

  function drawOnce() {
    const { left, right } = activeBundles();
    const isCmp = state.datasetMode === "compare";
    const pal = getMonochromePalette();

    if (left) {
      drawPane(
        glRendererLeft,
        ctxLeft,
        dims.leftW,
        dims.leftH,
        left,
        state.hovered.pane === "left" ? state.hovered.hit : null,
        state.selected.pane === "left" ? state.selected.hit : null,
        isCmp,
        pal
      );
    }

    if (isCmp && right) {
      if (!glRendererRight) {
        glRendererRight = createGlobeWebGLRenderer(glCanvasRight);
      }
      drawPane(
        glRendererRight,
        ctxRight,
        dims.rightW,
        dims.rightH,
        right,
        state.hovered.pane === "right" ? state.hovered.hit : null,
        state.selected.pane === "right" ? state.selected.hit : null,
        true,
        pal
      );
    }

    cameraReadoutEl.textContent = formatLatLonReadout();
  }

  function resize() {
    dims.dpr = Math.min(window.devicePixelRatio || 1, 2);
    dims.leftW = paneLeft.clientWidth || window.innerWidth;
    dims.leftH = paneLeft.clientHeight || window.innerHeight;
    glCanvasLeft.width = Math.round(dims.leftW * dims.dpr);
    glCanvasLeft.height = Math.round(dims.leftH * dims.dpr);
    canvasLeft.width = Math.round(dims.leftW * dims.dpr);
    canvasLeft.height = Math.round(dims.leftH * dims.dpr);

    if (state.datasetMode === "compare") {
      dims.rightW = paneRight.clientWidth || Math.floor(window.innerWidth / 2);
      dims.rightH = paneRight.clientHeight || window.innerHeight;
      glCanvasRight.width = Math.round(dims.rightW * dims.dpr);
      glCanvasRight.height = Math.round(dims.rightH * dims.dpr);
      canvasRight.width = Math.round(dims.rightW * dims.dpr);
      canvasRight.height = Math.round(dims.rightH * dims.dpr);
    }
    drawOnce();
  }

  function flyTo(targetLat, targetLon, targetZoom = state.camera.zoom, duration = 0.55) {
    state.velocity = { lon: 0, lat: 0 };
    const clampedLat = clamp(targetLat, -1.48, 1.48);
    const clampedZoom = clamp(targetZoom, 0.55, 4.2);
    if (state.reducedMotion) {
      state.camera.lat = clampedLat;
      state.camera.lon = targetLon;
      state.camera.zoom = clampedZoom;
      state.flyAnim = null;
      drawOnce();
      return;
    }
    state.flyAnim = {
      startLat: state.camera.lat,
      startLon: state.camera.lon,
      startZoom: state.camera.zoom,
      targetLat: clampedLat,
      dLon: shortestAngleDelta(state.camera.lon, targetLon),
      targetZoom: clampedZoom,
      t: 0,
      duration
    };
  }

  function focusHit(bundle, hit, zoomIn = false) {
    if (!bundle || !hit) return;
    const proj = bundle.layout.projections[state.projectionKey];
    const vec =
      hit.kind === "macro"
        ? proj.macroVecs.get(hit.item.id)
        : proj.mesoVecs.get(hit.item.id);
    if (!vec) return;
    const targetZoom = zoomIn ? Math.max(state.camera.zoom, 1.85) : state.camera.zoom;
    flyTo(vec.lat, vec.lon, targetZoom, 0.55);
  }

  function openDossier(paneName, bundle, hit) {
    if (!hit || !bundle) {
      dossierEl.hidden = true;
      return;
    }
    const isMacro = hit.kind === "macro";
    const dsShort = bundle.data.manifest.dataset.short_label.toUpperCase();
    dossierKickerEl.textContent = isMacro
      ? `${dsShort} · MACRO CONTINENT`
      : `${dsShort} · MESO PROVINCE · ${shortTitle(hit.item.macro_id)}`;
    dossierTitleEl.textContent = isMacro ? shortTitle(hit.item.id) : hit.item.label;
    dossierBodyEl.innerHTML = renderDossierHTML(hit, bundle.data, shortTitle);
    dossierEl.hidden = false;
  }

  dossierBodyEl.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-jump-id]");
    if (!btn || !state.selected.bundle) return;
    const kind = btn.dataset.jumpKind;
    const id = btn.dataset.jumpId;
    const b = state.selected.bundle;
    const item = kind === "macro" ? b.data.macroById.get(id) : b.data.mesoById.get(id);
    if (!item) return;
    state.selected.hit = { kind, item };
    openDossier(state.selected.pane, b, state.selected.hit);
    focusHit(b, state.selected.hit, false);
    updateChromeText();
    drawOnce();
  });

  dossierCloseBtn.addEventListener("click", () => {
    state.selected = { pane: null, bundle: null, hit: null };
    dossierEl.hidden = true;
    updateChromeText();
    drawOnce();
  });

  document.querySelectorAll("[data-dataset]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const nextMode = btn.dataset.dataset;
      if (nextMode === "compare") {
        await Promise.all([ensureBundle("original"), ensureBundle("grh-compact")]);
      } else {
        await ensureBundle(nextMode);
      }
      state.datasetMode = nextMode;
      state.hovered = { pane: null, hit: null };
      state.selected = { pane: null, bundle: null, hit: null };
      dossierEl.hidden = true;
      syncToolbarPressed();
      updateChromeText();
      resize();
      statusEl.textContent = `Switched globe dataset view to ${nextMode}`;
    });
  });

  document.querySelectorAll("[data-style]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.styleKey = btn.dataset.style;
      syncToolbarPressed();
      statusEl.textContent = `Globe surface style set to ${state.styleKey}`;
      drawOnce();
    });
  });

  document.querySelectorAll("[data-proj]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.projectionKey = btn.dataset.proj;
      syncToolbarPressed();
      updateChromeText();
      if (state.selected.hit && state.selected.bundle) {
        focusHit(state.selected.bundle, state.selected.hit, false);
      }
      statusEl.textContent = `Spherical projection changed to ${state.projectionKey}`;
      drawOnce();
    });
  });

  document.querySelectorAll("[data-layer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.layer;
      state.layers[key] = !state.layers[key];
      btn.setAttribute("aria-pressed", String(state.layers[key]));
      statusEl.textContent = `${key} layer ${state.layers[key] ? "shown" : "hidden"}`;
      drawOnce();
    });
  });

  btnSpin.addEventListener("click", () => {
    state.autoSpin = !state.autoSpin;
    btnSpin.setAttribute("aria-pressed", String(state.autoSpin));
    statusEl.textContent = `Auto-spin ${state.autoSpin ? "enabled" : "paused"}`;
  });

  btnView.addEventListener("click", () => {
    state.viewIdx = (state.viewIdx + 1) % VIEW_PRESETS.length;
    const v = VIEW_PRESETS[state.viewIdx];
    btnView.textContent = v.label;
    flyTo(v.lat, v.lon, v.zoom, 0.55);
    statusEl.textContent = `Camera ${v.label}`;
  });

  btnRelief.addEventListener("click", () => {
    state.reliefIdx = (state.reliefIdx + 1) % RELIEF_PRESETS.length;
    const r = RELIEF_PRESETS[state.reliefIdx];
    btnRelief.textContent = r.label;
    statusEl.textContent = r.label;
    drawOnce();
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    state.viewIdx = 0;
    state.reliefIdx = 0;
    btnView.textContent = VIEW_PRESETS[0].label;
    btnRelief.textContent = RELIEF_PRESETS[0].label;
    flyTo(VIEW_PRESETS[0].lat, VIEW_PRESETS[0].lon, VIEW_PRESETS[0].zoom, 0.45);
    statusEl.textContent = "Globe camera reset";
  });

  document.getElementById("btn-export").addEventListener("click", () => {
    drawOnce();
    const expW = 2400;
    const expH = 1500;
    const off = document.createElement("canvas");
    off.width = expW;
    off.height = expH;
    const octx = off.getContext("2d");
    const pal = getMonochromePalette();
    const { left, right } = activeBundles();
    const isCmp = state.datasetMode === "compare" && right;
    const reliefMultiplier = RELIEF_PRESETS[state.reliefIdx].mul;

    octx.fillStyle = pal.paper;
    octx.fillRect(0, 0, expW, expH);

    const exportPane = (glCanvas, paneW, paneH, bundle, hoveredHit, selectedHit, offsetX, outW) => {
      octx.save();
      octx.beginPath();
      octx.rect(offsetX, 0, outW, expH);
      octx.clip();
      octx.translate(offsetX, 0);

      const scaleFactor = Math.min(outW, expH) / Math.max(1, Math.min(paneW, paneH));
      const drawW = paneW * scaleFactor;
      const drawH = paneH * scaleFactor;
      if (glCanvas.width > 0 && glCanvas.height > 0) {
        octx.drawImage(glCanvas, (outW - drawW) * 0.5, (expH - drawH) * 0.545, drawW, drawH);
      }

      const expFrame = createGlobeFrame(outW, expH, state.camera);
      renderGlobeOverlay(octx, outW, expH, expFrame, {
        bundle,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        camera: state.camera,
        reliefMultiplier,
        hovered: hoveredHit,
        selected: selectedHit,
        animTime: 0,
        reducedMotion: true,
        isSplitPane: isCmp,
        pal
      });
      octx.restore();
    };

    if (isCmp) {
      exportPane(glCanvasLeft, dims.leftW, dims.leftH, left, null, null, 0, expW / 2);
      exportPane(glCanvasRight, dims.rightW, dims.rightH, right, null, null, expW / 2, expW / 2);
      octx.strokeStyle = pal.inkSoft;
      octx.lineWidth = 2;
      octx.beginPath();
      octx.moveTo(expW / 2, 0);
      octx.lineTo(expW / 2, expH);
      octx.stroke();
    } else if (left) {
      exportPane(glCanvasLeft, dims.leftW, dims.leftH, left, null, null, 0, expW);
    }

    octx.fillStyle = isDarkSchemeActive() ? "#f3f2ee" : "#0d0d0d";
    octx.font = `600 26px "Iowan Old Style", Georgia, serif`;
    octx.fillText(
      `RIEMANN-SPACE · PLATE 05 · ${state.datasetMode.toUpperCase()} (${state.styleKey.toUpperCase()})`,
      52,
      64
    );

    const a = document.createElement("a");
    a.download = `plate-05-riemann-globe-${state.datasetMode}-${state.styleKey}.png`;
    a.href = off.toDataURL("image/png");
    a.click();
    statusEl.textContent = "Exported PNG globe";
  });

  wireThemeToggle(document.getElementById("btn-theme"), statusEl, () => drawOnce());

  let draggingAny = false;
  function bindCanvasEvents(canvasEl, paneName) {
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let startLon = 0;
    let startLat = 0;
    let lastMoveTime = 0;
    let lastDx = 0;
    let lastDy = 0;

    canvasEl.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      dragging = true;
      draggingAny = true;
      moved = false;
      state.flyAnim = null;
      state.velocity = { lon: 0, lat: 0 };
      startX = ev.clientX;
      startY = ev.clientY;
      startLon = state.camera.lon;
      startLat = state.camera.lat;
      lastMoveTime = performance.now();
      lastDx = 0;
      lastDy = 0;
      canvasEl.classList.add("is-dragging");
      canvasEl.setPointerCapture(ev.pointerId);
    });

    canvasEl.addEventListener("pointermove", (ev) => {
      const { left, right } = activeBundles();
      const bundle = paneName === "right" ? right : left;
      const paneW = paneName === "right" ? dims.rightW : dims.leftW;
      const paneH = paneName === "right" ? dims.rightH : dims.leftH;

      if (dragging) {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.hypot(dx, dy) > 4) moved = true;

        const sens = 0.0055 / Math.sqrt(Math.max(0.5, state.camera.zoom));
        const nextLon = startLon - dx * sens;
        const nextLat = clamp(startLat + dy * sens, -1.48, 1.48);

        const now = performance.now();
        const dt = Math.max(0.004, (now - lastMoveTime) / 1000);
        const stepLon = nextLon - state.camera.lon;
        const stepLat = nextLat - state.camera.lat;
        lastDx = clamp(stepLon / dt, -5, 5);
        lastDy = clamp(stepLat / dt, -4, 4);
        lastMoveTime = now;

        state.camera.lon = nextLon;
        state.camera.lat = nextLat;
        drawOnce();
        return;
      }

      if (!bundle) return;
      const rect = canvasEl.getBoundingClientRect();
      const frame = createGlobeFrame(paneW, paneH, state.camera);
      const hit = hitTestGlobe(ev.clientX - rect.left, ev.clientY - rect.top, frame, {
        bundle,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        reliefMultiplier: RELIEF_PRESETS[state.reliefIdx].mul
      });

      const prevKey = state.hovered.hit
        ? `${state.hovered.pane}:${state.hovered.hit.kind}:${state.hovered.hit.item.id}`
        : null;
      const nextKey = hit ? `${paneName}:${hit.kind}:${hit.item.id}` : null;
      if (prevKey !== nextKey) {
        state.hovered = { pane: hit ? paneName : null, hit };
        canvasEl.classList.toggle("is-hovering", Boolean(hit));
        updateChromeText();
        drawOnce();
      }
    });

    canvasEl.addEventListener("pointerup", (ev) => {
      if (!dragging) return;
      dragging = false;
      draggingAny = false;
      canvasEl.classList.remove("is-dragging");

      if (moved) {
        const elapsed = (performance.now() - lastMoveTime) / 1000;
        if (elapsed < 0.09 && !state.reducedMotion) {
          state.velocity = { lon: lastDx * 0.55, lat: lastDy * 0.55 };
        }
        return;
      }

      const { left, right } = activeBundles();
      const bundle = paneName === "right" ? right : left;
      if (!bundle) return;
      const rect = canvasEl.getBoundingClientRect();
      const paneW = paneName === "right" ? dims.rightW : dims.leftW;
      const paneH = paneName === "right" ? dims.rightH : dims.leftH;
      const frame = createGlobeFrame(paneW, paneH, state.camera);
      const hit = hitTestGlobe(ev.clientX - rect.left, ev.clientY - rect.top, frame, {
        bundle,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        reliefMultiplier: RELIEF_PRESETS[state.reliefIdx].mul
      });

      state.selected = hit ? { pane: paneName, bundle, hit } : { pane: null, bundle: null, hit: null };
      openDossier(paneName, bundle, hit);
      if (hit) focusHit(bundle, hit, false);
      updateChromeText();
      drawOnce();
    });

    canvasEl.addEventListener("dblclick", (ev) => {
      const { left, right } = activeBundles();
      const bundle = paneName === "right" ? right : left;
      if (!bundle) return;
      const rect = canvasEl.getBoundingClientRect();
      const paneW = paneName === "right" ? dims.rightW : dims.leftW;
      const paneH = paneName === "right" ? dims.rightH : dims.leftH;
      const frame = createGlobeFrame(paneW, paneH, state.camera);
      const hit = hitTestGlobe(ev.clientX - rect.left, ev.clientY - rect.top, frame, {
        bundle,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        reliefMultiplier: RELIEF_PRESETS[state.reliefIdx].mul
      });
      if (hit) {
        state.selected = { pane: paneName, bundle, hit };
        openDossier(paneName, bundle, hit);
        focusHit(bundle, hit, true);
        updateChromeText();
      }
    });

    canvasEl.addEventListener(
      "wheel",
      (ev) => {
        ev.preventDefault();
        state.flyAnim = null;
        const factor = ev.deltaY < 0 ? 1.1 : 1 / 1.1;
        state.camera.zoom = clamp(state.camera.zoom * factor, 0.55, 4.2);
        drawOnce();
      },
      { passive: false }
    );
  }

  bindCanvasEvents(canvasLeft, "left");
  bindCanvasEvents(canvasRight, "right");

  window.addEventListener("keydown", (ev) => {
    if (document.querySelector("dialog[open]")) return;
    if (document.activeElement?.closest("#map-toolbar")) return;
    if (ev.key === "Escape" && state.selected.hit) {
      state.selected = { pane: null, bundle: null, hit: null };
      dossierEl.hidden = true;
      updateChromeText();
      drawOnce();
    } else if (ev.key === "0") {
      state.viewIdx = 0;
      btnView.textContent = VIEW_PRESETS[0].label;
      flyTo(VIEW_PRESETS[0].lat, VIEW_PRESETS[0].lon, VIEW_PRESETS[0].zoom, 0.45);
    } else if (ev.key === "=" || ev.key === "+") {
      state.camera.zoom = clamp(state.camera.zoom * 1.16, 0.55, 4.2);
      drawOnce();
    } else if (ev.key === "-") {
      state.camera.zoom = clamp(state.camera.zoom / 1.16, 0.55, 4.2);
      drawOnce();
    } else if (ev.key === "ArrowLeft") {
      state.camera.lon -= 0.09;
      drawOnce();
    } else if (ev.key === "ArrowRight") {
      state.camera.lon += 0.09;
      drawOnce();
    } else if (ev.key === "ArrowUp") {
      state.camera.lat = clamp(state.camera.lat + 0.07, -1.48, 1.48);
      drawOnce();
    } else if (ev.key === "ArrowDown") {
      state.camera.lat = clamp(state.camera.lat - 0.07, -1.48, 1.48);
      drawOnce();
    }
  });

  let rafId = null;
  let lastTs = performance.now();
  let paused = false;

  function tick(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    state.animTime += dt;

    if (state.flyAnim) {
      const f = state.flyAnim;
      f.t = Math.min(1, f.t + dt / f.duration);
      const ease = 1 - Math.pow(1 - f.t, 3);
      state.camera.lat = f.startLat + (f.targetLat - f.startLat) * ease;
      state.camera.lon = f.startLon + f.dLon * ease;
      state.camera.zoom = f.startZoom + (f.targetZoom - f.startZoom) * ease;
      if (f.t >= 1) state.flyAnim = null;
    } else if (!draggingAny) {
      if (Math.abs(state.velocity.lon) > 0.002 || Math.abs(state.velocity.lat) > 0.002) {
        state.camera.lon += state.velocity.lon * dt;
        state.camera.lat = clamp(state.camera.lat + state.velocity.lat * dt, -1.48, 1.48);
        const decay = Math.exp(-dt * 6.5);
        state.velocity.lon *= decay;
        state.velocity.lat *= decay;
      } else if (state.autoSpin) {
        state.camera.lon += dt * 0.14;
      }
    }

    drawOnce();
    rafId = requestAnimationFrame(tick);
  }

  function syncLoop() {
    if (state.reducedMotion || paused) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      return;
    }
    if (rafId === null) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  installBackgroundPause(mapStage, (isPaused) => {
    paused = isPaused;
    syncLoop();
  });

  reducedMotionQuery.addEventListener("change", () => {
    state.reducedMotion = reducedMotionQuery.matches;
    syncLoop();
    if (state.reducedMotion) drawOnce();
  });

  window.addEventListener("resize", resize);
  updateChromeText();
  resize();
  syncLoop();
}

init();
