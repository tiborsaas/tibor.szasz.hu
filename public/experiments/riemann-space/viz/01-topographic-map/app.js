// Plate 01: Multi-dataset & synchronized side-by-side 2D Topographic Map controller.

import {
  initDialogControls,
  installBackgroundPause,
  installToolbarFocusFallback,
  isDarkSchemeActive,
  wireThemeToggle
} from "../shared/chrome.js";
import { REASONING_LABELS, loadProofDataset, renderDossierHTML } from "../shared/data.js";
import { buildAllProjections, dominantTrait, shortTitle } from "../shared/layout.js";
import { WORLD_BOUNDS, createTerrainModel } from "../shared/terrain.js";
import { renderMap } from "./renderer.js";

initDialogControls();

async function loadBundle(datasetId) {
  const data = await loadProofDataset(datasetId, "../../datasets");
  const layout = buildAllProjections(data);
  const maxDepth = data.manifest.totals.max_topo_depth || 202;
  const contourCaches = {
    watershed: createTerrainModel(
      data.macroNodes,
      data.mesoNodes,
      layout.projections.watershed,
      layout.radii,
      maxDepth
    ).buildContourCache(224, 136),
    summit: createTerrainModel(
      data.macroNodes,
      data.mesoNodes,
      layout.projections.summit,
      layout.radii,
      maxDepth
    ).buildContourCache(224, 136)
  };
  return { data, layout, contourCaches };
}

