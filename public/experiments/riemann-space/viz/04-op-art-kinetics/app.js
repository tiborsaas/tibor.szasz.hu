// Plate 04 controller: dataset choice, step sequence, canvas sizing, pointer focus, motion loop.
//
// Each dataset is its own sequence: one fullscreen block per macro (depth order), then the
// full board as the final step. On a block step, the bands below/above the block are the
// macros it imports from / that import it; clicking a band segment opens that block.
// On the board, hovering a tile lights it and its connections; clicking opens it.

import { installToolbarFocusFallback, isDarkSchemeActive, installBackgroundPause, wireThemeToggle } from "../shared/chrome.js";
import { loadModel } from "./model.js";
import { layoutPanel, layoutBlock, hitTest } from "./layout.js";
import { createRenderer } from "./renderer.js";

const DATA_BASE = "../../datasets";
const DATASETS = ["original", "grh-compact"];

// CSS px; scaled by devicePixelRatio.
const MARGIN = 24;
const GUTTER = 8;
const MESO_GAP = 2;
const BLOCK_MARGIN = 32;
const BAND = 44;
const BAND_GAP = 14;
const SEG_GAP = 4;
const DIM = 0.22;

const stageEl = document.getElementById("op-stage");
const canvas = document.getElementById("op-canvas");
const statusEl = document.getElementById("toolbar-status");
const captionEl = document.getElementById("op-caption");
const markersEl = document.getElementById("op-markers");
const prevBtn = document.getElementById("btn-prev");
const nextBtn = document.getElementById("btn-next");
const motionBtn = document.getElementById("btn-motion");
const themeBtn = document.getElementById("btn-theme");
const exportBtn = document.getElementById("btn-export");

const state = {
  datasetId: "original",
  model: null,
  board: null,
  layout: null,
  step: 0,
  hover: -1, // macro under the pointer on the board
  playing: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  hidden: false,
  time: 0,
  lastTs: null,
  rafId: 0,
  dpr: 1
};

const renderer = createRenderer(canvas);

function announce(msg) {
  statusEl.textContent = msg;
}

// ---- steps ----------------------------------------------------------------

const boardStep = () => state.model.macros.length;
const onBoard = () => state.step === boardStep();
const px = (v) => v * state.dpr;

function names(links) {
  return links.map((l) => state.model.macros[l.macro].title).join(", ") || "none";
}

function captionLines() {
  const { model, step } = state;
  const n = model.macros.length;
  if (onBoard()) {
    return {
      meta: `${model.label} · full board · ${n} blocks`,
      title: "Full board",
      links: ["Hover a block to light its imports and consumers · click to open it"]
    };
  }
  const m = model.macros[step];
  const pad = (k) => String(k).padStart(String(n).length, "0");
  return {
    meta: `${model.label} · ${pad(step + 1)} / ${n} · ${m.mesos.length} cells · ${m.trait}`,
    title: m.title,
    links: [`↑ imported by  ${names(m.feeds)}`, `↓ imports  ${names(m.imports)}`]
  };
}

function renderCaption() {
  const { meta, title, links } = captionLines();
  const line = (cls, text) => {
    const el = document.createElement("span");
    el.className = cls;
    el.textContent = text;
    el.title = text;
    return el;
  };
  captionEl.replaceChildren(
    line("op-caption-meta", meta),
    line("op-caption-title", title),
    ...links.map((t) => line("op-caption-links", t))
  );
}

function buildMarkers() {
  markersEl.replaceChildren(
    ...Array.from({ length: boardStep() + 1 }, (_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = i === boardStep() ? "op-marker is-board" : "op-marker";
      b.setAttribute("aria-label", i === boardStep() ? "Full board" : state.model.macros[i].title);
      b.addEventListener("click", () => setStep(i));
      return b;
    })
  );
}

function syncStepControls() {
  markersEl.querySelectorAll(".op-marker").forEach((b, i) => {
    const current = i === state.step;
    if (current) b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
    b.tabIndex = current ? 0 : -1;
  });
  prevBtn.disabled = state.step === 0;
  nextBtn.disabled = onBoard();
}

