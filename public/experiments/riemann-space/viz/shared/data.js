// Multi-dataset loader and Component Dossier renderer.

export const REASONING_LABELS = {
  constructive_term_ratio: "Term-Mode %",
  algebraic_rewrite: "Algebraic Rewrite",
  analytic_bounds: "Analytic Bounds",
  case_branching: "Case Branching",
  deductive_cadence: "Deductive Cadence",
  indirect_classical: "Indirect / Contra",
  structural_recursive: "Structural / Ind.",
  metaprogramming_accent: "Metaprogramming"
};

const datasetCache = new Map();

export async function loadCatalog(basePath = "../../datasets") {
  const [catalog, comparison] = await Promise.all([
    fetch(`${basePath}/catalog.json`).then((r) => r.json()),
    fetch(`${basePath}/comparison.json`).then((r) => r.json()).catch(() => null)
  ]);
  return { catalog, comparison };
}

export async function loadProofDataset(datasetId = "original", basePath = "../../datasets") {
  const key = `${basePath}::${datasetId}`;
  if (datasetCache.has(key)) return datasetCache.get(key);

  const dir = `${basePath}/${datasetId}`;
  const promise = Promise.all([
    fetch(`${dir}/manifest.json`).then((r) => r.json()),
    fetch(`${dir}/macro_components.json`).then((r) => r.json()),
    fetch(`${dir}/macro_edges.json`).then((r) => r.json()),
    fetch(`${dir}/meso_components.json`).then((r) => r.json()),
    fetch(`${dir}/meso_edges.json`).then((r) => r.json()),
    fetch(`${dir}/landmarks.json`).then((r) => r.json())
  ]).then(([manifest, macroNodes, macroEdges, mesoNodes, mesoEdges, landmarks]) => ({
    datasetId,
    manifest,
    macroNodes,
    macroEdges,
    mesoNodes,
    mesoEdges,
    landmarks,
    macroById: new Map(macroNodes.map((n) => [n.id, n])),
    mesoById: new Map(mesoNodes.map((m) => [m.id, m]))
  }));

  datasetCache.set(key, promise);
  return promise;
}

export function renderDossierHTML(target, data, shortTitleFn) {
  const item = target.item;
  const isMacro = target.kind === "macro";
  const ont = item.ontology;
  const thmPct = (ont.theorem_lemma_ratio * 100).toFixed(1);
  const defPct = (ont.def_structure_ratio * 100).toFixed(1);
  const instPct = (ont.instance_ratio * 100).toFixed(1);
  const codeLoc = item.mass.code_loc ?? item.mass.non_blank_loc;

  const fpHtml = Object.entries(REASONING_LABELS)
    .map(([dim, label]) => {
      const prof = item.reasoning_profile[dim];
      const w = Math.max(2, Math.round(prof.norm_linear * 100));
      return `<div class="fp-row">
        <span>${label}</span>
        <div class="fp-track"><div class="fp-fill" style="width:${w}%"></div></div>
        <span>${prof.z_score >= 0 ? "+" : ""}${prof.z_score.toFixed(1)}σ</span>
      </div>`;
    })
    .join("");

  const edgeList = isMacro ? data.macroEdges : data.mesoEdges;
  const incoming = edgeList
    .filter((e) => e.target === item.id)
    .sort((a, b) => b.raw_import_count - a.raw_import_count)
    .slice(0, 5);
  const outgoing = edgeList
    .filter((e) => e.source === item.id)
    .sort((a, b) => b.raw_import_count - a.raw_import_count)
    .slice(0, 5);

  const renderFlows = (flows, dir) => {
    if (!flows.length) return `<p class="bridge-note">None at this resolution.</p>`;
    return `<ul class="flow-list">${flows
      .map((e) => {
        const peerId = dir === "in" ? e.source : e.target;
        const peerLabel = isMacro ? shortTitleFn(peerId) : peerId.split(".").slice(-1)[0];
        const bridge = e.top_bridge_modules?.[0]?.module?.split(".").slice(-1)[0] || "";
        return `<li>
          <div class="flow-item">
            <button type="button" class="dossier-link" data-jump-kind="${target.kind}" data-jump-id="${peerId}">${peerLabel}</button>
            <span>${e.raw_import_count.toLocaleString()}${e.is_mutual_pair ? " ↔" : ""}</span>
          </div>
          ${bridge ? `<div class="bridge-note">via ${bridge} (funnel ${e.funnel_ratio.toFixed(1)}×)</div>` : ""}
        </li>`;
      })
      .join("")}</ul>`;
  };

  const mathlibHtml = item.mathlib_roots.buckets.length
    ? item.mathlib_roots.buckets
        .slice(0, 5)
        .map((b) => `<div class="flow-item"><span>Mathlib.${b.bucket}</span><span>${b.count.toLocaleString()}</span></div>`)
        .join("")
    : `<p class="bridge-note">Zero direct Mathlib imports.</p>`;

  const pathMatch = data.landmarks.canonical_paths.find((p) => p.origin_macro === item.macro_id);
  const pathHtml = pathMatch
    ? `<p class="bridge-note">${pathMatch.macro_sequence.map(shortTitleFn).join(" → ")} (${pathMatch.hop_count} hops)</p>`
    : "";

  return `
    <div class="dossier-section">
      <h3>Scale &amp; Stratigraphy (${data.manifest.dataset.short_label})</h3>
      <div class="stat-grid">
        <div><div class="stat-label">FILES</div><div class="stat-val">${item.mass.file_count.toLocaleString()}</div></div>
        <div><div class="stat-label">CODE LOC</div><div class="stat-val">${codeLoc.toLocaleString()}</div></div>
        <div><div class="stat-label">ELEVATION (MED / MAX)</div><div class="stat-val">${item.stratigraphy.topo_depth_median} / ${item.stratigraphy.topo_depth_max}</div></div>
        <div><div class="stat-label">UPSTREAM CONE</div><div class="stat-val">${item.stratigraphy.upstream_cone_files.toLocaleString()}</div></div>
        <div><div class="stat-label">RH SPINE COVERAGE</div><div class="stat-val">${(item.stratigraphy.rh_core_ratio * 100).toFixed(1)}%</div></div>
        <div><div class="stat-label">COHESION (INTERNAL)</div><div class="stat-val">${(item.cohesion.internal_edge_density * 100).toFixed(1)}%</div></div>
      </div>
    </div>

    <div class="dossier-section">
      <h3>Ontology Split</h3>
      <div class="ontology-bar" aria-hidden="true">
        <div class="ont-thm" style="width:${thmPct}%"></div>
        <div class="ont-def" style="width:${defPct}%"></div>
        <div class="ont-inst" style="width:${instPct}%"></div>
      </div>
      <div class="bridge-note">Theorems/Lemmas ${thmPct}% · Defs/Types ${defPct}% · Instances ${instPct}%</div>
    </div>

    <div class="dossier-section">
      <h3>Reasoning Fingerprint (z-score vs peers)</h3>
      ${fpHtml}
    </div>

    <div class="dossier-section">
      <h3>Incoming Foundation Rivers</h3>
      ${renderFlows(incoming, "in")}
    </div>

    <div class="dossier-section">
      <h3>Outgoing Consumer Rivers</h3>
      ${renderFlows(outgoing, "out")}
    </div>

    <div class="dossier-section">
      <h3>Mathlib Roots</h3>
      ${mathlibHtml}
    </div>

    ${pathHtml ? `<div class="dossier-section"><h3>Path to Main Summit</h3>${pathHtml}</div>` : ""}
  `;
}