async function init() {
  const mapStage = document.getElementById("map-stage");
  const paneLeft = document.getElementById("pane-left");
  const paneRight = document.getElementById("pane-right");
  const canvasLeft = document.getElementById("proof-map-left");
  const canvasRight = document.getElementById("proof-map-right");
  const badgeLeft = document.getElementById("badge-left");
  const badgeRight = document.getElementById("badge-right");
  const ctxLeft = canvasLeft.getContext("2d");
  const ctxRight = canvasRight.getContext("2d");

  const telemetryEl = document.getElementById("telemetry-line");
  const cartoucheTitleEl = document.getElementById("cartouche-title");
  const cartoucheMetaEl = document.getElementById("cartouche-meta");
  const scaleLabelEl = document.getElementById("scale-label");
  const zoomReadoutEl = document.getElementById("zoom-readout");
  const statusEl = document.getElementById("toolbar-status");
  const toolbarEl = document.getElementById("map-toolbar");
  const dossierEl = document.getElementById("dossier");
  const dossierKickerEl = document.getElementById("dossier-kicker");
  const dossierTitleEl = document.getElementById("dossier-title");
  const dossierBodyEl = document.getElementById("dossier-body");
  const dossierCloseBtn = document.getElementById("dossier-close");

  installToolbarFocusFallback(toolbarEl);

  const urlParams = new URLSearchParams(location.search);
  const qDs = urlParams.get("dataset");
  const initDatasetMode =
    qDs === "grh-compact" || qDs === "compare" || qDs === "original" ? qDs : "original";
  const initProj = urlParams.get("view") === "summit" ? "summit" : "watershed";
  const initLabels = !["0", "false", "off"].includes((urlParams.get("labels") || "").toLowerCase());
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const bundles = new Map();
  async function ensureBundle(id) {
    if (!bundles.has(id)) bundles.set(id, await loadBundle(id));
    return bundles.get(id);
  }

  // Load initial dataset(s)
  if (initDatasetMode === "compare") {
    await Promise.all([ensureBundle("original"), ensureBundle("grh-compact")]);
  } else {
    await ensureBundle(initDatasetMode);
  }

  const state = {
    datasetMode: initDatasetMode,
    projectionKey: initProj,
    layers: {
      contours: true,
      rivers: true,
      meso: true,
      spine: true,
      textures: true,
      labels: initLabels
    },
    camera: { zoom: 1.0, panX: 0, panY: 0 },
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
    } else if (isCmp && left && right) {
      const lt = left.data.manifest.totals;
      const rt = right.data.manifest.totals;
      telemetryEl.textContent = `Compare: ${lt.modules.toLocaleString()} vs ${rt.modules.toLocaleString()} modules (${(lt.code_loc / Math.max(1, rt.code_loc)).toFixed(0)}× code compression)`;
    } else if (left) {
      const t = left.data.manifest.totals;
      telemetryEl.textContent = `${t.modules.toLocaleString()} modules · ${t.theorem_lemma.toLocaleString()} theorems · ${t.internal_imports.toLocaleString()} dependency streams`;
    }

    if (isCmp && left && right) {
      cartoucheTitleEl.textContent = "PLATE 01 · COMPARATIVE 2D TOPOGRAPHY";
      cartoucheMetaEl.textContent = `ORIGINAL (${left.data.manifest.totals.modules.toLocaleString()}) vs COMPACT (${right.data.manifest.totals.modules.toLocaleString()})`;
      scaleLabelEl.textContent = "NORMALIZED ELEVATION 0 → 100%";
    } else if (left) {
      const t = left.data.manifest.totals;
      const cc = left.data.manifest.component_counts;
      cartoucheTitleEl.textContent = `PLATE 01 · ${left.data.manifest.dataset.short_label.toUpperCase()} TOPOGRAPHY`;
      cartoucheMetaEl.textContent = `${cc.macro_components} CONTINENTS · ${cc.meso_components} PROVINCES · ${t.code_loc.toLocaleString()} CODE LOC`;
      scaleLabelEl.textContent = `ELEVATION 0 → ${t.max_topo_depth} LAYERS`;
    }
  }

  function drawOnce() {
    const { left, right } = activeBundles();
    const isCmp = state.datasetMode === "compare";

    if (left) {
      ctxLeft.save();
      ctxLeft.setTransform(dims.dpr, 0, 0, dims.dpr, 0, 0);
      renderMap(ctxLeft, dims.leftW, dims.leftH, {
        bundle: left,
        projectionKey: state.projectionKey,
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
      renderMap(ctxRight, dims.rightW, dims.rightH, {
        bundle: right,
        projectionKey: state.projectionKey,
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

    zoomReadoutEl.textContent = `${state.camera.zoom.toFixed(2)}×`;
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

  function screenToWorld(sx, sy, paneW, paneH) {
    const worldW = WORLD_BOUNDS.xmax - WORLD_BOUNDS.xmin;
    const worldH = WORLD_BOUNDS.ymax - WORLD_BOUNDS.ymin;
    const fitScale = Math.min((paneW * 0.92) / worldW, (paneH * 0.84) / worldH);
    const scale = fitScale * state.camera.zoom;
    const cxScreen = paneW * 0.5 + state.camera.panX;
    const cyScreen = paneH * 0.5 + state.camera.panY;
    return {
      wx: (sx - cxScreen) / scale,
      wy: (sy - cyScreen) / scale,
      scale
    };
  }

  function hitTestPane(paneName, localX, localY) {
    const { left, right } = activeBundles();
    const bundle = paneName === "right" ? right : left;
    if (!bundle) return null;
    const paneW = paneName === "right" ? dims.rightW : dims.leftW;
    const paneH = paneName === "right" ? dims.rightH : dims.leftH;
    const { wx, wy, scale } = screenToWorld(localX, localY, paneW, paneH);
    const proj = bundle.layout.projections[state.projectionKey];

    if (state.layers.meso) {
      let bestMeso = null;
      let bestDist = Infinity;
      const hitThresholdWorld = 9 / scale;
      for (const m of bundle.data.mesoNodes) {
        const mp = proj.mesoPos.get(m.id);
        if (!mp) continue;
        const d = Math.hypot(wx - mp.x, wy - mp.y);
        if (d < hitThresholdWorld && d < bestDist) {
          bestDist = d;
          bestMeso = m;
        }
      }
      if (bestMeso) return { kind: "meso", item: bestMeso };
    }

    let bestMacro = null;
    let bestNorm = Infinity;
    for (const n of bundle.data.macroNodes) {
      const mp = proj.macroPos.get(n.id);
      const r = bundle.layout.radii.get(n.id);
      if (!mp) continue;
      const d = Math.hypot(wx - mp.x, wy - mp.y);
      const norm = d / Math.max(r, 0.045);
      if (norm <= 1.05 && norm < bestNorm) {
        bestNorm = norm;
        bestMacro = n;
      }
    }
    if (bestMacro) return { kind: "macro", item: bestMacro };
    return null;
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
      statusEl.textContent = `Switched dataset view to ${nextMode}`;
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

  document.getElementById("btn-reset").addEventListener("click", () => {
    state.camera = { zoom: 1.0, panX: 0, panY: 0 };
    statusEl.textContent = "Map view reset";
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
      renderMap(octx, expW / 2, expH, {
        bundle: left,
        projectionKey: state.projectionKey,
        layers: state.layers,
        camera: { zoom: 1.0, panX: 0, panY: 0 },
        hovered: null,
        selected: null,
        animTime: 0,
        reducedMotion: true,
        isSplitPane: true
      });
      octx.restore();
      octx.save();
      octx.translate(expW / 2, 0);
      renderMap(octx, expW / 2, expH, {
        bundle: right,
        projectionKey: state.projectionKey,
        layers: state.layers,
        camera: { zoom: 1.0, panX: 0, panY: 0 },
        hovered: null,
        selected: null,
        animTime: 0,
        reducedMotion: true,
        isSplitPane: true
      });
      octx.restore();
    } else if (left) {
      renderMap(octx, expW, expH, {
        bundle: left,
        projectionKey: state.projectionKey,
        layers: state.layers,
        camera: { zoom: 1.0, panX: 0, panY: 0 },
        hovered: null,
        selected: null,
        animTime: 0,
        reducedMotion: true,
        isSplitPane: false
      });
    }

    octx.fillStyle = isDarkSchemeActive() ? "#f3f2ee" : "#0d0d0d";
    octx.font = `600 26px "Iowan Old Style", Georgia, serif`;
    octx.fillText(`RIEMANN-SPACE · PLATE 01 · ${state.datasetMode.toUpperCase()}`, 52, 64);

    const a = document.createElement("a");
    a.download = `plate-01-${state.datasetMode}-${state.projectionKey}.png`;
    a.href = off.toDataURL("image/png");
    a.click();
    statusEl.textContent = "Exported PNG map";
  });

  wireThemeToggle(document.getElementById("btn-theme"), statusEl, () => drawOnce());

  function bindCanvasEvents(canvasEl, paneName) {
    let dragging = false;
    let moved = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let panStartX = 0;
    let panStartY = 0;

    canvasEl.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      dragging = true;
      moved = false;
      dragStartX = ev.clientX;
      dragStartY = ev.clientY;
      panStartX = state.camera.panX;
      panStartY = state.camera.panY;
      canvasEl.classList.add("is-dragging");
      canvasEl.setPointerCapture(ev.pointerId);
    });

    canvasEl.addEventListener("pointermove", (ev) => {
      if (dragging) {
        const dx = ev.clientX - dragStartX;
        const dy = ev.clientY - dragStartY;
        if (Math.hypot(dx, dy) > 4) moved = true;
        state.camera.panX = panStartX + dx;
        state.camera.panY = panStartY + dy;
        drawOnce();
        return;
      }
      const rect = canvasEl.getBoundingClientRect();
      const hit = hitTestPane(paneName, ev.clientX - rect.left, ev.clientY - rect.top);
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
      canvasEl.classList.remove("is-dragging");
      if (!moved) {
        const rect = canvasEl.getBoundingClientRect();
        const hit = hitTestPane(paneName, ev.clientX - rect.left, ev.clientY - rect.top);
        const { left, right } = activeBundles();
        const bundle = paneName === "right" ? right : left;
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
        const rect = canvasEl.getBoundingClientRect();
        const localX = ev.clientX - rect.left;
        const localY = ev.clientY - rect.top;
        const paneW = paneName === "right" ? dims.rightW : dims.leftW;
        const paneH = paneName === "right" ? dims.rightH : dims.leftH;
        const factor = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
        const nextZoom = Math.max(0.6, Math.min(10.0, state.camera.zoom * factor));
        const actualFactor = nextZoom / state.camera.zoom;
        const cx = paneW * 0.5 + state.camera.panX;
        const cy = paneH * 0.5 + state.camera.panY;
        state.camera.panX += (cx - localX) * (actualFactor - 1);
        state.camera.panY += (cy - localY) * (actualFactor - 1);
        state.camera.zoom = nextZoom;
        drawOnce();
      },
      { passive: false }
    );
  }

  bindCanvasEvents(canvasLeft, "left");
  bindCanvasEvents(canvasRight, "right");

  window.addEventListener("keydown", (ev) => {
    if (document.querySelector("dialog[open]")) return;
    if (ev.key === "Escape" && state.selected.hit) {
      state.selected = { pane: null, bundle: null, hit: null };
      dossierEl.hidden = true;
      updateChromeText();
      drawOnce();
    } else if (ev.key === "0") {
      state.camera = { zoom: 1.0, panX: 0, panY: 0 };
      drawOnce();
    } else if (ev.key === "=" || ev.key === "+") {
      state.camera.zoom = Math.min(10.0, state.camera.zoom * 1.2);
      drawOnce();
    } else if (ev.key === "-") {
      state.camera.zoom = Math.max(0.6, state.camera.zoom / 1.2);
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