function syncUrl() {
  try {
    const url = new URL(location.href);
    url.searchParams.set("dataset", state.datasetId);
    url.searchParams.set("step", onBoard() ? "full" : String(state.step + 1));
    history.replaceState(null, "", url);
  } catch {}
}

function applyStep() {
  if (!state.board) return;
  state.layout = onBoard()
    ? state.board
    : layoutBlock(state.model, state.step, state.board.tiles[state.step], canvas.width, canvas.height, {
        margin: px(BLOCK_MARGIN),
        band: px(BAND),
        bandGap: px(BAND_GAP),
        segGap: px(SEG_GAP)
      });
}

function setStep(step, { announceChange = true } = {}) {
  state.step = Math.max(0, Math.min(boardStep(), step));
  state.hover = -1;
  applyStep();
  renderCaption();
  syncStepControls();
  syncUrl();
  canvas.title = "";
  canvas.style.cursor = "";
  if (announceChange) announce(`Step ${state.step + 1} of ${boardStep() + 1}: ${captionLines().title}`);
  draw();
}

// ---- geometry -------------------------------------------------------------

function relayout() {
  if (!state.model) return;
  state.board = layoutPanel(state.model, canvas.width, canvas.height, { margin: px(MARGIN), gutter: px(GUTTER) });
  applyStep();
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(Math.max(10, rect.width) * dpr);
  const h = Math.round(Math.max(10, rect.height) * dpr);
  if (w === canvas.width && h === canvas.height && dpr === state.dpr) return;
  canvas.width = w;
  canvas.height = h;
  state.dpr = dpr;
  relayout();
  draw();
}

function pick(ev) {
  if (!state.layout) return { kind: null, macro: -1, meso: -1 };
  const rect = canvas.getBoundingClientRect();
  const x = (ev.clientX - rect.left) * (canvas.width / rect.width);
  const y = (ev.clientY - rect.top) * (canvas.height / rect.height);
  return hitTest(state.layout, x, y);
}

// ---- drawing --------------------------------------------------------------

// Board hover: the hovered tile and every tile it imports from or feeds stay at full ink.
function contrastOf(tile) {
  if (!onBoard() || state.hover < 0) return 1;
  const m = state.model.macros[state.hover];
  const linked = tile.macro === state.hover ||
    m.imports.some((l) => l.macro === tile.macro) ||
    m.feeds.some((l) => l.macro === tile.macro);
  return linked ? 1 : DIM;
}

function draw() {
  if (!state.layout) return;
  renderer.draw(state.model, state.layout, contrastOf, {
    time: state.time,
    dark: isDarkSchemeActive(),
    dpr: state.dpr,
    mesoGap: px(MESO_GAP)
  });
}

function tick(ts) {
  state.rafId = 0;
  if (!state.playing || state.hidden) {
    state.lastTs = null;
    return;
  }
  if (state.lastTs != null) state.time += Math.min(0.05, (ts - state.lastTs) / 1000);
  state.lastTs = ts;
  draw();
  state.rafId = requestAnimationFrame(tick);
}

function kick() {
  if (state.playing && !state.hidden) {
    if (!state.rafId) state.rafId = requestAnimationFrame(tick);
  } else {
    draw();
  }
}

// ---- dataset & controls ---------------------------------------------------

async function setDataset(datasetId, requestedStep) {
  const wasOnBoard = state.model && onBoard();
  state.datasetId = datasetId;
  document.querySelectorAll("[data-dataset]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.dataset === datasetId));
  });

  const model = await loadModel(datasetId, DATA_BASE);
  if (state.datasetId !== datasetId) return; // superseded by a later click

  renderer.upload(model);
  state.model = model;
  buildMarkers();
  relayout();
  setStep(requestedStep ?? (wasOnBoard ? Infinity : 0), { announceChange: false });
  announce(`Dataset: ${model.label}`);
  kick();
}

