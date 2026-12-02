// Plate 02: Multi-dataset & lockstep comparative Sculpted 3D Relief Map controller.

import {
  initDialogControls,
  installBackgroundPause,
  installToolbarFocusFallback,
  isDarkSchemeActive,
  wireThemeToggle
} from "../shared/chrome.js";
import { REASONING_LABELS, loadProofDataset, renderDossierHTML } from "../shared/data.js";
import { buildAllProjections, dominantTrait, shortTitle } from "../shared/layout.js";
import { createTerrainModel } from "../shared/terrain.js";
import { hitTest3D, renderScene3D } from "./scene3d.js";

initDialogControls();

const TILT_PRESETS = [
  { label: "Tilt 36°", pitch: 0.63 },
  { label: "Tilt 20°", pitch: 0.35 },
  { label: "Tilt 76°", pitch: 1.33 }
];

const RELIEF_PRESETS = [
  { label: "Relief 1.0×", scale: 0.42 },
  { label: "Relief 1.5×", scale: 0.63 },
  { label: "Relief 2.0×", scale: 0.84 }
];

async function loadBundle3D(datasetId) {
  const data = await loadProofDataset(datasetId, "../../datasets");
  const layout = buildAllProjections(data);
  const maxDepth = data.manifest.totals.max_topo_depth || 202;
  const terrainModels = {
    watershed: createTerrainModel(
      data.macroNodes,
      data.mesoNodes,
      layout.projections.watershed,
      layout.radii,
      maxDepth
    ),
    summit: createTerrainModel(
      data.macroNodes,
      data.mesoNodes,
      layout.projections.summit,
      layout.radii,
      maxDepth
    )
  };
  const contourCaches = {
    watershed: terrainModels.watershed.buildContourCache(180, 110),
    summit: terrainModels.summit.buildContourCache(180, 110)
  };
  return { data, layout, terrainModels, contourCaches };
}