function onPointerMove(ev) {
  const hit = pick(ev);
  const macro = state.model?.macros[hit.macro];
  const meso = macro?.mesos[hit.meso];
  canvas.title = macro ? (meso ? `${macro.title} · ${meso.label}` : macro.title) : "";
  const clickable = macro && (onBoard() || hit.kind === "link");
  canvas.style.cursor = clickable ? "pointer" : "";

  const hover = onBoard() ? hit.macro : -1;
  if (hover !== state.hover) {
    state.hover = hover;
    if (!state.playing) draw();
  }
}

function onClick(ev) {
  const hit = pick(ev);
  if (hit.macro >= 0 && (onBoard() || hit.kind === "link")) setStep(hit.macro);
}

function exportPng() {
  draw();
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const step = onBoard() ? "board" : String(state.step + 1).padStart(2, "0");
    a.download = `optical-proof-${state.datasetId}-${step}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    announce("Saved PNG");
  }, "image/png");
}

function toggleMotion() {
  state.playing = !state.playing;
  motionBtn.setAttribute("aria-pressed", String(state.playing));
  announce(state.playing ? "Motion on" : "Motion off");
  kick();
}

function toggleChrome() {
  const hidden = document.body.toggleAttribute("data-chrome-hidden");
  announce(hidden ? "Controls hidden" : "Controls visible");
}

function wireControls() {
  installToolbarFocusFallback(document.getElementById("op-toolbar"));

  document.querySelectorAll("[data-dataset]").forEach((btn) => {
    btn.addEventListener("click", () => setDataset(btn.dataset.dataset));
  });

  prevBtn.addEventListener("click", () => setStep(state.step - 1));
  nextBtn.addEventListener("click", () => setStep(state.step + 1));
  motionBtn.setAttribute("aria-pressed", String(state.playing));
  motionBtn.addEventListener("click", toggleMotion);
  wireThemeToggle(themeBtn, statusEl, draw);
  exportBtn.addEventListener("click", exportPng);

  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", () => onPointerMove({ clientX: -1e6, clientY: -1e6 }));
  canvas.addEventListener("click", onClick);

  const keys = {
    arrowleft: () => setStep(state.step - 1),
    arrowright: () => setStep(state.step + 1),
    home: () => setStep(0),
    end: () => setStep(boardStep()),
    1: () => setDataset("original"),
    2: () => setDataset("grh-compact"),
    c: () => themeBtn.click(),
    s: exportPng,
    h: toggleChrome
  };
  window.addEventListener("keydown", (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || !state.model) return;
    if (ev.key === " " && !ev.target.closest?.("button, a")) {
      ev.preventDefault();
      toggleMotion();
      return;
    }
    // Leave arrow/Home/End keys to the toolbar's own roving focus.
    if (/^(Arrow|Home|End)/.test(ev.key) && ev.target.closest?.("#op-toolbar")) return;
    const action = keys[ev.key.toLowerCase()];
    if (!action) return;
    ev.preventDefault();
    action();
  });

  new ResizeObserver(resizeCanvas).observe(canvas);

  installBackgroundPause(stageEl, (hidden) => {
    state.hidden = hidden;
    kick();
  });
}

function requestedStepFromUrl(params) {
  const q = params.get("step");
  if (q === "full") return Infinity; // clamped to the board step
  const n = Number(q);
  return q && Number.isInteger(n) ? n - 1 : undefined;
}

async function main() {
  if (!renderer) {
    announce("This plate needs WebGL2.");
    stageEl.dataset.error = "WebGL2 is not available in this browser.";
    return;
  }
  const params = new URLSearchParams(location.search);
  const requested = params.get("dataset");
  wireControls();
  resizeCanvas();
  await setDataset(DATASETS.includes(requested) ? requested : "original", requestedStepFromUrl(params) ?? 0);
}

main().catch((err) => {
  console.error(err);
  announce(`Failed to load: ${err.message}`);
});