async function init() {
  const mapStage = document.getElementById("map-stage");
  const paneLeft = document.getElementById("pane-left");
  const paneRight = document.getElementById("pane-right");
  const canvasLeft = document.getElementById("proof-map-3d-left");
  const canvasRight = document.getElementById("proof-map-3d-right");
  const badgeLeft = document.getElementById("badge-left");
  const badgeRight = document.getElementById("badge-right");
  const ctxLeft = canvasLeft.getContext("2d");
  const ctxRight = canvasRight.getContext("2d");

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

  const btnTilt = document.getElementById("btn-tilt");
  const btnRelief = document.getElementById("btn-relief");
  const btnOrbit = document.getElementById("btn-orbit");

  installToolbarFocusFallback(toolbarEl);

  const urlParams = new URLSearchParams(location.search);
  const qDs = urlParams.get("dataset");
  const initDatasetMode =
    qDs === "grh-compact" || qDs === "compare" || qDs === "original" ? qDs : "original";
  const initProj = urlParams.get("view") === "summit" ? "summit" : "watershed";
  const qStyle = urlParams.get("style");
  const initStyle =
    qStyle === "mesh" || qStyle === "strata" || qStyle === "ridges" ? qStyle : "ridges";
  const qPitch = Number(urlParams.get("pitch"));
  const qYaw = Number(urlParams.get("yaw"));
  const initLabels = !["0", "false", "off"].includes((urlParams.get("labels") || "").toLowerCase());

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const bundles = new Map();
  async function ensureBundle(id) {
    if (!bundles.has(id)) bundles.set(id, await loadBundle3D(id));
    return bundles.get(id);
  }

  if (initDatasetMode === "compare") {
    await Promise.all([ensureBundle("original"), ensureBundle("grh-compact")]);
  } else {
    await ensureBundle(initDatasetMode);
  }

  const defaultCamera = () => ({
    yaw: Number.isFinite(qYaw) && urlParams.has("yaw") ? (qYaw * Math.PI) / 180 : -0.36,
    pitch:
      Number.isFinite(qPitch) && urlParams.has("pitch")
        ? Math.max(0.2, Math.min(1.48, (qPitch * Math.PI) / 180))
        : TILT_PRESETS[0].pitch,
    zoom: 1.0,
    panX: 0,
    panY: 0,
    reliefScale: RELIEF_PRESETS[0].scale
  });

  const state = {
    datasetMode: initDatasetMode,
    projectionKey: initProj,
    styleKey: initStyle,
    layers: {
      rivers: true,
      meso: true,
      spine: true,
      labels: initLabels
    },
    autoOrbit: false,
    tiltIdx: 0,
    reliefIdx: 0,
    camera: defaultCamera(),
    hovered: { pane: null, hit: null },
    selected: { pane: null, bundle: null, hit: null },
    animTime: 0,
    reducedMotion: reducedMotionQuery.matches
  };

  function syncToolbarPressed() {
    document.querySelectorAll("[data-dataset]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.dataset === state.datasetMode));
    });
    document.querySelectorAll("[data-proj]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.proj === state.projectionKey));
    });
    document.querySelectorAll("[data-style]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.style === state.styleKey));
    });
    document.querySelectorAll("[data-layer]").forEach((b) => {
      b.setAttribute("aria-pressed", String(Boolean(state.layers[b.dataset.layer])));
    });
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
      telemetryEl.textContent = "Lockstep 3D orbit: drag to rotate · Shift+drag to pan · scroll to zoom";
    } else {
      telemetryEl.textContent = "Drag to orbit · Shift+drag to pan · Scroll to zoom · Click peak to inspect";
    }

    if (isCmp && left && right) {
      cartoucheTitleEl.textContent = "PLATE 02 · COMPARATIVE 3D RELIEF";
      cartoucheMetaEl.textContent = `ORIGINAL (${left.data.manifest.totals.modules.toLocaleString()}) vs COMPACT (${right.data.manifest.totals.modules.toLocaleString()})`;
      scaleLabelEl.textContent = "NORMALIZED ALTITUDE 0 → 100%";
    } else if (left) {
      const t = left.data.manifest.totals;
      const cc = left.data.manifest.component_counts;
      cartoucheTitleEl.textContent = `PLATE 02 · ${left.data.manifest.dataset.short_label.toUpperCase()} 3D RELIEF`;
      cartoucheMetaEl.textContent = `${cc.macro_components} CONTINENTS · ${cc.meso_components} PROVINCES · ${t.code_loc.toLocaleString()} CODE LOC`;
      scaleLabelEl.textContent = `ALTITUDE 0 → ${t.max_topo_depth} LAYERS`;
    }
  }

  function drawOnce() {
    const { left, right } = activeBundles();
    const isCmp = state.datasetMode === "compare";

    if (left) {
      ctxLeft.save();
      ctxLeft.setTransform(dims.dpr, 0, 0, dims.dpr, 0, 0);
      renderScene3D(ctxLeft, dims.leftW, dims.leftH, {
        bundle: left,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        camera: state.camera,
        hovered: state.hovered.pane === "left" ? state.hovered.hit : null,
        selected: state.selected.pane === "left" ? state.selected.hit : null,
        animTime: state.animTime,
        reducedMotion: state.reducedMotion,
        isSplitPane: isCmp
      });
      ctxLeft.restore();
    }

    if (isCmp && right) {
      ctxRight.save();
      ctxRight.setTransform(dims.dpr, 0, 0, dims.dpr, 0, 0);
      renderScene3D(ctxRight, dims.rightW, dims.rightH, {
        bundle: right,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        camera: state.camera,
        hovered: state.hovered.pane === "right" ? state.hovered.hit : null,
        selected: state.selected.pane === "right" ? state.selected.hit : null,
        animTime: state.animTime,
        reducedMotion: state.reducedMotion,
        isSplitPane: true
      });
      ctxRight.restore();
    }

    const deg = Math.round((state.camera.pitch * 180) / Math.PI);
    cameraReadoutEl.textContent = `${deg}° · ${state.camera.zoom.toFixed(2)}×`;
  }

  function resize() {
    dims.dpr = Math.min(window.devicePixelRatio || 1, 2);
    dims.leftW = paneLeft.clientWidth || window.innerWidth;
    dims.leftH = paneLeft.clientHeight || window.innerHeight;
    canvasLeft.width = Math.round(dims.leftW * dims.dpr);
    canvasLeft.height = Math.round(dims.leftH * dims.dpr);

    if (state.datasetMode === "compare") {
      dims.rightW = paneRight.clientWidth || Math.floor(window.innerWidth / 2);
      dims.rightH = paneRight.clientHeight || window.innerHeight;
      canvasRight.width = Math.round(dims.rightW * dims.dpr);
      canvasRight.height = Math.round(dims.rightH * dims.dpr);
    }
    drawOnce();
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
      statusEl.textContent = `Switched 3D dataset view to ${nextMode}`;
    });
  });

  document.querySelectorAll("[data-style]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.styleKey = btn.dataset.style;
      syncToolbarPressed();
      statusEl.textContent = `3D terrain style set to ${state.styleKey}`;
      drawOnce();
    });
  });

  document.querySelectorAll("[data-proj]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.projectionKey = btn.dataset.proj;
      syncToolbarPressed();
      statusEl.textContent = `Projection changed to ${state.projectionKey}`;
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

  btnOrbit.addEventListener("click", () => {
    state.autoOrbit = !state.autoOrbit;
    btnOrbit.setAttribute("aria-pressed", String(state.autoOrbit));
    statusEl.textContent = `Turntable orbit ${state.autoOrbit ? "enabled" : "paused"}`;
  });

  btnTilt.addEventListener("click", () => {
    state.tiltIdx = (state.tiltIdx + 1) % TILT_PRESETS.length;
    const p = TILT_PRESETS[state.tiltIdx];
    state.camera.pitch = p.pitch;
    btnTilt.textContent = p.label;
    statusEl.textContent = `Camera ${p.label}`;
    drawOnce();
  });

  btnRelief.addEventListener("click", () => {
    state.reliefIdx = (state.reliefIdx + 1) % RELIEF_PRESETS.length;
    const r = RELIEF_PRESETS[state.reliefIdx];
    state.camera.reliefScale = r.scale;
    btnRelief.textContent = r.label;
    statusEl.textContent = r.label;
    drawOnce();
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    state.tiltIdx = 0;
    state.reliefIdx = 0;
    btnTilt.textContent = TILT_PRESETS[0].label;
    btnRelief.textContent = RELIEF_PRESETS[0].label;
    state.camera = defaultCamera();
    statusEl.textContent = "3D camera reset";
    drawOnce();
  });

  document.getElementById("btn-export").addEventListener("click", () => {
    const expW = 2400;
    const expH = 1500;
    const off = document.createElement("canvas");
    off.width = expW;
    off.height = expH;
    const octx = off.getContext("2d");
    const { left, right } = activeBundles();
    const isCmp = state.datasetMode === "compare" && right;

    if (isCmp) {
      octx.save();
      renderScene3D(octx, expW / 2, expH, {
        bundle: left,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        camera: state.camera,
        hovered: null,
        selected: null,
        animTime: 0,
        reducedMotion: true,
        isSplitPane: true
      });
      octx.restore();
      octx.save();
      octx.translate(expW / 2, 0);
      renderScene3D(octx, expW / 2, expH, {
        bundle: right,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        camera: state.camera,
        hovered: null,
        selected: null,
        animTime: 0,
        reducedMotion: true,
        isSplitPane: true
      });
      octx.restore();
    } else if (left) {
      renderScene3D(octx, expW, expH, {
        bundle: left,
        projectionKey: state.projectionKey,
        styleKey: state.styleKey,
        layers: state.layers,
        camera: state.camera,
        hovered: null,
        selected: null,
        animTime: 0,
        reducedMotion: true,
        isSplitPane: false
      });
    }

    octx.fillStyle = isDarkSchemeActive() ? "#f3f2ee" : "#0d0d0d";
    octx.font = `600 26px "Iowan Old Style", Georgia, serif`;
    octx.fillText(`RIEMANN-SPACE · PLATE 02 · ${state.datasetMode.toUpperCase()} (${state.styleKey.toUpperCase()})`, 52, 64);

    const a = document.createElement("a");
    a.download = `plate-02-relief-3d-${state.datasetMode}-${state.styleKey}.png`;
    a.href = off.toDataURL("image/png");
    a.click();
    statusEl.textContent = "Exported 3D PNG map";
  });

  wireThemeToggle(document.getElementById("btn-theme"), statusEl, () => drawOnce());

  let draggingAny = false;
  function bindCanvasEvents(canvasEl, paneName) {
    let dragging = false;
    let dragMode = "orbit";
    let moved = false;
    let startX = 0;
    let startY = 0;
    let startYaw = 0;
    let startPitch = 0;
    let startPanX = 0;
    let startPanY = 0;

    canvasEl.addEventListener("contextmenu", (ev) => ev.preventDefault());

    canvasEl.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 && ev.button !== 2) return;
      dragging = true;
      draggingAny = true;
      moved = false;
      dragMode = ev.button === 2 || ev.shiftKey ? "pan" : "orbit";
      startX = ev.clientX;
      startY = ev.clientY;
      startYaw = state.camera.yaw;
      startPitch = state.camera.pitch;
      startPanX = state.camera.panX;
      startPanY = state.camera.panY;
      canvasEl.classList.add("is-dragging");
      canvasEl.setPointerCapture(ev.pointerId);
    });

    canvasEl.addEventListener("pointermove", (ev) => {
      if (dragging) {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.hypot(dx, dy) > 4) moved = true;
        if (dragMode === "pan") {
          state.camera.panX = startPanX + dx;
          state.camera.panY = startPanY + dy;
        } else {
          state.camera.yaw = startYaw - dx * 0.0065;
          state.camera.pitch = Math.max(0.20, Math.min(1.48, startPitch + dy * 0.0055));
        }
        drawOnce();
        return;
      }

      const { left, right } = activeBundles();
      const bundle = paneName === "right" ? right : left;
      if (!bundle) return;
      const rect = canvasEl.getBoundingClientRect();
      const paneW = paneName === "right" ? dims.rightW : dims.leftW;
      const paneH = paneName === "right" ? dims.rightH : dims.leftH;
      const hit = hitTest3D(ev.clientX - rect.left, ev.clientY - rect.top, paneW, paneH, {
        bundle,
        projectionKey: state.projectionKey,
        layers: state.layers,
        camera: state.camera
      });

      const prevKey = state.hovered.hit ? `${state.hovered.pane}:${state.hovered.hit.kind}:${state.hovered.hit.item.id}` : null;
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
      if (!moved && ev.button === 0) {
        const { left, right } = activeBundles();
        const bundle = paneName === "right" ? right : left;
        if (!bundle) return;
        const rect = canvasEl.getBoundingClientRect();
        const paneW = paneName === "right" ? dims.rightW : dims.leftW;
        const paneH = paneName === "right" ? dims.rightH : dims.leftH;
        const hit = hitTest3D(ev.clientX - rect.left, ev.clientY - rect.top, paneW, paneH, {
          bundle,
          projectionKey: state.projectionKey,
          layers: state.layers,
          camera: state.camera
        });
        state.selected = hit ? { pane: paneName, bundle, hit } : { pane: null, bundle: null, hit: null };
        openDossier(paneName, bundle, hit);
        updateChromeText();
        drawOnce();
      }
    });

    canvasEl.addEventListener(
      "wheel",
      (ev) => {
        ev.preventDefault();
        const factor = ev.deltaY < 0 ? 1.10 : 1 / 1.10;
        state.camera.zoom = Math.max(0.55, Math.min(4.5, state.camera.zoom * factor));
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
      state.camera = defaultCamera();
      drawOnce();
    } else if (ev.key === "=" || ev.key === "+") {
      state.camera.zoom = Math.min(4.5, state.camera.zoom * 1.16);
      drawOnce();
    } else if (ev.key === "-") {
      state.camera.zoom = Math.max(0.55, state.camera.zoom / 1.16);
      drawOnce();
    } else if (ev.key === "ArrowLeft") {
      state.camera.yaw += 0.08;
      drawOnce();
    } else if (ev.key === "ArrowRight") {
      state.camera.yaw -= 0.08;
      drawOnce();
    } else if (ev.key === "ArrowUp") {
      state.camera.pitch = Math.min(1.48, state.camera.pitch + 0.06);
      drawOnce();
    } else if (ev.key === "ArrowDown") {
      state.camera.pitch = Math.max(0.20, state.camera.pitch - 0.06);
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
    if (state.autoOrbit && !draggingAny) {
      state.camera.yaw += dt * 0.14;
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
